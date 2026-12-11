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

import { mockServices } from '@backstage/backend-test-utils';
import { EntitiesCatalog } from '../../catalog/types';
import { CatalogProcessingOrchestrator } from '../../processing/types';
import { LocationService, RefreshService } from '../types';
import {
  AnalysisRouteContext,
  EntityQueryRouteContext,
  LocationRouteContext,
  RefreshRouteContext,
  ValidationRouteContext,
} from '../routeGroupContexts';

/**
 * Returns a typed mock {@link EntityQueryRouteContext} suitable for use in
 * route-group unit tests. The caller may override individual fields.
 *
 * @internal
 */
export function mockEntityQueryContext(
  overrides?: Partial<EntityQueryRouteContext> & {
    entitiesCatalog?: jest.Mocked<EntitiesCatalog>;
  },
): EntityQueryRouteContext & { entitiesCatalog: jest.Mocked<EntitiesCatalog> } {
  const entitiesCatalog: jest.Mocked<EntitiesCatalog> =
    overrides?.entitiesCatalog ?? {
      entities: jest.fn(),
      entitiesBatch: jest.fn(),
      removeEntityByUid: jest.fn(),
      entityAncestry: jest.fn(),
      facets: jest.fn(),
      queryEntities: jest.fn(),
    };
  return {
    entitiesCatalog,
    httpAuth: overrides?.httpAuth ?? mockServices.httpAuth(),
    auditor: overrides?.auditor ?? mockServices.auditor.mock(),
  };
}

/**
 * Returns a typed mock {@link LocationRouteContext} suitable for use in
 * route-group unit tests. The caller may override individual fields.
 *
 * @internal
 */
export function mockLocationContext(
  overrides?: Partial<LocationRouteContext> & {
    locationService?: jest.Mocked<LocationService>;
  },
): LocationRouteContext & { locationService: jest.Mocked<LocationService> } {
  const locationService: jest.Mocked<LocationService> =
    overrides?.locationService ?? {
      getLocation: jest.fn(),
      createLocation: jest.fn(),
      queryLocations: jest.fn(),
      listLocations: jest.fn(),
      updateLocation: jest.fn(),
      deleteLocation: jest.fn(),
      getLocationByEntity: jest.fn(),
    };
  return {
    locationService,
    httpAuth: overrides?.httpAuth ?? mockServices.httpAuth(),
    auditor: overrides?.auditor ?? mockServices.auditor.mock(),
    readonlyEnabled: overrides?.readonlyEnabled ?? false,
  };
}

/**
 * Returns a typed mock {@link RefreshRouteContext} suitable for use in
 * route-group unit tests. The caller may override individual fields.
 *
 * @internal
 */
export function mockRefreshContext(
  overrides?: Partial<RefreshRouteContext> & {
    refreshService?: jest.Mocked<RefreshService>;
  },
): RefreshRouteContext & { refreshService: jest.Mocked<RefreshService> } {
  const refreshService: jest.Mocked<RefreshService> =
    overrides?.refreshService ?? {
      refresh: jest.fn(),
    };
  return {
    refreshService,
    auth: overrides?.auth ?? mockServices.auth(),
    httpAuth: overrides?.httpAuth ?? mockServices.httpAuth(),
    auditor: overrides?.auditor ?? mockServices.auditor.mock(),
  };
}

/**
 * Returns a typed mock {@link AnalysisRouteContext} suitable for use in
 * route-group unit tests. The caller may override individual fields.
 *
 * @internal
 */
export function mockAnalysisContext(
  overrides?: Partial<AnalysisRouteContext>,
): AnalysisRouteContext {
  return {
    locationAnalyzer: overrides?.locationAnalyzer ?? {
      analyzeLocation: jest.fn(),
    },
    httpAuth: overrides?.httpAuth ?? mockServices.httpAuth(),
    auditor: overrides?.auditor ?? mockServices.auditor.mock(),
  };
}

/**
 * Returns a typed mock {@link ValidationRouteContext} suitable for use in
 * route-group unit tests. The caller may override individual fields.
 *
 * @internal
 */
export function mockValidationContext(
  overrides?: Partial<ValidationRouteContext> & {
    orchestrator?: jest.Mocked<CatalogProcessingOrchestrator>;
  },
): ValidationRouteContext & {
  orchestrator: jest.Mocked<CatalogProcessingOrchestrator>;
} {
  const orchestrator: jest.Mocked<CatalogProcessingOrchestrator> =
    overrides?.orchestrator ?? { process: jest.fn() };
  return {
    orchestrator,
    permissionsService:
      overrides?.permissionsService ?? mockServices.permissions(),
    httpAuth: overrides?.httpAuth ?? mockServices.httpAuth(),
    auditor: overrides?.auditor ?? mockServices.auditor.mock(),
  };
}
