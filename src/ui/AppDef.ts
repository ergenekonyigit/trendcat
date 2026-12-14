import * as Schema from "effect/Schema"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"
import { FeedState, GitHub, HackerNews, Preferences } from "#domain"

export const ViewPhase = UiSchema.TaggedEnum({
  SplashClock: {},
  Dashboard: {}
})

export type ViewPhase = typeof ViewPhase.Type

export const AppModel = Schema.Struct({
  preferences: Preferences.Preferences,
  phase: ViewPhase,
  settingsOpen: Schema.Boolean,
  nowMs: Schema.Number,
  github: FeedState.GitHubFeedState,
  hackerNews: FeedState.HackerNewsFeedState,
  hackerNewsExpanded: Schema.Boolean,
  announcement: Schema.String
})

export type AppModel = typeof AppModel.Type

export const AppMessage = UiSchema.TaggedEnum({
  CompletedBootstrap: {
    preferences: Preferences.Preferences,
    maybeGitHub: Schema.Option(GitHub.GitHubFeedData),
    maybeHackerNews: Schema.Option(HackerNews.HackerNewsFeedData),
    nowMs: Schema.Number
  },
  DismissedSplash: {},
  TickedClock: {
    nowMs: Schema.Number
  },
  SelectedGitHubLanguage: {
    language: Schema.String
  },
  SelectedGitHubSince: {
    since: Preferences.GitHubSince
  },
  SelectedHackerNewsFeed: {
    feed: Preferences.HackerNewsFeed
  },
  ExpandedHackerNewsFeed: {},
  RequestedRefreshAll: {},
  RequestedRetryGitHub: {},
  RequestedRetryHackerNews: {},
  CompletedGitHubFetch: {
    data: GitHub.GitHubFeedData
  },
  FailedGitHubFetch: {
    language: Schema.String,
    since: Preferences.GitHubSince,
    message: Schema.String
  },
  CompletedHackerNewsFetch: {
    data: HackerNews.HackerNewsFeedData
  },
  FailedHackerNewsFetch: {
    feed: Preferences.HackerNewsFeed,
    message: Schema.String
  },
  ToggledTheme: {},
  OpenedSettings: {},
  ClosedSettings: {},
  ToggledSplashClock: {
    enabled: Schema.Boolean
  },
  SelectedRequestDelay: {
    delaySeconds: Preferences.RequestDelaySeconds
  }
})

export type AppMessage = typeof AppMessage.Type

export const AppDef = Html.component({
  name: "TrendcatApp",
  model: AppModel,
  message: AppMessage
})
