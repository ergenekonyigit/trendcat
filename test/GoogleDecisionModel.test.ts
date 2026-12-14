import { assert, it } from "@effect/vitest"
import * as NodeFs from "node:fs"
import * as NodeOs from "node:os"
import * as NodePath from "node:path"
import * as Array from "effect/Array"
import * as Deferred from "effect/Deferred"
import * as Effect from "effect/Effect"
import * as Fiber from "effect/Fiber"
import * as Layer from "effect/Layer"
import * as Redacted from "effect/Redacted"
import * as Schedule from "effect/Schedule"
import * as Schema from "effect/Schema"
import * as Decision from "effect/ai/Decision"
import * as DecisionModel from "effect/ai/DecisionModel"
import * as HttpClient from "effect/http/HttpClient"
import * as HttpClientResponse from "effect/http/HttpClientResponse"
import { GoogleDecisionModel } from "#traits"

it.effect("encodes noul/choice/score questions and decodes Google Decisions API answers", () =>
  Effect.gen(function* () {
    let capturedUrl = ""
    let capturedApiKey: string | undefined
    let capturedBody: unknown

    const fakeHttpClient = HttpClient.make((request) =>
      Effect.sync(() => {
        capturedUrl = request.url
        capturedApiKey = request.headers["x-goog-api-key"]
        if (request.body._tag === "Uint8Array") {
          capturedBody = JSON.parse(new TextDecoder().decode(request.body.body))
        }

        return HttpClientResponse.fromWeb(
          request,
          new globalThis.Response(
            JSON.stringify({
              answers: {
                urgent: { type: "noul", noul: 0.91, confidence: 0.91 },
                department: {
                  type: "choice",
                  choice: "billing",
                  probabilities: { billing: 0.88, technical: 0.12 },
                  confidence: 0.88
                },
                severity: {
                  type: "score",
                  score: 1.8,
                  probabilities: { "0": 0.1, "1": 0.2, "2": 0.7 },
                  confidence: 0.7
                }
              },
              usage: {
                total_input_tokens: 42,
                total_output_tokens: 0
              }
            }),
            { status: 200, headers: { "content-type": "application/json" } }
          )
        )
      })
    )

    const definition = Decision.make({
      input: Schema.Struct({ text: Schema.String }),
      decisions: {
        urgent: Decision.probability({
          instructions: "Is this urgent?",
          criteria: { true: "Needs attention now", false: "Can wait" }
        }),
        department: Decision.classify({
          instructions: "Which team?",
          criteria: { billing: "Invoices and refunds", technical: "Bugs" }
        }),
        severity: Decision.rate({
          instructions: "How severe?",
          criteria: [
            { label: "low", description: "Minor" },
            { label: "medium", description: "Workaround exists" },
            { label: "high", description: "Blocking" }
          ]
        })
      }
    })

    const modelLayer = GoogleDecisionModel.layer({
      apiKey: Redacted.make("test-gemini-key"),
      model: "gemini-decision-1"
    }).pipe(Layer.provide(Layer.succeed(HttpClient.HttpClient, fakeHttpClient)))

    const result = yield* DecisionModel.decide(definition, {
      input: { text: "Double charge on my card" }
    }).pipe(Effect.provide(modelLayer))

    assert.strictEqual(capturedUrl, "https://generativelanguage.googleapis.com/v1beta/decisions")
    assert.strictEqual(capturedApiKey, "test-gemini-key")
    assert.deepStrictEqual(capturedBody, {
      model: "gemini-decision-1",
      input: JSON.stringify({ text: "Double charge on my card" }),
      questions: {
        urgent: {
          type: "noul",
          instructions: "Is this urgent?",
          criteria: { true_description: "Needs attention now", false_description: "Can wait" }
        },
        department: {
          type: "choice",
          instructions: "Which team?",
          criteria: { billing: "Invoices and refunds", technical: "Bugs" }
        },
        severity: {
          type: "score",
          instructions: "How severe?",
          criteria: ["Minor", "Workaround exists", "Blocking"]
        }
      }
    })
    assert.strictEqual(result.answers.urgent.probability, 0.91)
    assert.strictEqual(result.answers.department.label, "billing")
    assert.strictEqual(result.answers.severity.label, "high")
    assert.strictEqual(result.usage.inputTokens, 42)
    assert.strictEqual(result.usage.outputTokens, 0)
  })
)

it.effect("maps non-2xx responses into AiError", () =>
  Effect.gen(function* () {
    const failingClient = HttpClient.make((request) =>
      Effect.succeed(
        HttpClientResponse.fromWeb(
          request,
          new globalThis.Response(JSON.stringify({ error: { message: "bad key" } }), { status: 401 })
        )
      )
    )

    const definition = Decision.make({
      input: Schema.String,
      decisions: {
        ok: Decision.probability({ instructions: "Check" })
      }
    })

    const modelLayer = GoogleDecisionModel.layer({
      apiKey: Redacted.make("bad-key"),
      model: "gemini-decision-1"
    }).pipe(Layer.provide(Layer.succeed(HttpClient.HttpClient, failingClient)))

    const exit = yield* DecisionModel.decide(definition, { input: "hello" }).pipe(
      Effect.provide(modelLayer),
      Effect.exit
    )

    assert.strictEqual(exit._tag, "Failure")
  })
)

