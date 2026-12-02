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
import knexFactory from 'knex';
import { IN_SUBQUERY_MIN_VALUES } from '../request/longInLists';
import { ResolvedCursor } from './parseCursorParams';
import { applyEntityOrdering, invertOrder } from './applyEntityOrdering';

function ownedByGroups(length: number): FilterPredicate {
  return {
    'relations.ownedBy': {
      $in: Array.from({ length }, (_, i) => `group:default/team-${i}`),
    },
  };
}

function baseCursor(overrides: Partial<ResolvedCursor> = {}): ResolvedCursor {
  return {
    orderFields: [],
    isPrevious: false,
    ...overrides,
  };
}

describe('invertOrder', () => {
  it.each([
    ['asc', 'desc'],
    ['desc', 'asc'],
  ] as const)('flips %s to %s', (input, expected) => {
    expect(invertOrder(input)).toBe(expected);
  });
});

describe('applyEntityOrdering', () => {
  const sortField = { field: 'metadata.name', order: 'asc' as const };

  it('orders forward ascending by sort value and entity_id', () => {
    const database = knexFactory({ client: 'better-sqlite3' });
    const dbQuery = database.from('filtered').select('*');

    const { isFetchingBackwards } = applyEntityOrdering(dbQuery, {
      cursor: baseCursor(),
      sortField,
      combinedFilter: undefined,
      limit: 50,
      database,
    });

    expect(isFetchingBackwards).toBe(false);
    const compiled = dbQuery.toSQL();
    expect(compiled.sql.toLowerCase()).toMatch(/order by/);
    expect(compiled.sql.toLowerCase()).toContain('asc');
  });

  it('orders forward descending', () => {
    const database = knexFactory({ client: 'better-sqlite3' });
    const dbQuery = database.from('filtered').select('*');

    applyEntityOrdering(dbQuery, {
      cursor: baseCursor(),
      sortField: { field: 'metadata.name', order: 'desc' },
      combinedFilter: undefined,
      limit: 50,
      database,
    });

    const orderClause = dbQuery.toSQL().sql.toLowerCase();
    expect(orderClause).toContain('desc');
  });

  it('applies backward pagination seek and sets isFetchingBackwards', () => {
    const database = knexFactory({ client: 'better-sqlite3' });
    const dbQuery = database.from('filtered').select('*');

    const { isFetchingBackwards } = applyEntityOrdering(dbQuery, {
      cursor: baseCursor({
        isPrevious: true,
        orderFieldValues: ['entity-a'],
      }),
      sortField: undefined,
      combinedFilter: undefined,
      limit: 10,
      database,
    });

    expect(isFetchingBackwards).toBe(true);
    const { sql, bindings } = dbQuery.toSQL();
    expect(sql).toMatch(/entity_id/i);
    expect(bindings).toContain('entity-a');
    expect(sql).toMatch(/</);
  });

  it('applies two-value keyset seek for forward ascending', () => {
    const database = knexFactory({ client: 'better-sqlite3' });
    const dbQuery = database.from('filtered').select('*');

    applyEntityOrdering(dbQuery, {
      cursor: baseCursor({
        orderFieldValues: ['sort-val', 'entity-b'],
      }),
      sortField,
      combinedFilter: undefined,
      limit: 10,
      database,
    });

    const { bindings } = dbQuery.toSQL();
    expect(bindings).toEqual(
      expect.arrayContaining(['sort-val', 'sort-val', 'entity-b', 'entity-b']),
    );
  });

  it('uses inverted operators for backward pagination with descending sort', () => {
    const database = knexFactory({ client: 'better-sqlite3' });
    const dbQuery = database.from('filtered').select('*');

    const { isFetchingBackwards } = applyEntityOrdering(dbQuery, {
      cursor: baseCursor({
        isPrevious: true,
        orderFieldValues: ['n', 'uid-1'],
      }),
      sortField: { field: 'metadata.name', order: 'desc' },
      combinedFilter: undefined,
      limit: 10,
      database,
    });

    expect(isFetchingBackwards).toBe(true);
    const { sql } = dbQuery.toSQL();
    expect(sql).toMatch(/>/);
    expect(sql.toLowerCase()).toContain('asc');
  });

  it('skips cursor-seek when orderFieldValues are absent', () => {
    const database = knexFactory({ client: 'better-sqlite3' });
    const dbQuery = database.from('filtered').select('*');

    applyEntityOrdering(dbQuery, {
      cursor: baseCursor(),
      sortField: undefined,
      combinedFilter: undefined,
      limit: 5,
      database,
    });

    const after = dbQuery.toSQL();
    expect(after.sql).toMatch(/limit/i);
    expect(after.bindings).toContain(6);
  });

  it('fetches limit+1 rows when moving forward', () => {
    const database = knexFactory({ client: 'better-sqlite3' });
    const dbQuery = database.from('filtered').select('*');

    applyEntityOrdering(dbQuery, {
      cursor: baseCursor(),
      sortField: undefined,
      combinedFilter: undefined,
      limit: 25,
      database,
    });

    expect(dbQuery.toSQL().bindings).toContain(26);
  });

  it('uses PostgreSQL text-cast sort expression when sortsAfterMatching applies', () => {
    const database = knexFactory({ client: 'pg' });
    const dbQuery = database.from('filtered').select('*');

    applyEntityOrdering(dbQuery, {
      cursor: baseCursor(),
      sortField,
      combinedFilter: ownedByGroups(IN_SUBQUERY_MIN_VALUES),
      limit: 50,
      database,
    });

    const { sql } = dbQuery.toSQL();
    expect(sql).toContain(`("filtered"."value" || '')`);
  });

  it('throws on unexpected orderFieldValues length', () => {
    const database = knexFactory({ client: 'better-sqlite3' });
    const dbQuery = database.from('filtered').select('*');

    expect(() =>
      applyEntityOrdering(dbQuery, {
        cursor: baseCursor({
          orderFieldValues: ['a', 'b', 'c'],
        }),
        sortField,
        combinedFilter: undefined,
        limit: 10,
        database,
      }),
    ).toThrow(InputError);
  });

  it('throws when two-value seek lacks a sort field', () => {
    const database = knexFactory({ client: 'better-sqlite3' });
    const dbQuery = database.from('filtered').select('*');

    expect(() =>
      applyEntityOrdering(dbQuery, {
        cursor: baseCursor({
          orderFieldValues: ['a', 'b'],
        }),
        sortField: undefined,
        combinedFilter: undefined,
        limit: 10,
        database,
      }),
    ).toThrow(InputError);
  });

  it('keyset-seeks with a null sort column value', () => {
    const database = knexFactory({ client: 'better-sqlite3' });
    const dbQuery = database.from('filtered').select('*');

    applyEntityOrdering(dbQuery, {
      cursor: baseCursor({
        orderFieldValues: [null, 'uid-null-sort'],
      }),
      sortField,
      combinedFilter: undefined,
      limit: 10,
      database,
    });

    const { bindings } = dbQuery.toSQL();
    expect(bindings).toEqual(
      expect.arrayContaining([null, null, 'uid-null-sort', 'uid-null-sort']),
    );
  });

  it('orders only by entity_id when orderFields are empty and no sort field is set', () => {
    const database = knexFactory({ client: 'better-sqlite3' });
    const dbQuery = database.from('filtered').select('*');

    applyEntityOrdering(dbQuery, {
      cursor: baseCursor({ orderFields: [] }),
      sortField: undefined,
      combinedFilter: undefined,
      limit: 5,
      database,
    });

    const compiled = dbQuery.toSQL();
    expect(compiled.sql.toLowerCase()).toMatch(/order by.*entity_id/i);
    expect(compiled.bindings).toContain(6);
  });
});
