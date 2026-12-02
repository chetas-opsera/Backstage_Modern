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
import { applyEntityFilterToQuery } from '../request/applyEntityFilterToQuery';
import {
  applySetEntityFilterToQuery,
  needsSetFilter,
} from '../request/applySetEntityFilterToQuery';
import { DbSearchRow } from '../../database/tables';

/**
 * The largest page size below which queries can stop early via LIMIT
 * short-circuiting (see `request/longInLists.ts`).
 */
const SMALL_PAGE_LIMIT = 100;

export interface ApplyEntityFiltersOptions {
  /** The combined entity filter predicate, or undefined if no filter. */
  readonly combinedFilter: FilterPredicate | undefined;
  /** The full-text filter term (already trimmed), or undefined. */
  readonly normalizedFullTextFilterTerm: string | undefined;
  /** Fields to match the full-text filter term against. */
  readonly textFilterFields: string[];
  /** The lowercase sort key, e.g. 'metadata.name', when ordering is active. */
  readonly sortKey: string | undefined;
  /** True when sorting is active (a sort field was specified). */
  readonly sortField: unknown;
  /** The page limit for small-page detection. */
  readonly limit: number;
  /** The Knex instance used to build sub-queries. */
  readonly knex: Knex;
}

/**
 * Applies entity filter predicates and full-text filter conditions to a query.
 *
 * The `searchInScope` flag indicates whether a `search` table is already
 * joined in the target query (true for the list CTE when a sort field is set),
 * enabling a fast-path LIKE on the already-joined row instead of a subquery.
 *
 * The `asSet` flag switches filter application to set-based operations for
 * count queries on PostgreSQL, which scan the full set without LIMIT.
 */
export function applyEntityFilters(
  q: Knex.QueryBuilder,
  options: ApplyEntityFiltersOptions & {
    searchInScope?: boolean;
    asSet?: boolean;
  },
): void {
  const {
    combinedFilter,
    normalizedFullTextFilterTerm,
    textFilterFields,
    sortKey,
    sortField,
    limit,
    knex,
    searchInScope,
    asSet,
  } = options;

  if (combinedFilter) {
    const filterOptions = {
      filter: combinedFilter,
      targetQuery: q,
      onEntityIdField: 'final_entities.entity_id',
      knex,
      // A small page can stop early, so long lists that are not direct
      // conditions are cheaper to probe per row there. The count has no
      // limit and reads every match, so it is never a small page.
      smallPage: !asSet && limit <= SMALL_PAGE_LIMIT,
    };
    // Match DefaultEntitiesCatalog.useSetFilter: set-based filters are
    // only used on PostgreSQL when the predicate benefits from them.
    if (
      asSet &&
      knex.client.config.client === 'pg' &&
      needsSetFilter(combinedFilter)
    ) {
      applySetEntityFilterToQuery(filterOptions);
    } else {
      applyEntityFilterToQuery(filterOptions);
    }
  }

  if (normalizedFullTextFilterTerm) {
    if (
      searchInScope &&
      sortField &&
      textFilterFields.length === 1 &&
      textFilterFields[0] === sortKey
    ) {
      q.andWhereRaw(
        'search.value like ?',
        `%${normalizedFullTextFilterTerm.toLowerCase()}%`,
      );
    } else {
      const matchQuery = knex<DbSearchRow>('search')
        .select('search.entity_id')
        .whereIn(
          'search.key',
          textFilterFields.map(field => field.toLowerCase()),
        )
        .andWhere(function keyFilter() {
          this.andWhereRaw(
            'search.value like ?',
            `%${normalizedFullTextFilterTerm.toLowerCase()}%`,
          );
        });
      q.andWhere('final_entities.entity_id', 'in', matchQuery);
    }
  }
}
