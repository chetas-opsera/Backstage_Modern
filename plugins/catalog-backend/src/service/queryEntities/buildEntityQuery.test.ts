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

import knexFactory, { Knex } from 'knex';
import { buildEntityQuery } from './buildEntityQuery';

describe('buildEntityQuery', () => {
  let knex: Knex;

  beforeAll(() => {
    knex = knexFactory({ client: 'better-sqlite3', connection: ':memory:' });
  });

  afterAll(async () => {
    await knex.destroy();
  });

  function emptyFilterOptions() {
    return {
      combinedFilter: undefined,
      normalizedFullTextFilterTerm: undefined,
      textFilterFields: ['metadata.name'],
      sortKey: undefined as string | undefined,
      limit: 50,
      knex,
      database: knex,
    };
  }

  it('builds a CTE selecting all final_entities when there is no sort field', () => {
    const { dbQuery, countQuery } = buildEntityQuery(knex, {
      ...emptyFilterOptions(),
      sortField: undefined,
      shouldComputeTotalItems: true,
    });

    const listSql = dbQuery.toSQL().sql.toLowerCase();
    expect(listSql).toContain('with');
    expect(listSql).toContain('filtered');
    expect(listSql).toContain('final_entities');

    expect(countQuery).toBeDefined();
    const countSql = countQuery!.toSQL().sql.toLowerCase();
    expect(countSql).toContain('count');
    expect(countSql).toContain('final_entities');
  });

  it('inner-joins search when a sort field is set and aligns count via whereExists', () => {
    const { dbQuery, countQuery } = buildEntityQuery(knex, {
      ...emptyFilterOptions(),
      sortField: { field: 'metadata.name', order: 'asc' },
      sortKey: 'metadata.name',
      shouldComputeTotalItems: true,
    });

    const listSql = dbQuery.toSQL().sql.toLowerCase();
    expect(listSql).toContain('search');
    expect(listSql).toContain('filtered');

    expect(countQuery).toBeDefined();
    const countSql = countQuery!.toSQL().sql.toLowerCase();
    expect(countSql).toMatch(/exists|search/);
  });

  it('applies filters to both list and count queries', () => {
    const { dbQuery, countQuery } = buildEntityQuery(knex, {
      ...emptyFilterOptions(),
      combinedFilter: { kind: 'component' },
      sortField: undefined,
      shouldComputeTotalItems: true,
    });

    expect(dbQuery.toSQL().sql.toLowerCase()).toContain('where');
    expect(countQuery!.toSQL().sql.toLowerCase()).toContain('where');
  });

  it('omits the count query when shouldComputeTotalItems is false', () => {
    const { countQuery } = buildEntityQuery(knex, {
      ...emptyFilterOptions(),
      sortField: undefined,
      shouldComputeTotalItems: false,
    });
    expect(countQuery).toBeUndefined();
  });

  it('applies full-text filter to the empty-filter CTE path', () => {
    const { dbQuery } = buildEntityQuery(knex, {
      ...emptyFilterOptions(),
      normalizedFullTextFilterTerm: 'service',
      sortField: undefined,
      shouldComputeTotalItems: false,
    });
    const { sql, bindings } = dbQuery.toSQL();
    expect(sql.toLowerCase()).toContain('like');
    expect(bindings).toContain('%service%');
  });

  it('applies combined entity filter and full-text search to list and count', () => {
    const { dbQuery, countQuery } = buildEntityQuery(knex, {
      ...emptyFilterOptions(),
      combinedFilter: { kind: 'component' },
      normalizedFullTextFilterTerm: 'payments',
      sortField: undefined,
      shouldComputeTotalItems: true,
    });

    const listSql = dbQuery.toSQL().sql.toLowerCase();
    expect(listSql).toContain('where');
    expect(listSql).toContain('like');
    expect(dbQuery.toSQL().bindings).toContain('%payments%');

    const countSql = countQuery!.toSQL().sql.toLowerCase();
    expect(countSql).toContain('where');
    expect(countSql).toContain('like');
  });

  it('aligns count with sortable entities via whereExists instead of list inner join', () => {
    const { dbQuery, countQuery } = buildEntityQuery(knex, {
      ...emptyFilterOptions(),
      sortField: { field: 'metadata.name', order: 'asc' },
      sortKey: 'metadata.name',
      shouldComputeTotalItems: true,
    });

    expect(dbQuery.toSQL().sql.toLowerCase()).toContain('inner join');
    const countSql = countQuery!.toSQL().sql.toLowerCase();
    expect(countSql).not.toContain('with');
    expect(countSql).toMatch(/exists|search/);
    expect(countSql).toContain('count');
  });
});
