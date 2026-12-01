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
import { InputError } from '@backstage/errors';
import { NotificationProcessor } from '@backstage/plugin-notifications-node';
import { NotificationSettings } from '@backstage/plugin-notifications-common';
import { NotificationsStore } from '../database';
import { NotificationSettingsService } from './NotificationSettingsService.ts';
import { getUser } from './utils.ts';

/** @internal */
export interface CreateSettingsRoutesOptions {
  settingsService: NotificationSettingsService;
  store: NotificationsStore;
  processors: NotificationProcessor[];
  httpAuth: HttpAuthService;
  userInfo: UserInfoService;
}

/** @internal */
export function createSettingsRoutes(
  options: CreateSettingsRoutesOptions,
): express.Router {
  const { settingsService, store, processors, httpAuth, userInfo } = options;
  const router = PromiseRouter();

  router.get('/settings', async (req, res) => {
    await httpAuth.credentials(req, { allow: ['user'] });
    const user = await getUser(req, httpAuth, userInfo);
    const response = await settingsService.getNotificationSettings(
      user,
      processors,
    );
    res.json(response);
  });

  router.post('/settings', async (req, res) => {
    await httpAuth.credentials(req, { allow: ['user'] });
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

  return router;
}
