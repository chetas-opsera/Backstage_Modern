# Frontend bundle size report (WO-034)

**Date:** 2026-12-02  
**Repo:** `chetas-opsera/Backstage_Modern`

## Methodology

```bash
yarn workspace example-app build
du -sh packages/app/dist
# optional: webpack-bundle-analyzer / vite visualizer on the production asset graph
yarn mui-to-bui   # scripts/mui-to-bui/backstage-migration-analytics.js
```

Compare identical Node + production build config on:

| Label                                               | Commit                                                |
| --------------------------------------------------- | ----------------------------------------------------- |
| Pre-migration (app still declares `@material-ui/*`) | tip immediately before WO-023 / WO-030 merges         |
| Post-migration                                      | current `master` after PR #26 (WO-030) / #27 (WO-033) |

## Measurements this session

| Metric                          | Pre                                                 | Post                 | Δ                                                        |
| ------------------------------- | --------------------------------------------------- | -------------------- | -------------------------------------------------------- |
| `packages/app/dist` total bytes | not captured (full app build deferred; Actions off) | deferred             | n/a                                                      |
| Vendor chunk bytes              | deferred                                            | deferred             | n/a                                                      |
| ≥10% vendor reduction target    | —                                                   | **cannot claim yet** | core-components still ships `@material-ui/*` (issue #25) |

## Analytics script

`yarn mui-to-bui` → `scripts/mui-to-bui/backstage-migration-analytics.js` remains available for migration progress counts. Treat its output as supplementary; it is not a substitute for production `dist/` byte tables.

## Caveats

1. App / app-legacy no longer declare `@material-ui/*` directly (WO-030).
2. `@backstage/core-components` still depends on `@material-ui/core`, `@material-ui/icons`, `@material-ui/lab`, and `@material-table/core`, so the vendor graph still pulls MUI v4 until issue #25 lands.
3. Re-run this report after core-components MUI removal to validate the ≥10% vendor reduction AC.

See also `docs/modernization/wo-034-bundle-size.md`.
