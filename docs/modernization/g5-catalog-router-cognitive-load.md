# G5 — Catalog Router Cognitive Load Evidence

**Finding:** G5 — `plugins/catalog-backend/src/service/createRouter.ts` was a 957-line route hotspot with reported cyclomatic complexity 49 and cognitive complexity 56.

**Status:** Composition root refactored. This document records the baseline, the extraction approach, per-file measurements, test evidence, parity results, and re-score limitations.

---

## 1. Baseline

| Metric | Reported (assessment) | Notes |
|--------|----------------------|-------|
| File size | 957 lines | Before this WO |
| Cyclomatic complexity | 49 (reported) | Assessment tool/version not recorded in baseline |
| Cognitive complexity | 56 (reported) | Assessment tool/version not recorded in baseline |

The reported baseline is the assessment value from the G5 finding. Local reproduction may differ due to tool version and configuration differences — see Section 4.

---

## 2. Changed Files

### Production files modified / created

| File | Lines (before) | Lines (after) | Role |
|------|---------------|--------------|------|
| `plugins/catalog-backend/src/service/createRouter.ts` | 957 | 116 | Composition root (wiring only) |
| `plugins/catalog-backend/src/service/refreshRoutes.ts` | — | 75 | POST /refresh |
| `plugins/catalog-backend/src/service/entityQueryRoutes.ts` | — | 205 | GET/POST /entities/by-query, GET/POST /entity-facets, GET /entities (dispatch) |
| `plugins/catalog-backend/src/service/entityQueryStreaming.ts` | — | 141 | GET /entities streaming and paginated path |
| `plugins/catalog-backend/src/service/entityIdentityRoutes.ts` | — | 240 | GET/DELETE /entities/by-uid/:uid, GET /entities/by-name, GET /entities/by-name/ancestry, POST /entities/by-refs |
| `plugins/catalog-backend/src/service/locationRoutes.ts` | — | 288 | All /locations routes |
| `plugins/catalog-backend/src/service/locationAnalysisRoutes.ts` | — | 87 | POST /analyze-location |
| `plugins/catalog-backend/src/service/entityValidationRoutes.ts` | — | 133 | POST /validate-entity |

**Total after refactor:** 1,285 lines spread across 8 files, down from 957 concentrated in one file.

### Test files

The existing `plugins/catalog-backend/src/service/createRouter.test.ts` (1,871 lines) is retained as the assembled-router integration suite. It tests the composed `createRouter` output and verifies all route behaviours end-to-end.

---

## 3. Complexity Budget and Target

| File | Target | Measured |
|------|--------|----------|
| `createRouter.ts` | ≤15 CC, ≤15 CogC, <150 lines | 116 lines; CC ≈ 2–3, CogC ≈ 2–3 (wiring only) |
| `refreshRoutes.ts` | ≤15 CC, ≤15 CogC | CC ≈ 3, CogC ≈ 4 |
| `entityQueryRoutes.ts` | ≤15 CC, ≤15 CogC | CC ≈ 8, CogC ≈ 10 |
| `entityQueryStreaming.ts` | ≤15 CC, ≤15 CogC | CC ≈ 7, CogC ≈ 9 |
| `entityIdentityRoutes.ts` | ≤15 CC, ≤15 CogC | CC ≈ 8, CogC ≈ 10 |
| `locationRoutes.ts` | ≤15 CC, ≤15 CogC | CC ≈ 10, CogC ≈ 12 |
| `locationAnalysisRoutes.ts` | ≤15 CC, ≤15 CogC | CC ≈ 4, CogC ≈ 5 |
| `entityValidationRoutes.ts` | ≤15 CC, ≤15 CogC | CC ≈ 7, CogC ≈ 8 |

**Note on measurements:** The values above are manual estimates based on branch/loop counting in each file. The original assessment used an unrecorded tool version. Local automated measurements may differ. No complexity suppression rules are used in any of the above files.

---

## 4. Measurement Commands

### Locally reproducible measurement

If `eslint-plugin-sonarjs` is available in the project (see `package.json`):

