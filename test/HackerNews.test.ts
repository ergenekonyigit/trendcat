import { assert, it } from "@effect/vitest"
import * as Array from "effect/Array"
import * as Deferred from "effect/Deferred"
import * as Effect from "effect/Effect"
import * as Fiber from "effect/Fiber"
import * as Layer from "effect/Layer"
import * as Option from "effect/Option"
import * as Schema from "effect/Schema"
import * as HttpClient from "effect/http/HttpClient"
import * as HttpClientResponse from "effect/http/HttpClientResponse"
import * as TestClock from "effect/testing/TestClock"
import { HackerNews } from "#domain"
import { HackerNewsClient, HackerNewsFetchConcurrency, HackerNewsRequestTimeout } from "#services"

it("computes gravity rank and sorts higher-ranked stories first", () => {
  const nowMs = 1_700_000_000_000
  const oneHourAgo = nowMs / 1000 - 3600
  const tenHoursAgo = nowMs / 1000 - 36_000

  const maybeFresh = HackerNews.toStory({
    raw: {
      id: 1,
      title: "Fresh post",
      url: "https://example.com/fresh",
      score: 120,
      by: "alice",
      time: oneHourAgo,
      descendants: 42
    },
    nowMs
  })
  const maybeOlder = HackerNews.toStory({
    raw: {
      id: 2,
      title: "Older post",
      score: 120,
      by: "bob",
      time: tenHoursAgo,
      descendants: 10
    },
    nowMs
  })

  assert.isTrue(Option.isSome(maybeFresh))
  assert.isTrue(Option.isSome(maybeOlder))
  if (Option.isSome(maybeFresh) && Option.isSome(maybeOlder)) {
    const sorted = HackerNews.sortByRank([maybeOlder.value, maybeFresh.value])
    assert.strictEqual(sorted[0]?.id, 1)
    assert.strictEqual(HackerNews.storyHref(maybeFresh.value), "https://example.com/fresh")
    assert.strictEqual(HackerNews.storyHref(maybeOlder.value), "https://news.ycombinator.com/item?id=2")
  }
})

it("drops deleted or dead Hacker News items", () => {
  const nowMs = 1_700_000_000_000
  const deleted = HackerNews.toStory({
    raw: { id: 10, title: "Gone", by: "anon", time: 1_699_999_000, deleted: true },
    nowMs
  })
  const dead = HackerNews.toStory({
    raw: { id: 11, title: "Dead", by: "anon", time: 1_699_999_000, dead: true },
    nowMs
  })

  assert.isTrue(Option.isNone(deleted))
  assert.isTrue(Option.isNone(dead))
})

it("formats relative times cleanly across minutes, hours, and days", () => {
  const nowMs = 1_700_000_000_000
  const nowSec = nowMs / 1000

  assert.strictEqual(HackerNews.formatRelativeTime({ timeUnixSeconds: nowSec - 20, nowMs }), "just now")
  assert.strictEqual(HackerNews.formatRelativeTime({ timeUnixSeconds: nowSec - 60, nowMs }), "1 minute ago")
  assert.strictEqual(HackerNews.formatRelativeTime({ timeUnixSeconds: nowSec - 7200, nowMs }), "2 hours ago")
  assert.strictEqual(HackerNews.formatRelativeTime({ timeUnixSeconds: nowSec - 86400, nowMs }), "1 day ago")
})

it.effect("HackerNewsClient skips failed/null items and ranks surviving stories", () =>
  Effect.gen(function* () {
    const nowMs = 1_700_000_000_000
    yield* TestClock.setTime(nowMs)

    const fakeHttp = HttpClient.make((request) => {
      if (request.url.endsWith("/topstories.json")) {
        return Effect.succeed(
          HttpClientResponse.fromWeb(request, new globalThis.Response(JSON.stringify([101, 102, 103]), { status: 200 }))
        )
      }
      if (request.url.endsWith("/item/101.json")) {
        return Effect.succeed(
          HttpClientResponse.fromWeb(
            request,
            new globalThis.Response(
              JSON.stringify({
                id: 101,
                title: "Older high score",
                score: 50,
                by: "alice",
                time: nowMs / 1000 - 36_000,
                descendants: 5
              }),
              { status: 200 }
            )
          )
        )
      }
      if (request.url.endsWith("/item/102.json")) {
        return Effect.succeed(HttpClientResponse.fromWeb(request, new globalThis.Response("null", { status: 200 })))
      }
      return Effect.succeed(
        HttpClientResponse.fromWeb(
          request,
          new globalThis.Response(
            JSON.stringify({
              id: 103,
              title: "Fresh top story",
              url: "https://effect.website",
              score: 180,
              by: "bob",
              time: nowMs / 1000 - 1800,
              descendants: 33
            }),
            { status: 200 }
          )
        )
      )
    })

    const feed = yield* HackerNewsClient.use((client) => client.fetchFeed("topstories")).pipe(
      Effect.provide(HackerNewsClient.layer),
      Effect.provide(Layer.succeed(HttpClient.HttpClient, fakeHttp))
    )

    assert.strictEqual(feed.feed, "topstories")
    assert.strictEqual(feed.fetchedAtMs, nowMs)
    assert.strictEqual(feed.stories.length, 2)
    assert.strictEqual(feed.stories[0]?.id, 103)
    assert.strictEqual(feed.stories[1]?.id, 101)
  })
)

