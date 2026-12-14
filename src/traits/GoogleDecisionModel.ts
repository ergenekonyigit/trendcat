import { createHash } from "node:crypto"
import * as NodeFs from "node:fs"
import * as NodePath from "node:path"
import * as Array from "effect/Array"
import * as Config from "effect/Config"
import * as Context from "effect/Context"
import * as Duration from "effect/Duration"
import * as Effect from "effect/Effect"
import { pipe } from "effect/Function"
import * as Layer from "effect/Layer"
import * as Match from "effect/Match"
import * as Option from "effect/Option"
import * as Record from "effect/Record"
import * as Redacted from "effect/Redacted"
import * as Result from "effect/Result"
import * as Schedule from "effect/Schedule"
import * as Schema from "effect/Schema"
import * as Semaphore from "effect/Semaphore"
import * as AiError from "effect/ai/AiError"
import * as Decision from "effect/ai/Decision"
import * as DecisionModel from "effect/ai/DecisionModel"
import * as Headers from "effect/http/Headers"
import * as HttpClient from "effect/http/HttpClient"
import * as HttpClientError from "effect/http/HttpClientError"
import * as HttpClientRequest from "effect/http/HttpClientRequest"
import * as HttpClientResponse from "effect/http/HttpClientResponse"

const defaultApiUrl = "https://generativelanguage.googleapis.com/v1beta/decisions"

const NoulAnswer = Schema.Struct({
  type: Schema.Literal("noul"),
  noul: Schema.Finite,
  confidence: Schema.optional(Schema.Finite)
})

const ChoiceAnswer = Schema.Struct({
  type: Schema.Literal("choice"),
  choice: Schema.String,
  probabilities: Schema.optional(Schema.Record(Schema.String, Schema.Finite)),
  confidence: Schema.optional(Schema.Finite)
})

const ScoreAnswer = Schema.Struct({
  type: Schema.Literal("score"),
  score: Schema.Finite,
  probabilities: Schema.optional(Schema.Record(Schema.String, Schema.Finite)),
  confidence: Schema.optional(Schema.Finite)
})

const GoogleDecisionsResponse = Schema.Struct({
  answers: Schema.Record(Schema.String, Schema.Union([NoulAnswer, ChoiceAnswer, ScoreAnswer])),
  usage: Schema.optional(
    Schema.Struct({
      total_input_tokens: Schema.optional(Schema.Finite),
      total_output_tokens: Schema.optional(Schema.Finite)
    })
  )
})

type GoogleQuestion =
  | {
      readonly type: "noul"
      readonly instructions: string
      readonly criteria?: {
        readonly true_description: string
        readonly false_description: string
      }
    }
  | {
      readonly type: "choice"
      readonly instructions: string
      readonly criteria: globalThis.Record<string, string>
    }
  | {
      readonly type: "score"
      readonly instructions: string
      readonly criteria: ReadonlyArray<string>
    }

const serializeDescription = (description: Decision.Description | null): string => {
  if (description === null) return ""
  if (typeof description === "string") return description
  return JSON.stringify(description)
}

const encodeQuestion = (
  decision: Exclude<Decision.Any, Decision.Locate>
): GoogleQuestion =>
  Match.value(decision).pipe(
    Match.tagsExhaustive({
      Classify: (classify) => ({
        type: "choice" as const,
        instructions: serializeDescription(classify.instructions),
        criteria: Record.map(classify.criteria, serializeDescription)
      }),
      Rate: (rate) => ({
        type: "score" as const,
        instructions: serializeDescription(rate.instructions),
        criteria: Array.map(rate.criteria, (level) => serializeDescription(level.description))
      }),
      Probability: (probability) => ({
        type: "noul" as const,
        instructions: serializeDescription(probability.instructions),
        ...(probability.criteria === undefined
          ? {}
          : {
              criteria: {
                true_description: serializeDescription(probability.criteria.true),
                false_description: serializeDescription(probability.criteria.false)
              }
            })
      })
    })
  )

const decodeScoreProbabilities = (
  decision: Exclude<Decision.Any, Decision.Locate> | undefined,
  rawProbabilities: Readonly<globalThis.Record<string, number>> | undefined
): Readonly<globalThis.Record<string, number>> | undefined => {
  if (rawProbabilities === undefined || decision?._tag !== "Rate") {
    return undefined
  }

  return pipe(
    decision.criteria,
    Array.filterMap((level, index) => {
      const value = rawProbabilities[globalThis.String(index)]
      return value === undefined
        ? Result.failVoid
        : Result.succeed([level.label, value] as const)
    }),
    Record.fromEntries
  )
}

