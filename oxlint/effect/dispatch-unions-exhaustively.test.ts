import { tester } from "../tester.ts"
import rule from "./dispatch-unions-exhaustively.ts"

tester.run("dispatch-unions-exhaustively", rule, {
  valid: [
    `Match.value(shape).pipe(Match.tagsExhaustive({ Circle: () => 1, Square: () => 2 }))`,
    `Shape.$match(shape, { Circle: () => 1, Square: () => 2 })`,
    `if (shape._tag === "Circle") { draw(shape) }`
  ],
  invalid: [
    {
      code: `switch (shape._tag) { case "Circle": return 1; default: return 2 }`,
      errors: [{ message: /dispatch-unions-exhaustively/ }]
    },
    {
      code: `function f(n: number) { switch (n) { case 1: break } }`,
      errors: 1
    }
  ]
})
