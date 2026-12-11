/*
 * Copyright 2024 The Backstage Authors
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

import type {
  AuditorService,
  AuthService,
  BackstageCredentials,
  HttpAuthService,
  LoggerService,
  PermissionsService,
} from '@backstage/backend-plugin-api';
import type { CatalogService } from '@backstage/plugin-catalog-node';
import type {
  TaskBroker,
  TemplateAction,
} from '@backstage/plugin-scaffolder-node';
import type { AutocompleteHandler } from '@backstage/plugin-scaffolder-node/alpha';
import type { createDryRunner } from '../scaffolder/dryrun';

/**
 * Narrow interface for a template-action registry.  Only the operations used
 * by the action-list route group are declared here so the context does not
 * pull in the full DefaultTemplateActionRegistry implementation.
 *
 * @internal
 */
export interface ActionRegistryContext {
  list(options: {
    credentials: BackstageCredentials;
  }): Promise<Map<string, TemplateAction<any, any, any>>>;
}

/**
 * Narrow context for the action-list route group.
 * Covers GET /v2/actions.
 *
 * @internal
 */
export interface ActionRouteContext {
  actionRegistry: ActionRegistryContext;
  httpAuth: HttpAuthService;
  auditor: AuditorService | undefined;
}

/**
 * Narrow context for the template parameter-schema route group.
 * Covers GET /v2/templates/:namespace/:kind/:name/parameter-schema.
 *
 * @internal
 */
export interface TemplateRouteContext {
  catalog: CatalogService;
  httpAuth: HttpAuthService;
  auditor: AuditorService | undefined;
  permissions: PermissionsService | undefined;
  auth: AuthService;
}

/**
 * Narrow context for the task route group.
 * Covers POST /v2/tasks, GET /v2/tasks, GET /v2/tasks/:taskId,
 * POST /v2/tasks/:taskId/cancel, GET /v2/tasks/:taskId/eventstream,
 * GET /v2/tasks/:taskId/logs, POST /v2/tasks/:taskId/secrets.
 *
 * @internal
 */
export interface TaskRouteContext {
  taskBroker: TaskBroker;
  httpAuth: HttpAuthService;
  auth: AuthService;
  catalog: CatalogService;
  auditor: AuditorService | undefined;
  permissions: PermissionsService | undefined;
  logger: LoggerService;
}

/**
 * Narrow context for the dry-run route group.
 * Covers POST /v2/dry-run.
 *
 * @internal
 */
export interface DryRunRouteContext {
  dryRunner: ReturnType<typeof createDryRunner>;
  httpAuth: HttpAuthService;
  auth: AuthService;
  catalog: CatalogService;
  auditor: AuditorService | undefined;
  permissions: PermissionsService | undefined;
  logger: LoggerService;
}

/**
 * Narrow context for the autocomplete route group.
 * Covers POST /v2/autocomplete/:provider/:resource.
 *
 * @internal
 */
export interface AutocompleteRouteContext {
  autocompleteHandlers: Record<string, AutocompleteHandler>;
}
