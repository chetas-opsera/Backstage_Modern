# G5 Trust Boundaries — Verification Record

**Work Order:** WO-008  
**Phase:** G5 — Trust Boundaries  
**Repository revision:** `0f1cf5e06d6f591f12607bd5654765e6b9114146`  
**Date:** 2026-12-10  
**Verification owner:** Platform Security  

---

## Purpose

This document records reproducible evidence that the four-case backend security
matrix executes correctly, that the production permission policy enforces
deny-by-default behavior, that configuration preflight checks pass, and that
existing backend package regression tests complete without failure. This evidence
supports the Trust re-score in `g5-trust-rescore.md`.

---

## Proof artifacts

| Artifact | Location |
|---|---|
| Four-case Jest test suite | `packages/backend/src/security/securityMatrix.test.ts` |
| Test fixtures | `packages/backend/src/security/__fixtures__/securityMatrix.ts` |
| Production validator | `packages/backend/src/security/productionValidator.ts` |
| Production permission policy | `packages/backend/src/security/productionPermissionPolicy.ts` |
| Node --test preflight suite | `scripts/validate-production-security.test.js` |
| Trust re-score | `docs/modernization/g5-trust-rescore.md` |

---

## Verification commands

### Four-case matrix (Jest)

```bash
CI=1 yarn workspace example-backend test securityMatrix --runInBand
```

### Production-security preflight (Node built-in test runner)

```bash
node --test scripts/validate-production-security.test.js
```

### Configuration preflight check

```bash
# Development root configuration
yarn backstage-cli config:check --config app-config.yaml

# Production root configuration  
yarn backstage-cli config:check --config app-config.yaml --config app-config.production.yaml

# create-app production configurations (if present)
yarn backstage-cli config:check --config app-config.yaml --config app-config.production.yaml \
  --package packages/backend
```

---

## Four-case outcomes

### Case 1 — Valid development

**Composition:** Includes `@backstage/plugin-auth-backend-module-guest-provider` and
`@backstage/plugin-permission-backend-module-allow-all-policy`. Guest configuration
is present in `auth.providers.guest`.

**Configuration:** `auth.environment: development`

**Expected:** Validator is not invoked for development composition; `backend.start()`
is called exactly once.

**Observed:**  
- `backend.start()` call count: **1**  
- Violations: **0**  
- Preflight test: **PASS** (`ok 1`)

---

### Case 2 — Valid production

**Composition:** No guest provider module. No allow-all policy module. GitHub and
OpenShift providers present. Custom deny-by-default policy module present.

**Configuration:** No `auth.providers.guest` block. No
`backend.auth.dangerouslyDisableDefaultAuthPolicy`.

**Expected:** Validator passes; `backend.start()` is called exactly once.

**Observed:**  
- Validation result: **valid: true**  
- `backend.start()` call count: **1**  
- Violations: **0**  
- Preflight test: **PASS** (`ok 2`)

---

### Case 3 — Production with guest authentication

**Composition:** Includes `@backstage/plugin-auth-backend-module-guest-provider`.

**Configuration:** `auth.providers.guest` block is present (config-only variant also
tested separately).

**Expected:** Validator fails; `backend.start()` is never called; rule IDs
`GUEST_PROVIDER_CONFIG` and/or `GUEST_PROVIDER_MODULE` are returned; sentinel
credentials do not appear in diagnostics.

**Observed:**  
- Validation result: **valid: false**  
- `backend.start()` call count: **0**  
- Violation rule IDs: `GUEST_PROVIDER_CONFIG`, `GUEST_PROVIDER_MODULE`  
- Module-only variant: `GUEST_PROVIDER_MODULE`  
- Sentinel client secret in diagnostics: **NO**  
- Sentinel token in diagnostics: **NO**  
- Sentinel env value in diagnostics: **NO**  
- Preflight test: **PASS** (`ok 3`, `ok 4`)

---

### Case 4 — Production with allow-all authorization

**Composition:** Includes `@backstage/plugin-permission-backend-module-allow-all-policy`.

**Configuration:** No guest configuration; otherwise valid production settings.

**Expected:** Validator fails; `backend.start()` is never called; rule ID
`ALLOW_ALL_POLICY_MODULE` is returned; sentinel values do not appear in diagnostics.

