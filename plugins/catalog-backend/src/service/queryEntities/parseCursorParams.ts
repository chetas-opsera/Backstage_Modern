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
  Cursor,
  EntityOrder,
  QueryEntitiesRequest,
  TotalItemsMode,
} from '../../catalog/types';
import {
  isQueryEntitiesCursorRequest,
  isQueryEntitiesInitialRequest,
} from '../util';

/**
 * The cursor that drives a `queryEntities` call, with defaults applied.
 *
 * `orderFieldValues` stays optional because the first page of a query has no
 * position to continue from yet.
 */
export type ResolvedCursor = Omit<Cursor, 'orderFieldValues'> & {
  orderFieldValues?: (string | null)[];
};

/**
 * The result of {@link parseCursorParams}.
 */
export type ParsedCursorParams = {
  cursor: ResolvedCursor;
  totalItemsMode: TotalItemsMode;
};

function cursorFromRequest(
  request?: QueryEntitiesRequest,
): Partial<Cursor> & { totalItemsMode: TotalItemsMode } {
  if (isQueryEntitiesInitialRequest(request)) {
    const {
      filter,
      orderFields: sortFields = [],
      fullTextFilter,
      totalItems: totalItemsMode = 'include',
    } = request;
    return {
      query: filter,
      orderFields: sortFields,
      fullTextFilter,
      totalItemsMode,
    };
  }
  if (isQueryEntitiesCursorRequest(request)) {
    return {
      ...request.cursor,
      // Doesn't matter — cursor already carries the computed totalItems
      // number from the first page, so the count query is skipped regardless.
      totalItemsMode: 'exclude',
    };
  }
  return {
    totalItemsMode: 'include',
  };
}

/**
 * Resolves the cursor and total items mode for a `queryEntities` request.
 *
 * An initial request builds a fresh cursor from its filter, ordering and full
 * text filter. A cursor request continues from the cursor it carries. In both
 * cases `orderFields` defaults to an empty list and `isPrevious` to false.
 */
export function parseCursorParams(
  request?: QueryEntitiesRequest,
): ParsedCursorParams {
  const { totalItemsMode, ...partial } = cursorFromRequest(request);
  const cursor = {
    orderFields: [] as EntityOrder[],
    isPrevious: false,
    ...partial,
  } satisfies ResolvedCursor;
  return { cursor, totalItemsMode };
}
