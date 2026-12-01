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
import { createOpenApiRouter, EndpointMap } from '../schema/openapi';
import { internal as openapi } from '@backstage/backend-openapi-utils';
import { NotificationGetOptions, TopicGetOptions } from '../database';
import { CatalogService } from '@backstage/plugin-catalog-node';
import {
  NotificationProcessor,
  NotificationRecipientResolver,
} from '@backstage/plugin-notifications-node';
import { InputError } from '@backstage/errors';
import {
  AuthService,
  HttpAuthService,
  LoggerService,
  UserInfoService,
} from '@backstage/backend-plugin-api';
import { SignalsService } from '@backstage/plugin-signals-node';
import { NotificationSettings } from '@backstage/plugin-notifications-common';
import { parseEntityOrderFieldParams } from './parseEntityOrderFieldParams';
import { Config } from '@backstage/config';
import { NotificationsStore } from '../database';
import { DefaultNotificationRecipientResolver } from './DefaultNotificationRecipientResolver.ts';
import { getUser } from './utils.ts';
import { NotificationSettingsService } from './NotificationSettingsService.ts';
import { NotificationDeliveryService } from './NotificationDeliveryService.ts';
import { NotificationQueryService } from './NotificationQueryService.ts';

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

  const listNotificationsHandler: openapi.EndpointMapRequestHandler<
    EndpointMap,
    '/notifications',
    'get'
  > = async (req, res) => {
    const user = await getUser(req, httpAuth, userInfo);
    const opts: NotificationGetOptions = { user };
    if (req.query.offset !== undefined) {
      opts.offset = req.query.offset;
    }
    if (req.query.limit !== undefined) {
      opts.limit = req.query.limit;
    }
    if (req.query.orderField !== undefined) {
      opts.orderField = parseEntityOrderFieldParams({
        orderField: req.query.orderField,
      });
    }
    if (req.query.topic) {
      opts.topic = req.query.topic;
    }
    queryService.appendCommonOptions(req, opts);

    const result = await queryService.listNotifications(opts);
    res.json(result);
  };

  router.get('/', listNotificationsHandler); // Deprecated alias of /notifications
  router.get('/notifications', listNotificationsHandler);

  router.get('/status', async (req, res) => {
    const user = await getUser(req, httpAuth, userInfo);
    const status = await queryService.getStatus(user);
    res.json(status);
  });

  router.get('/settings', async (req, res) => {
    const user = await getUser(req, httpAuth, userInfo);
    const response = await settingsService.getNotificationSettings(
      user,
      processors,
    );
    res.json(response);
  });

  router.post('/settings', async (req, res) => {
    const user = await getUser(req, httpAuth, userInfo);
    const channels = settingsService.getNotificationChannels(processors);
    const settings: NotificationSettings = req.body;
    if (settings.channels.some(c => !channels.includes(c.id))) {
      throw new InputError('Invalid channel');
    }
    await store.saveNotificationSettings({ user, settings });
    const response = await settingsService.getNotificationSettings(
      user,
      processors,
    );
    res.json(response);
  });

  router.get('/topics', async (req, res) => {
    const user = await getUser(req, httpAuth, userInfo);
    const opts: TopicGetOptions = { user };
    queryService.appendCommonOptions(req, opts);
    const topics = await queryService.getTopics(opts);
    res.json(topics);
  });

  const getNotificationHandler: openapi.EndpointMapRequestHandler<
    EndpointMap,
    '/notifications/{id}',
    'get'
  > = async (req, res) => {
    const user = await getUser(req, httpAuth, userInfo);
    const notification = await queryService.getNotification(
      user,
      req.params.id,
    );
    res.json(notification);
  };

  // Make sure this is the last "GET" handler.
  router.get('/:id', getNotificationHandler); // Deprecated alias of /notifications/:id
  router.get('/notifications/:id', getNotificationHandler);

  const updateNotificationsHandler: openapi.EndpointMapRequestHandler<
    EndpointMap,
    '/notifications/update',
    'post'
  > = async (req, res) => {
    const user = await getUser(req, httpAuth, userInfo);
    const { ids, read, saved } = req.body;

    const notifications = await queryService.updateNotifications(
      user,
      ids,
      read,
      saved,
    );
    res.json(notifications);
  };

  router.post('/update', updateNotificationsHandler); // Deprecated alias of /notifications/update
  router.post('/notifications/update', updateNotificationsHandler);

  const createNotificationsHandler: openapi.EndpointMapRequestHandler<
    EndpointMap,
    '/notifications',
    'post'
  > = async (req, res) => {
    const credentials = await httpAuth.credentials(req, {
      allow: ['service'],
    });

    const origin = credentials.principal.subject;
    const notifications = await deliveryService.send(origin, req.body);
    res.json(notifications);
  };

  // Add new notification
  router.post('/', createNotificationsHandler); // Deprecated alias of /notifications
  router.post('/notifications', createNotificationsHandler);

  return router;
}
