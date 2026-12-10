# G5 — Catalog Router Characterization Baseline

**Status:** Phase 0 — Authoritative baseline  
**Date:** 2026-12-10  
**Finding ID:** G5  
**Area:** catalog-backend  

This document records the HTTP surface of `plugins/catalog-backend/src/service/createRouter.ts`
before any route-group extraction takes place.  It is the parity oracle for the entity, location,
and mutation route extraction work orders and for the final thin-root verification.

---

## 1. Source file baseline

| Metric | Value |
|---|---|
| File | `plugins/catalog-backend/src/service/createRouter.ts` |
| Lines | 957 |
| Reported cyclomatic complexity | 49 |
| Reported cognitive complexity | 56 |

### Repeatable measurement command

```sh
# From the repository root — requires npx and eslint-plugin-sonarjs to be installed via yarn.
# The numbers below were produced by the CI complexity reporter; use the same method for comparison.

npx ts-node --skipProject -e "
  const { ESLint } = require('eslint');
  const eslint = new ESLint({
    baseConfig: {
      plugins: ['sonarjs'],
      rules: {
        'sonarjs/cognitive-complexity': ['error', 1],
        'complexity': ['error', 1],
      },
    },
    useEslintrc: false,
  });
  eslint
    .lintFiles(['plugins/catalog-backend/src/service/createRouter.ts'])
    .then(r => r[0]?.messages.forEach(m => console.log(m.ruleId, m.message)));
"
```

Alternatively, use the project's own lint target with complexity rules enabled:

```sh
# Record cyclomatic and cognitive complexity counts
yarn workspace @backstage/plugin-catalog-backend lint --rule 'complexity: [error,1]' \
  plugins/catalog-backend/src/service/createRouter.ts 2>&1 | grep complexity | wc -l
```

---

## 2. Route registration order

Routes are registered in `createRouter` in the following order.  This order is a contract:
consumers relying on route-match priority must not observe a different resolution after extraction.

| # | Method | Path | Handler description | Registration group |
|---|--------|------|--------------------|--------------------|
| 1 | POST | `/refresh` | Entity refresh via refreshService | Standalone |
| 2 | GET | `/entities` | Streaming entity query (all / paginated) | router chain |
| 3 | POST | `/entities/by-query` | Predicate-based entity query (body) | router chain |
| 4 | GET | `/entities/by-query` | Predicate-based entity query (query params) | router chain |
| 5 | GET | `/entities/by-uid/:uid` | Single entity lookup by UID | router chain |
| 6 | DELETE | `/entities/by-uid/:uid` | Entity deletion by UID | router chain |
| 7 | GET | `/entities/by-name/:kind/:namespace/:name` | Single entity lookup by name triplet | router chain |
| 8 | GET | `/entities/by-name/:kind/:namespace/:name/ancestry` | Entity ancestry graph | router chain |
| 9 | POST | `/entities/by-refs` | Batch entity lookup by entity refs | router chain |
| 10 | GET | `/entity-facets` | Faceted counts (query params) | router chain |
| 11 | POST | `/entity-facets` | Faceted counts (body) | router chain |
| 12 | POST | `/locations` | Create location | router chain |
| 13 | GET | `/locations` | List all locations | router chain |
| 14 | POST | `/locations/by-query` | Query / paginate locations (body) | router chain |
| 15 | GET | `/locations/:id` | Get location by id | router chain |
| 16 | PUT | `/locations/:id` | Update location | router chain |
| 17 | DELETE | `/locations/:id` | Delete location | router chain |
| 18 | GET | `/locations/by-entity/:kind/:namespace/:name` | Get location by entity ref | router chain |
| 19 | POST | `/analyze-location` | Analyze location via LocationAnalyzer | Standalone |
| 20 | POST | `/validate-entity` | Validate entity via AuthorizedValidationService | Standalone |

---

## 3. Request helpers used per route

| Route | Query/body helpers |
|---|---|
| GET /entities | `parseEntityFilterParams`, `parseEntityTransformParams`, `parseEntityOrderParams`, `parseEntityPaginationParams` |
| POST /entities/by-query | `parseEntityQuery`, `parseEntityTransformParams` |
| GET /entities/by-query | `parseQueryEntitiesParams`, `parseEntityTransformParams` |
| GET /entities/by-uid/:uid | `basicEntityFilter` |
| POST /entities/by-refs | `entitiesBatchRequest`, `parseEntityFilterParams`, `parseEntityTransformParams` |
| GET /entity-facets | `parseEntityFilterParams`, `parseEntityFacetParams` |
| POST /entity-facets | `parseEntityFacetsQuery` |
| POST /locations | `validateRequestBody` + `locationInput` schema |
| POST /locations/by-query | `parseLocationQuery`, `encodeLocationQueryCursor` |
| PUT /locations/:id | `validateRequestBody` + `locationInput` schema |
| POST /analyze-location | `validateRequestBody` + inline `z.object` |
| POST /validate-entity | `validateRequestBody` + inline `z.object`, `validateEntityEnvelope`, `parseLocationRef` |

