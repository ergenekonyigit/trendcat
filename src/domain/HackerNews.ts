import * as Array from "effect/Array"
import * as Option from "effect/Option"
import * as Order from "effect/Order"
import * as Schema from "effect/Schema"
import * as Preferences from "./Preferences.ts"

export const HackerNewsStory = Schema.Struct({
  id: Schema.Number,
  title: Schema.String,
  url: Schema.Option(Schema.String),
  score: Schema.Number,
  by: Schema.String,
  timeUnixSeconds: Schema.Number,
  descendants: Schema.Number,
  rank: Schema.Number
})

export type HackerNewsStory = typeof HackerNewsStory.Type

export const HackerNewsFeedData = Schema.Struct({
  stories: Schema.Array(HackerNewsStory),
  feed: Preferences.HackerNewsFeed,
  fetchedAtMs: Schema.Number
})

export type HackerNewsFeedData = typeof HackerNewsFeedData.Type

export const RawHackerNewsItem = Schema.Struct({
  id: Schema.Number,
  title: Schema.optional(Schema.String),
  url: Schema.optional(Schema.String),
  score: Schema.optional(Schema.Number),
  by: Schema.optional(Schema.String),
  time: Schema.optional(Schema.Number),
  descendants: Schema.optional(Schema.Number),
  deleted: Schema.optional(Schema.Boolean),
  dead: Schema.optional(Schema.Boolean),
  type: Schema.optional(Schema.String)
})

export type RawHackerNewsItem = typeof RawHackerNewsItem.Type

export class HackerNewsHttpStatusError extends Schema.TaggedError<HackerNewsHttpStatusError>()(
  "HackerNewsHttpStatusError",
  {
    feed: Preferences.HackerNewsFeed,
    status: Schema.Number
  }
) {
  get message(): string {
    return `Hacker News ${this.feed} request failed with HTTP ${this.status}.`
  }
}

export class HackerNewsTransportError extends Schema.TaggedError<HackerNewsTransportError>()(
  "HackerNewsTransportError",
  {
    feed: Preferences.HackerNewsFeed,
    detail: Schema.String
  }
) {
  get message(): string {
    return `Could not reach Hacker News: ${this.detail}`
  }
}

export class HackerNewsTimeoutError extends Schema.TaggedError<HackerNewsTimeoutError>()(
  "HackerNewsTimeoutError",
  {
    feed: Preferences.HackerNewsFeed,
    timeoutMs: Schema.Number
  }
) {
  get message(): string {
    return `Hacker News request timed out after ${Math.round(this.timeoutMs / 1000)}s.`
  }
}

export class HackerNewsInvalidFeedError extends Schema.TaggedError<HackerNewsInvalidFeedError>()(
  "HackerNewsInvalidFeedError",
  {
    feed: Preferences.HackerNewsFeed,
    detail: Schema.String
  }
) {
  get message(): string {
    return `Invalid Hacker News feed response: ${this.detail}`
  }
}

export type HackerNewsError =
  | HackerNewsHttpStatusError
  | HackerNewsTransportError
  | HackerNewsTimeoutError
  | HackerNewsInvalidFeedError

export const computeGravityRank = (params: {
  readonly score: number
  readonly timeUnixSeconds: number
  readonly nowMs: number
}): number => {
  const ageHours = Math.max(0, (params.nowMs - params.timeUnixSeconds * 1000) / 3_600_000)
  return (params.score - 1) / Math.pow(ageHours + 2, 1.8)
}

const pluralRules = new Intl.PluralRules("en-US")

const pluralUnit = (value: number, one: string, other: string): string =>
  pluralRules.select(value) === "one" ? one : other

export const formatRelativeTime = (params: {
  readonly timeUnixSeconds: number
  readonly nowMs: number
}): string => {
  const elapsedSeconds = Math.max(0, Math.floor(params.nowMs / 1000 - params.timeUnixSeconds))
  const minutes = Math.floor(elapsedSeconds / 60)
  if (minutes < 1) return "just now"
  if (minutes < 60) return `${minutes} ${pluralUnit(minutes, "minute", "minutes")} ago`

  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours} ${pluralUnit(hours, "hour", "hours")} ago`

  const days = Math.floor(hours / 24)
  return `${days} ${pluralUnit(days, "day", "days")} ago`
}

export const discussionUrl = (id: number): string => `https://news.ycombinator.com/item?id=${id}`

export const storyHref = (story: HackerNewsStory): string =>
  Option.getOrElse(story.url, () => discussionUrl(story.id))

export const toStory = (params: {
  readonly raw: RawHackerNewsItem
  readonly nowMs: number
}): Option.Option<HackerNewsStory> => {
  const { raw, nowMs } = params
  if (raw.deleted === true || raw.dead === true) return Option.none()
  if (raw.title === undefined || raw.by === undefined || raw.time === undefined) return Option.none()

  const score = raw.score ?? 0
  return Option.some({
    id: raw.id,
    title: raw.title,
    url: raw.url === undefined || raw.url === "" ? Option.none() : Option.some(raw.url),
    score,
    by: raw.by,
    timeUnixSeconds: raw.time,
    descendants: raw.descendants ?? 0,
    rank: computeGravityRank({ score, timeUnixSeconds: raw.time, nowMs })
  })
}

const byDescendingRank: Order.Order<HackerNewsStory> = Order.mapInput(
  Order.flip(Order.Number),
  (story) => story.rank
)

export const sortByRank = (stories: ReadonlyArray<HackerNewsStory>): ReadonlyArray<HackerNewsStory> =>
  Array.sort(stories, byDescendingRank)
