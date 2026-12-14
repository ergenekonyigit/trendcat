import { assert, describe, it } from "@effect/vitest"
import * as Array from "effect/Array"
import * as Effect from "effect/Effect"
import * as Layer from "effect/Layer"
import * as Option from "effect/Option"
import { Component } from "effect/ui"
import { HtmlLocator, HtmlPlay, HtmlScene } from "effect/ui/html/testing"
import { Locator, Story, TestHost } from "effect/ui/testing"
import { GitHub, HackerNews, Preferences } from "#domain"
import { GitHubClient, HackerNewsClient, PreferencesStorage, ThemeSync } from "#services"
import { App, AppDef, Commands } from "#ui"

const sampleRepo: GitHub.GitHubRepo = {
  author: "Effect-TS",
  name: "effect",
  url: "https://github.com/Effect-TS/effect",
  description: "Build production-grade software in TypeScript.",
  language: Option.some("TypeScript"),
  languageColor: Option.some("#3178c6"),
  stars: 9200,
  forks: 900,
  currentPeriodStars: Option.some(120),
  builtBy: [
    {
      username: "tim-smart",
      href: "https://github.com/tim-smart",
      avatar: "https://avatars.githubusercontent.com/u/40680?s=40&v=4"
    }
  ]
}

const typescriptWeeklyRepo: GitHub.GitHubRepo = {
  author: "acme",
  name: "ts-weekly-tool",
  url: "https://github.com/acme/ts-weekly-tool",
  description: "Type-safe CLI utilities.",
  language: Option.some("TypeScript"),
  languageColor: Option.some("#3178c6"),
  stars: 4100,
  forks: 250,
  currentPeriodStars: Option.some(85),
  builtBy: []
}

const sampleGitHubFeed = (params?: {
  readonly repos?: ReadonlyArray<GitHub.GitHubRepo>
  readonly resolvedLanguage?: Option.Option<string>
}): GitHub.GitHubFeedData => ({
  repos: params?.repos ?? [sampleRepo],
  source: "trending",
  resolvedLanguage: params?.resolvedLanguage ?? Option.none(),
  fetchedAtMs: 1_700_000_000_000
})

const topStory: HackerNews.HackerNewsStory = {
  id: 101,
  title: "Effect v4.2 released with typed UI runtime",
  url: Option.some("https://effect.website/blog/effect-4-2"),
  score: 342,
  by: "mikearnaldi",
  timeUnixSeconds: 1_699_996_400,
  descendants: 48,
  rank: 10
}

const showStory: HackerNews.HackerNewsStory = {
  id: 202,
  title: "Show HN: Trendcat in pure Effect UI",
  url: Option.none(),
  score: 189,
  by: "ergenekonyigit",
  timeUnixSeconds: 1_699_999_000,
  descendants: 1,
  rank: 20
}

const sampleHackerNewsFeed = (params?: {
  readonly feed?: Preferences.HackerNewsFeed
  readonly stories?: ReadonlyArray<HackerNews.HackerNewsStory>
}): HackerNews.HackerNewsFeedData => ({
  stories: params?.stories ?? [topStory],
  feed: params?.feed ?? "topstories",
  fetchedAtMs: 1_700_000_000_000
})

const hydrateDashboard = (
  scene: HtmlScene.Steps<typeof App>
): HtmlScene.Steps<typeof App> => {
  scene
    .expectExact(Commands.BootstrapApp.make())
    .resolve(
      Commands.BootstrapApp,
      AppDef.AppMessage.CompletedBootstrap({
        preferences: Preferences.defaultPreferences,
        maybeGitHub: Option.none(),
        maybeHackerNews: Option.none(),
        nowMs: 1_700_000_000_000
      })
    )
    .expectExact(
      Commands.FetchGitHub.make({ language: "", since: "daily" }),
      Commands.FetchHackerNews.make({ feed: "topstories" })
    )
    .resolve(Commands.FetchGitHub, AppDef.AppMessage.CompletedGitHubFetch({ data: sampleGitHubFeed() }))
    .resolve(Commands.FetchHackerNews, AppDef.AppMessage.CompletedHackerNewsFetch({ data: sampleHackerNewsFeed() }))
    .expectNone()

  return scene
}

