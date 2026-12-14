import { tester } from "../tester.ts"
import rule from "./name-test-harnesses-by-kind.ts"

tester.run("name-test-harnesses-by-kind", rule, {
  valid: [
    `Effect.gen(function*() { const story = yield* Story.make(Counter) })`,
    `Effect.gen(function*() { const scene = yield* HtmlScene.make(Drift, props) })`,
    `Effect.gen(function*() { const play = yield* HtmlPlay.make(room.page, { roomId: "abc" }) })`,
    `Effect.gen(function*() { const hostStory = yield* Story.make(Lobby); const guestStory = yield* Story.make(Lobby) })`,
    `const make = HtmlPlay.make(Room, {})
Effect.gen(function*() { const play = yield* make })`,
    `const start = HtmlPlay.make(Room, {})`,
    `Effect.gen(function*() { const s = yield* Schema.make(x) })`
  ],
  invalid: [
    {
      code: `Effect.gen(function*() { const s = yield* Story.make(Counter) })`,
      errors: [{ message: /Name this story `story`, or `…Story`/ }]
    },
    {
      code: `Effect.gen(function*() { const sc = yield* Scene.make(TodoItem, { id: "t1" }) })`,
      errors: [{ message: /Name this scene/ }]
    },
    {
      code: `Effect.gen(function*() { const p = yield* Play.make(Todo, {}) })`,
      errors: [{ message: /Name this play/ }]
    },
    {
      code: `const make = Story.make(Lobby)
Effect.gen(function*() { const s = yield* make })`,
      errors: [{ message: /Name this story/ }]
    }
  ]
})
