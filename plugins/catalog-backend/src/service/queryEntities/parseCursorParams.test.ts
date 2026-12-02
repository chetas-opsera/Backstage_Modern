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
import { InputError } from '@backstage/errors';
import { Cursor } from '../../catalog/types';
import { decodeCursor } from '../util';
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

  it('preserves null entries in orderFieldValues for keyset pagination', () => {
    const cursor: Cursor = {
      orderFields: [{ field: 'metadata.name', order: 'asc' }],
      orderFieldValues: [null, 'uid-with-null-sort'],
      isPrevious: false,
    };

    expect(
      parseCursorParams({ credentials, cursor }).cursor.orderFieldValues,
    ).toEqual([null, 'uid-with-null-sort']);
  });

  it('defaults orderFields on an initial request when none are supplied', () => {
    expect(parseCursorParams({ credentials, filter: { kind: 'api' } })).toEqual(
      {
        cursor: {
          orderFields: [],
          isPrevious: false,
          query: { kind: 'api' },
          fullTextFilter: undefined,
        },
        totalItemsMode: 'include',
      },
    );
  });
});

describe('decodeCursor (wired before parseCursorParams)', () => {
  const credentials = mockCredentials.none();

  it('rejects malformed base64', () => {
    expect(() => decodeCursor('!!not-valid-base64!!')).toThrow(InputError);
    expect(() => decodeCursor('!!not-valid-base64!!')).toThrow(
      /Malformed cursor/,
    );
  });

  it('rejects invalid JSON after base64 decode', () => {
    const encoded = Buffer.from('not json', 'utf8').toString('base64');
    expect(() => decodeCursor(encoded)).toThrow(InputError);
  });

  it('rejects JSON with wrong field types', () => {
    const encoded = Buffer.from(
      JSON.stringify({ orderFields: 'not-an-array', isPrevious: false }),
      'utf8',
    ).toString('base64');
    expect(() => decodeCursor(encoded)).toThrow(InputError);
  });

  it('round-trips a cursor into parseCursorParams', () => {
    const cursor: Cursor = {
      orderFields: [{ field: 'metadata.name', order: 'asc' }],
      orderFieldValues: ['z', 'uid-9'],
      isPrevious: false,
      fullTextFilter: { term: 'svc', fields: ['metadata.name'] },
      query: { kind: 'component' },
    };
    const encoded = Buffer.from(JSON.stringify(cursor), 'utf8').toString(
      'base64',
    );
    const decoded = decodeCursor(encoded);

    expect(parseCursorParams({ credentials, cursor: decoded })).toEqual({
      cursor: decoded,
      totalItemsMode: 'exclude',
    });
  });
});
