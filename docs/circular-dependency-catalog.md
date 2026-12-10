# Circular Dependency Catalog

> **Generated file** — do not edit manually. Run `yarn generate:circular-catalog` to regenerate.

## Scan metadata

| Field | Value |
| ----- | ----- |
| Generated at | 2026-12-10T00:00:00.000Z |
| Tool | `madge` ^8.0.0 |
| Config | fileExtensions: ts, tsx, js, jsx; skipTypeImports: true |
| Total cycles | **125** |
| Source cycles | **99** |
| dist-types echoes | **26** |

## Layer violations

The following cross-layer dependency violations were identified by architectural analysis.

| ID | Source module | Target module | Source layer | Target layer | Owner | Status |
| -- | ------------- | ------------- | ------------ | ------------ | ----- | ------ |
| LV1 | `packages/core-plugin-api` | `packages/frontend-plugin-api` | old-frontend | new-frontend | @backstage/framework-maintainers | pending |
| LV2 | `packages/frontend-plugin-api` | `packages/frontend-internal` | plugin-api | app-internal | @backstage/framework-maintainers | pending |
| LV3 | `packages/frontend-plugin-api` | `packages/frontend-internal` | app-internal | plugin-api | @backstage/framework-maintainers | pending |
| LV4 | `plugins/catalog-react` | `packages/core-compat-api` | frontend-plugin | compat-layer | @backstage/catalog-maintainers | pending |
| LV5 | `packages/cli-node` | `packages/cli-internal` | tooling-node | tooling-internal | @backstage/tooling-maintainers | pending |

## High-fan-in helper baseline

Baseline import-fan-in counts recorded before remediation.

| Symbol | Fan-in | Notes |
| ------ | ------ | ----- |
| `filter` | 35 | Generic filter utility used by catalog model and frontend packages; high fan-in increases change amplification. |
| `resolve` | 23 | Path/reference resolution helper imported across backend and frontend packages. |
| `error` | 13 | Generic error helper imported by multiple plugin packages; coupling should be reduced via domain-specific error types. |
| `warn` | 13 | Generic warning helper with the same coupling pattern as the error helper. |
| `createRouter` | 9 | High-complexity router factory (Scaffolder 1,306 lines, Catalog ~1,000 lines) used as an integration point; fan-in baseline recorded before route-group extraction. |

## Cycles

125 unique cycles (after canonicalisation and deduplication).

### C001

- **Signature:** `packages/frontend-plugin-api/src/analytics/Tracker.ts > packages/frontend-plugin-api/src/analytics/index.ts > packages/frontend-plugin-api/src/analytics/useAnalytics.tsx`
- **Finding:** G1
- **Owner:** @backstage/framework-maintainers
- **Owner source:** CODEOWNERS:/packages
- **Modules:** `packages/frontend-plugin-api`
- **Proposed contract boundary:** import restructuring
- **Remediation status:** pending
- **Cycle path:**
  - `packages/frontend-plugin-api/src/analytics/Tracker.ts`
  - `packages/frontend-plugin-api/src/analytics/index.ts`
  - `packages/frontend-plugin-api/src/analytics/useAnalytics.tsx`

### C002

- **Signature:** `packages/frontend-internal/src/index.ts > packages/frontend-internal/src/routing/index.ts > packages/frontend-internal/src/routing/OpaqueExternalRouteRef.ts > packages/frontend-plugin-api/src/index.ts > packages/frontend-plugin-api/src/analytics/index.ts > packages/frontend-plugin-api/src/analytics/useAnalytics.tsx > packages/frontend-plugin-api/src/analytics/Tracker.ts > packages/frontend-plugin-api/src/apis/index.ts > packages/frontend-plugin-api/src/apis/definitions/index.ts > packages/frontend-plugin-api/src/apis/definitions/AlertApi.ts > packages/frontend-plugin-api/src/apis/system/index.ts > packages/frontend-plugin-api/src/apis/system/ApiRef.ts`
- **Finding:** G1
- **Owner:** @backstage/framework-maintainers
- **Owner source:** CODEOWNERS:/packages
- **Modules:** `packages/frontend-internal`, `packages/frontend-plugin-api`
- **Proposed contract boundary:** dependency inversion
- **Remediation status:** pending
- **Cycle path:**
  - `packages/frontend-internal/src/index.ts`
  - `packages/frontend-internal/src/routing/index.ts`
  - `packages/frontend-internal/src/routing/OpaqueExternalRouteRef.ts`
  - `packages/frontend-plugin-api/src/index.ts`
  - `packages/frontend-plugin-api/src/analytics/index.ts`
  - `packages/frontend-plugin-api/src/analytics/useAnalytics.tsx`
  - `packages/frontend-plugin-api/src/analytics/Tracker.ts`
  - `packages/frontend-plugin-api/src/apis/index.ts`
  - `packages/frontend-plugin-api/src/apis/definitions/index.ts`
  - `packages/frontend-plugin-api/src/apis/definitions/AlertApi.ts`
  - `packages/frontend-plugin-api/src/apis/system/index.ts`
  - `packages/frontend-plugin-api/src/apis/system/ApiRef.ts`

### C003

- **Signature:** `packages/frontend-internal/src/index.ts > packages/frontend-internal/src/routing/index.ts > packages/frontend-internal/src/routing/OpaqueRouteRef.ts > packages/frontend-plugin-api/src/index.ts > packages/frontend-plugin-api/src/analytics/index.ts > packages/frontend-plugin-api/src/analytics/useAnalytics.tsx > packages/frontend-plugin-api/src/analytics/Tracker.ts > packages/frontend-plugin-api/src/apis/index.ts > packages/frontend-plugin-api/src/apis/definitions/index.ts > packages/frontend-plugin-api/src/apis/definitions/AlertApi.ts > packages/frontend-plugin-api/src/apis/system/index.ts > packages/frontend-plugin-api/src/apis/system/ApiRef.ts`
- **Finding:** G1
- **Owner:** @backstage/framework-maintainers
- **Owner source:** CODEOWNERS:/packages
- **Modules:** `packages/frontend-internal`, `packages/frontend-plugin-api`
- **Proposed contract boundary:** dependency inversion
- **Remediation status:** pending
- **Cycle path:**
  - `packages/frontend-internal/src/index.ts`
  - `packages/frontend-internal/src/routing/index.ts`
  - `packages/frontend-internal/src/routing/OpaqueRouteRef.ts`
  - `packages/frontend-plugin-api/src/index.ts`
  - `packages/frontend-plugin-api/src/analytics/index.ts`
  - `packages/frontend-plugin-api/src/analytics/useAnalytics.tsx`
  - `packages/frontend-plugin-api/src/analytics/Tracker.ts`
  - `packages/frontend-plugin-api/src/apis/index.ts`
  - `packages/frontend-plugin-api/src/apis/definitions/index.ts`
  - `packages/frontend-plugin-api/src/apis/definitions/AlertApi.ts`
  - `packages/frontend-plugin-api/src/apis/system/index.ts`
  - `packages/frontend-plugin-api/src/apis/system/ApiRef.ts`

### C004

- **Signature:** `packages/frontend-internal/src/index.ts > packages/frontend-internal/src/routing/index.ts > packages/frontend-internal/src/routing/OpaqueSubRouteRef.ts > packages/frontend-plugin-api/src/index.ts > packages/frontend-plugin-api/src/analytics/index.ts > packages/frontend-plugin-api/src/analytics/useAnalytics.tsx > packages/frontend-plugin-api/src/analytics/Tracker.ts > packages/frontend-plugin-api/src/apis/index.ts > packages/frontend-plugin-api/src/apis/definitions/index.ts > packages/frontend-plugin-api/src/apis/definitions/AlertApi.ts > packages/frontend-plugin-api/src/apis/system/index.ts > packages/frontend-plugin-api/src/apis/system/ApiRef.ts`
- **Finding:** G1
- **Owner:** @backstage/framework-maintainers
- **Owner source:** CODEOWNERS:/packages
- **Modules:** `packages/frontend-internal`, `packages/frontend-plugin-api`
- **Proposed contract boundary:** dependency inversion
- **Remediation status:** pending
- **Cycle path:**
  - `packages/frontend-internal/src/index.ts`
  - `packages/frontend-internal/src/routing/index.ts`
  - `packages/frontend-internal/src/routing/OpaqueSubRouteRef.ts`
  - `packages/frontend-plugin-api/src/index.ts`
  - `packages/frontend-plugin-api/src/analytics/index.ts`
  - `packages/frontend-plugin-api/src/analytics/useAnalytics.tsx`
  - `packages/frontend-plugin-api/src/analytics/Tracker.ts`
  - `packages/frontend-plugin-api/src/apis/index.ts`
  - `packages/frontend-plugin-api/src/apis/definitions/index.ts`
  - `packages/frontend-plugin-api/src/apis/definitions/AlertApi.ts`
  - `packages/frontend-plugin-api/src/apis/system/index.ts`
  - `packages/frontend-plugin-api/src/apis/system/ApiRef.ts`

### C005

- **Signature:** `packages/frontend-internal/src/index.ts > packages/frontend-internal/src/wiring/index.ts > packages/frontend-internal/src/wiring/InternalExtensionDefinition.ts > packages/frontend-plugin-api/src/index.ts > packages/frontend-plugin-api/src/analytics/index.ts > packages/frontend-plugin-api/src/analytics/useAnalytics.tsx > packages/frontend-plugin-api/src/analytics/Tracker.ts > packages/frontend-plugin-api/src/apis/index.ts > packages/frontend-plugin-api/src/apis/definitions/index.ts > packages/frontend-plugin-api/src/apis/definitions/AlertApi.ts > packages/frontend-plugin-api/src/apis/system/index.ts > packages/frontend-plugin-api/src/apis/system/ApiRef.ts`
- **Finding:** G1
- **Owner:** @backstage/framework-maintainers
- **Owner source:** CODEOWNERS:/packages
- **Modules:** `packages/frontend-internal`, `packages/frontend-plugin-api`
- **Proposed contract boundary:** dependency inversion
- **Remediation status:** pending
- **Cycle path:**
  - `packages/frontend-internal/src/index.ts`
  - `packages/frontend-internal/src/wiring/index.ts`
  - `packages/frontend-internal/src/wiring/InternalExtensionDefinition.ts`
  - `packages/frontend-plugin-api/src/index.ts`
  - `packages/frontend-plugin-api/src/analytics/index.ts`
  - `packages/frontend-plugin-api/src/analytics/useAnalytics.tsx`
  - `packages/frontend-plugin-api/src/analytics/Tracker.ts`
  - `packages/frontend-plugin-api/src/apis/index.ts`
  - `packages/frontend-plugin-api/src/apis/definitions/index.ts`
  - `packages/frontend-plugin-api/src/apis/definitions/AlertApi.ts`
  - `packages/frontend-plugin-api/src/apis/system/index.ts`
  - `packages/frontend-plugin-api/src/apis/system/ApiRef.ts`

### C006

- **Signature:** `packages/frontend-internal/src/index.ts > packages/frontend-internal/src/wiring/index.ts > packages/frontend-internal/src/wiring/InternalExtensionDefinition.ts > packages/frontend-plugin-api/src/wiring/createExtension.ts`
- **Finding:** G1
- **Owner:** @backstage/framework-maintainers
- **Owner source:** CODEOWNERS:/packages
- **Modules:** `packages/frontend-internal`, `packages/frontend-plugin-api`
- **Proposed contract boundary:** dependency inversion
- **Remediation status:** pending
- **Cycle path:**
  - `packages/frontend-internal/src/index.ts`
  - `packages/frontend-internal/src/wiring/index.ts`
  - `packages/frontend-internal/src/wiring/InternalExtensionDefinition.ts`
  - `packages/frontend-plugin-api/src/wiring/createExtension.ts`

### C007

- **Signature:** `packages/frontend-internal/src/index.ts > packages/frontend-internal/src/wiring/index.ts > packages/frontend-internal/src/wiring/InternalExtensionDefinition.ts > packages/frontend-plugin-api/src/wiring/createExtension.ts > packages/frontend-plugin-api/src/apis/index.ts > packages/frontend-plugin-api/src/apis/definitions/index.ts > packages/frontend-plugin-api/src/apis/definitions/AlertApi.ts > packages/frontend-plugin-api/src/apis/system/index.ts > packages/frontend-plugin-api/src/apis/system/ApiRef.ts`
- **Finding:** G1
- **Owner:** @backstage/framework-maintainers
- **Owner source:** CODEOWNERS:/packages
- **Modules:** `packages/frontend-internal`, `packages/frontend-plugin-api`
- **Proposed contract boundary:** dependency inversion
- **Remediation status:** pending
- **Cycle path:**
  - `packages/frontend-internal/src/index.ts`
  - `packages/frontend-internal/src/wiring/index.ts`
  - `packages/frontend-internal/src/wiring/InternalExtensionDefinition.ts`
  - `packages/frontend-plugin-api/src/wiring/createExtension.ts`
  - `packages/frontend-plugin-api/src/apis/index.ts`
  - `packages/frontend-plugin-api/src/apis/definitions/index.ts`
  - `packages/frontend-plugin-api/src/apis/definitions/AlertApi.ts`
  - `packages/frontend-plugin-api/src/apis/system/index.ts`
  - `packages/frontend-plugin-api/src/apis/system/ApiRef.ts`

### C008

- **Signature:** `packages/frontend-internal/src/index.ts > packages/frontend-internal/src/wiring/index.ts > packages/frontend-internal/src/wiring/InternalExtensionDefinition.ts > packages/frontend-plugin-api/src/wiring/createExtension.ts > packages/frontend-plugin-api/src/wiring/createExtensionBlueprint.ts`
- **Finding:** G1
- **Owner:** @backstage/framework-maintainers
- **Owner source:** CODEOWNERS:/packages
- **Modules:** `packages/frontend-internal`, `packages/frontend-plugin-api`
- **Proposed contract boundary:** dependency inversion
- **Remediation status:** pending
- **Cycle path:**
  - `packages/frontend-internal/src/index.ts`
  - `packages/frontend-internal/src/wiring/index.ts`
  - `packages/frontend-internal/src/wiring/InternalExtensionDefinition.ts`
  - `packages/frontend-plugin-api/src/wiring/createExtension.ts`
  - `packages/frontend-plugin-api/src/wiring/createExtensionBlueprint.ts`

### C009

- **Signature:** `packages/frontend-internal/src/index.ts > packages/frontend-internal/src/wiring/index.ts > packages/frontend-internal/src/wiring/InternalExtensionDefinition.ts > packages/frontend-plugin-api/src/wiring/createExtension.ts > packages/frontend-plugin-api/src/wiring/createExtensionBlueprint.ts > packages/frontend-plugin-api/src/apis/index.ts > packages/frontend-plugin-api/src/apis/definitions/index.ts > packages/frontend-plugin-api/src/apis/definitions/AlertApi.ts > packages/frontend-plugin-api/src/apis/system/index.ts > packages/frontend-plugin-api/src/apis/system/ApiRef.ts`
- **Finding:** G1
- **Owner:** @backstage/framework-maintainers
- **Owner source:** CODEOWNERS:/packages
- **Modules:** `packages/frontend-internal`, `packages/frontend-plugin-api`
- **Proposed contract boundary:** dependency inversion
- **Remediation status:** pending
- **Cycle path:**
  - `packages/frontend-internal/src/index.ts`
  - `packages/frontend-internal/src/wiring/index.ts`
  - `packages/frontend-internal/src/wiring/InternalExtensionDefinition.ts`
  - `packages/frontend-plugin-api/src/wiring/createExtension.ts`
  - `packages/frontend-plugin-api/src/wiring/createExtensionBlueprint.ts`
  - `packages/frontend-plugin-api/src/apis/index.ts`
  - `packages/frontend-plugin-api/src/apis/definitions/index.ts`
  - `packages/frontend-plugin-api/src/apis/definitions/AlertApi.ts`
  - `packages/frontend-plugin-api/src/apis/system/index.ts`
  - `packages/frontend-plugin-api/src/apis/system/ApiRef.ts`

### C010

- **Signature:** `packages/frontend-internal/src/index.ts > packages/frontend-internal/src/wiring/index.ts > packages/frontend-internal/src/wiring/InternalExtensionDefinition.ts > packages/frontend-plugin-api/src/wiring/createExtension.ts > packages/frontend-plugin-api/src/wiring/createExtensionBlueprint.ts > packages/frontend-plugin-api/src/blueprints/PageBlueprint.tsx`
- **Finding:** G1
- **Owner:** @backstage/framework-maintainers
- **Owner source:** CODEOWNERS:/packages
- **Modules:** `packages/frontend-internal`, `packages/frontend-plugin-api`
- **Proposed contract boundary:** dependency inversion
- **Remediation status:** pending
- **Cycle path:**
  - `packages/frontend-internal/src/index.ts`
  - `packages/frontend-internal/src/wiring/index.ts`
  - `packages/frontend-internal/src/wiring/InternalExtensionDefinition.ts`
  - `packages/frontend-plugin-api/src/wiring/createExtension.ts`
  - `packages/frontend-plugin-api/src/wiring/createExtensionBlueprint.ts`
  - `packages/frontend-plugin-api/src/blueprints/PageBlueprint.tsx`

### C011

- **Signature:** `packages/frontend-internal/src/index.ts > packages/frontend-internal/src/wiring/index.ts > packages/frontend-internal/src/wiring/InternalExtensionDefinition.ts > packages/frontend-plugin-api/src/wiring/createExtension.ts > packages/frontend-plugin-api/src/wiring/createExtensionBlueprint.ts > packages/frontend-plugin-api/src/blueprints/PageBlueprint.tsx > packages/frontend-plugin-api/src/apis/definitions/PluginHeaderActionsApi.ts > packages/frontend-plugin-api/src/apis/system/index.ts > packages/frontend-plugin-api/src/apis/system/ApiRef.ts`
- **Finding:** G1
- **Owner:** @backstage/framework-maintainers
- **Owner source:** CODEOWNERS:/packages
- **Modules:** `packages/frontend-internal`, `packages/frontend-plugin-api`
- **Proposed contract boundary:** dependency inversion
- **Remediation status:** pending
- **Cycle path:**
  - `packages/frontend-internal/src/index.ts`
  - `packages/frontend-internal/src/wiring/index.ts`
  - `packages/frontend-internal/src/wiring/InternalExtensionDefinition.ts`
  - `packages/frontend-plugin-api/src/wiring/createExtension.ts`
  - `packages/frontend-plugin-api/src/wiring/createExtensionBlueprint.ts`
  - `packages/frontend-plugin-api/src/blueprints/PageBlueprint.tsx`
  - `packages/frontend-plugin-api/src/apis/definitions/PluginHeaderActionsApi.ts`
  - `packages/frontend-plugin-api/src/apis/system/index.ts`
  - `packages/frontend-plugin-api/src/apis/system/ApiRef.ts`

### C012

- **Signature:** `packages/frontend-internal/src/index.ts > packages/frontend-internal/src/wiring/index.ts > packages/frontend-internal/src/wiring/InternalExtensionDefinition.ts > packages/frontend-plugin-api/src/wiring/createExtension.ts > packages/frontend-plugin-api/src/wiring/createExtensionBlueprint.ts > packages/frontend-plugin-api/src/blueprints/PageBlueprint.tsx > packages/frontend-plugin-api/src/apis/definitions/RouteResolutionApi.ts > packages/frontend-plugin-api/src/apis/system/index.ts > packages/frontend-plugin-api/src/apis/system/ApiRef.ts`
- **Finding:** G1
- **Owner:** @backstage/framework-maintainers
- **Owner source:** CODEOWNERS:/packages
- **Modules:** `packages/frontend-internal`, `packages/frontend-plugin-api`
- **Proposed contract boundary:** dependency inversion
- **Remediation status:** pending
- **Cycle path:**
  - `packages/frontend-internal/src/index.ts`
  - `packages/frontend-internal/src/wiring/index.ts`
  - `packages/frontend-internal/src/wiring/InternalExtensionDefinition.ts`
  - `packages/frontend-plugin-api/src/wiring/createExtension.ts`
  - `packages/frontend-plugin-api/src/wiring/createExtensionBlueprint.ts`
  - `packages/frontend-plugin-api/src/blueprints/PageBlueprint.tsx`
  - `packages/frontend-plugin-api/src/apis/definitions/RouteResolutionApi.ts`
  - `packages/frontend-plugin-api/src/apis/system/index.ts`
  - `packages/frontend-plugin-api/src/apis/system/ApiRef.ts`

### C013

- **Signature:** `packages/frontend-internal/src/index.ts > packages/frontend-internal/src/wiring/index.ts > packages/frontend-internal/src/wiring/InternalExtensionDefinition.ts > packages/frontend-plugin-api/src/wiring/createExtension.ts > packages/frontend-plugin-api/src/wiring/createExtensionBlueprint.ts > packages/frontend-plugin-api/src/blueprints/PageBlueprint.tsx > packages/frontend-plugin-api/src/apis/definitions/RouteResolutionApi.ts > packages/frontend-plugin-api/src/routing/index.ts > packages/frontend-plugin-api/src/routing/ExternalRouteRef.ts`
- **Finding:** G1
- **Owner:** @backstage/framework-maintainers
- **Owner source:** CODEOWNERS:/packages
- **Modules:** `packages/frontend-internal`, `packages/frontend-plugin-api`
- **Proposed contract boundary:** dependency inversion
- **Remediation status:** pending
- **Cycle path:**
  - `packages/frontend-internal/src/index.ts`
  - `packages/frontend-internal/src/wiring/index.ts`
  - `packages/frontend-internal/src/wiring/InternalExtensionDefinition.ts`
  - `packages/frontend-plugin-api/src/wiring/createExtension.ts`
  - `packages/frontend-plugin-api/src/wiring/createExtensionBlueprint.ts`
  - `packages/frontend-plugin-api/src/blueprints/PageBlueprint.tsx`
  - `packages/frontend-plugin-api/src/apis/definitions/RouteResolutionApi.ts`
  - `packages/frontend-plugin-api/src/routing/index.ts`
  - `packages/frontend-plugin-api/src/routing/ExternalRouteRef.ts`

