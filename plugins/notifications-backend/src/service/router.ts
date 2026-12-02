/*
 * Copyright 2023 The Backstage Authors
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *     http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */

import express from 'express';
import { createOpenApiRouter } from '../schema/openapi';
import { CatalogService } from '@backstage/plugin-catalog-node';
import {
  NotificationProcessor,
  NotificationRecipientResolver,
} from '@backstage/plugin-notifications-node';
import {
  AuthService,
  HttpAuthService,
  LoggerService,
  UserInfoService,
} from '@backstage/backend-plugin-api';
import { SignalsService } from '@backstage/plugin-signals-node';
import { Config } from '@backstage/config';
import { NotificationsStore } from '../database';
import { DefaultNotificationRecipientResolver } from './DefaultNotificationRecipientResolver.ts';
import { NotificationSettingsService } from './NotificationSettingsService.ts';
import { NotificationDeliveryService } from './NotificationDeliveryService.ts';
import { NotificationQueryService } from './NotificationQueryService.ts';
import { createSettingsRoutes } from './settingsRoutes.ts';
import { createTopicsRoutes } from './topicsRoutes.ts';
import { createNotificationRoutes } from './notificationRoutes.ts';

/** @internal */
export interface RouterOptions {
  logger: LoggerService;
  config: Config;
  store: NotificationsStore;
  auth: AuthService;
  httpAuth: HttpAuthService;
  userInfo: UserInfoService;
  signals?: SignalsService;
  catalog: CatalogService;
  processors?: NotificationProcessor[];
  recipientResolver?: NotificationRecipientResolver;
}

/** @internal */
export async function createRouter(
  options: RouterOptions,
): Promise<express.Router> {
  const {
    config,
    logger,
    store,
    auth,
    httpAuth,
    userInfo,
    catalog,
    processors = [],
    signals,
    recipientResolver,
  } = options;

  const usedRecipientResolver =
    recipientResolver ??
    new DefaultNotificationRecipientResolver(auth, catalog);

  const settingsService = new NotificationSettingsService({ store, config });

  const deliveryService = new NotificationDeliveryService({
    store,
    config,
    logger,
    catalog,
    processors,
    signals,
    recipientResolver: usedRecipientResolver,
    settingsService,
  });

  const queryService = new NotificationQueryService({ store, signals });

  const router = await createOpenApiRouter();

  router.use(
    createSettingsRoutes({
      settingsService,
      store,
      processors,
      httpAuth,
      userInfo,
    }),
  );
  router.use(
    createTopicsRoutes({
      queryService,
      httpAuth,
      userInfo,
    }),
  );
  router.use(
    createNotificationRoutes({
      deliveryService,
      queryService,
      httpAuth,
      userInfo,
    }),
  );

  return router;
}

/**
 * @deprecated Import from `./NotificationDeliveryService` instead. See `MIGRATION.md` in the package root.
 */
export {
  NotificationDeliveryService,
  type NotificationDeliveryServiceOptions,
} from './NotificationDeliveryService.ts';

/**
 * @deprecated Import from `./NotificationSettingsService` instead. See `MIGRATION.md` in the package root.
 */
export {
  NotificationSettingsService,
  type NotificationSettingsServiceOptions,
} from './NotificationSettingsService.ts';

/**
 * @deprecated Import from `./NotificationQueryService` instead. See `MIGRATION.md` in the package root.
 */
export {
  NotificationQueryService,
  type NotificationQueryServiceOptions,
} from './NotificationQueryService.ts';

/**
 * @deprecated Import from `./notificationRoutes` instead. See `MIGRATION.md` in the package root.
 */
export {
  createNotificationRoutes,
  type CreateNotificationRoutesOptions,
} from './notificationRoutes.ts';

/**
 * @deprecated Import from `./settingsRoutes` instead. See `MIGRATION.md` in the package root.
 */
export {
  createSettingsRoutes,
  type CreateSettingsRoutesOptions,
} from './settingsRoutes.ts';

/**
 * @deprecated Import from `./topicsRoutes` instead. See `MIGRATION.md` in the package root.
 */
export {
  createTopicsRoutes,
  type CreateTopicsRoutesOptions,
} from './topicsRoutes.ts';

/**
 * @deprecated Import from `./DefaultNotificationRecipientResolver` instead. See `MIGRATION.md` in the package root.
 */
export { DefaultNotificationRecipientResolver } from './DefaultNotificationRecipientResolver.ts';
