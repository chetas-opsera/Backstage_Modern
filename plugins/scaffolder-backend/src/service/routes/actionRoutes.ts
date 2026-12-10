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
  HttpAuthService,
  LoggerService,
} from '@backstage/backend-plugin-api';
import { InputError } from '@backstage/errors';
import { ScmIntegrations } from '@backstage/integration';
import {
  TemplateFilter,
  TemplateGlobal,
} from '@backstage/plugin-scaffolder-node';
import {
  AutocompleteHandler,
  CreatedTemplateFilter,
  CreatedTemplateGlobal,
} from '@backstage/plugin-scaffolder-node/alpha';
import express from 'express';
import { TemplateActionRegistry } from '../../scaffolder/actions/TemplateActionRegistry';
import { createDefaultFilters } from '../../lib/templating/filters/createDefaultFilters';
import {
  extractFilterMetadata,
  extractGlobalFunctionMetadata,
  extractGlobalValueMetadata,
} from '../../util/templating';

/**
 * The narrow context required by the action metadata route group.
 *
 * This context covers only the dependencies needed for action listing,
 * autocomplete dispatch, and templating-extension metadata — it does not
 * include task-execution or permission state.
 *
 * @internal
 */
export interface ActionRouteContext {
  /** Registry used to list available template actions. */
  actionRegistry: TemplateActionRegistry;
  /** Provider-keyed map of autocomplete handlers. */
  autocompleteHandlers: Record<string, AutocompleteHandler>;
  /** SCM integrations used to build the default filter set. */
  integrations: ScmIntegrations;
  /** Logger for this route group. */
  logger: LoggerService;
  /** HTTP authentication service, used only by the action-list handler. */
  httpAuth: HttpAuthService;
  /** Optional auditor for recording action-list events. */
  auditor?: AuditorService;
  /**
   * Additional template filters contributed by adopters.
   * Merged on top of the default filters in the templating-extensions response.
   */
  additionalTemplateFilters?:
    | Record<string, TemplateFilter>
    | CreatedTemplateFilter<any, any>[];
  /**
   * Additional template globals contributed by adopters.
   * Included in the functions / values sections of the templating-extensions response.
   */
  additionalTemplateGlobals?:
    | Record<string, TemplateGlobal>
    | CreatedTemplateGlobal[];
}

/**
 * Registers the action metadata and autocomplete route group onto `router`.
 *
 * Three routes are registered:
 * - `GET /v2/actions` — lists actions from the action registry.
 * - `POST /v2/autocomplete/:provider/:resource` — dispatches to the matching
 *   autocomplete handler; authentication is enforced by the HTTP router's
 *   default credential barrier, not by a route-local call.
 * - `GET /v2/templating-extensions` — returns filter and global metadata
 *   assembled from the default filter set and any additional filters/globals.
 *
 * @internal
 */
export function registerActionRoutes(
  router: express.Router,
  ctx: ActionRouteContext,
): void {
  const {
    actionRegistry,
    autocompleteHandlers,
    integrations,
    auditor,
    httpAuth,
    additionalTemplateFilters,
    additionalTemplateGlobals,
  } = ctx;

  router.get('/v2/actions', async (req, res) => {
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
  });

  router.post(
    '/v2/autocomplete/:provider/:resource',
    async (req, res) => {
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
    },
  );

  router.get('/v2/templating-extensions', (_req, res) => {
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
}