---

## 4. Response helpers used per route

| Route | Response helper |
|---|---|
| GET /entities (paginated) | `writeEntitiesResponse` |
| GET /entities (streaming) | `createEntityArrayJsonStream` → `responseStream.send` / `complete` / `close` |
| POST /entities/by-query | `writeEntitiesResponse` with `responseWrapper` |
| GET /entities/by-query | `writeEntitiesResponse` with `responseWrapper` |
| GET /entities/by-uid/:uid | `writeSingleEntityResponse` |
| GET /entities/by-name/... | `writeSingleEntityResponse` |
| POST /entities/by-refs | `writeEntitiesResponse` with `responseWrapper` |
| GET /entity-facets | `res.status(200).json(response)` |
| POST /entity-facets | `res.status(200).json(response)` |
| POST /locations | `res.status(201).json(output)` |
| GET /locations | `res.status(200).json(locations.map(l => ({ data: l })))` |
| POST /locations/by-query | `res.status(200).json({ items, totalItems, pageInfo })` |
| GET /locations/:id | `res.status(200).json(output)` |
| PUT /locations/:id | `res.status(200).json(output)` |
| DELETE /locations/:id | `res.status(204).end()` |
| GET /locations/by-entity/... | `res.status(200).json(output)` |
| POST /analyze-location | `res.status(200).json(output)` |
| POST /validate-entity (ok) | `res.status(200).end()` |
| POST /validate-entity (invalid) | `res.status(400).json({ errors })` |
| DELETE /entities/by-uid/:uid | `res.status(204).end()` |

---

## 5. Readonly mode rules

| Route | Allowed in readonly? | Notes |
|---|---|---|
| GET /entities | ✅ | Read-only, always permitted |
| GET /entities/by-query | ✅ | Read-only |
| POST /entities/by-query | ✅ | Read-only |
| GET /entities/by-uid/:uid | ✅ | Read-only |
| **DELETE /entities/by-uid/:uid** | **✅** | **Permitted** — no other way to remove stale entities |
| GET /entities/by-name/... | ✅ | Read-only |
| GET /entities/by-name/.../ancestry | ✅ | Read-only |
| POST /entities/by-refs | ✅ | Read-only |
| GET /entity-facets | ✅ | Read-only |
| POST /entity-facets | ✅ | Read-only |
| **POST /locations** (non-dryRun) | ❌ | Rejected — 403 `not allowed in readonly` |
| POST /locations (dryRun=true) | ✅ | DryRun is a read operation |
| GET /locations | ✅ | Read-only |
| POST /locations/by-query | ✅ | Read-only |
| GET /locations/:id | ✅ | Read-only |
| **PUT /locations/:id** | ❌ | Rejected — 403 |
| **DELETE /locations/:id** | ❌ | Rejected — 403 |
| GET /locations/by-entity/... | ✅ | Read-only |
| POST /analyze-location | ✅ | Analysis is read-only |
| POST /validate-entity | ✅ | Validation is read-only |

> **Contract note:** The exception for `DELETE /entities/by-uid/:uid` in readonly mode is
> intentional and must be preserved by any extraction.

---

## 6. Authentication and credential resolution

All routes resolve credentials via `httpAuth.credentials(req)` **except** `POST /refresh`, which
additionally supports a legacy `authorizationToken` body field:

```
POST /refresh
  if req.body.authorizationToken:
    credentials = await auth.authenticate(authorizationToken)
  else:
    credentials = await httpAuth.credentials(req)
```

This backwards-compatibility path must be preserved verbatim.

---

## 7. Audit event semantics

