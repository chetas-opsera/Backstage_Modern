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

/**
 * Leaf contract module for catalog-backend service interfaces.
 *
 * This module defines narrow interfaces for the catalog service collaborators
 * consumed by createRouter route handlers. It does not import from
 * createRouter.ts or any barrel that re-exports it, ensuring it can be used
 * as a contract that both the router and its consumers can depend on without
 * creating circular imports.
 *
 * @internal
 */

import type { BackstageCredentials } from '@backstage/backend-plugin-api';
import type { CompoundEntityRef, Entity } from '@backstage/catalog-model';
import type { Location } from '@backstage/catalog-client';
import type { FilterPredicate } from '@backstage/filter-predicates';
import type {
  EntitiesBatchResponse,
  EntitiesRequest,
  EntitiesResponse,
  EntityAncestryResponse,
  EntityFacetsRequest,
  EntityFacetsResponse,
  QueryEntitiesRequest,
  QueryEntitiesResponse,
} from '../catalog/types';
import type { LocationInput, RefreshOptions } from './types';

/**
 * Narrow entity catalog contract covering the operations used by the catalog
 * HTTP route handlers in createRouter. Consumers that only need to interact
 * with entities can depend on this interface instead of the full EntitiesCatalog.
 *
 * @internal
 */
export interface EntitiesCatalogContract {
  entities(request?: EntitiesRequest): Promise<EntitiesResponse>;
  entitiesBatch(request: {
    entityRefs: string[];
    filter?: FilterPredicate;
    fields?: (entity: Entity) => Entity;
    credentials: BackstageCredentials;
  }): Promise<EntitiesBatchResponse>;
  queryEntities(request: QueryEntitiesRequest): Promise<QueryEntitiesResponse>;
  removeEntityByUid(
    uid: string,
    options: { credentials: BackstageCredentials },
  ): Promise<void>;
  entityAncestry(
    entityRef: string,
    options: { credentials: BackstageCredentials },
  ): Promise<EntityAncestryResponse>;
  facets(request: EntityFacetsRequest): Promise<EntityFacetsResponse>;
}

/**
 * Narrow location service contract covering the operations used by the catalog
 * HTTP route handlers in createRouter.
 *
 * @internal
 */
export interface LocationServiceContract {
  createLocation(
    location: LocationInput,
    dryRun: boolean,
    options: {
      onConflict?: 'refresh' | 'reject';
      credentials: BackstageCredentials;
    },
  ): Promise<{ location: Location; entities: Entity[]; exists?: boolean }>;
  listLocations(options: {
    credentials: BackstageCredentials;
  }): Promise<Location[]>;
  queryLocations(options: {
    limit: number;
    afterId?: string;
    query?: FilterPredicate;
    credentials: BackstageCredentials;
  }): Promise<{ items: Location[]; totalItems: number }>;
  getLocation(
    id: string,
    options: { credentials: BackstageCredentials },
  ): Promise<Location>;
  updateLocation(
    id: string,
    location: LocationInput,
    options: { credentials: BackstageCredentials },
  ): Promise<Location>;
  deleteLocation(
    id: string,
    options: { credentials: BackstageCredentials },
  ): Promise<void>;
  getLocationByEntity(
    entityRef: CompoundEntityRef | string,
    options: { credentials: BackstageCredentials },
  ): Promise<Location>;
}

/**
 * Narrow refresh service contract covering the operations used by the catalog
 * HTTP route handlers in createRouter.
 *
 * @internal
 */
export interface RefreshServiceContract {
  refresh(options: RefreshOptions): Promise<void>;
}
