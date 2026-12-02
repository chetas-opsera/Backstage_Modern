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
import { IN_SUBQUERY_MIN_VALUES } from '../request/longInLists';
import { applyEntityFilters } from './applyEntityFilters';

describe('applyEntityFilters', () => {
  let knex: Knex;

  beforeAll(() => {
    knex = knexFactory({ client: 'better-sqlite3', connection: ':memory:' });
  });

  afterAll(async () => {
    await knex.destroy();
  });

  function baseQuery() {
    return knex('final_entities').select('*');
  }

  it('is a no-op when there is no filter and no full-text term', () => {
    const q = baseQuery();
    const before = q.toSQL();
    applyEntityFilters(q, {
      combinedFilter: undefined,
      normalizedFullTextFilterTerm: undefined,
      textFilterFields: ['metadata.name'],
      sortKey: undefined,
      sortField: undefined,
      limit: 50,
      knex,
    });
    const after = q.toSQL();
    expect(after.sql).toEqual(before.sql);
    expect(after.bindings).toEqual(before.bindings);
  });

  it('applies a simple equality FilterPredicate as a WHERE clause', () => {
    const q = baseQuery();
    applyEntityFilters(q, {
      combinedFilter: { kind: 'component' },
      normalizedFullTextFilterTerm: undefined,
      textFilterFields: ['metadata.name'],
      sortKey: undefined,
      sortField: undefined,
      limit: 50,
      knex,
    });
    const sql = q.toSQL().sql.toLowerCase();
    expect(sql).toContain('where');
  });

  it('applies nested $all/$any/$not predicates without throwing', () => {
    const q = baseQuery();
    expect(() =>
      applyEntityFilters(q, {
        combinedFilter: {
          $all: [
            { kind: 'component' },
            {
              $any: [
                { 'metadata.namespace': 'default' },
                { $not: { 'metadata.name': 'skip' } },
              ],
            },
          ],
        },
        normalizedFullTextFilterTerm: undefined,
        textFilterFields: ['metadata.name'],
        sortKey: undefined,
        sortField: undefined,
        limit: 50,
        knex,
      }),
    ).not.toThrow();
    expect(q.toSQL().sql.toLowerCase()).toContain('where');
  });

  it('applies full-text search via a parameterized LIKE subquery', () => {
    const q = baseQuery();
    applyEntityFilters(q, {
      combinedFilter: undefined,
      normalizedFullTextFilterTerm: "foo%_'",
      textFilterFields: ['metadata.name', 'metadata.title'],
      sortKey: undefined,
      sortField: undefined,
      limit: 50,
      knex,
    });
    const { sql, bindings } = q.toSQL();
    expect(sql.toLowerCase()).toContain('like');
    // Term is lowercased and wrapped with %; Knex parameterizes bindings.
    expect(bindings).toContain("%foo%_'%");
  });

  it('uses the searchInScope fast-path when sort field matches the only text field', () => {
    const q = baseQuery();
    applyEntityFilters(q, {
      combinedFilter: undefined,
      normalizedFullTextFilterTerm: 'widget',
      textFilterFields: ['metadata.name'],
      sortKey: 'metadata.name',
      sortField: { field: 'metadata.name', order: 'asc' },
      limit: 50,
      knex,
      searchInScope: true,
    });
    const { sql, bindings } = q.toSQL();
    expect(sql.toLowerCase()).toContain('search.value like');
    expect(bindings).toContain('%widget%');
  });

  it('uses the per-row filter path on SQLite even when asSet is true', () => {
    const q = baseQuery();
    applyEntityFilters(q, {
      combinedFilter: {
        $any: [
          { kind: { $in: Array.from({ length: 50 }, (_, i) => `k${i}`) } },
        ],
      },
      normalizedFullTextFilterTerm: undefined,
      textFilterFields: ['metadata.name'],
      sortKey: undefined,
      sortField: undefined,
      limit: 50,
      knex,
      asSet: true,
    });
    // SQLite client is not 'pg', so set-filter path must not throw and
    // still produce a WHERE clause via applyEntityFilterToQuery.
    expect(q.toSQL().sql.toLowerCase()).toContain('where');
  });

  it('skips full-text filtering when the normalized term is empty', () => {
    const q = baseQuery();
    const before = q.toSQL();
    applyEntityFilters(q, {
      combinedFilter: undefined,
      normalizedFullTextFilterTerm: '',
      textFilterFields: ['metadata.name'],
      sortKey: undefined,
      sortField: undefined,
      limit: 50,
      knex,
    });
    const after = q.toSQL();
    expect(after.sql).toEqual(before.sql);
    expect(after.bindings).toEqual(before.bindings);
  });

  it('applies a three-level nested predicate', () => {
    const q = baseQuery();
    applyEntityFilters(q, {
      combinedFilter: {
        $all: [
          { kind: 'component' },
          {
            $any: [
              {
                $all: [
                  { 'metadata.namespace': 'default' },
                  { 'spec.type': 'service' },
                ],
              },
              { 'metadata.name': 'fallback' },
            ],
          },
        ],
      },
      normalizedFullTextFilterTerm: undefined,
      textFilterFields: ['metadata.name'],
      sortKey: undefined,
      sortField: undefined,
      limit: 50,
      knex,
    });
    expect(q.toSQL().sql.toLowerCase()).toContain('where');
  });

  it('uses PostgreSQL set-based filters for full-set count queries', () => {
    const pgKnex = knexFactory({ client: 'pg' });
    const q = pgKnex('final_entities').select('*');
    applyEntityFilters(q, {
      combinedFilter: {
        $any: [{ kind: 'api' }, { 'spec.type': 'service' }],
      },
      normalizedFullTextFilterTerm: undefined,
      textFilterFields: ['metadata.name'],
      sortKey: undefined,
      sortField: undefined,
      limit: 50,
      knex: pgKnex,
      asSet: true,
    });
    const sql = q.toSQL().sql.toLowerCase();
    expect(sql).toMatch(/union|fset/);
  });

  it('hashes long $in lists on PostgreSQL list queries', () => {
    const pgKnex = knexFactory({ client: 'pg' });
    const q = pgKnex('final_entities').select('*');
    applyEntityFilters(q, {
      combinedFilter: {
        'relations.ownedBy': {
          $in: Array.from(
            { length: IN_SUBQUERY_MIN_VALUES },
            (_, i) => `group:default/team-${i}`,
          ),
        },
      },
      normalizedFullTextFilterTerm: undefined,
      textFilterFields: ['metadata.name'],
      sortKey: undefined,
      sortField: undefined,
      limit: 50,
      knex: pgKnex,
    });
    expect(q.toSQL().sql).toContain('= ANY(?::text[])');
  });
});
