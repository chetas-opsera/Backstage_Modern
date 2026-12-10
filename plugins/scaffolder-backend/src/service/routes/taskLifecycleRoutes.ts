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

import {
  AuditorService,
  AuditorServiceEvent,
  AuthService,
  BackstageCredentials,
  HttpAuthService,
  LoggerService,
  PermissionsService,
} from '@backstage/backend-plugin-api';
import { CompoundEntityRef, parseEntityRef, stringifyEntityRef, UserEntity } from '@backstage/catalog-model';
import { InputError, NotFoundError } from '@backstage/errors';
import { CatalogService } from '@backstage/plugin-catalog-node';
import { TemplateEntityV1beta3 } from '@backstage/plugin-scaffolder-common';
import {
  taskCancelPermission,
  taskCreatePermission,
  taskReadPermission,
} from '@backstage/plugin-scaffolder-common/alpha';
import {
  SerializedTask,
  TaskBroker,
  TaskFilters,
  TaskStatus,
} from '@backstage/plugin-scaffolder-node';
import { PolicyDecision } from '@backstage/plugin-permission-common';
import { ConditionTransformer } from '@backstage/plugin-permission-node';
import { JsonValue } from '@backstage/types';
import express from 'express';
import { ValidatorResult } from 'jsonschema';
import { InternalTaskSecrets } from '../../scaffolder/tasks/types';
import type { SerializedTask as SerializedTaskResponse } from '../../schema/openapi/generated/models/SerializedTask.model';
import {
  checkPermission,
  checkTaskPermission,
  getAuthorizeConditions,
} from '../../util/checkPermissions';
import { getEntityBaseUrl, parseStringsParam } from '../helpers';

const taskOrderFields = new Set(['created_at', 'status', 'created_by']);

/**
 * The narrow context passed to the task lifecycle route registration function.
 * It carries only the dependencies required for the seven task handlers:
 * POST /v2/tasks, GET /v2/tasks, GET /v2/tasks/:taskId,
 * POST /v2/tasks/:taskId/cancel, POST /v2/tasks/:taskId/retry,
 * GET /v2/tasks/:taskId/eventstream, and GET /v2/tasks/:taskId/events.
 *
 * Injected callbacks (validateSecrets, validateParameterSteps, serializeTask,
 * authorizeTemplate) allow this module to operate independently of createRouter
 * closures while keeping shared semantics in a single definition.
 */
export interface TaskLifecycleRouteContext {
  taskBroker: TaskBroker;
  auth: AuthService;
  httpAuth: HttpAuthService;
  permissions?: PermissionsService;
  catalog: CatalogService;
  auditor?: AuditorService;
  logger: LoggerService;
  /** Live condition authorizer — must reference the ruleset that is updated by addPermissionRules calls after router creation. */
  isTaskAuthorized: (
    decision: PolicyDecision,
    resource: SerializedTask | undefined,
  ) => boolean;
  /** Live condition transformer — must reference the same live ruleset as isTaskAuthorized. */
  taskTransformConditions: ConditionTransformer<TaskFilters>;
  /** Validates template secrets against the template schema. */
  validateSecrets: (options: {
    template: TemplateEntityV1beta3;
    secrets: Record<string, unknown>;
    res: express.Response;
    auditorEvent?: AuditorServiceEvent;
  }) => Promise<boolean>;
  /** Validates and filters parameter steps according to conditional visibility. */
  validateParameterSteps: (
    template: TemplateEntityV1beta3,
    values: Record<string, JsonValue>,
  ) => { result?: ValidatorResult; values: Record<string, JsonValue> };
  /** Serializes a task to the public response shape, excluding secrets and internal state. */
  serializeTask: (task: SerializedTask) => SerializedTaskResponse;
  /** Fetches and conditionally authorizes a template entity. */
  authorizeTemplate: (
    entityRef: CompoundEntityRef,
    credentials: BackstageCredentials,
  ) => Promise<TemplateEntityV1beta3>;
}

/**
 * Registers the seven task lifecycle handlers on the given router:
 * POST /v2/tasks, GET /v2/tasks, GET /v2/tasks/:taskId,
 * POST /v2/tasks/:taskId/cancel, POST /v2/tasks/:taskId/retry,
 * GET /v2/tasks/:taskId/eventstream, and GET /v2/tasks/:taskId/events.
 *
 * The eventstream handler is registered directly on the Express router (not on
 * the OpenAPI-validated sub-router) because it intentionally falls outside the
 * OpenAPI-described route surface.
 */
