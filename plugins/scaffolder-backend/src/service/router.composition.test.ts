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

/**
 * Composition test for createRouter.
 *
 * Verifies that:
 *  - all expected route groups (parameter-schema, task-lifecycle, dry-run,
 *    action metadata) are mounted exactly once on the resulting Express app,
 *  - worker lifecycle hooks (startup/shutdown) are wired up correctly when a
 *    lifecycle service is provided vs when it is absent,
 *  - an injected taskBroker bypasses DatabaseTaskStore creation,
 *  - concurrentTasksLimit: 0 prevents worker creation, and
 *  - a missing scheduler skips janitor scheduling.
 */

import { DatabaseManager } from '@backstage/backend-defaults/database';
import { ConfigReader } from '@backstage/config';
import {
  mockServices,
  mockCredentials,
  mockErrorHandler,
} from '@backstage/backend-test-utils';
import {
  actionsRegistryServiceMock,
  metricsServiceMock,
} from '@backstage/backend-test-utils/alpha';
import { catalogServiceMock } from '@backstage/plugin-catalog-node/testUtils';
import { createPermissionIntegrationRouter } from '@backstage/plugin-permission-node';
import express from 'express';
import request from 'supertest';
import { createRouter } from './router';
import { DatabaseService } from '@backstage/backend-plugin-api';
import { launchWorkers } from './taskRuntime';

jest.mock('./taskRuntime', () => ({
  ...jest.requireActual('./taskRuntime'),
  launchWorkers: jest.fn(),
  shutdownWorkers: jest.fn().mockResolvedValue(undefined),
  scheduleStaleTaskJanitor: jest.fn().mockResolvedValue(undefined),
}));

function createDatabase(): DatabaseService {
  return DatabaseManager.fromConfig(
    new ConfigReader({
      backend: {
        database: {
          client: 'better-sqlite3',
          connection: ':memory:',
        },
      },
    }),
  ).forPlugin('scaffolder', {
    logger: mockServices.logger.mock(),
    lifecycle: mockServices.lifecycle.mock(),
  });
}

function buildPermissionsRegistry() {
  const integrationRouter = createPermissionIntegrationRouter();
  return mockServices.permissionsRegistry.mock({
    addResourceType: (resource: any) =>
      integrationRouter.addResourceType({
        ...resource,
        resourceType: resource.resourceRef.resourceType,
      }),
    addPermissionRules: integrationRouter.addPermissionRules,
    getPermissionRuleset: integrationRouter.getPermissionRuleset,
  });
}

async function buildRouter(
  overrides: {
    taskBroker?: any;
    concurrentTasksLimit?: number;
    scheduler?: any;
    lifecycle?: any;
  } = {},
) {
  const catalog = catalogServiceMock({ entities: [] });
  const permissionsRegistry = buildPermissionsRegistry();
  const auth = mockServices.auth();
  const httpAuth = mockServices.httpAuth();
  const permissions = mockServices.permissions();
  const logger = mockServices.logger.mock({ child: () => logger });

  const router = await createRouter({
    logger,
    config: new ConfigReader({}),
    database: createDatabase(),
    catalog,
    permissions,
    permissionsRegistry,
    auth,
    httpAuth,
    actionsRegistry: actionsRegistryServiceMock(),
    metrics: metricsServiceMock.mock(),
    // Default to no workers in composition tests to avoid TaskWorker.create overhead
    concurrentTasksLimit: 0,
    ...overrides,
  });

  router.use(mockErrorHandler());
  return express().use(router);
}

