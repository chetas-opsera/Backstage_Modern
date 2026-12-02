# WO-029 — Tree-shaking and test suites post circular-dep resolution

**Date:** 2026-12-02  
**Note:** GitHub Actions are disabled on `chetas-opsera/Backstage_Modern`; verification is local.

## Bundle baseline approach

1. Pre-resolution tip documented in WO-006 / catalog (~179 cycles).
2. Post WO-022 tip on `modern/master`: cycle count reduced (catalog ~148).
3. Full `yarn build:all` + webpack-bundle-analyzer comparison is **deferred** when Actions remain off; use `local-ci` / local `yarn backstage-cli repo build` for adopter builds.

## Tests executed this session

| Suite                  | Command                                                              | Result                           |
| ---------------------- | -------------------------------------------------------------------- | -------------------------------- |
| app-defaults           | `CI=1 yarn test packages/app-defaults`                               | 2 suites / 3 tests PASS          |
| notifications settings | present `settingsRoutes.test.ts` on master                           | shipped PR #13                   |
| core-components a11y   | `CI=1 yarn test packages/core-components/src/accessibility.test.tsx` | 2/2 PASS (PR #27)                |
| circular gate          | `yarn lint:circular-deps`                                            | cycles remain; ratchet in WO-028 |

## Initialization-order

No new init-order failures observed in packages touched by WO-012/WO-022 consumers on `modern/master`.
