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

import type { Entity } from '@backstage/catalog-model';
import type { EntityFilter } from '../../types';

/**
 * A predicate applied to a frontend entity to decide whether it passes the
 * active entity-list filters. Returns true when the entity is included.
 * @internal
 */
export type EntityListPredicate = (entity: Entity) => boolean;

/**
 * Returns a combined frontend predicate from an array of {@link EntityFilter}
 * objects. The resulting predicate accepts an entity when every filter's
 * `filterEntity` function (if present) returns true for it.
 *
 * An empty input array produces a predicate that accepts every entity.
 * Filters without a `filterEntity` implementation are treated as accepting
 * every entity (backend-only constraints).
 *
 * @internal
 */
export function deriveEntityListPredicate(
  filters: EntityFilter[],
): EntityListPredicate {
  return (entity: Entity) =>
    filters.every(
      filter => !filter.filterEntity || filter.filterEntity(entity),
    );
}
