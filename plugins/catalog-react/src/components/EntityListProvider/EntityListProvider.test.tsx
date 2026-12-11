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
  componentEntities,
  bareEntity,
} from './__fixtures__/filterEntities';
import {
  deriveEntityListPredicate,
} from './entityListFilterContract';
import type { EntityFilter } from '../../types';
import type { Entity } from '@backstage/catalog-model';

// ---------------------------------------------------------------------------
// Helpers – minimal EntityFilter implementations for characterization
// ---------------------------------------------------------------------------

function tagFilter(requiredTag: string): EntityFilter {
  return {
    filterEntity: (entity: Entity) =>
      (entity.metadata.tags ?? []).includes(requiredTag),
  };
}

function namespaceFilter(namespace: string): EntityFilter {
  return {
    filterEntity: (entity: Entity) =>
      entity.metadata.namespace === namespace,
  };
}

function backendOnlyFilter(): EntityFilter {
  return {
    getCatalogQuery: () => ({ kind: 'Component' }),
    // No filterEntity — backend-only constraint
  };
}

// ---------------------------------------------------------------------------
// Characterization tests for deriveEntityListPredicate
// ---------------------------------------------------------------------------

describe('deriveEntityListPredicate', () => {
  it('accepts every entity when the filter list is empty', () => {
    const predicate = deriveEntityListPredicate([]);

    expect(componentEntities.every(predicate)).toBe(true);
    expect(predicate(bareEntity)).toBe(true);
  });

  it('applies a single tag filter correctly', () => {
    const predicate = deriveEntityListPredicate([tagFilter('java')]);

    const result = componentEntities.filter(predicate);
    expect(result).toHaveLength(1);
    expect(result[0].metadata.name).toBe('service-a');
  });

  it('returns no entities when no match exists', () => {
    const predicate = deriveEntityListPredicate([tagFilter('cobol')]);

    expect(componentEntities.filter(predicate)).toHaveLength(0);
  });

  it('combines multiple predicates — only entities matching all filters pass', () => {
    const predicate = deriveEntityListPredicate([
      tagFilter('typescript'),
      namespaceFilter('platform'),
    ]);

    const result = componentEntities.filter(predicate);
    expect(result).toHaveLength(1);
    expect(result[0].metadata.name).toBe('library-c');
  });

  it('ignores backend-only filters (no filterEntity) and passes every entity through', () => {
    const predicate = deriveEntityListPredicate([backendOnlyFilter()]);

    expect(componentEntities.every(predicate)).toBe(true);
  });

  it('combines backend-only and frontend filters correctly', () => {
    const predicate = deriveEntityListPredicate([
      backendOnlyFilter(),
      tagFilter('react'),
    ]);

    const result = componentEntities.filter(predicate);
    expect(result).toHaveLength(1);
    expect(result[0].metadata.name).toBe('frontend-b');
  });

  it('handles an entity with no tags gracefully', () => {
    const predicate = deriveEntityListPredicate([tagFilter('anything')]);

    expect(predicate(bareEntity)).toBe(false);
  });

  it('produces the same result for the same input on repeated calls', () => {
    const filters = [tagFilter('backend'), namespaceFilter('default')];
    const predicateA = deriveEntityListPredicate(filters);
    const predicateB = deriveEntityListPredicate(filters);

    const resultA = componentEntities.filter(predicateA);
    const resultB = componentEntities.filter(predicateB);

    expect(resultA.map(e => e.metadata.name)).toEqual(
      resultB.map(e => e.metadata.name),
    );
  });
});
