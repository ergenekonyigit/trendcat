import type { Plugin } from "@oxlint/plugins"
import nameTestHarnessesByKind from "./effect-ui/name-test-harnesses-by-kind.ts"
import renderOptionalChildrenWithAnd from "./effect-ui/render-optional-children-with-and.ts"
import separateUpdateHandlers from "./effect-ui/separate-update-handlers.ts"
import useNullForAModelWithoutState from "./effect-ui/use-null-for-a-model-without-state.ts"

const plugin: Plugin = {
  meta: { name: "effect-ui" },
  rules: {
    "name-test-harnesses-by-kind": nameTestHarnessesByKind,
    "render-optional-children-with-and": renderOptionalChildrenWithAnd,
    "separate-update-handlers": separateUpdateHandlers,
    "use-null-for-a-model-without-state": useNullForAModelWithoutState
  }
}

export default plugin
