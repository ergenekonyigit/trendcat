import * as Context from "effect/Context"
import * as Effect from "effect/Effect"
import * as Layer from "effect/Layer"
import type { Preferences } from "#domain"

interface ThemeSyncShape {
  readonly apply: (theme: Preferences.ThemeMode) => Effect.Effect<void>
}

const themeChromeColors: globalThis.Record<Preferences.ThemeMode, string> = {
  light: "#f4f4f6",
  dark: "#111113"
}

export class ThemeSync extends Context.Service<ThemeSync, ThemeSyncShape>()("trendcat/ThemeSync") {
  static readonly layerBrowser: Layer.Layer<ThemeSync> = Layer.sync(this, () => ({
    apply: (theme) =>
      Effect.sync(() => {
        const doc = globalThis.document
        if (doc === undefined) return
        doc.documentElement.dataset.theme = theme
        const colorSchemeMeta = doc.querySelector('meta[name="color-scheme"]')
        if (colorSchemeMeta !== null) {
          colorSchemeMeta.setAttribute("content", theme)
        }
        const themeColorMeta = doc.querySelector('meta[name="theme-color"]')
        if (themeColorMeta !== null) {
          themeColorMeta.setAttribute("content", themeChromeColors[theme])
        }
      })
  }))

  static readonly layerNoop: Layer.Layer<ThemeSync> = Layer.succeed(this, {
    apply: () => Effect.void
  })
}
