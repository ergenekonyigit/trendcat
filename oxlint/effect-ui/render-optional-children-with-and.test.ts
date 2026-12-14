import { tester } from "../tester.ts"
import rule from "./render-optional-children-with-and.ts"

tester.run("render-optional-children-with-and", rule, {
  valid: [
    `h.div.children(results.hidden && h.button.children("Reveal results"))`,
    `h.div.children(busy ? h.span.children("Saving") : h.span.children("Saved"))`,
    `h.input.attr("aria-invalid", invalid ? "true" : undefined)`,
    `const view = (h) => h.button.on("click", () => (ready ? Clicked() : undefined))`,
    `const label = maybeName ? name : undefined`,
    `const ViewDef = Def.make({ view: (h, model) => model.open ? h.dialog : h.div })`
  ],
  invalid: [
    {
      code: `h.div.children(results.hidden ? h.button.children("Reveal results") : null)`,
      errors: [{ message: /Write `condition && child`/ }]
    },
    {
      code: `h.ul.children([h.li.children("first"), showMore ? h.li.children("more") : undefined])`,
      errors: 1
    },
    {
      code: `h.div.children(loaded ? false : h.span.children("Loading"))`,
      errors: [{ message: /Write `!condition && child`/ }]
    },
    {
      code: `const banner = Def.fragment((h, model) => model.error ? h.p.children(model.error) : null)`,
      errors: 1
    },
    {
      code: `const ViewDef = Def.make({
  view: (h, model) => {
    return model.error ? h.p.children(model.error) : null
  }
})`,
      errors: 1
    }
  ]
})
