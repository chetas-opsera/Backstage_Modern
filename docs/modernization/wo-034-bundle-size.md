# WO-034 — Frontend bundle size after MUI removal

**Date:** 2026-12-02

## Preconditions

WO-030 removed `@material-ui/*` from `example-app` and `example-app-legacy`.  
`core-components` still carries MUI (see `packages/core-components/MUI_ADJACENT_DEPENDENCIES.md` and issue #25), so **≥10% vendor reduction is not yet expected** for the full monorepo.

## Measurement recipe

```bash
yarn backstage-cli repo build --all
# compare packages/app dist / webpack stats before tip vs after WO-030
```

Evaluate `scripts/mui-to-bui/backstage-migration-analytics.js` if present for migration progress metrics.

## Result this session (2026-12-02 / tip `19e37e5568`)

Deferred quantitative Δ until `core-components` MUI removal lands (issue #25). App / app-legacy package.json no longer declare `@material-ui/*` directly (WO-030 / PR #26). Chromatic + axe coverage for residual MUI surfaces landed in PR #27 (WO-033).
