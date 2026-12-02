# Notifications backend router decomposition

## Overview

`plugins/notifications-backend/src/service/router.ts` was refactored from a single
file that contained HTTP handlers, business logic, and route registration into a
layered layout: three service classes, three route modules, and a lightweight
`createRouter` orchestrator.

The **public HTTP API and plugin wiring are unchanged**. Adopters that only use the
backend plugin entry point do not need to change anything.

This guide is for **internal** consumers that deep-import symbols from
`router.ts` (or paths that re-exported those symbols). Those imports should move
to the dedicated modules listed below.

## Before

A single `router.ts` file held:

- `createRouter` and `RouterOptions`
- Notification delivery, settings, and query logic inline
- All REST route handlers registered directly on the OpenAPI router

Typical deep import (discouraged, but previously possible in forks):

```ts
import { createRouter, RouterOptions } from './service/router';
```

## After

| Layer            | File                                         | Responsibility                          |
| ---------------- | -------------------------------------------- | --------------------------------------- |
| Orchestrator     | `src/service/router.ts`                      | Wires services and mounts route modules |
| Delivery service | `src/service/NotificationDeliveryService.ts` | Send and process notifications          |
| Settings service | `src/service/NotificationSettingsService.ts` | User and topic settings                 |
| Query service    | `src/service/NotificationQueryService.ts`    | Read, list, and topic state             |
| Delivery routes  | `src/service/notificationRoutes.ts`          | Delivery and listing HTTP handlers      |
| Settings routes  | `src/service/settingsRoutes.ts`              | Settings HTTP handlers                  |
| Topics routes    | `src/service/topicsRoutes.ts`                | Topic and read-state HTTP handlers      |

`RouterOptions` and `createRouter` remain exported from `router.ts`.

## Import path mapping

| Symbol                                 | Old import path             | New import path                                    |
| -------------------------------------- | --------------------------- | -------------------------------------------------- |
| `createRouter`                         | `.../service/router`        | `.../service/router` (unchanged)                   |
| `RouterOptions`                        | `.../service/router`        | `.../service/router` (unchanged)                   |
| `NotificationDeliveryService`          | `.../service/router` (shim) | `.../service/NotificationDeliveryService`          |
| `NotificationDeliveryServiceOptions`   | `.../service/router` (shim) | `.../service/NotificationDeliveryService`          |
| `NotificationSettingsService`          | `.../service/router` (shim) | `.../service/NotificationSettingsService`          |
| `NotificationSettingsServiceOptions`   | `.../service/router` (shim) | `.../service/NotificationSettingsService`          |
| `NotificationQueryService`             | `.../service/router` (shim) | `.../service/NotificationQueryService`             |
| `NotificationQueryServiceOptions`      | `.../service/router` (shim) | `.../service/NotificationQueryService`             |
| `createNotificationRoutes`             | `.../service/router` (shim) | `.../service/notificationRoutes`                   |
| `CreateNotificationRoutesOptions`      | `.../service/router` (shim) | `.../service/notificationRoutes`                   |
| `createSettingsRoutes`                 | `.../service/router` (shim) | `.../service/settingsRoutes`                       |
| `CreateSettingsRoutesOptions`          | `.../service/router` (shim) | `.../service/settingsRoutes`                       |
| `createTopicsRoutes`                   | `.../service/router` (shim) | `.../service/topicsRoutes`                         |
| `CreateTopicsRoutesOptions`            | `.../service/router` (shim) | `.../service/topicsRoutes`                         |
| `DefaultNotificationRecipientResolver` | `.../service/router` (shim) | `.../service/DefaultNotificationRecipientResolver` |

Paths shown as `.../service/` mean
`plugins/notifications-backend/src/service/` (or the same path under
`@backstage/plugin-notifications-backend` in a published package layout).

## Timeline

Deprecated re-exports from `router.ts` are provided for **one release cycle**.
After that, import the symbols from the **New import path** column directly.

## Examples

### Service class

```diff
-import { NotificationDeliveryService } from '@backstage/plugin-notifications-backend/src/service/router';
+import { NotificationDeliveryService } from '@backstage/plugin-notifications-backend/src/service/NotificationDeliveryService';
```

### Route factory

```diff
-import { createTopicsRoutes } from './router';
+import { createTopicsRoutes } from './topicsRoutes';
```

### Unchanged public surface

```ts
// plugin.ts — no change required
import { createRouter } from './service/router';
```
