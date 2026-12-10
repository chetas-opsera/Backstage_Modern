/*
 * Copyright 2020 The Backstage Authors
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
  DatabaseService,
  HttpAuthService,
  LifecycleService,
  LoggerService,
  PermissionsRegistryService,
  PermissionsService,
  resolveSafeChildPath,
  SchedulerService,
} from '@backstage/backend-plugin-api';
import { validate, ValidatorResult } from 'jsonschema';
import {
  CompoundEntityRef,
  Entity,
  UserEntity,
} from '@backstage/catalog-model';
import { Config, readDurationFromConfig } from '@backstage/config';
import { InputError } from '@backstage/errors';
import { ScmIntegrations } from '@backstage/integration';

import { EventsService } from '@backstage/plugin-events-node';

import {
  ConditionTransformer,
  createConditionAuthorizer,
  createConditionTransformer,
} from '@backstage/plugin-permission-node';
import {
  TemplateEntityV1beta3,
  templateEntityV1beta3Validator,
} from '@backstage/plugin-scaffolder-common';
import {
  resolveParameterSteps,
  scaffolderActionPermissions,
  scaffolderTaskPermissions,
  scaffolderTemplatePermissions,
  taskCreatePermission,
  templateDryRunPermission,
  templateManagementPermission,
  templateParameterReadPermission,
  templateStepReadPermission,
} from '@backstage/plugin-scaffolder-common/alpha';
import {
  TaskBroker,
  TaskFilters,
  SerializedTask,
  TemplateAction,
  TemplateFilter,
  TemplateGlobal,
} from '@backstage/plugin-scaffolder-node';
import {
  AutocompleteHandler,
  CreatedTemplateFilter,
  CreatedTemplateGlobal,
  scaffolderActionPermissionResourceRef,
  scaffolderTaskPermissionResourceRef,
  scaffolderTemplatePermissionResourceRef,
  WorkspaceProvider,
} from '@backstage/plugin-scaffolder-node/alpha';
import { HumanDuration, JsonObject, JsonValue } from '@backstage/types';
import express from 'express';
import { Duration } from 'luxon';
import { pathToFileURL } from 'node:url';
import { randomUUID as uuid } from 'node:crypto';
import { z } from 'zod/v3';
import {
  DatabaseTaskStore,
  DefaultTemplateActionRegistry,
  TaskWorker,
} from '../scaffolder';
import { createDryRunner } from '../scaffolder/dryrun';
import { StorageTaskBroker } from '../scaffolder/tasks/StorageTaskBroker';
import { isTaskRecoveryEnabled } from '../scaffolder/tasks/taskRecoveryHelper';
import { createOpenApiRouter } from '../schema/openapi';
import type { SerializedTask as SerializedTaskResponse } from '../schema/openapi/generated/models/SerializedTask.model';
import { checkPermission } from '../util/checkPermissions';
import { findTemplate, getWorkingDirectory } from './helpers';

import {
  convertFiltersToRecord,
  convertGlobalsToRecord,
  extractFilterMetadata,
  extractGlobalFunctionMetadata,
  extractGlobalValueMetadata,
} from '../util/templating';
import { createDefaultFilters } from '../lib/templating/filters/createDefaultFilters';
import {
  ActionPermissionRuleInput,
  isActionPermissionRuleInput,
  isTaskPermissionRuleInput,
  isTemplatePermissionRuleInput,
  ScaffolderPermissionRuleInput,
  TaskPermissionRuleInput,
  TemplatePermissionRuleInput,
} from './permissions';
import { CatalogService } from '@backstage/plugin-catalog-node';

import {
  scaffolderActionRules,
  scaffolderTaskRules,
  scaffolderTemplateRules,
} from './rules';
import {
  ActionsService,
  MetricsService,
} from '@backstage/backend-plugin-api/alpha';
import { registerTaskLifecycleRoutes } from './routes/taskLifecycleRoutes';

/**
 * RouterOptions
 */