describe("Trendcat App Scene", () => {
  it.effect("bootstraps feeds and renders GitHub and Hacker News columns", () =>
    Effect.gen(function* () {
      const scene = yield* HtmlScene.make(App, {})

      scene
        .expectExact(Commands.BootstrapApp.make())
        .expect(Locator.attr("aria-busy", "true"))
        .toHaveCount(2)
        .resolve(
          Commands.BootstrapApp,
          AppDef.AppMessage.CompletedBootstrap({
            preferences: Preferences.defaultPreferences,
            maybeGitHub: Option.none(),
            maybeHackerNews: Option.none(),
            nowMs: 1_700_000_000_000
          })
        )
        .expectExact(
          Commands.FetchGitHub.make({ language: "", since: "daily" }),
          Commands.FetchHackerNews.make({ feed: "topstories" })
        )
        .resolve(Commands.FetchGitHub, AppDef.AppMessage.CompletedGitHubFetch({ data: sampleGitHubFeed() }))
        .resolve(Commands.FetchHackerNews, AppDef.AppMessage.CompletedHackerNewsFetch({ data: sampleHackerNewsFeed() }))
        .expectNone()
        .expect(HtmlLocator.role("heading", { name: "GitHub" }))
        .toExist()
        .expect(HtmlLocator.role("heading", { name: "Hacker News" }))
        .toExist()
        .expect(Locator.text("+120 today"))
        .toExist()
        .expect(Locator.text("effect"))
        .toExist()
        .expect(Locator.text("Effect-TS /"))
        .toExist()
        .expect(Locator.text("Effect v4.2 released with typed UI runtime"))
        .toExist()
        .expect(Locator.text("48 comments"))
        .toExist()
    })
  )

  it.effect("filters GitHub repositories by language and time window", () =>
    Effect.gen(function* () {
      const scene = yield* HtmlScene.make(App, {})

      hydrateDashboard(scene)

      scene
        .change(HtmlLocator.label("GitHub language"), "typescript")
        .expectExact(
          Commands.PersistPreferences.make({
            preferences: { ...Preferences.defaultPreferences, githubLanguage: "typescript" }
          }),
          Commands.FetchGitHub.make({ language: "typescript", since: "daily" })
        )
        .resolve(Commands.PersistPreferences, Component.noop)
        .resolve(
          Commands.FetchGitHub,
          AppDef.AppMessage.CompletedGitHubFetch({
            data: sampleGitHubFeed({
              repos: [typescriptWeeklyRepo],
              resolvedLanguage: Option.some("typescript")
            })
          })
        )
        .expect(Locator.text("typescript"))
        .toExist()
        .expect(Locator.text("ts-weekly-tool"))
        .toExist()
        .click(HtmlLocator.role("button", { name: "This week" }))
        .expectExact(
          Commands.PersistPreferences.make({
            preferences: {
              ...Preferences.defaultPreferences,
              githubLanguage: "typescript",
              githubSince: "weekly"
            }
          }),
          Commands.FetchGitHub.make({ language: "typescript", since: "weekly" })
        )
        .resolve(Commands.PersistPreferences, Component.noop)
        .resolve(
          Commands.FetchGitHub,
          AppDef.AppMessage.CompletedGitHubFetch({
            data: sampleGitHubFeed({
              repos: [typescriptWeeklyRepo],
              resolvedLanguage: Option.some("typescript")
            })
          })
        )
        .expect(HtmlLocator.role("button", { name: "This week" }))
        .toHaveAttribute("aria-pressed", "true")
        .expect(HtmlLocator.label("GitHub language"))
        .toHaveValue("typescript")
        .expectLazyReused()
    })
  )

  it.effect("offers a clear reset action when filtered GitHub results are empty", () =>
    Effect.gen(function* () {
      const scene = yield* HtmlScene.make(App, {})

      hydrateDashboard(scene)

      scene
        .change(HtmlLocator.label("GitHub language"), "typescript")
        .expectExact(
          Commands.PersistPreferences.make({
            preferences: { ...Preferences.defaultPreferences, githubLanguage: "typescript" }
          }),
          Commands.FetchGitHub.make({ language: "typescript", since: "daily" })
        )
        .resolve(Commands.PersistPreferences, Component.noop)
        .resolve(
          Commands.FetchGitHub,
          AppDef.AppMessage.CompletedGitHubFetch({
            data: sampleGitHubFeed({
              repos: [],
              resolvedLanguage: Option.some("typescript")
            })
          })
        )
        .click(HtmlLocator.role("button", { name: "Show all languages" }))
        .expectExact(
          Commands.PersistPreferences.make({ preferences: Preferences.defaultPreferences }),
          Commands.FetchGitHub.make({ language: "", since: "daily" })
        )
        .resolve(Commands.PersistPreferences, Component.noop)
        .resolve(Commands.FetchGitHub, AppDef.AppMessage.CompletedGitHubFetch({ data: sampleGitHubFeed() }))
        .expect(Locator.text("effect"))
        .toExist()
    })
  )

  it.effect("switches Hacker News feed category", () =>
    Effect.gen(function* () {
      const scene = yield* HtmlScene.make(App, {})

      hydrateDashboard(scene)

      scene
        .click(HtmlLocator.role("button", { name: "Show" }))
        .expectExact(
          Commands.PersistPreferences.make({
            preferences: { ...Preferences.defaultPreferences, hackerNewsFeed: "showstories" }
          }),
          Commands.FetchHackerNews.make({ feed: "showstories" })
        )
        .resolve(Commands.PersistPreferences, Component.noop)
        .resolve(
          Commands.FetchHackerNews,
          AppDef.AppMessage.CompletedHackerNewsFetch({
            data: sampleHackerNewsFeed({
              feed: "showstories",
              stories: [showStory]
            })
          })
        )
        .expect(HtmlLocator.role("button", { name: "Show" }))
        .toHaveAttribute("aria-pressed", "true")
        .expect(Locator.text("Show HN: Trendcat in pure Effect UI"))
        .toExist()
        .expect(Locator.text("1 comment"))
        .toExist()
    })
  )

  it.effect("toggles theme and announces change in live status region", () =>
    Effect.gen(function* () {
      const scene = yield* HtmlScene.make(App, {})

      hydrateDashboard(scene)

      scene
        .click(HtmlLocator.role("button", { name: "Switch to dark theme" }))
        .expectExact(
          Commands.PersistPreferences.make({
            preferences: { ...Preferences.defaultPreferences, theme: "dark" }
          })
        )
        .resolve(Commands.PersistPreferences, Component.noop)
        .expect(HtmlLocator.role("button", { name: "Switch to light theme" }))
        .toExist()
        .expect(HtmlLocator.role("status"))
        .toHaveText("Switched to dark theme")
    })
  )

  it.effect("shows error state on failed GitHub fetch and retries cleanly", () =>
    Effect.gen(function* () {
      const scene = yield* HtmlScene.make(App, {})

      scene
        .expectExact(Commands.BootstrapApp.make())
        .resolve(
          Commands.BootstrapApp,
          AppDef.AppMessage.CompletedBootstrap({
            preferences: Preferences.defaultPreferences,
            maybeGitHub: Option.none(),
            maybeHackerNews: Option.none(),
            nowMs: 1_700_000_000_000
          })
        )
        .expectExact(
          Commands.FetchGitHub.make({ language: "", since: "daily" }),
          Commands.FetchHackerNews.make({ feed: "topstories" })
        )
        .resolve(
          Commands.FetchGitHub,
          AppDef.AppMessage.FailedGitHubFetch({
            language: "",
            since: "daily",
            message: "GitHub unreachable"
          })
        )
        .resolve(Commands.FetchHackerNews, AppDef.AppMessage.CompletedHackerNewsFetch({ data: sampleHackerNewsFeed() }))
        .expect(HtmlLocator.role("alert"))
        .toHaveText(/GitHub unreachable/)
        .click(HtmlLocator.role("button", { name: "Try again" }))
        .expectExact(Commands.FetchGitHub.make({ language: "", since: "daily" }))
        .resolve(Commands.FetchGitHub, AppDef.AppMessage.CompletedGitHubFetch({ data: sampleGitHubFeed() }))
        .expect(HtmlLocator.role("alert"))
        .toBeAbsent()
        .expect(Locator.text("effect"))
        .toExist()
    })
  )

  it.effect("shows splash clock when enabled and dismisses on keydown", () =>
    Effect.gen(function* () {
      const scene = yield* HtmlScene.make(App, {})

      scene
        .expectExact(Commands.BootstrapApp.make())
        .resolve(
          Commands.BootstrapApp,
          AppDef.AppMessage.CompletedBootstrap({
            preferences: {
              ...Preferences.defaultPreferences,
              splashClock: true,
              requestDelaySeconds: 300
            },
            maybeGitHub: Option.some(sampleGitHubFeed()),
            maybeHackerNews: Option.some(sampleHackerNewsFeed()),
            nowMs: 1_700_000_000_000
          })
        )
        .expectNone()
        .expect(Locator.tag("time"))
        .toExist()
        .expect(HtmlLocator.role("heading", { name: "GitHub" }))
        .toBeAbsent()
        .fireDocument("keydown", { key: "Enter" })
        .expect(HtmlLocator.role("heading", { name: "GitHub" }))
        .toExist()
        .expect(HtmlLocator.role("heading", { name: "Hacker News" }))
        .toExist()
    })
  )

  it.effect("shows 20 Hacker News stories initially, expands on Show more, and resets on feed switch", () =>
    Effect.gen(function* () {
      const scene = yield* HtmlScene.make(App, {})
      const makeStories = (count: number): ReadonlyArray<HackerNews.HackerNewsStory> =>
        Array.makeBy(count, (index) => ({
          ...topStory,
          id: 1000 + index,
          title: `HN Story ${index + 1}`,
          rank: 100 - index
        }))

      scene
        .expectExact(Commands.BootstrapApp.make())
        .resolve(
          Commands.BootstrapApp,
          AppDef.AppMessage.CompletedBootstrap({
            preferences: Preferences.defaultPreferences,
            maybeGitHub: Option.none(),
            maybeHackerNews: Option.none(),
            nowMs: 1_700_000_000_000
          })
        )
        .expectExact(
          Commands.FetchGitHub.make({ language: "", since: "daily" }),
          Commands.FetchHackerNews.make({ feed: "topstories" })
        )
        .resolve(Commands.FetchGitHub, AppDef.AppMessage.CompletedGitHubFetch({ data: sampleGitHubFeed() }))
        .resolve(
          Commands.FetchHackerNews,
          AppDef.AppMessage.CompletedHackerNewsFetch({
            data: sampleHackerNewsFeed({ stories: makeStories(25) })
          })
        )
        .expect(Locator.text("HN Story 20"))
        .toExist()
        .expect(Locator.text("HN Story 21"))
        .toBeAbsent()
        .expect(HtmlLocator.role("button", { name: "Show 5 more stories" }))
        .toExist()
        .click(HtmlLocator.role("button", { name: "Show 5 more stories" }))
        .expect(Locator.text("HN Story 25"))
        .toExist()
        .expect(HtmlLocator.role("button", { name: "Show 5 more stories" }))
        .toBeAbsent()
        .click(HtmlLocator.role("button", { name: "Show" }))
        .expectExact(
          Commands.PersistPreferences.make({
            preferences: { ...Preferences.defaultPreferences, hackerNewsFeed: "showstories" }
          }),
          Commands.FetchHackerNews.make({ feed: "showstories" })
        )
        .resolve(Commands.PersistPreferences, Component.noop)
        .resolve(
          Commands.FetchHackerNews,
          AppDef.AppMessage.CompletedHackerNewsFetch({
            data: sampleHackerNewsFeed({
              feed: "showstories",
              stories: makeStories(25)
            })
          })
        )
        .expect(Locator.text("HN Story 20"))
        .toExist()
        .expect(Locator.text("HN Story 21"))
        .toBeAbsent()
        .expect(HtmlLocator.role("button", { name: "Show 5 more stories" }))
        .toExist()
    })
  )

  it.effect("interrupts superseded GitHub fetches via switch mode", () =>
    Effect.gen(function* () {
      const scene = yield* HtmlScene.make(App, {})

      hydrateDashboard(scene)

      scene
        .click(HtmlLocator.role("button", { name: "This week" }))
        .expectExact(
          Commands.PersistPreferences.make({
            preferences: { ...Preferences.defaultPreferences, githubSince: "weekly" }
          }),
          Commands.FetchGitHub.make({ language: "", since: "weekly" })
        )
        .click(HtmlLocator.role("button", { name: "This month" }))

      assert.strictEqual(scene.interrupted.length, 1)

      scene
        .resolve(Commands.PersistPreferences, Component.noop)
        .resolve(Commands.PersistPreferences, Component.noop)
        .resolve(
          Commands.FetchGitHub,
          AppDef.AppMessage.CompletedGitHubFetch({
            data: {
              ...sampleGitHubFeed({ repos: [sampleRepo] }),
              language: "",
              since: "monthly"
            }
          })
        )
        .expect(Locator.text("+120 this month"))
        .toExist()
    })
  )

  it.effect("ignores late CompletedGitHubFetch and FailedGitHubFetch messages for stale filters", () =>
    Effect.gen(function* () {
      const story = yield* Story.make(App, {})

      story
        .expectExact(Commands.BootstrapApp.make())
        .resolve(
          Commands.BootstrapApp,
          AppDef.AppMessage.CompletedBootstrap({
            preferences: Preferences.defaultPreferences,
            maybeGitHub: Option.none(),
            maybeHackerNews: Option.none(),
            nowMs: 1_700_000_000_000
          })
        )
        .resolve(Commands.FetchGitHub, AppDef.AppMessage.CompletedGitHubFetch({ data: sampleGitHubFeed() }))
        .resolve(Commands.FetchHackerNews, AppDef.AppMessage.CompletedHackerNewsFetch({ data: sampleHackerNewsFeed() }))
        .send(AppDef.AppMessage.SelectedGitHubSince({ since: "monthly" }))
        .expectExact(
          Commands.PersistPreferences.make({
            preferences: { ...Preferences.defaultPreferences, githubSince: "monthly" }
          }),
          Commands.FetchGitHub.make({ language: "", since: "monthly" })
        )
        .send(
          AppDef.AppMessage.CompletedGitHubFetch({
            data: {
              ...sampleGitHubFeed({ repos: [typescriptWeeklyRepo] }),
              language: "",
              since: "weekly"
            }
          })
        )
        .send(
          AppDef.AppMessage.FailedGitHubFetch({
            language: "",
            since: "weekly",
            message: "stale failure"
          })
        )
        .check((current) => {
          assert.strictEqual(current.model.github._tag, "Refreshing")
          assert.strictEqual(current.model.github._tag === "Refreshing" && current.model.github.data.repos[0]?.name, "effect")
        })
        .resolve(Commands.PersistPreferences, Component.noop)
        .resolve(
          Commands.FetchGitHub,
          AppDef.AppMessage.CompletedGitHubFetch({
            data: {
              ...sampleGitHubFeed({ repos: [typescriptWeeklyRepo] }),
              language: "",
              since: "monthly"
            }
          })
        )
        .check((current) => {
          assert.strictEqual(current.model.github._tag, "Ready")
          assert.strictEqual(current.model.github._tag === "Ready" && current.model.github.data.repos[0]?.name, "ts-weekly-tool")
        })
    })
  )

  it.effect("preserves cached repos through RefreshFailed and clears alert after retry succeeds", () =>
    Effect.gen(function* () {
      const scene = yield* HtmlScene.make(App, {})

      hydrateDashboard(scene)

      scene
        .click(HtmlLocator.role("button", { name: "Refresh feeds" }))
        .expect(Locator.attr("aria-busy", "true"))
        .toHaveCount(2)
        .expectExact(
          Commands.FetchGitHub.make({ language: "", since: "daily" }),
          Commands.FetchHackerNews.make({ feed: "topstories" })
        )
        .resolve(
          Commands.FetchGitHub,
          AppDef.AppMessage.FailedGitHubFetch({
            language: "",
            since: "daily",
            message: "GitHub API rate limit reached"
          })
        )
        .resolve(
          Commands.FetchHackerNews,
          AppDef.AppMessage.CompletedHackerNewsFetch({ data: sampleHackerNewsFeed() })
        )
        .expect(HtmlLocator.role("alert"))
        .toHaveText(/rate limit/)
        .expect(Locator.text("effect"))
        .toExist()
        .click(HtmlLocator.role("button", { name: "Retry" }))
        .expectExact(Commands.FetchGitHub.make({ language: "", since: "daily" }))
        .resolve(Commands.FetchGitHub, AppDef.AppMessage.CompletedGitHubFetch({ data: sampleGitHubFeed() }))
        .expect(HtmlLocator.role("alert"))
        .toBeAbsent()
        .expect(Locator.text("effect"))
        .toExist()
    })
  )
})