| Route | eventId | severityLevel | On success | On failure |
|---|---|---|---|---|
| POST /refresh | `entity-mutate` | `medium` | `auditorEvent.success()` | `auditorEvent.fail({ error })` then rethrow |
| GET /entities | `entity-fetch` | (default) | `auditorEvent.success()` | `auditorEvent.fail({ error })` then rethrow |
| POST /entities/by-query | `entity-fetch` | (default) | `auditorEvent.success({ meta })` | `auditorEvent.fail({ error })` then rethrow |
| GET /entities/by-query | `entity-fetch` | (default) | `auditorEvent.success({ meta })` | `auditorEvent.fail({ error })` then rethrow |
| GET /entities/by-uid/:uid | `entity-fetch` | (default) | `auditorEvent.success({ meta: { entities } })` | `auditorEvent.fail({ error })` then rethrow |
| DELETE /entities/by-uid/:uid | `entity-mutate` | `medium` | `auditorEvent.success()` | `auditorEvent.fail({ error })` then rethrow |
| GET /entities/by-name/... | `entity-fetch` | (default) | `auditorEvent.success()` | `auditorEvent.fail({ error })` then rethrow |
| GET /entities/by-name/.../ancestry | `entity-fetch` | (default) | `auditorEvent.success({ meta: { rootEntityRef, ancestry } })` | `auditorEvent.fail({ error })` then rethrow |
| POST /entities/by-refs | `entity-fetch` | (default) | `auditorEvent.success({ meta: { ...request } })` | `auditorEvent.fail({ error })` then rethrow |
| GET /entity-facets | `entity-facets` | (default) | `auditorEvent.success()` | `auditorEvent.fail({ error })` then rethrow |
| POST /entity-facets | `entity-facets` | (default) | `auditorEvent.success()` | `auditorEvent.fail({ error })` then rethrow |
| POST /locations | `location-mutate` | `medium` / `low` (dryRun) | `auditorEvent.success({ meta: { location } })` | `auditorEvent.fail({ error, meta: { location, isDryRun } })` then rethrow |
| GET /locations | `location-fetch` | (default) | `auditorEvent.success()` | `auditorEvent.fail({ error })` then rethrow |
| POST /locations/by-query | `location-fetch` | (default) | `auditorEvent.success()` | `auditorEvent.fail({ error })` then rethrow |
| GET /locations/:id | `location-fetch` | (default) | `auditorEvent.success({ meta: { output } })` | `auditorEvent.fail({ error })` then rethrow |
| PUT /locations/:id | `location-mutate` | `medium` | `auditorEvent.success({ meta: { location } })` | `auditorEvent.fail({ error })` then rethrow |
| DELETE /locations/:id | `location-mutate` | `medium` | `auditorEvent.success()` | `auditorEvent.fail({ error })` then rethrow |
| GET /locations/by-entity/... | `location-fetch` | (default) | `auditorEvent.success({ meta: { output } })` | `auditorEvent.fail({ error })` then rethrow |
| POST /analyze-location | `location-analyze` | (default) | `auditorEvent.success({ meta: { output } })` | `auditorEvent.fail({ error })` then rethrow |
| POST /validate-entity | `entity-validate` | (default) | `auditorEvent.success()` | `auditorEvent.fail({ error })` then rethrow |

**Critical rethrow contract:** Every route's `catch` block calls `auditorEvent.fail({ error })`
**and then rethrows**.  Extracting a route must preserve this sequence so error middleware continues
to receive the original error.

---

## 8. OpenAPI middleware — createOpenApiRouter ignorePaths

`createRouter` constructs the router via:

```typescript
const router = await createOpenApiRouter({
  validatorOptions: {
    ignorePaths: /^\/validate-entity\/?$/,
  },
});
```

The `ignorePaths` regex bypasses OpenAPI request validation for `POST /validate-entity`.
This is intentional: the endpoint accepts entity documents that may not strictly conform to
the OpenAPI request schema, delegating validation to `AuthorizedValidationService` instead.
This configuration must be preserved unchanged in any thin-root extraction.

---

## 9. Streaming behavior — GET /entities

The `GET /entities` route has two code paths:

1. **Paginated path** (when `pagination` params are present): loads all entities into memory via
   `entitiesCatalog.entities` and writes them with `writeEntitiesResponse`. Adds a `Link` header
   for the next page when `pageInfo.hasNextPage` is true.

2. **Streaming path** (default, no pagination): uses `createEntityArrayJsonStream` to write
   entities incrementally via `entitiesCatalog.queryEntities` in a cursor-driven loop.  The stream
   monitors write results for `'closed'` to detect client disconnects and exits the loop early
   without an unhandled promise.  The `finally { responseStream.close() }` block ensures the
   response is always ended.

**Contract:** A client disconnect during the streaming path must not leave the response open or
produce an unhandled rejection.  The `'closed'` sentinel check and the `finally` block are the
mechanism; both must be present after any extraction.

---

## 10. Cursor and pagination contracts

| Route | Cursor encoding | Error on malformed cursor |
|---|---|---|
| GET /entities/by-query | `encodeCursor`/`decodeCursor` (base64 JSON) | 400 — message matches `/Malformed cursor/` |
| POST /entities/by-query | Same encoding, cursor in request body | 400 on schema mismatch |
| POST /locations/by-query | `encodeLocationQueryCursor` (plain base64 JSON) | 400 on parse error |

---

## 11. Baseline test command and expected results

```sh
# Run the full catalog-backend test suite including characterization tests
CI=1 yarn workspace @backstage/plugin-catalog-backend test --runInBand \
  plugins/catalog-backend/src/service/createRouter.test.ts \
  plugins/catalog-backend/src/service/createRouter.characterization.test.ts
```

Both files must pass with zero failures.  `createRouter.ts` must have no production-code diff.

---

## 12. Contract ambiguities observed

| Observation | Notes |
|---|---|
| `GET /entities` Link header | Only set when `pagination` params trigger the slow path; the streaming path does not set a `Link` header. This distinction must be preserved. |
| `/locations/by-query` cursor format | Uses a simpler base64-encoded plain JSON format (`{ limit, afterId?, query? }`) distinct from the entity cursor encoding.  Consumers must not interchange the two formats. |
| `POST /refresh` authorizationToken | Deprecated body field still accepted for backward compatibility. No other route supports this pattern. |
| `validate-entity` 400 shape | Returns `{ errors: SerializedError[] }` (not `{ error: ... }`), different from other error routes. This asymmetry is intentional and must be preserved. |
