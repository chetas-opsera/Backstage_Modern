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
  resolveSafeChildPath,
} from '@backstage/backend-plugin-api';
import { UserEntity } from '@backstage/catalog-model';
import { InputError } from '@backstage/errors';
import {
  TaskSpec,
  TemplateEntityV1beta3,
  TemplateInfo,
  templateEntityV1beta3Validator,
} from '@backstage/plugin-scaffolder-common';
import {
  taskCreatePermission,
  templateDryRunPermission,
} from '@backstage/plugin-scaffolder-common/alpha';
import {
  SerializedFile,
  TaskSecrets,
} from '@backstage/plugin-scaffolder-node';
import { CatalogService } from '@backstage/plugin-catalog-node';
import { JsonObject, JsonValue } from '@backstage/types';
import express from 'express';
import { pathToFileURL } from 'node:url';
import { randomUUID as uuid } from 'node:crypto';
import { ValidatorResult } from 'jsonschema';
import { z } from 'zod/v3';
import { checkPermission } from '../../util/checkPermissions';

/** The result of a single dry run, mirroring the internal DryRunResult shape. */
export interface DryRunOutput {
  log: Array<{
    body: {
      message: string;
      stepId?: string;
      status?: string;
    };
  }>;
  directoryContents: SerializedFile[];
  output: JsonObject;
}

/** Input type accepted by the dry runner function, structurally compatible with the internal DryRunInput. */
export interface DryRunnerInput {
  spec: TaskSpec;
  templateInfo: TemplateInfo;
  directoryContents: SerializedFile[];
  secrets?: TaskSecrets;
  credentials: BackstageCredentials;
}

/**
 * Context object passed to the dry-run route registration function.
 * Contains the narrow set of services needed to handle POST /v2/dry-run.
 */
export interface DryRunRouteContext {
  logger: LoggerService;
  catalog: CatalogService;
  auth: AuthService;
  httpAuth: HttpAuthService;
  permissions?: PermissionsService;
  auditor?: AuditorService;
  workingDirectory: string;
  dryRunner: (input: DryRunnerInput) => Promise<DryRunOutput>;
  /** Validates parameter steps against the template schema; returns filtered values. */
  validateParameterSteps: (
    template: TemplateEntityV1beta3,
    values: Record<string, JsonValue>,
  ) => { result?: ValidatorResult; values: Record<string, JsonValue> };
  /** Validates secrets against the template schema; writes a 400 on failure. Returns false if invalid. */
  validateSecrets: (options: {
    template: TemplateEntityV1beta3;
    secrets: Record<string, unknown>;
    res: express.Response;
    auditorEvent?: AuditorServiceEvent;
  }) => Promise<boolean>;
}

/**
 * The zod schema for the POST /v2/dry-run request body.
 * Kept here alongside the handler so schema and handler evolve together.
 */
export const dryRunBodySchema = z.object({
  template: z.unknown(),
  values: z.record(z.unknown()),
  secrets: z.record(z.string()).optional(),
  directoryContents: z.array(
    z.object({ path: z.string(), base64Content: z.string() }),
  ),
});

/**
 * Registers the POST /v2/dry-run route on the provided router.
 * All infrastructure dependencies are supplied via the context object so this
 * module has no lifecycle responsibilities and creates no persisted tasks.
 */
export function registerDryRunRoutes(
  router: express.Router,
  ctx: DryRunRouteContext,
): void {
  const {
    logger: _logger,
    catalog,
    auth,
    httpAuth,
    permissions,
    auditor,
    workingDirectory,
    dryRunner,
    validateParameterSteps,
    validateSecrets,
  } = ctx;

  router.post('/v2/dry-run', async (req, res) => {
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

      const body = await dryRunBodySchema.parseAsync(req.body).catch(e => {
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
  });
}
