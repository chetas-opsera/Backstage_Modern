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
import ObservableImpl from 'zen-observable';
import {
  mockCredentials,
  mockErrorHandler,
  mockServices,
} from '@backstage/backend-test-utils';
import { AuthorizeResult } from '@backstage/plugin-permission-common';
import {
  SerializedTask,
  TaskBroker,
} from '@backstage/plugin-scaffolder-node';
import {
  createConditionAuthorizer,
  createConditionTransformer,
} from '@backstage/plugin-permission-node';
import { catalogServiceMock } from '@backstage/plugin-catalog-node/testUtils';
import {
  registerTaskLifecycleRoutes,
  TaskLifecycleRouteContext,
} from './taskLifecycleRoutes';
import {
  FIXTURE_TASK_ID,
  FIXTURE_SECRET_KEY,
  FIXTURE_SECRET_VALUE,
  fixtureTask,
  fixtureCompletedTask,
  fixtureTemplate,
  fixtureEventSequence,
  fixturePermissionAllow,
  fixturePermissionDeny,
} from './__fixtures__/taskLifecycleFixtures';
import { scaffolderTaskRules } from '../rules';

/** Builds a minimal TaskLifecycleRouteContext for unit tests with optional overrides. */
function buildContext(
  overrides: Partial<TaskLifecycleRouteContext> = {},
): {
  context: TaskLifecycleRouteContext;
  taskBroker: jest.Mocked<TaskBroker>;
  permissions: ReturnType<typeof mockServices.permissions>;
} {
  const permissions = mockServices.permissions();
  const auth = mockServices.auth();
  const httpAuth = mockServices.httpAuth();

  // Build authorizer and transformer using the scaffolder task rules directly
  const isTaskAuthorized = createConditionAuthorizer(
    Object.values(scaffolderTaskRules),
  );
  const taskTransformConditions = createConditionTransformer(
    Object.values(scaffolderTaskRules),
  );

  const taskBroker = {
    dispatch: jest.fn().mockResolvedValue({ taskId: FIXTURE_TASK_ID }),
    get: jest.fn().mockResolvedValue(fixtureTask),
    list: jest.fn().mockResolvedValue({ tasks: [], totalTasks: 0 }),
    cancel: jest.fn().mockResolvedValue(undefined),
    retry: jest.fn().mockResolvedValue(undefined),
    event$: jest.fn().mockImplementation(() =>
      new ObservableImpl(observer => {
        setTimeout(() => observer.next({ events: [] }), 0);
      }),
    ),
    vacuumTasks: jest.fn(),
    claim: jest.fn(),
  } as unknown as jest.Mocked<TaskBroker>;

  const context: TaskLifecycleRouteContext = {
    taskBroker,
    auth,
    httpAuth,
    permissions,
    catalog: catalogServiceMock({ entities: [] }),
    auditor: undefined,
    logger: mockServices.logger.mock(),
    isTaskAuthorized,
    taskTransformConditions,
    validateSecrets: jest.fn().mockResolvedValue(true),
    validateParameterSteps: jest
      .fn()
      .mockReturnValue({ values: { name: 'test' } }),
    serializeTask: (task: SerializedTask) => ({
      id: task.id,
      spec: task.spec,
      status: task.status,
      createdAt: task.createdAt,
      lastHeartbeatAt: task.lastHeartbeatAt,
      createdBy: task.createdBy,
    }),
    authorizeTemplate: jest.fn().mockResolvedValue(fixtureTemplate),
    ...overrides,
  };

  return { context, taskBroker, permissions };
}

/** Creates a test Express app with the task lifecycle routes registered. */
function buildApp(context: TaskLifecycleRouteContext) {
  const app = express();
  app.use(express.json());
  const router = express.Router();
  registerTaskLifecycleRoutes(router, context);
  app.use(router);
  app.use(mockErrorHandler());
  return app;
}

