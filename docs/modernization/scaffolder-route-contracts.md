# Scaffolder Route-Contract Matrix

**Date:** 2026-12-10
**Source revision:** `0f1cf5e06d6f591f12607bd5654765e6b9114146` (`modern/master`)
**Contract source:** `plugins/scaffolder-backend/src/schema/openapi.yaml` and the
plain-Express `GET /v2/tasks/:taskId/eventstream` registration in
`plugins/scaffolder-backend/src/service/router.ts`.

This document describes the observable HTTP contract for every Scaffolder v2
operation.  Each row is backed by executable characterization tests in
`plugins/scaffolder-backend/src/service/router.test.ts`; the test name is noted
in the **Characterization case** column.  The router, OpenAPI document, and
generated models remain unchanged; this matrix is a read-only baseline.

---

## 1 — GET /v2/templates/:namespace/:kind/:name/parameter-schema

| Field | Value |
|---|---|
| **OpenAPI operation** | `GetTemplateParameterSchema` / tag `Templates` |
| **Request validation** | Path params parsed to `CompoundEntityRef`; no request body |
| **Authentication** | `httpAuth.credentials(req)` — principal required |
| **Authorization** | `permissions.authorizeConditional` with `templateParameterReadPermission` and `templateStepReadPermission`; DENY filters the corresponding step or parameter from the response rather than returning 403 |
| **Permissions** | `templateParameterReadPermission`, `templateStepReadPermission` |
| **Auditor event** | `eventId: 'template-parameter-schema'`; `meta.templateRef` on start and success |
| **Success status** | 200 — `{ title, description, steps, formDecorators?, presentation?, "ui:options"? }` |
| **Failure statuses** | 404 (catalog entity not found), 400 (unsupported apiVersion), 403 (N/A — authz is conditional, not a hard deny) |
| **SSE / long-poll** | None |
| **Characterization cases** | `returns the parameter schema` · `filters parameters that the user is not authorized to see` · `filters parameters that the user is not authorized to see in case of conditional decision` · `returns 404 when the template entity does not exist in the catalog` |

---

## 2 — GET /v2/actions

| Field | Value |
|---|---|
| **OpenAPI operation** | `ListActions` / tag `Actions` |
| **Request validation** | No body, no required query params |
| **Authentication** | `httpAuth.credentials(req)` |
| **Authorization** | None beyond authentication |
| **Permissions** | None |
| **Auditor event** | `eventId: 'action-fetch'`; success on response |
| **Success status** | 200 — sorted array of `{ id, description?, examples?, schema? }` |
| **Failure statuses** | None expected under normal operation |
| **SSE / long-poll** | None |
| **Characterization cases** | `lists available actions` · `should include actions from the remote actions registry` · `returns 200 with the available actions including built-in actions` |

---

## 3 — POST /v2/tasks

| Field | Value |
|---|---|
| **OpenAPI operation** | `Scaffold` / tag `Tasks` |
| **Request validation** | JSON body `{ templateRef, values, secrets? }`; `validateParameterSteps` checks visible steps; `validateSecrets` checks against `spec.secrets.schema` |
| **Authentication** | `httpAuth.credentials(req)` |
| **Authorization** | `checkPermission` with `taskCreatePermission` (hard DENY → 403); then `permissions.authorizeConditional` for template parameter and step filtering |
| **Permissions** | `taskCreatePermission`, `templateParameterReadPermission`, `templateStepReadPermission` |
| **Auditor event** | `eventId: 'task'`, `meta.actionType: 'create'`, `meta.templateRef`; `meta.taskId` on success |
| **Success status** | 201 — `{ id: taskId }` |
| **Failure statuses** | 400 (parameter validation failure, secrets validation failure, unsupported template apiVersion), 403 (taskCreate denied), 404 (template not found) |
| **SSE / long-poll** | None |
| **Secret handling** | `secrets` field is passed through broker dispatch as `InternalTaskSecrets`; validation errors strip the secret value from `instance` before returning to the client |
| **Characterization cases** | `rejects template values which do not match the template schema definition` · `rejects when required secrets are missing` · `accepts valid secrets matching the schema` · `return the template id` · `filters steps that the user is not authorized to see` · `returns 403 when taskCreate permission is denied and does not dispatch` |