### C014

- **Signature:** `packages/frontend-internal/src/index.ts > packages/frontend-internal/src/wiring/index.ts > packages/frontend-internal/src/wiring/InternalExtensionDefinition.ts > packages/frontend-plugin-api/src/wiring/createExtension.ts > packages/frontend-plugin-api/src/wiring/createExtensionBlueprint.ts > packages/frontend-plugin-api/src/blueprints/PageBlueprint.tsx > packages/frontend-plugin-api/src/apis/definitions/RouteResolutionApi.ts > packages/frontend-plugin-api/src/routing/index.ts > packages/frontend-plugin-api/src/routing/RouteRef.ts`
- **Finding:** G1
- **Owner:** @backstage/framework-maintainers
- **Owner source:** CODEOWNERS:/packages
- **Modules:** `packages/frontend-internal`, `packages/frontend-plugin-api`
- **Proposed contract boundary:** dependency inversion
- **Remediation status:** pending
- **Cycle path:**
  - `packages/frontend-internal/src/index.ts`
  - `packages/frontend-internal/src/wiring/index.ts`
  - `packages/frontend-internal/src/wiring/InternalExtensionDefinition.ts`
  - `packages/frontend-plugin-api/src/wiring/createExtension.ts`
  - `packages/frontend-plugin-api/src/wiring/createExtensionBlueprint.ts`
  - `packages/frontend-plugin-api/src/blueprints/PageBlueprint.tsx`
  - `packages/frontend-plugin-api/src/apis/definitions/RouteResolutionApi.ts`
  - `packages/frontend-plugin-api/src/routing/index.ts`
  - `packages/frontend-plugin-api/src/routing/RouteRef.ts`

### C015

- **Signature:** `packages/frontend-internal/src/index.ts > packages/frontend-internal/src/wiring/index.ts > packages/frontend-internal/src/wiring/InternalExtensionDefinition.ts > packages/frontend-plugin-api/src/wiring/createExtension.ts > packages/frontend-plugin-api/src/wiring/createExtensionBlueprint.ts > packages/frontend-plugin-api/src/blueprints/PageBlueprint.tsx > packages/frontend-plugin-api/src/apis/definitions/RouteResolutionApi.ts > packages/frontend-plugin-api/src/routing/index.ts > packages/frontend-plugin-api/src/routing/RouterLink.tsx`
- **Finding:** G1
- **Owner:** @backstage/framework-maintainers
- **Owner source:** CODEOWNERS:/packages
- **Modules:** `packages/frontend-internal`, `packages/frontend-plugin-api`
- **Proposed contract boundary:** dependency inversion
- **Remediation status:** pending
- **Cycle path:**
  - `packages/frontend-internal/src/index.ts`
  - `packages/frontend-internal/src/wiring/index.ts`
  - `packages/frontend-internal/src/wiring/InternalExtensionDefinition.ts`
  - `packages/frontend-plugin-api/src/wiring/createExtension.ts`
  - `packages/frontend-plugin-api/src/wiring/createExtensionBlueprint.ts`
  - `packages/frontend-plugin-api/src/blueprints/PageBlueprint.tsx`
  - `packages/frontend-plugin-api/src/apis/definitions/RouteResolutionApi.ts`
  - `packages/frontend-plugin-api/src/routing/index.ts`
  - `packages/frontend-plugin-api/src/routing/RouterLink.tsx`

### C016

- **Signature:** `packages/frontend-internal/src/index.ts > packages/frontend-internal/src/wiring/index.ts > packages/frontend-internal/src/wiring/InternalExtensionDefinition.ts > packages/frontend-plugin-api/src/wiring/createExtension.ts > packages/frontend-plugin-api/src/wiring/createExtensionBlueprint.ts > packages/frontend-plugin-api/src/blueprints/PageBlueprint.tsx > packages/frontend-plugin-api/src/apis/definitions/RouteResolutionApi.ts > packages/frontend-plugin-api/src/routing/index.ts > packages/frontend-plugin-api/src/routing/RouterLink.tsx > packages/frontend-plugin-api/src/apis/system/index.ts > packages/frontend-plugin-api/src/apis/system/ApiRef.ts`
- **Finding:** G1
- **Owner:** @backstage/framework-maintainers
- **Owner source:** CODEOWNERS:/packages
- **Modules:** `packages/frontend-internal`, `packages/frontend-plugin-api`
- **Proposed contract boundary:** dependency inversion
- **Remediation status:** pending
- **Cycle path:**
  - `packages/frontend-internal/src/index.ts`
  - `packages/frontend-internal/src/wiring/index.ts`
  - `packages/frontend-internal/src/wiring/InternalExtensionDefinition.ts`
  - `packages/frontend-plugin-api/src/wiring/createExtension.ts`
  - `packages/frontend-plugin-api/src/wiring/createExtensionBlueprint.ts`
  - `packages/frontend-plugin-api/src/blueprints/PageBlueprint.tsx`
  - `packages/frontend-plugin-api/src/apis/definitions/RouteResolutionApi.ts`
  - `packages/frontend-plugin-api/src/routing/index.ts`
  - `packages/frontend-plugin-api/src/routing/RouterLink.tsx`
  - `packages/frontend-plugin-api/src/apis/system/index.ts`
  - `packages/frontend-plugin-api/src/apis/system/ApiRef.ts`

### C017

- **Signature:** `packages/frontend-internal/src/index.ts > packages/frontend-internal/src/wiring/index.ts > packages/frontend-internal/src/wiring/InternalExtensionDefinition.ts > packages/frontend-plugin-api/src/wiring/createExtension.ts > packages/frontend-plugin-api/src/wiring/createExtensionBlueprint.ts > packages/frontend-plugin-api/src/blueprints/PageBlueprint.tsx > packages/frontend-plugin-api/src/apis/definitions/RouteResolutionApi.ts > packages/frontend-plugin-api/src/routing/index.ts > packages/frontend-plugin-api/src/routing/RouterLink.tsx > packages/frontend-plugin-api/src/routing/AppHistoryApi.ts > packages/frontend-plugin-api/src/apis/system/index.ts > packages/frontend-plugin-api/src/apis/system/ApiRef.ts`
- **Finding:** G1
- **Owner:** @backstage/framework-maintainers
- **Owner source:** CODEOWNERS:/packages
- **Modules:** `packages/frontend-internal`, `packages/frontend-plugin-api`
- **Proposed contract boundary:** dependency inversion
- **Remediation status:** pending
- **Cycle path:**
  - `packages/frontend-internal/src/index.ts`
  - `packages/frontend-internal/src/wiring/index.ts`
  - `packages/frontend-internal/src/wiring/InternalExtensionDefinition.ts`
  - `packages/frontend-plugin-api/src/wiring/createExtension.ts`
  - `packages/frontend-plugin-api/src/wiring/createExtensionBlueprint.ts`
  - `packages/frontend-plugin-api/src/blueprints/PageBlueprint.tsx`
  - `packages/frontend-plugin-api/src/apis/definitions/RouteResolutionApi.ts`
  - `packages/frontend-plugin-api/src/routing/index.ts`
  - `packages/frontend-plugin-api/src/routing/RouterLink.tsx`
  - `packages/frontend-plugin-api/src/routing/AppHistoryApi.ts`
  - `packages/frontend-plugin-api/src/apis/system/index.ts`
  - `packages/frontend-plugin-api/src/apis/system/ApiRef.ts`

### C018

- **Signature:** `packages/frontend-internal/src/index.ts > packages/frontend-internal/src/wiring/index.ts > packages/frontend-internal/src/wiring/InternalExtensionDefinition.ts > packages/frontend-plugin-api/src/wiring/createExtension.ts > packages/frontend-plugin-api/src/wiring/createExtensionBlueprint.ts > packages/frontend-plugin-api/src/blueprints/PageBlueprint.tsx > packages/frontend-plugin-api/src/apis/definitions/RouteResolutionApi.ts > packages/frontend-plugin-api/src/routing/index.ts > packages/frontend-plugin-api/src/routing/RouterLink.tsx > packages/frontend-plugin-api/src/routing/RoutingProvider.tsx > packages/frontend-plugin-api/src/routing/useAppHref.ts`
- **Finding:** G1
- **Owner:** @backstage/framework-maintainers
- **Owner source:** CODEOWNERS:/packages
- **Modules:** `packages/frontend-internal`, `packages/frontend-plugin-api`
- **Proposed contract boundary:** dependency inversion
- **Remediation status:** pending
- **Cycle path:**
  - `packages/frontend-internal/src/index.ts`
  - `packages/frontend-internal/src/wiring/index.ts`
  - `packages/frontend-internal/src/wiring/InternalExtensionDefinition.ts`
  - `packages/frontend-plugin-api/src/wiring/createExtension.ts`
  - `packages/frontend-plugin-api/src/wiring/createExtensionBlueprint.ts`
  - `packages/frontend-plugin-api/src/blueprints/PageBlueprint.tsx`
  - `packages/frontend-plugin-api/src/apis/definitions/RouteResolutionApi.ts`
  - `packages/frontend-plugin-api/src/routing/index.ts`
  - `packages/frontend-plugin-api/src/routing/RouterLink.tsx`
  - `packages/frontend-plugin-api/src/routing/RoutingProvider.tsx`
  - `packages/frontend-plugin-api/src/routing/useAppHref.ts`

### C019

- **Signature:** `packages/frontend-internal/src/index.ts > packages/frontend-internal/src/wiring/index.ts > packages/frontend-internal/src/wiring/InternalExtensionDefinition.ts > packages/frontend-plugin-api/src/wiring/createExtension.ts > packages/frontend-plugin-api/src/wiring/createExtensionBlueprint.ts > packages/frontend-plugin-api/src/blueprints/PageBlueprint.tsx > packages/frontend-plugin-api/src/apis/definitions/RouteResolutionApi.ts > packages/frontend-plugin-api/src/routing/index.ts > packages/frontend-plugin-api/src/routing/RouterLink.tsx > packages/frontend-plugin-api/src/routing/RoutingProvider.tsx > packages/frontend-plugin-api/src/routing/useAppHref.ts > packages/frontend-plugin-api/src/apis/system/index.ts > packages/frontend-plugin-api/src/apis/system/ApiRef.ts`
- **Finding:** G1
- **Owner:** @backstage/framework-maintainers
- **Owner source:** CODEOWNERS:/packages
- **Modules:** `packages/frontend-internal`, `packages/frontend-plugin-api`
- **Proposed contract boundary:** dependency inversion
- **Remediation status:** pending
- **Cycle path:**
  - `packages/frontend-internal/src/index.ts`
  - `packages/frontend-internal/src/wiring/index.ts`
  - `packages/frontend-internal/src/wiring/InternalExtensionDefinition.ts`
  - `packages/frontend-plugin-api/src/wiring/createExtension.ts`
  - `packages/frontend-plugin-api/src/wiring/createExtensionBlueprint.ts`
  - `packages/frontend-plugin-api/src/blueprints/PageBlueprint.tsx`
  - `packages/frontend-plugin-api/src/apis/definitions/RouteResolutionApi.ts`
  - `packages/frontend-plugin-api/src/routing/index.ts`
  - `packages/frontend-plugin-api/src/routing/RouterLink.tsx`
  - `packages/frontend-plugin-api/src/routing/RoutingProvider.tsx`
  - `packages/frontend-plugin-api/src/routing/useAppHref.ts`
  - `packages/frontend-plugin-api/src/apis/system/index.ts`
  - `packages/frontend-plugin-api/src/apis/system/ApiRef.ts`

### C020

- **Signature:** `packages/frontend-internal/src/index.ts > packages/frontend-internal/src/wiring/index.ts > packages/frontend-internal/src/wiring/InternalExtensionDefinition.ts > packages/frontend-plugin-api/src/wiring/createExtension.ts > packages/frontend-plugin-api/src/wiring/createExtensionBlueprint.ts > packages/frontend-plugin-api/src/blueprints/PageBlueprint.tsx > packages/frontend-plugin-api/src/apis/definitions/RouteResolutionApi.ts > packages/frontend-plugin-api/src/routing/index.ts > packages/frontend-plugin-api/src/routing/RouterLink.tsx > packages/frontend-plugin-api/src/routing/RoutingProvider.tsx > packages/frontend-plugin-api/src/routing/useAppHref.ts > packages/frontend-plugin-api/src/routing/reactRouterContext.ts`
- **Finding:** G1
- **Owner:** @backstage/framework-maintainers
- **Owner source:** CODEOWNERS:/packages
- **Modules:** `packages/frontend-internal`, `packages/frontend-plugin-api`
- **Proposed contract boundary:** dependency inversion
- **Remediation status:** pending
- **Cycle path:**
  - `packages/frontend-internal/src/index.ts`
  - `packages/frontend-internal/src/wiring/index.ts`
  - `packages/frontend-internal/src/wiring/InternalExtensionDefinition.ts`
  - `packages/frontend-plugin-api/src/wiring/createExtension.ts`
  - `packages/frontend-plugin-api/src/wiring/createExtensionBlueprint.ts`
  - `packages/frontend-plugin-api/src/blueprints/PageBlueprint.tsx`
  - `packages/frontend-plugin-api/src/apis/definitions/RouteResolutionApi.ts`
  - `packages/frontend-plugin-api/src/routing/index.ts`
  - `packages/frontend-plugin-api/src/routing/RouterLink.tsx`
  - `packages/frontend-plugin-api/src/routing/RoutingProvider.tsx`
  - `packages/frontend-plugin-api/src/routing/useAppHref.ts`
  - `packages/frontend-plugin-api/src/routing/reactRouterContext.ts`

### C021

- **Signature:** `packages/frontend-internal/src/index.ts > packages/frontend-internal/src/wiring/index.ts > packages/frontend-internal/src/wiring/InternalExtensionDefinition.ts > packages/frontend-plugin-api/src/wiring/createExtension.ts > packages/frontend-plugin-api/src/wiring/createExtensionBlueprint.ts > packages/frontend-plugin-api/src/blueprints/PageBlueprint.tsx > packages/frontend-plugin-api/src/apis/definitions/RouteResolutionApi.ts > packages/frontend-plugin-api/src/routing/index.ts > packages/frontend-plugin-api/src/routing/RouterLink.tsx > packages/frontend-plugin-api/src/routing/RoutingProvider.tsx > packages/frontend-plugin-api/src/routing/useAppNavigate.ts`
- **Finding:** G1
- **Owner:** @backstage/framework-maintainers
- **Owner source:** CODEOWNERS:/packages
- **Modules:** `packages/frontend-internal`, `packages/frontend-plugin-api`
- **Proposed contract boundary:** dependency inversion
- **Remediation status:** pending
- **Cycle path:**
  - `packages/frontend-internal/src/index.ts`
  - `packages/frontend-internal/src/wiring/index.ts`
  - `packages/frontend-internal/src/wiring/InternalExtensionDefinition.ts`
  - `packages/frontend-plugin-api/src/wiring/createExtension.ts`
  - `packages/frontend-plugin-api/src/wiring/createExtensionBlueprint.ts`
  - `packages/frontend-plugin-api/src/blueprints/PageBlueprint.tsx`
  - `packages/frontend-plugin-api/src/apis/definitions/RouteResolutionApi.ts`
  - `packages/frontend-plugin-api/src/routing/index.ts`
  - `packages/frontend-plugin-api/src/routing/RouterLink.tsx`
  - `packages/frontend-plugin-api/src/routing/RoutingProvider.tsx`
  - `packages/frontend-plugin-api/src/routing/useAppNavigate.ts`

### C022

- **Signature:** `packages/frontend-internal/src/index.ts > packages/frontend-internal/src/wiring/index.ts > packages/frontend-internal/src/wiring/InternalExtensionDefinition.ts > packages/frontend-plugin-api/src/wiring/createExtension.ts > packages/frontend-plugin-api/src/wiring/createExtensionBlueprint.ts > packages/frontend-plugin-api/src/blueprints/PageBlueprint.tsx > packages/frontend-plugin-api/src/apis/definitions/RouteResolutionApi.ts > packages/frontend-plugin-api/src/routing/index.ts > packages/frontend-plugin-api/src/routing/RouterLink.tsx > packages/frontend-plugin-api/src/routing/RoutingProvider.tsx > packages/frontend-plugin-api/src/routing/useAppNavigate.ts > packages/frontend-plugin-api/src/apis/system/index.ts > packages/frontend-plugin-api/src/apis/system/ApiRef.ts`
- **Finding:** G1
- **Owner:** @backstage/framework-maintainers
- **Owner source:** CODEOWNERS:/packages
- **Modules:** `packages/frontend-internal`, `packages/frontend-plugin-api`
- **Proposed contract boundary:** dependency inversion
- **Remediation status:** pending
- **Cycle path:**
  - `packages/frontend-internal/src/index.ts`
  - `packages/frontend-internal/src/wiring/index.ts`
  - `packages/frontend-internal/src/wiring/InternalExtensionDefinition.ts`
  - `packages/frontend-plugin-api/src/wiring/createExtension.ts`
  - `packages/frontend-plugin-api/src/wiring/createExtensionBlueprint.ts`
  - `packages/frontend-plugin-api/src/blueprints/PageBlueprint.tsx`
  - `packages/frontend-plugin-api/src/apis/definitions/RouteResolutionApi.ts`
  - `packages/frontend-plugin-api/src/routing/index.ts`
  - `packages/frontend-plugin-api/src/routing/RouterLink.tsx`
  - `packages/frontend-plugin-api/src/routing/RoutingProvider.tsx`
  - `packages/frontend-plugin-api/src/routing/useAppNavigate.ts`
  - `packages/frontend-plugin-api/src/apis/system/index.ts`
  - `packages/frontend-plugin-api/src/apis/system/ApiRef.ts`

### C023

- **Signature:** `packages/frontend-internal/src/index.ts > packages/frontend-internal/src/wiring/index.ts > packages/frontend-internal/src/wiring/InternalExtensionDefinition.ts > packages/frontend-plugin-api/src/wiring/createExtension.ts > packages/frontend-plugin-api/src/wiring/createExtensionBlueprint.ts > packages/frontend-plugin-api/src/blueprints/PageBlueprint.tsx > packages/frontend-plugin-api/src/apis/definitions/RouteResolutionApi.ts > packages/frontend-plugin-api/src/routing/index.ts > packages/frontend-plugin-api/src/routing/SubRouteRef.ts`
- **Finding:** G1
- **Owner:** @backstage/framework-maintainers
- **Owner source:** CODEOWNERS:/packages
- **Modules:** `packages/frontend-internal`, `packages/frontend-plugin-api`
- **Proposed contract boundary:** dependency inversion
- **Remediation status:** pending
- **Cycle path:**
  - `packages/frontend-internal/src/index.ts`
  - `packages/frontend-internal/src/wiring/index.ts`
  - `packages/frontend-internal/src/wiring/InternalExtensionDefinition.ts`
  - `packages/frontend-plugin-api/src/wiring/createExtension.ts`
  - `packages/frontend-plugin-api/src/wiring/createExtensionBlueprint.ts`
  - `packages/frontend-plugin-api/src/blueprints/PageBlueprint.tsx`
  - `packages/frontend-plugin-api/src/apis/definitions/RouteResolutionApi.ts`
  - `packages/frontend-plugin-api/src/routing/index.ts`
  - `packages/frontend-plugin-api/src/routing/SubRouteRef.ts`

### C024

- **Signature:** `packages/frontend-internal/src/index.ts > packages/frontend-internal/src/wiring/index.ts > packages/frontend-internal/src/wiring/InternalExtensionDefinition.ts > packages/frontend-plugin-api/src/wiring/createExtension.ts > packages/frontend-plugin-api/src/wiring/createExtensionBlueprint.ts > packages/frontend-plugin-api/src/blueprints/PageBlueprint.tsx > packages/frontend-plugin-api/src/apis/definitions/RouteResolutionApi.ts > packages/frontend-plugin-api/src/routing/index.ts > packages/frontend-plugin-api/src/routing/useAppLocation.ts`
- **Finding:** G1
- **Owner:** @backstage/framework-maintainers
- **Owner source:** CODEOWNERS:/packages
- **Modules:** `packages/frontend-internal`, `packages/frontend-plugin-api`
- **Proposed contract boundary:** dependency inversion
- **Remediation status:** pending
- **Cycle path:**
  - `packages/frontend-internal/src/index.ts`
  - `packages/frontend-internal/src/wiring/index.ts`
  - `packages/frontend-internal/src/wiring/InternalExtensionDefinition.ts`
  - `packages/frontend-plugin-api/src/wiring/createExtension.ts`
  - `packages/frontend-plugin-api/src/wiring/createExtensionBlueprint.ts`
  - `packages/frontend-plugin-api/src/blueprints/PageBlueprint.tsx`
  - `packages/frontend-plugin-api/src/apis/definitions/RouteResolutionApi.ts`
  - `packages/frontend-plugin-api/src/routing/index.ts`
  - `packages/frontend-plugin-api/src/routing/useAppLocation.ts`

### C025

