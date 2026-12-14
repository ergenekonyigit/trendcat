import type { Context, CreateRule, ESTree, Scope } from "@oxlint/plugins"
import { memberName, objectName } from "../source.ts"

type Node = ESTree.Node

type Kind = "story" | "scene" | "play"

const kindsByModule: Readonly<Record<string, Kind>> = {
  Story: "story",
  Scene: "scene",
  HtmlScene: "scene",
  Play: "play",
  HtmlPlay: "play"
}

const kindOfMake = (node: Node | null | undefined): Kind | undefined => {
  if (node?.type !== "CallExpression" || memberName(node.callee) !== "make") return undefined
  const module = objectName(node.callee)
  return module === undefined ? undefined : kindsByModule[module]
}

const kindOfBinding = (context: Context, identifier: ESTree.IdentifierReference): Kind | undefined => {
  for (let scope: Scope | null = context.sourceCode.getScope(identifier); scope !== null; scope = scope.upper) {
    const variable = scope.set.get(identifier.name)
    if (variable === undefined) continue
    const definition = variable.defs[0]?.node
    return definition?.type === "VariableDeclarator" ? kindOfMake(definition.init) : undefined
  }
  return undefined
}

const kindOfYield = (context: Context, node: Node | null | undefined): Kind | undefined => {
  if (node?.type !== "YieldExpression" || !node.delegate) return undefined
  const argument = node.argument
  if (argument?.type === "Identifier") return kindOfBinding(context, argument)
  return kindOfMake(argument)
}

const isNamedFor = (name: string, kind: Kind) =>
  name === kind || name.endsWith(kind[0]!.toUpperCase() + kind.slice(1))

const rule: CreateRule = {
  meta: {
    type: "suggestion",
    docs: {
      description: "Name a test harness binding `story`, `scene` or `play` after its kind (name-test-harnesses-by-kind).",
      url: "https://github.com/devinjameson/effect-traits/blob/main/oxlint/effect-ui/name-test-harnesses-by-kind.md"
    }
  },
  create: (context) => ({
    VariableDeclarator: (node) => {
      if (node.id.type !== "Identifier") return
      const kind = kindOfYield(context, node.init)
      if (kind === undefined || isNamedFor(node.id.name, kind)) return
      const suffix = kind[0]!.toUpperCase() + kind.slice(1)
      context.report({
        node: node.id,
        message:
          `Name this ${kind} \`${kind}\`, or \`…${suffix}\` when a test holds two (name-test-harnesses-by-kind).`
      })
    }
  })
}

export default rule