const decodeAnswer = (
  answer: typeof NoulAnswer.Type | typeof ChoiceAnswer.Type | typeof ScoreAnswer.Type,
  decision: Exclude<Decision.Any, Decision.Locate> | undefined
): DecisionModel.ProviderAnswer =>
  Match.value(answer).pipe(
    Match.discriminatorsExhaustive("type")({
      noul: (noul) => ({
        _tag: "Probability" as const,
        probability: noul.noul
      }),
      choice: (choice) => ({
        _tag: "Classify" as const,
        label: choice.choice,
        probabilities: choice.probabilities,
        confidence: choice.confidence
      }),
      score: (score) => ({
        _tag: "Rate" as const,
        rating: score.score,
        probabilities: decodeScoreProbabilities(decision, score.probabilities),
        confidence: score.confidence
      })
    })
  )

const mapHttpError = (error: HttpClientError.HttpClientError): Effect.Effect<never, AiError.AiError> =>
  Match.value(error.reason).pipe(
    Match.tagsExhaustive({
      TransportError: (reason) =>
        Effect.fail(
          AiError.make({
            module: "GoogleDecisionModel",
            method: "decide",
            reason: AiError.NetworkError.fromRequestError(reason)
          })
        ),
      EncodeError: (reason) =>
        Effect.fail(
          AiError.make({
            module: "GoogleDecisionModel",
            method: "decide",
            reason: AiError.NetworkError.fromRequestError(reason)
          })
        ),
      InvalidUrlError: (reason) =>
        Effect.fail(
          AiError.make({
            module: "GoogleDecisionModel",
            method: "decide",
            reason: AiError.NetworkError.fromRequestError(reason)
          })
        ),
      StatusCodeError: (reason) =>
        Effect.gen(function* () {
          const bodyText = yield* Effect.catch(reason.response.text, () => Effect.succeed(undefined))

          return yield* AiError.make({
            module: "GoogleDecisionModel",
            method: "decide",
            reason: AiError.reasonFromHttpStatus({
              status: reason.response.status,
              body: bodyText,
              description: reason.description
            })
          })
        }),
      DecodeError: (reason) =>
        Effect.fail(
          AiError.make({
            module: "GoogleDecisionModel",
            method: "decide",
            reason: new AiError.InvalidOutputError({
              description: reason.description ?? "Failed to decode Google Decisions API response"
            })
          })
        ),
      EmptyBodyError: (reason) =>
        Effect.fail(
          AiError.make({
            module: "GoogleDecisionModel",
            method: "decide",
            reason: new AiError.InvalidOutputError({
              description: reason.description ?? "Google Decisions API returned an empty response body"
            })
          })
        )
    })
  )

export interface MakeOptions {
  readonly apiKey: Redacted.Redacted<string>
  readonly apiUrl?: string | undefined
  readonly model: string
  readonly concurrency?: number | undefined
  readonly maxRetries?: number | undefined
  readonly retrySchedule?: Schedule.Schedule<unknown> | undefined
  readonly cacheDir?: string | undefined
}

export const GoogleDecisionConcurrency = Context.Reference<number>(
  "trendcat/GoogleDecisionConcurrency",
  { defaultValue: () => 6 }
)

export const GoogleDecisionTimeout = Context.Reference<Duration.Input>(
  "trendcat/GoogleDecisionTimeout",
  { defaultValue: () => Duration.seconds(30) }
)

const responseJsonCodec = Schema.fromJsonString(GoogleDecisionsResponse)

const cacheKeyFor = (payload: {
  readonly model: string
  readonly input: string
  readonly questions: Readonly<globalThis.Record<string, GoogleQuestion>>
}): string => createHash("sha256").update(JSON.stringify(payload)).digest("hex")

const readCachedResponse = (
  cacheDir: string | undefined,
  key: string
): Option.Option<typeof GoogleDecisionsResponse.Type> => {
  if (cacheDir === undefined) return Option.none()

  try {
    const raw = NodeFs.readFileSync(NodePath.join(cacheDir, `${key}.json`), "utf8")
    return Schema.decodeOption(responseJsonCodec)(raw)
  } catch {
    return Option.none()
  }
}

const writeCachedResponse = (
  cacheDir: string | undefined,
  key: string,
  response: typeof GoogleDecisionsResponse.Type
): void => {
  if (cacheDir === undefined) return

  const maybeEncoded = Schema.encodeOption(responseJsonCodec)(response)
  if (Option.isNone(maybeEncoded)) return

  try {
    NodeFs.mkdirSync(cacheDir, { recursive: true })
    NodeFs.writeFileSync(NodePath.join(cacheDir, `${key}.json`), maybeEncoded.value, "utf8")
  } catch {
    return
  }
}

