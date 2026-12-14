import * as DateTime from "effect/DateTime"
import * as Match from "effect/Match"
import * as Option from "effect/Option"
import type { Preferences } from "#domain"

const numberFormatter = new Intl.NumberFormat("en-US")

const pluralRules = new Intl.PluralRules("en-US")

const clockTimeFormatter = new Intl.DateTimeFormat("en-GB", {
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hour12: false
})

const clockDateFormatter = new Intl.DateTimeFormat("en-US", {
  weekday: "long",
  month: "short",
  day: "numeric"
})

export const formatCount = (value: number): string => numberFormatter.format(value)

export const formatComments = (descendants: number): string => {
  if (descendants <= 0) {
    return "Discuss"
  }

  const label = pluralRules.select(descendants) === "one" ? "comment" : "comments"
  return `${numberFormatter.format(descendants)} ${label}`
}

export const formatMoreStories = (count: number): string => {
  const label = pluralRules.select(count) === "one" ? "story" : "stories"
  return `Show ${numberFormatter.format(count)} more ${label}`
}

const sinceWindowLabel = (since: Preferences.GitHubSince): string =>
  Match.value(since).pipe(
    Match.when("daily", () => "today"),
    Match.when("weekly", () => "this week"),
    Match.when("monthly", () => "this month"),
    Match.exhaustive
  )

export const formatPeriodStars = (count: number, since: Preferences.GitHubSince): string =>
  `+${numberFormatter.format(count)} ${sinceWindowLabel(since)}`

export const formatClockTime = (epochMs: number): string =>
  DateTime.formatIntl(DateTime.makeUnsafe(epochMs), clockTimeFormatter)

export const formatClockDate = (epochMs: number): string =>
  DateTime.formatIntl(DateTime.makeUnsafe(epochMs), clockDateFormatter)

export const extractHost = (rawUrl: string): Option.Option<string> => {
  try {
    const parsed = new URL(rawUrl)
    return Option.some(parsed.hostname.replace(/^www\./, ""))
  } catch {
    return Option.none()
  }
}

export const formatUpdatedAgo = (params: {
  readonly fetchedAtMs: number
  readonly nowMs: number
}): string => {
  const seconds = Math.max(0, Math.floor((params.nowMs - params.fetchedAtMs) / 1000))
  if (seconds < 60) return "Updated just now"

  const minutes = Math.floor(seconds / 60)
  if (minutes < 60) return `Updated ${minutes}m ago`

  const hours = Math.floor(minutes / 60)
  return `Updated ${hours}h ago`
}
