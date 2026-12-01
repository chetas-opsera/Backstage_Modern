/*
 * Copyright 2026 The Backstage Authors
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
import PromiseRouter from 'express-promise-router';
import { internal as openapi } from '@backstage/backend-openapi-utils';
import {
  HttpAuthService,
  UserInfoService,
} from '@backstage/backend-plugin-api';
import { NotificationGetOptions } from '../database';
import { EndpointMap } from '../schema/openapi';
import { parseEntityOrderFieldParams } from './parseEntityOrderFieldParams';
import { NotificationDeliveryService } from './NotificationDeliveryService.ts';
import { NotificationQueryService } from './NotificationQueryService.ts';
import { getUser } from './utils.ts';

/** @internal */
export interface CreateNotificationRoutesOptions {
  deliveryService: NotificationDeliveryService;
  queryService: NotificationQueryService;
  httpAuth: HttpAuthService;
  userInfo: UserInfoService;
}

/** @internal */
export function createNotificationRoutes(
  options: CreateNotificationRoutesOptions,
): express.Router {
  const { deliveryService, queryService, httpAuth, userInfo } = options;
  const router = PromiseRouter();

  const listNotificationsHandler: openapi.EndpointMapRequestHandler<
    EndpointMap,
    '/notifications',
    'get'
  > = async (req, res) => {
    await httpAuth.credentials(req, { allow: ['user'] });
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
    await httpAuth.credentials(req, { allow: ['user'] });
    const user = await getUser(req, httpAuth, userInfo);
    const status = await queryService.getStatus(user);
    res.json(status);
  });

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

  router.post('/', createNotificationsHandler); // Deprecated alias of /notifications
  router.post('/notifications', createNotificationsHandler);

  const getNotificationHandler: openapi.EndpointMapRequestHandler<
    EndpointMap,
    '/notifications/{id}',
    'get'
  > = async (req, res) => {
    await httpAuth.credentials(req, { allow: ['user'] });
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

  return router;
}
