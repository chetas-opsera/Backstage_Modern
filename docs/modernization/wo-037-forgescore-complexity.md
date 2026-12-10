# WO-037 — Cognitive complexity / ForgeScore comparison

**Date:** 2026-12-02  
**Tip:** `19e37e5568` (`modern/master`)

## Targets

| Module                                                                                              | Ceiling |
| --------------------------------------------------------------------------------------------------- | ------- |
| settingsRoutes / topicsRoutes / notificationRoutes                                                  | ≤ 15    |
| createRouter orchestrator                                                                           | ≤ 15    |
| parseCursorParams, buildEntityQuery, applyEntityFilters, applyEntityOrdering, transformQueryResults | ≤ 15    |
| queryEntities orchestrator                                                                          | ≤ 20    |

## Baseline (WO-006 / M0)

| Module                       | Approx CC |
| ---------------------------- | --------- |
| notifications `createRouter` | ≈152      |
| catalog `queryEntities`      | ≈89       |

## After decomposition (line counts on tip `19e37e5568`)

| File                                                              | Lines |
| ----------------------------------------------------------------- | ----- |
| `plugins/notifications-backend/src/service/router.ts`             | 172   |
| `plugins/notifications-backend/src/service/settingsRoutes.ts`     | 73    |
| `plugins/notifications-backend/src/service/topicsRoutes.ts`       | 74    |
| `plugins/notifications-backend/src/service/notificationRoutes.ts` | 120   |

Monolithic `createRouter` was split into composable route modules (WO-008/009/019). Catalog `queryEntities` was split into `parseCursorParams`, `buildEntityQuery`, `applyEntityFilters`, `applyEntityOrdering`, `transformQueryResults` (WO-005/016/017/018/024).

## ForgeScore

Compare project ForgeScore on the Forge dashboard before F1–F5 vs after this tip. Export JSON/screenshots into the release notes PR if product requires a numeric delta; structural decomposition above is the code evidence for WO-037.

## ForgeScore snapshot (2026-12-02)

| Metric          | Value                                                               |
| --------------- | ------------------------------------------------------------------- |
| Composite score | **66**                                                              |
| Maturity        | Established                                                         |
| Source          | `get_forge_score` on project `e888933a-47b7-403d-8e82-a0040e67b133` |

Notable remaining findings still call out GitHub N+1 / queryEntities complexity in the score narrative; code on this fork already landed BatchedTeamMemberResolver + queryEntities decomposition — treat the score text as lagging until the next Forge re-analysis.

## G5 Trust Boundaries re-score (WO-008)

The Trust dimension re-score based on the four-case backend security matrix is
recorded in the following documents. These do not alter the historical baseline
measurements above.

| Document | Description |
| -------------------------------------------------------------------- | ------------------------------------------- |
| [g5-trust-verification.md](./g5-trust-verification.md) | Reproducible four-case matrix evidence |
| [g5-trust-rescore.md](./g5-trust-rescore.md) | ForgeScore Trust re-score (Trust ≥ 72) |