describe('registerTaskLifecycleRoutes', () => {
  const mockToken = mockCredentials.user.token();

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('POST /v2/tasks', () => {
    it('returns 201 with task id on successful dispatch', async () => {
      const { context } = buildContext();
      const app = buildApp(context);

      const response = await request(app)
        .post('/v2/tasks')
        .set('Authorization', `Bearer ${mockToken}`)
        .send({
          templateRef: 'template:default/fixture-template',
          values: { name: 'my-service' },
        });

      expect(response.status).toBe(201);
      expect(response.body).toMatchObject({ id: FIXTURE_TASK_ID });
    });

    it('delegates parameter step validation to injected validateParameterSteps', async () => {
      const validateParameterSteps = jest
        .fn()
        .mockReturnValue({ values: { name: 'test' } });
      const { context } = buildContext({ validateParameterSteps });
      const app = buildApp(context);

      await request(app)
        .post('/v2/tasks')
        .send({
          templateRef: 'template:default/fixture-template',
          values: { name: 'test' },
        });

      expect(validateParameterSteps).toHaveBeenCalledTimes(1);
      expect(validateParameterSteps).toHaveBeenCalledWith(
        fixtureTemplate,
        { name: 'test' },
      );
    });

    it('returns 400 when validateParameterSteps returns a validation result', async () => {
      const { context } = buildContext({
        validateParameterSteps: jest.fn().mockReturnValue({
          result: { valid: false, errors: [{ message: 'name is required' }] },
          values: {},
        }),
      });
      const app = buildApp(context);

      const response = await request(app)
        .post('/v2/tasks')
        .send({
          templateRef: 'template:default/fixture-template',
          values: {},
        });

      expect(response.status).toBe(400);
      expect(response.body.errors).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ message: 'name is required' }),
        ]),
      );
    });

    it('delegates secret validation to injected validateSecrets', async () => {
      const validateSecrets = jest.fn().mockResolvedValue(true);
      const { context } = buildContext({ validateSecrets });
      const app = buildApp(context);

      await request(app)
        .post('/v2/tasks')
        .send({
          templateRef: 'template:default/fixture-template',
          values: { name: 'test' },
          secrets: { [FIXTURE_SECRET_KEY]: FIXTURE_SECRET_VALUE },
        });

      expect(validateSecrets).toHaveBeenCalledTimes(1);
      expect(validateSecrets).toHaveBeenCalledWith(
        expect.objectContaining({
          template: fixtureTemplate,
          secrets: { [FIXTURE_SECRET_KEY]: FIXTURE_SECRET_VALUE },
        }),
      );
    });

    it('returns 400 when validateSecrets returns false', async () => {
      const { context } = buildContext({
        validateSecrets: jest.fn().mockImplementation(async ({ res }) => {
          res.status(400).json({ errors: [{ message: 'Secret is required' }] });
          return false;
        }),
      });
      const app = buildApp(context);

      const response = await request(app)
        .post('/v2/tasks')
        .send({
          templateRef: 'template:default/fixture-template',
          values: { name: 'test' },
        });

      expect(response.status).toBe(400);
    });

    it('dispatches with backstageToken and __initiatorCredentials, excluding them from response', async () => {
      const { context, taskBroker } = buildContext();
      const app = buildApp(context);

      await request(app)
        .post('/v2/tasks')
        .set('Authorization', `Bearer ${mockToken}`)
        .send({
          templateRef: 'template:default/fixture-template',
          values: { name: 'test' },
        });

      expect(taskBroker.dispatch).toHaveBeenCalledWith(
        expect.objectContaining({
          secrets: expect.objectContaining({
            backstageToken: expect.any(String),
            __initiatorCredentials: expect.any(String),
          }),
        }),
      );
      // Response body must not contain the secret values
      const response = await request(app)
        .post('/v2/tasks')
        .set('Authorization', `Bearer ${mockToken}`)
        .send({
          templateRef: 'template:default/fixture-template',
          values: { name: 'test' },
        });
      const responseText = JSON.stringify(response.body);
      expect(responseText).not.toContain('backstageToken');
      expect(responseText).not.toContain('__initiatorCredentials');
    });

    it('returns 403 when taskCreate permission is denied', async () => {
      const { context, permissions } = buildContext();
      jest
        .spyOn(permissions, 'authorize')
        .mockResolvedValue([fixturePermissionDeny]);
      const app = buildApp(context);

      const response = await request(app)
        .post('/v2/tasks')
        .send({
          templateRef: 'template:default/fixture-template',
          values: { name: 'test' },
        });

      expect(response.status).toBe(403);
      expect(context.taskBroker.dispatch).not.toHaveBeenCalled();
    });
  });

  describe('GET /v2/tasks', () => {
    it('returns 200 with task list when permission is allowed', async () => {
      const { context, permissions } = buildContext();
      jest
        .spyOn(permissions, 'authorizeConditional')
        .mockResolvedValue([fixturePermissionAllow]);
      const app = buildApp(context);

      const response = await request(app).get('/v2/tasks');

      expect(response.status).toBe(200);
      expect(response.body).toMatchObject({ tasks: [], totalTasks: 0 });
    });

    it('returns 403 and does not call taskBroker.list when permission is denied', async () => {
      const { context, permissions, taskBroker } = buildContext();
      jest
        .spyOn(permissions, 'authorizeConditional')
        .mockResolvedValue([fixturePermissionDeny]);
      const app = buildApp(context);

      const response = await request(app).get('/v2/tasks');

      expect(response.status).toBe(403);
      expect(taskBroker.list).not.toHaveBeenCalled();
    });

    it('passes parsed filters and pagination to taskBroker.list', async () => {
      const { context, taskBroker, permissions } = buildContext();
      jest
        .spyOn(permissions, 'authorizeConditional')
        .mockResolvedValue([fixturePermissionAllow]);
      taskBroker.list.mockResolvedValue({
        tasks: [fixtureTask],
        totalTasks: 1,
      });
      const app = buildApp(context);

      const response = await request(app).get(
        '/v2/tasks?createdBy=user:default/requester&status=open&limit=10&offset=0&order=desc:created_at',
      );

      expect(response.status).toBe(200);
      expect(taskBroker.list).toHaveBeenCalledWith(
        expect.objectContaining({
          filters: expect.objectContaining({
            createdBy: ['user:default/requester'],
            status: ['open'],
          }),
          pagination: expect.objectContaining({ limit: '10', offset: '0' }),
          order: [{ order: 'desc', field: 'created_at' }],
        }),
      );
    });

    it('returns 400 for unsupported order fields', async () => {
      const { context, taskBroker, permissions } = buildContext();
      jest
        .spyOn(permissions, 'authorizeConditional')
        .mockResolvedValue([fixturePermissionAllow]);
      const app = buildApp(context);

      const response = await request(app).get('/v2/tasks?order=asc:secrets');

      expect(response.status).toBe(400);
      expect(taskBroker.list).not.toHaveBeenCalled();
    });

    it('serializes tasks using injected serializeTask, excluding secrets', async () => {
      const serializeTask = jest.fn().mockReturnValue({
        id: fixtureCompletedTask.id,
        status: fixtureCompletedTask.status,
        createdAt: fixtureCompletedTask.createdAt,
      });
      const { context, permissions, taskBroker } = buildContext({ serializeTask });
      jest
        .spyOn(permissions, 'authorizeConditional')
        .mockResolvedValue([fixturePermissionAllow]);
      taskBroker.list.mockResolvedValue({
        tasks: [fixtureCompletedTask],
        totalTasks: 1,
      });
      const app = buildApp(context);

      const response = await request(app).get('/v2/tasks');

      expect(serializeTask).toHaveBeenCalledWith(fixtureCompletedTask);
      const responseText = JSON.stringify(response.body);
      expect(responseText).not.toContain(FIXTURE_SECRET_VALUE);
      expect(responseText).not.toContain('__initiatorCredentials');
    });
  });

  describe('GET /v2/tasks/:taskId', () => {
    it('returns 200 with serialized task', async () => {
      const { context, taskBroker } = buildContext();
      taskBroker.get.mockResolvedValue(fixtureCompletedTask);
      const app = buildApp(context);

      const response = await request(app).get(
        `/v2/tasks/${fixtureCompletedTask.id}`,
      );

      expect(response.status).toBe(200);
      expect(response.body).toMatchObject({
        id: fixtureCompletedTask.id,
        status: fixtureCompletedTask.status,
      });
    });

    it('does not expose secrets or internal state in response', async () => {
      const { context, taskBroker } = buildContext();
      taskBroker.get.mockResolvedValue(fixtureCompletedTask);
      const app = buildApp(context);

      const response = await request(app).get(
        `/v2/tasks/${fixtureCompletedTask.id}`,
      );

      const responseText = JSON.stringify(response.body);
      expect(responseText).not.toContain(FIXTURE_SECRET_VALUE);
      expect(responseText).not.toContain('__initiatorCredentials');
    });

    it('returns 403 when task read permission is denied', async () => {
      const { context, permissions, taskBroker } = buildContext();
      jest
        .spyOn(permissions, 'authorizeConditional')
        .mockResolvedValue([fixturePermissionDeny]);
      taskBroker.get.mockResolvedValue(fixtureTask);
      const app = buildApp(context);

      const response = await request(app).get(`/v2/tasks/${FIXTURE_TASK_ID}`);

      expect(response.status).toBe(403);
    });

    it('applies conditional permission to restrict task access', async () => {
      const { context, permissions, taskBroker } = buildContext();
      jest
        .spyOn(permissions, 'authorizeConditional')
        .mockResolvedValue([
          {
            result: AuthorizeResult.CONDITIONAL,
            pluginId: 'scaffolder',
            resourceType: 'scaffolder-task',
            conditions: {
              rule: 'IS_TASK_OWNER',
              resourceType: 'scaffolder-task',
              params: { createdBy: ['user:default/other-user'] },
            },
          },
        ]);
      taskBroker.get.mockResolvedValue({
        ...fixtureTask,
        createdBy: 'user:default/requester',
      });
      const app = buildApp(context);

      const response = await request(app).get(`/v2/tasks/${FIXTURE_TASK_ID}`);

      // The conditional requires 'other-user', but task was created by 'requester', so it's denied
      expect(response.status).toBe(403);
    });
  });

  describe('POST /v2/tasks/:taskId/cancel', () => {
    it('returns 200 and calls cancel on success', async () => {
      const { context, taskBroker } = buildContext();
      taskBroker.get.mockResolvedValue({ ...fixtureTask, status: 'open' });
      const app = buildApp(context);

      const response = await request(app).post(
        `/v2/tasks/${FIXTURE_TASK_ID}/cancel`,
      );

      expect(response.status).toBe(200);
      expect(response.body).toMatchObject({ status: 'cancelled' });
      expect(taskBroker.cancel).toHaveBeenCalledWith(FIXTURE_TASK_ID);
    });

    it('returns 403 when cancel permission is denied without calling cancel', async () => {
      const { context, permissions, taskBroker } = buildContext();
      jest
        .spyOn(permissions, 'authorizeConditional')
        .mockImplementation(async requests =>
          requests.map(({ permission }) =>
            permission.name === 'scaffolder.task.read'
              ? fixturePermissionAllow
              : fixturePermissionDeny,
          ),
        );
      taskBroker.get.mockResolvedValue(fixtureTask);
      const app = buildApp(context);

      const response = await request(app).post(
        `/v2/tasks/${FIXTURE_TASK_ID}/cancel`,
      );

      expect(response.status).toBe(403);
      expect(taskBroker.cancel).not.toHaveBeenCalled();
    });
  });

  describe('POST /v2/tasks/:taskId/retry', () => {
    it('returns 201 and calls retry on success', async () => {
      const { context, taskBroker } = buildContext();
      taskBroker.get.mockResolvedValue({ ...fixtureTask, status: 'failed' });
      const app = buildApp(context);

      const response = await request(app)
        .post(`/v2/tasks/${FIXTURE_TASK_ID}/retry`)
        .send({});

      expect(response.status).toBe(201);
      expect(response.body).toMatchObject({ id: FIXTURE_TASK_ID });
      expect(taskBroker.retry).toHaveBeenCalled();
    });

    it('validates secrets against template schema when templateInfo is present', async () => {
      const validateSecrets = jest.fn().mockResolvedValue(true);
      const { context, taskBroker } = buildContext({ validateSecrets });
      taskBroker.get.mockResolvedValue({
        ...fixtureTask,
        status: 'failed',
        spec: {
          apiVersion: 'scaffolder.backstage.io/v1beta3',
          steps: [],
          parameters: {},
          output: {},
          templateInfo: {
            entityRef: 'template:default/fixture-template',
            baseUrl: 'https://example.com',
          },
        },
      });
      const app = buildApp(context);

      await request(app)
        .post(`/v2/tasks/${FIXTURE_TASK_ID}/retry`)
        .send({ secrets: { [FIXTURE_SECRET_KEY]: FIXTURE_SECRET_VALUE } });

      expect(validateSecrets).toHaveBeenCalledTimes(1);
    });

    it('injects backstageToken and __initiatorCredentials, not logging them', async () => {
      const { context, taskBroker } = buildContext();
      taskBroker.get.mockResolvedValue({ ...fixtureTask, status: 'failed' });
      const app = buildApp(context);

      const response = await request(app)
        .post(`/v2/tasks/${FIXTURE_TASK_ID}/retry`)
        .set('Authorization', `Bearer ${mockToken}`)
        .send({});

      expect(response.status).toBe(201);
      expect(taskBroker.retry).toHaveBeenCalledWith(
        expect.objectContaining({
          secrets: expect.objectContaining({
            backstageToken: expect.any(String),
            __initiatorCredentials: expect.any(String),
          }),
        }),
      );
      const responseText = JSON.stringify(response.body);
      expect(responseText).not.toContain('backstageToken');
    });

    it('returns 403 when taskCreate permission is denied', async () => {
      const { context, permissions, taskBroker } = buildContext();
      jest
        .spyOn(permissions, 'authorize')
        .mockResolvedValue([fixturePermissionDeny]);
      taskBroker.get.mockResolvedValue(fixtureTask);
      const app = buildApp(context);

      const response = await request(app)
        .post(`/v2/tasks/${FIXTURE_TASK_ID}/retry`)
        .send({});

      expect(response.status).toBe(403);
      expect(taskBroker.retry).not.toHaveBeenCalled();
    });
  });

  describe('GET /v2/tasks/:taskId/eventstream', () => {
    it('returns SSE with text/event-stream content type', async () => {
      const { context, taskBroker } = buildContext();
      taskBroker.get.mockResolvedValue(fixtureTask);
      (taskBroker.event$ as jest.Mock).mockImplementation(({ taskId }) =>
        new ObservableImpl(observer => {
          setImmediate(() => {
            observer.next({
              events: [
                {
                  id: 1,
                  taskId,
                  type: 'completion',
                  createdAt: '',
                  body: { message: 'done' },
                  isTaskRecoverable: false,
                },
              ],
            });
          });
        }),
      );
      const app = buildApp(context);

      let statusCode: number | undefined;
      let contentType: string | undefined;

      const req = request(app)
        .get(`/v2/tasks/${FIXTURE_TASK_ID}/eventstream`)
        .set('accept', 'text/event-stream')
        .parse((res: any, _callback: any) => {
          statusCode = res.statusCode;
          contentType = res.headers['content-type'];
          res.on('data', () => {
            req.abort();
          });
        });

      await req.catch(() => {
        // ignore abort error
      });

      expect(statusCode).toBe(200);
      expect(contentType).toBe('text/event-stream');
    });

    it('unsubscribes on completion event', async () => {
      const { context, taskBroker } = buildContext();
      taskBroker.get.mockResolvedValue(fixtureTask);
      let subscriber: any;
      (taskBroker.event$ as jest.Mock).mockImplementation(({ taskId }) =>
        new ObservableImpl(observer => {
          subscriber = observer;
          setImmediate(() => {
            observer.next({
              events: [
                {
                  id: 1,
                  taskId,
                  type: 'completion',
                  createdAt: '',
                  body: {},
                  isTaskRecoverable: false,
                },
              ],
            });
          });
        }),
      );
      const app = buildApp(context);

      const req = request(app)
        .get(`/v2/tasks/${FIXTURE_TASK_ID}/eventstream`)
        .set('accept', 'text/event-stream')
        .parse((res: any, _callback: any) => {
          res.on('data', () => {
            req.abort();
          });
        });

      await req.catch(() => {});

      // After completion the subscription should be closed
      expect(subscriber?.closed).toBe(true);
    });

    it('returns 403 and does not subscribe when task read is denied', async () => {
      const { context, permissions, taskBroker } = buildContext();
      jest
        .spyOn(permissions, 'authorizeConditional')
        .mockResolvedValue([fixturePermissionDeny]);
      taskBroker.get.mockResolvedValue(fixtureTask);
      const app = buildApp(context);

      const response = await request(app).get(
        `/v2/tasks/${FIXTURE_TASK_ID}/eventstream`,
      );

      expect(response.status).toBe(403);
      expect(taskBroker.event$).not.toHaveBeenCalled();
    });
  });

  describe('GET /v2/tasks/:taskId/events', () => {
    it('returns 200 with event array', async () => {
      const { context, taskBroker } = buildContext();
      taskBroker.get.mockResolvedValue(fixtureTask);
      (taskBroker.event$ as jest.Mock).mockImplementation(() =>
        new ObservableImpl(observer => {
          observer.next({ events: fixtureEventSequence });
        }),
      );
      const app = buildApp(context);

      const response = await request(app).get(
        `/v2/tasks/${FIXTURE_TASK_ID}/events`,
      );

      expect(response.status).toBe(200);
      expect(response.body).toEqual(fixtureEventSequence);
    });

    it('passes after parameter to taskBroker.event$', async () => {
      const { context, taskBroker } = buildContext();
      taskBroker.get.mockResolvedValue(fixtureTask);
      (taskBroker.event$ as jest.Mock).mockImplementation(() =>
        new ObservableImpl(observer => {
          observer.next({ events: [] });
        }),
      );
      const app = buildApp(context);

      await request(app)
        .get(`/v2/tasks/${FIXTURE_TASK_ID}/events`)
        .query({ after: 5 });

      expect(taskBroker.event$).toHaveBeenCalledWith({
        taskId: FIXTURE_TASK_ID,
        after: 5,
      });
    });

    it('returns 403 when task read permission is denied', async () => {
      const { context, permissions, taskBroker } = buildContext();
      jest
        .spyOn(permissions, 'authorizeConditional')
        .mockResolvedValue([fixturePermissionDeny]);
      taskBroker.get.mockResolvedValue(fixtureTask);
      const app = buildApp(context);

      const response = await request(app).get(
        `/v2/tasks/${FIXTURE_TASK_ID}/events`,
      );

      expect(response.status).toBe(403);
      expect(taskBroker.event$).not.toHaveBeenCalled();
    });

    it('unsubscribes after first event batch', async () => {
      const { context, taskBroker } = buildContext();
      taskBroker.get.mockResolvedValue(fixtureTask);
      let subscriber: any;
      (taskBroker.event$ as jest.Mock).mockImplementation(() =>
        new ObservableImpl(observer => {
          subscriber = observer;
          observer.next({ events: fixtureEventSequence });
        }),
      );
      const app = buildApp(context);

      const response = await request(app).get(
        `/v2/tasks/${FIXTURE_TASK_ID}/events`,
      );

      expect(response.status).toBe(200);
      expect(subscriber?.closed).toBe(true);
    });

    it('times out after 30 seconds and returns empty array', async () => {
      jest.useFakeTimers();
      const { context, taskBroker } = buildContext();
      taskBroker.get.mockResolvedValue(fixtureTask);
      // event$ never emits
      (taskBroker.event$ as jest.Mock).mockImplementation(
        () => new ObservableImpl(() => {}),
      );
      const app = buildApp(context);

      const responsePromise = request(app).get(
        `/v2/tasks/${FIXTURE_TASK_ID}/events`,
      );

      // Advance timers past the 30-second timeout
      jest.advanceTimersByTime(31_000);

      const response = await responsePromise;

      expect(response.status).toBe(200);
      expect(response.body).toEqual([]);

      jest.useRealTimers();
    });
  });
});
