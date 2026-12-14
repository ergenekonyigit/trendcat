import { execFileSync } from "node:child_process"
import * as NodeFs from "node:fs"
import * as NodePath from "node:path"
import * as Array from "effect/Array"
import * as Match from "effect/Match"
import * as Option from "effect/Option"
import * as Schema from "effect/Schema"
import {
  ChromeManifest,
  type ExtensionTarget,
  FirefoxManifest,
  buildManifest,
  extensionIcons
} from "./manifest.ts"

const PackageJson = Schema.fromJsonString(
  Schema.Struct({
    version: Schema.String
  })
)

const CliTarget = Schema.Literals(["chrome", "firefox", "all"])

const rootDir = NodePath.resolve(import.meta.dirname, "..")
const distDir = NodePath.join(rootDir, "dist")
const releaseDir = NodePath.join(rootDir, "release")

const failWith = (message: string): never => {
  throw new Error(message)
}

const resolveTargets = (rawArg: string | undefined): ReadonlyArray<ExtensionTarget> => {
  const candidate = rawArg ?? "all"
  const maybeTarget = Schema.decodeUnknownOption(CliTarget)(candidate)
  if (Option.isNone(maybeTarget)) {
    return failWith(`Invalid extension target "${candidate}". Expected chrome, firefox, or all.`)
  }

  return Match.value(maybeTarget.value).pipe(
    Match.when("all", () => ["chrome", "firefox"] as const),
    Match.when("chrome", () => ["chrome"] as const),
    Match.when("firefox", () => ["firefox"] as const),
    Match.exhaustive
  )
}

const verifyDistBundle = (): void => {
  const indexPath = NodePath.join(distDir, "index.html")
  if (!NodeFs.existsSync(indexPath)) {
    failWith("dist/index.html is missing. Run pnpm build before packaging.")
  }

  const indexHtml = NodeFs.readFileSync(indexPath, "utf8")
  if (/<script\b(?![^>]*\bsrc=)[^>]*>/i.test(indexHtml)) {
    failWith("dist/index.html contains an inline script which violates MV3 CSP.")
  }

  for (const iconPath of Object.values(extensionIcons)) {
    const resolvedIcon = NodePath.join(distDir, iconPath)
    if (!NodeFs.existsSync(resolvedIcon)) {
      failWith(`Missing required extension icon ${iconPath} in dist/.`)
    }
  }

  const assetsDir = NodePath.join(distDir, "assets")
  if (NodeFs.existsSync(assetsDir)) {
    const jsAssets = Array.filter(NodeFs.readdirSync(assetsDir), (name) => name.endsWith(".js"))
    for (const file of jsAssets) {
      const bundle = NodeFs.readFileSync(NodePath.join(assetsDir, file), "utf8")
      if (bundle.includes("api/github-trending") || bundle.includes("localhost")) {
        failWith(`Production bundle ${file} contains local dev server references.`)
      }
    }
  }
}

const readPackageVersion = (): string => {
  const raw = NodeFs.readFileSync(NodePath.join(rootDir, "package.json"), "utf8")
  return Schema.decodeUnknownSync(PackageJson)(raw).version
}

const readFirefoxAddonId = (): string | undefined => {
  const raw = process.env.FIREFOX_ADDON_ID?.trim() ?? ""
  return raw === "" ? undefined : raw
}

const packageTarget = (params: {
  readonly target: ExtensionTarget
  readonly version: string
  readonly firefoxAddonId: string | undefined
}): void => {
  const targetDir = NodePath.join(releaseDir, params.target)
  const zipPath = NodePath.join(releaseDir, `trendcat-v${params.version}-${params.target}.zip`)

  NodeFs.rmSync(targetDir, { recursive: true, force: true })
  NodeFs.rmSync(zipPath, { force: true })
  NodeFs.mkdirSync(targetDir, { recursive: true })
  NodeFs.cpSync(distDir, targetDir, {
    recursive: true,
    filter: (sourcePath) => NodePath.basename(sourcePath) !== ".DS_Store"
  })

  const rawManifest = buildManifest({
    version: params.version,
    target: params.target,
    firefoxAddonId: params.firefoxAddonId
  })
  const validatedManifest = Match.value(params.target).pipe(
    Match.when("chrome", () => Schema.decodeUnknownSync(ChromeManifest)(rawManifest)),
    Match.when("firefox", () => Schema.decodeUnknownSync(FirefoxManifest)(rawManifest)),
    Match.exhaustive
  )

  NodeFs.writeFileSync(
    NodePath.join(targetDir, "manifest.json"),
    `${JSON.stringify(validatedManifest, null, 2)}\n`,
    "utf8"
  )

  execFileSync("zip", ["-r", "-q", "-X", zipPath, "."], { cwd: targetDir })
  const sizeBytes = NodeFs.statSync(zipPath).size
  console.log(`Built ${NodePath.relative(rootDir, zipPath)} (${sizeBytes} bytes)`)
}

verifyDistBundle()
const version = readPackageVersion()
const firefoxAddonId = readFirefoxAddonId()
const targets = resolveTargets(process.argv[2])

for (const target of targets) {
  packageTarget({ target, version, firefoxAddonId })
}