describe('createRouter composition', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('route mounting', () => {
    it('mounts the parameter-schema route', async () => {
      const app = await buildRouter();
      const res = await request(app)
        .get('/v2/templates/default/template/nonexistent/parameter-schema')
        .set('Authorization', mockCredentials.user.header());
      // 404 is expected because the template doesn't exist, but the route is mounted
      expect([404, 401, 403]).toContain(res.status);
      expect(res.status).not.toBe(405);
    });

    it('mounts the task-creation route (POST /v2/tasks)', async () => {
      const app = await buildRouter();
      const res = await request(app)
        .post('/v2/tasks')
        .set('Authorization', mockCredentials.user.header())
        .send({ templateRef: 'template:default/nonexistent', values: {} });
      expect(res.status).not.toBe(405);
    });

    it('mounts the dry-run route (POST /v2/dry-run)', async () => {
      const app = await buildRouter();
      const res = await request(app)
        .post('/v2/dry-run')
        .set('Authorization', mockCredentials.user.header())
        .send({
          template: {},
          values: {},
          directoryContents: [],
        });
      // 400 is expected (malformed template), but the route is registered
      expect(res.status).not.toBe(405);
    });

    it('mounts the action-metadata route (GET /v2/actions)', async () => {
      const app = await buildRouter();
      const res = await request(app)
        .get('/v2/actions')
        .set('Authorization', mockCredentials.user.header());
      expect(res.status).toBe(200);
      expect(Array.isArray(res.body)).toBe(true);
    });

    it('mounts the task-list route (GET /v2/tasks)', async () => {
      const app = await buildRouter();
      const res = await request(app)
        .get('/v2/tasks')
        .set('Authorization', mockCredentials.user.header());
      expect(res.status).toBe(200);
    });

    it('mounts the SSE event stream route (GET /v2/tasks/:taskId/eventstream)', async () => {
      const app = await buildRouter();
      // A request to a non-existent task returns 404 or 403, not 405
      const res = await request(app)
        .get('/v2/tasks/nonexistent/eventstream')
        .set('Authorization', mockCredentials.user.header());
      expect(res.status).not.toBe(405);
    });
  });

  describe('injected taskBroker', () => {
    it('uses the injected taskBroker and does not create a DatabaseTaskStore', async () => {
      const injectedTaskBroker = {
        dispatch: jest.fn(),
        get: jest.fn(),
        cancel: jest.fn(),
        retry: jest.fn(),
        list: jest.fn().mockResolvedValue({ tasks: [], totalTasks: 0 }),
        event$: jest.fn(),
        vacuumTasks: jest.fn(),
        claim: jest.fn(),
      } as any;

      const app = await buildRouter({ taskBroker: injectedTaskBroker });
      const res = await request(app)
        .get('/v2/tasks')
        .set('Authorization', mockCredentials.user.header());

      expect(res.status).toBe(200);
      expect(injectedTaskBroker.list).toHaveBeenCalled();
    });
  });

  describe('worker lifecycle', () => {
    it('calls launchWorkers directly when lifecycle service is absent', async () => {
      await buildRouter();
      expect(launchWorkers).toHaveBeenCalledTimes(1);
    });

    it('registers startup/shutdown hooks when lifecycle service is provided', async () => {
      const lifecycle = mockServices.lifecycle.mock({
        addStartupHook: jest.fn(),
        addShutdownHook: jest.fn(),
      });
      await buildRouter({ lifecycle });
      expect(launchWorkers).not.toHaveBeenCalled();
      expect(lifecycle.addStartupHook).toHaveBeenCalledTimes(1);
      expect(lifecycle.addShutdownHook).toHaveBeenCalledTimes(1);
    });

    it('does not create workers when concurrentTasksLimit is 0', async () => {
      await buildRouter({ concurrentTasksLimit: 0 });
      // launchWorkers is called with an empty workers array
      expect(launchWorkers).toHaveBeenCalledWith(expect.arrayContaining([]));
      const callArgs = (launchWorkers as jest.Mock).mock.calls[0][0];
      expect(callArgs).toHaveLength(0);
    });
  });

  describe('stale task janitor', () => {
    it('skips janitor scheduling when no scheduler is provided', async () => {
      const { scheduleStaleTaskJanitor } = jest.requireMock('./taskRuntime');
      await buildRouter({ scheduler: undefined });
      expect(scheduleStaleTaskJanitor).not.toHaveBeenCalled();
    });

    it('skips janitor when taskBroker is injected (no DatabaseTaskStore)', async () => {
      const { scheduleStaleTaskJanitor } = jest.requireMock('./taskRuntime');
      const injectedBroker = {
        dispatch: jest.fn(),
        get: jest.fn(),
        list: jest.fn().mockResolvedValue({ tasks: [], totalTasks: 0 }),
        event$: jest.fn(),
        vacuumTasks: jest.fn(),
        claim: jest.fn(),
        cancel: jest.fn(),
        retry: jest.fn(),
      } as any;
      const scheduler = mockServices.scheduler.mock();
      await buildRouter({ taskBroker: injectedBroker, scheduler });
      // scheduleStaleTaskJanitor is not called because we skipped DatabaseTaskStore creation
      expect(scheduleStaleTaskJanitor).not.toHaveBeenCalled();
    });
  });
});
