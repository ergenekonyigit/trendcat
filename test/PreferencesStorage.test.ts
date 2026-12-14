import { assert, it } from "@effect/vitest"
import * as Effect from "effect/Effect"
import * as Option from "effect/Option"
import * as Schema from "effect/Schema"
import { Preferences } from "#domain"
import { PreferencesStorage } from "#services"

const makeMemoryStorageApi = (initial: Readonly<globalThis.Record<string, string>>): globalThis.Storage => {
  const entries = new globalThis.Map<string, string>(globalThis.Object.entries(initial))

  return {
    get length() {
      return entries.size
    },
    clear: () => {
      entries.clear()
    },
    getItem: (key) => entries.get(key) ?? null,
    key: (index) => globalThis.Array.from(entries.keys())[index] ?? null,
    removeItem: (key) => {
      entries.delete(key)
    },
    setItem: (key, value) => {
      entries.set(key, value)
    }
  }
}

const withLocalStorage = <A, E, R>(
  initial: Readonly<globalThis.Record<string, string>>,
  effect: Effect.Effect<A, E, R>
): Effect.Effect<A, E, R> =>
  Effect.acquireUseRelease(
    Effect.sync(() => {
      const descriptor = globalThis.Object.getOwnPropertyDescriptor(globalThis, "localStorage")
      globalThis.Object.defineProperty(globalThis, "localStorage", {
        configurable: true,
        value: makeMemoryStorageApi(initial)
      })

      return descriptor
    }),
    () => effect,
    (descriptor) =>
      Effect.sync(() => {
        if (descriptor === undefined) {
          delete (globalThis as { localStorage?: globalThis.Storage }).localStorage
        } else {
          globalThis.Object.defineProperty(globalThis, "localStorage", descriptor)
        }
      })
  )

it.effect("PreferencesStorage persists preferences and cached feeds in memory", () =>
  Effect.gen(function* () {
    const initial = yield* PreferencesStorage.use((storage) => storage.loadPreferences)
    assert.deepStrictEqual(initial, Preferences.defaultPreferences)

    const updated: Preferences.Preferences = {
      ...initial,
      theme: "dark",
      splashClock: true,
      requestDelaySeconds: 300
    }
    yield* PreferencesStorage.use((storage) => storage.savePreferences(updated))

    const reloaded = yield* PreferencesStorage.use((storage) => storage.loadPreferences)
    assert.deepStrictEqual(reloaded, updated)

    yield* PreferencesStorage.use((storage) =>
      storage.saveCachedGitHub({
        repos: [],
        source: "trending",
        resolvedLanguage: Option.some("Rust"),
        fetchedAtMs: 12345
      })
    )

    const maybeCached = yield* PreferencesStorage.use((storage) => storage.loadCachedGitHub)
    assert.isTrue(Option.isSome(maybeCached))
  }).pipe(Effect.provide(PreferencesStorage.layerMemory()))
)

it.effect("PreferencesStorage decodes legacy v2 preferences and corrupt payloads cleanly", () =>
  withLocalStorage(
    {
      "dark-mode": "true",
      "splash-screen": "true",
      "request-delay": '"600"',
      "current-lang": '"rust"',
      "current-since": '"weekly"',
      stories: '"showstories"',
      "trendcat:v3:github": JSON.stringify({
        repos: [],
        source: "trending",
        resolvedLanguage: { _tag: "None" },
        fetchedAtMs: 999
      })
    },
    Effect.gen(function* () {
      const prefs = yield* PreferencesStorage.use((storage) => storage.loadPreferences)
      const maybeGitHub = yield* PreferencesStorage.use((storage) => storage.loadCachedGitHub)

      assert.deepStrictEqual(prefs, {
        theme: "dark",
        splashClock: true,
        requestDelaySeconds: 600,
        githubLanguage: "rust",
        githubSince: "weekly",
        hackerNewsFeed: "showstories"
      })
      assert.isTrue(Option.isSome(maybeGitHub))
    }).pipe(Effect.provide(PreferencesStorage.layerBrowser))
  )
)

it.effect("PreferencesStorage falls back to defaults on corrupt v3 storage JSON", () =>
  withLocalStorage(
    {
      "trendcat:v3:preferences": "{not valid json",
      "request-delay": "999999"
    },
    Effect.gen(function* () {
      const prefs = yield* PreferencesStorage.use((storage) => storage.loadPreferences)

      assert.deepStrictEqual(prefs, Preferences.defaultPreferences)
    }).pipe(Effect.provide(PreferencesStorage.layerBrowser))
  )
)

it.prop(
  "isCacheFresh returns false for zero delay and enforces strict sub-window elapsed time",
  {
    delaySeconds: Preferences.RequestDelaySeconds,
    lastFetchedAtMs: Schema.Int.check(Schema.isBetween({ minimum: 0, maximum: 1_000_000 })),
    elapsedMs: Schema.Int.check(Schema.isBetween({ minimum: 0, maximum: 2_500_000 }))
  },
  ({ delaySeconds, lastFetchedAtMs, elapsedMs }) => {
    const fresh = Preferences.isCacheFresh({
      lastFetchedAtMs,
      nowMs: lastFetchedAtMs + elapsedMs,
      delaySeconds
    })

    if (delaySeconds === 0) return fresh === false
    return fresh === (elapsedMs < delaySeconds * 1000)
  }
)
