# MUI → BUI migration test report (WO-033)

Date: 2026-12-02  
Repo: `chetas-opsera/Backstage_Modern`  
Related: WO-030 (app MUI removal), issue #25 (core-components residual MUI)

## Visual regression (Chromatic)

| Item                                                    | Result                                                                                                                                                              |
| ------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Trigger paths include `packages/core-components/src/**` | Yes (`.github/workflows/verify_chromatic.yml`)                                                                                                                      |
| Trigger paths include `packages/app-defaults/src/**`    | Yes                                                                                                                                                                 |
| No-op workflow paths-ignore kept in sync                | Yes (`verify_chromatic-noop.yml`)                                                                                                                                   |
| Chromatic story set includes `packages/core-components` | Yes (`.storybook/main.ts` when `STORYBOOK_STORY_SET=chromatic`)                                                                                                     |
| Pre-migration baseline                                  | Not available in this fork — first Chromatic run after merge establishes the post-migration baseline; intentional BUI spacing/color diffs must be reviewed/accepted |

## Accessibility

| Item                                                           | Result                                                                                                  |
| -------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| `@storybook/addon-a11y`                                        | Already configured in `.storybook/main.ts` + `.storybook/preview.tsx`                                   |
| `yarn workspace @backstage/core-components test:accessibility` | Runs axe-core via `src/accessibility.test.tsx` (Link, WarningPanel)                                     |
| Playwright + `@axe-core/playwright`                            | `packages/app/e2e-tests/a11y.test.ts` covers `/home`, `/catalog`, `/search`                             |
| WCAG tags                                                      | `wcag2a`, `wcag2aa`, `wcag21a`, `wcag21aa`                                                              |
| Pre-existing exclusions                                        | `color-contrast`, `landmark-one-main`, `region`, `page-has-heading-one` (MUI-era noise until issue #25) |
| Gate                                                           | Fails on new `critical` / `serious` violations only                                                     |

## Playwright e2e

| Item            | Result                                                                |
| --------------- | --------------------------------------------------------------------- |
| Command         | `yarn e2e:test` (alias of `yarn test:e2e`)                            |
| Existing suites | `app.test.ts`, `HomePage.test.ts`, `SearchPage.test.ts`               |
| New a11y suite  | `a11y.test.ts`                                                        |
| Local run note  | Requires app (`:3000`) + backend (`:7007`) or `CI` + `PLAYWRIGHT_URL` |

## Residual risk

`packages/core-components` still depends on `@material-ui/*` (~97 files). Full zero-violation Storybook sweeps and a true post-MUI visual baseline remain blocked on issue #25. This story closes the **coverage gap** (Chromatic paths, axe wiring, e2e a11y smoke) so regressions are caught as migration continues.
