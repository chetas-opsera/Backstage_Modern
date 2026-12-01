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

import { Entity } from '@backstage/catalog-model';
import { isEqual } from 'lodash';
import {
  Cursor,
  EntityOrder,
  QueryEntitiesResponse,
  TotalItemsMode,
} from '../../catalog/types';
import { DbFinalEntitiesRow, DbSearchRow } from '../../database/tables';
import { processRawEntitiesResult } from '../response';
import { ResolvedCursor } from './parseCursorParams';

export type QueryEntitiesListRow = Pick<
  DbFinalEntitiesRow,
  'entity_id' | 'final_entity'
> &
  Partial<Pick<DbSearchRow, 'value'>>;

type CountRow = { count: string | number };

export type TransformQueryResultsOptions = {
  readonly rows: QueryEntitiesListRow[];
  readonly countResult: CountRow[] | undefined;
  readonly cursor: ResolvedCursor;
  readonly totalItemsMode: TotalItemsMode;
  readonly limit: number;
  readonly isFetchingBackwards: boolean;
  readonly sortField: EntityOrder | undefined;
  readonly fields?: (entity: Entity) => Entity;
};

function sortFieldsFromRow(
  row: QueryEntitiesListRow | undefined,
  sortField: EntityOrder | undefined,
): (string | null | undefined)[] {
  return sortField ? [row?.value, row?.entity_id] : [row?.entity_id];
}

function resolveTotalItems(
  cursor: ResolvedCursor,
  totalItemsMode: TotalItemsMode,
  countResult: CountRow[] | undefined,
): number {
  if (cursor.totalItems !== undefined) {
    return cursor.totalItems;
  }
  if (totalItemsMode === 'exclude') {
    return 0;
  }
  if (countResult?.[0]) {
    return Number(countResult[0].count);
  }
  return 0;
}

function prepareListRows(
  rows: QueryEntitiesListRow[],
  limit: number,
  isFetchingBackwards: boolean,
): { hasMoreResults: boolean } {
  if (isFetchingBackwards) {
    rows.reverse();
  }
  const hasMoreResults =
    limit > 0 && (isFetchingBackwards || rows.length > limit);

  if (rows.length > limit) {
    rows.length -= 1;
  }

  return { hasMoreResults };
}

function buildNextCursor(
  cursor: ResolvedCursor,
  hasMoreResults: boolean,
  lastRow: QueryEntitiesListRow | undefined,
  firstSortFieldValues: Cursor['firstSortFieldValues'],
  sortField: EntityOrder | undefined,
  totalItems: number,
): Cursor | undefined {
  if (!hasMoreResults) {
    return undefined;
  }
  return {
    ...cursor,
    orderFieldValues: sortFieldsFromRow(lastRow, sortField) as (
      | string
      | null
    )[],
    firstSortFieldValues,
    isPrevious: false,
    totalItems,
  };
}

function buildPrevCursor(
  cursor: ResolvedCursor,
  isInitialRequest: boolean,
  rows: QueryEntitiesListRow[],
  firstRow: QueryEntitiesListRow | undefined,
  sortField: EntityOrder | undefined,
  totalItems: number,
): Cursor | undefined {
  if (isInitialRequest || rows.length === 0) {
    return undefined;
  }
  const firstRowSortValues = sortFieldsFromRow(firstRow, sortField);
  if (isEqual(firstRowSortValues, cursor.firstSortFieldValues)) {
    return undefined;
  }
  return {
    ...cursor,
    orderFieldValues: firstRowSortValues as (string | null)[],
    firstSortFieldValues: cursor.firstSortFieldValues,
    isPrevious: true,
    totalItems,
  };
}

/**
 * Turns concurrent list/count query output into a `queryEntities` response:
 * total items, trimmed page rows, prev/next cursors, and projected entities.
 */
export async function transformQueryResults(
  options: TransformQueryResultsOptions,
): Promise<QueryEntitiesResponse> {
  const {
    rows,
    countResult,
    cursor,
    totalItemsMode,
    limit,
    isFetchingBackwards,
    sortField,
    fields,
  } = options;

  const totalItems = resolveTotalItems(cursor, totalItemsMode, countResult);
  const { hasMoreResults } = prepareListRows(rows, limit, isFetchingBackwards);

  const isInitialRequest = cursor.firstSortFieldValues === undefined;
  const firstRow = rows[0];
  const lastRow = rows[rows.length - 1];

  const firstSortFieldValues =
    cursor.firstSortFieldValues ||
    (sortFieldsFromRow(firstRow, sortField) as Cursor['firstSortFieldValues']);

  const nextCursor = buildNextCursor(
    cursor,
    hasMoreResults,
    lastRow,
    firstSortFieldValues,
    sortField,
    totalItems,
  );

  const prevCursor = buildPrevCursor(
    cursor,
    isInitialRequest,
    rows,
    firstRow,
    sortField,
    totalItems,
  );

  return {
    items: await processRawEntitiesResult(
      rows.map(r => r.final_entity!),
      fields,
    ),
    pageInfo: {
      ...(!!prevCursor && { prevCursor }),
      ...(!!nextCursor && { nextCursor }),
    },
    totalItems,
  };
}
