import type { CreateRule, ESTree } from "@oxlint/plugins"
import { isBlankLineBetween, isFunction, isSameLine, memberName, objectName, propertyKey, startOfNextLine } from "../source.ts"

const isHandlerRecord = (node: ESTree.ObjectExpression) =>
  node.properties.length > 1 &&
  node.properties.every((property) => property.type === "Property" && isFunction(property.value))

const isUpdateRecord = (node: ESTree.ObjectExpression) => {
  const parent = node.parent
  if (parent?.type === "Property" && parent.value === node) {
    return propertyKey(parent) === "update" && isHandlerRecord(node)
  }
  if (parent?.type === "CallExpression" && parent.arguments[0] === node) {
    return memberName(parent.callee) === "update" && (objectName(parent.callee) ?? "").endsWith("Def")
  }
  return false
}

const rule: CreateRule = {
  meta: {
    type: "layout",
    fixable: "whitespace",
    docs: {
      description: "Put a blank line between a component's `update` handlers (separate-update-handlers).",
      url: "https://github.com/devinjameson/effect-traits/blob/main/oxlint/effect-ui/separate-update-handlers.md"
    }
  },
  create: (context) => ({
    ObjectExpression: (node) => {
      if (!isUpdateRecord(node)) return
      node.properties.forEach((property, index) => {
        const previous = index === 0 ? undefined : node.properties[index - 1]
        if (previous === undefined) return
        if (isBlankLineBetween(context, previous.range[1], property.range[0])) return
        const message = "Put a blank line between `update` handlers (separate-update-handlers)."
        if (isSameLine(context, previous.range[1], property.range[0])) {
          context.report({ node: property, message })
          return
        }
        const lineStart = startOfNextLine(context, previous.range[1])
        context.report({
          node: property,
          message,
          fix: (fixer) => fixer.insertTextBeforeRange([lineStart, lineStart], "\n")
        })
      })
    }
  })
}

export default rule
