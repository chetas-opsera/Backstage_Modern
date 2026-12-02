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

/**
 * Manual performance harness for WO-032 (not part of the default CI suite).
 *
 * Run:
 *   CI=1 yarn test plugins/catalog-backend/src/service/__benchmarks__/queryEntities.bench.ts --watchAll=false
 *
 * Prefers SQLITE_3 when containers are unavailable. Postgres/MySQL require Docker
 * (set WO032_DB_IDS=POSTGRES_18,MYSQL_8,SQLITE_3).
 */

import { performance } from 'node:perf_hooks';
import { randomUUID as uuid } from 'node:crypto';
import { Knex } from 'knex';
import { Entity, stringifyEntityRef } from '@backstage/catalog-model';
import {
  TestDatabases,
  mockCredentials,
  mockServices,
} from '@backstage/backend-test-utils';
import { applyDatabaseMigrations } from '../../database/migrations';
import {
  DbFinalEntitiesRow,
  DbRefreshStateRow,
  DbSearchRow,
} from '../../database/tables';
import { buildEntitySearch } from '../../database/operations/stitcher/buildEntitySearch';
import { DefaultEntitiesCatalog } from '../DefaultEntitiesCatalog';

jest.setTimeout(300_000);

const ENTITY_COUNT = Number(process.env.WO032_ENTITY_COUNT ?? 1000);
const WARMUP = 10;
const SAMPLES = Number(process.env.WO032_SAMPLES ?? 100);
const KINDS = [
  'Component',
  'API',
  'System',
  'Resource',
  'User',
  'Group',
] as const;

function percentile(sorted: number[], p: number): number {
  if (sorted.length === 0) {
    return NaN;
  }
  const idx = Math.min(
    sorted.length - 1,
    Math.max(0, Math.ceil((p / 100) * sorted.length) - 1),
  );
  return sorted[idx];
}

function summarize(samples: number[]) {
  const sorted = [...samples].sort((a, b) => a - b);
  return {
    p50: percentile(sorted, 50),
    p95: percentile(sorted, 95),
    p99: percentile(sorted, 99),
  };
}

const databases = TestDatabases.create({
  ids: process.env.WO032_DB_IDS
    ? (process.env.WO032_DB_IDS.split(',') as any)
    : (['SQLITE_3'] as const),
});

const runBench = process.env.WO032_RUN === '1';

(runBench ? describe : describe.skip).each(databases.eachSupportedId())(
  'WO-032 queryEntities bench (%p)',
  databaseId => {
    let knex: Knex;
    let catalog: DefaultEntitiesCatalog;

    async function seedEntity(index: number) {
      const kind = KINDS[index % KINDS.length];
      const entity: Entity = {
        apiVersion: 'backstage.io/v1alpha1',
        kind,
        metadata: {
          name: `bench-entity-${index}`,
          namespace: 'default',
          uid: uuid(),
          labels: { bench: 'wo032' },
          annotations: { 'backstage.io/managed-by-location': 'url:bench' },
        },
        spec: { type: 'service' },
      };
      const id = entity.metadata.uid!;
      const entityRef = stringifyEntityRef(entity);
      const entityJson = JSON.stringify(entity);

      await knex<DbRefreshStateRow>('refresh_state').insert({
        entity_id: id,
        entity_ref: entityRef,
        unprocessed_entity: entityJson,
        errors: '[]',
        next_update_at: '2031-01-01 23:00:00',
        last_discovery_at: '2021-04-01 13:37:00',
      });
      await knex<DbFinalEntitiesRow>('final_entities').insert({
        entity_id: id,
        entity_ref: entityRef,
        final_entity: entityJson,
        hash: 'bench',
      });
      const search = await buildEntitySearch(id, entity);
      await knex<DbSearchRow>('search').insert(search);
    }

    beforeAll(async () => {
      knex = await databases.init(databaseId);
      await applyDatabaseMigrations(knex);
      catalog = new DefaultEntitiesCatalog({
        database: knex,
        logger: mockServices.logger.mock(),
      });

      for (let i = 0; i < ENTITY_COUNT; i++) {
        await seedEntity(i);
      }
    });

    async function measure(
      name: string,
      fn: () => Promise<unknown>,
    ): Promise<void> {
      for (let i = 0; i < WARMUP; i++) {
        await fn();
      }
      const samples: number[] = [];
      for (let i = 0; i < SAMPLES; i++) {
        const t0 = performance.now();
        await fn();
        samples.push(performance.now() - t0);
      }
      const stats = summarize(samples);
      // eslint-disable-next-line no-console
      console.log(
        JSON.stringify({
          databaseId,
          pattern: name,
          n: ENTITY_COUNT,
          ...stats,
        }),
      );
      expect(stats.p50).toBeGreaterThan(0);
    }

    it('runs the six query patterns', async () => {
      const credentials = mockCredentials.none();

      await measure('unfiltered-first-page', () =>
        catalog.queryEntities({ limit: 20, credentials }),
      );

      await measure('filtered-kind-component', () =>
        catalog.queryEntities({
          limit: 20,
          filter: { kind: 'component' },
          credentials,
        }),
      );

      await measure('full-text-search', () =>
        catalog.queryEntities({
          limit: 20,
          fullTextFilter: { term: 'bench-entity-1' },
          credentials,
        }),
      );

      await measure('order-metadata-name', () =>
        catalog.queryEntities({
          limit: 20,
          orderFields: [{ field: 'metadata.name', order: 'asc' }],
          credentials,
        }),
      );

      const first = await catalog.queryEntities({ limit: 20, credentials });
      const cursor = first.pageInfo.nextCursor;
      expect(cursor).toBeTruthy();

      await measure('forward-cursor', () =>
        catalog.queryEntities({ cursor: cursor!, credentials }),
      );

      const forward = await catalog.queryEntities({
        cursor: cursor!,
        credentials,
      });
      const prev = forward.pageInfo.prevCursor;
      if (prev) {
        await measure('backward-cursor', () =>
          catalog.queryEntities({ cursor: prev, credentials }),
        );
      }
    });
  },
);
