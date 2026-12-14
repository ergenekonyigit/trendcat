import * as Clock from "effect/Clock"
import * as Context from "effect/Context"
import * as Duration from "effect/Duration"
import * as Effect from "effect/Effect"
import * as Layer from "effect/Layer"
import * as Match from "effect/Match"
import * as Option from "effect/Option"
import * as HttpClient from "effect/http/HttpClient"
import type * as HttpClientError from "effect/http/HttpClientError"
import * as HttpClientRequest from "effect/http/HttpClientRequest"
import { GitHub, Languages, Preferences } from "#domain"

interface GitHubClientShape {
  readonly fetchTrending: (params: {
    readonly language: string
    readonly since: Preferences.GitHubSince
  }) => Effect.Effect<GitHub.GitHubFeedData, GitHub.GitHubError>
}

export const GitHubRequestTimeout = Context.Reference<Duration.Input>("trendcat/GitHubRequestTimeout", {
  defaultValue: () => Duration.seconds(10)
})

const mapHttpError = (
  source: GitHub.GitHubSource,
  error: HttpClientError.HttpClientError
): GitHub.GitHubFetchError =>
  Match.value(error.reason).pipe(
    Match.tagsExhaustive({
      StatusCodeError: (reason) => {
        const status = reason.response.status
        return status === 403 || status === 429
          ? new GitHub.GitHubRateLimitedError({ source, status })
          : new GitHub.GitHubHttpStatusError({ source, status })
      },
      TransportError: () => new GitHub.GitHubTransportError({ source, detail: error.message }),
      EncodeError: () => new GitHub.GitHubTransportError({ source, detail: error.message }),
      InvalidUrlError: () => new GitHub.GitHubTransportError({ source, detail: error.message }),
      DecodeError: () => new GitHub.GitHubTransportError({ source, detail: error.message }),
      EmptyBodyError: () => new GitHub.GitHubTransportError({ source, detail: error.message })
    })
  )

export class GitHubClient extends Context.Service<GitHubClient, GitHubClientShape>()("trendcat/GitHubClient") {
  static readonly makeLayer = (options?: {
    readonly trendingBaseUrl?: string | undefined
  }): Layer.Layer<GitHubClient, never, HttpClient.HttpClient> =>
    Layer.effect(
      this,
      Effect.gen(function* () {
        const baseClient = yield* HttpClient.HttpClient
        const requestTimeout = yield* GitHubRequestTimeout
        const timeoutMs = Duration.toMillis(requestTimeout)
        const client = HttpClient.filterStatusOk(baseClient)

        const fetchFromTrendingHtml = (params: {
          readonly requestedLanguage: string
          readonly language: string
          readonly since: Preferences.GitHubSince
          readonly resolvedLanguage: Option.Option<string>
          readonly nowMs: number
        }) =>
          Effect.gen(function* () {
            const url = GitHub.trendingUrl({
              language: params.language,
              since: params.since,
              baseUrl: options?.trendingBaseUrl
            })
            const response = yield* Effect.mapError(
              client.execute(HttpClientRequest.get(url)),
              (error) => mapHttpError("trending", error)
            )
            const html = yield* Effect.mapError(
              response.text,
              (error) => mapHttpError("trending", error)
            )
            const repos = yield* GitHub.parseTrendingHtml(html)

            return {
              repos,
              source: "trending" as const,
              resolvedLanguage: params.resolvedLanguage,
              language: params.requestedLanguage,
              since: params.since,
              fetchedAtMs: params.nowMs
            }
          }).pipe(
            Effect.timeoutOrElse({
              duration: requestTimeout,
              orElse: () => Effect.fail(new GitHub.GitHubTimeoutError({ source: "trending", timeoutMs }))
            })
          )

        const fetchFromSearchApi = (params: {
          readonly requestedLanguage: string
          readonly language: string
          readonly since: Preferences.GitHubSince
          readonly resolvedLanguage: Option.Option<string>
          readonly nowMs: number
        }) =>
          Effect.gen(function* () {
            const url = GitHub.searchApiUrl({
              language: params.language,
              since: params.since,
              nowMs: params.nowMs
            })
            const request = HttpClientRequest.setHeader(
              HttpClientRequest.get(url),
              "Accept",
              "application/vnd.github+json"
            )
            const response = yield* Effect.mapError(
              client.execute(request),
              (error) => mapHttpError("search", error)
            )
            const rawJson = yield* Effect.mapError(
              response.json,
              (error) => mapHttpError("search", error)
            )
            const repos = yield* GitHub.decodeSearchResponse(rawJson)

            return {
              repos,
              source: "search" as const,
              resolvedLanguage: params.resolvedLanguage,
              language: params.requestedLanguage,
              since: params.since,
              fetchedAtMs: params.nowMs
            }
          }).pipe(
            Effect.timeoutOrElse({
              duration: requestTimeout,
              orElse: () => Effect.fail(new GitHub.GitHubTimeoutError({ source: "search", timeoutMs }))
            })
          )

        const resolveLanguage = (
          language: string
        ): Effect.Effect<{ readonly language: string; readonly resolvedLanguage: Option.Option<string> }> => {
          if (language === "rand") {
            return Effect.map(Languages.pickRandomPopular, (picked) => ({
              language: picked.urlParam,
              resolvedLanguage: Option.some(picked.name)
            }))
          }

          return Effect.succeed({
            language,
            resolvedLanguage: Option.none()
          })
        }

        return {
          fetchTrending: (params) =>
            Effect.gen(function* () {
              const nowMs = yield* Clock.currentTimeMillis
              const resolved = yield* resolveLanguage(params.language)
              const target = {
                requestedLanguage: params.language,
                language: resolved.language,
                since: params.since,
                resolvedLanguage: resolved.resolvedLanguage,
                nowMs
              }

              return yield* Effect.catch(fetchFromTrendingHtml(target), () => fetchFromSearchApi(target))
            })
        }
      })
    )

  static readonly layer: Layer.Layer<GitHubClient, never, HttpClient.HttpClient> = this.makeLayer()
}
