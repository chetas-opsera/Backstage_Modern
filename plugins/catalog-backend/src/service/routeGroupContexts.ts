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
  HttpAuthService,
  PermissionsService,
} from '@backstage/backend-plugin-api';
import type { LocationAnalyzer } from '@backstage/plugin-catalog-node';
import type { EntitiesCatalog } from '../catalog/types';
import type { CatalogProcessingOrchestrator } from '../processing/types';
import type { LocationService, RefreshService } from './types';

/**
 * Narrow context for the entity-query route group.
 * Covers GET /entities, POST /entities/by-query, GET /entities/by-query,
 * GET /entities/by-uid/:uid, DELETE /entities/by-uid/:uid,
 * GET /entities/by-name/:kind/:namespace/:name,
 * GET /entities/by-name/:kind/:namespace/:name/ancestry,
 * POST /entities/by-refs, GET /entity-facets, POST /entity-facets.
 *
 * @internal
 */
export interface EntityQueryRouteContext {
  entitiesCatalog: EntitiesCatalog;
  httpAuth: HttpAuthService;
  auditor: AuditorService;
}

/**
 * Narrow context for the location route group.
 * Covers POST /locations, GET /locations, POST /locations/by-query,
 * GET /locations/:id, PUT /locations/:id, DELETE /locations/:id,
 * GET /locations/by-entity/:kind/:namespace/:name.
 *
 * @internal
 */
export interface LocationRouteContext {
  locationService: LocationService;
  httpAuth: HttpAuthService;
  auditor: AuditorService;
  /** Whether the catalog is operating in read-only mode. */
  readonlyEnabled: boolean;
}

/**
 * Narrow context for the refresh route group.
 * Covers POST /refresh.
 *
 * @internal
 */
export interface RefreshRouteContext {
  refreshService: RefreshService;
  auth: AuthService;
  httpAuth: HttpAuthService;
  auditor: AuditorService;
}

/**
 * Narrow context for the location-analysis route group.
 * Covers POST /analyze-location.
 *
 * @internal
 */
export interface AnalysisRouteContext {
  locationAnalyzer: LocationAnalyzer;
  httpAuth: HttpAuthService;
  auditor: AuditorService;
}

/**
 * Narrow context for the entity-validation route group.
 * Covers POST /validate-entity.
 *
 * @internal
 */
export interface ValidationRouteContext {
  orchestrator: CatalogProcessingOrchestrator;
  permissionsService: PermissionsService;
  httpAuth: HttpAuthService;
  auditor: AuditorService;
}
