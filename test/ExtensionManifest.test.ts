import { assert, it } from "@effect/vitest"
import * as NodeFs from "node:fs"
import * as NodePath from "node:path"
import * as Schema from "effect/Schema"
import {
  ChromeManifest,
  FirefoxManifest,
  buildManifest,
  defaultFirefoxAddonId,
  extensionIcons
} from "../scripts/manifest.ts"

const rootDir = NodePath.resolve(import.meta.dirname, "..")

it("keeps public/manifest.json in sync with the Chrome Manifest V3 builder", () => {
  const pkgRaw = NodeFs.readFileSync(NodePath.join(rootDir, "package.json"), "utf8")
  const { version } = Schema.decodeUnknownSync(
    Schema.fromJsonString(Schema.Struct({ version: Schema.String }))
  )(pkgRaw)
  const publicManifestRaw = NodeFs.readFileSync(NodePath.join(rootDir, "public/manifest.json"), "utf8")
  const publicManifest = Schema.decodeUnknownSync(Schema.fromJsonString(ChromeManifest))(publicManifestRaw)

  assert.deepStrictEqual(publicManifest, buildManifest({ version, target: "chrome" }))
})

it("includes all declared extension icon assets under public/", () => {
  for (const iconPath of Object.values(extensionIcons)) {
    assert.isTrue(NodeFs.existsSync(NodePath.join(rootDir, "public", iconPath)), `Missing public/${iconPath}`)
  }
})

it("builds Chrome MV3 manifest with split incognito, least-privilege hosts, and no gecko key", () => {
  const built = buildManifest({ version: "3.0.0", target: "chrome" })
  const decoded = Schema.decodeUnknownSync(ChromeManifest)(built)

  assert.strictEqual(decoded.manifest_version, 3)
  assert.strictEqual(decoded.incognito, "split")
  assert.isUndefined((decoded as { readonly browser_specific_settings?: unknown }).browser_specific_settings)
  assert.deepStrictEqual(decoded.host_permissions, [
    "https://github.com/trending*",
    "https://api.github.com/search/repositories*",
    "https://hacker-news.firebaseio.com/v0/*"
  ])
})

it("builds Firefox MV3 manifest without split incognito and with required gecko metadata", () => {
  const built = buildManifest({ version: "3.0.0", target: "firefox" })
  const decoded = Schema.decodeUnknownSync(FirefoxManifest)(built)

  assert.strictEqual(decoded.manifest_version, 3)
  assert.isUndefined((decoded as { readonly incognito?: unknown }).incognito)
  assert.strictEqual(decoded.browser_specific_settings.gecko.id, defaultFirefoxAddonId)
  assert.strictEqual(decoded.browser_specific_settings.gecko.strict_min_version, "140.0")
  assert.deepStrictEqual(decoded.browser_specific_settings.gecko.data_collection_permissions.required, ["none"])

  const custom = buildManifest({
    version: "3.0.0",
    target: "firefox",
    firefoxAddonId: "{11111111-2222-3333-4444-555555555555}"
  })
  const decodedCustom = Schema.decodeUnknownSync(FirefoxManifest)(custom)
  assert.strictEqual(
    decodedCustom.browser_specific_settings.gecko.id,
    "{11111111-2222-3333-4444-555555555555}"
  )
})
