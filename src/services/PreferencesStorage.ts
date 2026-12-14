import * as Context from "effect/Context"
import * as Effect from "effect/Effect"
import * as Layer from "effect/Layer"
import * as Option from "effect/Option"
import * as Ref from "effect/Ref"
import * as Schema from "effect/Schema"
import { GitHub, HackerNews, Preferences } from "#domain"

interface PreferencesStorageShape {
  readonly loadPreferences: Effect.Effect<Preferences.Preferences>
  readonly savePreferences: (preferences: Preferences.Preferences) => Effect.Effect<void>
  readonly loadCachedGitHub: Effect.Effect<Option.Option<GitHub.GitHubFeedData>>
  readonly saveCachedGitHub: (data: GitHub.GitHubFeedData) => Effect.Effect<void>
  readonly loadCachedHackerNews: Effect.Effect<Option.Option<HackerNews.HackerNewsFeedData>>
  readonly saveCachedHackerNews: (data: HackerNews.HackerNewsFeedData) => Effect.Effect<void>
}

interface PreferencesStorageSeed {
  readonly preferences?: Preferences.Preferences | undefined
  readonly github?: GitHub.GitHubFeedData | undefined
  readonly hackerNews?: HackerNews.HackerNewsFeedData | undefined
}

const storageKeys = {
  preferences: "trendcat:v3:preferences",
  github: "trendcat:v3:github",
  hackerNews: "trendcat:v3:hnews"
} as const

const preferencesJsonCodec = Schema.fromJsonString(Preferences.Preferences)

const githubFeedJsonCodec = Schema.fromJsonString(Schema.toCodecJson(GitHub.GitHubFeedData))

const hackerNewsFeedJsonCodec = Schema.fromJsonString(Schema.toCodecJson(HackerNews.HackerNewsFeedData))

const legacyBooleanCodec = Schema.fromJsonString(Schema.Boolean)

const legacyStringCodec = Schema.fromJsonString(Schema.String)

const legacyDelayCodec = Schema.fromJsonString(Schema.Union([Schema.Number, Schema.String]))

const legacySinceCodec = Schema.fromJsonString(Preferences.GitHubSince)

const legacyFeedCodec = Schema.fromJsonString(Preferences.HackerNewsFeed)

const readRawStorage = (key: string): Option.Option<string> => {
  try {
    return Option.fromNullishOr(globalThis.localStorage?.getItem(key))
  } catch {
    return Option.none()
  }
}

const writeRawStorage = (key: string, value: string): void => {
  try {
    globalThis.localStorage?.setItem(key, value)
  } catch {
    return
  }
}

const decodeWith = <A>(
  schema: Schema.Codec<A, string, never, never>,
  key: string
): Option.Option<A> =>
  Option.flatMap(readRawStorage(key), Schema.decodeOption(schema))

const readLegacyDelay = (): Preferences.RequestDelaySeconds => {
  const maybeRaw = decodeWith(legacyDelayCodec, "request-delay")
  if (Option.isNone(maybeRaw)) return Preferences.defaultPreferences.requestDelaySeconds

  const candidate = typeof maybeRaw.value === "string"
    ? globalThis.Number.parseInt(maybeRaw.value, 10)
    : maybeRaw.value

  return Option.getOrElse(
    Schema.decodeUnknownOption(Preferences.RequestDelaySeconds)(candidate),
    () => Preferences.defaultPreferences.requestDelaySeconds
  )
}

const readLegacyPreferences = (): Preferences.Preferences => {
  const darkMode = Option.getOrElse(
    decodeWith(legacyBooleanCodec, "dark-mode"),
    () => false
  )
  const splashClock = Option.getOrElse(
    decodeWith(legacyBooleanCodec, "splash-screen"),
    () => Preferences.defaultPreferences.splashClock
  )
  const githubLanguage = Option.getOrElse(
    decodeWith(legacyStringCodec, "current-lang"),
    () => Preferences.defaultPreferences.githubLanguage
  )
  const githubSince = Option.getOrElse(
    decodeWith(legacySinceCodec, "current-since"),
    () => Preferences.defaultPreferences.githubSince
  )
  const hackerNewsFeed = Option.getOrElse(
    decodeWith(legacyFeedCodec, "stories"),
    () => Preferences.defaultPreferences.hackerNewsFeed
  )

  return {
    theme: darkMode ? "dark" : "light",
    splashClock,
    requestDelaySeconds: readLegacyDelay(),
    githubLanguage,
    githubSince,
    hackerNewsFeed
  }
}

const encodeAndWrite = <A>(
  schema: Schema.Codec<A, string, never, never>,
  key: string,
  value: A
): void => {
  const maybeEncoded = Schema.encodeOption(schema)(value)
  if (Option.isSome(maybeEncoded)) {
    writeRawStorage(key, maybeEncoded.value)
  }
}

export class PreferencesStorage extends Context.Service<
  PreferencesStorage,
  PreferencesStorageShape
>()("trendcat/PreferencesStorage") {
  static readonly layerBrowser: Layer.Layer<PreferencesStorage> = Layer.sync(this, () => ({
    loadPreferences: Effect.sync(() =>
      Option.getOrElse(
        decodeWith(preferencesJsonCodec, storageKeys.preferences),
        readLegacyPreferences
      )
    ),
    savePreferences: (preferences) =>
      Effect.sync(() => {
        encodeAndWrite(preferencesJsonCodec, storageKeys.preferences, preferences)
      }),
    loadCachedGitHub: Effect.sync(() => decodeWith(githubFeedJsonCodec, storageKeys.github)),
    saveCachedGitHub: (data) =>
      Effect.sync(() => {
        encodeAndWrite(githubFeedJsonCodec, storageKeys.github, data)
      }),
    loadCachedHackerNews: Effect.sync(() => decodeWith(hackerNewsFeedJsonCodec, storageKeys.hackerNews)),
    saveCachedHackerNews: (data) =>
      Effect.sync(() => {
        encodeAndWrite(hackerNewsFeedJsonCodec, storageKeys.hackerNews, data)
      })
  }))

  static readonly layerMemory = (seed?: PreferencesStorageSeed): Layer.Layer<PreferencesStorage> =>
    Layer.effect(
      this,
      Effect.gen(function* () {
        const preferencesRef = yield* Ref.make(seed?.preferences ?? Preferences.defaultPreferences)
        const githubRef = yield* Ref.make(Option.fromNullishOr(seed?.github))
        const hackerNewsRef = yield* Ref.make(Option.fromNullishOr(seed?.hackerNews))

        return {
          loadPreferences: Ref.get(preferencesRef),
          savePreferences: (preferences) => Ref.set(preferencesRef, preferences),
          loadCachedGitHub: Ref.get(githubRef),
          saveCachedGitHub: (data) => Ref.set(githubRef, Option.some(data)),
          loadCachedHackerNews: Ref.get(hackerNewsRef),
          saveCachedHackerNews: (data) => Ref.set(hackerNewsRef, Option.some(data))
        }
      })
    )
}
