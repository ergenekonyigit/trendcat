import * as Array from "effect/Array"
import * as Option from "effect/Option"
import { evolve } from "effect/ui/UiStruct"
import { FeedState, type GitHub, Preferences } from "#domain"
import * as AppDef from "./AppDef.ts"
import * as Commands from "./Commands.ts"

const initialModel: AppDef.AppModel = {
  preferences: Preferences.defaultPreferences,
  phase: AppDef.ViewPhase.Dashboard(),
  settingsOpen: false,
  nowMs: 0,
  github: FeedState.GitHubFeedState.Loading(),
  hackerNews: FeedState.HackerNewsFeedState.Loading(),
  hackerNewsExpanded: false,
  announcement: ""
}

const matchesGitHubFilters = (
  data: GitHub.GitHubFeedData,
  preferences: Preferences.Preferences
): boolean =>
  (data.language === undefined || data.language === preferences.githubLanguage) &&
  (data.since === undefined || data.since === preferences.githubSince)

const markGitHubRefreshing = (state: FeedState.GitHubFeedState): FeedState.GitHubFeedState =>
  FeedState.GitHubFeedState.match(state, {
    Loading: () => state,

    Ready: ({ data }) => FeedState.GitHubFeedState.Refreshing({ data }),

    Refreshing: () => state,

    RefreshFailed: ({ data }) => FeedState.GitHubFeedState.Refreshing({ data }),

    Failed: () => FeedState.GitHubFeedState.Loading()
  })

const markHackerNewsRefreshing = (state: FeedState.HackerNewsFeedState): FeedState.HackerNewsFeedState =>
  FeedState.HackerNewsFeedState.match(state, {
    Loading: () => state,

    Ready: ({ data }) => FeedState.HackerNewsFeedState.Refreshing({ data }),

    Refreshing: () => state,

    RefreshFailed: ({ data }) => FeedState.HackerNewsFeedState.Refreshing({ data }),

    Failed: () => FeedState.HackerNewsFeedState.Loading()
  })

export const init = AppDef.AppDef.init(($) =>
  $.set(initialModel).run(Commands.BootstrapApp.make())
)

