import * as Match from "effect/Match"
import * as Schema from "effect/Schema"

export const ExtensionTarget = Schema.Literals(["chrome", "firefox"])

export type ExtensionTarget = typeof ExtensionTarget.Type

export const defaultFirefoxAddonId = "{88eaca61-9e50-41d8-97a5-2fb1fb0f174e}"

export const leastPrivilegeHostPermissions = [
  "https://github.com/trending*",
  "https://api.github.com/search/repositories*",
  "https://hacker-news.firebaseio.com/v0/*"
] as const

export const extensionIcons = {
  "16": "img/favicon-16x16.png",
  "32": "img/favicon-32x32.png",
  "48": "img/icon-48.png",
  "96": "img/icon-96.png",
  "128": "img/icon-128.png"
} as const

const ManifestIcons = Schema.Struct({
  "16": Schema.String,
  "32": Schema.String,
  "48": Schema.String,
  "96": Schema.String,
  "128": Schema.String
})

const sharedManifestFields = {
  manifest_version: Schema.Literal(3),
  name: Schema.String,
  author: Schema.String,
  version: Schema.String,
  description: Schema.String,
  homepage_url: Schema.String,
  icons: ManifestIcons,
  chrome_url_overrides: Schema.Struct({
    newtab: Schema.String
  }),
  host_permissions: Schema.Array(Schema.String)
} as const

export const ChromeManifest = Schema.Struct({
  ...sharedManifestFields,
  incognito: Schema.Literal("split")
})

export type ChromeManifest = typeof ChromeManifest.Type

export const FirefoxManifest = Schema.Struct({
  ...sharedManifestFields,
  browser_specific_settings: Schema.Struct({
    gecko: Schema.Struct({
      id: Schema.String,
      strict_min_version: Schema.String,
      data_collection_permissions: Schema.Struct({
        required: Schema.Array(Schema.String)
      })
    })
  })
})

export type FirefoxManifest = typeof FirefoxManifest.Type

export const ExtensionManifest = Schema.Union([ChromeManifest, FirefoxManifest])

export type ExtensionManifest = typeof ExtensionManifest.Type

export const buildManifest = (params: {
  readonly version: string
  readonly target: ExtensionTarget
  readonly firefoxAddonId?: string | undefined
}): ExtensionManifest => {
  const base = {
    manifest_version: 3 as const,
    name: "Trendcat",
    author: "Ergenekon Yigit",
    version: params.version,
    description: "A new tab extension for GitHub and Hacker News feeds",
    homepage_url: "https://github.com/ergenekonyigit/trendcat",
    icons: extensionIcons,
    chrome_url_overrides: {
      newtab: "index.html"
    },
    host_permissions: [...leastPrivilegeHostPermissions]
  }

  return Match.value(params.target).pipe(
    Match.when("chrome", () => ({
      ...base,
      incognito: "split" as const
    })),
    Match.when("firefox", () => ({
      ...base,
      browser_specific_settings: {
        gecko: {
          id: params.firefoxAddonId ?? defaultFirefoxAddonId,
          strict_min_version: "140.0",
          data_collection_permissions: {
            required: ["none"]
          }
        }
      }
    })),
    Match.exhaustive
  )
}
