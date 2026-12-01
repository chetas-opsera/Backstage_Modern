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

import { mockCredentials } from '@backstage/backend-test-utils';
import { Cursor } from '../../catalog/types';
import { parseCursorParams } from './parseCursorParams';

describe('parseCursorParams', () => {
  const credentials = mockCredentials.none();

  it('applies defaults when there is no request', () => {
    expect(parseCursorParams(undefined)).toEqual({
      cursor: { orderFields: [], isPrevious: false },
      totalItemsMode: 'include',
    });
  });

  it('builds a fresh cursor from an initial request', () => {
    const filter = { kind: 'component' };
    const fullTextFilter = { term: 'foo', fields: ['metadata.name'] };
    const orderFields = [{ field: 'metadata.name', order: 'desc' as const }];

    // Only the filter, ordering and text filter feed the cursor, and the
    // total items mode defaults to include
    expect(parseCursorParams({ credentials })).toEqual({
      cursor: {
        orderFields: [],
        isPrevious: false,
        query: undefined,
        fullTextFilter: undefined,
      },
      totalItemsMode: 'include',
    });

    expect(
      parseCursorParams({
        credentials,
        filter,
        fullTextFilter,
        orderFields,
        totalItems: 'exclude',
        limit: 10,
        offset: 5,
      }),
    ).toEqual({
      cursor: {
        orderFields,
        isPrevious: false,
        query: filter,
        fullTextFilter,
      },
      totalItemsMode: 'exclude',
    });
  });

  it('continues from the cursor of a cursor request', () => {
    const cursor: Cursor = {
      orderFields: [{ field: 'metadata.name', order: 'asc' }],
      // Null entries stand for NULL sort values in the database
      orderFieldValues: ['a', null],
      firstSortFieldValues: ['a', 'uid-1'],
      query: { kind: 'component' },
      fullTextFilter: { term: 'foo', fields: ['metadata.name'] },
      isPrevious: true,
      totalItems: 42,
    };

    // The count query is always skipped, since the cursor carries the total
    expect(parseCursorParams({ credentials, cursor })).toEqual({
      cursor,
      totalItemsMode: 'exclude',
    });

    // A previous cursor without sort values must not break
    expect(
      parseCursorParams({
        credentials,
        cursor: { orderFields: [], orderFieldValues: [], isPrevious: true },
      }),
    ).toEqual({
      cursor: { orderFields: [], orderFieldValues: [], isPrevious: true },
      totalItemsMode: 'exclude',
    });
  });

  it('keeps unknown cursor fields instead of failing', () => {
    const cursor = {
      orderFields: [],
      orderFieldValues: [],
      isPrevious: false,
      somethingFromTheFuture: true,
    } as Cursor;

    expect(parseCursorParams({ credentials, cursor }).cursor).toEqual(cursor);
  });
});