- **Signature:** `packages/frontend-internal/src/index.ts > packages/frontend-internal/src/wiring/index.ts > packages/frontend-internal/src/wiring/InternalExtensionDefinition.ts > packages/frontend-plugin-api/src/wiring/createExtension.ts > packages/frontend-plugin-api/src/wiring/createExtensionBlueprint.ts > packages/frontend-plugin-api/src/blueprints/PageBlueprint.tsx > packages/frontend-plugin-api/src/apis/definitions/RouteResolutionApi.ts > packages/frontend-plugin-api/src/routing/index.ts > packages/frontend-plugin-api/src/routing/useAppLocation.ts > packages/frontend-plugin-api/src/apis/system/index.ts > packages/frontend-plugin-api/src/apis/system/ApiRef.ts`
- **Finding:** G1
- **Owner:** @backstage/framework-maintainers
- **Owner source:** CODEOWNERS:/packages
- **Modules:** `packages/frontend-internal`, `packages/frontend-plugin-api`
- **Proposed contract boundary:** dependency inversion
- **Remediation status:** pending
- **Cycle path:**
  - `packages/frontend-internal/src/index.ts`
  - `packages/frontend-internal/src/wiring/index.ts`
  - `packages/frontend-internal/src/wiring/InternalExtensionDefinition.ts`
  - `packages/frontend-plugin-api/src/wiring/createExtension.ts`
  - `packages/frontend-plugin-api/src/wiring/createExtensionBlueprint.ts`
  - `packages/frontend-plugin-api/src/blueprints/PageBlueprint.tsx`
  - `packages/frontend-plugin-api/src/apis/definitions/RouteResolutionApi.ts`
  - `packages/frontend-plugin-api/src/routing/index.ts`
  - `packages/frontend-plugin-api/src/routing/useAppLocation.ts`
  - `packages/frontend-plugin-api/src/apis/system/index.ts`
  - `packages/frontend-plugin-api/src/apis/system/ApiRef.ts`

### C026

- **Signature:** `packages/frontend-internal/src/index.ts > packages/frontend-internal/src/wiring/index.ts > packages/frontend-internal/src/wiring/InternalExtensionDefinition.ts > packages/frontend-plugin-api/src/wiring/createExtension.ts > packages/frontend-plugin-api/src/wiring/createExtensionBlueprint.ts > packages/frontend-plugin-api/src/blueprints/PageBlueprint.tsx > packages/frontend-plugin-api/src/apis/definitions/RouteResolutionApi.ts > packages/frontend-plugin-api/src/routing/index.ts > packages/frontend-plugin-api/src/routing/useRouteRef.tsx`
- **Finding:** G1
- **Owner:** @backstage/framework-maintainers
- **Owner source:** CODEOWNERS:/packages
- **Modules:** `packages/frontend-internal`, `packages/frontend-plugin-api`
- **Proposed contract boundary:** dependency inversion
- **Remediation status:** pending
- **Cycle path:**
  - `packages/frontend-internal/src/index.ts`
  - `packages/frontend-internal/src/wiring/index.ts`
  - `packages/frontend-internal/src/wiring/InternalExtensionDefinition.ts`
  - `packages/frontend-plugin-api/src/wiring/createExtension.ts`
  - `packages/frontend-plugin-api/src/wiring/createExtensionBlueprint.ts`
  - `packages/frontend-plugin-api/src/blueprints/PageBlueprint.tsx`
  - `packages/frontend-plugin-api/src/apis/definitions/RouteResolutionApi.ts`
  - `packages/frontend-plugin-api/src/routing/index.ts`
  - `packages/frontend-plugin-api/src/routing/useRouteRef.tsx`

### C027

- **Signature:** `packages/frontend-internal/src/index.ts > packages/frontend-internal/src/wiring/index.ts > packages/frontend-internal/src/wiring/InternalExtensionDefinition.ts > packages/frontend-plugin-api/src/wiring/createExtension.ts > packages/frontend-plugin-api/src/wiring/createExtensionBlueprint.ts > packages/frontend-plugin-api/src/blueprints/PageBlueprint.tsx > packages/frontend-plugin-api/src/apis/definitions/RouteResolutionApi.ts > packages/frontend-plugin-api/src/routing/index.ts > packages/frontend-plugin-api/src/routing/useRouteRef.tsx > packages/frontend-plugin-api/src/apis/index.ts > packages/frontend-plugin-api/src/apis/definitions/index.ts > packages/frontend-plugin-api/src/apis/definitions/AlertApi.ts > packages/frontend-plugin-api/src/apis/system/index.ts > packages/frontend-plugin-api/src/apis/system/ApiRef.ts`
- **Finding:** G1
- **Owner:** @backstage/framework-maintainers
- **Owner source:** CODEOWNERS:/packages
- **Modules:** `packages/frontend-internal`, `packages/frontend-plugin-api`
- **Proposed contract boundary:** dependency inversion
- **Remediation status:** pending
- **Cycle path:**
  - `packages/frontend-internal/src/index.ts`
  - `packages/frontend-internal/src/wiring/index.ts`
  - `packages/frontend-internal/src/wiring/InternalExtensionDefinition.ts`
  - `packages/frontend-plugin-api/src/wiring/createExtension.ts`
  - `packages/frontend-plugin-api/src/wiring/createExtensionBlueprint.ts`
  - `packages/frontend-plugin-api/src/blueprints/PageBlueprint.tsx`
  - `packages/frontend-plugin-api/src/apis/definitions/RouteResolutionApi.ts`
  - `packages/frontend-plugin-api/src/routing/index.ts`
  - `packages/frontend-plugin-api/src/routing/useRouteRef.tsx`
  - `packages/frontend-plugin-api/src/apis/index.ts`
  - `packages/frontend-plugin-api/src/apis/definitions/index.ts`
  - `packages/frontend-plugin-api/src/apis/definitions/AlertApi.ts`
  - `packages/frontend-plugin-api/src/apis/system/index.ts`
  - `packages/frontend-plugin-api/src/apis/system/ApiRef.ts`

### C028

- **Signature:** `packages/frontend-internal/src/index.ts > packages/frontend-internal/src/wiring/index.ts > packages/frontend-internal/src/wiring/InternalExtensionDefinition.ts > packages/frontend-plugin-api/src/wiring/createExtension.ts > packages/frontend-plugin-api/src/wiring/createExtensionBlueprint.ts > packages/frontend-plugin-api/src/blueprints/PageBlueprint.tsx > packages/frontend-plugin-api/src/apis/definitions/RouteResolutionApi.ts > packages/frontend-plugin-api/src/routing/index.ts > packages/frontend-plugin-api/src/routing/useRouteRefParams.ts`
- **Finding:** G1
- **Owner:** @backstage/framework-maintainers
- **Owner source:** CODEOWNERS:/packages
- **Modules:** `packages/frontend-internal`, `packages/frontend-plugin-api`
- **Proposed contract boundary:** dependency inversion
- **Remediation status:** pending
- **Cycle path:**
  - `packages/frontend-internal/src/index.ts`
  - `packages/frontend-internal/src/wiring/index.ts`
  - `packages/frontend-internal/src/wiring/InternalExtensionDefinition.ts`
  - `packages/frontend-plugin-api/src/wiring/createExtension.ts`
  - `packages/frontend-plugin-api/src/wiring/createExtensionBlueprint.ts`
  - `packages/frontend-plugin-api/src/blueprints/PageBlueprint.tsx`
  - `packages/frontend-plugin-api/src/apis/definitions/RouteResolutionApi.ts`
  - `packages/frontend-plugin-api/src/routing/index.ts`
  - `packages/frontend-plugin-api/src/routing/useRouteRefParams.ts`

### C029

- **Signature:** `packages/frontend-internal/src/index.ts > packages/frontend-internal/src/wiring/index.ts > packages/frontend-internal/src/wiring/InternalExtensionDefinition.ts > packages/frontend-plugin-api/src/wiring/createExtension.ts > packages/frontend-plugin-api/src/wiring/createExtensionBlueprint.ts > packages/frontend-plugin-api/src/blueprints/PageBlueprint.tsx > packages/frontend-plugin-api/src/apis/definitions/RouteResolutionApi.ts > packages/frontend-plugin-api/src/routing/index.ts > packages/frontend-plugin-api/src/routing/useRouteRefParams.ts > packages/frontend-plugin-api/src/apis/system/index.ts > packages/frontend-plugin-api/src/apis/system/ApiRef.ts`
- **Finding:** G1
- **Owner:** @backstage/framework-maintainers
- **Owner source:** CODEOWNERS:/packages
- **Modules:** `packages/frontend-internal`, `packages/frontend-plugin-api`
- **Proposed contract boundary:** dependency inversion
- **Remediation status:** pending
- **Cycle path:**
  - `packages/frontend-internal/src/index.ts`
  - `packages/frontend-internal/src/wiring/index.ts`
  - `packages/frontend-internal/src/wiring/InternalExtensionDefinition.ts`
  - `packages/frontend-plugin-api/src/wiring/createExtension.ts`
  - `packages/frontend-plugin-api/src/wiring/createExtensionBlueprint.ts`
  - `packages/frontend-plugin-api/src/blueprints/PageBlueprint.tsx`
  - `packages/frontend-plugin-api/src/apis/definitions/RouteResolutionApi.ts`
  - `packages/frontend-plugin-api/src/routing/index.ts`
  - `packages/frontend-plugin-api/src/routing/useRouteRefParams.ts`
  - `packages/frontend-plugin-api/src/apis/system/index.ts`
  - `packages/frontend-plugin-api/src/apis/system/ApiRef.ts`

### C030

- **Signature:** `packages/frontend-internal/src/index.ts > packages/frontend-internal/src/wiring/index.ts > packages/frontend-internal/src/wiring/InternalExtensionDefinition.ts > packages/frontend-plugin-api/src/wiring/createExtension.ts > packages/frontend-plugin-api/src/wiring/createExtensionBlueprint.ts > packages/frontend-plugin-api/src/blueprints/PageBlueprint.tsx > packages/frontend-plugin-api/src/apis/index.ts > packages/frontend-plugin-api/src/apis/definitions/index.ts > packages/frontend-plugin-api/src/apis/definitions/AlertApi.ts > packages/frontend-plugin-api/src/apis/system/index.ts > packages/frontend-plugin-api/src/apis/system/ApiRef.ts`
- **Finding:** G1
- **Owner:** @backstage/framework-maintainers
- **Owner source:** CODEOWNERS:/packages
- **Modules:** `packages/frontend-internal`, `packages/frontend-plugin-api`
- **Proposed contract boundary:** dependency inversion
- **Remediation status:** pending
- **Cycle path:**
  - `packages/frontend-internal/src/index.ts`
  - `packages/frontend-internal/src/wiring/index.ts`
  - `packages/frontend-internal/src/wiring/InternalExtensionDefinition.ts`
  - `packages/frontend-plugin-api/src/wiring/createExtension.ts`
  - `packages/frontend-plugin-api/src/wiring/createExtensionBlueprint.ts`
  - `packages/frontend-plugin-api/src/blueprints/PageBlueprint.tsx`
  - `packages/frontend-plugin-api/src/apis/index.ts`
  - `packages/frontend-plugin-api/src/apis/definitions/index.ts`
  - `packages/frontend-plugin-api/src/apis/definitions/AlertApi.ts`
  - `packages/frontend-plugin-api/src/apis/system/index.ts`
  - `packages/frontend-plugin-api/src/apis/system/ApiRef.ts`

### C031

- **Signature:** `packages/frontend-internal/src/index.ts > packages/frontend-internal/src/wiring/index.ts > packages/frontend-internal/src/wiring/InternalExtensionDefinition.ts > packages/frontend-plugin-api/src/wiring/createExtension.ts > packages/frontend-plugin-api/src/wiring/createExtensionBlueprint.ts > packages/frontend-plugin-api/src/blueprints/PageBlueprint.tsx > packages/frontend-plugin-api/src/apis/system/index.ts > packages/frontend-plugin-api/src/apis/system/ApiRef.ts`
- **Finding:** G1
- **Owner:** @backstage/framework-maintainers
- **Owner source:** CODEOWNERS:/packages
- **Modules:** `packages/frontend-internal`, `packages/frontend-plugin-api`
- **Proposed contract boundary:** dependency inversion
- **Remediation status:** pending
- **Cycle path:**
  - `packages/frontend-internal/src/index.ts`
  - `packages/frontend-internal/src/wiring/index.ts`
  - `packages/frontend-internal/src/wiring/InternalExtensionDefinition.ts`
  - `packages/frontend-plugin-api/src/wiring/createExtension.ts`
  - `packages/frontend-plugin-api/src/wiring/createExtensionBlueprint.ts`
  - `packages/frontend-plugin-api/src/blueprints/PageBlueprint.tsx`
  - `packages/frontend-plugin-api/src/apis/system/index.ts`
  - `packages/frontend-plugin-api/src/apis/system/ApiRef.ts`

### C032

- **Signature:** `packages/frontend-internal/src/index.ts > packages/frontend-internal/src/wiring/index.ts > packages/frontend-internal/src/wiring/InternalExtensionDefinition.ts > packages/frontend-plugin-api/src/wiring/createExtension.ts > packages/frontend-plugin-api/src/wiring/createExtensionBlueprint.ts > packages/frontend-plugin-api/src/blueprints/PageBlueprint.tsx > packages/frontend-plugin-api/src/components/index.ts > packages/frontend-plugin-api/src/components/DefaultSwappableComponents.tsx > packages/frontend-plugin-api/src/components/createSwappableComponent.tsx`
- **Finding:** G1
- **Owner:** @backstage/framework-maintainers
- **Owner source:** CODEOWNERS:/packages
- **Modules:** `packages/frontend-internal`, `packages/frontend-plugin-api`
- **Proposed contract boundary:** dependency inversion
- **Remediation status:** pending
- **Cycle path:**
  - `packages/frontend-internal/src/index.ts`
  - `packages/frontend-internal/src/wiring/index.ts`
  - `packages/frontend-internal/src/wiring/InternalExtensionDefinition.ts`
  - `packages/frontend-plugin-api/src/wiring/createExtension.ts`
  - `packages/frontend-plugin-api/src/wiring/createExtensionBlueprint.ts`
  - `packages/frontend-plugin-api/src/blueprints/PageBlueprint.tsx`
  - `packages/frontend-plugin-api/src/components/index.ts`
  - `packages/frontend-plugin-api/src/components/DefaultSwappableComponents.tsx`
  - `packages/frontend-plugin-api/src/components/createSwappableComponent.tsx`

### C033

- **Signature:** `packages/frontend-internal/src/index.ts > packages/frontend-internal/src/wiring/index.ts > packages/frontend-internal/src/wiring/InternalExtensionDefinition.ts > packages/frontend-plugin-api/src/wiring/createExtension.ts > packages/frontend-plugin-api/src/wiring/createExtensionBlueprint.ts > packages/frontend-plugin-api/src/blueprints/PageBlueprint.tsx > packages/frontend-plugin-api/src/components/index.ts > packages/frontend-plugin-api/src/components/DefaultSwappableComponents.tsx > packages/frontend-plugin-api/src/components/createSwappableComponent.tsx > packages/frontend-plugin-api/src/apis/index.ts > packages/frontend-plugin-api/src/apis/definitions/index.ts > packages/frontend-plugin-api/src/apis/definitions/AlertApi.ts > packages/frontend-plugin-api/src/apis/system/index.ts > packages/frontend-plugin-api/src/apis/system/ApiRef.ts`
- **Finding:** G1
- **Owner:** @backstage/framework-maintainers
- **Owner source:** CODEOWNERS:/packages
- **Modules:** `packages/frontend-internal`, `packages/frontend-plugin-api`
- **Proposed contract boundary:** dependency inversion
- **Remediation status:** pending
- **Cycle path:**
  - `packages/frontend-internal/src/index.ts`
  - `packages/frontend-internal/src/wiring/index.ts`
  - `packages/frontend-internal/src/wiring/InternalExtensionDefinition.ts`
  - `packages/frontend-plugin-api/src/wiring/createExtension.ts`
  - `packages/frontend-plugin-api/src/wiring/createExtensionBlueprint.ts`
  - `packages/frontend-plugin-api/src/blueprints/PageBlueprint.tsx`
  - `packages/frontend-plugin-api/src/components/index.ts`
  - `packages/frontend-plugin-api/src/components/DefaultSwappableComponents.tsx`
  - `packages/frontend-plugin-api/src/components/createSwappableComponent.tsx`
  - `packages/frontend-plugin-api/src/apis/index.ts`
  - `packages/frontend-plugin-api/src/apis/definitions/index.ts`
  - `packages/frontend-plugin-api/src/apis/definitions/AlertApi.ts`
  - `packages/frontend-plugin-api/src/apis/system/index.ts`
  - `packages/frontend-plugin-api/src/apis/system/ApiRef.ts`

### C034

- **Signature:** `packages/core-plugin-api/src/analytics/Tracker.ts > packages/core-plugin-api/src/apis/index.ts > packages/core-plugin-api/src/apis/definitions/index.ts > packages/core-plugin-api/src/apis/definitions/AlertApi.ts > packages/frontend-plugin-api/src/index.ts > packages/frontend-plugin-api/src/analytics/index.ts > packages/frontend-plugin-api/src/analytics/useAnalytics.tsx > packages/frontend-plugin-api/src/analytics/Tracker.ts > packages/frontend-plugin-api/src/apis/index.ts > packages/frontend-plugin-api/src/apis/definitions/index.ts > packages/frontend-plugin-api/src/apis/definitions/AlertApi.ts > packages/frontend-plugin-api/src/apis/system/index.ts > packages/frontend-plugin-api/src/apis/system/ApiRef.ts > packages/frontend-internal/src/index.ts > packages/frontend-internal/src/wiring/index.ts > packages/frontend-internal/src/wiring/InternalExtensionDefinition.ts > packages/frontend-plugin-api/src/wiring/createExtension.ts > packages/frontend-plugin-api/src/wiring/createExtensionBlueprint.ts > packages/frontend-plugin-api/src/blueprints/PageBlueprint.tsx > packages/frontend-plugin-api/src/components/index.ts > packages/frontend-plugin-api/src/components/ExtensionBoundary.tsx`
- **Finding:** G1
- **Owner:** @backstage/framework-maintainers
- **Owner source:** CODEOWNERS:/packages
- **Modules:** `packages/core-plugin-api`, `packages/frontend-internal`, `packages/frontend-plugin-api`
- **Proposed contract boundary:** dependency inversion
- **Remediation status:** pending
- **Cycle path:**
  - `packages/core-plugin-api/src/analytics/Tracker.ts`
  - `packages/core-plugin-api/src/apis/index.ts`
  - `packages/core-plugin-api/src/apis/definitions/index.ts`
  - `packages/core-plugin-api/src/apis/definitions/AlertApi.ts`
  - `packages/frontend-plugin-api/src/index.ts`
  - `packages/frontend-plugin-api/src/analytics/index.ts`
  - `packages/frontend-plugin-api/src/analytics/useAnalytics.tsx`
  - `packages/frontend-plugin-api/src/analytics/Tracker.ts`
  - `packages/frontend-plugin-api/src/apis/index.ts`
  - `packages/frontend-plugin-api/src/apis/definitions/index.ts`
  - `packages/frontend-plugin-api/src/apis/definitions/AlertApi.ts`
  - `packages/frontend-plugin-api/src/apis/system/index.ts`
  - `packages/frontend-plugin-api/src/apis/system/ApiRef.ts`
  - `packages/frontend-internal/src/index.ts`
  - `packages/frontend-internal/src/wiring/index.ts`
  - `packages/frontend-internal/src/wiring/InternalExtensionDefinition.ts`
  - `packages/frontend-plugin-api/src/wiring/createExtension.ts`
  - `packages/frontend-plugin-api/src/wiring/createExtensionBlueprint.ts`
  - `packages/frontend-plugin-api/src/blueprints/PageBlueprint.tsx`
  - `packages/frontend-plugin-api/src/components/index.ts`
  - `packages/frontend-plugin-api/src/components/ExtensionBoundary.tsx`

### C035

- **Signature:** `packages/frontend-internal/src/index.ts > packages/frontend-internal/src/wiring/index.ts > packages/frontend-internal/src/wiring/InternalExtensionDefinition.ts > packages/frontend-plugin-api/src/wiring/createExtension.ts > packages/frontend-plugin-api/src/wiring/createExtensionBlueprint.ts > packages/frontend-plugin-api/src/blueprints/PageBlueprint.tsx > packages/frontend-plugin-api/src/components/index.ts > packages/frontend-plugin-api/src/components/ExtensionBoundary.tsx > packages/frontend-plugin-api/src/analytics/index.ts > packages/frontend-plugin-api/src/analytics/useAnalytics.tsx > packages/frontend-plugin-api/src/analytics/Tracker.ts > packages/frontend-plugin-api/src/apis/index.ts > packages/frontend-plugin-api/src/apis/definitions/index.ts > packages/frontend-plugin-api/src/apis/definitions/AlertApi.ts > packages/frontend-plugin-api/src/apis/system/index.ts > packages/frontend-plugin-api/src/apis/system/ApiRef.ts`
- **Finding:** G1
- **Owner:** @backstage/framework-maintainers
- **Owner source:** CODEOWNERS:/packages
- **Modules:** `packages/frontend-internal`, `packages/frontend-plugin-api`
- **Proposed contract boundary:** dependency inversion
- **Remediation status:** pending
- **Cycle path:**
  - `packages/frontend-internal/src/index.ts`
  - `packages/frontend-internal/src/wiring/index.ts`
  - `packages/frontend-internal/src/wiring/InternalExtensionDefinition.ts`
  - `packages/frontend-plugin-api/src/wiring/createExtension.ts`
  - `packages/frontend-plugin-api/src/wiring/createExtensionBlueprint.ts`
  - `packages/frontend-plugin-api/src/blueprints/PageBlueprint.tsx`
  - `packages/frontend-plugin-api/src/components/index.ts`
  - `packages/frontend-plugin-api/src/components/ExtensionBoundary.tsx`
  - `packages/frontend-plugin-api/src/analytics/index.ts`
  - `packages/frontend-plugin-api/src/analytics/useAnalytics.tsx`
  - `packages/frontend-plugin-api/src/analytics/Tracker.ts`
  - `packages/frontend-plugin-api/src/apis/index.ts`
  - `packages/frontend-plugin-api/src/apis/definitions/index.ts`
  - `packages/frontend-plugin-api/src/apis/definitions/AlertApi.ts`
  - `packages/frontend-plugin-api/src/apis/system/index.ts`
  - `packages/frontend-plugin-api/src/apis/system/ApiRef.ts`

