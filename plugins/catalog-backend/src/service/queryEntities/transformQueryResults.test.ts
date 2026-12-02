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

import { ResolvedCursor } from './parseCursorParams';
import {
  QueryEntitiesListRow,
  transformQueryResults,
} from './transformQueryResults';

const entityJson = (uid: string, name: string) =>
  JSON.stringify({
    apiVersion: 'backstage.io/v1alpha1',
    kind: 'Component',
    metadata: { name, namespace: 'default', uid },
  });

function row(
  entityId: string,
  name: string,
  value?: string,
): QueryEntitiesListRow {
  return {
    entity_id: entityId,
    final_entity: entityJson(entityId, name),
    ...(value !== undefined ? { value } : {}),
  };
}

function baseCursor(overrides: Partial<ResolvedCursor> = {}): ResolvedCursor {
  return {
    orderFields: [],
    isPrevious: false,
    ...overrides,
  };
}

describe('transformQueryResults', () => {
  const sortField = { field: 'metadata.name', order: 'asc' as const };

  it('uses cursor totalItems and omits count when already known', async () => {
    const response = await transformQueryResults({
      rows: [row('uid-1', 'a')],
      countResult: [{ count: '999' }],
      cursor: baseCursor({ totalItems: 42 }),
      totalItemsMode: 'include',
      limit: 10,
      isFetchingBackwards: false,
      sortField: undefined,
    });

    expect(response.totalItems).toBe(42);
    expect(response.pageInfo).toEqual({});
    expect(response.items.entities).toHaveLength(1);
  });

  it('reads totalItems from the count query on the first page', async () => {
    const response = await transformQueryResults({
      rows: [row('uid-1', 'a')],
      countResult: [{ count: '7' }],
      cursor: baseCursor(),
      totalItemsMode: 'include',
      limit: 10,
      isFetchingBackwards: false,
      sortField: undefined,
    });

    expect(response.totalItems).toBe(7);
  });

  it('returns zero totalItems when totalItems mode is exclude', async () => {
    const response = await transformQueryResults({
      rows: [row('uid-1', 'a')],
      countResult: [{ count: '12' }],
      cursor: baseCursor(),
      totalItemsMode: 'exclude',
      limit: 10,
      isFetchingBackwards: false,
      sortField: undefined,
    });

    expect(response.totalItems).toBe(0);
  });

  it('drops the lookahead row and sets nextCursor when fetching forward', async () => {
    const rows = [
      row('uid-1', 'a', 'a'),
      row('uid-2', 'b', 'b'),
      row('uid-3', 'c', 'c'),
    ];

    const response = await transformQueryResults({
      rows,
      countResult: [{ count: '3' }],
      cursor: baseCursor({ orderFields: [sortField] }),
      totalItemsMode: 'include',
      limit: 2,
      isFetchingBackwards: false,
      sortField,
    });

    expect(response.items.entities).toHaveLength(2);
    expect(response.pageInfo.nextCursor).toMatchObject({
      orderFieldValues: ['b', 'uid-2'],
      firstSortFieldValues: ['a', 'uid-1'],
      isPrevious: false,
      totalItems: 3,
    });
    expect(response.pageInfo.prevCursor).toBeUndefined();
  });

  it('reverses backwards rows, trims, and sets prevCursor', async () => {
    const rows = [
      row('uid-3', 'c', 'c'),
      row('uid-2', 'b', 'b'),
      row('uid-1', 'a', 'a'),
    ];

    const response = await transformQueryResults({
      rows,
      countResult: undefined,
      cursor: baseCursor({
        orderFields: [sortField],
        orderFieldValues: ['c', 'uid-3'],
        firstSortFieldValues: ['d', 'uid-4'],
        isPrevious: true,
        totalItems: 4,
      }),
      totalItemsMode: 'exclude',
      limit: 2,
      isFetchingBackwards: true,
      sortField,
    });

    expect(response.items.entities).toHaveLength(2);
    expect(response.pageInfo.prevCursor).toMatchObject({
      orderFieldValues: ['a', 'uid-1'],
      firstSortFieldValues: ['d', 'uid-4'],
      isPrevious: true,
      totalItems: 4,
    });
    expect(response.pageInfo.nextCursor).toMatchObject({
      orderFieldValues: ['b', 'uid-2'],
      firstSortFieldValues: ['d', 'uid-4'],
      isPrevious: false,
      totalItems: 4,
    });
  });

  it('skips prevCursor on the first page when first row matches page start', async () => {
    const response = await transformQueryResults({
      rows: [row('uid-1', 'a', 'a')],
      countResult: [{ count: '1' }],
      cursor: baseCursor({
        orderFields: [sortField],
        firstSortFieldValues: ['a', 'uid-1'],
      }),
      totalItemsMode: 'include',
      limit: 10,
      isFetchingBackwards: false,
      sortField,
    });

    expect(response.pageInfo.prevCursor).toBeUndefined();
  });

  it('returns an empty page when limit is zero', async () => {
    const response = await transformQueryResults({
      rows: [],
      countResult: [{ count: '0' }],
      cursor: baseCursor(),
      totalItemsMode: 'include',
      limit: 0,
      isFetchingBackwards: false,
      sortField: undefined,
    });

    expect(response.items).toEqual({ type: 'raw', entities: [] });
    expect(response.pageInfo).toEqual({});
    expect(response.totalItems).toBe(0);
  });

  it('omits nextCursor when the page is an exact forward fit', async () => {
    const rows = [row('uid-1', 'a', 'a'), row('uid-2', 'b', 'b')];

    const response = await transformQueryResults({
      rows,
      countResult: [{ count: '2' }],
      cursor: baseCursor({ orderFields: [sortField] }),
      totalItemsMode: 'include',
      limit: 2,
      isFetchingBackwards: false,
      sortField,
    });

    expect(response.items.entities).toHaveLength(2);
    expect(response.pageInfo.nextCursor).toBeUndefined();
  });

  it('encodes null sort values in nextCursor', async () => {
    const rows = [
      row('uid-1', 'a', 'a'),
      row('uid-2', 'b', null as unknown as string),
      row('uid-3', 'c', 'c'),
    ];

    const response = await transformQueryResults({
      rows,
      countResult: [{ count: '3' }],
      cursor: baseCursor({ orderFields: [sortField] }),
      totalItemsMode: 'include',
      limit: 2,
      isFetchingBackwards: false,
      sortField,
    });

    expect(response.pageInfo.nextCursor?.orderFieldValues).toEqual([
      null,
      'uid-2',
    ]);
  });

  it('applies a fields projection transform to each entity', async () => {
    const response = await transformQueryResults({
      rows: [row('uid-1', 'a', 'a')],
      countResult: [{ count: '1' }],
      cursor: baseCursor(),
      totalItemsMode: 'include',
      limit: 10,
      isFetchingBackwards: false,
      sortField: undefined,
      fields: entity => ({
        ...entity,
        metadata: { ...entity.metadata, description: 'projected' },
      }),
    });

    const parsed = JSON.parse(response.items.entities[0]!);
    expect(parsed.metadata.description).toBe('projected');
    expect(parsed.metadata.uid).toBe('uid-1');
  });
});
