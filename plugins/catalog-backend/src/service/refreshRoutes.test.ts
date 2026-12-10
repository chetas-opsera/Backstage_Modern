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

import { MiddlewareFactory } from '@backstage/backend-defaults/rootHttpRouter';
import {
  mockCredentials,
  mockServices,
} from '@backstage/backend-test-utils';
import express from 'express';
import request from 'supertest';
import { RefreshService } from './types';
import { createRefreshRoutes } from './refreshRoutes';

const middleware = MiddlewareFactory.create({
  logger: mockServices.logger.mock(),
  config: mockServices.rootConfig(),
});

describe('createRefreshRoutes', () => {
  let refreshService: jest.Mocked<RefreshService>;
  let app: express.Express;

  beforeEach(() => {
    refreshService = { refresh: jest.fn() };

    const router = createRefreshRoutes({
      auth: mockServices.auth(),
      httpAuth: mockServices.httpAuth(),
      refreshService,
      auditor: mockServices.auditor.mock(),
    });
    router.use(middleware.error());
    app = express().use(express.json()).use(router);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('POST /refresh', () => {
    it('uses httpAuth.credentials for a normal request', async () => {
      refreshService.refresh.mockResolvedValue(undefined);

      const response = await request(app)
        .post('/refresh')
        .set('Content-Type', 'application/json')
        .send({ entityRef: 'component:default/my-service' });

      expect(response.status).toBe(200);
      expect(refreshService.refresh).toHaveBeenCalledWith({
        entityRef: 'component:default/my-service',
        credentials: mockCredentials.user(),
      });
    });

    it('uses auth.authenticate for the body authorizationToken backwards-compatibility path', async () => {
      refreshService.refresh.mockResolvedValue(undefined);

      const response = await request(app)
        .post('/refresh')
        .set('Content-Type', 'application/json')
        .send({
          entityRef: 'component:default/my-service',
          authorizationToken: mockCredentials.user.token('user:default/other'),
        });

      expect(response.status).toBe(200);
      expect(refreshService.refresh).toHaveBeenCalledWith({
        entityRef: 'component:default/my-service',
        credentials: mockCredentials.user('user:default/other'),
      });
    });

    it('does not expose authorizationToken in the refresh call', async () => {
      refreshService.refresh.mockResolvedValue(undefined);

      await request(app)
        .post('/refresh')
        .set('Content-Type', 'application/json')
        .send({
          entityRef: 'component:default/my-service',
          authorizationToken: mockCredentials.user.token('user:default/other'),
        });

      expect(refreshService.refresh).toHaveBeenCalledWith(
        expect.not.objectContaining({ authorizationToken: expect.anything() }),
      );
    });

    it('emits an audit success event on refreshService success', async () => {
      refreshService.refresh.mockResolvedValue(undefined);
      const auditor = mockServices.auditor.mock();
      const auditEventMock = {
        success: jest.fn().mockResolvedValue(undefined),
        fail: jest.fn().mockResolvedValue(undefined),
      };
      auditor.createEvent = jest.fn().mockResolvedValue(auditEventMock);

      const router = createRefreshRoutes({
        auth: mockServices.auth(),
        httpAuth: mockServices.httpAuth(),
        refreshService,
        auditor,
      });
      router.use(middleware.error());
      const testApp = express().use(express.json()).use(router);

      const response = await request(testApp)
        .post('/refresh')
        .set('Content-Type', 'application/json')
        .send({ entityRef: 'component:default/my-service' });

      expect(response.status).toBe(200);
      expect(auditEventMock.success).toHaveBeenCalledTimes(1);
      expect(auditEventMock.fail).not.toHaveBeenCalled();
    });

    it('emits an audit failure event when refreshService throws', async () => {
      const error = new Error('Refresh failed');
      refreshService.refresh.mockRejectedValue(error);
      const auditor = mockServices.auditor.mock();
      const auditEventMock = {
        success: jest.fn().mockResolvedValue(undefined),
        fail: jest.fn().mockResolvedValue(undefined),
      };
      auditor.createEvent = jest.fn().mockResolvedValue(auditEventMock);

      const router = createRefreshRoutes({
        auth: mockServices.auth(),
        httpAuth: mockServices.httpAuth(),
        refreshService,
        auditor,
      });
      router.use(middleware.error());
      const testApp = express().use(express.json()).use(router);

      const response = await request(testApp)
        .post('/refresh')
        .set('Content-Type', 'application/json')
        .send({ entityRef: 'component:default/my-service' });

      expect(response.status).toBe(500);
      expect(auditEventMock.fail).toHaveBeenCalledTimes(1);
      expect(auditEventMock.fail).toHaveBeenCalledWith(
        expect.objectContaining({ error }),
      );
      expect(auditEventMock.success).not.toHaveBeenCalled();
    });

    it('returns 500 and re-throws the error when refreshService fails', async () => {
      refreshService.refresh.mockRejectedValue(new Error('Service error'));

      const response = await request(app)
        .post('/refresh')
        .set('Content-Type', 'application/json')
        .send({ entityRef: 'component:default/my-service' });

      expect(response.status).toBe(500);
    });
  });
});
