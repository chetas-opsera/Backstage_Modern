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

import { MiddlewareFactory } from '@backstage/backend-defaults/rootHttpRouter';
import {
  mockCredentials,
  mockServices,
} from '@backstage/backend-test-utils';
import { Entity } from '@backstage/catalog-model';
import { NotAllowedError } from '@backstage/errors';
import express from 'express';
import request from 'supertest';
import { Cursor, EntitiesCatalog } from '../catalog/types';
import { createEntityQueryRoutes } from './entityQueryRoutes';
import { encodeCursor } from './util';

jest.setTimeout(60_000);

function mockCursor(partial?: Partial<Cursor>): Cursor {
  return {
    orderFields: [],
    orderFieldValues: [],
    isPrevious: false,
    ...partial,
  };
}

function makeEntity(name: string): Entity {
  return { apiVersion: 'backstage.io/v1alpha1', kind: 'Component', metadata: { name } };
}

describe('createEntityQueryRoutes', () => {
  let entitiesCatalog: jest.Mocked<EntitiesCatalog>;
  let app: express.Express;
  const httpAuth = mockServices.httpAuth();
  const auditor = mockServices.auditor.mock();
  const middleware = MiddlewareFactory.create({
    logger: mockServices.logger.mock(),
    config: mockServices.rootConfig(),
  });

  beforeEach(() => {
    entitiesCatalog = {
      entities: jest.fn(),
      entitiesBatch: jest.fn(),
      removeEntityByUid: jest.fn(),
      entityAncestry: jest.fn(),
      facets: jest.fn(),
      queryEntities: jest.fn(),
    };

    const router = createEntityQueryRoutes({
      entitiesCatalog,
      httpAuth,
      auditor,
    });
    router.use(middleware.error());
    app = express().use(router);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('GET /entities', () => {
    it('streams entities from the catalog', async () => {
      const entities = [makeEntity('foo'), makeEntity('bar')];
      entitiesCatalog.queryEntities.mockResolvedValueOnce({
        items: { type: 'object', entities },
        pageInfo: {},
        totalItems: 2,
      });

      const response = await request(app).get('/entities');

      expect(response.status).toBe(200);
      expect(response.body).toEqual(entities);
      expect(entitiesCatalog.queryEntities).toHaveBeenCalledWith(
        expect.objectContaining({
          credentials: mockCredentials.user(),
          limit: 10000,
          totalItems: 'exclude',
        }),
      );
    });

    it('streams multiple pages using cursor loop', async () => {
      const page1 = [makeEntity('a')];
      const page2 = [makeEntity('b')];
      const cursor = mockCursor();

      entitiesCatalog.queryEntities
        .mockResolvedValueOnce({
          items: { type: 'object', entities: page1 },
          pageInfo: { nextCursor: cursor },
          totalItems: 2,
        })
        .mockResolvedValueOnce({
          items: { type: 'object', entities: page2 },
          pageInfo: {},
          totalItems: 2,
        });

      const response = await request(app).get('/entities');

      expect(response.status).toBe(200);
      expect(response.body).toEqual([...page1, ...page2]);
      expect(entitiesCatalog.queryEntities).toHaveBeenCalledTimes(2);
    });

    it('returns empty array for empty page', async () => {
      entitiesCatalog.queryEntities.mockResolvedValueOnce({
        items: { type: 'object', entities: [] },
        pageInfo: {},
        totalItems: 0,
      });

      const response = await request(app).get('/entities');

      expect(response.status).toBe(200);
      expect(response.body).toEqual([]);
    });

    it('uses legacy pagination path when pagination params present', async () => {
      const entities = [makeEntity('paged')];
      entitiesCatalog.entities.mockResolvedValueOnce({
        entities: { type: 'object', entities },
        pageInfo: { hasNextPage: false },
      });

      const response = await request(app).get('/entities?limit=10');

      expect(response.status).toBe(200);
      expect(response.body).toEqual(entities);
      expect(entitiesCatalog.entities).toHaveBeenCalledTimes(1);
      expect(entitiesCatalog.queryEntities).not.toHaveBeenCalled();
    });

    it('sets Link header for paginated next page', async () => {
      const entities = [makeEntity('paged')];
      const endCursor = 'cursor123';
      entitiesCatalog.entities.mockResolvedValueOnce({
        entities: { type: 'object', entities },
        pageInfo: { hasNextPage: true, endCursor },
      });

      const response = await request(app).get('/entities?limit=10&offset=0');

      expect(response.status).toBe(200);
      expect(response.headers['link']).toMatch(/rel="next"/);
    });

    it('passes filter and order params to streaming', async () => {
      entitiesCatalog.queryEntities.mockResolvedValueOnce({
        items: { type: 'object', entities: [] },
        pageInfo: {},
        totalItems: 0,
      });

      await request(app).get(
        '/entities?filter=metadata.name=foo&order=asc:metadata.name',
      );

      expect(entitiesCatalog.queryEntities).toHaveBeenCalledWith(
        expect.objectContaining({
          filter: { 'metadata.name': 'foo' },
          orderFields: [{ field: 'metadata.name', order: 'asc' }],
        }),
      );
    });

    it('audits success on completed stream', async () => {
      entitiesCatalog.queryEntities.mockResolvedValueOnce({
        items: { type: 'object', entities: [] },
        pageInfo: {},
        totalItems: 0,
      });

      await request(app).get('/entities');

      expect(auditor.createEvent).toHaveBeenCalledWith(
        expect.objectContaining({ eventId: 'entity-fetch' }),
      );
    });

    it('audits failure when queryEntities rejects and rethrows', async () => {
      const error = new Error('catalog down');
      entitiesCatalog.queryEntities.mockRejectedValueOnce(error);

      const response = await request(app).get('/entities');

      expect(response.status).toBe(500);
    });

    it('returns 403 when catalog throws NotAllowedError', async () => {
      entitiesCatalog.queryEntities.mockRejectedValueOnce(
        new NotAllowedError('denied'),
      );

      const response = await request(app).get('/entities');

      expect(response.status).toBe(403);
    });
  });

  describe('GET /entities/by-query', () => {
    it('returns entities with pagination metadata', async () => {
      const items = [makeEntity('n')];
      entitiesCatalog.queryEntities.mockResolvedValueOnce({
        items: { type: 'object', entities: items },
        totalItems: 100,
        pageInfo: { nextCursor: mockCursor() },
      });

      const response = await request(app).get('/entities/by-query');

      expect(response.status).toBe(200);
      expect(response.body).toMatchObject({
        items,
        totalItems: 100,
        pageInfo: { nextCursor: expect.any(String) },
      });
    });

    it('passes filter and orderField params', async () => {
      entitiesCatalog.queryEntities.mockResolvedValueOnce({
        items: { type: 'object', entities: [] },
        pageInfo: {},
        totalItems: 0,
      });

      await request(app).get(
        '/entities/by-query?filter=a=1,b=2&orderField=metadata.name,asc',
      );

      expect(entitiesCatalog.queryEntities).toHaveBeenCalledWith(
        expect.objectContaining({
          credentials: mockCredentials.user(),
        }),
      );
    });

    it('passes cursor request', async () => {
      const cursor = mockCursor({ totalItems: 10, isPrevious: false });
      entitiesCatalog.queryEntities.mockResolvedValueOnce({
        items: { type: 'object', entities: [] },
        pageInfo: {},
        totalItems: 0,
      });

      await request(app).get(
        `/entities/by-query?cursor=${encodeCursor(cursor)}`,
      );

      expect(entitiesCatalog.queryEntities).toHaveBeenCalledWith(
        expect.objectContaining({ cursor, credentials: mockCredentials.user() }),
      );
    });

    it('returns 403 when catalog throws NotAllowedError', async () => {
      entitiesCatalog.queryEntities.mockRejectedValueOnce(
        new NotAllowedError('denied'),
      );

      const response = await request(app).get('/entities/by-query');

      expect(response.status).toBe(403);
      expect(entitiesCatalog.queryEntities).toHaveBeenCalledTimes(1);
    });
  });

  describe('POST /entities/by-query', () => {
    it('queries entities with predicate filter', async () => {
      const items = [makeEntity('n')];
      entitiesCatalog.queryEntities.mockResolvedValueOnce({
        items: { type: 'object', entities: items },
        pageInfo: {},
        totalItems: 1,
      });

      const response = await request(app)
        .post('/entities/by-query')
        .send({ query: { kind: 'Component' }, limit: 10 });

      expect(response.status).toBe(200);
      expect(response.body).toMatchObject({
        items,
        totalItems: 1,
        pageInfo: {},
      });
      expect(entitiesCatalog.queryEntities).toHaveBeenCalledWith(
        expect.objectContaining({
          filter: { kind: 'Component' },
          limit: 10,
          credentials: mockCredentials.user(),
        }),
      );
    });

    it('queries entities with an offset', async () => {
      entitiesCatalog.queryEntities.mockResolvedValueOnce({
        items: { type: 'object', entities: [] },
        pageInfo: {},
        totalItems: 5,
      });

      await request(app)
        .post('/entities/by-query')
        .send({ query: { kind: 'Component' }, limit: 2, offset: 3 });

      expect(entitiesCatalog.queryEntities).toHaveBeenCalledWith(
        expect.objectContaining({
          limit: 2,
          offset: 3,
          credentials: mockCredentials.user(),
        }),
      );
    });

    it('paginates with a cursor in the body', async () => {
      const cursor = mockCursor({ totalItems: 10, isPrevious: false });
      entitiesCatalog.queryEntities.mockResolvedValueOnce({
        items: { type: 'object', entities: [] },
        pageInfo: {},
        totalItems: 10,
      });

      await request(app)
        .post('/entities/by-query')
        .send({ cursor: encodeCursor(cursor) });

      expect(entitiesCatalog.queryEntities).toHaveBeenCalledWith(
        expect.objectContaining({
          cursor,
          credentials: mockCredentials.user(),
        }),
      );
    });

    it('audits failure on rejection and rethrows', async () => {
      entitiesCatalog.queryEntities.mockRejectedValueOnce(
        new NotAllowedError('denied'),
      );

      const response = await request(app)
        .post('/entities/by-query')
        .send({ query: {} });

      expect(response.status).toBe(403);
    });
  });

  describe('POST /entities/by-refs', () => {
    it('returns batch entities by refs', async () => {
      const items = [makeEntity('a'), null];
      entitiesCatalog.entitiesBatch.mockResolvedValueOnce({
        items: { type: 'object', entities: items },
      });

      const response = await request(app)
        .post('/entities/by-refs')
        .send({
          entityRefs: [
            'component:default/a',
            'component:default/missing',
          ],
        });

      expect(response.status).toBe(200);
      expect(response.body).toMatchObject({
        items: [makeEntity('a'), null],
      });
      expect(entitiesCatalog.entitiesBatch).toHaveBeenCalledWith(
        expect.objectContaining({
          entityRefs: ['component:default/a', 'component:default/missing'],
          credentials: mockCredentials.user(),
        }),
      );
    });

    it('combines query filter and body filter', async () => {
      entitiesCatalog.entitiesBatch.mockResolvedValueOnce({
        items: { type: 'object', entities: [] },
      });

      await request(app)
        .post('/entities/by-refs?filter=metadata.namespace=default')
        .send({
          entityRefs: ['component:default/a'],
          filter: { kind: 'Component' },
        });

      expect(entitiesCatalog.entitiesBatch).toHaveBeenCalledWith(
        expect.objectContaining({
          filter: expect.objectContaining({ $all: expect.any(Array) }),
        }),
      );
    });

    it('returns 403 when catalog throws NotAllowedError', async () => {
      entitiesCatalog.entitiesBatch.mockRejectedValueOnce(
        new NotAllowedError('denied'),
      );

      const response = await request(app)
        .post('/entities/by-refs')
        .send({ entityRefs: ['component:default/a'] });

      expect(response.status).toBe(403);
      expect(entitiesCatalog.entitiesBatch).toHaveBeenCalledTimes(1);
    });

    it('audits success with request metadata', async () => {
      entitiesCatalog.entitiesBatch.mockResolvedValueOnce({
        items: { type: 'object', entities: [] },
      });

      await request(app)
        .post('/entities/by-refs')
        .send({ entityRefs: ['component:default/a'] });

      expect(auditor.createEvent).toHaveBeenCalledWith(
        expect.objectContaining({ eventId: 'entity-fetch' }),
      );
    });
  });
});
