# WO-035 — Rollback runbook (five modernization phases)

Repo: `chetas-opsera/Backstage_Modern` (remote `modern`). Default branch: `master`.

## F1 — Notifications router decomposition

```bash
git revert -m 1 <merge-commit-of-PR-13>   # or revert the squash SHA on master
# Verify: plugins/notifications-backend/src/service/router.ts is monolithic again
yarn test plugins/notifications-backend
```

## F2 — GitHub batching

In `app-config.yaml`:

```yaml
catalog:
  providers:
    github:
      # feature flag documented in WO-002/021 work
```

Or revert the merge commit for BatchedTeamMemberResolver PRs (`#14` / related).  
Verify with catalog-backend-module-github tests.

## F3 — Circular dependency CI gate

```bash
# Restore pre-ratchet CI: revert PR #26 circular-deps section or
# lower/remove CIRCULAR_DEPS_BASELINE enforcement in .github/workflows/ci.yml
git revert -m 1 <merge-commit-of-PR-26>   # only if rolling back the whole batch
```

## F4 — MUI → BUI

- Use `.agents/skills/mui-to-bui-migration/` bidirectional guidance.
- Revert WO-015 (#20), WO-023 (#24), WO-030 (#26), WO-033 (#27) as needed.
- Restore `@material-ui/*` in package.json if consumers break.
- core-components residual MUI tracked in issue #25.

## F5 — queryEntities decomposition

```bash
git revert <WO-016..WO-024 merge SHAs as required>
# Restore monolithic DefaultEntitiesCatalog.queryEntities
yarn test plugins/catalog-backend
```

## Verification after any rollback

1. `yarn install`
2. Targeted package tests
3. `local-ci run --repo . --profile backstage-modern`
