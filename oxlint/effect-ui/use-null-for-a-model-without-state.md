# `effect-ui/use-null-for-a-model-without-state`

Enforces the trait [`use-null-for-a-model-without-state`](../../.agents/traits/use-null-for-a-model-without-state.md). Recommended severity: `error`.

## What it reports

`model: Schema.Struct({})`: a Model with no fields.

## Why

`null` says plainly that the component has no state, and its type is exact. `Schema.Struct({})` types the Model as `{}`, which TypeScript treats as any value but `null` and `undefined`, so it checks nothing. Once the Model is `Schema.Null`, the type checker makes `init` return `null`.

## Examples

```ts
// Reported
const HomeDef = Html.component({ name: "Home", model: Schema.Struct({}), message: HomeMessage })

// Allowed
const HomeDef = Html.component({ name: "Home", model: Schema.Null, message: HomeMessage })
const CounterDef = Html.component({ name: "Counter", model: Schema.Struct({ count: Schema.Number }) })
```