---

## 4 — GET /v2/tasks

| Field | Value |
|---|---|
| **OpenAPI operation** | `ListTasks` / tag `Tasks` |
| **Request validation** | Optional query params `createdBy`, `status`, `order`, `limit`, `offset`; `order` field validated against `taskOrderFields` set |
| **Authentication** | `httpAuth.credentials(req)` |
| **Authorization** | `getAuthorizeConditions` with `taskReadPermission`; DENY → 403 without calling `taskBroker.list`; CONDITIONAL passes `permissionFilters` to the broker |
| **Permissions** | `taskReadPermission` |
| **Auditor event** | `eventId: 'task'`, `meta.actionType: 'list'` |
| **Success status** | 200 — `{ tasks: SerializedTask[], totalTasks: number }` |
| **Failure statuses** | 400 (invalid `order` parameter or field), 403 (taskRead denied) |
| **SSE / long-poll** | None |
| **Secret handling** | Tasks serialized through `serializeTask`; `secrets` and `state` fields excluded |
| **Characterization cases** | `rejects task listing when task read permission is denied` · `lists tasks when task read permission is allowed` · `returns public task details without internal data` · `does not call taskBroker.list when the permission service denies the request` · `returns an empty tasks array when the collection is empty` · `omits secrets and state from GET /v2/tasks list response` · `filters the stored task list using a module rule` |

---

## 5 — GET /v2/tasks/:taskId

| Field | Value |
|---|---|
| **OpenAPI operation** | `GetTask` / tag `Tasks` |
| **Request validation** | Path param `taskId` |
| **Authentication** | `httpAuth.credentials(req)` |
| **Authorization** | `checkTaskPermission` with `taskReadPermission`; DENY → 403; CONDITIONAL evaluated against the retrieved task |
| **Permissions** | `taskReadPermission` |
| **Auditor event** | `eventId: 'task'`, `meta.actionType: 'get'`, `meta.taskId` |
| **Success status** | 200 — `SerializedTask` without `secrets` or `state` |
| **Failure statuses** | 403 (taskRead denied), 404 (task not found) |
| **SSE / long-poll** | None |
| **Secret handling** | `serializeTask` strips `secrets`, `state`, and any additional fields |
| **Characterization cases** | `does not divulge secrets` · `does not divulge internal task state` · `returns public task details without internal data` · `disallows users from seeing tasks they do not own` · `returns 404 when the task does not exist` · `omits secrets and state from GET /v2/tasks/:taskId response` |

---

## 6 — POST /v2/tasks/:taskId/cancel

| Field | Value |
|---|---|
| **OpenAPI operation** | `CancelTask` / tag `Tasks` |
| **Request validation** | Path param `taskId`; no body |
| **Authentication** | `httpAuth.credentials(req)` |
| **Authorization** | `checkTaskPermission` with `[taskCancelPermission, taskReadPermission]`; both must be satisfied |
| **Permissions** | `taskCancelPermission`, `taskReadPermission` |
| **Auditor event** | `eventId: 'task'`, `severityLevel: 'medium'`, `meta.actionType: 'cancel'`, `meta.taskId` |
| **Success status** | 200 — `{ status: "cancelled" }` |
| **Failure statuses** | 403 (cancel or read denied) |
| **SSE / long-poll** | None |
| **Characterization cases** | `returns 200 and { status: "cancelled" } when cancel permission is granted` · `returns 403 and does not call cancel when cancel permission is denied` · `does not grant cancellation when a module rule permits reading` |

---

## 7 — POST /v2/tasks/:taskId/retry

| Field | Value |
|---|---|
| **OpenAPI operation** | `Retry` / tag `Tasks` |
| **Request validation** | Path param `taskId`; optional body `{ secrets? }`; `validateSecrets` applied if the task references a template with a secrets schema |
| **Authentication** | `httpAuth.credentials(req)` |
| **Authorization** | `checkPermission` with `taskCreatePermission` and `checkTaskPermission` with `taskReadPermission` |
| **Permissions** | `taskCreatePermission`, `taskReadPermission` |
| **Auditor event** | `eventId: 'task'`, `severityLevel: 'medium'`, `meta.actionType: 'retry'`, `meta.taskId` |
| **Success status** | 201 — `{ id: taskId }` |
| **Failure statuses** | 400 (secrets validation failure), 403 (taskCreate or taskRead denied), 409 (task cannot be retried) |
| **SSE / long-poll** | None |
| **Secret handling** | Validation errors strip secret values from `instance`; new `InternalTaskSecrets` with fresh token |
| **Characterization cases** | `rejects when required secrets are missing` · `accepts valid secrets on retry` · `returns a conflict when the task cannot be retried` |

