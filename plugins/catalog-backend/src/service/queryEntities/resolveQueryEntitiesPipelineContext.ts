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

import { LoggerService } from '@backstage/backend-plugin-api';
import { FilterPredicate } from '@backstage/filter-predicates';
import {
  EntityOrder,
  QueryEntitiesRequest,
  TotalItemsMode,
} from '../../catalog/types';
import { entityFilterToFilterPredicate } from '../request/entityFilterToFilterPredicate';
import { isQueryEntitiesInitialRequest } from '../util';
import { ParsedCursorParams, ResolvedCursor } from './parseCursorParams';

export type QueryEntitiesPipelineContext = {
  readonly limit: number;
  readonly cursor: ResolvedCursor;
  readonly totalItemsMode: TotalItemsMode;
  readonly shouldComputeTotalItems: boolean;
  readonly sortField: EntityOrder | undefined;
  readonly sortKey: string | undefined;
  readonly combinedFilter: FilterPredicate | undefined;
  readonly normalizedFullTextFilterTerm: string | undefined;
  readonly textFilterFields: readonly string[];
  readonly initialOffset: number | undefined;
};

export function combineCursorFilters(
  cursor: ResolvedCursor,
): FilterPredicate | undefined {
  const cursorFilters = [
    ...(cursor.filter ? [entityFilterToFilterPredicate(cursor.filter)] : []),
    ...(cursor.query ? [cursor.query] : []),
  ];
  return cursorFilters.length > 1 ? { $all: cursorFilters } : cursorFilters[0];
}

/**
 * Derives list-query inputs from a parsed cursor and the original request.
 *
 * Permissioned cursors carry the permission filter and the request filter
 * separately; they are combined the same way as on the first page since how a
 * long `$in` list is matched depends on its siblings (see `request/longInLists.ts`).
 */
export function resolveQueryEntitiesPipelineContext(
  request: QueryEntitiesRequest,
  { cursor, totalItemsMode }: ParsedCursorParams,
  options: { logger: LoggerService; defaultLimit: number },
): QueryEntitiesPipelineContext {
  const limit = request.limit ?? options.defaultLimit;

  const shouldComputeTotalItems =
    cursor.totalItems === undefined && totalItemsMode !== 'exclude';

  if (cursor.orderFields.length > 1) {
    options.logger.warn(`Only one sort field is supported, ignoring the rest`);
  }

  const sortField = cursor.orderFields.at(0);
  const sortKey = sortField?.field.toLowerCase();

  const normalizedFullTextFilterTerm = cursor.fullTextFilter?.term?.trim();
  const textFilterFields = cursor.fullTextFilter?.fields ?? [
    sortKey || 'metadata.uid',
  ];

  const combinedFilter = combineCursorFilters(cursor);

  const initialOffset =
    isQueryEntitiesInitialRequest(request) && request.offset !== undefined
      ? request.offset
      : undefined;

  return {
    limit,
    cursor,
    totalItemsMode,
    shouldComputeTotalItems,
    sortField,
    sortKey,
    combinedFilter,
    normalizedFullTextFilterTerm,
    textFilterFields,
    initialOffset,
  };
}
