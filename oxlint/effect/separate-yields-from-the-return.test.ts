import { tester } from "../tester.ts"
import rule from "./separate-yields-from-the-return.ts"

tester.run("separate-yields-from-the-return", rule, {
  valid: [
    `Effect.gen(function*() {
  const client = yield* ApiClient

  return client
})`,
    `Effect.gen(function*() {
  return yield* ApiClient
})`,
    `Effect.gen(function*() {
  const x = 1
  return x
})`,
    `Effect.gen(function*() {
  const a = yield* A

  const b = a + 1
  return b
})`,
    `Effect.gen(function*() {
  const a = yield* A
  const run = () => {
    return a
  }

  return run
})`,
    `const f = function() {
  const a = 1
  return a
}`
  ],
  invalid: [
    {
      code: `Effect.gen(function*() {
  const client = yield* ApiClient
  return client
})`,
      output: `Effect.gen(function*() {
  const client = yield* ApiClient

  return client
})`,
      errors: [{ message: /separate-yields-from-the-return/, line: 3 }]
    },
    {
      code: `function* program() {
  const a = yield* A
  const b = compute(a)
  return b
}`,
      output: `function* program() {
  const a = yield* A

  const b = compute(a)
  return b
}`,
      errors: 1
    },
    {
      code: `Effect.gen(function*() {
  if (missing) {
    yield* Effect.log("missing")
  }
  return 1
})`,
      output: `Effect.gen(function*() {
  if (missing) {
    yield* Effect.log("missing")
  }

  return 1
})`,
      errors: 1
    },
    {
      code: `Effect.gen(function*() { yield* A; return 1 })`,
      output: null,
      errors: 1
    }
  ]
})
