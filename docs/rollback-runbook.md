# Rollback runbook — Backstage modernization (F1–F5)

Audience: SRE / operator who may not have implemented the changes.  
Repo: `chetas-opsera/Backstage_Modern` (`master`).  
Philosophy: phases are independently reversible; roll back only the failed phase when possible.

Canonical short form also lives at [`docs/modernization/wo-035-rollback-runbook.md`](./modernization/wo-035-rollback-runbook.md).

## Trigger criteria

Roll back a phase when production shows a critical regression attributable to that phase (API outage, catalog sync failure, CI permanently red, UI breakage) and a forward fix cannot ship within the incident window (~30 minutes).

---

## F1 — Notifications router decomposition

**Trigger:** notifications API outage / wrong responses after PR `#13` (settings/topics thin controllers + orchestrator).

```bash
git revert -m 1 <merge-commit-of-PR-13>   # or squash SHA on master
yarn install
yarn test plugins/notifications-backend
# Spot-check endpoints (guest/token as configured):
# curl -sS "$BACKSTAGE_URL/api/notifications/health"
```

**Verify**

- [ ] `plugins/notifications-backend/src/service/router.ts` is monolithic again (or prior tip)
- [ ] notifications-backend tests PASS
- [ ] Delivery / settings / topics routes respond

**Files typically reverted:** `router.ts`, `settingsRoutes.ts`, `topicsRoutes.ts`, `notificationRoutes.ts`, related services.

---

## F2 — GitHub team-member batching

**Trigger:** GitHub provider sync failures / rate-limit storms after BatchedTeamMemberResolver PRs (`#14` / related).

**Preferred (feature flag):**

```yaml
# app-config.yaml
catalog:
  providers:
    github:
      # Set batching off if your deployment wires github.batchMembers
      # (see BatchedTeamMemberResolver / WO-002 docs). If the flag was removed,
      # use git revert below.
```

**Fallback:**

```bash
git revert -m 1 <merge-commit-of-batching-PR>
yarn test plugins/catalog-backend-module-github
```

**Verify**

- [ ] Catalog GitHub sync completes
- [ ] Logs show sequential `queryWithPaging` path (or reduced batch errors)
- [ ] Module tests PASS

---

## F3 — Circular dependency CI gate

**Trigger:** CI blocks all PRs due to ratchet / madge false positives after PR `#26`.

```bash
# Option A — revert the CI batch that introduced CIRCULAR_DEPS_BASELINE
git revert -m 1 <merge-commit-of-PR-26>   # only if safe vs other #26 changes

# Option B — surgically edit .github/workflows/ci.yml:
# - remove/raise CIRCULAR_DEPS_BASELINE enforcement, or
# - restore continue-on-error for the circular-deps step
```

**Verify**

- [ ] A clean PR no longer fails solely on residual ≤ baseline cycles
- [ ] Note: disabling the gate allows new cycles until re-enabled

---

## F4 — MUI v4 → `@backstage/ui`

**Trigger:** severe UI regressions after `#20` / `#24` / `#26` / `#27`.

```bash
# Prefer targeted reverts newest-first:
git revert -m 1 <PR-27-SHA>   # a11y/Chromatic wiring (optional)
git revert -m 1 <PR-26-SHA>   # app MUI removal / related
# Then WO-023 (#24), WO-015 (#20) as needed

yarn install
yarn why @material-ui/core
```

Use `.agents/skills/mui-to-bui-migration/` bidirectional guidance for manual restore of imports. Residual `packages/core-components` MUI is tracked in issue `#25`.

**Verify**

- [ ] `yarn why @material-ui/core` matches expected restore
- [ ] App boots; Chromatic / smoke UI OK

---

## F5 — catalog `queryEntities` decomposition

**Trigger:** catalog query latency / incorrect pagination after `#21` (and WO-016..024 series).

```bash
git revert <WO-016..WO-024 merge SHAs as required>
yarn test plugins/catalog-backend
# Optional latency harness after restore:
# WO032_RUN=1 yarn test plugins/catalog-backend/src/service/__benchmarks__/queryEntities.bench.test.ts
```

**Verify**

- [ ] catalog-backend tests PASS (Docker needed for Postgres fixtures)
- [ ] catalog-client OpenAPI response shapes unchanged
- [ ] Spot-check entity list / search in UI

---

## Post-rollback checklist (all phases)

1. `yarn install`
2. Targeted package tests for the rolled-back area
3. `local-ci run --repo . --profile backstage-modern` (if available)
4. Announce which phase was rolled back and open a forward-fix issue
