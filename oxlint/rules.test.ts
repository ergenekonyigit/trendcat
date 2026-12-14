import * as assert from "node:assert/strict"
import * as fs from "node:fs"
import { describe, it } from "node:test"
import effect from "./effect.ts"
import effectUi from "./effect-ui.ts"

interface Mapping {
  readonly rules: ReadonlyArray<{
    readonly rule: string
    readonly trait: string
    readonly severity: "error" | "warn" | "off"
    readonly covers: "all" | "part"
    readonly checks: string
    readonly reason?: string
  }>
  readonly exempt: ReadonlyArray<{
    readonly rule: string
    readonly files: ReadonlyArray<string>
    readonly reason: string
  }>
}

const mapping: Mapping = JSON.parse(fs.readFileSync(new URL("./rules.json", import.meta.url), "utf8"))
const traits = new URL("../.agents/traits/", import.meta.url)
const plugins = { effect, "effect-ui": effectUi }

describe("rules.json", () => {
  it("names a trait that exists for every rule", () => {
    for (const { rule, trait } of mapping.rules) {
      assert.ok(fs.existsSync(new URL(`${trait}.md`, traits)), `${rule} names a missing trait ${trait}`)
    }
  })

  it("maps every rule of the effect and effect-ui plugins, named after its trait", () => {
    for (const [name, plugin] of Object.entries(plugins)) {
      for (const rule of Object.keys(plugin.rules)) {
        const entry = mapping.rules.find((candidate) => candidate.rule === `${name}/${rule}`)
        assert.ok(entry, `${name}/${rule} is missing from rules.json`)
        assert.equal(entry.trait, rule)
      }
    }
  })

  it("maps only rules the plugins have", () => {
    for (const { rule } of mapping.rules) {
      const [name, id] = rule.split("/") as [string, string]
      if (name === "effect" || name === "effect-ui") {
        assert.ok(id in plugins[name].rules, `${rule} isn't in the ${name} plugin`)
      }
    }
  })

  it("documents every plugin rule", () => {
    for (const [name, plugin] of Object.entries(plugins)) {
      for (const rule of Object.keys(plugin.rules)) {
        assert.ok(fs.existsSync(new URL(`./${name}/${rule}.md`, import.meta.url)), `${name}/${rule}.md is missing`)
      }
    }
  })

  it("gives a reason for every rule it turns off", () => {
    for (const { reason, rule, severity } of mapping.rules) {
      if (severity === "off") {
        assert.ok(reason !== undefined && reason.trim().length > 0, `${rule} is off without a reason`)
      }
    }
  })

  it("exempts only mapped rules, each for named files with a reason", () => {
    for (const { files, reason, rule } of mapping.exempt) {
      assert.ok(mapping.rules.some((entry) => entry.rule === rule), `the exemption for ${rule} names a rule that isn't mapped`)
      assert.ok(files.length > 0, `the exemption for ${rule} names no files`)
      assert.ok(reason.trim().length > 0, `the exemption for ${rule} gives no reason`)
    }
  })
})
