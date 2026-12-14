import * as Array from "effect/Array"
import * as Schema from "effect/Schema"

export const GitHubSince = Schema.Literals(["daily", "weekly", "monthly"])

export type GitHubSince = typeof GitHubSince.Type

export const HackerNewsFeed = Schema.Literals(["topstories", "newstories", "showstories"])

export type HackerNewsFeed = typeof HackerNewsFeed.Type

export const RequestDelaySeconds = Schema.Literals([0, 60, 300, 600, 900, 1800])

export type RequestDelaySeconds = typeof RequestDelaySeconds.Type

export const ThemeMode = Schema.Literals(["light", "dark"])

export type ThemeMode = typeof ThemeMode.Type

export const Preferences = Schema.Struct({
  theme: ThemeMode,
  splashClock: Schema.Boolean,
  requestDelaySeconds: RequestDelaySeconds,
  githubLanguage: Schema.String,
  githubSince: GitHubSince,
  hackerNewsFeed: HackerNewsFeed
})

export type Preferences = typeof Preferences.Type

export const defaultPreferences: Preferences = {
  theme: "light",
  splashClock: false,
  requestDelaySeconds: 0,
  githubLanguage: "",
  githubSince: "daily",
  hackerNewsFeed: "topstories"
}

const delayLabels: globalThis.Record<RequestDelaySeconds, string> = {
  0: "Every visit",
  60: "1 minute",
  300: "5 minutes",
  600: "10 minutes",
  900: "15 minutes",
  1800: "30 minutes"
}

const sinceLabels: globalThis.Record<GitHubSince, string> = {
  daily: "Today",
  weekly: "This week",
  monthly: "This month"
}

const hackerNewsFeedLabels: globalThis.Record<HackerNewsFeed, string> = {
  topstories: "Top",
  newstories: "New",
  showstories: "Show"
}

export const delayOptions: ReadonlyArray<{ readonly value: RequestDelaySeconds; readonly label: string }> =
  Array.map(RequestDelaySeconds.literals, (value) => ({ value, label: delayLabels[value] }))

export const sinceOptions: ReadonlyArray<{ readonly value: GitHubSince; readonly label: string }> =
  Array.map(GitHubSince.literals, (value) => ({ value, label: sinceLabels[value] }))

export const hackerNewsFeedOptions: ReadonlyArray<{ readonly value: HackerNewsFeed; readonly label: string }> =
  Array.map(HackerNewsFeed.literals, (value) => ({ value, label: hackerNewsFeedLabels[value] }))

export const isCacheFresh = (params: {
  readonly lastFetchedAtMs: number
  readonly nowMs: number
  readonly delaySeconds: RequestDelaySeconds
}): boolean =>
  params.delaySeconds > 0 && params.nowMs - params.lastFetchedAtMs < params.delaySeconds * 1000