### C036

- **Signature:** `packages/frontend-internal/src/index.ts > packages/frontend-internal/src/wiring/index.ts > packages/frontend-internal/src/wiring/InternalExtensionDefinition.ts > packages/frontend-plugin-api/src/wiring/createExtension.ts > packages/frontend-plugin-api/src/wiring/createExtensionBlueprint.ts > packages/frontend-plugin-api/src/blueprints/PageBlueprint.tsx > packages/frontend-plugin-api/src/components/index.ts > packages/frontend-plugin-api/src/components/ExtensionBoundary.tsx > packages/frontend-plugin-api/src/apis/definitions/PluginWrapperApi.ts > packages/frontend-plugin-api/src/apis/system/index.ts > packages/frontend-plugin-api/src/apis/system/ApiRef.ts`
- **Finding:** G1
- **Owner:** @backstage/framework-maintainers
- **Owner source:** CODEOWNERS:/packages
- **Modules:** `packages/frontend-internal`, `packages/frontend-plugin-api`
- **Proposed contract boundary:** dependency inversion
- **Remediation status:** pending
- **Cycle path:**
  - `packages/frontend-internal/src/index.ts`
  - `packages/frontend-internal/src/wiring/index.ts`
  - `packages/frontend-internal/src/wiring/InternalExtensionDefinition.ts`
  - `packages/frontend-plugin-api/src/wiring/createExtension.ts`
  - `packages/frontend-plugin-api/src/wiring/createExtensionBlueprint.ts`
  - `packages/frontend-plugin-api/src/blueprints/PageBlueprint.tsx`
  - `packages/frontend-plugin-api/src/components/index.ts`
  - `packages/frontend-plugin-api/src/components/ExtensionBoundary.tsx`
  - `packages/frontend-plugin-api/src/apis/definitions/PluginWrapperApi.ts`
  - `packages/frontend-plugin-api/src/apis/system/index.ts`
  - `packages/frontend-plugin-api/src/apis/system/ApiRef.ts`

### C037

- **Signature:** `packages/frontend-internal/src/index.ts > packages/frontend-internal/src/wiring/index.ts > packages/frontend-internal/src/wiring/InternalExtensionDefinition.ts > packages/frontend-plugin-api/src/wiring/createExtension.ts > packages/frontend-plugin-api/src/wiring/createExtensionBlueprint.ts > packages/frontend-plugin-api/src/blueprints/PageBlueprint.tsx > packages/frontend-plugin-api/src/components/index.ts > packages/frontend-plugin-api/src/components/ExtensionBoundary.tsx > packages/frontend-plugin-api/src/apis/index.ts > packages/frontend-plugin-api/src/apis/definitions/index.ts > packages/frontend-plugin-api/src/apis/definitions/AlertApi.ts > packages/frontend-plugin-api/src/apis/system/index.ts > packages/frontend-plugin-api/src/apis/system/ApiRef.ts`
- **Finding:** G1
- **Owner:** @backstage/framework-maintainers
- **Owner source:** CODEOWNERS:/packages
- **Modules:** `packages/frontend-internal`, `packages/frontend-plugin-api`
- **Proposed contract boundary:** dependency inversion
- **Remediation status:** pending
- **Cycle path:**
  - `packages/frontend-internal/src/index.ts`
  - `packages/frontend-internal/src/wiring/index.ts`
  - `packages/frontend-internal/src/wiring/InternalExtensionDefinition.ts`
  - `packages/frontend-plugin-api/src/wiring/createExtension.ts`
  - `packages/frontend-plugin-api/src/wiring/createExtensionBlueprint.ts`
  - `packages/frontend-plugin-api/src/blueprints/PageBlueprint.tsx`
  - `packages/frontend-plugin-api/src/components/index.ts`
  - `packages/frontend-plugin-api/src/components/ExtensionBoundary.tsx`
  - `packages/frontend-plugin-api/src/apis/index.ts`
  - `packages/frontend-plugin-api/src/apis/definitions/index.ts`
  - `packages/frontend-plugin-api/src/apis/definitions/AlertApi.ts`
  - `packages/frontend-plugin-api/src/apis/system/index.ts`
  - `packages/frontend-plugin-api/src/apis/system/ApiRef.ts`

### C038

- **Signature:** `packages/frontend-internal/src/index.ts > packages/frontend-internal/src/wiring/index.ts > packages/frontend-internal/src/wiring/InternalExtensionDefinition.ts > packages/frontend-plugin-api/src/wiring/createExtension.ts > packages/frontend-plugin-api/src/wiring/createExtensionBlueprint.ts > packages/frontend-plugin-api/src/blueprints/PageBlueprint.tsx > packages/frontend-plugin-api/src/components/index.ts > packages/frontend-plugin-api/src/components/ExtensionBoundary.tsx > packages/frontend-plugin-api/src/components/ErrorApiBoundary.tsx > packages/frontend-plugin-api/src/apis/index.ts > packages/frontend-plugin-api/src/apis/definitions/index.ts > packages/frontend-plugin-api/src/apis/definitions/AlertApi.ts > packages/frontend-plugin-api/src/apis/system/index.ts > packages/frontend-plugin-api/src/apis/system/ApiRef.ts`
- **Finding:** G1
- **Owner:** @backstage/framework-maintainers
- **Owner source:** CODEOWNERS:/packages
- **Modules:** `packages/frontend-internal`, `packages/frontend-plugin-api`
- **Proposed contract boundary:** dependency inversion
- **Remediation status:** pending
- **Cycle path:**
  - `packages/frontend-internal/src/index.ts`
  - `packages/frontend-internal/src/wiring/index.ts`
  - `packages/frontend-internal/src/wiring/InternalExtensionDefinition.ts`
  - `packages/frontend-plugin-api/src/wiring/createExtension.ts`
  - `packages/frontend-plugin-api/src/wiring/createExtensionBlueprint.ts`
  - `packages/frontend-plugin-api/src/blueprints/PageBlueprint.tsx`
  - `packages/frontend-plugin-api/src/components/index.ts`
  - `packages/frontend-plugin-api/src/components/ExtensionBoundary.tsx`
  - `packages/frontend-plugin-api/src/components/ErrorApiBoundary.tsx`
  - `packages/frontend-plugin-api/src/apis/index.ts`
  - `packages/frontend-plugin-api/src/apis/definitions/index.ts`
  - `packages/frontend-plugin-api/src/apis/definitions/AlertApi.ts`
  - `packages/frontend-plugin-api/src/apis/system/index.ts`
  - `packages/frontend-plugin-api/src/apis/system/ApiRef.ts`

### C039

- **Signature:** `packages/frontend-internal/src/index.ts > packages/frontend-internal/src/wiring/index.ts > packages/frontend-internal/src/wiring/InternalExtensionDefinition.ts > packages/frontend-plugin-api/src/wiring/createExtension.ts > packages/frontend-plugin-api/src/wiring/createExtensionBlueprint.ts > packages/frontend-plugin-api/src/blueprints/PageBlueprint.tsx > packages/frontend-plugin-api/src/components/index.ts > packages/frontend-plugin-api/src/components/ExtensionBoundary.tsx > packages/frontend-plugin-api/src/components/ErrorDisplayBoundary.tsx > packages/frontend-plugin-api/src/wiring/index.ts > packages/frontend-plugin-api/src/wiring/coreExtensionData.ts > packages/frontend-plugin-api/src/translation/TranslationRef.ts > packages/frontend-plugin-api/src/apis/definitions/TranslationApi.ts > packages/frontend-plugin-api/src/apis/system/index.ts > packages/frontend-plugin-api/src/apis/system/ApiRef.ts`
- **Finding:** G1
- **Owner:** @backstage/framework-maintainers
- **Owner source:** CODEOWNERS:/packages
- **Modules:** `packages/frontend-internal`, `packages/frontend-plugin-api`
- **Proposed contract boundary:** dependency inversion
- **Remediation status:** pending
- **Cycle path:**
  - `packages/frontend-internal/src/index.ts`
  - `packages/frontend-internal/src/wiring/index.ts`
  - `packages/frontend-internal/src/wiring/InternalExtensionDefinition.ts`
  - `packages/frontend-plugin-api/src/wiring/createExtension.ts`
  - `packages/frontend-plugin-api/src/wiring/createExtensionBlueprint.ts`
  - `packages/frontend-plugin-api/src/blueprints/PageBlueprint.tsx`
  - `packages/frontend-plugin-api/src/components/index.ts`
  - `packages/frontend-plugin-api/src/components/ExtensionBoundary.tsx`
  - `packages/frontend-plugin-api/src/components/ErrorDisplayBoundary.tsx`
  - `packages/frontend-plugin-api/src/wiring/index.ts`
  - `packages/frontend-plugin-api/src/wiring/coreExtensionData.ts`
  - `packages/frontend-plugin-api/src/translation/TranslationRef.ts`
  - `packages/frontend-plugin-api/src/apis/definitions/TranslationApi.ts`
  - `packages/frontend-plugin-api/src/apis/system/index.ts`
  - `packages/frontend-plugin-api/src/apis/system/ApiRef.ts`

### C040

- **Signature:** `packages/frontend-plugin-api/src/apis/definitions/TranslationApi.ts > packages/frontend-plugin-api/src/translation/index.ts > packages/frontend-plugin-api/src/translation/TranslationMessages.ts > packages/frontend-plugin-api/src/translation/TranslationRef.ts`
- **Finding:** G1
- **Owner:** @backstage/framework-maintainers
- **Owner source:** CODEOWNERS:/packages
- **Modules:** `packages/frontend-plugin-api`
- **Proposed contract boundary:** import restructuring
- **Remediation status:** pending
- **Cycle path:**
  - `packages/frontend-plugin-api/src/apis/definitions/TranslationApi.ts`
  - `packages/frontend-plugin-api/src/translation/index.ts`
  - `packages/frontend-plugin-api/src/translation/TranslationMessages.ts`
  - `packages/frontend-plugin-api/src/translation/TranslationRef.ts`

### C041

- **Signature:** `packages/frontend-plugin-api/src/apis/definitions/TranslationApi.ts > packages/frontend-plugin-api/src/translation/index.ts > packages/frontend-plugin-api/src/translation/TranslationRef.ts`
- **Finding:** G1
- **Owner:** @backstage/framework-maintainers
- **Owner source:** CODEOWNERS:/packages
- **Modules:** `packages/frontend-plugin-api`
- **Proposed contract boundary:** import restructuring
- **Remediation status:** pending
- **Cycle path:**
  - `packages/frontend-plugin-api/src/apis/definitions/TranslationApi.ts`
  - `packages/frontend-plugin-api/src/translation/index.ts`
  - `packages/frontend-plugin-api/src/translation/TranslationRef.ts`

### C042

- **Signature:** `packages/frontend-plugin-api/src/apis/definitions/TranslationApi.ts > packages/frontend-plugin-api/src/translation/index.ts > packages/frontend-plugin-api/src/translation/TranslationResource.ts > packages/frontend-plugin-api/src/translation/TranslationRef.ts`
- **Finding:** G1
- **Owner:** @backstage/framework-maintainers
- **Owner source:** CODEOWNERS:/packages
- **Modules:** `packages/frontend-plugin-api`
- **Proposed contract boundary:** import restructuring
- **Remediation status:** pending
- **Cycle path:**
  - `packages/frontend-plugin-api/src/apis/definitions/TranslationApi.ts`
  - `packages/frontend-plugin-api/src/translation/index.ts`
  - `packages/frontend-plugin-api/src/translation/TranslationResource.ts`
  - `packages/frontend-plugin-api/src/translation/TranslationRef.ts`

### C043

- **Signature:** `packages/frontend-plugin-api/src/apis/definitions/TranslationApi.ts > packages/frontend-plugin-api/src/translation/index.ts > packages/frontend-plugin-api/src/translation/useTranslationRef.ts`
- **Finding:** G1
- **Owner:** @backstage/framework-maintainers
- **Owner source:** CODEOWNERS:/packages
- **Modules:** `packages/frontend-plugin-api`
- **Proposed contract boundary:** import restructuring
- **Remediation status:** pending
- **Cycle path:**
  - `packages/frontend-plugin-api/src/apis/definitions/TranslationApi.ts`
  - `packages/frontend-plugin-api/src/translation/index.ts`
  - `packages/frontend-plugin-api/src/translation/useTranslationRef.ts`

### C044

- **Signature:** `packages/frontend-internal/src/index.ts > packages/frontend-internal/src/wiring/index.ts > packages/frontend-internal/src/wiring/InternalExtensionDefinition.ts > packages/frontend-plugin-api/src/wiring/createExtension.ts > packages/frontend-plugin-api/src/wiring/createExtensionBlueprint.ts > packages/frontend-plugin-api/src/blueprints/PageBlueprint.tsx > packages/frontend-plugin-api/src/components/index.ts > packages/frontend-plugin-api/src/components/ExtensionBoundary.tsx > packages/frontend-plugin-api/src/components/ErrorDisplayBoundary.tsx > packages/frontend-plugin-api/src/wiring/index.ts > packages/frontend-plugin-api/src/wiring/coreExtensionData.ts > packages/frontend-plugin-api/src/translation/TranslationRef.ts > packages/frontend-plugin-api/src/apis/definitions/TranslationApi.ts > packages/frontend-plugin-api/src/translation/index.ts > packages/frontend-plugin-api/src/translation/useTranslationRef.ts > packages/frontend-plugin-api/src/apis/index.ts > packages/frontend-plugin-api/src/apis/definitions/index.ts > packages/frontend-plugin-api/src/apis/definitions/AlertApi.ts > packages/frontend-plugin-api/src/apis/system/index.ts > packages/frontend-plugin-api/src/apis/system/ApiRef.ts`
- **Finding:** G1
- **Owner:** @backstage/framework-maintainers
- **Owner source:** CODEOWNERS:/packages
- **Modules:** `packages/frontend-internal`, `packages/frontend-plugin-api`
- **Proposed contract boundary:** dependency inversion
- **Remediation status:** pending
- **Cycle path:**
  - `packages/frontend-internal/src/index.ts`
  - `packages/frontend-internal/src/wiring/index.ts`
  - `packages/frontend-internal/src/wiring/InternalExtensionDefinition.ts`
  - `packages/frontend-plugin-api/src/wiring/createExtension.ts`
  - `packages/frontend-plugin-api/src/wiring/createExtensionBlueprint.ts`
  - `packages/frontend-plugin-api/src/blueprints/PageBlueprint.tsx`
  - `packages/frontend-plugin-api/src/components/index.ts`
  - `packages/frontend-plugin-api/src/components/ExtensionBoundary.tsx`
  - `packages/frontend-plugin-api/src/components/ErrorDisplayBoundary.tsx`
  - `packages/frontend-plugin-api/src/wiring/index.ts`
  - `packages/frontend-plugin-api/src/wiring/coreExtensionData.ts`
  - `packages/frontend-plugin-api/src/translation/TranslationRef.ts`
  - `packages/frontend-plugin-api/src/apis/definitions/TranslationApi.ts`
  - `packages/frontend-plugin-api/src/translation/index.ts`
  - `packages/frontend-plugin-api/src/translation/useTranslationRef.ts`
  - `packages/frontend-plugin-api/src/apis/index.ts`
  - `packages/frontend-plugin-api/src/apis/definitions/index.ts`
  - `packages/frontend-plugin-api/src/apis/definitions/AlertApi.ts`
  - `packages/frontend-plugin-api/src/apis/system/index.ts`
  - `packages/frontend-plugin-api/src/apis/system/ApiRef.ts`

### C045

- **Signature:** `packages/frontend-plugin-api/src/apis/definitions/TranslationApi.ts > packages/frontend-plugin-api/src/translation/index.ts > packages/frontend-plugin-api/src/translation/useTranslationRef.ts > packages/frontend-plugin-api/src/translation/TranslationRef.ts`
- **Finding:** G1
- **Owner:** @backstage/framework-maintainers
- **Owner source:** CODEOWNERS:/packages
- **Modules:** `packages/frontend-plugin-api`
- **Proposed contract boundary:** import restructuring
- **Remediation status:** pending
- **Cycle path:**
  - `packages/frontend-plugin-api/src/apis/definitions/TranslationApi.ts`
  - `packages/frontend-plugin-api/src/translation/index.ts`
  - `packages/frontend-plugin-api/src/translation/useTranslationRef.ts`
  - `packages/frontend-plugin-api/src/translation/TranslationRef.ts`

### C046

- **Signature:** `packages/frontend-plugin-api/src/blueprints/PageBlueprint.tsx > packages/frontend-plugin-api/src/components/index.ts > packages/frontend-plugin-api/src/components/ExtensionBoundary.tsx > packages/frontend-plugin-api/src/components/ErrorDisplayBoundary.tsx > packages/frontend-plugin-api/src/wiring/index.ts > packages/frontend-plugin-api/src/wiring/createExtension.ts > packages/frontend-plugin-api/src/wiring/createExtensionBlueprint.ts`
- **Finding:** G1
- **Owner:** @backstage/framework-maintainers
- **Owner source:** CODEOWNERS:/packages
- **Modules:** `packages/frontend-plugin-api`
- **Proposed contract boundary:** import restructuring
- **Remediation status:** pending
- **Cycle path:**
  - `packages/frontend-plugin-api/src/blueprints/PageBlueprint.tsx`
  - `packages/frontend-plugin-api/src/components/index.ts`
  - `packages/frontend-plugin-api/src/components/ExtensionBoundary.tsx`
  - `packages/frontend-plugin-api/src/components/ErrorDisplayBoundary.tsx`
  - `packages/frontend-plugin-api/src/wiring/index.ts`
  - `packages/frontend-plugin-api/src/wiring/createExtension.ts`
  - `packages/frontend-plugin-api/src/wiring/createExtensionBlueprint.ts`

### C047

- **Signature:** `packages/frontend-plugin-api/src/blueprints/PageBlueprint.tsx > packages/frontend-plugin-api/src/components/index.ts > packages/frontend-plugin-api/src/components/ExtensionBoundary.tsx > packages/frontend-plugin-api/src/components/ErrorDisplayBoundary.tsx > packages/frontend-plugin-api/src/wiring/index.ts > packages/frontend-plugin-api/src/wiring/createExtensionBlueprint.ts`
- **Finding:** G1
- **Owner:** @backstage/framework-maintainers
- **Owner source:** CODEOWNERS:/packages
- **Modules:** `packages/frontend-plugin-api`
- **Proposed contract boundary:** import restructuring
- **Remediation status:** pending
- **Cycle path:**
  - `packages/frontend-plugin-api/src/blueprints/PageBlueprint.tsx`
  - `packages/frontend-plugin-api/src/components/index.ts`
  - `packages/frontend-plugin-api/src/components/ExtensionBoundary.tsx`
  - `packages/frontend-plugin-api/src/components/ErrorDisplayBoundary.tsx`
  - `packages/frontend-plugin-api/src/wiring/index.ts`
  - `packages/frontend-plugin-api/src/wiring/createExtensionBlueprint.ts`

### C048

- **Signature:** `packages/frontend-internal/src/index.ts > packages/frontend-internal/src/wiring/index.ts > packages/frontend-internal/src/wiring/InternalExtensionDefinition.ts > packages/frontend-plugin-api/src/wiring/createExtension.ts > packages/frontend-plugin-api/src/wiring/createExtensionBlueprint.ts > packages/frontend-plugin-api/src/blueprints/PageBlueprint.tsx > packages/frontend-plugin-api/src/components/index.ts > packages/frontend-plugin-api/src/components/ExtensionBoundary.tsx > packages/frontend-plugin-api/src/components/ErrorDisplayBoundary.tsx > packages/frontend-plugin-api/src/wiring/index.ts > packages/frontend-plugin-api/src/wiring/createExtensionInput.ts`
- **Finding:** G1
- **Owner:** @backstage/framework-maintainers
- **Owner source:** CODEOWNERS:/packages
- **Modules:** `packages/frontend-internal`, `packages/frontend-plugin-api`
- **Proposed contract boundary:** dependency inversion
- **Remediation status:** pending
- **Cycle path:**
  - `packages/frontend-internal/src/index.ts`
  - `packages/frontend-internal/src/wiring/index.ts`
  - `packages/frontend-internal/src/wiring/InternalExtensionDefinition.ts`
  - `packages/frontend-plugin-api/src/wiring/createExtension.ts`
  - `packages/frontend-plugin-api/src/wiring/createExtensionBlueprint.ts`
  - `packages/frontend-plugin-api/src/blueprints/PageBlueprint.tsx`
  - `packages/frontend-plugin-api/src/components/index.ts`
  - `packages/frontend-plugin-api/src/components/ExtensionBoundary.tsx`
  - `packages/frontend-plugin-api/src/components/ErrorDisplayBoundary.tsx`
  - `packages/frontend-plugin-api/src/wiring/index.ts`
  - `packages/frontend-plugin-api/src/wiring/createExtensionInput.ts`

### C049

