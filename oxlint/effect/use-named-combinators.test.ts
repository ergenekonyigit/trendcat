import { tester } from "../tester.ts"
import rule from "./use-named-combinators.ts"

tester.run("use-named-combinators", rule, {
  valid: [
    `pipe(maybeQuota, Option.map((quota) => quota.name), Option.getOrNull)`,
    `Option.match(maybeDeck, { onNone: () => loading(), onSome: (deck) => show(deck) })`,
    `Option.match(maybeDeck, { onNone: () => [], onSome: (deck) => [deck, deck] })`,
    `Result.match(result, { onFailure: (e) => Effect.fail(e), onSuccess: (a) => Effect.log(a) })`,
    `Object.fromEntries(pairs)`
  ],
  invalid: [
    {
      code: `Option.match(maybeChange, { onNone: () => [], onSome: (change) => [change] })`,
      errors: [{ message: /`Option\.toArray`/ }]
    },
    {
      code: `pipe(maybeChange, Option.match({ onNone: () => [], onSome: (change) => [toRow(change)] }))`,
      errors: [{ message: /`Option\.toArray`/ }]
    },
    {
      code: `Option.match(upload.quota, { onNone: () => null, onSome: (quota) => quota.name })`,
      errors: [{ message: /`Option\.getOrNull`/ }]
    },
    {
      code: `Option.match(upload.quota, { onNone: () => undefined, onSome: (quota) => quota.name })`,
      errors: [{ message: /`Option\.getOrUndefined`/ }]
    },
    {
      code: `Result.match(decoded, { onFailure: () => Effect.fail(new InvalidKey()), onSuccess: Effect.succeed })`,
      errors: [{ message: /`Effect\.fromResult`/ }]
    },
    {
      code: `Result.match(decoded, { onFailure: (e) => Effect.fail(e), onSuccess: (a) => Effect.succeed(a) })`,
      errors: 1
    },
    {
      code: `Object.fromEntries(Object.entries(counts).filter(([, n]) => n > 0))`,
      errors: [{ message: /`Record` function/ }]
    }
  ]
})