---

## 8 — GET /v2/tasks/:taskId/eventstream

| Field | Value |
|---|---|
| **OpenAPI operation** | Not in OpenAPI; registered as plain Express `router.get('/v2/tasks/:taskId/eventstream')` |
| **Request validation** | Path param `taskId`; optional `?after=N` integer |
| **Authentication** | `httpAuth.credentials(req)` |
| **Authorization** | `checkTaskPermission` with `taskReadPermission` |
| **Permissions** | `taskReadPermission` |
| **Auditor event** | `eventId: 'task'`, `meta.actionType: 'stream'`, `meta.taskId`; success on `req.on('close')`; fail on observable error |
| **Success status** | 200 with `Content-Type: text/event-stream`, `Connection: keep-alive`, `Cache-Control: no-cache` |
| **Failure statuses** | 403 (taskRead denied) |
| **SSE behavior** | Emits `event: <type>\ndata: <JSON>\n\n` per event; unsubscribes on non-recoverable completion event; unsubscribes when client disconnects (early-disconnect guard prevents subscription if client closes before authorization completes) |
| **Long-poll** | N/A — this is SSE, not long-poll |
| **Characterization cases** | `should return log messages` · `should return log messages with after query` · `should not subscribe when the client disconnects before the stream is opened` · `returns 403 and does not subscribe when taskRead is denied on the event stream` · `emits log and completion events in text/event-stream format and closes on completion` |

---

## 9 — GET /v2/tasks/:taskId/events

| Field | Value |
|---|---|
| **OpenAPI operation** | `StreamLogsPolling` / tag `Tasks` |
| **Request validation** | Path param `taskId`; optional `?after=N` integer (including 0) |
| **Authentication** | `httpAuth.credentials(req)` |
| **Authorization** | `checkTaskPermission` with `taskReadPermission` |
| **Permissions** | `taskReadPermission` |
| **Auditor event** | `eventId: 'task'`, `meta.actionType: 'events'`, `meta.taskId`; success on first subscriber callback |
| **Success status** | 200 — JSON array of `SerializedTaskEvent`; empty array `[]` after a 30-second timeout if no events arrive |
| **Failure statuses** | 403 (taskRead denied), 404 (task not found) |
| **Long-poll behavior** | Subscription is unsubscribed after the first batch of events is received; a 30-second `setTimeout` returns `[]` if no events arrive before the timeout |
| **SSE** | None — this endpoint returns a plain JSON array |
| **Characterization cases** | `should return log messages` · `should return log messages with after query` · `should handle after=0 query param correctly` · `disallows users from seeing events for tasks they do not own` · `returns 200 with an empty array when no events are available` · `returns 404 when the task does not exist` |

---

## 10 — POST /v2/dry-run

| Field | Value |
|---|---|
| **OpenAPI operation** | `DryRun` / tag `Templates` |
| **Request validation** | JSON body up to 10 MB (`express.json({ limit: '10MB' })`); Zod schema `{ template, values, secrets?, directoryContents }`; `templateEntityV1beta3Validator` checks template shape; `validateParameterSteps` and `validateSecrets` applied |
| **Authentication** | `httpAuth.credentials(req)` |
| **Authorization** | `checkPermission` with `[taskCreatePermission, templateDryRunPermission]` |
| **Permissions** | `taskCreatePermission`, `templateDryRunPermission` |
| **Auditor event** | `eventId: 'task'`, `meta.actionType: 'dry-run'`; on success `meta.templateRef` and `meta.parameters`; on validation failure `meta.templateRef` and `meta.parameters` |
| **Success status** | 200 — `{ output, steps, directoryContents }` where `directoryContents` entries carry `base64Content` |
| **Failure statuses** | 400 (Zod parse failure, invalid template, parameter validation, secrets validation), 403 (taskCreate or templateDryRun denied) |
| **SSE / long-poll** | None |
| **Secret handling** | Validation errors strip secret values from `instance`; `body.secrets` passed into the dryRunner but not returned in the response |
| **Body limit** | 10 MB; payloads exceeding this limit produce a 413 from the Express JSON parser |
| **Characterization cases** | `rejects dry runs without dry-run permission` · `should get user entity` · `rejects when required secrets are missing` · `allows payloads up to 10MB` |