- **Signature:** `packages/frontend-internal/src/index.ts > packages/frontend-internal/src/wiring/index.ts > packages/frontend-internal/src/wiring/InternalExtensionDefinition.ts > packages/frontend-plugin-api/src/wiring/createExtension.ts > packages/frontend-plugin-api/src/wiring/createExtensionBlueprint.ts > packages/frontend-plugin-api/src/blueprints/PageBlueprint.tsx > packages/frontend-plugin-api/src/components/index.ts > packages/frontend-plugin-api/src/components/ExtensionBoundary.tsx > packages/frontend-plugin-api/src/components/ErrorDisplayBoundary.tsx > packages/frontend-plugin-api/src/wiring/index.ts > packages/frontend-plugin-api/src/wiring/createFrontendFeatureLoader.ts > packages/frontend-plugin-api/src/apis/definitions/index.ts > packages/frontend-plugin-api/src/apis/definitions/AlertApi.ts > packages/frontend-plugin-api/src/apis/system/index.ts > packages/frontend-plugin-api/src/apis/system/ApiRef.ts`
- **Finding:** G1
- **Owner:** @backstage/framework-maintainers
- **Owner source:** CODEOWNERS:/packages
- **Modules:** `packages/frontend-internal`, `packages/frontend-plugin-api`
- **Proposed contract boundary:** dependency inversion
- **Remediation status:** pending
- **Cycle path:**
  - `packages/frontend-internal/src/index.ts`
  - `packages/frontend-internal/src/wiring/index.ts`
  - `packages/frontend-internal/src/wiring/InternalExtensionDefinition.ts`
  - `packages/frontend-plugin-api/src/wiring/createExtension.ts`
  - `packages/frontend-plugin-api/src/wiring/createExtensionBlueprint.ts`
  - `packages/frontend-plugin-api/src/blueprints/PageBlueprint.tsx`
  - `packages/frontend-plugin-api/src/components/index.ts`
  - `packages/frontend-plugin-api/src/components/ExtensionBoundary.tsx`
  - `packages/frontend-plugin-api/src/components/ErrorDisplayBoundary.tsx`
  - `packages/frontend-plugin-api/src/wiring/index.ts`
  - `packages/frontend-plugin-api/src/wiring/createFrontendFeatureLoader.ts`
  - `packages/frontend-plugin-api/src/apis/definitions/index.ts`
  - `packages/frontend-plugin-api/src/apis/definitions/AlertApi.ts`
  - `packages/frontend-plugin-api/src/apis/system/index.ts`
  - `packages/frontend-plugin-api/src/apis/system/ApiRef.ts`

### C050

- **Signature:** `packages/frontend-plugin-api/src/blueprints/PageBlueprint.tsx > packages/frontend-plugin-api/src/components/index.ts > packages/frontend-plugin-api/src/components/ExtensionBoundary.tsx > packages/frontend-plugin-api/src/components/ErrorDisplayBoundary.tsx > packages/frontend-plugin-api/src/wiring/index.ts > packages/frontend-plugin-api/src/wiring/createFrontendFeatureLoader.ts > packages/frontend-plugin-api/src/wiring/types.ts > packages/frontend-plugin-api/src/wiring/createExtension.ts > packages/frontend-plugin-api/src/wiring/createExtensionBlueprint.ts`
- **Finding:** G1
- **Owner:** @backstage/framework-maintainers
- **Owner source:** CODEOWNERS:/packages
- **Modules:** `packages/frontend-plugin-api`
- **Proposed contract boundary:** import restructuring
- **Remediation status:** pending
- **Cycle path:**
  - `packages/frontend-plugin-api/src/blueprints/PageBlueprint.tsx`
  - `packages/frontend-plugin-api/src/components/index.ts`
  - `packages/frontend-plugin-api/src/components/ExtensionBoundary.tsx`
  - `packages/frontend-plugin-api/src/components/ErrorDisplayBoundary.tsx`
  - `packages/frontend-plugin-api/src/wiring/index.ts`
  - `packages/frontend-plugin-api/src/wiring/createFrontendFeatureLoader.ts`
  - `packages/frontend-plugin-api/src/wiring/types.ts`
  - `packages/frontend-plugin-api/src/wiring/createExtension.ts`
  - `packages/frontend-plugin-api/src/wiring/createExtensionBlueprint.ts`

### C051

- **Signature:** `packages/frontend-plugin-api/src/blueprints/PageBlueprint.tsx > packages/frontend-plugin-api/src/components/index.ts > packages/frontend-plugin-api/src/components/ExtensionBoundary.tsx > packages/frontend-plugin-api/src/components/ErrorDisplayBoundary.tsx > packages/frontend-plugin-api/src/wiring/index.ts > packages/frontend-plugin-api/src/wiring/createFrontendFeatureLoader.ts > packages/frontend-plugin-api/src/wiring/types.ts > packages/frontend-plugin-api/src/wiring/createFrontendModule.ts > packages/frontend-plugin-api/src/wiring/createExtension.ts > packages/frontend-plugin-api/src/wiring/createExtensionBlueprint.ts`
- **Finding:** G1
- **Owner:** @backstage/framework-maintainers
- **Owner source:** CODEOWNERS:/packages
- **Modules:** `packages/frontend-plugin-api`
- **Proposed contract boundary:** import restructuring
- **Remediation status:** pending
- **Cycle path:**
  - `packages/frontend-plugin-api/src/blueprints/PageBlueprint.tsx`
  - `packages/frontend-plugin-api/src/components/index.ts`
  - `packages/frontend-plugin-api/src/components/ExtensionBoundary.tsx`
  - `packages/frontend-plugin-api/src/components/ErrorDisplayBoundary.tsx`
  - `packages/frontend-plugin-api/src/wiring/index.ts`
  - `packages/frontend-plugin-api/src/wiring/createFrontendFeatureLoader.ts`
  - `packages/frontend-plugin-api/src/wiring/types.ts`
  - `packages/frontend-plugin-api/src/wiring/createFrontendModule.ts`
  - `packages/frontend-plugin-api/src/wiring/createExtension.ts`
  - `packages/frontend-plugin-api/src/wiring/createExtensionBlueprint.ts`

### C052

- **Signature:** `packages/frontend-internal/src/index.ts > packages/frontend-internal/src/wiring/index.ts > packages/frontend-internal/src/wiring/InternalExtensionDefinition.ts > packages/frontend-plugin-api/src/wiring/createExtension.ts > packages/frontend-plugin-api/src/wiring/createExtensionBlueprint.ts > packages/frontend-plugin-api/src/blueprints/PageBlueprint.tsx > packages/frontend-plugin-api/src/components/index.ts > packages/frontend-plugin-api/src/components/ExtensionBoundary.tsx > packages/frontend-plugin-api/src/components/ErrorDisplayBoundary.tsx > packages/frontend-plugin-api/src/wiring/index.ts > packages/frontend-plugin-api/src/wiring/createFrontendFeatureLoader.ts > packages/frontend-plugin-api/src/wiring/types.ts > packages/frontend-plugin-api/src/wiring/createFrontendModule.ts > packages/frontend-plugin-api/src/wiring/resolveExtensionDefinition.ts`
- **Finding:** G1
- **Owner:** @backstage/framework-maintainers
- **Owner source:** CODEOWNERS:/packages
- **Modules:** `packages/frontend-internal`, `packages/frontend-plugin-api`
- **Proposed contract boundary:** dependency inversion
- **Remediation status:** pending
- **Cycle path:**
  - `packages/frontend-internal/src/index.ts`
  - `packages/frontend-internal/src/wiring/index.ts`
  - `packages/frontend-internal/src/wiring/InternalExtensionDefinition.ts`
  - `packages/frontend-plugin-api/src/wiring/createExtension.ts`
  - `packages/frontend-plugin-api/src/wiring/createExtensionBlueprint.ts`
  - `packages/frontend-plugin-api/src/blueprints/PageBlueprint.tsx`
  - `packages/frontend-plugin-api/src/components/index.ts`
  - `packages/frontend-plugin-api/src/components/ExtensionBoundary.tsx`
  - `packages/frontend-plugin-api/src/components/ErrorDisplayBoundary.tsx`
  - `packages/frontend-plugin-api/src/wiring/index.ts`
  - `packages/frontend-plugin-api/src/wiring/createFrontendFeatureLoader.ts`
  - `packages/frontend-plugin-api/src/wiring/types.ts`
  - `packages/frontend-plugin-api/src/wiring/createFrontendModule.ts`
  - `packages/frontend-plugin-api/src/wiring/resolveExtensionDefinition.ts`

### C053

- **Signature:** `packages/frontend-internal/src/index.ts > packages/frontend-internal/src/wiring/index.ts > packages/frontend-internal/src/wiring/InternalExtensionDefinition.ts > packages/frontend-plugin-api/src/wiring/createExtension.ts > packages/frontend-plugin-api/src/wiring/createExtensionBlueprint.ts > packages/frontend-plugin-api/src/blueprints/PageBlueprint.tsx > packages/frontend-plugin-api/src/components/index.ts > packages/frontend-plugin-api/src/components/ExtensionBoundary.tsx > packages/frontend-plugin-api/src/components/ErrorDisplayBoundary.tsx > packages/frontend-plugin-api/src/wiring/index.ts > packages/frontend-plugin-api/src/wiring/createFrontendFeatureLoader.ts > packages/frontend-plugin-api/src/wiring/types.ts > packages/frontend-plugin-api/src/wiring/createFrontendModule.ts > packages/frontend-plugin-api/src/wiring/resolveExtensionDefinition.ts > packages/frontend-plugin-api/src/apis/index.ts > packages/frontend-plugin-api/src/apis/definitions/index.ts > packages/frontend-plugin-api/src/apis/definitions/AlertApi.ts > packages/frontend-plugin-api/src/apis/system/index.ts > packages/frontend-plugin-api/src/apis/system/ApiRef.ts`
- **Finding:** G1
- **Owner:** @backstage/framework-maintainers
- **Owner source:** CODEOWNERS:/packages
- **Modules:** `packages/frontend-internal`, `packages/frontend-plugin-api`
- **Proposed contract boundary:** dependency inversion
- **Remediation status:** pending
- **Cycle path:**
  - `packages/frontend-internal/src/index.ts`
  - `packages/frontend-internal/src/wiring/index.ts`
  - `packages/frontend-internal/src/wiring/InternalExtensionDefinition.ts`
  - `packages/frontend-plugin-api/src/wiring/createExtension.ts`
  - `packages/frontend-plugin-api/src/wiring/createExtensionBlueprint.ts`
  - `packages/frontend-plugin-api/src/blueprints/PageBlueprint.tsx`
  - `packages/frontend-plugin-api/src/components/index.ts`
  - `packages/frontend-plugin-api/src/components/ExtensionBoundary.tsx`
  - `packages/frontend-plugin-api/src/components/ErrorDisplayBoundary.tsx`
  - `packages/frontend-plugin-api/src/wiring/index.ts`
  - `packages/frontend-plugin-api/src/wiring/createFrontendFeatureLoader.ts`
  - `packages/frontend-plugin-api/src/wiring/types.ts`
  - `packages/frontend-plugin-api/src/wiring/createFrontendModule.ts`
  - `packages/frontend-plugin-api/src/wiring/resolveExtensionDefinition.ts`
  - `packages/frontend-plugin-api/src/apis/index.ts`
  - `packages/frontend-plugin-api/src/apis/definitions/index.ts`
  - `packages/frontend-plugin-api/src/apis/definitions/AlertApi.ts`
  - `packages/frontend-plugin-api/src/apis/system/index.ts`
  - `packages/frontend-plugin-api/src/apis/system/ApiRef.ts`

### C054

- **Signature:** `packages/frontend-plugin-api/src/blueprints/PageBlueprint.tsx > packages/frontend-plugin-api/src/components/index.ts > packages/frontend-plugin-api/src/components/ExtensionBoundary.tsx > packages/frontend-plugin-api/src/components/ErrorDisplayBoundary.tsx > packages/frontend-plugin-api/src/wiring/index.ts > packages/frontend-plugin-api/src/wiring/createFrontendFeatureLoader.ts > packages/frontend-plugin-api/src/wiring/types.ts > packages/frontend-plugin-api/src/wiring/createFrontendModule.ts > packages/frontend-plugin-api/src/wiring/resolveExtensionDefinition.ts > packages/frontend-plugin-api/src/wiring/createExtension.ts > packages/frontend-plugin-api/src/wiring/createExtensionBlueprint.ts`
- **Finding:** G1
- **Owner:** @backstage/framework-maintainers
- **Owner source:** CODEOWNERS:/packages
- **Modules:** `packages/frontend-plugin-api`
- **Proposed contract boundary:** import restructuring
- **Remediation status:** pending
- **Cycle path:**
  - `packages/frontend-plugin-api/src/blueprints/PageBlueprint.tsx`
  - `packages/frontend-plugin-api/src/components/index.ts`
  - `packages/frontend-plugin-api/src/components/ExtensionBoundary.tsx`
  - `packages/frontend-plugin-api/src/components/ErrorDisplayBoundary.tsx`
  - `packages/frontend-plugin-api/src/wiring/index.ts`
  - `packages/frontend-plugin-api/src/wiring/createFrontendFeatureLoader.ts`
  - `packages/frontend-plugin-api/src/wiring/types.ts`
  - `packages/frontend-plugin-api/src/wiring/createFrontendModule.ts`
  - `packages/frontend-plugin-api/src/wiring/resolveExtensionDefinition.ts`
  - `packages/frontend-plugin-api/src/wiring/createExtension.ts`
  - `packages/frontend-plugin-api/src/wiring/createExtensionBlueprint.ts`

### C055

- **Signature:** `packages/frontend-plugin-api/src/wiring/createFrontendModule.ts > packages/frontend-plugin-api/src/wiring/types.ts`
- **Finding:** G1
- **Owner:** @backstage/framework-maintainers
- **Owner source:** CODEOWNERS:/packages
- **Modules:** `packages/frontend-plugin-api`
- **Proposed contract boundary:** import restructuring
- **Remediation status:** pending
- **Cycle path:**
  - `packages/frontend-plugin-api/src/wiring/createFrontendModule.ts`
  - `packages/frontend-plugin-api/src/wiring/types.ts`

### C056

- **Signature:** `packages/frontend-internal/src/index.ts > packages/frontend-internal/src/wiring/index.ts > packages/frontend-internal/src/wiring/InternalExtensionDefinition.ts > packages/frontend-plugin-api/src/wiring/createExtension.ts > packages/frontend-plugin-api/src/wiring/createExtensionBlueprint.ts > packages/frontend-plugin-api/src/blueprints/PageBlueprint.tsx > packages/frontend-plugin-api/src/components/index.ts > packages/frontend-plugin-api/src/components/ExtensionBoundary.tsx > packages/frontend-plugin-api/src/components/ErrorDisplayBoundary.tsx > packages/frontend-plugin-api/src/wiring/index.ts > packages/frontend-plugin-api/src/wiring/createFrontendFeatureLoader.ts > packages/frontend-plugin-api/src/wiring/types.ts > packages/frontend-plugin-api/src/wiring/createFrontendPlugin.ts`
- **Finding:** G1
- **Owner:** @backstage/framework-maintainers
- **Owner source:** CODEOWNERS:/packages
- **Modules:** `packages/frontend-internal`, `packages/frontend-plugin-api`
- **Proposed contract boundary:** dependency inversion
- **Remediation status:** pending
- **Cycle path:**
  - `packages/frontend-internal/src/index.ts`
  - `packages/frontend-internal/src/wiring/index.ts`
  - `packages/frontend-internal/src/wiring/InternalExtensionDefinition.ts`
  - `packages/frontend-plugin-api/src/wiring/createExtension.ts`
  - `packages/frontend-plugin-api/src/wiring/createExtensionBlueprint.ts`
  - `packages/frontend-plugin-api/src/blueprints/PageBlueprint.tsx`
  - `packages/frontend-plugin-api/src/components/index.ts`
  - `packages/frontend-plugin-api/src/components/ExtensionBoundary.tsx`
  - `packages/frontend-plugin-api/src/components/ErrorDisplayBoundary.tsx`
  - `packages/frontend-plugin-api/src/wiring/index.ts`
  - `packages/frontend-plugin-api/src/wiring/createFrontendFeatureLoader.ts`
  - `packages/frontend-plugin-api/src/wiring/types.ts`
  - `packages/frontend-plugin-api/src/wiring/createFrontendPlugin.ts`

### C057

- **Signature:** `packages/frontend-plugin-api/src/blueprints/PageBlueprint.tsx > packages/frontend-plugin-api/src/components/index.ts > packages/frontend-plugin-api/src/components/ExtensionBoundary.tsx > packages/frontend-plugin-api/src/components/ErrorDisplayBoundary.tsx > packages/frontend-plugin-api/src/wiring/index.ts > packages/frontend-plugin-api/src/wiring/createFrontendFeatureLoader.ts > packages/frontend-plugin-api/src/wiring/types.ts > packages/frontend-plugin-api/src/wiring/createFrontendPlugin.ts > packages/frontend-plugin-api/src/wiring/MakeSortedExtensionsMap.ts > packages/frontend-plugin-api/src/wiring/createExtension.ts > packages/frontend-plugin-api/src/wiring/createExtensionBlueprint.ts`
- **Finding:** G1
- **Owner:** @backstage/framework-maintainers
- **Owner source:** CODEOWNERS:/packages
- **Modules:** `packages/frontend-plugin-api`
- **Proposed contract boundary:** import restructuring
- **Remediation status:** pending
- **Cycle path:**
  - `packages/frontend-plugin-api/src/blueprints/PageBlueprint.tsx`
  - `packages/frontend-plugin-api/src/components/index.ts`
  - `packages/frontend-plugin-api/src/components/ExtensionBoundary.tsx`
  - `packages/frontend-plugin-api/src/components/ErrorDisplayBoundary.tsx`
  - `packages/frontend-plugin-api/src/wiring/index.ts`
  - `packages/frontend-plugin-api/src/wiring/createFrontendFeatureLoader.ts`
  - `packages/frontend-plugin-api/src/wiring/types.ts`
  - `packages/frontend-plugin-api/src/wiring/createFrontendPlugin.ts`
  - `packages/frontend-plugin-api/src/wiring/MakeSortedExtensionsMap.ts`
  - `packages/frontend-plugin-api/src/wiring/createExtension.ts`
  - `packages/frontend-plugin-api/src/wiring/createExtensionBlueprint.ts`

### C058

- **Signature:** `packages/frontend-plugin-api/src/blueprints/PageBlueprint.tsx > packages/frontend-plugin-api/src/components/index.ts > packages/frontend-plugin-api/src/components/ExtensionBoundary.tsx > packages/frontend-plugin-api/src/components/ErrorDisplayBoundary.tsx > packages/frontend-plugin-api/src/wiring/index.ts > packages/frontend-plugin-api/src/wiring/createFrontendFeatureLoader.ts > packages/frontend-plugin-api/src/wiring/types.ts > packages/frontend-plugin-api/src/wiring/createFrontendPlugin.ts > packages/frontend-plugin-api/src/wiring/createExtension.ts > packages/frontend-plugin-api/src/wiring/createExtensionBlueprint.ts`
- **Finding:** G1
- **Owner:** @backstage/framework-maintainers
- **Owner source:** CODEOWNERS:/packages
- **Modules:** `packages/frontend-plugin-api`
- **Proposed contract boundary:** import restructuring
- **Remediation status:** pending
- **Cycle path:**
  - `packages/frontend-plugin-api/src/blueprints/PageBlueprint.tsx`
  - `packages/frontend-plugin-api/src/components/index.ts`
  - `packages/frontend-plugin-api/src/components/ExtensionBoundary.tsx`
  - `packages/frontend-plugin-api/src/components/ErrorDisplayBoundary.tsx`
  - `packages/frontend-plugin-api/src/wiring/index.ts`
  - `packages/frontend-plugin-api/src/wiring/createFrontendFeatureLoader.ts`
  - `packages/frontend-plugin-api/src/wiring/types.ts`
  - `packages/frontend-plugin-api/src/wiring/createFrontendPlugin.ts`
  - `packages/frontend-plugin-api/src/wiring/createExtension.ts`
  - `packages/frontend-plugin-api/src/wiring/createExtensionBlueprint.ts`

### C059

- **Signature:** `packages/frontend-plugin-api/src/wiring/createFrontendPlugin.ts > packages/frontend-plugin-api/src/wiring/types.ts`
- **Finding:** G1
- **Owner:** @backstage/framework-maintainers
- **Owner source:** CODEOWNERS:/packages
- **Modules:** `packages/frontend-plugin-api`
- **Proposed contract boundary:** import restructuring
- **Remediation status:** pending
- **Cycle path:**
  - `packages/frontend-plugin-api/src/wiring/createFrontendPlugin.ts`
  - `packages/frontend-plugin-api/src/wiring/types.ts`

### C060

- **Signature:** `packages/frontend-plugin-api/src/wiring/createExtension.ts > packages/frontend-plugin-api/src/wiring/createExtensionBlueprint.ts`
- **Finding:** G1
- **Owner:** @backstage/framework-maintainers
- **Owner source:** CODEOWNERS:/packages
- **Modules:** `packages/frontend-plugin-api`
- **Proposed contract boundary:** import restructuring
- **Remediation status:** pending
- **Cycle path:**
  - `packages/frontend-plugin-api/src/wiring/createExtension.ts`
  - `packages/frontend-plugin-api/src/wiring/createExtensionBlueprint.ts`

### C061

- **Signature:** `packages/frontend-internal/src/index.ts > packages/frontend-internal/src/wiring/index.ts > packages/frontend-internal/src/wiring/InternalExtensionDefinition.ts > packages/frontend-plugin-api/src/wiring/createExtension.ts > packages/frontend-plugin-api/src/wiring/createExtensionBlueprint.ts > packages/frontend-plugin-api/src/wiring/resolveInputOverrides.ts`
- **Finding:** G1
- **Owner:** @backstage/framework-maintainers
- **Owner source:** CODEOWNERS:/packages
- **Modules:** `packages/frontend-internal`, `packages/frontend-plugin-api`
- **Proposed contract boundary:** dependency inversion
- **Remediation status:** pending
- **Cycle path:**
  - `packages/frontend-internal/src/index.ts`
  - `packages/frontend-internal/src/wiring/index.ts`
  - `packages/frontend-internal/src/wiring/InternalExtensionDefinition.ts`
  - `packages/frontend-plugin-api/src/wiring/createExtension.ts`
  - `packages/frontend-plugin-api/src/wiring/createExtensionBlueprint.ts`
  - `packages/frontend-plugin-api/src/wiring/resolveInputOverrides.ts`

