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
  AuthService,
  HttpAuthService,
  LoggerService,
  PermissionsService,
} from '@backstage/backend-plugin-api';
import { Config } from '@backstage/config';
import { LocationAnalyzer } from '@backstage/plugin-catalog-node';
import express from 'express';
import { EntitiesCatalog } from '../catalog/types';
import { CatalogProcessingOrchestrator } from '../processing/types';
import { createOpenApiRouter } from '../schema/openapi';
import { attachEntityIdentityRoutes } from './entityIdentityRoutes';
import { attachEntityQueryRoutes } from './entityQueryRoutes';
import { attachEntityValidationRoutes } from './entityValidationRoutes';
import { attachLocationAnalysisRoutes } from './locationAnalysisRoutes';
import { attachLocationRoutes } from './locationRoutes';
import { attachRefreshRoutes } from './refreshRoutes';
import { LocationService, RefreshService } from './types';

/**
 * Options used by {@link createRouter}.
 */
export interface RouterOptions {
  entitiesCatalog: EntitiesCatalog;
  locationAnalyzer: LocationAnalyzer;
  locationService: LocationService;
  orchestrator: CatalogProcessingOrchestrator;
  refreshService: RefreshService;
  logger: LoggerService;
  config: Config;
  auth: AuthService;
  httpAuth: HttpAuthService;
  permissionsService: PermissionsService;
  auditor: AuditorService;
}

/**
 * Creates a catalog router.
 */
export async function createRouter(
  options: RouterOptions,
): Promise<express.Router> {
  const {
    entitiesCatalog,
    locationAnalyzer,
    locationService,
    orchestrator,
    refreshService,
    config,
    logger,
    permissionsService,
    auth,
    httpAuth,
    auditor,
  } = options;

  const router = await createOpenApiRouter({
    validatorOptions: {
      // We want the spec to be up to date with the expected value, but the return type needs
      //  to be controlled by the router implementation not the request validator.
      ignorePaths: /^\/validate-entity\/?$/,
    },
  });

  const readonlyEnabled =
    config.getOptionalBoolean('catalog.readonly') || false;
  if (readonlyEnabled) {
    logger.info('Catalog is running in readonly mode');
  }

  attachRefreshRoutes(router, { refreshService, auth, httpAuth, auditor });

  attachEntityQueryRoutes(router, { entitiesCatalog, httpAuth, auditor });

  attachEntityIdentityRoutes(router, { entitiesCatalog, httpAuth, auditor });

  attachLocationRoutes(router, {
    locationService,
    readonlyEnabled,
    httpAuth,
    auditor,
  });

  attachLocationAnalysisRoutes(router, {
    locationAnalyzer,
    httpAuth,
    auditor,
  });

  attachEntityValidationRoutes(router, {
    orchestrator,
    permissionsService,
    httpAuth,
    auditor,
  });

  return router;
}