---

## 11 — POST /v2/autocomplete/:provider/:resource

| Field | Value |
|---|---|
| **OpenAPI operation** | `Autocomplete` / tag `Autocomplete providers` |
| **Request validation** | Path params `provider` and `resource`; body `{ token, context? }`; missing `token` → 400 |
| **Authentication** | None beyond the token field (the token is passed to the provider handler, not used for Backstage auth) |
| **Authorization** | None |
| **Permissions** | None |
| **Auditor event** | None |
| **Success status** | 200 — `{ results: AutocompleteResult[] }` |
| **Failure statuses** | 400 (missing token, unsupported provider) |
| **SSE / long-poll** | None |
| **Characterization cases** | `should throw an error when the provider is not registered` · `should call the autocomplete handler` · `returns 400 when the token field is absent` · `returns 200 with an empty results array when the provider returns no matches` |

---

## 12 — GET /v2/templating-extensions

| Field | Value |
|---|---|
| **OpenAPI operation** | `ListTemplatingExtensions` / tag `Templating extensions` |
| **Request validation** | No body, no required query params |
| **Authentication** | None |
| **Authorization** | None |
| **Permissions** | None |
| **Auditor event** | None |
| **Success status** | 200 — `{ filters: Record<string, FilterMetadata>, globals: { functions: Record, values: Record } }` |
| **Failure statuses** | None expected under normal operation |
| **SSE / long-poll** | None |
| **Characterization cases** | `lists template filters and globals` · `should include legacy template filters in templating extensions` · `should include created template filters in templating extensions` · `should include legacy template globals in templating extensions` · `should include created template globals in templating extensions` |

---

## Cross-cutting concerns

### SSE cleanup contract

The event stream (`/v2/tasks/:taskId/eventstream`) guards against subscription
leaks through two mechanisms:

1. **Early disconnect guard:** `clientClosed` is tracked from the first line of
   the handler, before any `await`.  If the client closes before the
   subscription is established, the observable is never subscribed to.
2. **Completion unsubscribe:** When a `completion` event with `isTaskRecoverable
   === false` is received, the subscription is unsubscribed and the response is
   ended.  Recoverable completion events do not close the stream.

Both behaviours are characterised in the existing `should not subscribe when the
client disconnects before the stream is opened` and `should return log messages`
tests.

### Long-poll timeout

`GET /v2/tasks/:taskId/events` registers a 30-second `setTimeout` that emits
`[]` and clears itself when the first event batch arrives.  The timeout fires
when no events are produced within 30 seconds, which is the RFC 6202 guidance
for long-poll endpoints.

### Secret redaction

Secrets are redacted at three levels:

1. **Validation errors:** `formatSecretsValidationErrors` replaces the `instance`
   field with `{}` before the 400 response body is built.
2. **Task serialization:** `serializeTask` returns only the six public fields
   (`id`, `spec`, `status`, `createdAt`, `lastHeartbeatAt`, `createdBy`);
   `secrets` and `state` (which may contain checkpoint values) are excluded.
3. **Audit metadata:** Auditor `meta` fields carry `templateRef`, `taskId`, and
   `actionType`; no secret field is passed to `createEvent` or any `success`/
   `fail` callback.

### 10 MB body limit

`createOpenApiRouter` configures `express.json({ limit: '10MB' })` as a
middleware.  This applies to all routes including `POST /v2/dry-run`.  Payloads
exceeding 10 MB produce a 413 response from the Express body parser before the
route handler is invoked.

---

## Measurement baseline

Complexity measurements for `createRouter` are recorded in
`scripts/baseline-measurements.json` under the `scaffolder-backend` key.  See
[WO-037 complexity doc](wo-037-forgescore-complexity.md) for the measurement
method.
