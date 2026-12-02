---
'@backstage/frontend-plugin-api': patch
'@backstage/cli-node': patch
---

Broke several high-fan-in circular dependencies by consuming WO-012 interface packages: `@backstage/plugin-frontend-node` markers in frontend-internal opaque types, deep `@internal/frontend` imports, CLI `-node` subpath exports, and a leaf `resolvedExtensionInputs` module. Madge cycle count is reduced but not zero; see `docs/circular-dependency-catalog.md` WO-022 section.