export interface RouterOptions {
  logger: LoggerService;
  config: Config;
  lifecycle?: LifecycleService;
  database: DatabaseService;
  catalog: CatalogService;
  scheduler?: SchedulerService;
  actions?: TemplateAction<any, any, any>[];
  /**
   * Sets the number of concurrent tasks that can be run at any given time on the TaskWorker
   * @defaultValue 10
   */
  concurrentTasksLimit?: number;
  taskBroker?: TaskBroker;
  additionalTemplateFilters?:
    | Record<string, TemplateFilter>
    | CreatedTemplateFilter<any, any>[];
  additionalTemplateGlobals?:
    | Record<string, TemplateGlobal>
    | CreatedTemplateGlobal[];
  additionalWorkspaceProviders?: Record<string, WorkspaceProvider>;
  permissions?: PermissionsService;
  permissionsRegistry: PermissionsRegistryService;
  permissionRules?: Array<ScaffolderPermissionRuleInput>;
  auth: AuthService;
  httpAuth: HttpAuthService;
  events?: EventsService;
  auditor?: AuditorService;
  autocompleteHandlers?: Record<string, AutocompleteHandler>;
  actionsRegistry: ActionsService;
  metrics: MetricsService;
}

function isSupportedTemplate(entity: TemplateEntityV1beta3) {
  return entity.apiVersion === 'scaffolder.backstage.io/v1beta3';
}

const readDuration = (
  config: Config,
  key: string,
  defaultValue: HumanDuration,
) => {
  if (config.has(key)) {
    return readDurationFromConfig(config, { key });
  }
  return defaultValue;
};

function formatSecretsValidationErrors(result: ValidatorResult) {
  return result.errors.map(err => {
    const property = err.property.replace(/^instance/, 'secrets');
    const secretName = err.argument;
    const message =
      err.name === 'required'
        ? `secrets.${secretName} is required`
        : `${property} ${err.message}`;
    return {
      ...err,
      property,
      message,
      instance: {},
    };
  });
}

async function validateSecrets(options: {
  template: TemplateEntityV1beta3;
  secrets: Record<string, unknown>;
  res: express.Response;
  auditorEvent?: AuditorServiceEvent;
}): Promise<boolean> {
  const { template, secrets, res, auditorEvent } = options;
  if (!template.spec.secrets?.schema) {
    return true;
  }

  const result = validate(secrets, template.spec.secrets.schema);
  if (result.valid) {
    return true;
  }

  await auditorEvent?.fail({
    error: new InputError('Secrets validation failed'),
  });

  res.status(400).json({
    errors: formatSecretsValidationErrors(result),
  });
  return false;
}

/**
 * Validates the values against the parameter steps that are visible, and
 * returns the values with those owned only by hidden steps removed.
 */
function validateParameterSteps(
  template: TemplateEntityV1beta3,
  values: Record<string, JsonValue>,
): { result?: ValidatorResult; values: Record<string, JsonValue> } {
  const parameters = [template.spec.parameters ?? []].flat();
  const resolved = resolveParameterSteps(
    values,
    parameters.map(schema => ({ schema, when: schema.when })),
  );
  for (const [index, schema] of parameters.entries()) {
    if (!resolved.visible[index]) continue;
    const result = validate(values, schema);
    if (!result.valid) {
      return { result, values: resolved.values };
    }
  }
  return { values: resolved.values };
}

function serializeTask(task: SerializedTask): SerializedTaskResponse {
  return {
    id: task.id,
    spec: task.spec,
    status: task.status,
    createdAt: task.createdAt,
    lastHeartbeatAt: task.lastHeartbeatAt,
    createdBy: task.createdBy,
  };
}

/**
 * A method to create a router for the scaffolder backend plugin.
 */