/** Constructs a `DecisionModel` backed by Google AI Studio's `/v1beta/decisions` endpoint. */
export const make = Effect.fnUntraced(function* (
  options: MakeOptions
): Effect.fn.Return<DecisionModel.DecisionModel, never, HttpClient.HttpClient> {
  const defaultConcurrency = yield* GoogleDecisionConcurrency
  const requestTimeout = yield* GoogleDecisionTimeout
  const timeoutMs = Duration.toMillis(requestTimeout)
  const semaphore = yield* Semaphore.make(options.concurrency ?? defaultConcurrency)
  const retrySchedule =
    options.retrySchedule ?? Schedule.exponential("2 seconds").pipe(Schedule.jittered)
  const baseClient = yield* HttpClient.HttpClient
  const client = pipe(
    baseClient,
    HttpClient.filterStatusOk,
    HttpClient.retryTransient({
      schedule: retrySchedule,
      times: options.maxRetries ?? 5
    })
  )
  const decodeResponse = HttpClientResponse.schemaBodyJson(GoogleDecisionsResponse)
  const endpoint = options.apiUrl ?? defaultApiUrl
  const cacheDir = options.cacheDir

  return yield* DecisionModel.make({
    probabilityPrecision: 2,
    decide: Effect.fnUntraced(function* ({ state, decisions }) {
      const input = typeof state === "string" ? state : JSON.stringify(state)
      const questions = Record.map(decisions, encodeQuestion)
      const cacheKey = cacheKeyFor({
        model: options.model,
        input,
        questions
      })
      const maybeCached = readCachedResponse(cacheDir, cacheKey)

      const response = yield* Option.match(maybeCached, {
        onSome: Effect.succeed,
        onNone: () => {
          const request = HttpClientRequest.post(endpoint).pipe(
            HttpClientRequest.setHeader("x-goog-api-key", Redacted.value(options.apiKey)),
            HttpClientRequest.acceptJson,
            HttpClientRequest.bodyJsonUnsafe({
              model: options.model,
              input,
              questions
            })
          )

          return semaphore.withPermit(
            client.execute(request).pipe(
              Effect.provideService(Headers.CurrentRedactedNames, ["x-goog-api-key"]),
              Effect.flatMap(decodeResponse),
              Effect.catchTags({
                HttpClientError: mapHttpError,
                SchemaError: (error) =>
                  Effect.fail(
                    AiError.make({
                      module: "GoogleDecisionModel",
                      method: "decide",
                      reason: AiError.InvalidResponseError.fromSchemaError(error)
                    })
                  )
              }),
              Effect.timeoutOrElse({
                duration: requestTimeout,
                orElse: () =>
                  Effect.fail(
                    AiError.make({
                      module: "GoogleDecisionModel",
                      method: "decide",
                      reason: new AiError.NetworkError({
                        reason: "TransportError",
                        method: "POST",
                        url: endpoint,
                        description: `Google Decisions API request timed out after ${timeoutMs}ms`
                      })
                    })
                  )
              }),
              Effect.tap((fresh) => Effect.sync(() => writeCachedResponse(cacheDir, cacheKey, fresh)))
            )
          )
        }
      })
      const answers = Record.map(response.answers, (answer, key) =>
        decodeAnswer(answer, Option.getOrUndefined(Record.get(decisions, key)))
      )

      return {
        answers,
        usage: {
          inputTokens: response.usage?.total_input_tokens,
          outputTokens: response.usage?.total_output_tokens
        },
        modelId: options.model,
        metadata: {}
      }
    })
  })
})

/** Provides `DecisionModel` from explicit options. */
export const layer = (
  options: MakeOptions
): Layer.Layer<DecisionModel.DecisionModel, never, HttpClient.HttpClient> =>
  Layer.effect(DecisionModel.DecisionModel, make(options))

/** Provides `DecisionModel` loading `apiKey` (and optional `apiUrl`) from `Config`. */
export const layerConfig = (options: {
  readonly apiKey: Config.Config<Redacted.Redacted<string>>
  readonly apiUrl?: Config.Config<string> | undefined
  readonly model: string
  readonly concurrency?: number | undefined
  readonly maxRetries?: number | undefined
  readonly retrySchedule?: Schedule.Schedule<unknown> | undefined
  readonly cacheDir?: string | undefined
}): Layer.Layer<DecisionModel.DecisionModel, Config.ConfigError, HttpClient.HttpClient> =>
  Layer.unwrap(
    Effect.gen(function* () {
      const apiKey = yield* options.apiKey
      const apiUrl = options.apiUrl === undefined ? undefined : yield* options.apiUrl

      return layer({
        apiKey,
        apiUrl,
        model: options.model,
        concurrency: options.concurrency,
        maxRetries: options.maxRetries,
        retrySchedule: options.retrySchedule,
        cacheDir: options.cacheDir
      })
    })
  )
