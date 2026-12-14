# Effect Traits provenance

Copied from [`devinjameson/effect-traits`](https://github.com/devinjameson/effect-traits) at commit `b85cebcae094f12fb21252d480bb024a2ad29349`.

- Traits: `.agents/traits/*.md` (46 files)
- Linter plugins and rule mapping: `oxlint/`

## Local oxlint exemptions

- `oxlint/**`: copied verbatim from `devinjameson/effect-traits` and uses Node AST test fixtures and `node:test` suites rather than Effect application code, so `eslint/no-restricted-properties`, `effecttsgo/*`, `effect/*`, `effect-ui/*`, and `typescript/no-floating-promises` are disabled there in `.oxlintrc.json`.
- `vite.config.ts`, `vitest.config.ts`: bundler and test runner configuration files outside the Effect runtime.