### C062

- **Signature:** `packages/frontend-internal/src/index.ts > packages/frontend-internal/src/wiring/index.ts > packages/frontend-internal/src/wiring/InternalExtensionDefinition.ts > packages/frontend-plugin-api/src/wiring/createExtension.ts > packages/frontend-plugin-api/src/wiring/createExtensionBlueprint.ts > packages/frontend-plugin-api/src/wiring/resolveInputOverrides.ts > packages/frontend-plugin-api/src/apis/index.ts > packages/frontend-plugin-api/src/apis/definitions/index.ts > packages/frontend-plugin-api/src/apis/definitions/AlertApi.ts > packages/frontend-plugin-api/src/apis/system/index.ts > packages/frontend-plugin-api/src/apis/system/ApiRef.ts`
- **Finding:** G1
- **Owner:** @backstage/framework-maintainers
- **Owner source:** CODEOWNERS:/packages
- **Modules:** `packages/frontend-internal`, `packages/frontend-plugin-api`
- **Proposed contract boundary:** dependency inversion
- **Remediation status:** pending
- **Cycle path:**
  - `packages/frontend-internal/src/index.ts`
  - `packages/frontend-internal/src/wiring/index.ts`
  - `packages/frontend-internal/src/wiring/InternalExtensionDefinition.ts`
  - `packages/frontend-plugin-api/src/wiring/createExtension.ts`
  - `packages/frontend-plugin-api/src/wiring/createExtensionBlueprint.ts`
  - `packages/frontend-plugin-api/src/wiring/resolveInputOverrides.ts`
  - `packages/frontend-plugin-api/src/apis/index.ts`
  - `packages/frontend-plugin-api/src/apis/definitions/index.ts`
  - `packages/frontend-plugin-api/src/apis/definitions/AlertApi.ts`
  - `packages/frontend-plugin-api/src/apis/system/index.ts`
  - `packages/frontend-plugin-api/src/apis/system/ApiRef.ts`

### C063

- **Signature:** `packages/frontend-internal/src/index.ts > packages/frontend-internal/src/wiring/index.ts > packages/frontend-internal/src/wiring/InternalExtensionInput.ts > packages/frontend-plugin-api/src/index.ts > packages/frontend-plugin-api/src/analytics/index.ts > packages/frontend-plugin-api/src/analytics/useAnalytics.tsx > packages/frontend-plugin-api/src/analytics/Tracker.ts > packages/frontend-plugin-api/src/apis/index.ts > packages/frontend-plugin-api/src/apis/definitions/index.ts > packages/frontend-plugin-api/src/apis/definitions/AlertApi.ts > packages/frontend-plugin-api/src/apis/system/index.ts > packages/frontend-plugin-api/src/apis/system/ApiRef.ts`
- **Finding:** G1
- **Owner:** @backstage/framework-maintainers
- **Owner source:** CODEOWNERS:/packages
- **Modules:** `packages/frontend-internal`, `packages/frontend-plugin-api`
- **Proposed contract boundary:** dependency inversion
- **Remediation status:** pending
- **Cycle path:**
  - `packages/frontend-internal/src/index.ts`
  - `packages/frontend-internal/src/wiring/index.ts`
  - `packages/frontend-internal/src/wiring/InternalExtensionInput.ts`
  - `packages/frontend-plugin-api/src/index.ts`
  - `packages/frontend-plugin-api/src/analytics/index.ts`
  - `packages/frontend-plugin-api/src/analytics/useAnalytics.tsx`
  - `packages/frontend-plugin-api/src/analytics/Tracker.ts`
  - `packages/frontend-plugin-api/src/apis/index.ts`
  - `packages/frontend-plugin-api/src/apis/definitions/index.ts`
  - `packages/frontend-plugin-api/src/apis/definitions/AlertApi.ts`
  - `packages/frontend-plugin-api/src/apis/system/index.ts`
  - `packages/frontend-plugin-api/src/apis/system/ApiRef.ts`

### C064

- **Signature:** `packages/frontend-internal/src/index.ts > packages/frontend-internal/src/wiring/index.ts > packages/frontend-internal/src/wiring/InternalFrontendPlugin.ts > packages/frontend-plugin-api/src/index.ts > packages/frontend-plugin-api/src/analytics/index.ts > packages/frontend-plugin-api/src/analytics/useAnalytics.tsx > packages/frontend-plugin-api/src/analytics/Tracker.ts > packages/frontend-plugin-api/src/apis/index.ts > packages/frontend-plugin-api/src/apis/definitions/index.ts > packages/frontend-plugin-api/src/apis/definitions/AlertApi.ts > packages/frontend-plugin-api/src/apis/system/index.ts > packages/frontend-plugin-api/src/apis/system/ApiRef.ts`
- **Finding:** G1
- **Owner:** @backstage/framework-maintainers
- **Owner source:** CODEOWNERS:/packages
- **Modules:** `packages/frontend-internal`, `packages/frontend-plugin-api`
- **Proposed contract boundary:** dependency inversion
- **Remediation status:** pending
- **Cycle path:**
  - `packages/frontend-internal/src/index.ts`
  - `packages/frontend-internal/src/wiring/index.ts`
  - `packages/frontend-internal/src/wiring/InternalFrontendPlugin.ts`
  - `packages/frontend-plugin-api/src/index.ts`
  - `packages/frontend-plugin-api/src/analytics/index.ts`
  - `packages/frontend-plugin-api/src/analytics/useAnalytics.tsx`
  - `packages/frontend-plugin-api/src/analytics/Tracker.ts`
  - `packages/frontend-plugin-api/src/apis/index.ts`
  - `packages/frontend-plugin-api/src/apis/definitions/index.ts`
  - `packages/frontend-plugin-api/src/apis/definitions/AlertApi.ts`
  - `packages/frontend-plugin-api/src/apis/system/index.ts`
  - `packages/frontend-plugin-api/src/apis/system/ApiRef.ts`

### C065

- **Signature:** `packages/frontend-internal/src/index.ts > packages/frontend-internal/src/wiring/index.ts > packages/frontend-internal/src/wiring/InternalSwappableComponentRef.ts > packages/frontend-plugin-api/src/index.ts > packages/frontend-plugin-api/src/analytics/index.ts > packages/frontend-plugin-api/src/analytics/useAnalytics.tsx > packages/frontend-plugin-api/src/analytics/Tracker.ts > packages/frontend-plugin-api/src/apis/index.ts > packages/frontend-plugin-api/src/apis/definitions/index.ts > packages/frontend-plugin-api/src/apis/definitions/AlertApi.ts > packages/frontend-plugin-api/src/apis/system/index.ts > packages/frontend-plugin-api/src/apis/system/ApiRef.ts`
- **Finding:** G1
- **Owner:** @backstage/framework-maintainers
- **Owner source:** CODEOWNERS:/packages
- **Modules:** `packages/frontend-internal`, `packages/frontend-plugin-api`
- **Proposed contract boundary:** dependency inversion
- **Remediation status:** pending
- **Cycle path:**
  - `packages/frontend-internal/src/index.ts`
  - `packages/frontend-internal/src/wiring/index.ts`
  - `packages/frontend-internal/src/wiring/InternalSwappableComponentRef.ts`
  - `packages/frontend-plugin-api/src/index.ts`
  - `packages/frontend-plugin-api/src/analytics/index.ts`
  - `packages/frontend-plugin-api/src/analytics/useAnalytics.tsx`
  - `packages/frontend-plugin-api/src/analytics/Tracker.ts`
  - `packages/frontend-plugin-api/src/apis/index.ts`
  - `packages/frontend-plugin-api/src/apis/definitions/index.ts`
  - `packages/frontend-plugin-api/src/apis/definitions/AlertApi.ts`
  - `packages/frontend-plugin-api/src/apis/system/index.ts`
  - `packages/frontend-plugin-api/src/apis/system/ApiRef.ts`

### C066

- **Signature:** `packages/frontend-internal/src/index.ts > packages/frontend-internal/src/wiring/index.ts > packages/frontend-internal/src/wiring/createExtensionDataContainer.ts > packages/frontend-plugin-api/src/index.ts > packages/frontend-plugin-api/src/analytics/index.ts > packages/frontend-plugin-api/src/analytics/useAnalytics.tsx > packages/frontend-plugin-api/src/analytics/Tracker.ts > packages/frontend-plugin-api/src/apis/index.ts > packages/frontend-plugin-api/src/apis/definitions/index.ts > packages/frontend-plugin-api/src/apis/definitions/AlertApi.ts > packages/frontend-plugin-api/src/apis/system/index.ts > packages/frontend-plugin-api/src/apis/system/ApiRef.ts`
- **Finding:** G1
- **Owner:** @backstage/framework-maintainers
- **Owner source:** CODEOWNERS:/packages
- **Modules:** `packages/frontend-internal`, `packages/frontend-plugin-api`
- **Proposed contract boundary:** dependency inversion
- **Remediation status:** pending
- **Cycle path:**
  - `packages/frontend-internal/src/index.ts`
  - `packages/frontend-internal/src/wiring/index.ts`
  - `packages/frontend-internal/src/wiring/createExtensionDataContainer.ts`
  - `packages/frontend-plugin-api/src/index.ts`
  - `packages/frontend-plugin-api/src/analytics/index.ts`
  - `packages/frontend-plugin-api/src/analytics/useAnalytics.tsx`
  - `packages/frontend-plugin-api/src/analytics/Tracker.ts`
  - `packages/frontend-plugin-api/src/apis/index.ts`
  - `packages/frontend-plugin-api/src/apis/definitions/index.ts`
  - `packages/frontend-plugin-api/src/apis/definitions/AlertApi.ts`
  - `packages/frontend-plugin-api/src/apis/system/index.ts`
  - `packages/frontend-plugin-api/src/apis/system/ApiRef.ts`

### C067

- **Signature:** `packages/integration/src/azureBlobStorage/DefaultAzureCredentialsProvider.ts > packages/integration/src/registry.ts > packages/integration/src/azureBlobStorage/index.ts`
- **Finding:** G1
- **Owner:** @backstage/framework-maintainers
- **Owner source:** CODEOWNERS:/packages
- **Modules:** `packages/integration`
- **Proposed contract boundary:** import restructuring
- **Remediation status:** pending
- **Cycle path:**
  - `packages/integration/src/azureBlobStorage/DefaultAzureCredentialsProvider.ts`
  - `packages/integration/src/registry.ts`
  - `packages/integration/src/azureBlobStorage/index.ts`

### C068

- **Signature:** `packages/cli-internal/src/InternalCliModule.ts > packages/cli-node/src/index.ts > packages/cli-node/src/cli-module/index.ts > packages/cli-node/src/cli-module/createCliModule.ts > packages/cli-internal/src/index.ts`
- **Finding:** G1
- **Owner:** @backstage/tooling-maintainers
- **Owner source:** CODEOWNERS:/packages/cli-node
- **Modules:** `packages/cli-internal`, `packages/cli-node`
- **Proposed contract boundary:** dependency inversion
- **Remediation status:** pending
- **Cycle path:**
  - `packages/cli-internal/src/InternalCliModule.ts`
  - `packages/cli-node/src/index.ts`
  - `packages/cli-node/src/cli-module/index.ts`
  - `packages/cli-node/src/cli-module/createCliModule.ts`
  - `packages/cli-internal/src/index.ts`

### C069

- **Signature:** `packages/cli-internal/src/InternalCommandNode.ts > packages/cli-node/src/index.ts > packages/cli-node/src/cli-module/index.ts > packages/cli-node/src/cli-module/createCliModule.ts > packages/cli-internal/src/index.ts`
- **Finding:** G1
- **Owner:** @backstage/tooling-maintainers
- **Owner source:** CODEOWNERS:/packages/cli-node
- **Modules:** `packages/cli-internal`, `packages/cli-node`
- **Proposed contract boundary:** dependency inversion
- **Remediation status:** pending
- **Cycle path:**
  - `packages/cli-internal/src/InternalCommandNode.ts`
  - `packages/cli-node/src/index.ts`
  - `packages/cli-node/src/cli-module/index.ts`
  - `packages/cli-node/src/cli-module/createCliModule.ts`
  - `packages/cli-internal/src/index.ts`

### C070

- **Signature:** `packages/scaffolder-internal/src/index.ts > packages/scaffolder-internal/src/wiring/index.ts > packages/scaffolder-internal/src/wiring/InternalFormDecorator.ts > plugins/scaffolder-react/src/alpha.ts > plugins/scaffolder-react/src/next/index.ts > plugins/scaffolder-react/src/next/blueprints/index.ts > plugins/scaffolder-react/src/next/blueprints/FormDecoratorBlueprint.tsx > plugins/scaffolder-react/src/next/extensions/index.ts > plugins/scaffolder-react/src/next/extensions/createScaffolderFormDecorator.ts`
- **Finding:** G1
- **Owner:** @backstage/framework-maintainers
- **Owner source:** CODEOWNERS:/packages
- **Modules:** `packages/scaffolder-internal`, `plugins/scaffolder-react`
- **Proposed contract boundary:** dependency inversion
- **Remediation status:** pending
- **Cycle path:**
  - `packages/scaffolder-internal/src/index.ts`
  - `packages/scaffolder-internal/src/wiring/index.ts`
  - `packages/scaffolder-internal/src/wiring/InternalFormDecorator.ts`
  - `plugins/scaffolder-react/src/alpha.ts`
  - `plugins/scaffolder-react/src/next/index.ts`
  - `plugins/scaffolder-react/src/next/blueprints/index.ts`
  - `plugins/scaffolder-react/src/next/blueprints/FormDecoratorBlueprint.tsx`
  - `plugins/scaffolder-react/src/next/extensions/index.ts`
  - `plugins/scaffolder-react/src/next/extensions/createScaffolderFormDecorator.ts`

### C071

- **Signature:** `packages/scaffolder-internal/src/index.ts > packages/scaffolder-internal/src/wiring/index.ts > packages/scaffolder-internal/src/wiring/InternalFormField.ts > plugins/scaffolder-react/src/alpha.ts > plugins/scaffolder-react/src/next/index.ts > plugins/scaffolder-react/src/next/blueprints/index.ts > plugins/scaffolder-react/src/next/blueprints/FormDecoratorBlueprint.tsx > plugins/scaffolder-react/src/next/extensions/index.ts > plugins/scaffolder-react/src/next/extensions/createScaffolderFormDecorator.ts`
- **Finding:** G1
- **Owner:** @backstage/framework-maintainers
- **Owner source:** CODEOWNERS:/packages
- **Modules:** `packages/scaffolder-internal`, `plugins/scaffolder-react`
- **Proposed contract boundary:** dependency inversion
- **Remediation status:** pending
- **Cycle path:**
  - `packages/scaffolder-internal/src/index.ts`
  - `packages/scaffolder-internal/src/wiring/index.ts`
  - `packages/scaffolder-internal/src/wiring/InternalFormField.ts`
  - `plugins/scaffolder-react/src/alpha.ts`
  - `plugins/scaffolder-react/src/next/index.ts`
  - `plugins/scaffolder-react/src/next/blueprints/index.ts`
  - `plugins/scaffolder-react/src/next/blueprints/FormDecoratorBlueprint.tsx`
  - `plugins/scaffolder-react/src/next/extensions/index.ts`
  - `plugins/scaffolder-react/src/next/extensions/createScaffolderFormDecorator.ts`

### C072

- **Signature:** `plugins/scaffolder-react/src/next/components/Stepper/createAsyncValidators.ts > plugins/scaffolder-react/src/next/components/Stepper/utils.ts`
- **Finding:** G1
- **Owner:** @backstage/scaffolder-maintainers
- **Owner source:** CODEOWNERS:/plugins/scaffolder-react
- **Modules:** `plugins/scaffolder-react`
- **Proposed contract boundary:** import restructuring
- **Remediation status:** pending
- **Cycle path:**
  - `plugins/scaffolder-react/src/next/components/Stepper/createAsyncValidators.ts`
  - `plugins/scaffolder-react/src/next/components/Stepper/utils.ts`

### C073

- **Signature:** `plugins/catalog/src/apis/EntityPresentationApi/DefaultEntityPresentationApi.ts > plugins/catalog/src/apis/EntityPresentationApi/defaults.tsx`
- **Finding:** G1
- **Owner:** @backstage/catalog-maintainers
- **Owner source:** CODEOWNERS:/plugins/catalog-react
- **Modules:** `plugins/catalog`
- **Proposed contract boundary:** import restructuring
- **Remediation status:** pending
- **Cycle path:**
  - `plugins/catalog/src/apis/EntityPresentationApi/DefaultEntityPresentationApi.ts`
  - `plugins/catalog/src/apis/EntityPresentationApi/defaults.tsx`

### C074

- **Signature:** `packages/core-compat-api/src/collectEntityPageContents.ts > plugins/catalog-react/src/alpha/index.ts > plugins/catalog-react/src/alpha/converters/index.ts > plugins/catalog-react/src/alpha/converters/convertLegacyEntityCardExtension.tsx > packages/core-compat-api/src/index.ts > packages/core-compat-api/src/convertLegacyApp.ts > packages/core-compat-api/src/collectLegacyRoutes.tsx`
- **Finding:** G1
- **Owner:** @backstage/catalog-maintainers
- **Owner source:** CODEOWNERS:/plugins/catalog-react
- **Modules:** `packages/core-compat-api`, `plugins/catalog-react`
- **Proposed contract boundary:** dependency inversion
- **Remediation status:** pending
- **Cycle path:**
  - `packages/core-compat-api/src/collectEntityPageContents.ts`
  - `plugins/catalog-react/src/alpha/index.ts`
  - `plugins/catalog-react/src/alpha/converters/index.ts`
  - `plugins/catalog-react/src/alpha/converters/convertLegacyEntityCardExtension.tsx`
  - `packages/core-compat-api/src/index.ts`
  - `packages/core-compat-api/src/convertLegacyApp.ts`
  - `packages/core-compat-api/src/collectLegacyRoutes.tsx`

### C075

- **Signature:** `plugins/search-react/src/components/SearchFilter/SearchFilter.Autocomplete.tsx > plugins/search-react/src/components/SearchFilter/SearchFilter.tsx`
- **Finding:** G1
- **Owner:** @backstage/search-maintainers
- **Owner source:** CODEOWNERS:/plugins/search
- **Modules:** `plugins/search-react`
- **Proposed contract boundary:** import restructuring
- **Remediation status:** pending
- **Cycle path:**
  - `plugins/search-react/src/components/SearchFilter/SearchFilter.Autocomplete.tsx`
  - `plugins/search-react/src/components/SearchFilter/SearchFilter.tsx`

### C076

- **Signature:** `plugins/catalog-backend-module-github/src/lib/defaultTransformers.ts > plugins/catalog-backend-module-github/src/lib/github.ts`
- **Finding:** G1
- **Owner:** @backstage/catalog-maintainers
- **Owner source:** CODEOWNERS:/plugins/catalog-react
- **Modules:** `plugins/catalog-backend-module-github`
- **Proposed contract boundary:** import restructuring
- **Remediation status:** pending
- **Cycle path:**
  - `plugins/catalog-backend-module-github/src/lib/defaultTransformers.ts`
  - `plugins/catalog-backend-module-github/src/lib/github.ts`

### C077

- **Signature:** `plugins/catalog-backend-module-gitlab/src/lib/index.ts > plugins/catalog-backend-module-gitlab/src/providers/config.ts`
- **Finding:** G1
- **Owner:** @backstage/catalog-maintainers
- **Owner source:** CODEOWNERS:/plugins/catalog-react
- **Modules:** `plugins/catalog-backend-module-gitlab`
- **Proposed contract boundary:** import restructuring
- **Remediation status:** pending
- **Cycle path:**
  - `plugins/catalog-backend-module-gitlab/src/lib/index.ts`
  - `plugins/catalog-backend-module-gitlab/src/providers/config.ts`

### C078

- **Signature:** `plugins/catalog-import/src/alpha.tsx > plugins/catalog-import/src/components/DefaultImportPage/DefaultImportPage.tsx > plugins/catalog-import/src/components/ImportStepper/index.ts > plugins/catalog-import/src/components/ImportStepper/ImportStepper.tsx`
- **Finding:** G1
- **Owner:** @backstage/catalog-maintainers
- **Owner source:** CODEOWNERS:/plugins/catalog-react
- **Modules:** `plugins/catalog-import`
- **Proposed contract boundary:** import restructuring
- **Remediation status:** pending
- **Cycle path:**
  - `plugins/catalog-import/src/alpha.tsx`
  - `plugins/catalog-import/src/components/DefaultImportPage/DefaultImportPage.tsx`
  - `plugins/catalog-import/src/components/ImportStepper/index.ts`
  - `plugins/catalog-import/src/components/ImportStepper/ImportStepper.tsx`

### C079

- **Signature:** `plugins/catalog-import/src/alpha.tsx > plugins/catalog-import/src/components/DefaultImportPage/DefaultImportPage.tsx > plugins/catalog-import/src/components/ImportStepper/index.ts > plugins/catalog-import/src/components/ImportStepper/ImportStepper.tsx > plugins/catalog-import/src/components/ImportStepper/defaults.tsx`
- **Finding:** G1
- **Owner:** @backstage/catalog-maintainers
- **Owner source:** CODEOWNERS:/plugins/catalog-react
- **Modules:** `plugins/catalog-import`
- **Proposed contract boundary:** import restructuring
- **Remediation status:** pending
- **Cycle path:**
  - `plugins/catalog-import/src/alpha.tsx`
  - `plugins/catalog-import/src/components/DefaultImportPage/DefaultImportPage.tsx`
  - `plugins/catalog-import/src/components/ImportStepper/index.ts`
  - `plugins/catalog-import/src/components/ImportStepper/ImportStepper.tsx`
  - `plugins/catalog-import/src/components/ImportStepper/defaults.tsx`

