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
import {
  HttpAuthService,
  UserInfoService,
} from '@backstage/backend-plugin-api';
import { internal as openapi } from '@backstage/backend-openapi-utils';
import { TopicGetOptions } from '../database';
import { EndpointMap } from '../schema/openapi';
import { NotificationQueryService } from './NotificationQueryService.ts';
import { getUser } from './utils.ts';

/** @internal */
export interface CreateTopicsRoutesOptions {
  queryService: NotificationQueryService;
  httpAuth: HttpAuthService;
  userInfo: UserInfoService;
}

/** @internal */
export function createTopicsRoutes(
  options: CreateTopicsRoutesOptions,
): express.Router {
  const { queryService, httpAuth, userInfo } = options;
  const router = PromiseRouter();

  router.get('/topics', async (req, res) => {
    await httpAuth.credentials(req, { allow: ['user'] });
    const user = await getUser(req, httpAuth, userInfo);
    const opts: TopicGetOptions = { user };
    queryService.appendCommonOptions(req, opts);
    const topics = await queryService.getTopics(opts);
    res.json(topics);
  });

  const updateNotificationsHandler: openapi.EndpointMapRequestHandler<
    EndpointMap,
    '/notifications/update',
    'post'
  > = async (req, res) => {
    await httpAuth.credentials(req, { allow: ['user'] });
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

  return router;
}