const testServicesLayer = Layer.mergeAll(
  PreferencesStorage.layerMemory(),
  ThemeSync.layerNoop,
  Layer.succeed(GitHubClient, {
    fetchTrending: ({ language }) =>
      Effect.succeed(
        sampleGitHubFeed({
          resolvedLanguage: language === "" ? Option.none() : Option.some(language)
        })
      )
  }),
  Layer.succeed(HackerNewsClient, {
    fetchFeed: (feed) => Effect.succeed(sampleHackerNewsFeed({ feed }))
  })
)

const testPlayLayer = Layer.mergeAll(
  TestHost.layer(),
  testServicesLayer,
  Commands.layerLive.pipe(Layer.provide(testServicesLayer))
)

describe("Trendcat Settings Dialog Play", () => {
  it.effect("opens Settings dialog, persists splash clock and request delay, and closes", () =>
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(App, {})
      const storage = yield* PreferencesStorage

      yield* play.expect(HtmlLocator.role("heading", { name: "GitHub" })).toExist()
      yield* play.click(HtmlLocator.role("button", { name: "Settings" }))
      yield* play.expect(HtmlLocator.role("dialog", { name: "Settings" })).toExist()

      yield* play.click(HtmlLocator.role("checkbox", { name: "Show digital clock on new tab" }))
      yield* play.expect(HtmlLocator.role("checkbox", { name: "Show digital clock on new tab" })).toBeChecked(true)

      yield* play.change(HtmlLocator.label("Refresh interval"), "1800")

      const saved = yield* storage.loadPreferences
      assert.strictEqual(saved.splashClock, true)
      assert.strictEqual(saved.requestDelaySeconds, 1800)

      yield* play.click(HtmlLocator.role("button", { name: "Close settings" }))
      yield* play.expect(HtmlLocator.role("dialog", { name: "Settings" })).toBeAbsent()
      assert.isDefined(play.root)
    }).pipe(Effect.provide(testPlayLayer))
  )
})
