# `effect-ui/render-optional-children-with-and`

Enforces part of the trait [`render-optional-children-with-and`](../../.agents/traits/render-optional-children-with-and.md). Recommended severity: `warn`.

## What it reports

A ternary with exactly one empty branch (`null`, `undefined` or `false`) that is a child in a view:

- an argument of `.children(…)`, directly or inside an array argument;
- the result of a view function: the body or a `return` of a function that is a `view` property, or an argument of `.view(…)` or `.fragment(…)`.

## Why

`condition && child` reads as "show this when", with no empty branch to skip past. Effect UI renders `false`, `null` and `undefined` as nothing, and a view's children can't be numbers, so `&&` can't leak a stray `0`.

## Examples

```ts
// Reported
h.div.children(results.hidden ? RevealButton(h) : null)
h.div.children(loaded ? false : Spinner(h))

// Allowed
h.div.children(results.hidden && RevealButton(h))
h.div.children(!loaded && Spinner(h))
h.div.children(busy ? Saving(h) : Saved(h))
h.input.attr("aria-invalid", invalid ? "true" : undefined)
```

## Exceptions

- A ternary whose branches both render something.
- Attribute values, event handlers that return a message or `undefined`, and other ternaries outside a view's children.

## Why `warn`

The rule has no types. A value that is a child by role but reaches `.children` through a helper isn't seen, and an `Option` needs `Option.isSome(…) &&` or a match rather than `&&` on the `Option`, which the message can't tell.
