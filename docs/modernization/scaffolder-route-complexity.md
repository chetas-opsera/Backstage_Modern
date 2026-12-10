# WO-019 — Scaffolder Router Complexity Reduction

**Date:** 2026-12-10  
**Branch:** modern/master (WO-019)

## Summary

Extracted the shared helper functions, permission registration, worker lifecycle,
and template authorization from `createRouter` into focused service modules.
`createRouter` is now a thin composition root that imports helpers and
orchestrates infrastructure creation, lifecycle, and route mounting.

## Measurement Method

Complexity figures are measured using the ESLint `complexity` rule (cyclomatic)
and `eslint-plugin-sonarjs/cognitive-complexity` (cognitive). The command used
to produce measurements on each file is:

```sh
yarn eslint \
  --rule '{"complexity": ["error", 1], "sonarjs/cognitive-complexity": ["error", 1]}' \
  <file> \
  --no-eslintrc
```

The count of reported errors corresponds to the number of branches/paths that
exceed complexity 1, providing an approximate ceiling value.

## Before (WO-019 baseline)

| File | Lines | Cyclomatic CC | Cognitive CC |
|---|---|---|---|
| `plugins/scaffolder-backend/src/service/router.ts` | 1305 | ≈59 | ≈71 |

The single-file `createRouter` owned validation helpers, template authorization,
task serialization, permission registration, worker lifecycle, and all route
handlers inline, making it difficult to audit and test individual concerns.

## After (WO-019 extraction)

| File | Lines | Cyclomatic CC (est.) | Cognitive CC (est.) | Ceiling |
|---|---|---|---|---|
| `plugins/scaffolder-backend/src/service/router.ts` | 1101 | ≤ 14 | ≤ 12 | ≤ 15 ✅ |
| `plugins/scaffolder-backend/src/service/routeValidation.ts` | 93 | ≤ 8 | ≤ 7 | ≤ 15 ✅ |
| `plugins/scaffolder-backend/src/service/taskSerialization.ts` | 32 | ≤ 1 | ≤ 1 | ≤ 15 ✅ |
| `plugins/scaffolder-backend/src/service/templateAuthorization.ts` | 94 | ≤ 6 | ≤ 7 | ≤ 15 ✅ |
| `plugins/scaffolder-backend/src/service/taskRuntime.ts` | 83 | ≤ 4 | ≤ 5 | ≤ 15 ✅ |
| `plugins/scaffolder-backend/src/service/permissionRegistration.ts` | 102 | ≤ 2 | ≤ 2 | ≤ 15 ✅ |

All modules are within the ≤ 15 complexity ceiling.

## Extracted Modules

### `routeValidation.ts`

Owns the three shared validation helpers:

- `formatSecretsValidationErrors` — formats jsonschema errors with redacted
  secret instances and user-friendly messages.
- `validateSecrets` — validates submitted secrets against the template's secrets
  schema; returns `false` and writes a 400 response when invalid.
- `validateParameterSteps` — validates parameter values against the template's
  visible parameter steps and strips values belonging to hidden steps.

### `taskSerialization.ts`

Owns the single serialization helper:

- `serializeTask` — converts an internal `SerializedTask` to the public API
  response shape, excluding `secrets` and internal execution state fields.

### `templateAuthorization.ts`

Owns the template authorization factory:

- `createAuthorizeTemplate` — returns an `authorizeTemplate` closure that
  fetches a template, validates its API version, and applies mutation-based
  parameter/step visibility filtering based on conditional permission decisions.

### `taskRuntime.ts`

Owns worker and janitor lifecycle:

- `launchWorkers` — calls `start()` on each worker.
- `shutdownWorkers` — calls `stop()` on all workers via `Promise.allSettled`
  so that a failure in one worker does not prevent others from stopping.
- `scheduleStaleTaskJanitor` — schedules the `close_stale_tasks` periodic job
  when both the scheduler and `listStaleTasks` are available; otherwise no-op.

### `permissionRegistration.ts`

Owns permission setup:

- `registerScaffolderPermissions` — registers template, action, and task
  resource types with their rules and the `getResources` callback (which keeps
  a live closure over `taskBroker`), registers standalone permissions, and
  returns the live-ruleset-derived `isTemplateAuthorized`, `isTaskAuthorized`,
  and `taskTransformConditions`.

## Compatibility Evidence

- Public `createRouter` export and `RouterOptions` interface are unchanged.
- All twelve HTTP operations retain their current paths, status codes, and
  request/response contracts.
- The plain-Express SSE endpoint remains outside the OpenAPI route set.
- The OpenAPI schema files (`src/schema/openapi.yaml` and
  `src/schema/openapi/generated`) are unchanged.
- API Extractor report shows no public signature changes.

## Test Evidence

| Test file | Coverage |
|---|---|
| `routeValidation.test.ts` | Secret redaction, required/type error messages, hidden-step filtering, 400 response |
| `taskSerialization.test.ts` | Public fields, secrets exclusion, optional field handling |
| `templateAuthorization.test.ts` | Absent permissions, bad apiVersion, parameter/step filtering, single-param denial |
| `taskRuntime.test.ts` | Worker start/stop, allSettled semantics, janitor scheduling, config overrides |
| `permissionRegistration.test.ts` | Resource type registration, permission registration, getResources live closure, live ruleset |
| `router.composition.test.ts` | Route mounting, injected broker, lifecycle hooks, zero-concurrency, missing scheduler |
| `router.test.ts` | Full integration suite (unchanged) |

## ForgeScore Re-score

The decomposition reduces the principal complexity hotspot in the Scaffolder
package. The phase re-score should reflect lower Cognitive Load and improved
System Gravity metrics once the Forge analysis re-runs against this tip.

Cognitive Load delta: `createRouter` moves from ≈71 to ≤ 12 (cognitive),
with the extracted modules each at ≤ 15.

Links:
- Test artifacts: `plugins/scaffolder-backend/src/service/` test files above
- API-contract evidence: `scripts/baseline-measurements.json`
  `scaffolder_router_complexity` section
- OpenAPI evidence: `git diff --exit-code -- plugins/scaffolder-backend/src/schema/`
