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
  BackstageCredentials,
  HttpAuthService,
  LoggerService,
} from '@backstage/backend-plugin-api';
import { CompoundEntityRef } from '@backstage/catalog-model';
import { TemplateEntityV1beta3 } from '@backstage/plugin-scaffolder-common';
import express from 'express';

/**
 * The narrow context required by the parameter-schema route group.
 * It contains only the dependencies needed by the handler and the injected
 * authorization callback so this module does not import RouterOptions or
 * construct catalog, permission, task-store, worker, or dry-run services.
 */
export interface ParameterSchemaRouteContext {
  logger: LoggerService;
  httpAuth: HttpAuthService;
  auditor?: AuditorService;
  /**
   * Resolves the template for the given entity reference and applies the
   * configured parameter and step filtering decisions. The closure is
   * supplied by the composition root (createRouter) and captures catalog
   * access and permission decisions so this module has no direct dependency
   * on those services.
   */
  authorizeTemplate: (
    entityRef: CompoundEntityRef,
    credentials: BackstageCredentials,
  ) => Promise<TemplateEntityV1beta3>;
}

/**
 * Registers the GET /v2/templates/:namespace/:kind/:name/parameter-schema
 * handler on the supplied router. The handler is extracted from the main
 * createRouter composition root so it can be reviewed and tested in isolation.
 *
 * The route uses httpAuth.credentials for authentication, delegates template
 * lookup and authorization filtering to the injected authorizeTemplate
 * callback, emits the template-parameter-schema auditor event, and returns
 * the wizard metadata including title, optional presentation, description,
 * ui:options, and conditional steps. The form-decorator fallback from
 * spec.EXPERIMENTAL_formDecorators is preserved when spec.formDecorators is
 * absent.
 */
export function registerParameterSchemaRoutes(
  router: express.Router,
  context: ParameterSchemaRouteContext,
): void {
  const { httpAuth, auditor, authorizeTemplate } = context;

  router.get(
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
  );
}
