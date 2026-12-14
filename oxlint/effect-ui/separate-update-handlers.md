# `effect-ui/separate-update-handlers`

Enforces part of the trait [`separate-update-handlers`](../../.agents/traits/separate-update-handlers.md). Recommended severity: `error`. Autofixable.

## What it reports

Two neighbouring handlers with no blank line between them in a component's `update` record:

- the object passed to `XDef.update({…})`, for a definition whose name ends in `Def`;
- the object under an `update:` key whose every property is a function, as in `XDef.make({ update: {…} })`.

## Why

A reader scanning `update` sees where one message's handling ends and the next begins, one-line handlers included.

## Examples

```ts
// Reported
const handle = DeckEditorDef.update({
  ChangedDeck: ($) => $.model,
  BlurredSlideText: ($) => $.evolve({ editingText: false })
})

// Allowed
const handle = DeckEditorDef.update({
  ChangedDeck: ($) => $.model,

  BlurredSlideText: ($) => $.evolve({ editingText: false })
})
```

The fix adds a blank line after the earlier handler. When two handlers share a line the rule reports without a fix.

## Left to review

Blank lines between the cases of a `match` that handles a message's contents inside a handler. The rule can't tell that match from other matches.
