import { tester } from "../tester.ts"
import rule from "./prefer-effect-array-helpers.ts"

tester.run("prefer-effect-array-helpers", rule, {
  valid: [
    `Array.isReadonlyArrayEmpty(decks)`,
    `Array.isReadonlyArrayNonEmpty(editor.drafts)`,
    "const label = `${decks.length} total`",
    `drafts.length > 1`,
    `drafts.length === 2`,
    `index < items.length`,
    `"".length === 0`
  ],
  invalid: [
    { code: `decks.length === 0`, errors: [{ message: /prefer-effect-array-helpers/ }] },
    { code: `editor.drafts.length > 0`, errors: 1 },
    { code: `items.length !== 0`, errors: 1 },
    { code: `items.length < 1`, errors: 1 },
    { code: `items.length >= 1`, errors: 1 },
    { code: `0 === items.length`, errors: 1 },
    { code: `0 < items.length`, errors: 1 },
    { code: `1 > items.length`, errors: 1 }
  ]
})
