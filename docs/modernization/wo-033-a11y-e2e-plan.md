# WO-033 — Visual / e2e / WCAG plan

## Delivered

1. Extended `.github/workflows/verify_chromatic.yml` (and noop twin) paths to include `packages/core-components/src/**` and `packages/app-defaults/src/**`.
2. Included `packages/core-components` in the Chromatic Storybook story set (`.storybook/main.ts`).
3. Added `@axe-core/playwright` e2e suite at `packages/app/e2e-tests/a11y.test.ts` (home, catalog, search).
4. Added `yarn workspace @backstage/core-components test:accessibility` (jest-axe on Link + WarningPanel).
5. Results recorded in [`MIGRATION-TEST-REPORT.md`](./MIGRATION-TEST-REPORT.md).

## Follow-through

- Re-run Chromatic after merge to accept the new core-components baseline.
- Tighten/remove `PREEXISTING_RULE_IDS` once issue #25 clears residual MUI from core-components.
- Flip Storybook `parameters.a11y.test` from `todo` → `error` when the story corpus is clean.
