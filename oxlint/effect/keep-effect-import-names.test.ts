import { tester } from "../tester.ts"
import rule from "./keep-effect-import-names.ts"

tester.run("keep-effect-import-names", rule, {
  valid: [
    `import { Array, Record } from "effect"`,
    `import * as Array from "effect/Array"`,
    `import { Effect as E } from "effect"`,
    `import { Array as A } from "./local.ts"`,
    `globalThis.Array.isArray(input)`,
    `const items: Array<number> = []`,
    `type Counts = Record<string, number>`,
    `const xs = [] as Array<string>`,
    `import { Array } from "effect"
Array.head(items)`,
    `const String = (s: string) => s
String("x")`,
    `object.Array`,
    `const value = { Number: 1 }`,
    {
      name: "the native String in a file that doesn't import Effect's String",
      code: `const s = String(value)
const n = Number(input)
items.filter(Boolean)
Array.isArray(input)`
    },
    {
      name: "the native String in a file that imports other Effect modules",
      code: `import { Array, Effect } from "effect"
const s = String(value)
Array.head(items)`
    },
    {
      name: "Effect's String, imported unaliased",
      code: `import { String } from "effect"
String.isEmpty(value)`
    },
    {
      name: "the native String qualified where Effect's String is imported",
      code: `import { String } from "effect"
const s = globalThis.String(value)`
    }
  ],
  invalid: [
    {
      code: `import { Array as Arr } from "effect"`,
      errors: [{ message: /Import `Array` from Effect as `Array`, not `Arr`/ }]
    },
    {
      code: `import * as Arr from "effect/Array"`,
      errors: [{ message: /Import "effect\/Array" as `Array`/ }]
    },
    {
      code: `import { Record as R } from "effect"`,
      errors: 1
    },
    {
      name: "the bare native String in a file that imports Effect's String under another name",
      code: `import { String as Str } from "effect"
const s = String(value)`,
      errors: [{ message: /Import `String` from Effect as `String`/ }, { message: /write the native one as `globalThis\.String`/ }]
    },
    {
      name: "the bare native Array in a file that imports effect/Array under another name",
      code: `import * as Arr from "effect/Array"
Array.isArray(input)`,
      errors: [{ message: /Import "effect\/Array" as `Array`/ }, { message: /globalThis\.Array/ }]
    },
    {
      name: "a bare native use before the import that shadows it",
      code: `const n = Number(input)
import { Number as N } from "effect"`,
      errors: 2
    }
  ]
})
