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

## Result this session

Deferred quantitative Δ until `core-components` MUI removal lands (issue #25). App package.json no longer declares `@material-ui/*` directly.
