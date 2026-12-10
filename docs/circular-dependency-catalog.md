# Circular Dependency Catalog

Produced for **WO-003** (documentation only — no cycles resolved in this story).

## Scan metadata

| Field                            | Value                                                                                                                     |
| -------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| Scan date                        | 2026-12-01                                                                                                                |
| Tool                             | `madge` ^8.0.0 via `yarn lint:circular-deps` (`madge --circular .`)                                                       |
| Config                           | root `package.json` `madge` block (`fileExtensions: ts,tsx,js,jsx`, `skipTypeImports: true`, `tsConfig: ./tsconfig.json`) |
| Scope                            | Repository root (primarily `packages/*` and `plugins/*` as traversed by madge)                                            |
| Cycles reported                  | **125** (WO-003 baseline); **179** pre-WO-022 on `modern/master`; **148** after WO-022 dependency-inversion batch (2026-12-02) |
| Source cycles (non-`dist-types`) | **99**                                                                                                                    |
| `dist-types/` echo cycles        | **26**                                                                                                                    |

## Out of scope: `workspaces/ui/`

`workspaces/ui/` is **out of scope** for this catalog. It is a separate Yarn workspace root with its own `tsconfig.json` and is not the intended target of the root-level `madge --circular .` modernization pass described in WO-003. Cycles inside that workspace must be inventoried with a workspace-local madge run in a later effort if needed.

## Investigation: `packages/backend` → `link:../app`

`packages/backend/package.json` declares `example-app: link:../app` (Yarn workspace link to the example frontend).

**Finding: NON-CYCLE (for madge file-import graph).** Madge did not report any circular dependency whose file path set includes both `packages/backend` and `packages/app`.

The `link:../app` entry is a **package dependency / workspace link**, not a TypeScript source import cycle detected by madge’s module graph. It can still create awkward packaging/dev coupling (backend package depending on the example app), but it is **not** present as a madge cycle in this scan.

No madge cycles in this scan list `packages/backend/` source files at all.

## Existing `-node` interface packages (reuse first)

When a cycle touches a plugin family that already has a `-node` package, prefer **reuse** over creating a new interface package (per WO-003 AC):

- `plugins/app-node`
- `plugins/auth-node`
- `plugins/catalog-node`
- `plugins/events-node`
- `plugins/kubernetes-node`
- `plugins/notifications-node`
- `plugins/permission-node`
- `plugins/proxy-node`
- `plugins/scaffolder-node`
- `plugins/search-backend-node`
- `plugins/signals-node`
- `plugins/techdocs-node`
- `packages/cli-node`
- `packages/connections-node`
- `packages/integration-aws-node`
- `plugins/frontend-node` (added in **WO-012** for `frontend-plugin-api` ↔ `frontend-internal` dependency inversion)

## WO-012 interface package inventory

New or extended `-node` contracts (consumers rewired in WO-022):

| Catalog cycles                | Interface package                                        | Exported contracts                                                                                                       |
| ----------------------------- | -------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| #68, #69                      | `@backstage/cli-node` (extended)                         | `CliCommandEntry`, `CliPackageCommandEntry`, `CliCommandRegistration`, `CommandNodeMarker`, `UnwrappedCliPackageCommand` |
| #88, #89                      | `@backstage/plugin-scaffolder-node` (extended, `/alpha`) | `ScaffolderFormDecoratorMarker`, `ScaffolderFormDecoratorContextContract`                                                |
| #92                           | `@backstage/plugin-catalog-node` (extended)              | `LegacyEntityLayoutFilter`, `LegacyEntityCardConversionContract`                                                         |
| #2–#66 (dependency inversion) | `@backstage/plugin-frontend-node` (new)                  | `AnyRouteRefParams`, `ExternalRouteRefMarker`, `RouteRefMarker`, `SubRouteRefMarker`, `InternalRouteRefContract`         |

Cycles #68–#69, #88–#89, and #92 retain strategy **interface package** with **reuse** of existing `-node` libraries; WO-012 adds the contracts above without changing importers yet.

### WO-022 applied (2026-12-02)