it.prop(
  "computeGravityRank is monotonic in score and decaying in age when score exceeds 1",
  {
    lowScore: Schema.Int.check(Schema.isBetween({ minimum: 2, maximum: 500 })),
    scoreDelta: Schema.Int.check(Schema.isBetween({ minimum: 1, maximum: 500 })),
    ageSeconds: Schema.Int.check(Schema.isBetween({ minimum: 0, maximum: 86_400 })),
    ageDelta: Schema.Int.check(Schema.isBetween({ minimum: 60, maximum: 86_400 }))
  },
  ({ lowScore, scoreDelta, ageSeconds, ageDelta }) => {
    const nowMs = 1_700_000_000_000
    const recentUnix = nowMs / 1000 - ageSeconds
    const olderUnix = recentUnix - ageDelta

    const lowerRank = HackerNews.computeGravityRank({ score: lowScore, timeUnixSeconds: recentUnix, nowMs })
    const higherScoreRank = HackerNews.computeGravityRank({
      score: lowScore + scoreDelta,
      timeUnixSeconds: recentUnix,
      nowMs
    })
    const olderRank = HackerNews.computeGravityRank({ score: lowScore, timeUnixSeconds: olderUnix, nowMs })

    return higherScoreRank > lowerRank && lowerRank > olderRank
  }
)

it.effect("fails with HackerNewsTimeoutError when feed ids exceed HackerNewsRequestTimeout", () =>
  Effect.gen(function* () {
    const fakeHttp = HttpClient.make(() => Effect.never)

    const fiber = yield* HackerNewsClient.use((client) => client.fetchFeed("topstories")).pipe(
      Effect.provide(HackerNewsClient.layer),
      Effect.provide(Layer.succeed(HttpClient.HttpClient, fakeHttp)),
      Effect.provideService(HackerNewsRequestTimeout, "3 seconds"),
      Effect.flip,
      Effect.forkChild
    )

    yield* TestClock.adjust("3 seconds")
    const error = yield* Fiber.join(fiber)

    assert.strictEqual(error._tag, "HackerNewsTimeoutError")
    if (error._tag === "HackerNewsTimeoutError") {
      assert.strictEqual(error.timeoutMs, 3000)
    }
  })
)

it.effect("drops a stalled Hacker News story at HackerNewsRequestTimeout while keeping healthy stories", () =>
  Effect.gen(function* () {
    const nowMs = 1_700_000_000_000
    yield* TestClock.setTime(nowMs)

    const fakeHttp = HttpClient.make((request) => {
      if (request.url.endsWith("/topstories.json")) {
        return Effect.succeed(
          HttpClientResponse.fromWeb(request, new globalThis.Response(JSON.stringify([101, 102]), { status: 200 }))
        )
      }
      if (request.url.endsWith("/item/102.json")) {
        return Effect.never
      }
      return Effect.succeed(
        HttpClientResponse.fromWeb(
          request,
          new globalThis.Response(
            JSON.stringify({
              id: 101,
              title: "Responsive story",
              score: 90,
              by: "alice",
              time: nowMs / 1000 - 1800,
              descendants: 12
            }),
            { status: 200 }
          )
        )
      )
    })

    const fiber = yield* HackerNewsClient.use((client) => client.fetchFeed("topstories")).pipe(
      Effect.provide(HackerNewsClient.layer),
      Effect.provide(Layer.succeed(HttpClient.HttpClient, fakeHttp)),
      Effect.provideService(HackerNewsRequestTimeout, "2 seconds"),
      Effect.forkChild
    )

    yield* TestClock.adjust("2 seconds")
    const feed = yield* Fiber.join(fiber)

    assert.strictEqual(feed.stories.length, 1)
    assert.strictEqual(feed.stories[0]?.id, 101)
  })
)

it.effect("bounds in-flight Hacker News story requests to HackerNewsFetchConcurrency", () =>
  Effect.gen(function* () {
    const nowMs = 1_700_000_000_000
    yield* TestClock.setTime(nowMs)

    const gate = yield* Deferred.make<void>()
    let inFlight = 0
    let peakInFlight = 0

    const fakeHttp = HttpClient.make((request) => {
      if (request.url.endsWith("/topstories.json")) {
        return Effect.succeed(
          HttpClientResponse.fromWeb(
            request,
            new globalThis.Response(JSON.stringify(Array.makeBy(10, (index) => index + 1)), { status: 200 })
          )
        )
      }

      return Effect.gen(function* () {
        inFlight++
        if (inFlight > peakInFlight) {
          peakInFlight = inFlight
        }
        yield* Deferred.await(gate)
        inFlight--

        return HttpClientResponse.fromWeb(
          request,
          new globalThis.Response(
            JSON.stringify({
              id: 1,
              title: "Story",
              score: 10,
              by: "alice",
              time: nowMs / 1000 - 60,
              descendants: 1
            }),
            { status: 200 }
          )
        )
      })
    })

    const fiber = yield* HackerNewsClient.use((client) => client.fetchFeed("topstories")).pipe(
      Effect.provide(HackerNewsClient.layer),
      Effect.provide(Layer.succeed(HttpClient.HttpClient, fakeHttp)),
      Effect.provideService(HackerNewsFetchConcurrency, 3),
      Effect.forkChild
    )

    yield* Effect.yieldNow
    yield* Effect.yieldNow
    assert.ok(peakInFlight <= 3, `Expected at most 3 concurrent fetches, saw ${peakInFlight}`)

    yield* Deferred.succeed(gate, undefined)
    const feed = yield* Fiber.join(fiber)

    assert.strictEqual(feed.stories.length, 10)
    assert.ok(peakInFlight <= 3, `Expected peak <= 3, saw ${peakInFlight}`)
  })
)
