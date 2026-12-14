import type { CreateRule } from "@oxlint/plugins"
import { memberName, propertyKey } from "../source.ts"

const rule: CreateRule = {
  meta: {
    type: "suggestion",
    docs: {
      description: "Give a component without state a `Schema.Null` Model (use-null-for-a-model-without-state).",
      url: "https://github.com/devinjameson/effect-traits/blob/main/oxlint/effect-ui/use-null-for-a-model-without-state.md"
    }
  },
  create: (context) => ({
    Property: (node) => {
      if (propertyKey(node) !== "model") return
      const model = node.value
      if (model.type !== "CallExpression" || memberName(model.callee) !== "Struct") return
      const [fields, ...rest] = model.arguments
      if (rest.length > 0 || fields?.type !== "ObjectExpression" || fields.properties.length > 0) return
      context.report({
        node: model,
        message:
          "A Model without state is `Schema.Null`, with `init` returning `null`, not `Schema.Struct({})` (use-null-for-a-model-without-state)."
      })
    }
  })
}

export default rule