it.effect("retries transient 429 rate-limit responses and succeeds", () =>
  Effect.gen(function* () {
    let attempts = 0

    const retryingClient = HttpClient.make((request) =>
      Effect.sync(() => {
        attempts += 1
        if (attempts === 1) {
          return HttpClientResponse.fromWeb(
            request,
            new globalThis.Response(JSON.stringify({ error: { message: "Rate limit exceeded" } }), { status: 429 })
          )
        }

        return HttpClientResponse.fromWeb(
          request,
          new globalThis.Response(
            JSON.stringify({
              answers: {
                ok: { type: "noul", noul: 0.95, confidence: 0.95 }
              }
            }),
            { status: 200, headers: { "content-type": "application/json" } }
          )
        )
      })
    )

    const definition = Decision.make({
      input: Schema.String,
      decisions: {
        ok: Decision.probability({ instructions: "Check" })
      }
    })

    const modelLayer = GoogleDecisionModel.layer({
      apiKey: Redacted.make("test-gemini-key"),
      model: "gemini-decision-1",
      maxRetries: 2,
      retrySchedule: Schedule.recurs(2)
    }).pipe(Layer.provide(Layer.succeed(HttpClient.HttpClient, retryingClient)))

    const result = yield* DecisionModel.decide(definition, { input: "hello" }).pipe(
      Effect.provide(modelLayer)
    )

    assert.strictEqual(attempts, 2)
    assert.strictEqual(result.answers.ok.probability, 0.95)
  })
)

it.effect("runs concurrent decision batches up to the configured concurrency bound", () =>
  Effect.gen(function* () {
    const gate = yield* Deferred.make<void>()
    let inFlight = 0
    let peakInFlight = 0

    const slowClient = HttpClient.make((request) =>
      Effect.gen(function* () {
        inFlight += 1
        if (inFlight > peakInFlight) peakInFlight = inFlight
        yield* Deferred.await(gate)
        inFlight -= 1

        return HttpClientResponse.fromWeb(
          request,
          new globalThis.Response(
            JSON.stringify({
              answers: { ok: { type: "noul", noul: 0.8, confidence: 0.8 } }
            }),
            { status: 200, headers: { "content-type": "application/json" } }
          )
        )
      })
    )

    const definition = Decision.make({
      input: Schema.String,
      decisions: { ok: Decision.probability({ instructions: "Check" }) }
    })

    const modelLayer = GoogleDecisionModel.layer({
      apiKey: Redacted.make("test-gemini-key"),
      model: "gemini-decision-1",
      concurrency: 2
    }).pipe(Layer.provide(Layer.succeed(HttpClient.HttpClient, slowClient)))

    const fiber = yield* Effect.forEach(
      Array.makeBy(4, (index) => `input-${index}`),
      (input) => DecisionModel.decide(definition, { input }),
      { concurrency: "unbounded" }
    ).pipe(Effect.provide(modelLayer), Effect.forkChild)

    yield* Effect.yieldNow
    yield* Effect.yieldNow
    assert.strictEqual(peakInFlight, 2)

    yield* Deferred.succeed(gate, undefined)
    const results = yield* Fiber.join(fiber)

    assert.strictEqual(results.length, 4)
  })
)

it.effect("persists decision responses on disk across layer rebuilds and recovers from corrupt cache files", () =>
  Effect.acquireUseRelease(
    Effect.sync(() => NodeFs.mkdtempSync(NodePath.join(NodeOs.tmpdir(), "trendcat-decision-cache-"))),
    (cacheDir) =>
      Effect.gen(function* () {
        let httpCalls = 0
        const countingClient = HttpClient.make((request) =>
          Effect.sync(() => {
            httpCalls += 1

            return HttpClientResponse.fromWeb(
              request,
              new globalThis.Response(
                JSON.stringify({
                  answers: { ok: { type: "noul", noul: 0.92, confidence: 0.92 } }
                }),
                { status: 200, headers: { "content-type": "application/json" } }
              )
            )
          })
        )

        const definition = Decision.make({
          input: Schema.String,
          decisions: { ok: Decision.probability({ instructions: "Check" }) }
        })

        const buildLayer = () =>
          GoogleDecisionModel.layer({
            apiKey: Redacted.make("test-gemini-key"),
            model: "gemini-decision-1",
            cacheDir
          }).pipe(Layer.provide(Layer.succeed(HttpClient.HttpClient, countingClient)))

        const first = yield* DecisionModel.decide(definition, { input: "same-chunk" }).pipe(
          Effect.provide(buildLayer())
        )
        const second = yield* DecisionModel.decide(definition, { input: "same-chunk" }).pipe(
          Effect.provide(buildLayer())
        )

        assert.strictEqual(first.answers.ok.probability, 0.92)
        assert.strictEqual(second.answers.ok.probability, 0.92)
        assert.strictEqual(httpCalls, 1)

        const entries = NodeFs.readdirSync(cacheDir)
        assert.strictEqual(entries.length, 1)
        const entryFile = entries[0]
        assert.isDefined(entryFile)
        if (entryFile !== undefined) {
          NodeFs.writeFileSync(NodePath.join(cacheDir, entryFile), "{corrupt json", "utf8")
        }

        const recovered = yield* DecisionModel.decide(definition, { input: "same-chunk" }).pipe(
          Effect.provide(buildLayer())
        )
        assert.strictEqual(recovered.answers.ok.probability, 0.92)
        assert.strictEqual(httpCalls, 2)
      }),
    (cacheDir) =>
      Effect.sync(() => {
        NodeFs.rmSync(cacheDir, { recursive: true, force: true })
      })
  )
)
