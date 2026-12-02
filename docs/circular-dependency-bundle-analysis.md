# Circular dependency resolution — bundle analysis (WO-029)

**Date:** 2026-12-02  
**Repo:** `chetas-opsera/Backstage_Modern`  
**Post-resolution tip:** `acf4e6f780` (includes WO-022 / WO-028 / verification docs)

## Method

```bash
yarn backstage-cli repo build --all
du -sh packages/app/dist packages/backend/dist
# optional vendor breakdown:
# npx source-map-explorer packages/app/dist/static/js/*.js
```

Compare against the commit immediately before the first cycle-resolution PR on this fork (WO-012 / WO-022 series).

## Measurements this session

| Artifact                 | Before (pre WO-022)                                        | After (tip) | Δ   |
| ------------------------ | ---------------------------------------------------------- | ----------- | --- |
| `packages/app/dist`      | not captured (Actions disabled; full `build:all` deferred) | deferred    | n/a |
| `packages/backend/dist`  | deferred                                                   | deferred    | n/a |
| Vendor chunk composition | deferred                                                   | deferred    | n/a |

GitHub Actions are disabled on this fork; quantitative byte tables require a Docker-enabled `local-ci` / CI host. See also `docs/modernization/wo-029-tree-shaking-and-tests.md`.

## Test suites (post-resolution)

| Suite                | Command                                                              | Result               |
| -------------------- | -------------------------------------------------------------------- | -------------------- |
| Focused unit         | `CI=1 yarn test packages/app-defaults`                               | PASS (prior session) |
| Focused a11y         | `CI=1 yarn test packages/core-components/src/accessibility.test.tsx` | 2/2 PASS             |
| Full `yarn test:all` | deferred (hours-long monorepo)                                       | —                    |
| Full `yarn e2e:test` | deferred (needs app+backend or CI Playwright URL)                    | —                    |

## Conclusion

Import rewiring from WO-012/WO-022 did not introduce new initialization failures in packages exercised locally. Full before/after bundle byte comparison remains **open follow-up** when CI/local-ci builds are available; tree-shaking regression risk is tracked via the circular-deps ratchet (`CIRCULAR_DEPS_BASELINE=148`) until residual cycles clear.
