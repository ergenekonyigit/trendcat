import * as Array from "effect/Array"
import * as Clock from "effect/Clock"
import * as Context from "effect/Context"
import * as Duration from "effect/Duration"
import * as Effect from "effect/Effect"
import { pipe } from "effect/Function"
import * as Layer from "effect/Layer"
import * as Match from "effect/Match"
import * as Option from "effect/Option"
import * as Schema from "effect/Schema"
import * as HttpClient from "effect/http/HttpClient"
import * as HttpClientError from "effect/http/HttpClientError"
import * as HttpClientRequest from "effect/http/HttpClientRequest"
import * as HttpClientResponse from "effect/http/HttpClientResponse"
import { HackerNews, Preferences } from "#domain"

interface HackerNewsClientShape {
  readonly fetchFeed: (
    feed: Preferences.HackerNewsFeed
  ) => Effect.Effect<HackerNews.HackerNewsFeedData, HackerNews.HackerNewsError>
}

export const HackerNewsRequestTimeout = Context.Reference<Duration.Input>(
  "trendcat/HackerNewsRequestTimeout",
  { defaultValue: () => Duration.seconds(10) }
)

export const HackerNewsFetchConcurrency = Context.Reference<number>(
  "trendcat/HackerNewsFetchConcurrency",
  { defaultValue: () => 10 }
)

const baseUrl = "https://hacker-news.firebaseio.com/v0"

const decodeIds = HttpClientResponse.schemaBodyJson(Schema.Array(Schema.Number))

const decodeItem = HttpClientResponse.schemaBodyJson(Schema.NullOr(HackerNews.RawHackerNewsItem))

const mapHttpError = (
  feed: Preferences.HackerNewsFeed,
  error: HttpClientError.HttpClientError
): HackerNews.HackerNewsHttpStatusError | HackerNews.HackerNewsTransportError =>
  Match.value(error.reason).pipe(
    Match.tagsExhaustive({
      StatusCodeError: (reason) =>
        new HackerNews.HackerNewsHttpStatusError({
          feed,
          status: reason.response.status
        }),
      TransportError: () => new HackerNews.HackerNewsTransportError({ feed, detail: error.message }),
      EncodeError: () => new HackerNews.HackerNewsTransportError({ feed, detail: error.message }),
      InvalidUrlError: () => new HackerNews.HackerNewsTransportError({ feed, detail: error.message }),
      DecodeError: () => new HackerNews.HackerNewsTransportError({ feed, detail: error.message }),
      EmptyBodyError: () => new HackerNews.HackerNewsTransportError({ feed, detail: error.message })
    })
  )

export class HackerNewsClient extends Context.Service<
  HackerNewsClient,
  HackerNewsClientShape
>()("trendcat/HackerNewsClient") {
  static readonly layer: Layer.Layer<HackerNewsClient, never, HttpClient.HttpClient> = Layer.effect(
    this,
    Effect.gen(function* () {
      const baseClient = yield* HttpClient.HttpClient
      const requestTimeout = yield* HackerNewsRequestTimeout
      const fetchConcurrency = yield* HackerNewsFetchConcurrency
      const timeoutMs = Duration.toMillis(requestTimeout)
      const client = HttpClient.filterStatusOk(baseClient)

      const fetchStory = (id: number, nowMs: number): Effect.Effect<Option.Option<HackerNews.HackerNewsStory>> =>
        pipe(
          client.execute(HttpClientRequest.get(`${baseUrl}/item/${id}.json`)),
          Effect.flatMap(decodeItem),
          Effect.map((rawItem) =>
            rawItem === null ? Option.none() : HackerNews.toStory({ raw: rawItem, nowMs })
          ),
          Effect.catch(() => Effect.succeed(Option.none())),
          Effect.timeoutOption(requestTimeout),
          Effect.map(Option.flatten)
        )

      return {
        fetchFeed: (feed) =>
          Effect.gen(function* () {
            const nowMs = yield* Clock.currentTimeMillis
            const ids = yield* pipe(
              client.execute(HttpClientRequest.get(`${baseUrl}/${feed}.json`)),
              Effect.flatMap(decodeIds),
              Effect.map(Array.take(50)),
              Effect.mapError((error) =>
                HttpClientError.isHttpClientError(error)
                  ? mapHttpError(feed, error)
                  : new HackerNews.HackerNewsInvalidFeedError({
                      feed,
                      detail: error.message
                    })
              ),
              Effect.timeoutOrElse({
                duration: requestTimeout,
                orElse: () => Effect.fail(new HackerNews.HackerNewsTimeoutError({ feed, timeoutMs }))
              })
            )
            const maybeStories = yield* Effect.forEach(ids, (id) => fetchStory(id, nowMs), {
              concurrency: fetchConcurrency
            })
            const stories = HackerNews.sortByRank(Array.getSomes(maybeStories))

            return {
              stories,
              feed,
              fetchedAtMs: nowMs
            }
          })
      }
    })
  )
}
