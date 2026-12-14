import * as Clock from "effect/Clock"
import * as Effect from "effect/Effect"
import * as Layer from "effect/Layer"
import * as Schema from "effect/Schema"
import { Command } from "effect/ui"
import { Preferences } from "#domain"
import { GitHubClient, HackerNewsClient, PreferencesStorage, ThemeSync } from "#services"
import * as AppDef from "./AppDef.ts"

export class BootstrapApp extends Command.Service<BootstrapApp>()("trendcat/BootstrapApp", {
  args: {},
  success: AppDef.AppMessage
}) {
  static readonly layer = this.toLayer(
    Effect.gen(function* () {
      const storage = yield* PreferencesStorage
      const themeSync = yield* ThemeSync

      return () =>
        Effect.gen(function* () {
          const preferences = yield* storage.loadPreferences
          yield* themeSync.apply(preferences.theme)
          const maybeGitHub = yield* storage.loadCachedGitHub
          const maybeHackerNews = yield* storage.loadCachedHackerNews
          const nowMs = yield* Clock.currentTimeMillis

          return AppDef.AppMessage.CompletedBootstrap({
            preferences,
            maybeGitHub,
            maybeHackerNews,
            nowMs
          })
        })
    })
  )
}

export class FetchGitHub extends Command.Service<FetchGitHub>()("trendcat/FetchGitHub", {
  args: {
    language: Schema.String,
    since: Preferences.GitHubSince
  },
  success: AppDef.AppMessage,
  mode: "switch"
}) {
  static readonly layer = this.toLayer(
    Effect.gen(function* () {
      const github = yield* GitHubClient
      const storage = yield* PreferencesStorage

      return ({ language, since }) =>
        github.fetchTrending({ language, since }).pipe(
          Effect.tap((data) => storage.saveCachedGitHub(data)),
          Effect.match({
            onSuccess: (data) => AppDef.AppMessage.CompletedGitHubFetch({ data }),
            onFailure: (error) =>
              AppDef.AppMessage.FailedGitHubFetch({
                language,
                since,
                message: error.message
              })
          })
        )
    })
  )
}

export class FetchHackerNews extends Command.Service<FetchHackerNews>()("trendcat/FetchHackerNews", {
  args: {
    feed: Preferences.HackerNewsFeed
  },
  success: AppDef.AppMessage,
  mode: "switch"
}) {
  static readonly layer = this.toLayer(
    Effect.gen(function* () {
      const hackerNews = yield* HackerNewsClient
      const storage = yield* PreferencesStorage

      return ({ feed }) =>
        hackerNews.fetchFeed(feed).pipe(
          Effect.tap((data) => storage.saveCachedHackerNews(data)),
          Effect.match({
            onSuccess: (data) => AppDef.AppMessage.CompletedHackerNewsFetch({ data }),
            onFailure: (error) =>
              AppDef.AppMessage.FailedHackerNewsFetch({
                feed,
                message: error.message
              })
          })
        )
    })
  )
}

export class PersistPreferences extends Command.Service<PersistPreferences>()("trendcat/PersistPreferences", {
  args: {
    preferences: Preferences.Preferences
  },
  mode: "queue"
}) {
  static readonly layer = this.toLayer(
    Effect.gen(function* () {
      const storage = yield* PreferencesStorage
      const themeSync = yield* ThemeSync

      return ({ preferences }) =>
        Effect.gen(function* () {
          yield* themeSync.apply(preferences.theme)
          yield* storage.savePreferences(preferences)
        })
    })
  )
}

export const layerLive = Layer.mergeAll(
  BootstrapApp.layer,
  FetchGitHub.layer,
  FetchHackerNews.layer,
  PersistPreferences.layer
)
