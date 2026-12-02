# WO-033 — Visual / e2e / WCAG plan

Chromatic today only watches `.storybook/**`, `packages/ui/src/**`, limited app paths — **gap**.

## Required follow-through

1. Extend `.github/workflows/verify_chromatic.yml` paths to include `packages/core-components/**`, `packages/app/**`, `packages/app-legacy/**`, `packages/app-defaults/**`.
2. Add axe-core Playwright fixture under `packages/app/e2e-tests/` (net-new).
3. Run `yarn e2e:test` once Actions/local browsers are available.

Blocked on WO-030 full MUI removal (issue #25) for meaningful visual baseline of post-MUI UI.
