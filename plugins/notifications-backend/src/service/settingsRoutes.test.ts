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
import request from 'supertest';
import {
  mockCredentials,
  mockErrorHandler,
  mockServices,
} from '@backstage/backend-test-utils';
import { NotificationsStore } from '../database';
import { NotificationSettingsService } from './NotificationSettingsService.ts';
import { createSettingsRoutes } from './settingsRoutes.ts';

const mockSettings: { channels: { id: string; enabled?: boolean }[] } = {
  channels: [{ id: 'Web', enabled: true }],
};

describe('createSettingsRoutes', () => {
  const httpAuth = mockServices.httpAuth({
    defaultCredentials: mockCredentials.user(),
  });
  const userInfo = mockServices.userInfo();

  let settingsService: jest.Mocked<NotificationSettingsService>;
  let store: jest.Mocked<NotificationsStore>;
  let app: express.Express;

  beforeEach(() => {
    settingsService = {
      getNotificationSettings: jest.fn().mockResolvedValue(mockSettings),
      getNotificationChannels: jest.fn().mockReturnValue(['Web']),
    } as unknown as jest.Mocked<NotificationSettingsService>;
    store = {
      saveNotificationSettings: jest.fn().mockResolvedValue(undefined),
    } as unknown as jest.Mocked<NotificationsStore>;

    const router = createSettingsRoutes({
      settingsService,
      store,
      processors: [],
      httpAuth,
      userInfo,
    });
    app = express().use(express.json()).use(router).use(mockErrorHandler());
  });

  it('GET /settings returns settings', async () => {
    await request(app).get('/settings').expect(200, mockSettings);
    expect(settingsService.getNotificationSettings).toHaveBeenCalled();
  });

  it('POST /settings saves and returns settings', async () => {
    await request(app)
      .post('/settings')
      .send(mockSettings)
      .expect(200, mockSettings);
    expect(store.saveNotificationSettings).toHaveBeenCalled();
    expect(settingsService.getNotificationSettings).toHaveBeenCalled();
  });

  it('POST /settings rejects invalid channel', async () => {
    await request(app)
      .post('/settings')
      .send({ channels: [{ id: 'Unknown' }] })
      .expect(400);
  });
});