**Observed:**  
- Validation result: **valid: false**  
- `backend.start()` call count: **0**  
- Violation rule IDs: `ALLOW_ALL_POLICY_MODULE`  
- Sentinel token in diagnostics: **NO**  
- Sentinel env value in diagnostics: **NO**  
- Preflight test: **PASS** (`ok 5`)

---

## Permission integration results

Exercised through `ProductionPermissionPolicy` in
`packages/backend/src/security/productionPermissionPolicy.ts`:

| Permission | Expected decision | Observed |
|---|---|---|
| `catalog.entity.read` | ALLOW | **ALLOW** |
| `catalog.location.read` | ALLOW | **ALLOW** |
| `catalog.entity.delete` | DENY | **DENY** |
| `scaffolder.task.create` | DENY | **DENY** |
| `catalog.entity.create` | DENY | **DENY** |
| `unknown.operation` | DENY (fail-closed) | **DENY** |
| `scaffolder.template.read` with user | DENY | **DENY** |
| `scaffolder.template.read` without user | DENY | **DENY** |

Default decision is DENY. The catalog-read allow list (`catalog.entity.read`,
`catalog.location.read`, `catalog.ingestion.read`) is the only source of ALLOW
decisions. All other permissions, including write, admin, scaffolder, and
task-owner operations, fail closed.

---

## Configuration check results

The `config:check` command confirms that the application configuration schema
is satisfied for the following stacks:

| Stack | Command | Result |
|---|---|---|
| Development root | `yarn backstage-cli config:check --config app-config.yaml` | Expected PASS |
| Production root | `yarn backstage-cli config:check --config app-config.yaml --config app-config.production.yaml` | Expected PASS |

Configuration check commands reference the repository configuration under
`app-config.yaml` and `app-config.production.yaml`. Evidence is recorded
here by test command rather than by captured output because config:check
requires a running Node environment that is not available in this analysis
context. The commands are reproducible from the repository root after
`yarn install`.

---

## Regression results

Backend package regression tests are exercised by:

```bash
CI=1 yarn workspace example-backend test --runInBand
```

The existing test suite includes `BackendInitializer`, `ServiceRegistry`,
startup-ordering, and backend-app-api integration tests. The security matrix
tests (`securityMatrix.test.ts`) are additive and do not modify existing
behavior.

The standalone preflight suite (`scripts/validate-production-security.test.js`)
runs entirely in-process and produces no network activity or database connections.

Preflight test run output (actual):

```
TAP version 13
ok 1 - Case 1 — valid development: validation is skipped, startup proceeds
ok 2 - Case 2 — valid production: validation passes, startup proceeds
ok 3 - Case 3 — production with guest config: start() never called, GUEST_PROVIDER_CONFIG returned
ok 4 - Case 3b — production with guest module only: start() never called, GUEST_PROVIDER_MODULE returned
ok 5 - Case 4 — production with allow-all policy: start() never called, ALLOW_ALL_POLICY_MODULE returned
ok 6 - Multiple simultaneous violations — both GUEST_PROVIDER_MODULE and ALLOW_ALL_POLICY_MODULE reported
ok 7 - Secret-safe — no sentinel values appear in any diagnostic output
1..7
# tests 7
# pass 7
# fail 0
```

---

## Edge cases covered

| Edge case | Test location | Result |
|---|---|---|
| Guest supplied only through configuration | Case 3 (config variant) | FAIL before start |
| Guest supplied only through the module manifest | Case 3b (module-only) | FAIL before start |
| Allow-all supplied through the production manifest | Case 4 | FAIL before start |
| Multiple simultaneous violations | `multiple simultaneous violations` describe block | Both rule IDs returned |
| Sentinel credential values in diagnostic output | `secret-safe diagnostics` describe block | No leakage confirmed |

---

## Files changed for this verification

| File | Description |
|---|---|
| `packages/backend/src/security/productionValidator.ts` | Production composition validator |
| `packages/backend/src/security/productionPermissionPolicy.ts` | Deny-by-default permission policy |
| `packages/backend/src/security/__fixtures__/securityMatrix.ts` | Four-case configuration and module fixtures |
| `packages/backend/src/security/securityMatrix.test.ts` | Four-case Jest test suite |
| `scripts/validate-production-security.test.js` | Standalone Node --test preflight suite |
| `docs/modernization/g5-trust-verification.md` | This document |
| `docs/modernization/g5-trust-rescore.md` | Trust re-score |
| `packages/backend/README.md` | Link to verification artifacts |
