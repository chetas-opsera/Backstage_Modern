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

import { InputError } from '@backstage/errors';
import { FilterPredicate } from '@backstage/filter-predicates';
import { Knex } from 'knex';
import { EntityOrder } from '../../catalog/types';
import { sortsAfterMatching } from '../request/longInLists';
import { ResolvedCursor } from './parseCursorParams';

/** Largest limit for "small page" sort-after-matching heuristics. */
const SMALL_PAGE_LIMIT = 100;

export function invertOrder(order: EntityOrder['order']) {
  return order === 'asc' ? 'desc' : 'asc';
}

export type ApplyEntityOrderingOptions = {
  readonly cursor: ResolvedCursor;
  readonly sortField: EntityOrder | undefined;
  readonly combinedFilter: FilterPredicate | undefined;
  readonly limit: number;
  readonly database: Knex;
  readonly initialOffset?: number;
};

export type ApplyEntityOrderingResult = {
  readonly dbQuery: Knex.QueryBuilder;
  /** When true, result rows must be reversed after the query runs. */
  readonly isFetchingBackwards: boolean;
};

function seekComparisonOperator(
  isFetchingBackwards: boolean,
  isOrderingDescending: boolean,
): '<' | '>' {
  return isFetchingBackwards !== isOrderingDescending ? '<' : '>';
}

function applyOrderFieldValuesSeek(
  dbQuery: Knex.QueryBuilder,
  orderFieldValues: (string | null)[],
  sortField: EntityOrder | undefined,
  isFetchingBackwards: boolean,
  isOrderingDescending: boolean,
): void {
  if (orderFieldValues.length === 2) {
    if (!sortField) {
      throw new InputError(
        'Cursor orderFieldValues require a sort field but none was provided',
      );
    }
    const [first, second] = orderFieldValues;
    const cmp = seekComparisonOperator(
      isFetchingBackwards,
      isOrderingDescending,
    );
    dbQuery.andWhere(function nested() {
      this.where('filtered.value', cmp, first)
        .orWhere('filtered.value', '=', first)
        .andWhere('filtered.entity_id', cmp, second);
    });
    return;
  }

  if (orderFieldValues.length === 1) {
    const [first] = orderFieldValues;
    const cmp = isFetchingBackwards ? '<' : '>';
    dbQuery.andWhere('entity_id', cmp, first);
  }
}

function resolveSortExpression(
  database: Knex,
  sortField: EntityOrder | undefined,
  combinedFilter: FilterPredicate | undefined,
  limit: number,
): Knex.Raw | string {
  const isPg = database.client.config.client === 'pg';
  const useTextCast =
    !!sortField &&
    isPg &&
    !!combinedFilter &&
    sortsAfterMatching(combinedFilter, {
      smallPage: limit <= SMALL_PAGE_LIMIT,
    });

  if (useTextCast) {
    return database.raw(`("filtered"."value" || '')`);
  }
  return 'filtered.value';
}

function validateOrderFieldValues(
  orderFieldValues: (string | null)[] | undefined,
): void {
  if (!orderFieldValues?.length) {
    return;
  }
  const { length } = orderFieldValues;
  if (length > 2) {
    throw new InputError(
      `Unexpected cursor orderFieldValues length ${length}; expected 0, 1, or 2`,
    );
  }
}

/**
 * Applies keyset cursor-seek filters, ORDER BY, offset, and limit to the list
 * query built from the `filtered` CTE.
 */
export function applyEntityOrdering(
  dbQuery: Knex.QueryBuilder,
  options: ApplyEntityOrderingOptions,
): ApplyEntityOrderingResult {
  const { cursor, sortField, combinedFilter, limit, database, initialOffset } =
    options;

  validateOrderFieldValues(cursor.orderFieldValues);

  const isFetchingBackwards = cursor.isPrevious;
  const isOrderingDescending = sortField?.order === 'desc';

  if (cursor.orderFieldValues) {
    applyOrderFieldValuesSeek(
      dbQuery,
      cursor.orderFieldValues,
      sortField,
      isFetchingBackwards,
      isOrderingDescending,
    );
  }

  let order: 'asc' | 'desc' = sortField?.order ?? 'asc';
  if (isFetchingBackwards) {
    order = invertOrder(order);
  }

  const sortExpression = sortField
    ? resolveSortExpression(database, sortField, combinedFilter, limit)
    : undefined;

  dbQuery.orderBy([
    ...(sortExpression ? [{ column: sortExpression, order }] : []),
    { column: 'filtered.entity_id', order },
  ]);

  if (initialOffset !== undefined) {
    dbQuery.offset(initialOffset);
  }

  dbQuery.limit(isFetchingBackwards ? limit : limit + 1);

  return { dbQuery, isFetchingBackwards };
}
