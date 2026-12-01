---
'@backstage/plugin-frontend-node': minor
'@backstage/cli-node': patch
'@backstage/plugin-catalog-node': patch
'@backstage/plugin-scaffolder-node': patch
---

Added shared `-node` interface contracts for circular-dependency resolution ahead of consumer rewiring. Introduces `@backstage/plugin-frontend-node` and extends CLI, catalog, and scaffolder node libraries with cycle-breaking type definitions.
