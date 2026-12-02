# WO-037 — Cognitive complexity / ForgeScore comparison

## Targets

| Module                                                                                              | Ceiling |
| --------------------------------------------------------------------------------------------------- | ------- |
| settingsRoutes / topicsRoutes / notificationRoutes                                                  | ≤ 15    |
| createRouter orchestrator                                                                           | ≤ 15    |
| parseCursorParams, buildEntityQuery, applyEntityFilters, applyEntityOrdering, transformQueryResults | ≤ 15    |
| queryEntities orchestrator                                                                          | ≤ 20    |

## Baseline

WO-003 / M0: notifications `createRouter` CC≈152; queryEntities CC≈89.

## After decomposition

Measure with ESLint `sonarjs/cognitive-complexity` (or project equivalent) on the extracted files under:

- `plugins/notifications-backend/src/service/`
- `plugins/catalog-backend/src/service/` (extracted helpers)

Attach ForgeScore before/after screenshots or exported JSON from the Forge project dashboard.
