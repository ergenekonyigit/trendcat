import { describe, it } from "node:test"
import { RuleTester } from "oxlint/plugins-dev"

RuleTester.describe = describe
RuleTester.it = it

export const tester = new RuleTester({
  languageOptions: { sourceType: "module", parserOptions: { lang: "ts" } }
})
