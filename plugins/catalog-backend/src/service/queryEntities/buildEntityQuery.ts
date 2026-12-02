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

import { FilterPredicate } from '@backstage/filter-predicates';
import { Knex } from 'knex';
import { DbFinalEntitiesRow, DbSearchRow } from '../../database/tables';
import {
  applyEntityFilters,
  ApplyEntityFiltersOptions,
} from './applyEntityFilters';

export interface BuildEntityQueryOptions extends ApplyEntityFiltersOptions {
  /** The EntityOrder sort field, if any (used to decide whether to inner-join search). */
  readonly sortField: { field: string; order?: string } | undefined;
  /** Whether to build a concurrent count query for pagination totalItems. */
  readonly shouldComputeTotalItems: boolean;
  /** The Knex instance for the database (used for the CTE). */
  readonly database: Knex;
}

export interface EntityQueryResult {
  /** The CTE-based list query, ready for cursor/limit/order clauses. */
  readonly dbQuery: Knex.QueryBuilder;
  /** Standalone count query, defined only when shouldComputeTotalItems is true. */
  readonly countQuery: Knex.QueryBuilder | undefined;
}

/**
 * Builds the CTE-based list query and an optional standalone count query.
 *
 * The list CTE (`filtered`) inner-joins `search` when a sort field is set so
 * the covering index walks rows in sort order and LIMIT can short-circuit.
 * Entities that lack the sort field are excluded, which keeps totalItems
 * aligned with the cursor-paginated set.
 *
 * The count query runs concurrently with the list query. The CTE is therefore
 * referenced exactly once by the list query, allowing Postgres 12+ to inline
 * it and short-circuit on LIMIT.
 *
 * Both queries apply predicates via `applyEntityFilters` so their WHERE
 * clauses stay in sync.
 */
export function buildEntityQuery(
  knex: Knex,
  options: BuildEntityQueryOptions,
): EntityQueryResult {
  const {
    sortField,
    shouldComputeTotalItems,
    combinedFilter,
    normalizedFullTextFilterTerm,
    textFilterFields,
    sortKey,
    limit,
    database,
  } = options;

  const filterOptions: ApplyEntityFiltersOptions = {
    combinedFilter,
    normalizedFullTextFilterTerm,
    textFilterFields,
    sortKey,
    sortField,
    limit,
    knex,
  };

  // The list CTE. When a sort field is specified, the search table for
  // that key drives the query via INNER JOIN so that the covering index
  // walks rows in sort order, letting LIMIT short-circuit. Entities
  // that lack the sort field are excluded — this aligns totalItems with
  // the set reachable through cursor pagination.
  const dbQuery = database.with(
    'filtered',
    ['entity_id', 'final_entity', ...(sortField ? ['value'] : [])],
    inner => {
      if (sortField) {
        inner
          .from('search')
          .innerJoin(
            'final_entities',
            'final_entities.entity_id',
            'search.entity_id',
          )
          .where('search.key', sortKey!)
          .whereNotNull('search.value')
          .whereNotNull('final_entities.final_entity')
          .select({
            entity_id: 'final_entities.entity_id',
            final_entity: 'final_entities.final_entity',
            value: 'search.value',
          });
      } else {
        inner
          .from<DbFinalEntitiesRow>('final_entities')
          .whereNotNull('final_entity')
          .select({
            entity_id: 'final_entities.entity_id',
            final_entity: 'final_entities.final_entity',
          });
      }

      applyEntityFilters(inner, {
        ...filterOptions,
        searchInScope: !!sortField,
      });
    },
  );

  // The list query references the CTE exactly once, allowing Postgres
  // 12+ to inline it and short-circuit on LIMIT.
  dbQuery.from('filtered').select('*');

  // Standalone count query — runs concurrently with the list so the
  // CTE stays single-referenced and inlineable.
  let countQuery: Knex.QueryBuilder | undefined;
  if (shouldComputeTotalItems) {
    countQuery = database('final_entities')
      .whereNotNull('final_entities.final_entity')
      .count('*', { as: 'count' });

    if (sortField) {
      countQuery.whereExists(
        database<DbSearchRow>('search')
          .select(database.raw(1))
          .whereRaw('search.entity_id = final_entities.entity_id')
          .where('search.key', sortKey!)
          .whereNotNull('search.value'),
      );
    }

    applyEntityFilters(countQuery, { ...filterOptions, asSet: true });
  }

  return { dbQuery, countQuery };
}
