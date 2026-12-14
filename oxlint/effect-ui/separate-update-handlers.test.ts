import { tester } from "../tester.ts"
import rule from "./separate-update-handlers.ts"

tester.run("separate-update-handlers", rule, {
  valid: [
    `const Counter = CounterDef.make({
  update: {
    Incremented: ($) => $.evolve({ count: (n) => n + 1 }),

    Decremented: ($) => $.evolve({ count: (n) => n - 1 })
  }
})`,
    `const handle = DeckEditorDef.update({
  ChangedDeck: ($) => $.model,

  BlurredSlideText: ($) => $.evolve({ editingText: false })
})`,
    `const update = DeckEditorDef.update(($, message) => $.model)`,
    `const options = {
  update: {
    first: 1,
    second: 2
  }
}`,
    `Record.update({ a: () => 1, b: () => 2 })`
  ],
  invalid: [
    {
      code: `const Counter = CounterDef.make({
  update: {
    Incremented: ($) => $.evolve({ count: (n) => n + 1 }),
    Decremented: ($) => $.evolve({ count: (n) => n - 1 })
  }
})`,
      output: `const Counter = CounterDef.make({
  update: {
    Incremented: ($) => $.evolve({ count: (n) => n + 1 }),

    Decremented: ($) => $.evolve({ count: (n) => n - 1 })
  }
})`,
      errors: [{ message: /separate-update-handlers/, line: 4 }]
    },
    {
      code: `const handle = DeckEditorDef.update({
  ChangedDeck: ($) => $.model,
  FocusedSlideText: ($) =>
    $.evolve({ editingText: true }),
  BlurredSlideText: ($) => $.evolve({ editingText: false })
})`,
      output: `const handle = DeckEditorDef.update({
  ChangedDeck: ($) => $.model,

  FocusedSlideText: ($) =>
    $.evolve({ editingText: true }),

  BlurredSlideText: ($) => $.evolve({ editingText: false })
})`,
      errors: 2
    },
    {
      code: `const handle = CounterDef.update({ A: ($) => $.model, B: ($) => $.model })`,
      output: null,
      errors: 1
    }
  ]
})