- **Status:** Partial — frontend `frontend-plugin-api` ↔ `frontend-internal` dependency inversion (cycles #2–#66) and CLI #68–#69 consumers rewired; analytics barrel cycle #1 broken via direct imports.
- **Resolution:** `@backstage/plugin-frontend-node` marker types in `Opaque*RouteRef` / `OpaqueApiRef`; `@internal/frontend` deep imports from `frontend-plugin-api`; `resolvedExtensionInputs.ts` leaf module; `@backstage/cli-node` subpath exports for CLI inversion.
- **Remaining:** ~148 madge cycles (translation barrels, `frontend-app-api` / adapter packages still on `@internal/frontend` barrel, plugin same-package cycles, `dist-types` echoes). **WO-028** (blocking CI) not applied — gate stays warning-only until zero or near-zero.

## Summary by resolution strategy

| Strategy             | Count |
| -------------------- | ----: |
| import restructuring |    70 |
| dependency inversion |    50 |
| interface package    |     5 |

### Prioritized resolution order (source cycles only)

Order favors higher blast radius (more packages / longer paths / high-fan-in frontend & catalog surfaces). `dist-types/` echoes are deferred — fix the matching source cycle.

1. **Cycle #34** (dependency inversion) — packages/core-plugin-api → packages/frontend-plugin-api → packages/frontend-internal
2. **Cycle #44** (dependency inversion) — packages/frontend-plugin-api → packages/frontend-internal
3. **Cycle #53** (dependency inversion) — packages/frontend-plugin-api → packages/frontend-internal
4. **Cycle #35** (dependency inversion) — packages/frontend-plugin-api → packages/frontend-internal
5. **Cycle #39** (dependency inversion) — packages/frontend-plugin-api → packages/frontend-internal
6. **Cycle #49** (dependency inversion) — packages/frontend-plugin-api → packages/frontend-internal
7. **Cycle #27** (dependency inversion) — packages/frontend-plugin-api → packages/frontend-internal
8. **Cycle #33** (dependency inversion) — packages/frontend-plugin-api → packages/frontend-internal
9. **Cycle #38** (dependency inversion) — packages/frontend-plugin-api → packages/frontend-internal
10. **Cycle #52** (dependency inversion) — packages/frontend-internal → packages/frontend-plugin-api
11. **Cycle #19** (dependency inversion) — packages/frontend-plugin-api → packages/frontend-internal
12. **Cycle #22** (dependency inversion) — packages/frontend-plugin-api → packages/frontend-internal
13. **Cycle #37** (dependency inversion) — packages/frontend-plugin-api → packages/frontend-internal
14. **Cycle #56** (dependency inversion) — packages/frontend-internal → packages/frontend-plugin-api
15. **Cycle #2** (dependency inversion) — packages/frontend-plugin-api → packages/frontend-internal
16. **Cycle #3** (dependency inversion) — packages/frontend-plugin-api → packages/frontend-internal
17. **Cycle #4** (dependency inversion) — packages/frontend-plugin-api → packages/frontend-internal
18. **Cycle #5** (dependency inversion) — packages/frontend-plugin-api → packages/frontend-internal
19. **Cycle #17** (dependency inversion) — packages/frontend-plugin-api → packages/frontend-internal
20. **Cycle #20** (dependency inversion) — packages/frontend-internal → packages/frontend-plugin-api
21. **Cycle #63** (dependency inversion) — packages/frontend-plugin-api → packages/frontend-internal
22. **Cycle #64** (dependency inversion) — packages/frontend-plugin-api → packages/frontend-internal
23. **Cycle #65** (dependency inversion) — packages/frontend-plugin-api → packages/frontend-internal
24. **Cycle #66** (dependency inversion) — packages/frontend-plugin-api → packages/frontend-internal
25. **Cycle #16** (dependency inversion) — packages/frontend-plugin-api → packages/frontend-internal
    … plus 74 more source cycles in the full catalog below.

---

## Full catalog

### Source cycles

### Cycle #1

- **Cycle path:** `packages/frontend-plugin-api/src/analytics/index.ts > packages/frontend-plugin-api/src/analytics/useAnalytics.tsx > packages/frontend-plugin-api/src/analytics/Tracker.ts`
- **Modules (packages):** `packages/frontend-plugin-api`
- **File paths:**
  - `packages/frontend-plugin-api/src/analytics/index.ts`
  - `packages/frontend-plugin-api/src/analytics/useAnalytics.tsx`
  - `packages/frontend-plugin-api/src/analytics/Tracker.ts`
- **Proposed resolution strategy:** import restructuring
- **Notes:** Same-package barrel/index cycle; prefer direct file imports.

### Cycle #2

- **Cycle path:** `packages/frontend-plugin-api/src/index.ts > packages/frontend-plugin-api/src/analytics/index.ts > packages/frontend-plugin-api/src/analytics/useAnalytics.tsx > packages/frontend-plugin-api/src/analytics/Tracker.ts > packages/frontend-plugin-api/src/apis/index.ts > packages/frontend-plugin-api/src/apis/definitions/index.ts > packages/frontend-plugin-api/src/apis/definitions/AlertApi.ts > packages/frontend-plugin-api/src/apis/system/index.ts > packages/frontend-plugin-api/src/apis/system/ApiRef.ts > packages/frontend-internal/src/index.ts > packages/frontend-internal/src/routing/index.ts > packages/frontend-internal/src/routing/OpaqueExternalRouteRef.ts`
- **Modules (packages):** `packages/frontend-plugin-api`, `packages/frontend-internal`
- **File paths:**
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
  - `packages/frontend-internal/src/routing/index.ts`
  - `packages/frontend-internal/src/routing/OpaqueExternalRouteRef.ts`
- **Proposed resolution strategy:** dependency inversion
- **Notes:** Break opaque/internal wiring from public barrels.

### Cycle #3

- **Cycle path:** `packages/frontend-plugin-api/src/index.ts > packages/frontend-plugin-api/src/analytics/index.ts > packages/frontend-plugin-api/src/analytics/useAnalytics.tsx > packages/frontend-plugin-api/src/analytics/Tracker.ts > packages/frontend-plugin-api/src/apis/index.ts > packages/frontend-plugin-api/src/apis/definitions/index.ts > packages/frontend-plugin-api/src/apis/definitions/AlertApi.ts > packages/frontend-plugin-api/src/apis/system/index.ts > packages/frontend-plugin-api/src/apis/system/ApiRef.ts > packages/frontend-internal/src/index.ts > packages/frontend-internal/src/routing/index.ts > packages/frontend-internal/src/routing/OpaqueRouteRef.ts`
- **Modules (packages):** `packages/frontend-plugin-api`, `packages/frontend-internal`
- **File paths:**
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
  - `packages/frontend-internal/src/routing/index.ts`
  - `packages/frontend-internal/src/routing/OpaqueRouteRef.ts`
- **Proposed resolution strategy:** dependency inversion
- **Notes:** Break opaque/internal wiring from public barrels.

### Cycle #4

- **Cycle path:** `packages/frontend-plugin-api/src/index.ts > packages/frontend-plugin-api/src/analytics/index.ts > packages/frontend-plugin-api/src/analytics/useAnalytics.tsx > packages/frontend-plugin-api/src/analytics/Tracker.ts > packages/frontend-plugin-api/src/apis/index.ts > packages/frontend-plugin-api/src/apis/definitions/index.ts > packages/frontend-plugin-api/src/apis/definitions/AlertApi.ts > packages/frontend-plugin-api/src/apis/system/index.ts > packages/frontend-plugin-api/src/apis/system/ApiRef.ts > packages/frontend-internal/src/index.ts > packages/frontend-internal/src/routing/index.ts > packages/frontend-internal/src/routing/OpaqueSubRouteRef.ts`
- **Modules (packages):** `packages/frontend-plugin-api`, `packages/frontend-internal`
- **File paths:**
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
  - `packages/frontend-internal/src/routing/index.ts`
  - `packages/frontend-internal/src/routing/OpaqueSubRouteRef.ts`
- **Proposed resolution strategy:** dependency inversion
- **Notes:** Break opaque/internal wiring from public barrels.

### Cycle #5

- **Cycle path:** `packages/frontend-plugin-api/src/index.ts > packages/frontend-plugin-api/src/analytics/index.ts > packages/frontend-plugin-api/src/analytics/useAnalytics.tsx > packages/frontend-plugin-api/src/analytics/Tracker.ts > packages/frontend-plugin-api/src/apis/index.ts > packages/frontend-plugin-api/src/apis/definitions/index.ts > packages/frontend-plugin-api/src/apis/definitions/AlertApi.ts > packages/frontend-plugin-api/src/apis/system/index.ts > packages/frontend-plugin-api/src/apis/system/ApiRef.ts > packages/frontend-internal/src/index.ts > packages/frontend-internal/src/wiring/index.ts > packages/frontend-internal/src/wiring/InternalExtensionDefinition.ts`
- **Modules (packages):** `packages/frontend-plugin-api`, `packages/frontend-internal`
- **File paths:**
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
- **Proposed resolution strategy:** dependency inversion
- **Notes:** Break opaque/internal wiring from public barrels.

### Cycle #6

- **Cycle path:** `packages/frontend-internal/src/index.ts > packages/frontend-internal/src/wiring/index.ts > packages/frontend-internal/src/wiring/InternalExtensionDefinition.ts > packages/frontend-plugin-api/src/wiring/createExtension.ts`
- **Modules (packages):** `packages/frontend-internal`, `packages/frontend-plugin-api`
- **File paths:**
  - `packages/frontend-internal/src/index.ts`
  - `packages/frontend-internal/src/wiring/index.ts`
  - `packages/frontend-internal/src/wiring/InternalExtensionDefinition.ts`
  - `packages/frontend-plugin-api/src/wiring/createExtension.ts`
- **Proposed resolution strategy:** dependency inversion
- **Notes:** Break opaque/internal wiring from public barrels.

### Cycle #7

- **Cycle path:** `packages/frontend-plugin-api/src/apis/index.ts > packages/frontend-plugin-api/src/apis/definitions/index.ts > packages/frontend-plugin-api/src/apis/definitions/AlertApi.ts > packages/frontend-plugin-api/src/apis/system/index.ts > packages/frontend-plugin-api/src/apis/system/ApiRef.ts > packages/frontend-internal/src/index.ts > packages/frontend-internal/src/wiring/index.ts > packages/frontend-internal/src/wiring/InternalExtensionDefinition.ts > packages/frontend-plugin-api/src/wiring/createExtension.ts`
- **Modules (packages):** `packages/frontend-plugin-api`, `packages/frontend-internal`
- **File paths:**
  - `packages/frontend-plugin-api/src/apis/index.ts`
  - `packages/frontend-plugin-api/src/apis/definitions/index.ts`
  - `packages/frontend-plugin-api/src/apis/definitions/AlertApi.ts`
  - `packages/frontend-plugin-api/src/apis/system/index.ts`
  - `packages/frontend-plugin-api/src/apis/system/ApiRef.ts`
  - `packages/frontend-internal/src/index.ts`
  - `packages/frontend-internal/src/wiring/index.ts`
  - `packages/frontend-internal/src/wiring/InternalExtensionDefinition.ts`
  - `packages/frontend-plugin-api/src/wiring/createExtension.ts`
- **Proposed resolution strategy:** dependency inversion
- **Notes:** Break opaque/internal wiring from public barrels.

### Cycle #8

- **Cycle path:** `packages/frontend-internal/src/index.ts > packages/frontend-internal/src/wiring/index.ts > packages/frontend-internal/src/wiring/InternalExtensionDefinition.ts > packages/frontend-plugin-api/src/wiring/createExtension.ts > packages/frontend-plugin-api/src/wiring/createExtensionBlueprint.ts`
- **Modules (packages):** `packages/frontend-internal`, `packages/frontend-plugin-api`
- **File paths:**
  - `packages/frontend-internal/src/index.ts`
  - `packages/frontend-internal/src/wiring/index.ts`
  - `packages/frontend-internal/src/wiring/InternalExtensionDefinition.ts`
  - `packages/frontend-plugin-api/src/wiring/createExtension.ts`
  - `packages/frontend-plugin-api/src/wiring/createExtensionBlueprint.ts`
- **Proposed resolution strategy:** dependency inversion
- **Notes:** Break opaque/internal wiring from public barrels.

### Cycle #9

- **Cycle path:** `packages/frontend-plugin-api/src/apis/index.ts > packages/frontend-plugin-api/src/apis/definitions/index.ts > packages/frontend-plugin-api/src/apis/definitions/AlertApi.ts > packages/frontend-plugin-api/src/apis/system/index.ts > packages/frontend-plugin-api/src/apis/system/ApiRef.ts > packages/frontend-internal/src/index.ts > packages/frontend-internal/src/wiring/index.ts > packages/frontend-internal/src/wiring/InternalExtensionDefinition.ts > packages/frontend-plugin-api/src/wiring/createExtension.ts > packages/frontend-plugin-api/src/wiring/createExtensionBlueprint.ts`
- **Modules (packages):** `packages/frontend-plugin-api`, `packages/frontend-internal`
- **File paths:**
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
- **Proposed resolution strategy:** dependency inversion
- **Notes:** Break opaque/internal wiring from public barrels.

### Cycle #10

- **Cycle path:** `packages/frontend-internal/src/index.ts > packages/frontend-internal/src/wiring/index.ts > packages/frontend-internal/src/wiring/InternalExtensionDefinition.ts > packages/frontend-plugin-api/src/wiring/createExtension.ts > packages/frontend-plugin-api/src/wiring/createExtensionBlueprint.ts > packages/frontend-plugin-api/src/blueprints/PageBlueprint.tsx`
- **Modules (packages):** `packages/frontend-internal`, `packages/frontend-plugin-api`
- **File paths:**
  - `packages/frontend-internal/src/index.ts`
  - `packages/frontend-internal/src/wiring/index.ts`
  - `packages/frontend-internal/src/wiring/InternalExtensionDefinition.ts`
  - `packages/frontend-plugin-api/src/wiring/createExtension.ts`
  - `packages/frontend-plugin-api/src/wiring/createExtensionBlueprint.ts`
  - `packages/frontend-plugin-api/src/blueprints/PageBlueprint.tsx`
- **Proposed resolution strategy:** dependency inversion
- **Notes:** Break opaque/internal wiring from public barrels.

### Cycle #11

- **Cycle path:** `packages/frontend-plugin-api/src/apis/system/index.ts > packages/frontend-plugin-api/src/apis/system/ApiRef.ts > packages/frontend-internal/src/index.ts > packages/frontend-internal/src/wiring/index.ts > packages/frontend-internal/src/wiring/InternalExtensionDefinition.ts > packages/frontend-plugin-api/src/wiring/createExtension.ts > packages/frontend-plugin-api/src/wiring/createExtensionBlueprint.ts > packages/frontend-plugin-api/src/blueprints/PageBlueprint.tsx > packages/frontend-plugin-api/src/apis/definitions/PluginHeaderActionsApi.ts`
- **Modules (packages):** `packages/frontend-plugin-api`, `packages/frontend-internal`
- **File paths:**
  - `packages/frontend-plugin-api/src/apis/system/index.ts`
  - `packages/frontend-plugin-api/src/apis/system/ApiRef.ts`
  - `packages/frontend-internal/src/index.ts`
  - `packages/frontend-internal/src/wiring/index.ts`
  - `packages/frontend-internal/src/wiring/InternalExtensionDefinition.ts`
  - `packages/frontend-plugin-api/src/wiring/createExtension.ts`
  - `packages/frontend-plugin-api/src/wiring/createExtensionBlueprint.ts`
  - `packages/frontend-plugin-api/src/blueprints/PageBlueprint.tsx`
  - `packages/frontend-plugin-api/src/apis/definitions/PluginHeaderActionsApi.ts`
- **Proposed resolution strategy:** dependency inversion
- **Notes:** Break opaque/internal wiring from public barrels.

### Cycle #12

- **Cycle path:** `packages/frontend-plugin-api/src/apis/system/index.ts > packages/frontend-plugin-api/src/apis/system/ApiRef.ts > packages/frontend-internal/src/index.ts > packages/frontend-internal/src/wiring/index.ts > packages/frontend-internal/src/wiring/InternalExtensionDefinition.ts > packages/frontend-plugin-api/src/wiring/createExtension.ts > packages/frontend-plugin-api/src/wiring/createExtensionBlueprint.ts > packages/frontend-plugin-api/src/blueprints/PageBlueprint.tsx > packages/frontend-plugin-api/src/apis/definitions/RouteResolutionApi.ts`
- **Modules (packages):** `packages/frontend-plugin-api`, `packages/frontend-internal`
- **File paths:**
  - `packages/frontend-plugin-api/src/apis/system/index.ts`
  - `packages/frontend-plugin-api/src/apis/system/ApiRef.ts`
  - `packages/frontend-internal/src/index.ts`
  - `packages/frontend-internal/src/wiring/index.ts`
  - `packages/frontend-internal/src/wiring/InternalExtensionDefinition.ts`
  - `packages/frontend-plugin-api/src/wiring/createExtension.ts`
  - `packages/frontend-plugin-api/src/wiring/createExtensionBlueprint.ts`
  - `packages/frontend-plugin-api/src/blueprints/PageBlueprint.tsx`
  - `packages/frontend-plugin-api/src/apis/definitions/RouteResolutionApi.ts`
- **Proposed resolution strategy:** dependency inversion
- **Notes:** Break opaque/internal wiring from public barrels.

### Cycle #13

- **Cycle path:** `packages/frontend-internal/src/index.ts > packages/frontend-internal/src/wiring/index.ts > packages/frontend-internal/src/wiring/InternalExtensionDefinition.ts > packages/frontend-plugin-api/src/wiring/createExtension.ts > packages/frontend-plugin-api/src/wiring/createExtensionBlueprint.ts > packages/frontend-plugin-api/src/blueprints/PageBlueprint.tsx > packages/frontend-plugin-api/src/apis/definitions/RouteResolutionApi.ts > packages/frontend-plugin-api/src/routing/index.ts > packages/frontend-plugin-api/src/routing/ExternalRouteRef.ts`
- **Modules (packages):** `packages/frontend-internal`, `packages/frontend-plugin-api`
- **File paths:**
  - `packages/frontend-internal/src/index.ts`
  - `packages/frontend-internal/src/wiring/index.ts`
  - `packages/frontend-internal/src/wiring/InternalExtensionDefinition.ts`
  - `packages/frontend-plugin-api/src/wiring/createExtension.ts`
  - `packages/frontend-plugin-api/src/wiring/createExtensionBlueprint.ts`
  - `packages/frontend-plugin-api/src/blueprints/PageBlueprint.tsx`
  - `packages/frontend-plugin-api/src/apis/definitions/RouteResolutionApi.ts`
  - `packages/frontend-plugin-api/src/routing/index.ts`
  - `packages/frontend-plugin-api/src/routing/ExternalRouteRef.ts`
- **Proposed resolution strategy:** dependency inversion
- **Notes:** Break opaque/internal wiring from public barrels.

### Cycle #14

- **Cycle path:** `packages/frontend-internal/src/index.ts > packages/frontend-internal/src/wiring/index.ts > packages/frontend-internal/src/wiring/InternalExtensionDefinition.ts > packages/frontend-plugin-api/src/wiring/createExtension.ts > packages/frontend-plugin-api/src/wiring/createExtensionBlueprint.ts > packages/frontend-plugin-api/src/blueprints/PageBlueprint.tsx > packages/frontend-plugin-api/src/apis/definitions/RouteResolutionApi.ts > packages/frontend-plugin-api/src/routing/index.ts > packages/frontend-plugin-api/src/routing/RouteRef.ts`
- **Modules (packages):** `packages/frontend-internal`, `packages/frontend-plugin-api`
- **File paths:**
  - `packages/frontend-internal/src/index.ts`
  - `packages/frontend-internal/src/wiring/index.ts`
  - `packages/frontend-internal/src/wiring/InternalExtensionDefinition.ts`
  - `packages/frontend-plugin-api/src/wiring/createExtension.ts`
  - `packages/frontend-plugin-api/src/wiring/createExtensionBlueprint.ts`
  - `packages/frontend-plugin-api/src/blueprints/PageBlueprint.tsx`
  - `packages/frontend-plugin-api/src/apis/definitions/RouteResolutionApi.ts`
  - `packages/frontend-plugin-api/src/routing/index.ts`
  - `packages/frontend-plugin-api/src/routing/RouteRef.ts`
- **Proposed resolution strategy:** dependency inversion
- **Notes:** Break opaque/internal wiring from public barrels.

### Cycle #15

- **Cycle path:** `packages/frontend-internal/src/index.ts > packages/frontend-internal/src/wiring/index.ts > packages/frontend-internal/src/wiring/InternalExtensionDefinition.ts > packages/frontend-plugin-api/src/wiring/createExtension.ts > packages/frontend-plugin-api/src/wiring/createExtensionBlueprint.ts > packages/frontend-plugin-api/src/blueprints/PageBlueprint.tsx > packages/frontend-plugin-api/src/apis/definitions/RouteResolutionApi.ts > packages/frontend-plugin-api/src/routing/index.ts > packages/frontend-plugin-api/src/routing/RouterLink.tsx`
- **Modules (packages):** `packages/frontend-internal`, `packages/frontend-plugin-api`
- **File paths:**
  - `packages/frontend-internal/src/index.ts`
  - `packages/frontend-internal/src/wiring/index.ts`
  - `packages/frontend-internal/src/wiring/InternalExtensionDefinition.ts`
  - `packages/frontend-plugin-api/src/wiring/createExtension.ts`
  - `packages/frontend-plugin-api/src/wiring/createExtensionBlueprint.ts`
  - `packages/frontend-plugin-api/src/blueprints/PageBlueprint.tsx`
  - `packages/frontend-plugin-api/src/apis/definitions/RouteResolutionApi.ts`
  - `packages/frontend-plugin-api/src/routing/index.ts`
  - `packages/frontend-plugin-api/src/routing/RouterLink.tsx`
- **Proposed resolution strategy:** dependency inversion
- **Notes:** Break opaque/internal wiring from public barrels.

### Cycle #16

- **Cycle path:** `packages/frontend-plugin-api/src/apis/system/index.ts > packages/frontend-plugin-api/src/apis/system/ApiRef.ts > packages/frontend-internal/src/index.ts > packages/frontend-internal/src/wiring/index.ts > packages/frontend-internal/src/wiring/InternalExtensionDefinition.ts > packages/frontend-plugin-api/src/wiring/createExtension.ts > packages/frontend-plugin-api/src/wiring/createExtensionBlueprint.ts > packages/frontend-plugin-api/src/blueprints/PageBlueprint.tsx > packages/frontend-plugin-api/src/apis/definitions/RouteResolutionApi.ts > packages/frontend-plugin-api/src/routing/index.ts > packages/frontend-plugin-api/src/routing/RouterLink.tsx`
- **Modules (packages):** `packages/frontend-plugin-api`, `packages/frontend-internal`
- **File paths:**
  - `packages/frontend-plugin-api/src/apis/system/index.ts`
  - `packages/frontend-plugin-api/src/apis/system/ApiRef.ts`
  - `packages/frontend-internal/src/index.ts`
  - `packages/frontend-internal/src/wiring/index.ts`
  - `packages/frontend-internal/src/wiring/InternalExtensionDefinition.ts`
  - `packages/frontend-plugin-api/src/wiring/createExtension.ts`
  - `packages/frontend-plugin-api/src/wiring/createExtensionBlueprint.ts`
  - `packages/frontend-plugin-api/src/blueprints/PageBlueprint.tsx`
  - `packages/frontend-plugin-api/src/apis/definitions/RouteResolutionApi.ts`
  - `packages/frontend-plugin-api/src/routing/index.ts`
  - `packages/frontend-plugin-api/src/routing/RouterLink.tsx`
- **Proposed resolution strategy:** dependency inversion
- **Notes:** Break opaque/internal wiring from public barrels.

### Cycle #17

- **Cycle path:** `packages/frontend-plugin-api/src/apis/system/index.ts > packages/frontend-plugin-api/src/apis/system/ApiRef.ts > packages/frontend-internal/src/index.ts > packages/frontend-internal/src/wiring/index.ts > packages/frontend-internal/src/wiring/InternalExtensionDefinition.ts > packages/frontend-plugin-api/src/wiring/createExtension.ts > packages/frontend-plugin-api/src/wiring/createExtensionBlueprint.ts > packages/frontend-plugin-api/src/blueprints/PageBlueprint.tsx > packages/frontend-plugin-api/src/apis/definitions/RouteResolutionApi.ts > packages/frontend-plugin-api/src/routing/index.ts > packages/frontend-plugin-api/src/routing/RouterLink.tsx > packages/frontend-plugin-api/src/routing/AppHistoryApi.ts`
- **Modules (packages):** `packages/frontend-plugin-api`, `packages/frontend-internal`
- **File paths:**
  - `packages/frontend-plugin-api/src/apis/system/index.ts`
  - `packages/frontend-plugin-api/src/apis/system/ApiRef.ts`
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
- **Proposed resolution strategy:** dependency inversion
- **Notes:** Break opaque/internal wiring from public barrels.

### Cycle #18

- **Cycle path:** `packages/frontend-internal/src/index.ts > packages/frontend-internal/src/wiring/index.ts > packages/frontend-internal/src/wiring/InternalExtensionDefinition.ts > packages/frontend-plugin-api/src/wiring/createExtension.ts > packages/frontend-plugin-api/src/wiring/createExtensionBlueprint.ts > packages/frontend-plugin-api/src/blueprints/PageBlueprint.tsx > packages/frontend-plugin-api/src/apis/definitions/RouteResolutionApi.ts > packages/frontend-plugin-api/src/routing/index.ts > packages/frontend-plugin-api/src/routing/RouterLink.tsx > packages/frontend-plugin-api/src/routing/RoutingProvider.tsx > packages/frontend-plugin-api/src/routing/useAppHref.ts`
- **Modules (packages):** `packages/frontend-internal`, `packages/frontend-plugin-api`
- **File paths:**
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
- **Proposed resolution strategy:** dependency inversion
- **Notes:** Break opaque/internal wiring from public barrels.

### Cycle #19

- **Cycle path:** `packages/frontend-plugin-api/src/apis/system/index.ts > packages/frontend-plugin-api/src/apis/system/ApiRef.ts > packages/frontend-internal/src/index.ts > packages/frontend-internal/src/wiring/index.ts > packages/frontend-internal/src/wiring/InternalExtensionDefinition.ts > packages/frontend-plugin-api/src/wiring/createExtension.ts > packages/frontend-plugin-api/src/wiring/createExtensionBlueprint.ts > packages/frontend-plugin-api/src/blueprints/PageBlueprint.tsx > packages/frontend-plugin-api/src/apis/definitions/RouteResolutionApi.ts > packages/frontend-plugin-api/src/routing/index.ts > packages/frontend-plugin-api/src/routing/RouterLink.tsx > packages/frontend-plugin-api/src/routing/RoutingProvider.tsx > packages/frontend-plugin-api/src/routing/useAppHref.ts`
- **Modules (packages):** `packages/frontend-plugin-api`, `packages/frontend-internal`
- **File paths:**
  - `packages/frontend-plugin-api/src/apis/system/index.ts`
  - `packages/frontend-plugin-api/src/apis/system/ApiRef.ts`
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
- **Proposed resolution strategy:** dependency inversion
- **Notes:** Break opaque/internal wiring from public barrels.

### Cycle #20

- **Cycle path:** `packages/frontend-internal/src/index.ts > packages/frontend-internal/src/wiring/index.ts > packages/frontend-internal/src/wiring/InternalExtensionDefinition.ts > packages/frontend-plugin-api/src/wiring/createExtension.ts > packages/frontend-plugin-api/src/wiring/createExtensionBlueprint.ts > packages/frontend-plugin-api/src/blueprints/PageBlueprint.tsx > packages/frontend-plugin-api/src/apis/definitions/RouteResolutionApi.ts > packages/frontend-plugin-api/src/routing/index.ts > packages/frontend-plugin-api/src/routing/RouterLink.tsx > packages/frontend-plugin-api/src/routing/RoutingProvider.tsx > packages/frontend-plugin-api/src/routing/useAppHref.ts > packages/frontend-plugin-api/src/routing/reactRouterContext.ts`
- **Modules (packages):** `packages/frontend-internal`, `packages/frontend-plugin-api`
- **File paths:**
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
- **Proposed resolution strategy:** dependency inversion
- **Notes:** Break opaque/internal wiring from public barrels.

### Cycle #21

- **Cycle path:** `packages/frontend-internal/src/index.ts > packages/frontend-internal/src/wiring/index.ts > packages/frontend-internal/src/wiring/InternalExtensionDefinition.ts > packages/frontend-plugin-api/src/wiring/createExtension.ts > packages/frontend-plugin-api/src/wiring/createExtensionBlueprint.ts > packages/frontend-plugin-api/src/blueprints/PageBlueprint.tsx > packages/frontend-plugin-api/src/apis/definitions/RouteResolutionApi.ts > packages/frontend-plugin-api/src/routing/index.ts > packages/frontend-plugin-api/src/routing/RouterLink.tsx > packages/frontend-plugin-api/src/routing/RoutingProvider.tsx > packages/frontend-plugin-api/src/routing/useAppNavigate.ts`
- **Modules (packages):** `packages/frontend-internal`, `packages/frontend-plugin-api`
- **File paths:**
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
- **Proposed resolution strategy:** dependency inversion
- **Notes:** Break opaque/internal wiring from public barrels.

### Cycle #22

- **Cycle path:** `packages/frontend-plugin-api/src/apis/system/index.ts > packages/frontend-plugin-api/src/apis/system/ApiRef.ts > packages/frontend-internal/src/index.ts > packages/frontend-internal/src/wiring/index.ts > packages/frontend-internal/src/wiring/InternalExtensionDefinition.ts > packages/frontend-plugin-api/src/wiring/createExtension.ts > packages/frontend-plugin-api/src/wiring/createExtensionBlueprint.ts > packages/frontend-plugin-api/src/blueprints/PageBlueprint.tsx > packages/frontend-plugin-api/src/apis/definitions/RouteResolutionApi.ts > packages/frontend-plugin-api/src/routing/index.ts > packages/frontend-plugin-api/src/routing/RouterLink.tsx > packages/frontend-plugin-api/src/routing/RoutingProvider.tsx > packages/frontend-plugin-api/src/routing/useAppNavigate.ts`
- **Modules (packages):** `packages/frontend-plugin-api`, `packages/frontend-internal`
- **File paths:**
  - `packages/frontend-plugin-api/src/apis/system/index.ts`
  - `packages/frontend-plugin-api/src/apis/system/ApiRef.ts`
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
- **Proposed resolution strategy:** dependency inversion
- **Notes:** Break opaque/internal wiring from public barrels.

### Cycle #23

- **Cycle path:** `packages/frontend-internal/src/index.ts > packages/frontend-internal/src/wiring/index.ts > packages/frontend-internal/src/wiring/InternalExtensionDefinition.ts > packages/frontend-plugin-api/src/wiring/createExtension.ts > packages/frontend-plugin-api/src/wiring/createExtensionBlueprint.ts > packages/frontend-plugin-api/src/blueprints/PageBlueprint.tsx > packages/frontend-plugin-api/src/apis/definitions/RouteResolutionApi.ts > packages/frontend-plugin-api/src/routing/index.ts > packages/frontend-plugin-api/src/routing/SubRouteRef.ts`
- **Modules (packages):** `packages/frontend-internal`, `packages/frontend-plugin-api`
- **File paths:**
  - `packages/frontend-internal/src/index.ts`
  - `packages/frontend-internal/src/wiring/index.ts`
  - `packages/frontend-internal/src/wiring/InternalExtensionDefinition.ts`
  - `packages/frontend-plugin-api/src/wiring/createExtension.ts`
  - `packages/frontend-plugin-api/src/wiring/createExtensionBlueprint.ts`
  - `packages/frontend-plugin-api/src/blueprints/PageBlueprint.tsx`
  - `packages/frontend-plugin-api/src/apis/definitions/RouteResolutionApi.ts`
  - `packages/frontend-plugin-api/src/routing/index.ts`
  - `packages/frontend-plugin-api/src/routing/SubRouteRef.ts`
- **Proposed resolution strategy:** dependency inversion
- **Notes:** Break opaque/internal wiring from public barrels.

### Cycle #24

- **Cycle path:** `packages/frontend-internal/src/index.ts > packages/frontend-internal/src/wiring/index.ts > packages/frontend-internal/src/wiring/InternalExtensionDefinition.ts > packages/frontend-plugin-api/src/wiring/createExtension.ts > packages/frontend-plugin-api/src/wiring/createExtensionBlueprint.ts > packages/frontend-plugin-api/src/blueprints/PageBlueprint.tsx > packages/frontend-plugin-api/src/apis/definitions/RouteResolutionApi.ts > packages/frontend-plugin-api/src/routing/index.ts > packages/frontend-plugin-api/src/routing/useAppLocation.ts`
- **Modules (packages):** `packages/frontend-internal`, `packages/frontend-plugin-api`
- **File paths:**
  - `packages/frontend-internal/src/index.ts`
  - `packages/frontend-internal/src/wiring/index.ts`
  - `packages/frontend-internal/src/wiring/InternalExtensionDefinition.ts`
  - `packages/frontend-plugin-api/src/wiring/createExtension.ts`
  - `packages/frontend-plugin-api/src/wiring/createExtensionBlueprint.ts`
  - `packages/frontend-plugin-api/src/blueprints/PageBlueprint.tsx`
  - `packages/frontend-plugin-api/src/apis/definitions/RouteResolutionApi.ts`
  - `packages/frontend-plugin-api/src/routing/index.ts`
  - `packages/frontend-plugin-api/src/routing/useAppLocation.ts`
- **Proposed resolution strategy:** dependency inversion
- **Notes:** Break opaque/internal wiring from public barrels.

### Cycle #25

- **Cycle path:** `packages/frontend-plugin-api/src/apis/system/index.ts > packages/frontend-plugin-api/src/apis/system/ApiRef.ts > packages/frontend-internal/src/index.ts > packages/frontend-internal/src/wiring/index.ts > packages/frontend-internal/src/wiring/InternalExtensionDefinition.ts > packages/frontend-plugin-api/src/wiring/createExtension.ts > packages/frontend-plugin-api/src/wiring/createExtensionBlueprint.ts > packages/frontend-plugin-api/src/blueprints/PageBlueprint.tsx > packages/frontend-plugin-api/src/apis/definitions/RouteResolutionApi.ts > packages/frontend-plugin-api/src/routing/index.ts > packages/frontend-plugin-api/src/routing/useAppLocation.ts`
- **Modules (packages):** `packages/frontend-plugin-api`, `packages/frontend-internal`
- **File paths:**
  - `packages/frontend-plugin-api/src/apis/system/index.ts`
  - `packages/frontend-plugin-api/src/apis/system/ApiRef.ts`
  - `packages/frontend-internal/src/index.ts`
  - `packages/frontend-internal/src/wiring/index.ts`
  - `packages/frontend-internal/src/wiring/InternalExtensionDefinition.ts`
  - `packages/frontend-plugin-api/src/wiring/createExtension.ts`
  - `packages/frontend-plugin-api/src/wiring/createExtensionBlueprint.ts`
  - `packages/frontend-plugin-api/src/blueprints/PageBlueprint.tsx`
  - `packages/frontend-plugin-api/src/apis/definitions/RouteResolutionApi.ts`
  - `packages/frontend-plugin-api/src/routing/index.ts`
  - `packages/frontend-plugin-api/src/routing/useAppLocation.ts`
- **Proposed resolution strategy:** dependency inversion
- **Notes:** Break opaque/internal wiring from public barrels.

### Cycle #26

- **Cycle path:** `packages/frontend-internal/src/index.ts > packages/frontend-internal/src/wiring/index.ts > packages/frontend-internal/src/wiring/InternalExtensionDefinition.ts > packages/frontend-plugin-api/src/wiring/createExtension.ts > packages/frontend-plugin-api/src/wiring/createExtensionBlueprint.ts > packages/frontend-plugin-api/src/blueprints/PageBlueprint.tsx > packages/frontend-plugin-api/src/apis/definitions/RouteResolutionApi.ts > packages/frontend-plugin-api/src/routing/index.ts > packages/frontend-plugin-api/src/routing/useRouteRef.tsx`
- **Modules (packages):** `packages/frontend-internal`, `packages/frontend-plugin-api`
- **File paths:**
  - `packages/frontend-internal/src/index.ts`
  - `packages/frontend-internal/src/wiring/index.ts`
  - `packages/frontend-internal/src/wiring/InternalExtensionDefinition.ts`
  - `packages/frontend-plugin-api/src/wiring/createExtension.ts`
  - `packages/frontend-plugin-api/src/wiring/createExtensionBlueprint.ts`
  - `packages/frontend-plugin-api/src/blueprints/PageBlueprint.tsx`
  - `packages/frontend-plugin-api/src/apis/definitions/RouteResolutionApi.ts`
  - `packages/frontend-plugin-api/src/routing/index.ts`
  - `packages/frontend-plugin-api/src/routing/useRouteRef.tsx`
- **Proposed resolution strategy:** dependency inversion
- **Notes:** Break opaque/internal wiring from public barrels.

### Cycle #27

- **Cycle path:** `packages/frontend-plugin-api/src/apis/index.ts > packages/frontend-plugin-api/src/apis/definitions/index.ts > packages/frontend-plugin-api/src/apis/definitions/AlertApi.ts > packages/frontend-plugin-api/src/apis/system/index.ts > packages/frontend-plugin-api/src/apis/system/ApiRef.ts > packages/frontend-internal/src/index.ts > packages/frontend-internal/src/wiring/index.ts > packages/frontend-internal/src/wiring/InternalExtensionDefinition.ts > packages/frontend-plugin-api/src/wiring/createExtension.ts > packages/frontend-plugin-api/src/wiring/createExtensionBlueprint.ts > packages/frontend-plugin-api/src/blueprints/PageBlueprint.tsx > packages/frontend-plugin-api/src/apis/definitions/RouteResolutionApi.ts > packages/frontend-plugin-api/src/routing/index.ts > packages/frontend-plugin-api/src/routing/useRouteRef.tsx`
- **Modules (packages):** `packages/frontend-plugin-api`, `packages/frontend-internal`
- **File paths:**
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
  - `packages/frontend-plugin-api/src/apis/definitions/RouteResolutionApi.ts`
  - `packages/frontend-plugin-api/src/routing/index.ts`
  - `packages/frontend-plugin-api/src/routing/useRouteRef.tsx`
- **Proposed resolution strategy:** dependency inversion
- **Notes:** Break opaque/internal wiring from public barrels.

### Cycle #28

- **Cycle path:** `packages/frontend-internal/src/index.ts > packages/frontend-internal/src/wiring/index.ts > packages/frontend-internal/src/wiring/InternalExtensionDefinition.ts > packages/frontend-plugin-api/src/wiring/createExtension.ts > packages/frontend-plugin-api/src/wiring/createExtensionBlueprint.ts > packages/frontend-plugin-api/src/blueprints/PageBlueprint.tsx > packages/frontend-plugin-api/src/apis/definitions/RouteResolutionApi.ts > packages/frontend-plugin-api/src/routing/index.ts > packages/frontend-plugin-api/src/routing/useRouteRefParams.ts`
- **Modules (packages):** `packages/frontend-internal`, `packages/frontend-plugin-api`
- **File paths:**
  - `packages/frontend-internal/src/index.ts`
  - `packages/frontend-internal/src/wiring/index.ts`
  - `packages/frontend-internal/src/wiring/InternalExtensionDefinition.ts`
  - `packages/frontend-plugin-api/src/wiring/createExtension.ts`
  - `packages/frontend-plugin-api/src/wiring/createExtensionBlueprint.ts`
  - `packages/frontend-plugin-api/src/blueprints/PageBlueprint.tsx`
  - `packages/frontend-plugin-api/src/apis/definitions/RouteResolutionApi.ts`
  - `packages/frontend-plugin-api/src/routing/index.ts`
  - `packages/frontend-plugin-api/src/routing/useRouteRefParams.ts`
- **Proposed resolution strategy:** dependency inversion
- **Notes:** Break opaque/internal wiring from public barrels.

### Cycle #29

- **Cycle path:** `packages/frontend-plugin-api/src/apis/system/index.ts > packages/frontend-plugin-api/src/apis/system/ApiRef.ts > packages/frontend-internal/src/index.ts > packages/frontend-internal/src/wiring/index.ts > packages/frontend-internal/src/wiring/InternalExtensionDefinition.ts > packages/frontend-plugin-api/src/wiring/createExtension.ts > packages/frontend-plugin-api/src/wiring/createExtensionBlueprint.ts > packages/frontend-plugin-api/src/blueprints/PageBlueprint.tsx > packages/frontend-plugin-api/src/apis/definitions/RouteResolutionApi.ts > packages/frontend-plugin-api/src/routing/index.ts > packages/frontend-plugin-api/src/routing/useRouteRefParams.ts`
- **Modules (packages):** `packages/frontend-plugin-api`, `packages/frontend-internal`
- **File paths:**
  - `packages/frontend-plugin-api/src/apis/system/index.ts`
  - `packages/frontend-plugin-api/src/apis/system/ApiRef.ts`
  - `packages/frontend-internal/src/index.ts`
  - `packages/frontend-internal/src/wiring/index.ts`
  - `packages/frontend-internal/src/wiring/InternalExtensionDefinition.ts`
  - `packages/frontend-plugin-api/src/wiring/createExtension.ts`
  - `packages/frontend-plugin-api/src/wiring/createExtensionBlueprint.ts`
  - `packages/frontend-plugin-api/src/blueprints/PageBlueprint.tsx`
  - `packages/frontend-plugin-api/src/apis/definitions/RouteResolutionApi.ts`
  - `packages/frontend-plugin-api/src/routing/index.ts`
  - `packages/frontend-plugin-api/src/routing/useRouteRefParams.ts`
- **Proposed resolution strategy:** dependency inversion
- **Notes:** Break opaque/internal wiring from public barrels.

### Cycle #30

- **Cycle path:** `packages/frontend-plugin-api/src/apis/index.ts > packages/frontend-plugin-api/src/apis/definitions/index.ts > packages/frontend-plugin-api/src/apis/definitions/AlertApi.ts > packages/frontend-plugin-api/src/apis/system/index.ts > packages/frontend-plugin-api/src/apis/system/ApiRef.ts > packages/frontend-internal/src/index.ts > packages/frontend-internal/src/wiring/index.ts > packages/frontend-internal/src/wiring/InternalExtensionDefinition.ts > packages/frontend-plugin-api/src/wiring/createExtension.ts > packages/frontend-plugin-api/src/wiring/createExtensionBlueprint.ts > packages/frontend-plugin-api/src/blueprints/PageBlueprint.tsx`
- **Modules (packages):** `packages/frontend-plugin-api`, `packages/frontend-internal`
- **File paths:**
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
- **Proposed resolution strategy:** dependency inversion
- **Notes:** Break opaque/internal wiring from public barrels.

### Cycle #31

- **Cycle path:** `packages/frontend-plugin-api/src/apis/system/index.ts > packages/frontend-plugin-api/src/apis/system/ApiRef.ts > packages/frontend-internal/src/index.ts > packages/frontend-internal/src/wiring/index.ts > packages/frontend-internal/src/wiring/InternalExtensionDefinition.ts > packages/frontend-plugin-api/src/wiring/createExtension.ts > packages/frontend-plugin-api/src/wiring/createExtensionBlueprint.ts > packages/frontend-plugin-api/src/blueprints/PageBlueprint.tsx`
- **Modules (packages):** `packages/frontend-plugin-api`, `packages/frontend-internal`
- **File paths:**
  - `packages/frontend-plugin-api/src/apis/system/index.ts`
  - `packages/frontend-plugin-api/src/apis/system/ApiRef.ts`
  - `packages/frontend-internal/src/index.ts`
  - `packages/frontend-internal/src/wiring/index.ts`
  - `packages/frontend-internal/src/wiring/InternalExtensionDefinition.ts`
  - `packages/frontend-plugin-api/src/wiring/createExtension.ts`
  - `packages/frontend-plugin-api/src/wiring/createExtensionBlueprint.ts`
  - `packages/frontend-plugin-api/src/blueprints/PageBlueprint.tsx`
- **Proposed resolution strategy:** dependency inversion
- **Notes:** Break opaque/internal wiring from public barrels.

### Cycle #32

- **Cycle path:** `packages/frontend-internal/src/index.ts > packages/frontend-internal/src/wiring/index.ts > packages/frontend-internal/src/wiring/InternalExtensionDefinition.ts > packages/frontend-plugin-api/src/wiring/createExtension.ts > packages/frontend-plugin-api/src/wiring/createExtensionBlueprint.ts > packages/frontend-plugin-api/src/blueprints/PageBlueprint.tsx > packages/frontend-plugin-api/src/components/index.ts > packages/frontend-plugin-api/src/components/DefaultSwappableComponents.tsx > packages/frontend-plugin-api/src/components/createSwappableComponent.tsx`
- **Modules (packages):** `packages/frontend-internal`, `packages/frontend-plugin-api`
- **File paths:**
  - `packages/frontend-internal/src/index.ts`
  - `packages/frontend-internal/src/wiring/index.ts`
  - `packages/frontend-internal/src/wiring/InternalExtensionDefinition.ts`
  - `packages/frontend-plugin-api/src/wiring/createExtension.ts`
  - `packages/frontend-plugin-api/src/wiring/createExtensionBlueprint.ts`
  - `packages/frontend-plugin-api/src/blueprints/PageBlueprint.tsx`
  - `packages/frontend-plugin-api/src/components/index.ts`
  - `packages/frontend-plugin-api/src/components/DefaultSwappableComponents.tsx`
  - `packages/frontend-plugin-api/src/components/createSwappableComponent.tsx`
- **Proposed resolution strategy:** dependency inversion
- **Notes:** Break opaque/internal wiring from public barrels.

### Cycle #33

- **Cycle path:** `packages/frontend-plugin-api/src/apis/index.ts > packages/frontend-plugin-api/src/apis/definitions/index.ts > packages/frontend-plugin-api/src/apis/definitions/AlertApi.ts > packages/frontend-plugin-api/src/apis/system/index.ts > packages/frontend-plugin-api/src/apis/system/ApiRef.ts > packages/frontend-internal/src/index.ts > packages/frontend-internal/src/wiring/index.ts > packages/frontend-internal/src/wiring/InternalExtensionDefinition.ts > packages/frontend-plugin-api/src/wiring/createExtension.ts > packages/frontend-plugin-api/src/wiring/createExtensionBlueprint.ts > packages/frontend-plugin-api/src/blueprints/PageBlueprint.tsx > packages/frontend-plugin-api/src/components/index.ts > packages/frontend-plugin-api/src/components/DefaultSwappableComponents.tsx > packages/frontend-plugin-api/src/components/createSwappableComponent.tsx`
- **Modules (packages):** `packages/frontend-plugin-api`, `packages/frontend-internal`
- **File paths:**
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
  - `packages/frontend-plugin-api/src/components/DefaultSwappableComponents.tsx`
  - `packages/frontend-plugin-api/src/components/createSwappableComponent.tsx`
- **Proposed resolution strategy:** dependency inversion
- **Notes:** Break opaque/internal wiring from public barrels.

### Cycle #34

- **Cycle path:** `packages/core-plugin-api/src/analytics/Tracker.ts > packages/core-plugin-api/src/apis/index.ts > packages/core-plugin-api/src/apis/definitions/index.ts > packages/core-plugin-api/src/apis/definitions/AlertApi.ts > packages/frontend-plugin-api/src/index.ts > packages/frontend-plugin-api/src/analytics/index.ts > packages/frontend-plugin-api/src/analytics/useAnalytics.tsx > packages/frontend-plugin-api/src/analytics/Tracker.ts > packages/frontend-plugin-api/src/apis/index.ts > packages/frontend-plugin-api/src/apis/definitions/index.ts > packages/frontend-plugin-api/src/apis/definitions/AlertApi.ts > packages/frontend-plugin-api/src/apis/system/index.ts > packages/frontend-plugin-api/src/apis/system/ApiRef.ts > packages/frontend-internal/src/index.ts > packages/frontend-internal/src/wiring/index.ts > packages/frontend-internal/src/wiring/InternalExtensionDefinition.ts > packages/frontend-plugin-api/src/wiring/createExtension.ts > packages/frontend-plugin-api/src/wiring/createExtensionBlueprint.ts > packages/frontend-plugin-api/src/blueprints/PageBlueprint.tsx > packages/frontend-plugin-api/src/components/index.ts > packages/frontend-plugin-api/src/components/ExtensionBoundary.tsx`
- **Modules (packages):** `packages/core-plugin-api`, `packages/frontend-plugin-api`, `packages/frontend-internal`
- **File paths:**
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
- **Proposed resolution strategy:** dependency inversion
- **Notes:** Break opaque/internal wiring from public barrels.

### Cycle #35

- **Cycle path:** `packages/frontend-plugin-api/src/analytics/index.ts > packages/frontend-plugin-api/src/analytics/useAnalytics.tsx > packages/frontend-plugin-api/src/analytics/Tracker.ts > packages/frontend-plugin-api/src/apis/index.ts > packages/frontend-plugin-api/src/apis/definitions/index.ts > packages/frontend-plugin-api/src/apis/definitions/AlertApi.ts > packages/frontend-plugin-api/src/apis/system/index.ts > packages/frontend-plugin-api/src/apis/system/ApiRef.ts > packages/frontend-internal/src/index.ts > packages/frontend-internal/src/wiring/index.ts > packages/frontend-internal/src/wiring/InternalExtensionDefinition.ts > packages/frontend-plugin-api/src/wiring/createExtension.ts > packages/frontend-plugin-api/src/wiring/createExtensionBlueprint.ts > packages/frontend-plugin-api/src/blueprints/PageBlueprint.tsx > packages/frontend-plugin-api/src/components/index.ts > packages/frontend-plugin-api/src/components/ExtensionBoundary.tsx`
- **Modules (packages):** `packages/frontend-plugin-api`, `packages/frontend-internal`
- **File paths:**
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
- **Proposed resolution strategy:** dependency inversion
- **Notes:** Break opaque/internal wiring from public barrels.

### Cycle #36

- **Cycle path:** `packages/frontend-plugin-api/src/apis/system/index.ts > packages/frontend-plugin-api/src/apis/system/ApiRef.ts > packages/frontend-internal/src/index.ts > packages/frontend-internal/src/wiring/index.ts > packages/frontend-internal/src/wiring/InternalExtensionDefinition.ts > packages/frontend-plugin-api/src/wiring/createExtension.ts > packages/frontend-plugin-api/src/wiring/createExtensionBlueprint.ts > packages/frontend-plugin-api/src/blueprints/PageBlueprint.tsx > packages/frontend-plugin-api/src/components/index.ts > packages/frontend-plugin-api/src/components/ExtensionBoundary.tsx > packages/frontend-plugin-api/src/apis/definitions/PluginWrapperApi.ts`
- **Modules (packages):** `packages/frontend-plugin-api`, `packages/frontend-internal`
- **File paths:**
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
  - `packages/frontend-plugin-api/src/apis/definitions/PluginWrapperApi.ts`
- **Proposed resolution strategy:** dependency inversion
- **Notes:** Break opaque/internal wiring from public barrels.

### Cycle #37

- **Cycle path:** `packages/frontend-plugin-api/src/apis/index.ts > packages/frontend-plugin-api/src/apis/definitions/index.ts > packages/frontend-plugin-api/src/apis/definitions/AlertApi.ts > packages/frontend-plugin-api/src/apis/system/index.ts > packages/frontend-plugin-api/src/apis/system/ApiRef.ts > packages/frontend-internal/src/index.ts > packages/frontend-internal/src/wiring/index.ts > packages/frontend-internal/src/wiring/InternalExtensionDefinition.ts > packages/frontend-plugin-api/src/wiring/createExtension.ts > packages/frontend-plugin-api/src/wiring/createExtensionBlueprint.ts > packages/frontend-plugin-api/src/blueprints/PageBlueprint.tsx > packages/frontend-plugin-api/src/components/index.ts > packages/frontend-plugin-api/src/components/ExtensionBoundary.tsx`
- **Modules (packages):** `packages/frontend-plugin-api`, `packages/frontend-internal`
- **File paths:**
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
- **Proposed resolution strategy:** dependency inversion
- **Notes:** Break opaque/internal wiring from public barrels.

### Cycle #38

- **Cycle path:** `packages/frontend-plugin-api/src/apis/index.ts > packages/frontend-plugin-api/src/apis/definitions/index.ts > packages/frontend-plugin-api/src/apis/definitions/AlertApi.ts > packages/frontend-plugin-api/src/apis/system/index.ts > packages/frontend-plugin-api/src/apis/system/ApiRef.ts > packages/frontend-internal/src/index.ts > packages/frontend-internal/src/wiring/index.ts > packages/frontend-internal/src/wiring/InternalExtensionDefinition.ts > packages/frontend-plugin-api/src/wiring/createExtension.ts > packages/frontend-plugin-api/src/wiring/createExtensionBlueprint.ts > packages/frontend-plugin-api/src/blueprints/PageBlueprint.tsx > packages/frontend-plugin-api/src/components/index.ts > packages/frontend-plugin-api/src/components/ExtensionBoundary.tsx > packages/frontend-plugin-api/src/components/ErrorApiBoundary.tsx`
- **Modules (packages):** `packages/frontend-plugin-api`, `packages/frontend-internal`
- **File paths:**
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
  - `packages/frontend-plugin-api/src/components/ErrorApiBoundary.tsx`
- **Proposed resolution strategy:** dependency inversion
- **Notes:** Break opaque/internal wiring from public barrels.

### Cycle #39

- **Cycle path:** `packages/frontend-plugin-api/src/apis/system/index.ts > packages/frontend-plugin-api/src/apis/system/ApiRef.ts > packages/frontend-internal/src/index.ts > packages/frontend-internal/src/wiring/index.ts > packages/frontend-internal/src/wiring/InternalExtensionDefinition.ts > packages/frontend-plugin-api/src/wiring/createExtension.ts > packages/frontend-plugin-api/src/wiring/createExtensionBlueprint.ts > packages/frontend-plugin-api/src/blueprints/PageBlueprint.tsx > packages/frontend-plugin-api/src/components/index.ts > packages/frontend-plugin-api/src/components/ExtensionBoundary.tsx > packages/frontend-plugin-api/src/components/ErrorDisplayBoundary.tsx > packages/frontend-plugin-api/src/wiring/index.ts > packages/frontend-plugin-api/src/wiring/coreExtensionData.ts > packages/frontend-plugin-api/src/translation/TranslationRef.ts > packages/frontend-plugin-api/src/apis/definitions/TranslationApi.ts`
- **Modules (packages):** `packages/frontend-plugin-api`, `packages/frontend-internal`
- **File paths:**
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
  - `packages/frontend-plugin-api/src/components/ErrorDisplayBoundary.tsx`
  - `packages/frontend-plugin-api/src/wiring/index.ts`
  - `packages/frontend-plugin-api/src/wiring/coreExtensionData.ts`
  - `packages/frontend-plugin-api/src/translation/TranslationRef.ts`
  - `packages/frontend-plugin-api/src/apis/definitions/TranslationApi.ts`
- **Proposed resolution strategy:** dependency inversion
- **Notes:** Break opaque/internal wiring from public barrels.

### Cycle #40

- **Cycle path:** `packages/frontend-plugin-api/src/translation/TranslationRef.ts > packages/frontend-plugin-api/src/apis/definitions/TranslationApi.ts > packages/frontend-plugin-api/src/translation/index.ts > packages/frontend-plugin-api/src/translation/TranslationMessages.ts`
- **Modules (packages):** `packages/frontend-plugin-api`
- **File paths:**
  - `packages/frontend-plugin-api/src/translation/TranslationRef.ts`
  - `packages/frontend-plugin-api/src/apis/definitions/TranslationApi.ts`
  - `packages/frontend-plugin-api/src/translation/index.ts`
  - `packages/frontend-plugin-api/src/translation/TranslationMessages.ts`
- **Proposed resolution strategy:** import restructuring
- **Notes:** Same-package barrel/index cycle; prefer direct file imports.

### Cycle #41

- **Cycle path:** `packages/frontend-plugin-api/src/translation/TranslationRef.ts > packages/frontend-plugin-api/src/apis/definitions/TranslationApi.ts > packages/frontend-plugin-api/src/translation/index.ts`
- **Modules (packages):** `packages/frontend-plugin-api`
- **File paths:**
  - `packages/frontend-plugin-api/src/translation/TranslationRef.ts`
  - `packages/frontend-plugin-api/src/apis/definitions/TranslationApi.ts`
  - `packages/frontend-plugin-api/src/translation/index.ts`
- **Proposed resolution strategy:** import restructuring
- **Notes:** Same-package barrel/index cycle; prefer direct file imports.

### Cycle #42

- **Cycle path:** `packages/frontend-plugin-api/src/translation/TranslationRef.ts > packages/frontend-plugin-api/src/apis/definitions/TranslationApi.ts > packages/frontend-plugin-api/src/translation/index.ts > packages/frontend-plugin-api/src/translation/TranslationResource.ts`
- **Modules (packages):** `packages/frontend-plugin-api`
- **File paths:**
  - `packages/frontend-plugin-api/src/translation/TranslationRef.ts`
  - `packages/frontend-plugin-api/src/apis/definitions/TranslationApi.ts`
  - `packages/frontend-plugin-api/src/translation/index.ts`
  - `packages/frontend-plugin-api/src/translation/TranslationResource.ts`
- **Proposed resolution strategy:** import restructuring
- **Notes:** Same-package barrel/index cycle; prefer direct file imports.

### Cycle #43

- **Cycle path:** `packages/frontend-plugin-api/src/apis/definitions/TranslationApi.ts > packages/frontend-plugin-api/src/translation/index.ts > packages/frontend-plugin-api/src/translation/useTranslationRef.ts`
- **Modules (packages):** `packages/frontend-plugin-api`
- **File paths:**
  - `packages/frontend-plugin-api/src/apis/definitions/TranslationApi.ts`
  - `packages/frontend-plugin-api/src/translation/index.ts`
  - `packages/frontend-plugin-api/src/translation/useTranslationRef.ts`
- **Proposed resolution strategy:** import restructuring
- **Notes:** Same-package barrel/index cycle; prefer direct file imports.

### Cycle #44

- **Cycle path:** `packages/frontend-plugin-api/src/apis/index.ts > packages/frontend-plugin-api/src/apis/definitions/index.ts > packages/frontend-plugin-api/src/apis/definitions/AlertApi.ts > packages/frontend-plugin-api/src/apis/system/index.ts > packages/frontend-plugin-api/src/apis/system/ApiRef.ts > packages/frontend-internal/src/index.ts > packages/frontend-internal/src/wiring/index.ts > packages/frontend-internal/src/wiring/InternalExtensionDefinition.ts > packages/frontend-plugin-api/src/wiring/createExtension.ts > packages/frontend-plugin-api/src/wiring/createExtensionBlueprint.ts > packages/frontend-plugin-api/src/blueprints/PageBlueprint.tsx > packages/frontend-plugin-api/src/components/index.ts > packages/frontend-plugin-api/src/components/ExtensionBoundary.tsx > packages/frontend-plugin-api/src/components/ErrorDisplayBoundary.tsx > packages/frontend-plugin-api/src/wiring/index.ts > packages/frontend-plugin-api/src/wiring/coreExtensionData.ts > packages/frontend-plugin-api/src/translation/TranslationRef.ts > packages/frontend-plugin-api/src/apis/definitions/TranslationApi.ts > packages/frontend-plugin-api/src/translation/index.ts > packages/frontend-plugin-api/src/translation/useTranslationRef.ts`
- **Modules (packages):** `packages/frontend-plugin-api`, `packages/frontend-internal`
- **File paths:**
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
  - `packages/frontend-plugin-api/src/components/ErrorDisplayBoundary.tsx`
  - `packages/frontend-plugin-api/src/wiring/index.ts`
  - `packages/frontend-plugin-api/src/wiring/coreExtensionData.ts`
  - `packages/frontend-plugin-api/src/translation/TranslationRef.ts`
  - `packages/frontend-plugin-api/src/apis/definitions/TranslationApi.ts`
  - `packages/frontend-plugin-api/src/translation/index.ts`
  - `packages/frontend-plugin-api/src/translation/useTranslationRef.ts`
- **Proposed resolution strategy:** dependency inversion
- **Notes:** Break opaque/internal wiring from public barrels.

### Cycle #45

- **Cycle path:** `packages/frontend-plugin-api/src/translation/TranslationRef.ts > packages/frontend-plugin-api/src/apis/definitions/TranslationApi.ts > packages/frontend-plugin-api/src/translation/index.ts > packages/frontend-plugin-api/src/translation/useTranslationRef.ts`
- **Modules (packages):** `packages/frontend-plugin-api`
- **File paths:**
  - `packages/frontend-plugin-api/src/translation/TranslationRef.ts`
  - `packages/frontend-plugin-api/src/apis/definitions/TranslationApi.ts`
  - `packages/frontend-plugin-api/src/translation/index.ts`
  - `packages/frontend-plugin-api/src/translation/useTranslationRef.ts`
- **Proposed resolution strategy:** import restructuring
- **Notes:** Same-package barrel/index cycle; prefer direct file imports.

### Cycle #46

- **Cycle path:** `packages/frontend-plugin-api/src/wiring/createExtension.ts > packages/frontend-plugin-api/src/wiring/createExtensionBlueprint.ts > packages/frontend-plugin-api/src/blueprints/PageBlueprint.tsx > packages/frontend-plugin-api/src/components/index.ts > packages/frontend-plugin-api/src/components/ExtensionBoundary.tsx > packages/frontend-plugin-api/src/components/ErrorDisplayBoundary.tsx > packages/frontend-plugin-api/src/wiring/index.ts`
- **Modules (packages):** `packages/frontend-plugin-api`
- **File paths:**
  - `packages/frontend-plugin-api/src/wiring/createExtension.ts`
  - `packages/frontend-plugin-api/src/wiring/createExtensionBlueprint.ts`
  - `packages/frontend-plugin-api/src/blueprints/PageBlueprint.tsx`
  - `packages/frontend-plugin-api/src/components/index.ts`
  - `packages/frontend-plugin-api/src/components/ExtensionBoundary.tsx`
  - `packages/frontend-plugin-api/src/components/ErrorDisplayBoundary.tsx`
  - `packages/frontend-plugin-api/src/wiring/index.ts`
- **Proposed resolution strategy:** import restructuring
- **Notes:** Same-package barrel/index cycle; prefer direct file imports.

### Cycle #47

- **Cycle path:** `packages/frontend-plugin-api/src/wiring/createExtensionBlueprint.ts > packages/frontend-plugin-api/src/blueprints/PageBlueprint.tsx > packages/frontend-plugin-api/src/components/index.ts > packages/frontend-plugin-api/src/components/ExtensionBoundary.tsx > packages/frontend-plugin-api/src/components/ErrorDisplayBoundary.tsx > packages/frontend-plugin-api/src/wiring/index.ts`
- **Modules (packages):** `packages/frontend-plugin-api`
- **File paths:**
  - `packages/frontend-plugin-api/src/wiring/createExtensionBlueprint.ts`
  - `packages/frontend-plugin-api/src/blueprints/PageBlueprint.tsx`
  - `packages/frontend-plugin-api/src/components/index.ts`
  - `packages/frontend-plugin-api/src/components/ExtensionBoundary.tsx`
  - `packages/frontend-plugin-api/src/components/ErrorDisplayBoundary.tsx`
  - `packages/frontend-plugin-api/src/wiring/index.ts`
- **Proposed resolution strategy:** import restructuring
- **Notes:** Same-package barrel/index cycle; prefer direct file imports.

### Cycle #48

- **Cycle path:** `packages/frontend-internal/src/index.ts > packages/frontend-internal/src/wiring/index.ts > packages/frontend-internal/src/wiring/InternalExtensionDefinition.ts > packages/frontend-plugin-api/src/wiring/createExtension.ts > packages/frontend-plugin-api/src/wiring/createExtensionBlueprint.ts > packages/frontend-plugin-api/src/blueprints/PageBlueprint.tsx > packages/frontend-plugin-api/src/components/index.ts > packages/frontend-plugin-api/src/components/ExtensionBoundary.tsx > packages/frontend-plugin-api/src/components/ErrorDisplayBoundary.tsx > packages/frontend-plugin-api/src/wiring/index.ts > packages/frontend-plugin-api/src/wiring/createExtensionInput.ts`
- **Modules (packages):** `packages/frontend-internal`, `packages/frontend-plugin-api`
- **File paths:**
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
- **Proposed resolution strategy:** dependency inversion
- **Notes:** Break opaque/internal wiring from public barrels.

### Cycle #49

- **Cycle path:** `packages/frontend-plugin-api/src/apis/definitions/index.ts > packages/frontend-plugin-api/src/apis/definitions/AlertApi.ts > packages/frontend-plugin-api/src/apis/system/index.ts > packages/frontend-plugin-api/src/apis/system/ApiRef.ts > packages/frontend-internal/src/index.ts > packages/frontend-internal/src/wiring/index.ts > packages/frontend-internal/src/wiring/InternalExtensionDefinition.ts > packages/frontend-plugin-api/src/wiring/createExtension.ts > packages/frontend-plugin-api/src/wiring/createExtensionBlueprint.ts > packages/frontend-plugin-api/src/blueprints/PageBlueprint.tsx > packages/frontend-plugin-api/src/components/index.ts > packages/frontend-plugin-api/src/components/ExtensionBoundary.tsx > packages/frontend-plugin-api/src/components/ErrorDisplayBoundary.tsx > packages/frontend-plugin-api/src/wiring/index.ts > packages/frontend-plugin-api/src/wiring/createFrontendFeatureLoader.ts`
- **Modules (packages):** `packages/frontend-plugin-api`, `packages/frontend-internal`
- **File paths:**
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
  - `packages/frontend-plugin-api/src/components/ErrorDisplayBoundary.tsx`
  - `packages/frontend-plugin-api/src/wiring/index.ts`
  - `packages/frontend-plugin-api/src/wiring/createFrontendFeatureLoader.ts`
- **Proposed resolution strategy:** dependency inversion
- **Notes:** Break opaque/internal wiring from public barrels.

### Cycle #50

- **Cycle path:** `packages/frontend-plugin-api/src/wiring/createExtension.ts > packages/frontend-plugin-api/src/wiring/createExtensionBlueprint.ts > packages/frontend-plugin-api/src/blueprints/PageBlueprint.tsx > packages/frontend-plugin-api/src/components/index.ts > packages/frontend-plugin-api/src/components/ExtensionBoundary.tsx > packages/frontend-plugin-api/src/components/ErrorDisplayBoundary.tsx > packages/frontend-plugin-api/src/wiring/index.ts > packages/frontend-plugin-api/src/wiring/createFrontendFeatureLoader.ts > packages/frontend-plugin-api/src/wiring/types.ts`
- **Modules (packages):** `packages/frontend-plugin-api`
- **File paths:**
  - `packages/frontend-plugin-api/src/wiring/createExtension.ts`
  - `packages/frontend-plugin-api/src/wiring/createExtensionBlueprint.ts`
  - `packages/frontend-plugin-api/src/blueprints/PageBlueprint.tsx`
  - `packages/frontend-plugin-api/src/components/index.ts`
  - `packages/frontend-plugin-api/src/components/ExtensionBoundary.tsx`
  - `packages/frontend-plugin-api/src/components/ErrorDisplayBoundary.tsx`
  - `packages/frontend-plugin-api/src/wiring/index.ts`
  - `packages/frontend-plugin-api/src/wiring/createFrontendFeatureLoader.ts`
  - `packages/frontend-plugin-api/src/wiring/types.ts`
- **Proposed resolution strategy:** import restructuring
- **Notes:** Same-package barrel/index cycle; prefer direct file imports.

### Cycle #51

- **Cycle path:** `packages/frontend-plugin-api/src/wiring/createExtension.ts > packages/frontend-plugin-api/src/wiring/createExtensionBlueprint.ts > packages/frontend-plugin-api/src/blueprints/PageBlueprint.tsx > packages/frontend-plugin-api/src/components/index.ts > packages/frontend-plugin-api/src/components/ExtensionBoundary.tsx > packages/frontend-plugin-api/src/components/ErrorDisplayBoundary.tsx > packages/frontend-plugin-api/src/wiring/index.ts > packages/frontend-plugin-api/src/wiring/createFrontendFeatureLoader.ts > packages/frontend-plugin-api/src/wiring/types.ts > packages/frontend-plugin-api/src/wiring/createFrontendModule.ts`
- **Modules (packages):** `packages/frontend-plugin-api`
- **File paths:**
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
- **Proposed resolution strategy:** import restructuring
- **Notes:** Same-package barrel/index cycle; prefer direct file imports.

### Cycle #52

- **Cycle path:** `packages/frontend-internal/src/index.ts > packages/frontend-internal/src/wiring/index.ts > packages/frontend-internal/src/wiring/InternalExtensionDefinition.ts > packages/frontend-plugin-api/src/wiring/createExtension.ts > packages/frontend-plugin-api/src/wiring/createExtensionBlueprint.ts > packages/frontend-plugin-api/src/blueprints/PageBlueprint.tsx > packages/frontend-plugin-api/src/components/index.ts > packages/frontend-plugin-api/src/components/ExtensionBoundary.tsx > packages/frontend-plugin-api/src/components/ErrorDisplayBoundary.tsx > packages/frontend-plugin-api/src/wiring/index.ts > packages/frontend-plugin-api/src/wiring/createFrontendFeatureLoader.ts > packages/frontend-plugin-api/src/wiring/types.ts > packages/frontend-plugin-api/src/wiring/createFrontendModule.ts > packages/frontend-plugin-api/src/wiring/resolveExtensionDefinition.ts`
- **Modules (packages):** `packages/frontend-internal`, `packages/frontend-plugin-api`
- **File paths:**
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
- **Proposed resolution strategy:** dependency inversion
- **Notes:** Break opaque/internal wiring from public barrels.

### Cycle #53

- **Cycle path:** `packages/frontend-plugin-api/src/apis/index.ts > packages/frontend-plugin-api/src/apis/definitions/index.ts > packages/frontend-plugin-api/src/apis/definitions/AlertApi.ts > packages/frontend-plugin-api/src/apis/system/index.ts > packages/frontend-plugin-api/src/apis/system/ApiRef.ts > packages/frontend-internal/src/index.ts > packages/frontend-internal/src/wiring/index.ts > packages/frontend-internal/src/wiring/InternalExtensionDefinition.ts > packages/frontend-plugin-api/src/wiring/createExtension.ts > packages/frontend-plugin-api/src/wiring/createExtensionBlueprint.ts > packages/frontend-plugin-api/src/blueprints/PageBlueprint.tsx > packages/frontend-plugin-api/src/components/index.ts > packages/frontend-plugin-api/src/components/ExtensionBoundary.tsx > packages/frontend-plugin-api/src/components/ErrorDisplayBoundary.tsx > packages/frontend-plugin-api/src/wiring/index.ts > packages/frontend-plugin-api/src/wiring/createFrontendFeatureLoader.ts > packages/frontend-plugin-api/src/wiring/types.ts > packages/frontend-plugin-api/src/wiring/createFrontendModule.ts > packages/frontend-plugin-api/src/wiring/resolveExtensionDefinition.ts`
- **Modules (packages):** `packages/frontend-plugin-api`, `packages/frontend-internal`
- **File paths:**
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
  - `packages/frontend-plugin-api/src/components/ErrorDisplayBoundary.tsx`
  - `packages/frontend-plugin-api/src/wiring/index.ts`
  - `packages/frontend-plugin-api/src/wiring/createFrontendFeatureLoader.ts`
  - `packages/frontend-plugin-api/src/wiring/types.ts`
  - `packages/frontend-plugin-api/src/wiring/createFrontendModule.ts`
  - `packages/frontend-plugin-api/src/wiring/resolveExtensionDefinition.ts`
- **Proposed resolution strategy:** dependency inversion
- **Notes:** Break opaque/internal wiring from public barrels.

### Cycle #54

- **Cycle path:** `packages/frontend-plugin-api/src/wiring/createExtension.ts > packages/frontend-plugin-api/src/wiring/createExtensionBlueprint.ts > packages/frontend-plugin-api/src/blueprints/PageBlueprint.tsx > packages/frontend-plugin-api/src/components/index.ts > packages/frontend-plugin-api/src/components/ExtensionBoundary.tsx > packages/frontend-plugin-api/src/components/ErrorDisplayBoundary.tsx > packages/frontend-plugin-api/src/wiring/index.ts > packages/frontend-plugin-api/src/wiring/createFrontendFeatureLoader.ts > packages/frontend-plugin-api/src/wiring/types.ts > packages/frontend-plugin-api/src/wiring/createFrontendModule.ts > packages/frontend-plugin-api/src/wiring/resolveExtensionDefinition.ts`
- **Modules (packages):** `packages/frontend-plugin-api`
- **File paths:**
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
- **Proposed resolution strategy:** import restructuring
- **Notes:** Same-package barrel/index cycle; prefer direct file imports.

### Cycle #55

- **Cycle path:** `packages/frontend-plugin-api/src/wiring/types.ts > packages/frontend-plugin-api/src/wiring/createFrontendModule.ts`
- **Modules (packages):** `packages/frontend-plugin-api`
- **File paths:**
  - `packages/frontend-plugin-api/src/wiring/types.ts`
  - `packages/frontend-plugin-api/src/wiring/createFrontendModule.ts`
- **Proposed resolution strategy:** import restructuring
- **Notes:** Same-package barrel/index cycle; prefer direct file imports.

### Cycle #56

- **Cycle path:** `packages/frontend-internal/src/index.ts > packages/frontend-internal/src/wiring/index.ts > packages/frontend-internal/src/wiring/InternalExtensionDefinition.ts > packages/frontend-plugin-api/src/wiring/createExtension.ts > packages/frontend-plugin-api/src/wiring/createExtensionBlueprint.ts > packages/frontend-plugin-api/src/blueprints/PageBlueprint.tsx > packages/frontend-plugin-api/src/components/index.ts > packages/frontend-plugin-api/src/components/ExtensionBoundary.tsx > packages/frontend-plugin-api/src/components/ErrorDisplayBoundary.tsx > packages/frontend-plugin-api/src/wiring/index.ts > packages/frontend-plugin-api/src/wiring/createFrontendFeatureLoader.ts > packages/frontend-plugin-api/src/wiring/types.ts > packages/frontend-plugin-api/src/wiring/createFrontendPlugin.ts`
- **Modules (packages):** `packages/frontend-internal`, `packages/frontend-plugin-api`
- **File paths:**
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
- **Proposed resolution strategy:** dependency inversion
- **Notes:** Break opaque/internal wiring from public barrels.

### Cycle #57

- **Cycle path:** `packages/frontend-plugin-api/src/wiring/createExtension.ts > packages/frontend-plugin-api/src/wiring/createExtensionBlueprint.ts > packages/frontend-plugin-api/src/blueprints/PageBlueprint.tsx > packages/frontend-plugin-api/src/components/index.ts > packages/frontend-plugin-api/src/components/ExtensionBoundary.tsx > packages/frontend-plugin-api/src/components/ErrorDisplayBoundary.tsx > packages/frontend-plugin-api/src/wiring/index.ts > packages/frontend-plugin-api/src/wiring/createFrontendFeatureLoader.ts > packages/frontend-plugin-api/src/wiring/types.ts > packages/frontend-plugin-api/src/wiring/createFrontendPlugin.ts > packages/frontend-plugin-api/src/wiring/MakeSortedExtensionsMap.ts`
- **Modules (packages):** `packages/frontend-plugin-api`
- **File paths:**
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
  - `packages/frontend-plugin-api/src/wiring/MakeSortedExtensionsMap.ts`
- **Proposed resolution strategy:** import restructuring
- **Notes:** Same-package barrel/index cycle; prefer direct file imports.

### Cycle #58

- **Cycle path:** `packages/frontend-plugin-api/src/wiring/createExtension.ts > packages/frontend-plugin-api/src/wiring/createExtensionBlueprint.ts > packages/frontend-plugin-api/src/blueprints/PageBlueprint.tsx > packages/frontend-plugin-api/src/components/index.ts > packages/frontend-plugin-api/src/components/ExtensionBoundary.tsx > packages/frontend-plugin-api/src/components/ErrorDisplayBoundary.tsx > packages/frontend-plugin-api/src/wiring/index.ts > packages/frontend-plugin-api/src/wiring/createFrontendFeatureLoader.ts > packages/frontend-plugin-api/src/wiring/types.ts > packages/frontend-plugin-api/src/wiring/createFrontendPlugin.ts`
- **Modules (packages):** `packages/frontend-plugin-api`
- **File paths:**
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
- **Proposed resolution strategy:** import restructuring
- **Notes:** Same-package barrel/index cycle; prefer direct file imports.

### Cycle #59

- **Cycle path:** `packages/frontend-plugin-api/src/wiring/types.ts > packages/frontend-plugin-api/src/wiring/createFrontendPlugin.ts`
- **Modules (packages):** `packages/frontend-plugin-api`
- **File paths:**
  - `packages/frontend-plugin-api/src/wiring/types.ts`
  - `packages/frontend-plugin-api/src/wiring/createFrontendPlugin.ts`
- **Proposed resolution strategy:** import restructuring
- **Notes:** Same-package barrel/index cycle; prefer direct file imports.

### Cycle #60

- **Cycle path:** `packages/frontend-plugin-api/src/wiring/createExtension.ts > packages/frontend-plugin-api/src/wiring/createExtensionBlueprint.ts`
- **Modules (packages):** `packages/frontend-plugin-api`
- **File paths:**
  - `packages/frontend-plugin-api/src/wiring/createExtension.ts`
  - `packages/frontend-plugin-api/src/wiring/createExtensionBlueprint.ts`
- **Proposed resolution strategy:** import restructuring
- **Notes:** Same-package barrel/index cycle; prefer direct file imports.

### Cycle #61

- **Cycle path:** `packages/frontend-internal/src/index.ts > packages/frontend-internal/src/wiring/index.ts > packages/frontend-internal/src/wiring/InternalExtensionDefinition.ts > packages/frontend-plugin-api/src/wiring/createExtension.ts > packages/frontend-plugin-api/src/wiring/createExtensionBlueprint.ts > packages/frontend-plugin-api/src/wiring/resolveInputOverrides.ts`
- **Modules (packages):** `packages/frontend-internal`, `packages/frontend-plugin-api`
- **File paths:**
  - `packages/frontend-internal/src/index.ts`
  - `packages/frontend-internal/src/wiring/index.ts`
  - `packages/frontend-internal/src/wiring/InternalExtensionDefinition.ts`
  - `packages/frontend-plugin-api/src/wiring/createExtension.ts`
  - `packages/frontend-plugin-api/src/wiring/createExtensionBlueprint.ts`
  - `packages/frontend-plugin-api/src/wiring/resolveInputOverrides.ts`
- **Proposed resolution strategy:** dependency inversion
- **Notes:** Break opaque/internal wiring from public barrels.

### Cycle #62

- **Cycle path:** `packages/frontend-plugin-api/src/apis/index.ts > packages/frontend-plugin-api/src/apis/definitions/index.ts > packages/frontend-plugin-api/src/apis/definitions/AlertApi.ts > packages/frontend-plugin-api/src/apis/system/index.ts > packages/frontend-plugin-api/src/apis/system/ApiRef.ts > packages/frontend-internal/src/index.ts > packages/frontend-internal/src/wiring/index.ts > packages/frontend-internal/src/wiring/InternalExtensionDefinition.ts > packages/frontend-plugin-api/src/wiring/createExtension.ts > packages/frontend-plugin-api/src/wiring/createExtensionBlueprint.ts > packages/frontend-plugin-api/src/wiring/resolveInputOverrides.ts`
- **Modules (packages):** `packages/frontend-plugin-api`, `packages/frontend-internal`
- **File paths:**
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
  - `packages/frontend-plugin-api/src/wiring/resolveInputOverrides.ts`
- **Proposed resolution strategy:** dependency inversion
- **Notes:** Break opaque/internal wiring from public barrels.

### Cycle #63

- **Cycle path:** `packages/frontend-plugin-api/src/index.ts > packages/frontend-plugin-api/src/analytics/index.ts > packages/frontend-plugin-api/src/analytics/useAnalytics.tsx > packages/frontend-plugin-api/src/analytics/Tracker.ts > packages/frontend-plugin-api/src/apis/index.ts > packages/frontend-plugin-api/src/apis/definitions/index.ts > packages/frontend-plugin-api/src/apis/definitions/AlertApi.ts > packages/frontend-plugin-api/src/apis/system/index.ts > packages/frontend-plugin-api/src/apis/system/ApiRef.ts > packages/frontend-internal/src/index.ts > packages/frontend-internal/src/wiring/index.ts > packages/frontend-internal/src/wiring/InternalExtensionInput.ts`
- **Modules (packages):** `packages/frontend-plugin-api`, `packages/frontend-internal`
- **File paths:**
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
  - `packages/frontend-internal/src/wiring/InternalExtensionInput.ts`
- **Proposed resolution strategy:** dependency inversion
- **Notes:** Break opaque/internal wiring from public barrels.

### Cycle #64

- **Cycle path:** `packages/frontend-plugin-api/src/index.ts > packages/frontend-plugin-api/src/analytics/index.ts > packages/frontend-plugin-api/src/analytics/useAnalytics.tsx > packages/frontend-plugin-api/src/analytics/Tracker.ts > packages/frontend-plugin-api/src/apis/index.ts > packages/frontend-plugin-api/src/apis/definitions/index.ts > packages/frontend-plugin-api/src/apis/definitions/AlertApi.ts > packages/frontend-plugin-api/src/apis/system/index.ts > packages/frontend-plugin-api/src/apis/system/ApiRef.ts > packages/frontend-internal/src/index.ts > packages/frontend-internal/src/wiring/index.ts > packages/frontend-internal/src/wiring/InternalFrontendPlugin.ts`
- **Modules (packages):** `packages/frontend-plugin-api`, `packages/frontend-internal`
- **File paths:**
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
  - `packages/frontend-internal/src/wiring/InternalFrontendPlugin.ts`
- **Proposed resolution strategy:** dependency inversion
- **Notes:** Break opaque/internal wiring from public barrels.

### Cycle #65

- **Cycle path:** `packages/frontend-plugin-api/src/index.ts > packages/frontend-plugin-api/src/analytics/index.ts > packages/frontend-plugin-api/src/analytics/useAnalytics.tsx > packages/frontend-plugin-api/src/analytics/Tracker.ts > packages/frontend-plugin-api/src/apis/index.ts > packages/frontend-plugin-api/src/apis/definitions/index.ts > packages/frontend-plugin-api/src/apis/definitions/AlertApi.ts > packages/frontend-plugin-api/src/apis/system/index.ts > packages/frontend-plugin-api/src/apis/system/ApiRef.ts > packages/frontend-internal/src/index.ts > packages/frontend-internal/src/wiring/index.ts > packages/frontend-internal/src/wiring/InternalSwappableComponentRef.ts`
- **Modules (packages):** `packages/frontend-plugin-api`, `packages/frontend-internal`
- **File paths:**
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
  - `packages/frontend-internal/src/wiring/InternalSwappableComponentRef.ts`
- **Proposed resolution strategy:** dependency inversion
- **Notes:** Break opaque/internal wiring from public barrels.

### Cycle #66

- **Cycle path:** `packages/frontend-plugin-api/src/index.ts > packages/frontend-plugin-api/src/analytics/index.ts > packages/frontend-plugin-api/src/analytics/useAnalytics.tsx > packages/frontend-plugin-api/src/analytics/Tracker.ts > packages/frontend-plugin-api/src/apis/index.ts > packages/frontend-plugin-api/src/apis/definitions/index.ts > packages/frontend-plugin-api/src/apis/definitions/AlertApi.ts > packages/frontend-plugin-api/src/apis/system/index.ts > packages/frontend-plugin-api/src/apis/system/ApiRef.ts > packages/frontend-internal/src/index.ts > packages/frontend-internal/src/wiring/index.ts > packages/frontend-internal/src/wiring/createExtensionDataContainer.ts`
- **Modules (packages):** `packages/frontend-plugin-api`, `packages/frontend-internal`
- **File paths:**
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
  - `packages/frontend-internal/src/wiring/createExtensionDataContainer.ts`
- **Proposed resolution strategy:** dependency inversion
- **Notes:** Break opaque/internal wiring from public barrels.

### Cycle #67

- **Cycle path:** `packages/integration/src/azureBlobStorage/index.ts > packages/integration/src/azureBlobStorage/DefaultAzureCredentialsProvider.ts > packages/integration/src/registry.ts`
- **Modules (packages):** `packages/integration`
- **File paths:**
  - `packages/integration/src/azureBlobStorage/index.ts`
  - `packages/integration/src/azureBlobStorage/DefaultAzureCredentialsProvider.ts`
  - `packages/integration/src/registry.ts`
- **Proposed resolution strategy:** import restructuring
- **Notes:** Same-package barrel/index cycle; prefer direct file imports.

### Cycle #68

- **Cycle path:** `packages/cli-node/src/index.ts > packages/cli-node/src/cli-module/index.ts > packages/cli-node/src/cli-module/createCliModule.ts > packages/cli-internal/src/index.ts > packages/cli-internal/src/InternalCliModule.ts`
- **Modules (packages):** `packages/cli-node`, `packages/cli-internal`
- **File paths:**
  - `packages/cli-node/src/index.ts`
  - `packages/cli-node/src/cli-module/index.ts`
  - `packages/cli-node/src/cli-module/createCliModule.ts`
  - `packages/cli-internal/src/index.ts`
  - `packages/cli-internal/src/InternalCliModule.ts`
- **Proposed resolution strategy:** interface package
- **Notes:** Reuse existing interface package(s): packages/cli-node rather than creating a new one. **WO-012:** contracts in `@backstage/cli-node` (`CliCommandEntry`, `CliCommandRegistration`, `CommandNodeMarker`).

### Cycle #69

- **Cycle path:** `packages/cli-node/src/index.ts > packages/cli-node/src/cli-module/index.ts > packages/cli-node/src/cli-module/createCliModule.ts > packages/cli-internal/src/index.ts > packages/cli-internal/src/InternalCommandNode.ts`
- **Modules (packages):** `packages/cli-node`, `packages/cli-internal`
- **File paths:**
  - `packages/cli-node/src/index.ts`
  - `packages/cli-node/src/cli-module/index.ts`
  - `packages/cli-node/src/cli-module/createCliModule.ts`
  - `packages/cli-internal/src/index.ts`
  - `packages/cli-internal/src/InternalCommandNode.ts`
- **Proposed resolution strategy:** interface package
- **Notes:** Reuse existing interface package(s): packages/cli-node rather than creating a new one. **WO-012:** `CommandNodeMarker` types exported from `@backstage/cli-node`.

### Cycle #88

- **Cycle path:** `plugins/scaffolder-react/src/alpha.ts > plugins/scaffolder-react/src/next/index.ts > plugins/scaffolder-react/src/next/blueprints/index.ts > plugins/scaffolder-react/src/next/blueprints/FormDecoratorBlueprint.tsx > plugins/scaffolder-react/src/next/extensions/index.ts > plugins/scaffolder-react/src/next/extensions/createScaffolderFormDecorator.ts > packages/scaffolder-internal/src/index.ts > packages/scaffolder-internal/src/wiring/index.ts > packages/scaffolder-internal/src/wiring/InternalFormDecorator.ts`
- **Modules (packages):** `plugins/scaffolder-react`, `packages/scaffolder-internal`
- **File paths:**
  - `plugins/scaffolder-react/src/alpha.ts`
  - `plugins/scaffolder-react/src/next/index.ts`
  - `plugins/scaffolder-react/src/next/blueprints/index.ts`
  - `plugins/scaffolder-react/src/next/blueprints/FormDecoratorBlueprint.tsx`
  - `plugins/scaffolder-react/src/next/extensions/index.ts`
  - `plugins/scaffolder-react/src/next/extensions/createScaffolderFormDecorator.ts`
  - `packages/scaffolder-internal/src/index.ts`
  - `packages/scaffolder-internal/src/wiring/index.ts`
  - `packages/scaffolder-internal/src/wiring/InternalFormDecorator.ts`
- **Proposed resolution strategy:** interface package
- **Notes:** Reuse existing interface package(s): plugins/scaffolder-node rather than creating a new one. **WO-012:** `ScaffolderFormDecoratorMarker` in `@backstage/plugin-scaffolder-node/alpha`.

### Cycle #89

- **Cycle path:** `plugins/scaffolder-react/src/alpha.ts > plugins/scaffolder-react/src/next/index.ts > plugins/scaffolder-react/src/next/blueprints/index.ts > plugins/scaffolder-react/src/next/blueprints/FormDecoratorBlueprint.tsx > plugins/scaffolder-react/src/next/extensions/index.ts > plugins/scaffolder-react/src/next/extensions/createScaffolderFormDecorator.ts > packages/scaffolder-internal/src/index.ts > packages/scaffolder-internal/src/wiring/index.ts > packages/scaffolder-internal/src/wiring/InternalFormField.ts`
- **Modules (packages):** `plugins/scaffolder-react`, `packages/scaffolder-internal`
- **File paths:**
  - `plugins/scaffolder-react/src/alpha.ts`
  - `plugins/scaffolder-react/src/next/index.ts`
  - `plugins/scaffolder-react/src/next/blueprints/index.ts`
  - `plugins/scaffolder-react/src/next/blueprints/FormDecoratorBlueprint.tsx`
  - `plugins/scaffolder-react/src/next/extensions/index.ts`
  - `plugins/scaffolder-react/src/next/extensions/createScaffolderFormDecorator.ts`
  - `packages/scaffolder-internal/src/index.ts`
  - `packages/scaffolder-internal/src/wiring/index.ts`
  - `packages/scaffolder-internal/src/wiring/InternalFormField.ts`
- **Proposed resolution strategy:** interface package
- **Notes:** Reuse existing interface package(s): plugins/scaffolder-node rather than creating a new one. **WO-012:** shares `ScaffolderFormDecoratorMarker` with cycle #88.

### Cycle #90

- **Cycle path:** `plugins/scaffolder-react/src/next/components/Stepper/createAsyncValidators.ts > plugins/scaffolder-react/src/next/components/Stepper/utils.ts`
- **Modules (packages):** `plugins/scaffolder-react`
- **File paths:**
  - `plugins/scaffolder-react/src/next/components/Stepper/createAsyncValidators.ts`
  - `plugins/scaffolder-react/src/next/components/Stepper/utils.ts`
- **Proposed resolution strategy:** import restructuring
- **Notes:** Same-package barrel/index cycle; prefer direct file imports. Existing -node package(s): plugins/scaffolder-node — reuse for cross-boundary types if needed.

### Cycle #91

- **Cycle path:** `plugins/catalog/src/apis/EntityPresentationApi/DefaultEntityPresentationApi.ts > plugins/catalog/src/apis/EntityPresentationApi/defaults.tsx`
- **Modules (packages):** `plugins/catalog`
- **File paths:**
  - `plugins/catalog/src/apis/EntityPresentationApi/DefaultEntityPresentationApi.ts`
  - `plugins/catalog/src/apis/EntityPresentationApi/defaults.tsx`
- **Proposed resolution strategy:** import restructuring
- **Notes:** Same-package barrel/index cycle; prefer direct file imports. Existing -node package(s): plugins/catalog-node — reuse for cross-boundary types if needed.

### Cycle #92

- **Cycle path:** `plugins/catalog-react/src/alpha/index.ts > plugins/catalog-react/src/alpha/converters/index.ts > plugins/catalog-react/src/alpha/converters/convertLegacyEntityCardExtension.tsx > packages/core-compat-api/src/index.ts > packages/core-compat-api/src/convertLegacyApp.ts > packages/core-compat-api/src/collectLegacyRoutes.tsx > packages/core-compat-api/src/collectEntityPageContents.ts`
- **Modules (packages):** `plugins/catalog-react`, `packages/core-compat-api`
- **File paths:**
  - `plugins/catalog-react/src/alpha/index.ts`
  - `plugins/catalog-react/src/alpha/converters/index.ts`
  - `plugins/catalog-react/src/alpha/converters/convertLegacyEntityCardExtension.tsx`
  - `packages/core-compat-api/src/index.ts`
  - `packages/core-compat-api/src/convertLegacyApp.ts`
  - `packages/core-compat-api/src/collectLegacyRoutes.tsx`
  - `packages/core-compat-api/src/collectEntityPageContents.ts`
- **Proposed resolution strategy:** interface package
- **Notes:** Reuse existing interface package(s): plugins/catalog-node rather than creating a new one. **WO-012:** `LegacyEntityCardConversionContract` in `@backstage/plugin-catalog-node`.

### Cycle #93

- **Cycle path:** `plugins/search-react/src/components/SearchFilter/SearchFilter.Autocomplete.tsx > plugins/search-react/src/components/SearchFilter/SearchFilter.tsx`
- **Modules (packages):** `plugins/search-react`
- **File paths:**
  - `plugins/search-react/src/components/SearchFilter/SearchFilter.Autocomplete.tsx`
  - `plugins/search-react/src/components/SearchFilter/SearchFilter.tsx`
- **Proposed resolution strategy:** import restructuring
- **Notes:** Same-package barrel/index cycle; prefer direct file imports.

### Cycle #95

- **Cycle path:** `plugins/catalog-backend-module-github/src/lib/github.ts > plugins/catalog-backend-module-github/src/lib/defaultTransformers.ts`
- **Modules (packages):** `plugins/catalog-backend-module-github`
- **File paths:**
  - `plugins/catalog-backend-module-github/src/lib/github.ts`
  - `plugins/catalog-backend-module-github/src/lib/defaultTransformers.ts`
- **Proposed resolution strategy:** import restructuring
- **Notes:** Same-package barrel/index cycle; prefer direct file imports. Existing -node package(s): plugins/catalog-node — reuse for cross-boundary types if needed.

### Cycle #97

- **Cycle path:** `plugins/catalog-backend-module-gitlab/src/lib/index.ts > plugins/catalog-backend-module-gitlab/src/providers/config.ts`
- **Modules (packages):** `plugins/catalog-backend-module-gitlab`
- **File paths:**
  - `plugins/catalog-backend-module-gitlab/src/lib/index.ts`
  - `plugins/catalog-backend-module-gitlab/src/providers/config.ts`
- **Proposed resolution strategy:** import restructuring
- **Notes:** Same-package barrel/index cycle; prefer direct file imports. Existing -node package(s): plugins/catalog-node — reuse for cross-boundary types if needed.

### Cycle #99

- **Cycle path:** `plugins/catalog-import/src/alpha.tsx > plugins/catalog-import/src/components/DefaultImportPage/DefaultImportPage.tsx > plugins/catalog-import/src/components/ImportStepper/index.ts > plugins/catalog-import/src/components/ImportStepper/ImportStepper.tsx`
- **Modules (packages):** `plugins/catalog-import`
- **File paths:**
  - `plugins/catalog-import/src/alpha.tsx`
  - `plugins/catalog-import/src/components/DefaultImportPage/DefaultImportPage.tsx`
  - `plugins/catalog-import/src/components/ImportStepper/index.ts`
  - `plugins/catalog-import/src/components/ImportStepper/ImportStepper.tsx`
- **Proposed resolution strategy:** import restructuring
- **Notes:** Same-package barrel/index cycle; prefer direct file imports. Existing -node package(s): plugins/catalog-node — reuse for cross-boundary types if needed.

### Cycle #100

- **Cycle path:** `plugins/catalog-import/src/alpha.tsx > plugins/catalog-import/src/components/DefaultImportPage/DefaultImportPage.tsx > plugins/catalog-import/src/components/ImportStepper/index.ts > plugins/catalog-import/src/components/ImportStepper/ImportStepper.tsx > plugins/catalog-import/src/components/ImportStepper/defaults.tsx`
- **Modules (packages):** `plugins/catalog-import`
- **File paths:**
  - `plugins/catalog-import/src/alpha.tsx`
  - `plugins/catalog-import/src/components/DefaultImportPage/DefaultImportPage.tsx`
  - `plugins/catalog-import/src/components/ImportStepper/index.ts`
  - `plugins/catalog-import/src/components/ImportStepper/ImportStepper.tsx`
  - `plugins/catalog-import/src/components/ImportStepper/defaults.tsx`
- **Proposed resolution strategy:** import restructuring
- **Notes:** Same-package barrel/index cycle; prefer direct file imports. Existing -node package(s): plugins/catalog-node — reuse for cross-boundary types if needed.

### Cycle #102

- **Cycle path:** `plugins/notifications-node/src/service/DefaultNotificationService.ts > plugins/notifications-node/src/service/NotificationService.ts`
- **Modules (packages):** `plugins/notifications-node`
- **File paths:**
  - `plugins/notifications-node/src/service/DefaultNotificationService.ts`
  - `plugins/notifications-node/src/service/NotificationService.ts`
- **Proposed resolution strategy:** import restructuring
- **Notes:** Same-package barrel/index cycle; prefer direct file imports. Existing -node package(s): plugins/notifications-node — reuse for cross-boundary types if needed.

### Cycle #104

- **Cycle path:** `plugins/scaffolder-node/src/index.ts > plugins/scaffolder-node/src/actions/index.ts > plugins/scaffolder-node/src/actions/createTemplateAction.ts > plugins/scaffolder-node/src/actions/types.ts > plugins/scaffolder-node/src/alpha/index.ts`
- **Modules (packages):** `plugins/scaffolder-node`
- **File paths:**
  - `plugins/scaffolder-node/src/index.ts`
  - `plugins/scaffolder-node/src/actions/index.ts`
  - `plugins/scaffolder-node/src/actions/createTemplateAction.ts`
  - `plugins/scaffolder-node/src/actions/types.ts`
  - `plugins/scaffolder-node/src/alpha/index.ts`
- **Proposed resolution strategy:** import restructuring
- **Notes:** Same-package barrel/index cycle; prefer direct file imports. Existing -node package(s): plugins/scaffolder-node — reuse for cross-boundary types if needed.

### Cycle #105

- **Cycle path:** `plugins/scaffolder-node/src/alpha/index.ts > plugins/scaffolder-node/src/tasks/alpha.ts`
- **Modules (packages):** `plugins/scaffolder-node`
- **File paths:**
  - `plugins/scaffolder-node/src/alpha/index.ts`
  - `plugins/scaffolder-node/src/tasks/alpha.ts`
- **Proposed resolution strategy:** import restructuring
- **Notes:** Same-package barrel/index cycle; prefer direct file imports. Existing -node package(s): plugins/scaffolder-node — reuse for cross-boundary types if needed.

### Cycle #106

- **Cycle path:** `plugins/scaffolder-node/src/actions/createTemplateAction.ts > plugins/scaffolder-node/src/actions/util.ts`
- **Modules (packages):** `plugins/scaffolder-node`
- **File paths:**
  - `plugins/scaffolder-node/src/actions/createTemplateAction.ts`
  - `plugins/scaffolder-node/src/actions/util.ts`
- **Proposed resolution strategy:** import restructuring
- **Notes:** Same-package barrel/index cycle; prefer direct file imports. Existing -node package(s): plugins/scaffolder-node — reuse for cross-boundary types if needed.

### Cycle #110

- **Cycle path:** `docs-ui/src/components/CodeBlock/client.tsx > docs-ui/src/components/CodeBlock/index.tsx`
- **Modules (packages):** `docs-ui`
- **File paths:**
  - `docs-ui/src/components/CodeBlock/client.tsx`
  - `docs-ui/src/components/CodeBlock/index.tsx`
- **Proposed resolution strategy:** import restructuring
- **Notes:** Same-package barrel/index cycle; prefer direct file imports.

### Cycle #111

- **Cycle path:** `plugins/search/src/plugin.ts > plugins/search/src/components/HomePageComponent/index.ts > plugins/search/src/components/HomePageComponent/HomePageSearchBar.tsx > plugins/search/src/components/util.ts`
- **Modules (packages):** `plugins/search`
- **File paths:**
  - `plugins/search/src/plugin.ts`
  - `plugins/search/src/components/HomePageComponent/index.ts`
  - `plugins/search/src/components/HomePageComponent/HomePageSearchBar.tsx`
  - `plugins/search/src/components/util.ts`
- **Proposed resolution strategy:** import restructuring
- **Notes:** Same-package barrel/index cycle; prefer direct file imports.

### Cycle #112

- **Cycle path:** `plugins/search/src/components/SearchModal/index.tsx > plugins/search/src/components/SearchModal/SearchModal.tsx > plugins/search/src/plugin.ts > plugins/search/src/components/SidebarSearchModal/index.ts > plugins/search/src/components/SidebarSearchModal/SidebarSearchModal.tsx`
- **Modules (packages):** `plugins/search`
- **File paths:**
  - `plugins/search/src/components/SearchModal/index.tsx`
  - `plugins/search/src/components/SearchModal/SearchModal.tsx`
  - `plugins/search/src/plugin.ts`
  - `plugins/search/src/components/SidebarSearchModal/index.ts`
  - `plugins/search/src/components/SidebarSearchModal/SidebarSearchModal.tsx`
- **Proposed resolution strategy:** import restructuring
- **Notes:** Same-package barrel/index cycle; prefer direct file imports.

### Cycle #113

- **Cycle path:** `plugins/techdocs/src/Router.tsx > plugins/techdocs/src/EntityPageDocs.tsx > plugins/techdocs/src/plugin.ts`
- **Modules (packages):** `plugins/techdocs`
- **File paths:**
  - `plugins/techdocs/src/Router.tsx`
  - `plugins/techdocs/src/EntityPageDocs.tsx`
  - `plugins/techdocs/src/plugin.ts`
- **Proposed resolution strategy:** import restructuring
- **Notes:** Same-package barrel/index cycle; prefer direct file imports. Existing -node package(s): plugins/techdocs-node — reuse for cross-boundary types if needed.

### Cycle #114

- **Cycle path:** `plugins/techdocs/src/home/components/TechDocsIndexPage.tsx > plugins/techdocs/src/home/components/DefaultTechDocsHome.tsx`
- **Modules (packages):** `plugins/techdocs`
- **File paths:**
  - `plugins/techdocs/src/home/components/TechDocsIndexPage.tsx`
  - `plugins/techdocs/src/home/components/DefaultTechDocsHome.tsx`
- **Proposed resolution strategy:** import restructuring
- **Notes:** Same-package barrel/index cycle; prefer direct file imports. Existing -node package(s): plugins/techdocs-node — reuse for cross-boundary types if needed.

### Cycle #115

- **Cycle path:** `plugins/techdocs-module-addons-contrib/src/ReportIssue/ReportIssue.tsx > plugins/techdocs-module-addons-contrib/src/ReportIssue/ReportIssueContent.tsx`
- **Modules (packages):** `plugins/techdocs-module-addons-contrib`
- **File paths:**
  - `plugins/techdocs-module-addons-contrib/src/ReportIssue/ReportIssue.tsx`
  - `plugins/techdocs-module-addons-contrib/src/ReportIssue/ReportIssueContent.tsx`
- **Proposed resolution strategy:** import restructuring
- **Notes:** Same-package barrel/index cycle; prefer direct file imports. Existing -node package(s): plugins/techdocs-node — reuse for cross-boundary types if needed.

### Cycle #116

- **Cycle path:** `plugins/devtools/src/components/DevToolsPage/index.ts > plugins/devtools/src/components/DevToolsPage/DevToolsPage.tsx > plugins/devtools/src/components/DefaultDevToolsPage/index.ts > plugins/devtools/src/components/DefaultDevToolsPage/DefaultDevToolsPage.tsx`
- **Modules (packages):** `plugins/devtools`
- **File paths:**
  - `plugins/devtools/src/components/DevToolsPage/index.ts`
  - `plugins/devtools/src/components/DevToolsPage/DevToolsPage.tsx`
  - `plugins/devtools/src/components/DefaultDevToolsPage/index.ts`
  - `plugins/devtools/src/components/DefaultDevToolsPage/DefaultDevToolsPage.tsx`
- **Proposed resolution strategy:** import restructuring
- **Notes:** Same-package barrel/index cycle; prefer direct file imports.

### Cycle #117

- **Cycle path:** `plugins/home/src/api/VisitsApi.ts > plugins/home/src/api/VisitsStorageApi.ts`
- **Modules (packages):** `plugins/home`
- **File paths:**
  - `plugins/home/src/api/VisitsApi.ts`
  - `plugins/home/src/api/VisitsStorageApi.ts`
- **Proposed resolution strategy:** import restructuring
- **Notes:** Same-package barrel/index cycle; prefer direct file imports.

### Cycle #118

- **Cycle path:** `plugins/home/src/homePageComponents/VisitedByType/Context.tsx > plugins/home/src/homePageComponents/VisitedByType/Content.tsx`
- **Modules (packages):** `plugins/home`
- **File paths:**
  - `plugins/home/src/homePageComponents/VisitedByType/Context.tsx`
  - `plugins/home/src/homePageComponents/VisitedByType/Content.tsx`
- **Proposed resolution strategy:** import restructuring
- **Notes:** Same-package barrel/index cycle; prefer direct file imports.

### Cycle #119

- **Cycle path:** `plugins/home/src/homePageComponents/VisitedByType/Context.tsx > plugins/home/src/homePageComponents/VisitedByType/Content.tsx > plugins/home/src/homePageComponents/VisitedByType/VisitedByType.tsx`
- **Modules (packages):** `plugins/home`
- **File paths:**
  - `plugins/home/src/homePageComponents/VisitedByType/Context.tsx`
  - `plugins/home/src/homePageComponents/VisitedByType/Content.tsx`
  - `plugins/home/src/homePageComponents/VisitedByType/VisitedByType.tsx`
- **Proposed resolution strategy:** import restructuring
- **Notes:** Same-package barrel/index cycle; prefer direct file imports.

### Cycle #120

- **Cycle path:** `packages/backend-dynamic-feature-service/src/features/features.ts > packages/backend-dynamic-feature-service/src/schemas/index.ts > packages/backend-dynamic-feature-service/src/schemas/frontend.ts > packages/backend-dynamic-feature-service/src/schemas/schemas.ts > packages/backend-dynamic-feature-service/src/features/index.ts`
- **Modules (packages):** `packages/backend-dynamic-feature-service`
- **File paths:**
  - `packages/backend-dynamic-feature-service/src/features/features.ts`
  - `packages/backend-dynamic-feature-service/src/schemas/index.ts`
  - `packages/backend-dynamic-feature-service/src/schemas/frontend.ts`
  - `packages/backend-dynamic-feature-service/src/schemas/schemas.ts`
  - `packages/backend-dynamic-feature-service/src/features/index.ts`
- **Proposed resolution strategy:** import restructuring
- **Notes:** Same-package barrel/index cycle; prefer direct file imports.

### Cycle #121

- **Cycle path:** `packages/backend-dynamic-feature-service/src/server/frontendRemotesServer.ts > packages/backend-dynamic-feature-service/src/server/router.ts`
- **Modules (packages):** `packages/backend-dynamic-feature-service`
- **File paths:**
  - `packages/backend-dynamic-feature-service/src/server/frontendRemotesServer.ts`
  - `packages/backend-dynamic-feature-service/src/server/router.ts`
- **Proposed resolution strategy:** import restructuring
- **Notes:** Same-package barrel/index cycle; prefer direct file imports.

### Cycle #122

- **Cycle path:** `plugins/auth-backend/src/identity/issueUserToken.ts > plugins/auth-backend/src/identity/TokenFactory.ts`
- **Modules (packages):** `plugins/auth-backend`
- **File paths:**
  - `plugins/auth-backend/src/identity/issueUserToken.ts`
  - `plugins/auth-backend/src/identity/TokenFactory.ts`
- **Proposed resolution strategy:** import restructuring
- **Notes:** Same-package barrel/index cycle; prefer direct file imports. Existing -node package(s): plugins/auth-node — reuse for cross-boundary types if needed.

### Cycle #123

- **Cycle path:** `packages/cli-node/src/pacman/PackageManager.ts > packages/cli-node/src/pacman/yarn/index.ts > packages/cli-node/src/pacman/yarn/Yarn.ts`
- **Modules (packages):** `packages/cli-node`
- **File paths:**
  - `packages/cli-node/src/pacman/PackageManager.ts`
  - `packages/cli-node/src/pacman/yarn/index.ts`
  - `packages/cli-node/src/pacman/yarn/Yarn.ts`
- **Proposed resolution strategy:** import restructuring
- **Notes:** Same-package barrel/index cycle; prefer direct file imports. Existing -node package(s): packages/cli-node — reuse for cross-boundary types if needed.

### Cycle #124

- **Cycle path:** `plugins/search-backend-module-pg/src/PgSearchEngine/index.ts > plugins/search-backend-module-pg/src/PgSearchEngine/PgSearchEngine.ts > plugins/search-backend-module-pg/src/PgSearchEngine/PgSearchEngineIndexer.ts > plugins/search-backend-module-pg/src/database/index.ts > plugins/search-backend-module-pg/src/database/DatabaseDocumentStore.ts > plugins/search-backend-module-pg/src/database/types.ts`
- **Modules (packages):** `plugins/search-backend-module-pg`
- **File paths:**
  - `plugins/search-backend-module-pg/src/PgSearchEngine/index.ts`
  - `plugins/search-backend-module-pg/src/PgSearchEngine/PgSearchEngine.ts`
  - `plugins/search-backend-module-pg/src/PgSearchEngine/PgSearchEngineIndexer.ts`
  - `plugins/search-backend-module-pg/src/database/index.ts`
  - `plugins/search-backend-module-pg/src/database/DatabaseDocumentStore.ts`
  - `plugins/search-backend-module-pg/src/database/types.ts`
- **Proposed resolution strategy:** import restructuring
- **Notes:** Same-package barrel/index cycle; prefer direct file imports. Existing -node package(s): plugins/search-backend-node — reuse for cross-boundary types if needed.

### Cycle #125

- **Cycle path:** `plugins/catalog-backend-module-bitbucket-server/src/lib/index.ts > plugins/catalog-backend-module-bitbucket-server/src/lib/BitbucketServerClient.ts`
- **Modules (packages):** `plugins/catalog-backend-module-bitbucket-server`
- **File paths:**
  - `plugins/catalog-backend-module-bitbucket-server/src/lib/index.ts`
  - `plugins/catalog-backend-module-bitbucket-server/src/lib/BitbucketServerClient.ts`
- **Proposed resolution strategy:** import restructuring
- **Notes:** Same-package barrel/index cycle; prefer direct file imports. Existing -node package(s): plugins/catalog-node — reuse for cross-boundary types if needed.

### `dist-types/` echo cycles

These mirror source cycles after `yarn tsc` emits declaration files. Resolve the source cycle; do not double-count work.

### Cycle #70

- **Cycle path:** `dist-types/packages/frontend-plugin-api/src/translation/TranslationRef.d.ts > dist-types/packages/frontend-plugin-api/src/apis/definitions/TranslationApi.d.ts > dist-types/packages/frontend-plugin-api/src/translation/index.d.ts > dist-types/packages/frontend-plugin-api/src/translation/TranslationMessages.d.ts`
- **Modules (packages):** `packages/frontend-plugin-api`
- **File paths:**
  - `dist-types/packages/frontend-plugin-api/src/translation/TranslationRef.d.ts`
  - `dist-types/packages/frontend-plugin-api/src/apis/definitions/TranslationApi.d.ts`
  - `dist-types/packages/frontend-plugin-api/src/translation/index.d.ts`
  - `dist-types/packages/frontend-plugin-api/src/translation/TranslationMessages.d.ts`
- **Proposed resolution strategy:** import restructuring
- **Notes:** Generated dist-types/ echo of a source cycle — fix the source cycle and/or exclude dist-types from madge.

### Cycle #71

- **Cycle path:** `dist-types/packages/frontend-plugin-api/src/translation/TranslationRef.d.ts > dist-types/packages/frontend-plugin-api/src/apis/definitions/TranslationApi.d.ts > dist-types/packages/frontend-plugin-api/src/translation/index.d.ts`
- **Modules (packages):** `packages/frontend-plugin-api`
- **File paths:**
  - `dist-types/packages/frontend-plugin-api/src/translation/TranslationRef.d.ts`
  - `dist-types/packages/frontend-plugin-api/src/apis/definitions/TranslationApi.d.ts`
  - `dist-types/packages/frontend-plugin-api/src/translation/index.d.ts`
- **Proposed resolution strategy:** import restructuring
- **Notes:** Generated dist-types/ echo of a source cycle — fix the source cycle and/or exclude dist-types from madge.

### Cycle #72

- **Cycle path:** `dist-types/packages/frontend-plugin-api/src/translation/TranslationRef.d.ts > dist-types/packages/frontend-plugin-api/src/apis/definitions/TranslationApi.d.ts > dist-types/packages/frontend-plugin-api/src/translation/index.d.ts > dist-types/packages/frontend-plugin-api/src/translation/TranslationResource.d.ts`
- **Modules (packages):** `packages/frontend-plugin-api`
- **File paths:**
  - `dist-types/packages/frontend-plugin-api/src/translation/TranslationRef.d.ts`
  - `dist-types/packages/frontend-plugin-api/src/apis/definitions/TranslationApi.d.ts`
  - `dist-types/packages/frontend-plugin-api/src/translation/index.d.ts`
  - `dist-types/packages/frontend-plugin-api/src/translation/TranslationResource.d.ts`
- **Proposed resolution strategy:** import restructuring
- **Notes:** Generated dist-types/ echo of a source cycle — fix the source cycle and/or exclude dist-types from madge.

### Cycle #73

- **Cycle path:** `dist-types/packages/frontend-plugin-api/src/apis/definitions/TranslationApi.d.ts > dist-types/packages/frontend-plugin-api/src/translation/index.d.ts > dist-types/packages/frontend-plugin-api/src/translation/useTranslationRef.d.ts`
- **Modules (packages):** `packages/frontend-plugin-api`
- **File paths:**
  - `dist-types/packages/frontend-plugin-api/src/apis/definitions/TranslationApi.d.ts`
  - `dist-types/packages/frontend-plugin-api/src/translation/index.d.ts`
  - `dist-types/packages/frontend-plugin-api/src/translation/useTranslationRef.d.ts`
- **Proposed resolution strategy:** import restructuring
- **Notes:** Generated dist-types/ echo of a source cycle — fix the source cycle and/or exclude dist-types from madge.

### Cycle #74

- **Cycle path:** `dist-types/packages/frontend-plugin-api/src/translation/TranslationRef.d.ts > dist-types/packages/frontend-plugin-api/src/apis/definitions/TranslationApi.d.ts > dist-types/packages/frontend-plugin-api/src/translation/index.d.ts > dist-types/packages/frontend-plugin-api/src/translation/useTranslationRef.d.ts`
- **Modules (packages):** `packages/frontend-plugin-api`
- **File paths:**
  - `dist-types/packages/frontend-plugin-api/src/translation/TranslationRef.d.ts`
  - `dist-types/packages/frontend-plugin-api/src/apis/definitions/TranslationApi.d.ts`
  - `dist-types/packages/frontend-plugin-api/src/translation/index.d.ts`
  - `dist-types/packages/frontend-plugin-api/src/translation/useTranslationRef.d.ts`
- **Proposed resolution strategy:** import restructuring
- **Notes:** Generated dist-types/ echo of a source cycle — fix the source cycle and/or exclude dist-types from madge.

### Cycle #75

- **Cycle path:** `dist-types/packages/frontend-plugin-api/src/wiring/createExtension.d.ts > dist-types/packages/frontend-plugin-api/src/apis/index.d.ts > dist-types/packages/frontend-plugin-api/src/apis/definitions/index.d.ts > dist-types/packages/frontend-plugin-api/src/apis/definitions/AppTreeApi.d.ts > dist-types/packages/frontend-plugin-api/src/wiring/index.d.ts`
- **Modules (packages):** `packages/frontend-plugin-api`
- **File paths:**
  - `dist-types/packages/frontend-plugin-api/src/wiring/createExtension.d.ts`
  - `dist-types/packages/frontend-plugin-api/src/apis/index.d.ts`
  - `dist-types/packages/frontend-plugin-api/src/apis/definitions/index.d.ts`
  - `dist-types/packages/frontend-plugin-api/src/apis/definitions/AppTreeApi.d.ts`
  - `dist-types/packages/frontend-plugin-api/src/wiring/index.d.ts`
- **Proposed resolution strategy:** import restructuring
- **Notes:** Generated dist-types/ echo of a source cycle — fix the source cycle and/or exclude dist-types from madge.

### Cycle #76

- **Cycle path:** `dist-types/packages/frontend-plugin-api/src/apis/index.d.ts > dist-types/packages/frontend-plugin-api/src/apis/definitions/index.d.ts > dist-types/packages/frontend-plugin-api/src/apis/definitions/AppTreeApi.d.ts > dist-types/packages/frontend-plugin-api/src/wiring/index.d.ts > dist-types/packages/frontend-plugin-api/src/wiring/createExtensionBlueprint.d.ts`
- **Modules (packages):** `packages/frontend-plugin-api`
- **File paths:**
  - `dist-types/packages/frontend-plugin-api/src/apis/index.d.ts`
  - `dist-types/packages/frontend-plugin-api/src/apis/definitions/index.d.ts`
  - `dist-types/packages/frontend-plugin-api/src/apis/definitions/AppTreeApi.d.ts`
  - `dist-types/packages/frontend-plugin-api/src/wiring/index.d.ts`
  - `dist-types/packages/frontend-plugin-api/src/wiring/createExtensionBlueprint.d.ts`
- **Proposed resolution strategy:** import restructuring
- **Notes:** Generated dist-types/ echo of a source cycle — fix the source cycle and/or exclude dist-types from madge.

### Cycle #77

- **Cycle path:** `dist-types/packages/frontend-plugin-api/src/wiring/createExtension.d.ts > dist-types/packages/frontend-plugin-api/src/apis/index.d.ts > dist-types/packages/frontend-plugin-api/src/apis/definitions/index.d.ts > dist-types/packages/frontend-plugin-api/src/apis/definitions/AppTreeApi.d.ts > dist-types/packages/frontend-plugin-api/src/wiring/index.d.ts > dist-types/packages/frontend-plugin-api/src/wiring/createExtensionBlueprint.d.ts`
- **Modules (packages):** `packages/frontend-plugin-api`
- **File paths:**
  - `dist-types/packages/frontend-plugin-api/src/wiring/createExtension.d.ts`
  - `dist-types/packages/frontend-plugin-api/src/apis/index.d.ts`
  - `dist-types/packages/frontend-plugin-api/src/apis/definitions/index.d.ts`
  - `dist-types/packages/frontend-plugin-api/src/apis/definitions/AppTreeApi.d.ts`
  - `dist-types/packages/frontend-plugin-api/src/wiring/index.d.ts`
  - `dist-types/packages/frontend-plugin-api/src/wiring/createExtensionBlueprint.d.ts`
- **Proposed resolution strategy:** import restructuring
- **Notes:** Generated dist-types/ echo of a source cycle — fix the source cycle and/or exclude dist-types from madge.

### Cycle #78

- **Cycle path:** `dist-types/packages/frontend-plugin-api/src/wiring/createExtension.d.ts > dist-types/packages/frontend-plugin-api/src/apis/index.d.ts > dist-types/packages/frontend-plugin-api/src/apis/definitions/index.d.ts > dist-types/packages/frontend-plugin-api/src/apis/definitions/AppTreeApi.d.ts > dist-types/packages/frontend-plugin-api/src/wiring/index.d.ts > dist-types/packages/frontend-plugin-api/src/wiring/createExtensionBlueprint.d.ts > dist-types/packages/frontend-plugin-api/src/wiring/types.d.ts`
- **Modules (packages):** `packages/frontend-plugin-api`
- **File paths:**
  - `dist-types/packages/frontend-plugin-api/src/wiring/createExtension.d.ts`
  - `dist-types/packages/frontend-plugin-api/src/apis/index.d.ts`
  - `dist-types/packages/frontend-plugin-api/src/apis/definitions/index.d.ts`
  - `dist-types/packages/frontend-plugin-api/src/apis/definitions/AppTreeApi.d.ts`
  - `dist-types/packages/frontend-plugin-api/src/wiring/index.d.ts`
  - `dist-types/packages/frontend-plugin-api/src/wiring/createExtensionBlueprint.d.ts`
  - `dist-types/packages/frontend-plugin-api/src/wiring/types.d.ts`
- **Proposed resolution strategy:** import restructuring
- **Notes:** Generated dist-types/ echo of a source cycle — fix the source cycle and/or exclude dist-types from madge.

### Cycle #79

- **Cycle path:** `dist-types/packages/frontend-plugin-api/src/wiring/createExtension.d.ts > dist-types/packages/frontend-plugin-api/src/apis/index.d.ts > dist-types/packages/frontend-plugin-api/src/apis/definitions/index.d.ts > dist-types/packages/frontend-plugin-api/src/apis/definitions/AppTreeApi.d.ts > dist-types/packages/frontend-plugin-api/src/wiring/index.d.ts > dist-types/packages/frontend-plugin-api/src/wiring/createExtensionBlueprint.d.ts > dist-types/packages/frontend-plugin-api/src/wiring/types.d.ts > dist-types/packages/frontend-plugin-api/src/wiring/createFrontendModule.d.ts`
- **Modules (packages):** `packages/frontend-plugin-api`
- **File paths:**
  - `dist-types/packages/frontend-plugin-api/src/wiring/createExtension.d.ts`
  - `dist-types/packages/frontend-plugin-api/src/apis/index.d.ts`
  - `dist-types/packages/frontend-plugin-api/src/apis/definitions/index.d.ts`
  - `dist-types/packages/frontend-plugin-api/src/apis/definitions/AppTreeApi.d.ts`
  - `dist-types/packages/frontend-plugin-api/src/wiring/index.d.ts`
  - `dist-types/packages/frontend-plugin-api/src/wiring/createExtensionBlueprint.d.ts`
  - `dist-types/packages/frontend-plugin-api/src/wiring/types.d.ts`
  - `dist-types/packages/frontend-plugin-api/src/wiring/createFrontendModule.d.ts`
- **Proposed resolution strategy:** import restructuring
- **Notes:** Generated dist-types/ echo of a source cycle — fix the source cycle and/or exclude dist-types from madge.

### Cycle #80

- **Cycle path:** `dist-types/packages/frontend-plugin-api/src/wiring/types.d.ts > dist-types/packages/frontend-plugin-api/src/wiring/createFrontendModule.d.ts`
- **Modules (packages):** `packages/frontend-plugin-api`
- **File paths:**
  - `dist-types/packages/frontend-plugin-api/src/wiring/types.d.ts`
  - `dist-types/packages/frontend-plugin-api/src/wiring/createFrontendModule.d.ts`
- **Proposed resolution strategy:** import restructuring
- **Notes:** Generated dist-types/ echo of a source cycle — fix the source cycle and/or exclude dist-types from madge.

### Cycle #81

- **Cycle path:** `dist-types/packages/frontend-plugin-api/src/apis/index.d.ts > dist-types/packages/frontend-plugin-api/src/apis/definitions/index.d.ts > dist-types/packages/frontend-plugin-api/src/apis/definitions/AppTreeApi.d.ts > dist-types/packages/frontend-plugin-api/src/wiring/index.d.ts > dist-types/packages/frontend-plugin-api/src/wiring/createExtensionBlueprint.d.ts > dist-types/packages/frontend-plugin-api/src/wiring/types.d.ts > dist-types/packages/frontend-plugin-api/src/wiring/createFrontendPlugin.d.ts > dist-types/packages/frontend-plugin-api/src/routing/index.d.ts > dist-types/packages/frontend-plugin-api/src/routing/useRouteRef.d.ts`
- **Modules (packages):** `packages/frontend-plugin-api`
- **File paths:**
  - `dist-types/packages/frontend-plugin-api/src/apis/index.d.ts`
  - `dist-types/packages/frontend-plugin-api/src/apis/definitions/index.d.ts`
  - `dist-types/packages/frontend-plugin-api/src/apis/definitions/AppTreeApi.d.ts`
  - `dist-types/packages/frontend-plugin-api/src/wiring/index.d.ts`
  - `dist-types/packages/frontend-plugin-api/src/wiring/createExtensionBlueprint.d.ts`
  - `dist-types/packages/frontend-plugin-api/src/wiring/types.d.ts`
  - `dist-types/packages/frontend-plugin-api/src/wiring/createFrontendPlugin.d.ts`
  - `dist-types/packages/frontend-plugin-api/src/routing/index.d.ts`
  - `dist-types/packages/frontend-plugin-api/src/routing/useRouteRef.d.ts`
- **Proposed resolution strategy:** import restructuring
- **Notes:** Generated dist-types/ echo of a source cycle — fix the source cycle and/or exclude dist-types from madge.

### Cycle #82

- **Cycle path:** `dist-types/packages/frontend-plugin-api/src/wiring/createExtension.d.ts > dist-types/packages/frontend-plugin-api/src/apis/index.d.ts > dist-types/packages/frontend-plugin-api/src/apis/definitions/index.d.ts > dist-types/packages/frontend-plugin-api/src/apis/definitions/AppTreeApi.d.ts > dist-types/packages/frontend-plugin-api/src/wiring/index.d.ts > dist-types/packages/frontend-plugin-api/src/wiring/createExtensionBlueprint.d.ts > dist-types/packages/frontend-plugin-api/src/wiring/types.d.ts > dist-types/packages/frontend-plugin-api/src/wiring/createFrontendPlugin.d.ts > dist-types/packages/frontend-plugin-api/src/wiring/MakeSortedExtensionsMap.d.ts`
- **Modules (packages):** `packages/frontend-plugin-api`
- **File paths:**
  - `dist-types/packages/frontend-plugin-api/src/wiring/createExtension.d.ts`
  - `dist-types/packages/frontend-plugin-api/src/apis/index.d.ts`
  - `dist-types/packages/frontend-plugin-api/src/apis/definitions/index.d.ts`
  - `dist-types/packages/frontend-plugin-api/src/apis/definitions/AppTreeApi.d.ts`
  - `dist-types/packages/frontend-plugin-api/src/wiring/index.d.ts`
  - `dist-types/packages/frontend-plugin-api/src/wiring/createExtensionBlueprint.d.ts`
  - `dist-types/packages/frontend-plugin-api/src/wiring/types.d.ts`
  - `dist-types/packages/frontend-plugin-api/src/wiring/createFrontendPlugin.d.ts`
  - `dist-types/packages/frontend-plugin-api/src/wiring/MakeSortedExtensionsMap.d.ts`
- **Proposed resolution strategy:** import restructuring
- **Notes:** Generated dist-types/ echo of a source cycle — fix the source cycle and/or exclude dist-types from madge.

### Cycle #83

- **Cycle path:** `dist-types/packages/frontend-plugin-api/src/wiring/createExtension.d.ts > dist-types/packages/frontend-plugin-api/src/apis/index.d.ts > dist-types/packages/frontend-plugin-api/src/apis/definitions/index.d.ts > dist-types/packages/frontend-plugin-api/src/apis/definitions/AppTreeApi.d.ts > dist-types/packages/frontend-plugin-api/src/wiring/index.d.ts > dist-types/packages/frontend-plugin-api/src/wiring/createExtensionBlueprint.d.ts > dist-types/packages/frontend-plugin-api/src/wiring/types.d.ts > dist-types/packages/frontend-plugin-api/src/wiring/createFrontendPlugin.d.ts > dist-types/packages/frontend-plugin-api/src/wiring/MakeSortedExtensionsMap.d.ts > dist-types/packages/frontend-plugin-api/src/wiring/resolveExtensionDefinition.d.ts`
- **Modules (packages):** `packages/frontend-plugin-api`
- **File paths:**
  - `dist-types/packages/frontend-plugin-api/src/wiring/createExtension.d.ts`
  - `dist-types/packages/frontend-plugin-api/src/apis/index.d.ts`
  - `dist-types/packages/frontend-plugin-api/src/apis/definitions/index.d.ts`
  - `dist-types/packages/frontend-plugin-api/src/apis/definitions/AppTreeApi.d.ts`
  - `dist-types/packages/frontend-plugin-api/src/wiring/index.d.ts`
  - `dist-types/packages/frontend-plugin-api/src/wiring/createExtensionBlueprint.d.ts`
  - `dist-types/packages/frontend-plugin-api/src/wiring/types.d.ts`
  - `dist-types/packages/frontend-plugin-api/src/wiring/createFrontendPlugin.d.ts`
  - `dist-types/packages/frontend-plugin-api/src/wiring/MakeSortedExtensionsMap.d.ts`
  - `dist-types/packages/frontend-plugin-api/src/wiring/resolveExtensionDefinition.d.ts`
- **Proposed resolution strategy:** import restructuring
- **Notes:** Generated dist-types/ echo of a source cycle — fix the source cycle and/or exclude dist-types from madge.

### Cycle #84

- **Cycle path:** `dist-types/packages/frontend-plugin-api/src/wiring/createExtension.d.ts > dist-types/packages/frontend-plugin-api/src/apis/index.d.ts > dist-types/packages/frontend-plugin-api/src/apis/definitions/index.d.ts > dist-types/packages/frontend-plugin-api/src/apis/definitions/AppTreeApi.d.ts > dist-types/packages/frontend-plugin-api/src/wiring/index.d.ts > dist-types/packages/frontend-plugin-api/src/wiring/createExtensionBlueprint.d.ts > dist-types/packages/frontend-plugin-api/src/wiring/types.d.ts > dist-types/packages/frontend-plugin-api/src/wiring/createFrontendPlugin.d.ts`
- **Modules (packages):** `packages/frontend-plugin-api`
- **File paths:**
  - `dist-types/packages/frontend-plugin-api/src/wiring/createExtension.d.ts`
  - `dist-types/packages/frontend-plugin-api/src/apis/index.d.ts`
  - `dist-types/packages/frontend-plugin-api/src/apis/definitions/index.d.ts`
  - `dist-types/packages/frontend-plugin-api/src/apis/definitions/AppTreeApi.d.ts`
  - `dist-types/packages/frontend-plugin-api/src/wiring/index.d.ts`
  - `dist-types/packages/frontend-plugin-api/src/wiring/createExtensionBlueprint.d.ts`
  - `dist-types/packages/frontend-plugin-api/src/wiring/types.d.ts`
  - `dist-types/packages/frontend-plugin-api/src/wiring/createFrontendPlugin.d.ts`
- **Proposed resolution strategy:** import restructuring
- **Notes:** Generated dist-types/ echo of a source cycle — fix the source cycle and/or exclude dist-types from madge.

### Cycle #85

- **Cycle path:** `dist-types/packages/frontend-plugin-api/src/wiring/types.d.ts > dist-types/packages/frontend-plugin-api/src/wiring/createFrontendPlugin.d.ts`
- **Modules (packages):** `packages/frontend-plugin-api`
- **File paths:**
  - `dist-types/packages/frontend-plugin-api/src/wiring/types.d.ts`
  - `dist-types/packages/frontend-plugin-api/src/wiring/createFrontendPlugin.d.ts`
- **Proposed resolution strategy:** import restructuring
- **Notes:** Generated dist-types/ echo of a source cycle — fix the source cycle and/or exclude dist-types from madge.

### Cycle #86

- **Cycle path:** `dist-types/packages/frontend-plugin-api/src/apis/definitions/index.d.ts > dist-types/packages/frontend-plugin-api/src/apis/definitions/AppTreeApi.d.ts > dist-types/packages/frontend-plugin-api/src/wiring/index.d.ts > dist-types/packages/frontend-plugin-api/src/wiring/createFrontendFeatureLoader.d.ts`
- **Modules (packages):** `packages/frontend-plugin-api`
- **File paths:**
  - `dist-types/packages/frontend-plugin-api/src/apis/definitions/index.d.ts`
  - `dist-types/packages/frontend-plugin-api/src/apis/definitions/AppTreeApi.d.ts`
  - `dist-types/packages/frontend-plugin-api/src/wiring/index.d.ts`
  - `dist-types/packages/frontend-plugin-api/src/wiring/createFrontendFeatureLoader.d.ts`
- **Proposed resolution strategy:** import restructuring
- **Notes:** Generated dist-types/ echo of a source cycle — fix the source cycle and/or exclude dist-types from madge.

### Cycle #87

- **Cycle path:** `dist-types/packages/integration/src/azureBlobStorage/index.d.ts > dist-types/packages/integration/src/azureBlobStorage/DefaultAzureCredentialsProvider.d.ts > dist-types/packages/integration/src/registry.d.ts`
- **Modules (packages):** `packages/integration`
- **File paths:**
  - `dist-types/packages/integration/src/azureBlobStorage/index.d.ts`
  - `dist-types/packages/integration/src/azureBlobStorage/DefaultAzureCredentialsProvider.d.ts`
  - `dist-types/packages/integration/src/registry.d.ts`
- **Proposed resolution strategy:** import restructuring
- **Notes:** Generated dist-types/ echo of a source cycle — fix the source cycle and/or exclude dist-types from madge.

### Cycle #94

- **Cycle path:** `dist-types/plugins/catalog-backend-module-bitbucket-server/src/lib/index.d.ts > dist-types/plugins/catalog-backend-module-bitbucket-server/src/lib/BitbucketServerClient.d.ts`
- **Modules (packages):** `plugins/catalog-backend-module-bitbucket-server`
- **File paths:**
  - `dist-types/plugins/catalog-backend-module-bitbucket-server/src/lib/index.d.ts`
  - `dist-types/plugins/catalog-backend-module-bitbucket-server/src/lib/BitbucketServerClient.d.ts`
- **Proposed resolution strategy:** import restructuring
- **Notes:** Generated dist-types/ echo of a source cycle — fix the source cycle and/or exclude dist-types from madge.

### Cycle #96

- **Cycle path:** `dist-types/plugins/catalog-backend-module-github/src/lib/defaultTransformers.d.ts > dist-types/plugins/catalog-backend-module-github/src/lib/github.d.ts`
- **Modules (packages):** `plugins/catalog-backend-module-github`
- **File paths:**
  - `dist-types/plugins/catalog-backend-module-github/src/lib/defaultTransformers.d.ts`
  - `dist-types/plugins/catalog-backend-module-github/src/lib/github.d.ts`
- **Proposed resolution strategy:** import restructuring
- **Notes:** Generated dist-types/ echo of a source cycle — fix the source cycle and/or exclude dist-types from madge.

### Cycle #98

- **Cycle path:** `dist-types/plugins/catalog-backend-module-gitlab/src/lib/index.d.ts > dist-types/plugins/catalog-backend-module-gitlab/src/providers/config.d.ts`
- **Modules (packages):** `plugins/catalog-backend-module-gitlab`
- **File paths:**
  - `dist-types/plugins/catalog-backend-module-gitlab/src/lib/index.d.ts`
  - `dist-types/plugins/catalog-backend-module-gitlab/src/providers/config.d.ts`
- **Proposed resolution strategy:** import restructuring
- **Notes:** Generated dist-types/ echo of a source cycle — fix the source cycle and/or exclude dist-types from madge.

### Cycle #101

- **Cycle path:** `dist-types/plugins/home/src/api/VisitsApi.d.ts > dist-types/plugins/home/src/api/VisitsStorageApi.d.ts`
- **Modules (packages):** `plugins/home`
- **File paths:**
  - `dist-types/plugins/home/src/api/VisitsApi.d.ts`
  - `dist-types/plugins/home/src/api/VisitsStorageApi.d.ts`
- **Proposed resolution strategy:** import restructuring
- **Notes:** Generated dist-types/ echo of a source cycle — fix the source cycle and/or exclude dist-types from madge.

### Cycle #103

- **Cycle path:** `dist-types/plugins/notifications-node/src/service/DefaultNotificationService.d.ts > dist-types/plugins/notifications-node/src/service/NotificationService.d.ts`
- **Modules (packages):** `plugins/notifications-node`
- **File paths:**
  - `dist-types/plugins/notifications-node/src/service/DefaultNotificationService.d.ts`
  - `dist-types/plugins/notifications-node/src/service/NotificationService.d.ts`
- **Proposed resolution strategy:** import restructuring
- **Notes:** Generated dist-types/ echo of a source cycle — fix the source cycle and/or exclude dist-types from madge.

### Cycle #107

- **Cycle path:** `dist-types/plugins/scaffolder-node/src/alpha/index.d.ts > dist-types/plugins/scaffolder-node/src/tasks/alpha.d.ts`
- **Modules (packages):** `plugins/scaffolder-node`
- **File paths:**
  - `dist-types/plugins/scaffolder-node/src/alpha/index.d.ts`
  - `dist-types/plugins/scaffolder-node/src/tasks/alpha.d.ts`
- **Proposed resolution strategy:** import restructuring
- **Notes:** Generated dist-types/ echo of a source cycle — fix the source cycle and/or exclude dist-types from madge.

### Cycle #108

- **Cycle path:** `dist-types/plugins/search-backend-module-pg/src/PgSearchEngine/PgSearchEngine.d.ts > dist-types/plugins/search-backend-module-pg/src/PgSearchEngine/PgSearchEngineIndexer.d.ts > dist-types/plugins/search-backend-module-pg/src/database/index.d.ts > dist-types/plugins/search-backend-module-pg/src/database/DatabaseDocumentStore.d.ts > dist-types/plugins/search-backend-module-pg/src/database/types.d.ts > dist-types/plugins/search-backend-module-pg/src/PgSearchEngine/index.d.ts`
- **Modules (packages):** `plugins/search-backend-module-pg`
- **File paths:**
  - `dist-types/plugins/search-backend-module-pg/src/PgSearchEngine/PgSearchEngine.d.ts`
  - `dist-types/plugins/search-backend-module-pg/src/PgSearchEngine/PgSearchEngineIndexer.d.ts`
  - `dist-types/plugins/search-backend-module-pg/src/database/index.d.ts`
  - `dist-types/plugins/search-backend-module-pg/src/database/DatabaseDocumentStore.d.ts`
  - `dist-types/plugins/search-backend-module-pg/src/database/types.d.ts`
  - `dist-types/plugins/search-backend-module-pg/src/PgSearchEngine/index.d.ts`
- **Proposed resolution strategy:** import restructuring
- **Notes:** Generated dist-types/ echo of a source cycle — fix the source cycle and/or exclude dist-types from madge.

### Cycle #109

- **Cycle path:** `dist-types/plugins/search-react/src/components/SearchFilter/SearchFilter.Autocomplete.d.ts > dist-types/plugins/search-react/src/components/SearchFilter/SearchFilter.d.ts`
- **Modules (packages):** `plugins/search-react`
- **File paths:**
  - `dist-types/plugins/search-react/src/components/SearchFilter/SearchFilter.Autocomplete.d.ts`
  - `dist-types/plugins/search-react/src/components/SearchFilter/SearchFilter.d.ts`
- **Proposed resolution strategy:** import restructuring
- **Notes:** Generated dist-types/ echo of a source cycle — fix the source cycle and/or exclude dist-types from madge.

---

## WO-024 applied (2026-12-10): catalog-model and catalog-backend contract modules

### Resolution summary

| Cycle area | Root cause | Contract module introduced | Method |
|---|---|---|---|
| `packages/catalog-model` operations barrel fan-in | `operations/index.ts` defined `CatalogModelOp` and was imported by `operations/util.ts`, individual `modelActions/*.ts` files, `compileCatalogModel.ts`, and `types.ts`, creating a high-fan-in barrel that any new importer could extend into a cycle | `packages/catalog-model/src/model/catalogModelContracts.ts` | import restructuring |
| `plugins/catalog-backend` service types fan-in | `createRouter.ts` imported from `../catalog/types` (EntitiesCatalog) and `./types` (LocationService, RefreshService), while internal collaborator modules had broad type surfaces that could attract imports back through the router barrel | `plugins/catalog-backend/src/service/catalogServiceContracts.ts` | import restructuring + dependency inversion |

### Post-change fan-in measurement

**catalog-model — `operations/index.ts` fan-in (before → after WO-024)**

Before WO-024, `operations/index.ts` was the sole definition point for `CatalogModelOp` and was imported by:
- `compileCatalogModel.ts`
- `createCatalogModelLayerBuilder.ts`
- `types.ts` (model types)
- `operations/util.ts`
- 13 individual `modelActions/*.ts` files

After WO-024:
- `operations/index.ts` re-exports `CatalogModelOp` from `catalogModelContracts.ts` (thin barrel, no definition)
- `compileCatalogModel.ts` imports `CatalogModelOp` directly from `catalogModelContracts.ts`
- `operations/util.ts` imports `CatalogModelOp` and `CatalogModelOpDescriptor` from `catalogModelContracts.ts`
- `modelActions/*.ts` files continue to import from `'../operations'` barrel (unchanged, backward-compatible)
- Net result: `catalogModelContracts.ts` is the new definition leaf; `operations/index.ts` fan-in unchanged at 15 dependents, but its own import of `CatalogModelOp` is now a re-export from the contract

**catalog-backend — `createRouter.ts` collaborator surface (before → after WO-024)**

Before WO-024, route handlers used the full `EntitiesCatalog`, `LocationService`, and `RefreshService` types imported from `../catalog/types` and `./types`.

After WO-024:
- Internal route-handler variables are typed as `EntitiesCatalogContract`, `LocationServiceContract`, and `RefreshServiceContract` from `catalogServiceContracts.ts`
- `RouterOptions` public interface is unchanged (still accepts full `EntitiesCatalog` etc.)
- `catalogServiceContracts.ts` does not import from `createRouter.ts`, breaking the potential cycle path through the router barrel

### Catalog entries for filter, resolve, and createRouter

#### filter and resolve (catalog-model operations)

The catalog-facing filter and resolve path previously fanned into the `operations/index.ts` barrel for the `CatalogModelOp` union type. The contract leaf `catalogModelContracts.ts` now provides this type independently of the barrel, so the operations modules do not need to traverse the model barrel to obtain their shared type.

- **Contract used:** `packages/catalog-model/src/model/catalogModelContracts.ts`
- **Post-change fan-in:** `catalogModelContracts.ts` has 2 direct importers (`operations/index.ts` and `operations/util.ts`); `operations/index.ts` fan-in unchanged
- **Resolution verification:** `catalogModelContracts.ts` has no imports from `compileCatalogModel.ts`, `model/index.ts`, or any barrel that re-exports those roots

#### createRouter (catalog-backend service collaborators)

The `createRouter.ts` function previously destructured all collaborators with their full implementation types. Internal collaborators now use narrow contract interfaces defined in `catalogServiceContracts.ts`, which is a leaf that does not import from `createRouter.ts`.

- **Contract used:** `plugins/catalog-backend/src/service/catalogServiceContracts.ts`
- **Post-change fan-in:** `catalogServiceContracts.ts` has 2 direct importers (`createRouter.ts` and `createRouter.test.ts`)
- **Resolution verification:** `catalogServiceContracts.ts` has no imports from `createRouter.ts` or `service/index.ts` (which re-exports `RouterOptions`)

### Cycle #110 (catalog-model operations barrel — resolved by WO-024)

- **Cycle path:** `packages/catalog-model/src/model/operations/util.ts > packages/catalog-model/src/model/operations/index.ts`
- **Modules (packages):** `packages/catalog-model`
- **File paths:**
  - `packages/catalog-model/src/model/operations/util.ts`
  - `packages/catalog-model/src/model/operations/index.ts`
- **Proposed resolution strategy:** import restructuring
- **Resolution status:** RESOLVED — `util.ts` now imports `CatalogModelOp` from `../catalogModelContracts` (the leaf), eliminating the dependency on the barrel
- **Contract module:** `packages/catalog-model/src/model/catalogModelContracts.ts`
- **Notes:** WO-024 introduced the contract leaf; `operations/index.ts` re-exports from it for backward compatibility.

### Cycle #111 (catalog-backend service types — resolved by WO-024)

- **Cycle path:** Potential cycle through `plugins/catalog-backend/src/service/createRouter.ts` and its broad service-type imports when consumers import RouterOptions
- **Modules (packages):** `plugins/catalog-backend`
- **File paths:**
  - `plugins/catalog-backend/src/service/createRouter.ts`
  - `plugins/catalog-backend/src/service/types.ts`
  - `plugins/catalog-backend/src/catalog/types.ts`
- **Proposed resolution strategy:** dependency inversion
- **Resolution status:** RESOLVED — Internal collaborators in `createRouter.ts` now use narrow `EntitiesCatalogContract`, `LocationServiceContract`, and `RefreshServiceContract` from `catalogServiceContracts.ts`
- **Contract module:** `plugins/catalog-backend/src/service/catalogServiceContracts.ts`
- **Notes:** WO-024 introduced the contract leaf; `RouterOptions` public interface is unchanged.
