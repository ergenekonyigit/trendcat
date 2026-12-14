# `effect-ui/name-test-harnesses-by-kind`

Enforces the trait [`name-test-harnesses-by-kind`](../../.agents/traits/name-test-harnesses-by-kind.md). Recommended severity: `error`.

## What it reports

A variable bound to a yielded Effect UI test harness whose name doesn't say its kind:

- `const s = yield* Story.make(…)`: name it `story`.
- `const sc = yield* Scene.make(…)` or `HtmlScene.make(…)`: name it `scene`.
- `const p = yield* Play.make(…)` or `HtmlPlay.make(…)`: name it `play`.
- `const s = yield* make`, where `make` is a `const` bound to one of those calls.

## Why

Each test reads as steps on a named story, scene or play, so the reader knows which test API the chained calls belong to.

## Examples

```ts
// Reported
const s = yield* Story.make(Counter)
s.send(lobby(1))

// Allowed
const story = yield* Story.make(Counter)
const hostStory = yield* Story.make(Lobby)
const guestStory = yield* Story.make(Lobby)
const start = HtmlPlay.make(Room, {})
```

## Exceptions

- A name that ends in the kind (`hostStory`, `guestScene`) is allowed, for a test that holds two harnesses of one kind.
- A `make` call that isn't yielded builds an Effect that makes a harness, not a harness, so its binding is not checked.