export async function createRouter(
  options: RouterOptions,
): Promise<express.Router> {
  const router = await createOpenApiRouter({
    middleware: [
      // Be generous in upload size to support a wide range of templates in dry-run mode.
      express.json({ limit: '10MB' }),
    ],
  });

  const {
    logger: parentLogger,
    config,
    database,
    catalog,
    actions = [],
    scheduler,
    additionalTemplateFilters,
    additionalTemplateGlobals,
    additionalWorkspaceProviders,
    permissions,
    permissionsRegistry,
    permissionRules,
    autocompleteHandlers = {},
    events: eventsService,
    auth,
    httpAuth,
    auditor,
    actionsRegistry,
    metrics,
  } = options;

  const concurrentTasksLimit =
    options.concurrentTasksLimit ??
    options.config.getOptionalNumber('scaffolder.concurrentTasksLimit');

  const logger = parentLogger.child({ plugin: 'scaffolder' });

  const workingDirectory = await getWorkingDirectory(config, logger);
  const integrations = ScmIntegrations.fromConfig(config);

  let taskBroker: TaskBroker;
  if (!options.taskBroker) {
    const databaseTaskStore = await DatabaseTaskStore.create({
      database,
      events: eventsService,
      recoverTasksEnabled: isTaskRecoveryEnabled(config),
    });
    taskBroker = new StorageTaskBroker(
      databaseTaskStore,
      logger,
      config,
      auth,
      additionalWorkspaceProviders,
      auditor,
    );

    if (scheduler && databaseTaskStore.listStaleTasks) {
      await scheduler.scheduleTask({
        id: 'close_stale_tasks',
        frequency: readDuration(
          config,
          'scaffolder.taskTimeoutJanitorFrequency',
          {
            minutes: 5,
          },
        ),
        timeout: { minutes: 15 },
        fn: async () => {
          const { tasks } = await databaseTaskStore.listStaleTasks({
            timeoutS: Duration.fromObject(
              readDuration(config, 'scaffolder.taskTimeout', {
                hours: 24,
              }),
            ).as('seconds'),
          });

          for (const task of tasks) {
            await databaseTaskStore.shutdownTask(task);
            logger.info(`Successfully closed stale task ${task.taskId}`);
          }
        },
      });
    }
  } else {
    taskBroker = options.taskBroker;
  }

  const actionRegistry = new DefaultTemplateActionRegistry(
    actionsRegistry,
    logger,
  );

  const templateExtensions = {
    additionalTemplateFilters: convertFiltersToRecord(
      additionalTemplateFilters,
    ),
    additionalTemplateGlobals: convertGlobalsToRecord(
      additionalTemplateGlobals,
    ),
  };

  const workers: TaskWorker[] = [];
  if (concurrentTasksLimit !== 0) {
    const gracefulShutdown = config.getOptionalBoolean(
      'scaffolder.EXPERIMENTAL_gracefulShutdown',
    );

    const worker = await TaskWorker.create({
      taskBroker,
      actionRegistry,
      integrations,
      logger,
      auditor,
      config,
      workingDirectory,
      concurrentTasksLimit,
      permissions,
      gracefulShutdown,
      metrics,
      ...templateExtensions,
    });

    workers.push(worker);
  }

  for (const action of actions) {
    actionRegistry.register(action);
  }

  const launchWorkers = () => workers.forEach(worker => worker.start());

  const shutdownWorkers = async () => {
    await Promise.allSettled(workers.map(worker => worker.stop()));
  };

  if (options.lifecycle) {
    options.lifecycle.addStartupHook(launchWorkers);
    options.lifecycle.addShutdownHook(shutdownWorkers);
  } else {
    launchWorkers();
  }

  const dryRunner = createDryRunner({
    actionRegistry,
    integrations,
    logger,
    auditor,
    workingDirectory,
    permissions,
    config,
    metrics,
    ...templateExtensions,
  });

  const templateRules: TemplatePermissionRuleInput[] = Object.values(
    scaffolderTemplateRules,
  );
  const actionRules: ActionPermissionRuleInput[] = Object.values(
    scaffolderActionRules,
  );
  const taskRules: TaskPermissionRuleInput[] =
    Object.values(scaffolderTaskRules);

  if (permissionRules) {
    templateRules.push(
      ...permissionRules.filter(isTemplatePermissionRuleInput),
    );
    actionRules.push(...permissionRules.filter(isActionPermissionRuleInput));
    taskRules.push(...permissionRules.filter(isTaskPermissionRuleInput));
  }

  const isTemplateAuthorized = createConditionAuthorizer(
    Object.values(templateRules),
  );
  const taskRuleset = permissionsRegistry.getPermissionRuleset(
    scaffolderTaskPermissionResourceRef,
  );
  const isTaskAuthorized = createConditionAuthorizer(taskRuleset);

  const taskTransformConditions: ConditionTransformer<TaskFilters> =
    createConditionTransformer(taskRuleset);

  permissionsRegistry.addResourceType({
    resourceRef: scaffolderTemplatePermissionResourceRef,
    permissions: scaffolderTemplatePermissions,
    rules: templateRules,
  });

  permissionsRegistry.addResourceType({
    resourceRef: scaffolderActionPermissionResourceRef,
    permissions: scaffolderActionPermissions,
    rules: actionRules,
  });

  permissionsRegistry.addResourceType({
    resourceRef: scaffolderTaskPermissionResourceRef,
    permissions: scaffolderTaskPermissions,
    rules: taskRules,
    getResources: async resourceRefs => {
      return Promise.all(
        resourceRefs.map(async taskId => {
          return await taskBroker.get(taskId);
        }),
      );
    },
  });

  permissionsRegistry.addPermissions([
    taskCreatePermission,
    templateDryRunPermission,
    templateManagementPermission,
  ]);

  registerTaskLifecycleRoutes(router as express.Router, {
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
  });

  router
    .get(
      '/v2/templates/:namespace/:kind/:name/parameter-schema',
      async (req, res) => {
        const requestedTemplateRef = `${req.params.kind}:${req.params.namespace}/${req.params.name}`;

        const auditorEvent = await auditor?.createEvent({
          eventId: 'template-parameter-schema',
          request: req,
          meta: { templateRef: requestedTemplateRef },
        });

        try {
          const credentials = await httpAuth.credentials(req);

          const template = await authorizeTemplate(req.params, credentials);

          const parameters = [template.spec.parameters ?? []].flat();

          const presentation = template.spec.presentation;

          const templateRef = `${template.kind}:${
            template.metadata.namespace || 'default'
          }/${template.metadata.name}`;

          await auditorEvent?.success({ meta: { templateRef: templateRef } });

          res.json({
            title: template.metadata.title ?? template.metadata.name,
            ...(presentation ? { presentation } : {}),
            description: template.metadata.description,
            'ui:options': template.metadata['ui:options'],
            steps: parameters.map(({ when, ...schema }) => ({
              title:
                (schema.title as string) ??
                'Please enter the following information',
              description: schema.description as string,
              ...(typeof when === 'string' || typeof when === 'boolean'
                ? { when }
                : {}),
              schema,
            })),
            formDecorators:
              template.spec.formDecorators ??
              template.spec.EXPERIMENTAL_formDecorators,
          });
        } catch (err) {
          await auditorEvent?.fail({ error: err });
          throw err;
        }
      },
    )
    .get('/v2/actions', async (req, res) => {
      const auditorEvent = await auditor?.createEvent({
        eventId: 'action-fetch',
        request: req,
      });
      const credentials = await httpAuth.credentials(req);

      try {
        const list = await actionRegistry.list({ credentials });
        const actionsList = Array.from(list.values())
          .map(action => {
            return {
              id: action.id,
              description: action.description,
              examples: action.examples,
              schema: action.schema,
            };
          })
          .sort((a, b) => a.id.localeCompare(b.id));

        await auditorEvent?.success();

        res.json(actionsList);
      } catch (err) {
        await auditorEvent?.fail({ error: err });
        throw err;
      }
    })
    .post('/v2/dry-run', async (req, res) => {
      const auditorEvent = await auditor?.createEvent({
        eventId: 'task',
        request: req,
        meta: {
          actionType: 'dry-run',
        },
      });

      try {
        const credentials = await httpAuth.credentials(req);
        await checkPermission({
          credentials,
          permissions: [taskCreatePermission, templateDryRunPermission],
          permissionService: permissions,
        });

        const bodySchema = z.object({
          template: z.unknown(),
          values: z.record(z.unknown()),
          secrets: z.record(z.string()).optional(),
          directoryContents: z.array(
            z.object({ path: z.string(), base64Content: z.string() }),
          ),
        });
        const body = await bodySchema.parseAsync(req.body).catch(e => {
          throw new InputError(`Malformed request: ${e}`);
        });

        const template = body.template as TemplateEntityV1beta3;
        if (!(await templateEntityV1beta3Validator.check(template))) {
          throw new InputError('Input template is not a template');
        }

        const userEntityRef = auth.isPrincipal(credentials, 'user')
          ? credentials.principal.userEntityRef
          : undefined;

        const userEntity = userEntityRef
          ? await catalog.getEntityByRef(userEntityRef, { credentials })
          : undefined;

        const templateRef: string = `${template.kind}:${
          template.metadata.namespace || 'default'
        }/${template.metadata.name}`;

        const { result: validationResult, values: dryRunFilteredValues } =
          validateParameterSteps(
            template,
            body.values as Record<string, JsonValue>,
          );

        if (validationResult) {
          await auditorEvent?.fail({
            // TODO(Rugvip): Seems like there aren't proper types for AggregateError yet
            error: (AggregateError as any)(
              validationResult.errors,
              'Could not execute dry run',
            ),
            meta: {
              templateRef: templateRef,
              parameters: template.spec.parameters,
            },
          });

          res.status(400).json({ errors: validationResult.errors });
          return;
        }

        const secretsValid = await validateSecrets({
          template,
          secrets: body.secrets ?? {},
          res,
          auditorEvent,
        });
        if (!secretsValid) {
          return;
        }

        const steps = template.spec.steps.map((step, index) => ({
          ...step,
          id: step.id ?? `step-${index + 1}`,
          name: step.name ?? step.action,
        }));

        const dryRunId = uuid();
        const contentsPath = resolveSafeChildPath(
          workingDirectory,
          `dry-run-content-${dryRunId}`,
        );
        const templateInfo = {
          entityRef: 'template:default/dry-run',
          entity: {
            metadata: template.metadata,
          },
          baseUrl: pathToFileURL(
            resolveSafeChildPath(contentsPath, 'template.yaml'),
          ).toString(),
        };

        const result = await dryRunner({
          spec: {
            apiVersion: template.apiVersion,
            steps,
            output: template.spec.output ?? {},
            parameters: dryRunFilteredValues as JsonObject,
            user: {
              entity: userEntity as UserEntity,
              ref: userEntityRef,
            },
          },
          templateInfo: templateInfo,
          directoryContents: (body.directoryContents ?? []).map(file => ({
            path: file.path,
            content: Buffer.from(file.base64Content, 'base64'),
          })),
          secrets: {
            ...body.secrets,
            backstageToken: (credentials as any).token,
          },
          credentials,
        });

        await auditorEvent?.success({
          meta: {
            templateRef: templateRef,
            parameters: template.spec.parameters,
          },
        });

        res.status(200).json({
          ...result,
          steps,
          directoryContents: result.directoryContents.map(file => ({
            path: file.path,
            executable: file.executable,
            base64Content: file.content.toString('base64'),
          })),
        });
      } catch (err) {
        await auditorEvent?.fail({ error: err });
        throw err;
      }
    })
    .post('/v2/autocomplete/:provider/:resource', async (req, res) => {
      const { token, context } = req.body;
      const { provider, resource } = req.params;

      if (!token) throw new InputError('Missing token query parameter');

      if (!autocompleteHandlers[provider]) {
        throw new InputError(`Unsupported provider: ${provider}`);
      }

      const { results } = await autocompleteHandlers[provider]({
        resource,
        token,
        context,
      });

      res.status(200).json({ results });
    })
    .get('/v2/templating-extensions', async (_req, res) => {
      res.status(200).json({
        filters: {
          ...extractFilterMetadata(createDefaultFilters({ integrations })),
          ...extractFilterMetadata(additionalTemplateFilters),
        },
        globals: {
          functions: extractGlobalFunctionMetadata(additionalTemplateGlobals),
          values: extractGlobalValueMetadata(additionalTemplateGlobals),
        },
      });
    });

  const app = express();
  app.set('logger', logger);
  app.use('/', router);

  async function authorizeTemplate(
    entityRef: CompoundEntityRef,
    credentials: BackstageCredentials,
  ) {
    const template = await findTemplate({
      catalog,
      entityRef,
      credentials,
    });

    if (!isSupportedTemplate(template)) {
      throw new InputError(
        `Unsupported apiVersion field in schema entity, ${
          (template as Entity).apiVersion
        }`,
      );
    }

    if (!permissions) {
      return template;
    }

    const [parameterDecision, stepDecision] =
      await permissions.authorizeConditional(
        [
          { permission: templateParameterReadPermission },
          { permission: templateStepReadPermission },
        ],
        { credentials },
      );

    // Authorize parameters
    if (Array.isArray(template.spec.parameters)) {
      template.spec.parameters = template.spec.parameters.filter(step =>
        isTemplateAuthorized(parameterDecision, step),
      );
    } else if (
      template.spec.parameters &&
      !isTemplateAuthorized(parameterDecision, template.spec.parameters)
    ) {
      template.spec.parameters = undefined;
    }

    // Authorize steps
    template.spec.steps = template.spec.steps.filter(step =>
      isTemplateAuthorized(stepDecision, step),
    );

    return template;
  }

  return app;
}
