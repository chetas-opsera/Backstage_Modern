# WO-027 — Circular deps after notifications router decomposition

**Date:** 2026-12-02  
**Tip:** `19e37e5568` (`modern/master`)  
**Scope:** `plugins/notifications-backend/src/service` (madge)

## Commands

```bash
yarn madge --circular --extensions ts,tsx plugins/notifications-backend/src/service
```

## Result (2026-12-02 re-run)

Madge reports **2** cycles when resolving transitive imports from this directory; both are **outside** the decomposed router modules:

1. `packages/integration` azureBlobStorage registry cycle (pre-existing)
2. `plugins/notifications-node` `DefaultNotificationService` ↔ `NotificationService` (pre-existing `-node` package)

**No cycles** among `router.ts`, `settingsRoutes.ts`, `topicsRoutes.ts`, `notificationRoutes.ts`, or the Notification\*Service classes under `plugins/notifications-backend/src/service/`.

Route-module cross-import check: `settingsRoutes` / `topicsRoutes` / `notificationRoutes` do **not** import each other. Only `router.ts` composes them (plus compatibility re-exports).

## CI gate

Monorepo circular check remains a **baseline ratchet** (`CIRCULAR_DEPS_BASELINE=148` in `.github/workflows/ci.yml`, WO-028). Residual monorepo cycles are tracked under F3, not introduced by F1 decomposition.

## Conclusion

PASS for WO-027 scope (decomposed notifications-backend route/service modules).
