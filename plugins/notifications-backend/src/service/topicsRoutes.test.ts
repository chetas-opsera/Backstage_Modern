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
import { NotificationQueryService } from './NotificationQueryService.ts';
import { createTopicsRoutes } from './topicsRoutes.ts';

describe('createTopicsRoutes', () => {
  const httpAuth = mockServices.httpAuth({
    defaultCredentials: mockCredentials.user(),
  });
  const userInfo = mockServices.userInfo();

  let queryService: jest.Mocked<NotificationQueryService>;
  let app: express.Express;

  beforeEach(() => {
    queryService = {
      getTopics: jest.fn().mockResolvedValue({ topics: ['a'] }),
      appendCommonOptions: jest.fn(),
      updateNotifications: jest
        .fn()
        .mockResolvedValue([{ id: 'n1', read: true }]),
    } as unknown as jest.Mocked<NotificationQueryService>;

    const router = createTopicsRoutes({
      queryService,
      httpAuth,
      userInfo,
    });
    app = express().use(express.json()).use(router).use(mockErrorHandler());
  });

  it('GET /topics returns topics', async () => {
    await request(app)
      .get('/topics')
      .expect(200, { topics: ['a'] });
    expect(queryService.getTopics).toHaveBeenCalled();
  });

  it('POST /notifications/update updates notifications', async () => {
    const body = { ids: ['n1'], read: true };
    await request(app).post('/notifications/update').send(body).expect(200);
    expect(queryService.updateNotifications).toHaveBeenCalledWith(
      'user:default/mock',
      body.ids,
      body.read,
      undefined,
    );
  });

  it('POST /update matches the deprecated alias', async () => {
    const body = { ids: ['n1'], saved: true };
    await request(app).post('/update').send(body).expect(200);
    expect(queryService.updateNotifications).toHaveBeenCalledWith(
      'user:default/mock',
      body.ids,
      undefined,
      body.saved,
    );
  });
});