export function registerTaskLifecycleRoutes(
  router: express.Router,
  context: TaskLifecycleRouteContext,
): void {
  const {
    taskBroker,
    auth,
    httpAuth,
    permissions,
    catalog,
    auditor,
    logger,
    isTaskAuthorized,
    taskTransformConditions,
    validateSecrets,
    validateParameterSteps,
    serializeTask,
    authorizeTemplate,
  } = context;

  router
    .post('/v2/tasks', async (req, res) => {
      const templateRef: string = req.body.templateRef;
      const { kind, namespace, name } = parseEntityRef(templateRef, {
        defaultKind: 'template',
      });

      const auditorEvent = await auditor?.createEvent({
        eventId: 'task',
        severityLevel: 'medium',
        request: req,
        meta: {
          actionType: 'create',
          templateRef: templateRef,
        },
      });

      try {
        const credentials = await httpAuth.credentials(req);
        await checkPermission({
          credentials,
          permissions: [taskCreatePermission],
          permissionService: permissions,
        });

        const userEntityRef = auth.isPrincipal(credentials, 'user')
          ? credentials.principal.userEntityRef
          : undefined;

        const userEntity = userEntityRef
          ? await catalog.getEntityByRef(userEntityRef, { credentials })
          : undefined;

        let auditLog = `Scaffolding task for ${templateRef}`;
        if (userEntityRef) {
          auditLog += ` created by ${userEntityRef}`;
        }
        logger.info(auditLog);

        const values = req.body.values;

        const template = await authorizeTemplate(
          { kind, namespace, name },
          credentials,
        );

        const { result: validationResult, values: filteredValues } =
          validateParameterSteps(template, values as Record<string, JsonValue>);

        if (validationResult) {
          await auditorEvent?.fail({
            // TODO(Rugvip): Seems like there aren't proper types for AggregateError yet
            error: (AggregateError as any)(
              validationResult.errors,
              'Could not create entity',
            ),
          });

          res.status(400).json({ errors: validationResult.errors });
          return;
        }

        const secretsValid = await validateSecrets({
          template,
          secrets: req.body.secrets ?? {},
          res,
          auditorEvent,
        });
        if (!secretsValid) {
          return;
        }

        const baseUrl = getEntityBaseUrl(template);

        const taskSpec = {
          apiVersion: template.apiVersion,
          steps: template.spec.steps.map((step, index) => ({
            ...step,
            id: step.id ?? `step-${index + 1}`,
            name: step.name ?? step.action,
          })),
          EXPERIMENTAL_recovery: template.spec.EXPERIMENTAL_recovery,
          output: template.spec.output ?? {},
          parameters: filteredValues,
          user: {
            entity: userEntity as UserEntity,
            ref: userEntityRef,
          },
          templateInfo: {
            entityRef: stringifyEntityRef({ kind, name, namespace }),
            baseUrl,
            entity: {
              metadata: template.metadata,
            },
          },
        };

        const secrets: InternalTaskSecrets = {
          ...req.body.secrets,
          backstageToken: (credentials as any).token,
          __initiatorCredentials: JSON.stringify({
            ...credentials,
            // credentials.token is nonenumerable and will not be serialized, so we need to add it explicitly
            token: (credentials as any).token,
          }),
        };

        const result = await taskBroker.dispatch({
          spec: taskSpec,
          createdBy: userEntityRef,
          secrets,
        });

        await auditorEvent?.success({ meta: { taskId: result.taskId } });

        res.status(201).json({ id: result.taskId });
      } catch (err) {
        await auditorEvent?.fail({ error: err });
        throw err;
      }
    })
    .get('/v2/tasks', async (req, res) => {
      const auditorEvent = await auditor?.createEvent({
        eventId: 'task',
        request: req,
        meta: {
          actionType: 'list',
        },
      });

      try {
        const credentials = await httpAuth.credentials(req);

        if (!taskBroker.list) {
          throw new Error(
            'TaskBroker does not support listing tasks, please implement the list method on the TaskBroker.',
          );
        }

        const createdBy = parseStringsParam(req.query.createdBy, 'createdBy');
        const status = parseStringsParam(req.query.status, 'status');

        const order = parseStringsParam(req.query.order, 'order')?.map(item => {
          const match = item.match(/^(asc|desc):(.+)$/);
          if (!match) {
            throw new InputError(
              `Invalid order parameter "${item}", expected "<asc or desc>:<field name>"`,
            );
          }

          if (!taskOrderFields.has(match[2])) {
            throw new InputError(`Invalid order field "${match[2]}"`);
          }

          return {
            order: match[1] as 'asc' | 'desc',
            field: match[2],
          };
        });

        const { limit, offset } = req.query;

        const taskPermissionFilters = await getAuthorizeConditions({
          credentials: credentials,
          permission: taskReadPermission,
          permissionService: permissions,
          transformConditions: taskTransformConditions,
        });

        const taskList = await taskBroker.list({
          filters: {
            createdBy,
            status: status ? (status as TaskStatus[]) : undefined,
          },
          order,
          pagination: {
            limit,
            offset,
          },
          permissionFilters: taskPermissionFilters,
        });

        await auditorEvent?.success();

        res.status(200).json({
          tasks: taskList.tasks.map(serializeTask),
          totalTasks: taskList.totalTasks,
        });
      } catch (err) {
        await auditorEvent?.fail({ error: err });
        throw err;
      }
    })
    .get('/v2/tasks/:taskId', async (req, res) => {
      const { taskId } = req.params;

      const auditorEvent = await auditor?.createEvent({
        eventId: 'task',
        request: req,
        meta: {
          actionType: 'get',
          taskId: taskId,
        },
      });

      try {
        const credentials = await httpAuth.credentials(req);

        const task = await taskBroker.get(taskId);

        await checkTaskPermission({
          credentials,
          permissions: [taskReadPermission],
          permissionService: permissions,
          task: task,
          isTaskAuthorized,
        });

        if (!task) {
          throw new NotFoundError(`Task with id ${taskId} does not exist`);
        }

        await auditorEvent?.success();

        res.status(200).json(serializeTask(task));
      } catch (err) {
        await auditorEvent?.fail({ error: err });
        throw err;
      }
    })
    .post('/v2/tasks/:taskId/cancel', async (req, res) => {
      const { taskId } = req.params;

      const auditorEvent = await auditor?.createEvent({
        eventId: 'task',
        severityLevel: 'medium',
        request: req,
        meta: {
          actionType: 'cancel',
          taskId: taskId,
        },
      });

      try {
        const credentials = await httpAuth.credentials(req);
        const task = await taskBroker.get(taskId);
        // Requires both read and cancel permissions
        await checkTaskPermission({
          credentials,
          permissions: [taskCancelPermission, taskReadPermission],
          permissionService: permissions,
          task: task,
          isTaskAuthorized,
        });

        await taskBroker.cancel?.(taskId);

        await auditorEvent?.success();

        res.status(200).json({ status: 'cancelled' });
      } catch (err) {
        await auditorEvent?.fail({ error: err });
        throw err;
      }
    })
    .post('/v2/tasks/:taskId/retry', async (req, res) => {
      const { taskId } = req.params;

      const auditorEvent = await auditor?.createEvent({
        eventId: 'task',
        severityLevel: 'medium',
        request: req,
        meta: {
          actionType: 'retry',
          taskId: taskId,
        },
      });

      try {
        const credentials = await httpAuth.credentials(req);
        const task = await taskBroker.get(taskId);

        // Requires both read and create permissions
        await checkPermission({
          credentials,
          permissions: [taskCreatePermission],
          permissionService: permissions,
        });

        await checkTaskPermission({
          credentials,
          permissions: [taskReadPermission],
          permissionService: permissions,
          task: task,
          isTaskAuthorized,
        });

        // Validate secrets against template schema if defined
        if (task.spec.templateInfo?.entityRef) {
          const templateEntityRef = parseEntityRef(
            task.spec.templateInfo.entityRef,
            { defaultKind: 'template' },
          );
          const template = await authorizeTemplate(
            templateEntityRef,
            credentials,
          );

          const secretsValid = await validateSecrets({
            template,
            secrets: req.body.secrets ?? {},
            res,
            auditorEvent,
          });
          if (!secretsValid) {
            return;
          }
        }

        await auditorEvent?.success();

        const { token } = await auth.getPluginRequestToken({
          onBehalfOf: credentials,
          targetPluginId: 'catalog',
        });

        const secrets: InternalTaskSecrets = {
          ...req.body.secrets,
          backstageToken: token,
          __initiatorCredentials: JSON.stringify({
            ...credentials,
            // credentials.token is nonenumerable and will not be serialized, so we need to add it explicitly
            token: (credentials as any).token,
          }),
        };

        await taskBroker.retry?.({ secrets, taskId });
        res.status(201).json({ id: taskId });
      } catch (err) {
        await auditorEvent?.fail({ error: err });
        throw err;
      }
    });

  // The eventstream handler is registered directly on the Express router because
  // it is intentionally outside the OpenAPI-described route surface.
  router.get('/v2/tasks/:taskId/eventstream', async (req, res) => {
    const { taskId } = req.params;

    // The client may disconnect while we are still authorizing the request.
    // Track it from the start, since a 'close' listener registered after the
    // awaits below would never fire and the subscription would leak.
    let clientClosed = false;
    req.on('close', () => {
      clientClosed = true;
    });
    const isClientGone = () =>
      clientClosed || req.destroyed || res.destroyed || res.writableEnded;

    const auditorEvent = await auditor?.createEvent({
      eventId: 'task',
      request: req,
      meta: {
        actionType: 'stream',
        taskId: taskId,
      },
    });

    try {
      const credentials = await httpAuth.credentials(req);
      const task = await taskBroker.get(taskId);

      await checkTaskPermission({
        credentials,
        permissions: [taskReadPermission],
        permissionService: permissions,
        task: task,
        isTaskAuthorized,
      });

      const after =
        req.query.after !== undefined ? Number(req.query.after) : undefined;

      if (isClientGone()) {
        logger.debug(
          `Event stream observing taskId '${taskId}' closed before opening`,
        );
        await auditorEvent?.success();
        return;
      }

      logger.debug(`Event stream observing taskId '${taskId}' opened`);

      // Mandatory headers and http status to keep connection open
      res.writeHead(200, {
        Connection: 'keep-alive',
        'Cache-Control': 'no-cache',
        'Content-Type': 'text/event-stream',
      });

      // After client opens connection send all events as string
      const subscription = taskBroker.event$({ taskId, after }).subscribe({
        error: async error => {
          logger.error(
            `Received error from event stream when observing taskId '${taskId}', ${error}`,
          );
          await auditorEvent?.fail({ error: error });
          res.end();
        },
        next: ({ events }) => {
          if (isClientGone()) {
            subscription.unsubscribe();
            return;
          }
          let shouldUnsubscribe = false;
          for (const event of events) {
            res.write(
              `event: ${event.type}\ndata: ${JSON.stringify(event)}\n\n`,
            );
            if (event.type === 'completion' && !event.isTaskRecoverable) {
              shouldUnsubscribe = true;
            }
          }
          // res.flush() is only available with the compression middleware
          res.flush?.();
          if (shouldUnsubscribe) {
            subscription.unsubscribe();
            res.end();
          }
        },
      });

      // When client closes connection we update the clients list
      // avoiding the disconnected one
      req.on('close', async () => {
        subscription.unsubscribe();
        logger.debug(`Event stream observing taskId '${taskId}' closed`);
        await auditorEvent?.success();
      });
    } catch (err) {
      await auditorEvent?.fail({ error: err });
      throw err;
    }
  });

  router.get('/v2/tasks/:taskId/events', async (req, res) => {
    const { taskId } = req.params;

    const auditorEvent = await auditor?.createEvent({
      eventId: 'task',
      request: req,
      meta: {
        actionType: 'events',
        taskId: taskId,
      },
    });

    try {
      const credentials = await httpAuth.credentials(req);
      const task = await taskBroker.get(taskId);

      await checkTaskPermission({
        credentials,
        permissions: [taskReadPermission],
        permissionService: permissions,
        task: task,
        isTaskAuthorized,
      });

      const after =
        req.query.after !== undefined ? Number(req.query.after) : undefined;

      // cancel the request after 30 seconds. this aligns with the recommendations of RFC 6202.
      const timeout = setTimeout(() => {
        res.json([]);
      }, 30_000);

      // Get all known events after an id (always includes the completion event) and return the first callback
      const subscription = taskBroker.event$({ taskId, after }).subscribe({
        error: async error => {
          logger.error(
            `Received error from event stream when observing taskId '${taskId}', ${error}`,
          );
          await auditorEvent?.fail({ error: error });
        },
        next: async ({ events }) => {
          clearTimeout(timeout);
          subscription.unsubscribe();
          await auditorEvent?.success();
          res.json(events);
        },
      });

      // When client closes connection we update the clients list
      // avoiding the disconnected one
      req.on('close', () => {
        subscription.unsubscribe();
        clearTimeout(timeout);
      });
    } catch (err) {
      await auditorEvent?.fail({ error: err });
      throw err;
    }
  });
}
