import { tester } from "../tester.ts"
import rule from "./use-null-for-a-model-without-state.ts"

tester.run("use-null-for-a-model-without-state", rule, {
  valid: [
    `const HomeDef = Html.component({ name: "Home", model: Schema.Null, message: HomeMessage })`,
    `const CounterDef = Html.component({ name: "Counter", model: Schema.Struct({ count: Schema.Number }) })`,
    `const Empty = Schema.Struct({})`
  ],
  invalid: [
    {
      code: `const HomeDef = Html.component({ name: "Home", model: Schema.Struct({}), message: HomeMessage })`,
      errors: [{ message: /use-null-for-a-model-without-state/ }]
    },
    {
      code: `const HomeDef = Component.define({ name: "Home", model: Schema.Struct({}) })`,
      errors: 1
    }
  ]
})