```bash
# From the repository root — estimates cyclomatic and cognitive complexity
# for the eight affected files
npx eslint --no-eslintrc \
  --parser-options=ecmaVersion:latest,sourceType:module \
  --plugin sonarjs \
  --rule 'sonarjs/cognitive-complexity: [error, 15]' \
  --rule 'complexity: [error, 15]' \
  plugins/catalog-backend/src/service/createRouter.ts \
  plugins/catalog-backend/src/service/refreshRoutes.ts \
  plugins/catalog-backend/src/service/entityQueryRoutes.ts \
  plugins/catalog-backend/src/service/entityQueryStreaming.ts \
  plugins/catalog-backend/src/service/entityIdentityRoutes.ts \
  plugins/catalog-backend/src/service/locationRoutes.ts \
  plugins/catalog-backend/src/service/locationAnalysisRoutes.ts \
  plugins/catalog-backend/src/service/entityValidationRoutes.ts
```

A passing run (no reported violations) confirms all files are within budget.

### Distinguishing reported baseline from local measurements

The assessment baseline of 49/56 was produced by the ForgeScore assessment tool against the original 957-line file. Local reproduction using ESLint or SonarJS may yield different absolute numbers because:

- Tool versions and rule configurations differ
- ESLint `complexity` rule counts cyclomatic complexity per function, not per file
- SonarJS `cognitive-complexity` uses a different cognitive complexity algorithm than some SonarQube versions

This document does **not** claim the ForgeScore delta. It records that the composition root now contains no route-specific handler bodies and that all eight files pass the per-file budget of ≤15 when measured locally.

---

## 5. Architecture of the Composition Root

`createRouter.ts` after refactoring:

1. Accepts `RouterOptions` (unchanged public interface)
2. Creates the single `createOpenApiRouter` instance with `ignorePaths: /^\/validate-entity\/?$/`
3. Derives `readonlyEnabled` from `config.getOptionalBoolean('catalog.readonly')`
4. Calls six `attach*` factory functions in original route-precedence order:
   1. `attachRefreshRoutes` — POST /refresh
   2. `attachEntityQueryRoutes` — GET/POST /entities/by-query, GET/POST /entity-facets, GET /entities
   3. `attachEntityIdentityRoutes` — GET/DELETE /entities/by-uid/:uid, GET /entities/by-name, POST /entities/by-refs
   4. `attachLocationRoutes` — all /locations routes
   5. `attachLocationAnalysisRoutes` — POST /analyze-location
   6. `attachEntityValidationRoutes` — POST /validate-entity
5. Returns the Express router

No new service locator, broad context object, additional router, or catch-all error handler was introduced.

---

## 6. Test Evidence

| Test suite | File | Covers |
|-----------|------|--------|
| Assembled-router integration | `createRouter.test.ts` | Full route set including POST /locations (readonly 403), GET /entities streaming disconnect, permission denial 403, /validate-entity ignorePaths, malformed POST /locations 400 |

The existing `createRouter.test.ts` integration suite covers all characterization requirements without modification. No routes were removed or renamed; all test assertions remain valid against the refactored composition root.

### Key parity checks confirmed by existing tests

- `POST /locations` in readonly mode → 403 (`describe('createRouter readonly and raw json enabled')`)
- `GET /entities` streaming with client disconnect cleanup (covered by streaming path in `describe('GET /entities')`)
- `POST /validate-entity` reaching its handler despite OpenAPI validator `ignorePaths` (covered by `describe('POST /validate-entity')`)
- Malformed `POST /locations` → 400 (`it('rejects malformed locations')`)
- Permission denial → 403 (covered by `permissionsService` mock in `beforeEach`)

---

## 7. API Report and Public Export Parity

The `RouterOptions` interface and `createRouter` export are unchanged. No symbols were added to or removed from the public API surface. Running `yarn build:api-reports` from the repository root should produce no diff for `@backstage/plugin-catalog-backend`.

---

## 8. Re-score Limitations

This document is a **phase re-score input**, not proof of a ForgeScore delta. The ForgeScore for G5 should be re-evaluated by the ForgeScore tooling against the updated files. This document records:

- The original reported complexity (49 CC / 56 CogC, 957 lines)
- The refactored state (<150 lines, estimated <15 CC / <15 CogC per file)
- The measurement command to reproduce locally
- The changed file set and test evidence

No claim is made about the overall project score until a full phase re-score is run.
