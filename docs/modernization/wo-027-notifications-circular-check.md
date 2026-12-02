# WO-027 — Circular deps after notifications router decomposition

**Date:** 2026-12-02  
**Scope:** `plugins/notifications-backend/src` (madge)

## Command

```bash
npx madge --circular --extensions ts,tsx plugins/notifications-backend/src
```

## Result

Madge reports **2** cycles when resolving from this package directory; both are **outside** the decomposed router modules:

1. `packages/integration` azureBlobStorage registry cycle (pre-existing)
2. `plugins/notifications-node` `DefaultNotificationService` ↔ `NotificationService` (pre-existing `-node` package)

**No new cycles** were introduced among `router.ts`, `settingsRoutes.ts`, `topicsRoutes.ts`, `notificationRoutes.ts`, or the Notification\*Service classes.

## Conclusion

PASS for WO-027 scope (decomposed notifications-backend route/service modules). Remaining cycles are tracked under the F3 circular-dependency epic, not introduced by F1 decomposition.