export const update = AppDef.AppDef.update({
  CompletedBootstrap: ($, { preferences, maybeGitHub, maybeHackerNews, nowMs }) => {
    const maybeMatchingGitHub = Option.filter(
      maybeGitHub,
      (data) => matchesGitHubFilters(data, preferences)
    )
    const shouldFetchGitHub = Option.match(maybeMatchingGitHub, {
      onNone: () => true,
      onSome: (data) =>
        !Preferences.isCacheFresh({
          lastFetchedAtMs: data.fetchedAtMs,
          nowMs,
          delaySeconds: preferences.requestDelaySeconds
        })
    })
    const maybeMatchingHackerNews = Option.filter(
      maybeHackerNews,
      (data) => data.feed === preferences.hackerNewsFeed
    )
    const shouldFetchHackerNews = Option.match(maybeMatchingHackerNews, {
      onNone: () => true,
      onSome: (data) =>
        !Preferences.isCacheFresh({
          lastFetchedAtMs: data.fetchedAtMs,
          nowMs,
          delaySeconds: preferences.requestDelaySeconds
        })
    })

    const nextGitHub = Option.match(maybeMatchingGitHub, {
      onNone: () => FeedState.GitHubFeedState.Loading(),
      onSome: (data) =>
        shouldFetchGitHub
          ? FeedState.GitHubFeedState.Refreshing({ data })
          : FeedState.GitHubFeedState.Ready({ data })
    })
    const nextHackerNews = Option.match(maybeMatchingHackerNews, {
      onNone: () => FeedState.HackerNewsFeedState.Loading(),
      onSome: (data) =>
        shouldFetchHackerNews
          ? FeedState.HackerNewsFeedState.Refreshing({ data })
          : FeedState.HackerNewsFeedState.Ready({ data })
    })
    const nextPhase = preferences.splashClock
      ? AppDef.ViewPhase.SplashClock()
      : AppDef.ViewPhase.Dashboard()

    const commands = Array.getSomes([
      shouldFetchGitHub
        ? Option.some(
            Commands.FetchGitHub.make({
              language: preferences.githubLanguage,
              since: preferences.githubSince
            })
          )
        : Option.none(),
      shouldFetchHackerNews
        ? Option.some(Commands.FetchHackerNews.make({ feed: preferences.hackerNewsFeed }))
        : Option.none()
    ])

    const step = $.evolve({
      preferences,
      phase: nextPhase,
      nowMs,
      github: nextGitHub,
      hackerNews: nextHackerNews
    })

    return Array.isReadonlyArrayEmpty(commands) ? step : step.run(...commands)
  },

  DismissedSplash: ($) => $.evolve({ phase: AppDef.ViewPhase.Dashboard() }),

  TickedClock: ($, { nowMs }) => $.evolve({ nowMs }),

  SelectedGitHubLanguage: ($, { language }) => {
    const nextPreferences = evolve($.model.preferences, { githubLanguage: language })
    return $.evolve({
      preferences: nextPreferences,
      github: markGitHubRefreshing
    }).run(
      Commands.PersistPreferences.make({ preferences: nextPreferences }),
      Commands.FetchGitHub.make({ language, since: nextPreferences.githubSince })
    )
  },

  SelectedGitHubSince: ($, { since }) => {
    const nextPreferences = evolve($.model.preferences, { githubSince: since })
    return $.evolve({
      preferences: nextPreferences,
      github: markGitHubRefreshing
    }).run(
      Commands.PersistPreferences.make({ preferences: nextPreferences }),
      Commands.FetchGitHub.make({ language: nextPreferences.githubLanguage, since })
    )
  },

  SelectedHackerNewsFeed: ($, { feed }) => {
    const nextPreferences = evolve($.model.preferences, { hackerNewsFeed: feed })
    return $.evolve({
      preferences: nextPreferences,
      hackerNews: FeedState.HackerNewsFeedState.Loading(),
      hackerNewsExpanded: false
    }).run(
      Commands.PersistPreferences.make({ preferences: nextPreferences }),
      Commands.FetchHackerNews.make({ feed })
    )
  },

  ExpandedHackerNewsFeed: ($) => $.evolve({ hackerNewsExpanded: true }),

  RequestedRefreshAll: ($) =>
    $.evolve({
      github: markGitHubRefreshing,
      hackerNews: markHackerNewsRefreshing,
      announcement: "Refreshing GitHub and Hacker News feeds"
    }).run(
      Commands.FetchGitHub.make({
        language: $.model.preferences.githubLanguage,
        since: $.model.preferences.githubSince
      }),
      Commands.FetchHackerNews.make({ feed: $.model.preferences.hackerNewsFeed })
    ),

  RequestedRetryGitHub: ($) =>
    $.evolve({ github: markGitHubRefreshing }).run(
      Commands.FetchGitHub.make({
        language: $.model.preferences.githubLanguage,
        since: $.model.preferences.githubSince
      })
    ),

  RequestedRetryHackerNews: ($) =>
    $.evolve({ hackerNews: markHackerNewsRefreshing }).run(
      Commands.FetchHackerNews.make({ feed: $.model.preferences.hackerNewsFeed })
    ),

  CompletedGitHubFetch: ($, { data }) => {
    if (!matchesGitHubFilters(data, $.model.preferences)) return $.model

    return $.evolve({
      nowMs: data.fetchedAtMs,
      github: FeedState.GitHubFeedState.Ready({ data })
    })
  },

  FailedGitHubFetch: ($, { language, since, message }) => {
    if (language !== $.model.preferences.githubLanguage || since !== $.model.preferences.githubSince) {
      return $.model
    }

    const nextGitHub = FeedState.GitHubFeedState.match($.model.github, {
      Loading: () => FeedState.GitHubFeedState.Failed({ message }),

      Ready: ({ data }) => FeedState.GitHubFeedState.RefreshFailed({ data, message }),

      Refreshing: ({ data }) => FeedState.GitHubFeedState.RefreshFailed({ data, message }),

      RefreshFailed: ({ data }) => FeedState.GitHubFeedState.RefreshFailed({ data, message }),

      Failed: () => FeedState.GitHubFeedState.Failed({ message })
    })

    return $.evolve({
      github: nextGitHub,
      announcement: message
    })
  },

  CompletedHackerNewsFetch: ($, { data }) => {
    if (data.feed !== $.model.preferences.hackerNewsFeed) return $.model

    return $.evolve({
      nowMs: data.fetchedAtMs,
      hackerNews: FeedState.HackerNewsFeedState.Ready({ data })
    })
  },

  FailedHackerNewsFetch: ($, { feed, message }) => {
    if (feed !== $.model.preferences.hackerNewsFeed) return $.model

    const nextHackerNews = FeedState.HackerNewsFeedState.match($.model.hackerNews, {
      Loading: () => FeedState.HackerNewsFeedState.Failed({ message }),

      Ready: ({ data }) => FeedState.HackerNewsFeedState.RefreshFailed({ data, message }),

      Refreshing: ({ data }) => FeedState.HackerNewsFeedState.RefreshFailed({ data, message }),

      RefreshFailed: ({ data }) => FeedState.HackerNewsFeedState.RefreshFailed({ data, message }),

      Failed: () => FeedState.HackerNewsFeedState.Failed({ message })
    })

    return $.evolve({
      hackerNews: nextHackerNews,
      announcement: message
    })
  },

  ToggledTheme: ($) => {
    const nextTheme = $.model.preferences.theme === "dark" ? "light" : "dark"
    const nextPreferences = evolve($.model.preferences, { theme: nextTheme })
    return $.evolve({
      preferences: nextPreferences,
      announcement: `Switched to ${nextTheme} theme`
    }).run(Commands.PersistPreferences.make({ preferences: nextPreferences }))
  },

  OpenedSettings: ($) => $.evolve({ settingsOpen: true }),

  ClosedSettings: ($) => $.evolve({ settingsOpen: false }),

  ToggledSplashClock: ($, { enabled }) => {
    const nextPreferences = evolve($.model.preferences, { splashClock: enabled })
    return $.evolve({
      preferences: nextPreferences,
      announcement: enabled ? "Digital clock splash screen enabled" : "Digital clock splash screen disabled"
    }).run(Commands.PersistPreferences.make({ preferences: nextPreferences }))
  },

  SelectedRequestDelay: ($, { delaySeconds }) => {
    const nextPreferences = evolve($.model.preferences, { requestDelaySeconds: delaySeconds })
    return $.evolve({
      preferences: nextPreferences
    }).run(Commands.PersistPreferences.make({ preferences: nextPreferences }))
  }
})
