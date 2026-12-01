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
import { NotificationDeliveryService } from './NotificationDeliveryService.ts';
import { NotificationQueryService } from './NotificationQueryService.ts';
import { createNotificationRoutes } from './notificationRoutes.ts';

describe('createNotificationRoutes', () => {
  const userHttpAuth = mockServices.httpAuth({
    defaultCredentials: mockCredentials.user(),
  });
  const serviceHttpAuth = mockServices.httpAuth({
    defaultCredentials: mockCredentials.service({
      subject: 'plugin:notifications',
    }),
  });
  const userInfo = mockServices.userInfo();

  let deliveryService: jest.Mocked<NotificationDeliveryService>;
  let queryService: jest.Mocked<NotificationQueryService>;

  function buildApp(
    httpAuth: ReturnType<typeof mockServices.httpAuth>,
  ): express.Express {
    const router = createNotificationRoutes({
      deliveryService,
      queryService,
      httpAuth,
      userInfo,
    });
    return express().use(express.json()).use(router).use(mockErrorHandler());
  }

  beforeEach(() => {
    deliveryService = {
      send: jest.fn().mockResolvedValue({ id: 'sent-1' }),
    } as unknown as jest.Mocked<NotificationDeliveryService>;
    queryService = {
      listNotifications: jest.fn().mockResolvedValue({
        totalCount: 1,
        notifications: [{ id: 'n1' }],
      }),
      getStatus: jest.fn().mockResolvedValue({ unread: 2 }),
      getNotification: jest.fn().mockResolvedValue({ id: 'n1' }),
      appendCommonOptions: jest.fn(),
    } as unknown as jest.Mocked<NotificationQueryService>;
  });

  it('GET /notifications lists notifications', async () => {
    const app = buildApp(userHttpAuth);
    await request(app)
      .get('/notifications?offset=0&limit=10&orderField=created&topic=alerts')
      .expect(200, { totalCount: 1, notifications: [{ id: 'n1' }] });
    expect(queryService.listNotifications).toHaveBeenCalledWith(
      expect.objectContaining({
        offset: '0',
        limit: '10',
        topic: 'alerts',
        orderField: [{ field: 'created', order: undefined }],
      }),
    );
  });

  it('GET / mirrors list', async () => {
    const app = buildApp(userHttpAuth);
    await request(app).get('/').expect(200);
    expect(queryService.listNotifications).toHaveBeenCalled();
  });

  it('GET /status returns unread count', async () => {
    const app = buildApp(userHttpAuth);
    await request(app).get('/status').expect(200, { unread: 2 });
  });

  it('GET /notifications/:id returns a notification', async () => {
    const app = buildApp(userHttpAuth);
    await request(app).get('/notifications/n1').expect(200, { id: 'n1' });
    expect(queryService.getNotification).toHaveBeenCalledWith(
      'user:default/mock',
      'n1',
    );
  });

  it('POST /notifications sends with service credentials', async () => {
    const app = buildApp(serviceHttpAuth);
    const payload = {
      recipients: { type: 'entity' as const, entityRefs: ['user:default/a'] },
      payload: { title: 't', description: 'd', link: '/x', severity: 'normal' },
    };
    await request(app).post('/notifications').send(payload).expect(200);
    expect(deliveryService.send).toHaveBeenCalledTimes(1);
    expect(deliveryService.send.mock.calls[0][1]).toEqual(payload);
  });
});