### C080

- **Signature:** `plugins/notifications-node/src/service/DefaultNotificationService.ts > plugins/notifications-node/src/service/NotificationService.ts`
- **Finding:** G1
- **Owner:** @backstage/notifications-maintainers
- **Owner source:** CODEOWNERS:/plugins/notifications-node
- **Modules:** `plugins/notifications-node`
- **Proposed contract boundary:** import restructuring
- **Remediation status:** pending
- **Cycle path:**
  - `plugins/notifications-node/src/service/DefaultNotificationService.ts`
  - `plugins/notifications-node/src/service/NotificationService.ts`

### C081

- **Signature:** `plugins/scaffolder-node/src/actions/createTemplateAction.ts > plugins/scaffolder-node/src/actions/types.ts > plugins/scaffolder-node/src/alpha/index.ts > plugins/scaffolder-node/src/index.ts > plugins/scaffolder-node/src/actions/index.ts`
- **Finding:** G1
- **Owner:** @backstage/scaffolder-maintainers
- **Owner source:** CODEOWNERS:/plugins/scaffolder-react
- **Modules:** `plugins/scaffolder-node`
- **Proposed contract boundary:** import restructuring
- **Remediation status:** pending
- **Cycle path:**
  - `plugins/scaffolder-node/src/actions/createTemplateAction.ts`
  - `plugins/scaffolder-node/src/actions/types.ts`
  - `plugins/scaffolder-node/src/alpha/index.ts`
  - `plugins/scaffolder-node/src/index.ts`
  - `plugins/scaffolder-node/src/actions/index.ts`

### C082

- **Signature:** `plugins/scaffolder-node/src/alpha/index.ts > plugins/scaffolder-node/src/tasks/alpha.ts`
- **Finding:** G1
- **Owner:** @backstage/scaffolder-maintainers
- **Owner source:** CODEOWNERS:/plugins/scaffolder-react
- **Modules:** `plugins/scaffolder-node`
- **Proposed contract boundary:** import restructuring
- **Remediation status:** pending
- **Cycle path:**
  - `plugins/scaffolder-node/src/alpha/index.ts`
  - `plugins/scaffolder-node/src/tasks/alpha.ts`

### C083

- **Signature:** `plugins/scaffolder-node/src/actions/createTemplateAction.ts > plugins/scaffolder-node/src/actions/util.ts`
- **Finding:** G1
- **Owner:** @backstage/scaffolder-maintainers
- **Owner source:** CODEOWNERS:/plugins/scaffolder-react
- **Modules:** `plugins/scaffolder-node`
- **Proposed contract boundary:** import restructuring
- **Remediation status:** pending
- **Cycle path:**
  - `plugins/scaffolder-node/src/actions/createTemplateAction.ts`
  - `plugins/scaffolder-node/src/actions/util.ts`

### C084

- **Signature:** `docs-ui/src/components/CodeBlock/client.tsx > docs-ui/src/components/CodeBlock/index.tsx`
- **Finding:** G1
- **Owner:** @backstage/maintainers
- **Owner source:** CODEOWNERS:*
- **Modules:** 
- **Proposed contract boundary:** import restructuring
- **Remediation status:** pending
- **Cycle path:**
  - `docs-ui/src/components/CodeBlock/client.tsx`
  - `docs-ui/src/components/CodeBlock/index.tsx`

### C085

- **Signature:** `plugins/search/src/components/HomePageComponent/HomePageSearchBar.tsx > plugins/search/src/components/util.ts > plugins/search/src/plugin.ts > plugins/search/src/components/HomePageComponent/index.ts`
- **Finding:** G1
- **Owner:** @backstage/search-maintainers
- **Owner source:** CODEOWNERS:/plugins/search
- **Modules:** `plugins/search`
- **Proposed contract boundary:** import restructuring
- **Remediation status:** pending
- **Cycle path:**
  - `plugins/search/src/components/HomePageComponent/HomePageSearchBar.tsx`
  - `plugins/search/src/components/util.ts`
  - `plugins/search/src/plugin.ts`
  - `plugins/search/src/components/HomePageComponent/index.ts`

### C086

- **Signature:** `plugins/search/src/components/SearchModal/SearchModal.tsx > plugins/search/src/plugin.ts > plugins/search/src/components/SidebarSearchModal/index.ts > plugins/search/src/components/SidebarSearchModal/SidebarSearchModal.tsx > plugins/search/src/components/SearchModal/index.tsx`
- **Finding:** G1
- **Owner:** @backstage/search-maintainers
- **Owner source:** CODEOWNERS:/plugins/search
- **Modules:** `plugins/search`
- **Proposed contract boundary:** import restructuring
- **Remediation status:** pending
- **Cycle path:**
  - `plugins/search/src/components/SearchModal/SearchModal.tsx`
  - `plugins/search/src/plugin.ts`
  - `plugins/search/src/components/SidebarSearchModal/index.ts`
  - `plugins/search/src/components/SidebarSearchModal/SidebarSearchModal.tsx`
  - `plugins/search/src/components/SearchModal/index.tsx`

### C087

- **Signature:** `plugins/techdocs/src/EntityPageDocs.tsx > plugins/techdocs/src/plugin.ts > plugins/techdocs/src/Router.tsx`
- **Finding:** G1
- **Owner:** @backstage/techdocs-maintainers
- **Owner source:** CODEOWNERS:/plugins/techdocs
- **Modules:** `plugins/techdocs`
- **Proposed contract boundary:** import restructuring
- **Remediation status:** pending
- **Cycle path:**
  - `plugins/techdocs/src/EntityPageDocs.tsx`
  - `plugins/techdocs/src/plugin.ts`
  - `plugins/techdocs/src/Router.tsx`

### C088

- **Signature:** `plugins/techdocs/src/home/components/DefaultTechDocsHome.tsx > plugins/techdocs/src/home/components/TechDocsIndexPage.tsx`
- **Finding:** G1
- **Owner:** @backstage/techdocs-maintainers
- **Owner source:** CODEOWNERS:/plugins/techdocs
- **Modules:** `plugins/techdocs`
- **Proposed contract boundary:** import restructuring
- **Remediation status:** pending
- **Cycle path:**
  - `plugins/techdocs/src/home/components/DefaultTechDocsHome.tsx`
  - `plugins/techdocs/src/home/components/TechDocsIndexPage.tsx`

### C089

- **Signature:** `plugins/techdocs-module-addons-contrib/src/ReportIssue/ReportIssue.tsx > plugins/techdocs-module-addons-contrib/src/ReportIssue/ReportIssueContent.tsx`
- **Finding:** G1
- **Owner:** @backstage/techdocs-maintainers
- **Owner source:** CODEOWNERS:/plugins/techdocs
- **Modules:** `plugins/techdocs-module-addons-contrib`
- **Proposed contract boundary:** import restructuring
- **Remediation status:** pending
- **Cycle path:**
  - `plugins/techdocs-module-addons-contrib/src/ReportIssue/ReportIssue.tsx`
  - `plugins/techdocs-module-addons-contrib/src/ReportIssue/ReportIssueContent.tsx`

### C090

- **Signature:** `plugins/devtools/src/components/DefaultDevToolsPage/DefaultDevToolsPage.tsx > plugins/devtools/src/components/DevToolsPage/index.ts > plugins/devtools/src/components/DevToolsPage/DevToolsPage.tsx > plugins/devtools/src/components/DefaultDevToolsPage/index.ts`
- **Finding:** G1
- **Owner:** @backstage/maintainers
- **Owner source:** CODEOWNERS:*
- **Modules:** `plugins/devtools`
- **Proposed contract boundary:** import restructuring
- **Remediation status:** pending
- **Cycle path:**
  - `plugins/devtools/src/components/DefaultDevToolsPage/DefaultDevToolsPage.tsx`
  - `plugins/devtools/src/components/DevToolsPage/index.ts`
  - `plugins/devtools/src/components/DevToolsPage/DevToolsPage.tsx`
  - `plugins/devtools/src/components/DefaultDevToolsPage/index.ts`

### C091

- **Signature:** `plugins/home/src/api/VisitsApi.ts > plugins/home/src/api/VisitsStorageApi.ts`
- **Finding:** G1
- **Owner:** @backstage/home-maintainers
- **Owner source:** CODEOWNERS:/plugins/home
- **Modules:** `plugins/home`
- **Proposed contract boundary:** import restructuring
- **Remediation status:** pending
- **Cycle path:**
  - `plugins/home/src/api/VisitsApi.ts`
  - `plugins/home/src/api/VisitsStorageApi.ts`

### C092

- **Signature:** `plugins/home/src/homePageComponents/VisitedByType/Content.tsx > plugins/home/src/homePageComponents/VisitedByType/Context.tsx`
- **Finding:** G1
- **Owner:** @backstage/home-maintainers
- **Owner source:** CODEOWNERS:/plugins/home
- **Modules:** `plugins/home`
- **Proposed contract boundary:** import restructuring
- **Remediation status:** pending
- **Cycle path:**
  - `plugins/home/src/homePageComponents/VisitedByType/Content.tsx`
  - `plugins/home/src/homePageComponents/VisitedByType/Context.tsx`

### C093

- **Signature:** `plugins/home/src/homePageComponents/VisitedByType/Content.tsx > plugins/home/src/homePageComponents/VisitedByType/VisitedByType.tsx > plugins/home/src/homePageComponents/VisitedByType/Context.tsx`
- **Finding:** G1
- **Owner:** @backstage/home-maintainers
- **Owner source:** CODEOWNERS:/plugins/home
- **Modules:** `plugins/home`
- **Proposed contract boundary:** import restructuring
- **Remediation status:** pending
- **Cycle path:**
  - `plugins/home/src/homePageComponents/VisitedByType/Content.tsx`
  - `plugins/home/src/homePageComponents/VisitedByType/VisitedByType.tsx`
  - `plugins/home/src/homePageComponents/VisitedByType/Context.tsx`

### C094

- **Signature:** `packages/backend-dynamic-feature-service/src/features/features.ts > packages/backend-dynamic-feature-service/src/schemas/index.ts > packages/backend-dynamic-feature-service/src/schemas/frontend.ts > packages/backend-dynamic-feature-service/src/schemas/schemas.ts > packages/backend-dynamic-feature-service/src/features/index.ts`
- **Finding:** G1
- **Owner:** @backstage/framework-maintainers
- **Owner source:** CODEOWNERS:/packages
- **Modules:** `packages/backend-dynamic-feature-service`
- **Proposed contract boundary:** import restructuring
- **Remediation status:** pending
- **Cycle path:**
  - `packages/backend-dynamic-feature-service/src/features/features.ts`
  - `packages/backend-dynamic-feature-service/src/schemas/index.ts`
  - `packages/backend-dynamic-feature-service/src/schemas/frontend.ts`
  - `packages/backend-dynamic-feature-service/src/schemas/schemas.ts`
  - `packages/backend-dynamic-feature-service/src/features/index.ts`

### C095

- **Signature:** `packages/backend-dynamic-feature-service/src/server/frontendRemotesServer.ts > packages/backend-dynamic-feature-service/src/server/router.ts`
- **Finding:** G1
- **Owner:** @backstage/framework-maintainers
- **Owner source:** CODEOWNERS:/packages
- **Modules:** `packages/backend-dynamic-feature-service`
- **Proposed contract boundary:** import restructuring
- **Remediation status:** pending
- **Cycle path:**
  - `packages/backend-dynamic-feature-service/src/server/frontendRemotesServer.ts`
  - `packages/backend-dynamic-feature-service/src/server/router.ts`

### C096

- **Signature:** `plugins/auth-backend/src/identity/TokenFactory.ts > plugins/auth-backend/src/identity/issueUserToken.ts`
- **Finding:** G1
- **Owner:** @backstage/auth-maintainers
- **Owner source:** CODEOWNERS:/plugins/auth
- **Modules:** `plugins/auth-backend`
- **Proposed contract boundary:** import restructuring
- **Remediation status:** pending
- **Cycle path:**
  - `plugins/auth-backend/src/identity/TokenFactory.ts`
  - `plugins/auth-backend/src/identity/issueUserToken.ts`

### C097

- **Signature:** `packages/cli-node/src/pacman/PackageManager.ts > packages/cli-node/src/pacman/yarn/index.ts > packages/cli-node/src/pacman/yarn/Yarn.ts`
- **Finding:** G1
- **Owner:** @backstage/tooling-maintainers
- **Owner source:** CODEOWNERS:/packages/cli-node
- **Modules:** `packages/cli-node`
- **Proposed contract boundary:** import restructuring
- **Remediation status:** pending
- **Cycle path:**
  - `packages/cli-node/src/pacman/PackageManager.ts`
  - `packages/cli-node/src/pacman/yarn/index.ts`
  - `packages/cli-node/src/pacman/yarn/Yarn.ts`

### C098

- **Signature:** `plugins/search-backend-module-pg/src/PgSearchEngine/PgSearchEngine.ts > plugins/search-backend-module-pg/src/PgSearchEngine/PgSearchEngineIndexer.ts > plugins/search-backend-module-pg/src/database/index.ts > plugins/search-backend-module-pg/src/database/DatabaseDocumentStore.ts > plugins/search-backend-module-pg/src/database/types.ts > plugins/search-backend-module-pg/src/PgSearchEngine/index.ts`
- **Finding:** G1
- **Owner:** @backstage/search-maintainers
- **Owner source:** CODEOWNERS:/plugins/search
- **Modules:** `plugins/search-backend-module-pg`
- **Proposed contract boundary:** import restructuring
- **Remediation status:** pending
- **Cycle path:**
  - `plugins/search-backend-module-pg/src/PgSearchEngine/PgSearchEngine.ts`
  - `plugins/search-backend-module-pg/src/PgSearchEngine/PgSearchEngineIndexer.ts`
  - `plugins/search-backend-module-pg/src/database/index.ts`
  - `plugins/search-backend-module-pg/src/database/DatabaseDocumentStore.ts`
  - `plugins/search-backend-module-pg/src/database/types.ts`
  - `plugins/search-backend-module-pg/src/PgSearchEngine/index.ts`

### C099

- **Signature:** `plugins/catalog-backend-module-bitbucket-server/src/lib/BitbucketServerClient.ts > plugins/catalog-backend-module-bitbucket-server/src/lib/index.ts`
- **Finding:** G1
- **Owner:** @backstage/catalog-maintainers
- **Owner source:** CODEOWNERS:/plugins/catalog-react
- **Modules:** `plugins/catalog-backend-module-bitbucket-server`
- **Proposed contract boundary:** import restructuring
- **Remediation status:** pending
- **Cycle path:**
  - `plugins/catalog-backend-module-bitbucket-server/src/lib/BitbucketServerClient.ts`
  - `plugins/catalog-backend-module-bitbucket-server/src/lib/index.ts`

### C100

- **Signature:** `dist-types/packages/frontend-plugin-api/src/apis/definitions/TranslationApi.d.ts > dist-types/packages/frontend-plugin-api/src/translation/index.d.ts > dist-types/packages/frontend-plugin-api/src/translation/TranslationMessages.d.ts > dist-types/packages/frontend-plugin-api/src/translation/TranslationRef.d.ts`
- **Finding:** G1
- **Owner:** @backstage/framework-maintainers
- **Owner source:** CODEOWNERS:/packages
- **Modules:** 
- **Proposed contract boundary:** import restructuring (dist-types echo)
- **Remediation status:** pending
- **Cycle path:**
  - `dist-types/packages/frontend-plugin-api/src/apis/definitions/TranslationApi.d.ts`
  - `dist-types/packages/frontend-plugin-api/src/translation/index.d.ts`
  - `dist-types/packages/frontend-plugin-api/src/translation/TranslationMessages.d.ts`
  - `dist-types/packages/frontend-plugin-api/src/translation/TranslationRef.d.ts`

### C101

- **Signature:** `dist-types/packages/frontend-plugin-api/src/apis/definitions/TranslationApi.d.ts > dist-types/packages/frontend-plugin-api/src/translation/index.d.ts > dist-types/packages/frontend-plugin-api/src/translation/TranslationRef.d.ts`
- **Finding:** G1
- **Owner:** @backstage/framework-maintainers
- **Owner source:** CODEOWNERS:/packages
- **Modules:** 
- **Proposed contract boundary:** import restructuring (dist-types echo)
- **Remediation status:** pending
- **Cycle path:**
  - `dist-types/packages/frontend-plugin-api/src/apis/definitions/TranslationApi.d.ts`
  - `dist-types/packages/frontend-plugin-api/src/translation/index.d.ts`
  - `dist-types/packages/frontend-plugin-api/src/translation/TranslationRef.d.ts`

### C102

- **Signature:** `dist-types/packages/frontend-plugin-api/src/apis/definitions/TranslationApi.d.ts > dist-types/packages/frontend-plugin-api/src/translation/index.d.ts > dist-types/packages/frontend-plugin-api/src/translation/TranslationResource.d.ts > dist-types/packages/frontend-plugin-api/src/translation/TranslationRef.d.ts`
- **Finding:** G1
- **Owner:** @backstage/framework-maintainers
- **Owner source:** CODEOWNERS:/packages
- **Modules:** 
- **Proposed contract boundary:** import restructuring (dist-types echo)
- **Remediation status:** pending
- **Cycle path:**
  - `dist-types/packages/frontend-plugin-api/src/apis/definitions/TranslationApi.d.ts`
  - `dist-types/packages/frontend-plugin-api/src/translation/index.d.ts`
  - `dist-types/packages/frontend-plugin-api/src/translation/TranslationResource.d.ts`
  - `dist-types/packages/frontend-plugin-api/src/translation/TranslationRef.d.ts`

### C103

- **Signature:** `dist-types/packages/frontend-plugin-api/src/apis/definitions/TranslationApi.d.ts > dist-types/packages/frontend-plugin-api/src/translation/index.d.ts > dist-types/packages/frontend-plugin-api/src/translation/useTranslationRef.d.ts`
- **Finding:** G1
- **Owner:** @backstage/framework-maintainers
- **Owner source:** CODEOWNERS:/packages
- **Modules:** 
- **Proposed contract boundary:** import restructuring (dist-types echo)
- **Remediation status:** pending
- **Cycle path:**
  - `dist-types/packages/frontend-plugin-api/src/apis/definitions/TranslationApi.d.ts`
  - `dist-types/packages/frontend-plugin-api/src/translation/index.d.ts`
  - `dist-types/packages/frontend-plugin-api/src/translation/useTranslationRef.d.ts`

### C104

- **Signature:** `dist-types/packages/frontend-plugin-api/src/apis/definitions/TranslationApi.d.ts > dist-types/packages/frontend-plugin-api/src/translation/index.d.ts > dist-types/packages/frontend-plugin-api/src/translation/useTranslationRef.d.ts > dist-types/packages/frontend-plugin-api/src/translation/TranslationRef.d.ts`
- **Finding:** G1
- **Owner:** @backstage/framework-maintainers
- **Owner source:** CODEOWNERS:/packages
- **Modules:** 
- **Proposed contract boundary:** import restructuring (dist-types echo)
- **Remediation status:** pending
- **Cycle path:**
  - `dist-types/packages/frontend-plugin-api/src/apis/definitions/TranslationApi.d.ts`
  - `dist-types/packages/frontend-plugin-api/src/translation/index.d.ts`
  - `dist-types/packages/frontend-plugin-api/src/translation/useTranslationRef.d.ts`
  - `dist-types/packages/frontend-plugin-api/src/translation/TranslationRef.d.ts`

### C105

- **Signature:** `dist-types/packages/frontend-plugin-api/src/apis/definitions/AppTreeApi.d.ts > dist-types/packages/frontend-plugin-api/src/wiring/index.d.ts > dist-types/packages/frontend-plugin-api/src/wiring/createExtension.d.ts > dist-types/packages/frontend-plugin-api/src/apis/index.d.ts > dist-types/packages/frontend-plugin-api/src/apis/definitions/index.d.ts`
- **Finding:** G1
- **Owner:** @backstage/framework-maintainers
- **Owner source:** CODEOWNERS:/packages
- **Modules:** 
- **Proposed contract boundary:** import restructuring (dist-types echo)
- **Remediation status:** pending
- **Cycle path:**
  - `dist-types/packages/frontend-plugin-api/src/apis/definitions/AppTreeApi.d.ts`
  - `dist-types/packages/frontend-plugin-api/src/wiring/index.d.ts`
  - `dist-types/packages/frontend-plugin-api/src/wiring/createExtension.d.ts`
  - `dist-types/packages/frontend-plugin-api/src/apis/index.d.ts`
  - `dist-types/packages/frontend-plugin-api/src/apis/definitions/index.d.ts`

### C106

- **Signature:** `dist-types/packages/frontend-plugin-api/src/apis/definitions/AppTreeApi.d.ts > dist-types/packages/frontend-plugin-api/src/wiring/index.d.ts > dist-types/packages/frontend-plugin-api/src/wiring/createExtensionBlueprint.d.ts > dist-types/packages/frontend-plugin-api/src/apis/index.d.ts > dist-types/packages/frontend-plugin-api/src/apis/definitions/index.d.ts`
- **Finding:** G1
- **Owner:** @backstage/framework-maintainers
- **Owner source:** CODEOWNERS:/packages
- **Modules:** 
- **Proposed contract boundary:** import restructuring (dist-types echo)
- **Remediation status:** pending
- **Cycle path:**
  - `dist-types/packages/frontend-plugin-api/src/apis/definitions/AppTreeApi.d.ts`
  - `dist-types/packages/frontend-plugin-api/src/wiring/index.d.ts`
  - `dist-types/packages/frontend-plugin-api/src/wiring/createExtensionBlueprint.d.ts`
  - `dist-types/packages/frontend-plugin-api/src/apis/index.d.ts`
  - `dist-types/packages/frontend-plugin-api/src/apis/definitions/index.d.ts`

