import type { CreateRule, ESTree } from "@oxlint/plugins"
import { isFunction, memberName, propertyKey } from "../source.ts"

type Node = ESTree.Node

const isNothing = (node: Node) =>
  (node.type === "Literal" && (node.value === null || node.value === false) && node.raw !== "0") ||
  (node.type === "Identifier" && node.name === "undefined")

const isChildrenArgument = (node: Node): boolean => {
  const parent = node.parent
  if (parent?.type === "ArrayExpression") return isChildrenArgument(parent)
  return parent?.type === "CallExpression" && parent.arguments.includes(node as ESTree.Argument) &&
    memberName(parent.callee) === "children"
}

const isViewFunction = (fn: Node) => {
  const parent = fn.parent
  if (parent?.type === "Property" && parent.value === fn) return propertyKey(parent) === "view"
  return parent?.type === "CallExpression" && ["view", "fragment"].includes(memberName(parent.callee) ?? "")
}

const enclosingFunction = (node: Node): Node | undefined => {
  for (let current = node.parent; current !== null && current !== undefined; current = current.parent) {
    if (isFunction(current)) return current
  }
  return undefined
}

const isViewResult = (node: Node): boolean => {
  const parent = node.parent
  if (parent === null || parent === undefined) return false
  if (parent.type === "ArrowFunctionExpression" && parent.body === node) return isViewFunction(parent)
  if (parent.type !== "ReturnStatement") return false
  const fn = enclosingFunction(parent)
  return fn !== undefined && isViewFunction(fn)
}

const rule: CreateRule = {
  meta: {
    type: "suggestion",
    docs: {
      description: "Render an optional child with `condition && child` (render-optional-children-with-and).",
      url: "https://github.com/devinjameson/effect-traits/blob/main/oxlint/effect-ui/render-optional-children-with-and.md"
    }
  },
  create: (context) => ({
    ConditionalExpression: (node) => {
      const emptyConsequent = isNothing(node.consequent)
      if (emptyConsequent === isNothing(node.alternate)) return
      if (!isChildrenArgument(node) && !isViewResult(node)) return
      context.report({
        node,
        message: emptyConsequent
          ? "Write `!condition && child` instead of a ternary with an empty branch (render-optional-children-with-and)."
          : "Write `condition && child` instead of a ternary with an empty branch (render-optional-children-with-and)."
      })
    }
  })
}

export default rule