### C107

- **Signature:** `dist-types/packages/frontend-plugin-api/src/apis/definitions/AppTreeApi.d.ts > dist-types/packages/frontend-plugin-api/src/wiring/index.d.ts > dist-types/packages/frontend-plugin-api/src/wiring/createExtensionBlueprint.d.ts > dist-types/packages/frontend-plugin-api/src/wiring/createExtension.d.ts > dist-types/packages/frontend-plugin-api/src/apis/index.d.ts > dist-types/packages/frontend-plugin-api/src/apis/definitions/index.d.ts`
- **Finding:** G1
- **Owner:** @backstage/framework-maintainers
- **Owner source:** CODEOWNERS:/packages
- **Modules:** 
- **Proposed contract boundary:** import restructuring (dist-types echo)
- **Remediation status:** pending
- **Cycle path:**
  - `dist-types/packages/frontend-plugin-api/src/apis/definitions/AppTreeApi.d.ts`
  - `dist-types/packages/frontend-plugin-api/src/wiring/index.d.ts`
  - `dist-types/packages/frontend-plugin-api/src/wiring/createExtensionBlueprint.d.ts`
  - `dist-types/packages/frontend-plugin-api/src/wiring/createExtension.d.ts`
  - `dist-types/packages/frontend-plugin-api/src/apis/index.d.ts`
  - `dist-types/packages/frontend-plugin-api/src/apis/definitions/index.d.ts`

### C108

- **Signature:** `dist-types/packages/frontend-plugin-api/src/apis/definitions/AppTreeApi.d.ts > dist-types/packages/frontend-plugin-api/src/wiring/index.d.ts > dist-types/packages/frontend-plugin-api/src/wiring/createExtensionBlueprint.d.ts > dist-types/packages/frontend-plugin-api/src/wiring/types.d.ts > dist-types/packages/frontend-plugin-api/src/wiring/createExtension.d.ts > dist-types/packages/frontend-plugin-api/src/apis/index.d.ts > dist-types/packages/frontend-plugin-api/src/apis/definitions/index.d.ts`
- **Finding:** G1
- **Owner:** @backstage/framework-maintainers
- **Owner source:** CODEOWNERS:/packages
- **Modules:** 
- **Proposed contract boundary:** import restructuring (dist-types echo)
- **Remediation status:** pending
- **Cycle path:**
  - `dist-types/packages/frontend-plugin-api/src/apis/definitions/AppTreeApi.d.ts`
  - `dist-types/packages/frontend-plugin-api/src/wiring/index.d.ts`
  - `dist-types/packages/frontend-plugin-api/src/wiring/createExtensionBlueprint.d.ts`
  - `dist-types/packages/frontend-plugin-api/src/wiring/types.d.ts`
  - `dist-types/packages/frontend-plugin-api/src/wiring/createExtension.d.ts`
  - `dist-types/packages/frontend-plugin-api/src/apis/index.d.ts`
  - `dist-types/packages/frontend-plugin-api/src/apis/definitions/index.d.ts`

### C109

- **Signature:** `dist-types/packages/frontend-plugin-api/src/apis/definitions/AppTreeApi.d.ts > dist-types/packages/frontend-plugin-api/src/wiring/index.d.ts > dist-types/packages/frontend-plugin-api/src/wiring/createExtensionBlueprint.d.ts > dist-types/packages/frontend-plugin-api/src/wiring/types.d.ts > dist-types/packages/frontend-plugin-api/src/wiring/createFrontendModule.d.ts > dist-types/packages/frontend-plugin-api/src/wiring/createExtension.d.ts > dist-types/packages/frontend-plugin-api/src/apis/index.d.ts > dist-types/packages/frontend-plugin-api/src/apis/definitions/index.d.ts`
- **Finding:** G1
- **Owner:** @backstage/framework-maintainers
- **Owner source:** CODEOWNERS:/packages
- **Modules:** 
- **Proposed contract boundary:** import restructuring (dist-types echo)
- **Remediation status:** pending
- **Cycle path:**
  - `dist-types/packages/frontend-plugin-api/src/apis/definitions/AppTreeApi.d.ts`
  - `dist-types/packages/frontend-plugin-api/src/wiring/index.d.ts`
  - `dist-types/packages/frontend-plugin-api/src/wiring/createExtensionBlueprint.d.ts`
  - `dist-types/packages/frontend-plugin-api/src/wiring/types.d.ts`
  - `dist-types/packages/frontend-plugin-api/src/wiring/createFrontendModule.d.ts`
  - `dist-types/packages/frontend-plugin-api/src/wiring/createExtension.d.ts`
  - `dist-types/packages/frontend-plugin-api/src/apis/index.d.ts`
  - `dist-types/packages/frontend-plugin-api/src/apis/definitions/index.d.ts`

### C110

- **Signature:** `dist-types/packages/frontend-plugin-api/src/wiring/createFrontendModule.d.ts > dist-types/packages/frontend-plugin-api/src/wiring/types.d.ts`
- **Finding:** G1
- **Owner:** @backstage/framework-maintainers
- **Owner source:** CODEOWNERS:/packages
- **Modules:** 
- **Proposed contract boundary:** import restructuring (dist-types echo)
- **Remediation status:** pending
- **Cycle path:**
  - `dist-types/packages/frontend-plugin-api/src/wiring/createFrontendModule.d.ts`
  - `dist-types/packages/frontend-plugin-api/src/wiring/types.d.ts`

### C111

- **Signature:** `dist-types/packages/frontend-plugin-api/src/apis/definitions/AppTreeApi.d.ts > dist-types/packages/frontend-plugin-api/src/wiring/index.d.ts > dist-types/packages/frontend-plugin-api/src/wiring/createExtensionBlueprint.d.ts > dist-types/packages/frontend-plugin-api/src/wiring/types.d.ts > dist-types/packages/frontend-plugin-api/src/wiring/createFrontendPlugin.d.ts > dist-types/packages/frontend-plugin-api/src/routing/index.d.ts > dist-types/packages/frontend-plugin-api/src/routing/useRouteRef.d.ts > dist-types/packages/frontend-plugin-api/src/apis/index.d.ts > dist-types/packages/frontend-plugin-api/src/apis/definitions/index.d.ts`
- **Finding:** G1
- **Owner:** @backstage/framework-maintainers
- **Owner source:** CODEOWNERS:/packages
- **Modules:** 
- **Proposed contract boundary:** import restructuring (dist-types echo)
- **Remediation status:** pending
- **Cycle path:**
  - `dist-types/packages/frontend-plugin-api/src/apis/definitions/AppTreeApi.d.ts`
  - `dist-types/packages/frontend-plugin-api/src/wiring/index.d.ts`
  - `dist-types/packages/frontend-plugin-api/src/wiring/createExtensionBlueprint.d.ts`
  - `dist-types/packages/frontend-plugin-api/src/wiring/types.d.ts`
  - `dist-types/packages/frontend-plugin-api/src/wiring/createFrontendPlugin.d.ts`
  - `dist-types/packages/frontend-plugin-api/src/routing/index.d.ts`
  - `dist-types/packages/frontend-plugin-api/src/routing/useRouteRef.d.ts`
  - `dist-types/packages/frontend-plugin-api/src/apis/index.d.ts`
  - `dist-types/packages/frontend-plugin-api/src/apis/definitions/index.d.ts`

### C112

- **Signature:** `dist-types/packages/frontend-plugin-api/src/apis/definitions/AppTreeApi.d.ts > dist-types/packages/frontend-plugin-api/src/wiring/index.d.ts > dist-types/packages/frontend-plugin-api/src/wiring/createExtensionBlueprint.d.ts > dist-types/packages/frontend-plugin-api/src/wiring/types.d.ts > dist-types/packages/frontend-plugin-api/src/wiring/createFrontendPlugin.d.ts > dist-types/packages/frontend-plugin-api/src/wiring/MakeSortedExtensionsMap.d.ts > dist-types/packages/frontend-plugin-api/src/wiring/createExtension.d.ts > dist-types/packages/frontend-plugin-api/src/apis/index.d.ts > dist-types/packages/frontend-plugin-api/src/apis/definitions/index.d.ts`
- **Finding:** G1
- **Owner:** @backstage/framework-maintainers
- **Owner source:** CODEOWNERS:/packages
- **Modules:** 
- **Proposed contract boundary:** import restructuring (dist-types echo)
- **Remediation status:** pending
- **Cycle path:**
  - `dist-types/packages/frontend-plugin-api/src/apis/definitions/AppTreeApi.d.ts`
  - `dist-types/packages/frontend-plugin-api/src/wiring/index.d.ts`
  - `dist-types/packages/frontend-plugin-api/src/wiring/createExtensionBlueprint.d.ts`
  - `dist-types/packages/frontend-plugin-api/src/wiring/types.d.ts`
  - `dist-types/packages/frontend-plugin-api/src/wiring/createFrontendPlugin.d.ts`
  - `dist-types/packages/frontend-plugin-api/src/wiring/MakeSortedExtensionsMap.d.ts`
  - `dist-types/packages/frontend-plugin-api/src/wiring/createExtension.d.ts`
  - `dist-types/packages/frontend-plugin-api/src/apis/index.d.ts`
  - `dist-types/packages/frontend-plugin-api/src/apis/definitions/index.d.ts`

### C113

- **Signature:** `dist-types/packages/frontend-plugin-api/src/apis/definitions/AppTreeApi.d.ts > dist-types/packages/frontend-plugin-api/src/wiring/index.d.ts > dist-types/packages/frontend-plugin-api/src/wiring/createExtensionBlueprint.d.ts > dist-types/packages/frontend-plugin-api/src/wiring/types.d.ts > dist-types/packages/frontend-plugin-api/src/wiring/createFrontendPlugin.d.ts > dist-types/packages/frontend-plugin-api/src/wiring/MakeSortedExtensionsMap.d.ts > dist-types/packages/frontend-plugin-api/src/wiring/resolveExtensionDefinition.d.ts > dist-types/packages/frontend-plugin-api/src/wiring/createExtension.d.ts > dist-types/packages/frontend-plugin-api/src/apis/index.d.ts > dist-types/packages/frontend-plugin-api/src/apis/definitions/index.d.ts`
- **Finding:** G1
- **Owner:** @backstage/framework-maintainers
- **Owner source:** CODEOWNERS:/packages
- **Modules:** 
- **Proposed contract boundary:** import restructuring (dist-types echo)
- **Remediation status:** pending
- **Cycle path:**
  - `dist-types/packages/frontend-plugin-api/src/apis/definitions/AppTreeApi.d.ts`
  - `dist-types/packages/frontend-plugin-api/src/wiring/index.d.ts`
  - `dist-types/packages/frontend-plugin-api/src/wiring/createExtensionBlueprint.d.ts`
  - `dist-types/packages/frontend-plugin-api/src/wiring/types.d.ts`
  - `dist-types/packages/frontend-plugin-api/src/wiring/createFrontendPlugin.d.ts`
  - `dist-types/packages/frontend-plugin-api/src/wiring/MakeSortedExtensionsMap.d.ts`
  - `dist-types/packages/frontend-plugin-api/src/wiring/resolveExtensionDefinition.d.ts`
  - `dist-types/packages/frontend-plugin-api/src/wiring/createExtension.d.ts`
  - `dist-types/packages/frontend-plugin-api/src/apis/index.d.ts`
  - `dist-types/packages/frontend-plugin-api/src/apis/definitions/index.d.ts`

### C114

- **Signature:** `dist-types/packages/frontend-plugin-api/src/apis/definitions/AppTreeApi.d.ts > dist-types/packages/frontend-plugin-api/src/wiring/index.d.ts > dist-types/packages/frontend-plugin-api/src/wiring/createExtensionBlueprint.d.ts > dist-types/packages/frontend-plugin-api/src/wiring/types.d.ts > dist-types/packages/frontend-plugin-api/src/wiring/createFrontendPlugin.d.ts > dist-types/packages/frontend-plugin-api/src/wiring/createExtension.d.ts > dist-types/packages/frontend-plugin-api/src/apis/index.d.ts > dist-types/packages/frontend-plugin-api/src/apis/definitions/index.d.ts`
- **Finding:** G1
- **Owner:** @backstage/framework-maintainers
- **Owner source:** CODEOWNERS:/packages
- **Modules:** 
- **Proposed contract boundary:** import restructuring (dist-types echo)
- **Remediation status:** pending
- **Cycle path:**
  - `dist-types/packages/frontend-plugin-api/src/apis/definitions/AppTreeApi.d.ts`
  - `dist-types/packages/frontend-plugin-api/src/wiring/index.d.ts`
  - `dist-types/packages/frontend-plugin-api/src/wiring/createExtensionBlueprint.d.ts`
  - `dist-types/packages/frontend-plugin-api/src/wiring/types.d.ts`
  - `dist-types/packages/frontend-plugin-api/src/wiring/createFrontendPlugin.d.ts`
  - `dist-types/packages/frontend-plugin-api/src/wiring/createExtension.d.ts`
  - `dist-types/packages/frontend-plugin-api/src/apis/index.d.ts`
  - `dist-types/packages/frontend-plugin-api/src/apis/definitions/index.d.ts`

### C115

- **Signature:** `dist-types/packages/frontend-plugin-api/src/wiring/createFrontendPlugin.d.ts > dist-types/packages/frontend-plugin-api/src/wiring/types.d.ts`
- **Finding:** G1
- **Owner:** @backstage/framework-maintainers
- **Owner source:** CODEOWNERS:/packages
- **Modules:** 
- **Proposed contract boundary:** import restructuring (dist-types echo)
- **Remediation status:** pending
- **Cycle path:**
  - `dist-types/packages/frontend-plugin-api/src/wiring/createFrontendPlugin.d.ts`
  - `dist-types/packages/frontend-plugin-api/src/wiring/types.d.ts`

### C116

- **Signature:** `dist-types/packages/frontend-plugin-api/src/apis/definitions/AppTreeApi.d.ts > dist-types/packages/frontend-plugin-api/src/wiring/index.d.ts > dist-types/packages/frontend-plugin-api/src/wiring/createFrontendFeatureLoader.d.ts > dist-types/packages/frontend-plugin-api/src/apis/definitions/index.d.ts`
- **Finding:** G1
- **Owner:** @backstage/framework-maintainers
- **Owner source:** CODEOWNERS:/packages
- **Modules:** 
- **Proposed contract boundary:** import restructuring (dist-types echo)
- **Remediation status:** pending
- **Cycle path:**
  - `dist-types/packages/frontend-plugin-api/src/apis/definitions/AppTreeApi.d.ts`
  - `dist-types/packages/frontend-plugin-api/src/wiring/index.d.ts`
  - `dist-types/packages/frontend-plugin-api/src/wiring/createFrontendFeatureLoader.d.ts`
  - `dist-types/packages/frontend-plugin-api/src/apis/definitions/index.d.ts`

### C117

- **Signature:** `dist-types/packages/integration/src/azureBlobStorage/DefaultAzureCredentialsProvider.d.ts > dist-types/packages/integration/src/registry.d.ts > dist-types/packages/integration/src/azureBlobStorage/index.d.ts`
- **Finding:** G1
- **Owner:** @backstage/framework-maintainers
- **Owner source:** CODEOWNERS:/packages
- **Modules:** 
- **Proposed contract boundary:** import restructuring (dist-types echo)
- **Remediation status:** pending
- **Cycle path:**
  - `dist-types/packages/integration/src/azureBlobStorage/DefaultAzureCredentialsProvider.d.ts`
  - `dist-types/packages/integration/src/registry.d.ts`
  - `dist-types/packages/integration/src/azureBlobStorage/index.d.ts`

### C118

- **Signature:** `dist-types/plugins/catalog-backend-module-bitbucket-server/src/lib/BitbucketServerClient.d.ts > dist-types/plugins/catalog-backend-module-bitbucket-server/src/lib/index.d.ts`
- **Finding:** G1
- **Owner:** @backstage/framework-maintainers
- **Owner source:** CODEOWNERS:/packages
- **Modules:** 
- **Proposed contract boundary:** import restructuring (dist-types echo)
- **Remediation status:** pending
- **Cycle path:**
  - `dist-types/plugins/catalog-backend-module-bitbucket-server/src/lib/BitbucketServerClient.d.ts`
  - `dist-types/plugins/catalog-backend-module-bitbucket-server/src/lib/index.d.ts`

### C119

- **Signature:** `dist-types/plugins/catalog-backend-module-github/src/lib/defaultTransformers.d.ts > dist-types/plugins/catalog-backend-module-github/src/lib/github.d.ts`
- **Finding:** G1
- **Owner:** @backstage/framework-maintainers
- **Owner source:** CODEOWNERS:/packages
- **Modules:** 
- **Proposed contract boundary:** import restructuring (dist-types echo)
- **Remediation status:** pending
- **Cycle path:**
  - `dist-types/plugins/catalog-backend-module-github/src/lib/defaultTransformers.d.ts`
  - `dist-types/plugins/catalog-backend-module-github/src/lib/github.d.ts`

### C120

- **Signature:** `dist-types/plugins/catalog-backend-module-gitlab/src/lib/index.d.ts > dist-types/plugins/catalog-backend-module-gitlab/src/providers/config.d.ts`
- **Finding:** G1
- **Owner:** @backstage/framework-maintainers
- **Owner source:** CODEOWNERS:/packages
- **Modules:** 
- **Proposed contract boundary:** import restructuring (dist-types echo)
- **Remediation status:** pending
- **Cycle path:**
  - `dist-types/plugins/catalog-backend-module-gitlab/src/lib/index.d.ts`
  - `dist-types/plugins/catalog-backend-module-gitlab/src/providers/config.d.ts`

### C121

- **Signature:** `dist-types/plugins/home/src/api/VisitsApi.d.ts > dist-types/plugins/home/src/api/VisitsStorageApi.d.ts`
- **Finding:** G1
- **Owner:** @backstage/framework-maintainers
- **Owner source:** CODEOWNERS:/packages
- **Modules:** 
- **Proposed contract boundary:** import restructuring (dist-types echo)
- **Remediation status:** pending
- **Cycle path:**
  - `dist-types/plugins/home/src/api/VisitsApi.d.ts`
  - `dist-types/plugins/home/src/api/VisitsStorageApi.d.ts`

### C122

- **Signature:** `dist-types/plugins/notifications-node/src/service/DefaultNotificationService.d.ts > dist-types/plugins/notifications-node/src/service/NotificationService.d.ts`
- **Finding:** G1
- **Owner:** @backstage/framework-maintainers
- **Owner source:** CODEOWNERS:/packages
- **Modules:** 
- **Proposed contract boundary:** import restructuring (dist-types echo)
- **Remediation status:** pending
- **Cycle path:**
  - `dist-types/plugins/notifications-node/src/service/DefaultNotificationService.d.ts`
  - `dist-types/plugins/notifications-node/src/service/NotificationService.d.ts`

### C123

- **Signature:** `dist-types/plugins/scaffolder-node/src/alpha/index.d.ts > dist-types/plugins/scaffolder-node/src/tasks/alpha.d.ts`
- **Finding:** G1
- **Owner:** @backstage/framework-maintainers
- **Owner source:** CODEOWNERS:/packages
- **Modules:** 
- **Proposed contract boundary:** import restructuring (dist-types echo)
- **Remediation status:** pending
- **Cycle path:**
  - `dist-types/plugins/scaffolder-node/src/alpha/index.d.ts`
  - `dist-types/plugins/scaffolder-node/src/tasks/alpha.d.ts`

### C124

- **Signature:** `dist-types/plugins/search-backend-module-pg/src/PgSearchEngine/PgSearchEngine.d.ts > dist-types/plugins/search-backend-module-pg/src/PgSearchEngine/PgSearchEngineIndexer.d.ts > dist-types/plugins/search-backend-module-pg/src/database/index.d.ts > dist-types/plugins/search-backend-module-pg/src/database/DatabaseDocumentStore.d.ts > dist-types/plugins/search-backend-module-pg/src/database/types.d.ts > dist-types/plugins/search-backend-module-pg/src/PgSearchEngine/index.d.ts`
- **Finding:** G1
- **Owner:** @backstage/framework-maintainers
- **Owner source:** CODEOWNERS:/packages
- **Modules:** 
- **Proposed contract boundary:** import restructuring (dist-types echo)
- **Remediation status:** pending
- **Cycle path:**
  - `dist-types/plugins/search-backend-module-pg/src/PgSearchEngine/PgSearchEngine.d.ts`
  - `dist-types/plugins/search-backend-module-pg/src/PgSearchEngine/PgSearchEngineIndexer.d.ts`
  - `dist-types/plugins/search-backend-module-pg/src/database/index.d.ts`
  - `dist-types/plugins/search-backend-module-pg/src/database/DatabaseDocumentStore.d.ts`
  - `dist-types/plugins/search-backend-module-pg/src/database/types.d.ts`
  - `dist-types/plugins/search-backend-module-pg/src/PgSearchEngine/index.d.ts`

### C125

- **Signature:** `dist-types/plugins/search-react/src/components/SearchFilter/SearchFilter.Autocomplete.d.ts > dist-types/plugins/search-react/src/components/SearchFilter/SearchFilter.d.ts`
- **Finding:** G1
- **Owner:** @backstage/framework-maintainers
- **Owner source:** CODEOWNERS:/packages
- **Modules:** 
- **Proposed contract boundary:** import restructuring (dist-types echo)
- **Remediation status:** pending
- **Cycle path:**
  - `dist-types/plugins/search-react/src/components/SearchFilter/SearchFilter.Autocomplete.d.ts`
  - `dist-types/plugins/search-react/src/components/SearchFilter/SearchFilter.d.ts`
