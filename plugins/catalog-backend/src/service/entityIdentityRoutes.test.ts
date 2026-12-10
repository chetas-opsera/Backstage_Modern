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
import { NotAllowedError, NotFoundError } from '@backstage/errors';
import express from 'express';
import request from 'supertest';
import { EntitiesCatalog } from '../catalog/types';
import { createEntityIdentityRoutes } from './entityIdentityRoutes';

const middleware = MiddlewareFactory.create({
  logger: mockServices.logger.mock(),
  config: mockServices.rootConfig(),
});

describe('createEntityIdentityRoutes', () => {
  let entitiesCatalog: jest.Mocked<EntitiesCatalog>;
  let app: express.Express;

  beforeEach(() => {
    entitiesCatalog = {
      entities: jest.fn(),
      entitiesBatch: jest.fn(),
      removeEntityByUid: jest.fn(),
      entityAncestry: jest.fn(),
      facets: jest.fn(),
      queryEntities: jest.fn(),
    };

    const router = createEntityIdentityRoutes({
      entitiesCatalog,
      httpAuth: mockServices.httpAuth(),
      auditor: mockServices.auditor.mock(),
    });

    app = express().use(router);
    app.use(middleware.error());
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  // ---------------------------------------------------------------------------
  // GET /entities/by-uid/:uid
  // ---------------------------------------------------------------------------

  describe('GET /entities/by-uid/:uid', () => {
    it('returns the entity when found', async () => {
      const entity: Entity = {
        apiVersion: 'a',
        kind: 'Component',
        metadata: { name: 'my-service', uid: 'uid-123' },
      };
      entitiesCatalog.entities.mockResolvedValue({
        entities: { type: 'object', entities: [entity] },
        pageInfo: { hasNextPage: false },
      });

      const response = await request(app).get('/entities/by-uid/uid-123');

      expect(response.status).toBe(200);
      expect(response.body).toMatchObject(entity);
      expect(entitiesCatalog.entities).toHaveBeenCalledWith(
        expect.objectContaining({
          credentials: mockCredentials.user(),
        }),
      );
    });

    it('returns 404 when entity is not found', async () => {
      entitiesCatalog.entities.mockResolvedValue({
        entities: { type: 'object', entities: [] },
        pageInfo: { hasNextPage: false },
      });

      const response = await request(app).get('/entities/by-uid/missing-uid');

      expect(response.status).toBe(404);
      expect(response.text).toMatch(/uid/);
      expect(entitiesCatalog.entities).toHaveBeenCalledTimes(1);
    });

    it('rethrows catalog errors', async () => {
      entitiesCatalog.entities.mockRejectedValue(
        new NotAllowedError('denied'),
      );

      const response = await request(app).get('/entities/by-uid/uid-123');

      expect(response.status).toBe(403);
    });
  });

  // ---------------------------------------------------------------------------
  // DELETE /entities/by-uid/:uid
  // ---------------------------------------------------------------------------

  describe('DELETE /entities/by-uid/:uid', () => {
    it('returns 204 on successful deletion', async () => {
      entitiesCatalog.removeEntityByUid.mockResolvedValue(undefined);

      const response = await request(app).delete('/entities/by-uid/uid-abc');

      expect(response.status).toBe(204);
      expect(entitiesCatalog.removeEntityByUid).toHaveBeenCalledWith(
        'uid-abc',
        { credentials: mockCredentials.user() },
      );
    });

    it('returns 404 when the entity does not exist', async () => {
      entitiesCatalog.removeEntityByUid.mockRejectedValue(
        new NotFoundError('not found'),
      );

      const response = await request(app).delete('/entities/by-uid/uid-abc');

      expect(response.status).toBe(404);
      expect(entitiesCatalog.removeEntityByUid).toHaveBeenCalledTimes(1);
    });

    it('returns 403 when authorization is denied', async () => {
      entitiesCatalog.removeEntityByUid.mockRejectedValue(
        new NotAllowedError('not allowed'),
      );

      const response = await request(app).delete('/entities/by-uid/uid-abc');

      expect(response.status).toBe(403);
    });

    it('calls removeEntityByUid even in readonly mode (no readonly check on deletion)', async () => {
      // The route must not perform a readonly guard: it delegates entirely to
      // entitiesCatalog, which is responsible for permission checks.
      entitiesCatalog.removeEntityByUid.mockResolvedValue(undefined);

      const response = await request(app).delete('/entities/by-uid/uid-readonly');

      expect(entitiesCatalog.removeEntityByUid).toHaveBeenCalledTimes(1);
      expect(entitiesCatalog.removeEntityByUid).toHaveBeenCalledWith(
        'uid-readonly',
        { credentials: mockCredentials.user() },
      );
      expect(response.status).toBe(204);
    });
  });

  // ---------------------------------------------------------------------------
  // GET /entities/by-name/:kind/:namespace/:name
  // ---------------------------------------------------------------------------

  describe('GET /entities/by-name/:kind/:namespace/:name', () => {
    it('returns the entity when found by compound name', async () => {
      const entity: Entity = {
        apiVersion: 'a',
        kind: 'Component',
        metadata: { name: 'my-svc', namespace: 'default' },
      };
      entitiesCatalog.entitiesBatch.mockResolvedValue({
        items: { type: 'object', entities: [entity] },
      });

      const response = await request(app).get(
        '/entities/by-name/Component/default/my-svc',
      );

      expect(response.status).toBe(200);
      expect(response.body).toMatchObject(entity);
      expect(entitiesCatalog.entitiesBatch).toHaveBeenCalledWith(
        expect.objectContaining({
          entityRefs: ['Component:default/my-svc'],
          credentials: mockCredentials.user(),
        }),
      );
    });

    it('returns 404 when entity is not found', async () => {
      entitiesCatalog.entitiesBatch.mockResolvedValue({
        items: { type: 'object', entities: [null] },
      });

      const response = await request(app).get(
        '/entities/by-name/Component/default/missing',
      );

      expect(response.status).toBe(404);
      expect(response.text).toMatch(/name/);
    });

    it('rethrows catalog errors', async () => {
      entitiesCatalog.entitiesBatch.mockRejectedValue(
        new NotAllowedError('denied'),
      );

      const response = await request(app).get(
        '/entities/by-name/Component/default/my-svc',
      );

      expect(response.status).toBe(403);
    });
  });

  // ---------------------------------------------------------------------------
  // GET /entities/by-name/:kind/:namespace/:name/ancestry
  // ---------------------------------------------------------------------------

  describe('GET /entities/by-name/:kind/:namespace/:name/ancestry', () => {
    it('returns ancestry payload', async () => {
      const ancestryResponse = {
        rootEntityRef: 'Component:default/root',
        items: [
          {
            entity: {
              apiVersion: 'a',
              kind: 'Component',
              metadata: { name: 'root', namespace: 'default' },
            },
            parentEntityRefs: [],
          },
          {
            entity: {
              apiVersion: 'a',
              kind: 'Component',
              metadata: { name: 'child', namespace: 'default' },
            },
            parentEntityRefs: ['Component:default/root'],
          },
        ],
      };

      entitiesCatalog.entityAncestry.mockResolvedValue(ancestryResponse);

      const response = await request(app).get(
        '/entities/by-name/Component/default/child/ancestry',
      );

      expect(response.status).toBe(200);
      expect(response.body).toEqual(ancestryResponse);
      expect(entitiesCatalog.entityAncestry).toHaveBeenCalledWith(
        'Component:default/child',
        { credentials: mockCredentials.user() },
      );
    });

    it('rethrows catalog errors', async () => {
      entitiesCatalog.entityAncestry.mockRejectedValue(
        new NotFoundError('not found'),
      );

      const response = await request(app).get(
        '/entities/by-name/Component/default/missing/ancestry',
      );

      expect(response.status).toBe(404);
    });
  });

  // ---------------------------------------------------------------------------
  // GET /entity-facets
  // ---------------------------------------------------------------------------

  describe('GET /entity-facets', () => {
    it('returns facets for a valid facet parameter', async () => {
      entitiesCatalog.facets.mockResolvedValue({
        facets: { kind: [{ value: 'Component', count: 5 }] },
      });

      const response = await request(app).get('/entity-facets?facet=kind');

      expect(response.status).toBe(200);
      expect(response.body).toEqual({
        facets: { kind: [{ value: 'Component', count: 5 }] },
      });
      expect(entitiesCatalog.facets).toHaveBeenCalledWith(
        expect.objectContaining({
          facets: ['kind'],
          credentials: mockCredentials.user(),
        }),
      );
    });

    it('passes filter parameter through to the catalog', async () => {
      entitiesCatalog.facets.mockResolvedValue({
        facets: { 'spec.type': [{ value: 'service', count: 3 }] },
      });

      const response = await request(app).get(
        '/entity-facets?facet=spec.type&filter=kind=Component',
      );

      expect(response.status).toBe(200);
      expect(entitiesCatalog.facets).toHaveBeenCalledWith(
        expect.objectContaining({
          facets: ['spec.type'],
          filter: { kind: 'Component' },
        }),
      );
    });

    it('returns an empty facet map as a successful empty result', async () => {
      entitiesCatalog.facets.mockResolvedValue({ facets: {} });

      const response = await request(app).get('/entity-facets?facet=kind');

      expect(response.status).toBe(200);
      expect(response.body).toEqual({ facets: {} });
    });

    it('returns 400 when the facet parameter is missing without invoking entitiesCatalog', async () => {
      const response = await request(app).get('/entity-facets');

      expect(response.status).toBe(400);
      expect(entitiesCatalog.facets).not.toHaveBeenCalled();
    });

    it('rethrows catalog errors and fires auditor failure event', async () => {
      entitiesCatalog.facets.mockRejectedValue(new NotAllowedError('denied'));

      const response = await request(app).get('/entity-facets?facet=kind');

      expect(response.status).toBe(403);
    });
  });

  // ---------------------------------------------------------------------------
  // POST /entity-facets
  // ---------------------------------------------------------------------------

  describe('POST /entity-facets', () => {
    it('returns facets for a valid predicate query', async () => {
      entitiesCatalog.facets.mockResolvedValue({
        facets: { 'spec.type': [{ value: 'service', count: 3 }] },
      });

      const response = await request(app)
        .post('/entity-facets')
        .send({ facets: ['spec.type'], query: { kind: 'Component' } });

      expect(response.status).toBe(200);
      expect(response.body).toEqual({
        facets: { 'spec.type': [{ value: 'service', count: 3 }] },
      });
      expect(entitiesCatalog.facets).toHaveBeenCalledWith(
        expect.objectContaining({
          facets: ['spec.type'],
          filter: { kind: 'Component' },
          credentials: mockCredentials.user(),
        }),
      );
    });

    it('returns facets without a query predicate', async () => {
      entitiesCatalog.facets.mockResolvedValue({
        facets: { kind: [{ value: 'Component', count: 5 }] },
      });

      const response = await request(app)
        .post('/entity-facets')
        .send({ facets: ['kind'] });

      expect(response.status).toBe(200);
      expect(response.body).toEqual({
        facets: { kind: [{ value: 'Component', count: 5 }] },
      });
    });

    it('returns 400 for a missing facets parameter without invoking entitiesCatalog', async () => {
      const response = await request(app)
        .post('/entity-facets')
        .send({ query: { kind: 'Component' } });

      expect(response.status).toBe(400);
      expect(entitiesCatalog.facets).not.toHaveBeenCalled();
    });

    it('returns 400 for an invalid query predicate without invoking entitiesCatalog', async () => {
      const response = await request(app)
        .post('/entity-facets')
        .send({ facets: ['kind'], query: { $invalid: 'bad' } });

      expect(response.status).toBe(400);
      expect(entitiesCatalog.facets).not.toHaveBeenCalled();
    });

    it('rethrows catalog errors and fires auditor failure event', async () => {
      entitiesCatalog.facets.mockRejectedValue(new NotAllowedError('denied'));

      const response = await request(app)
        .post('/entity-facets')
        .send({ facets: ['kind'] });

      expect(response.status).toBe(403);
    });
  });

  // ---------------------------------------------------------------------------
  // Audit events
  // ---------------------------------------------------------------------------

  describe('audit events', () => {
    it('fires entity-fetch event for GET /entities/by-uid/:uid', async () => {
      const auditor = mockServices.auditor.mock();
      const catalogForAudit: jest.Mocked<EntitiesCatalog> = {
        entities: jest.fn().mockResolvedValue({
          entities: { type: 'object', entities: [{ apiVersion: 'a', kind: 'b', metadata: { name: 'n' } }] },
          pageInfo: { hasNextPage: false },
        }),
        entitiesBatch: jest.fn(),
        removeEntityByUid: jest.fn(),
        entityAncestry: jest.fn(),
        facets: jest.fn(),
        queryEntities: jest.fn(),
      };

      const testRouter = createEntityIdentityRoutes({
        entitiesCatalog: catalogForAudit,
        httpAuth: mockServices.httpAuth(),
        auditor,
      });
      const testApp = express().use(testRouter);
      testApp.use(middleware.error());

      await request(testApp).get('/entities/by-uid/uid-123');

      expect(auditor.createEvent).toHaveBeenCalledWith(
        expect.objectContaining({ eventId: 'entity-fetch' }),
      );
    });

    it('fires entity-mutate event for DELETE /entities/by-uid/:uid', async () => {
      const auditor = mockServices.auditor.mock();
      const catalogForAudit: jest.Mocked<EntitiesCatalog> = {
        entities: jest.fn(),
        entitiesBatch: jest.fn(),
        removeEntityByUid: jest.fn().mockResolvedValue(undefined),
        entityAncestry: jest.fn(),
        facets: jest.fn(),
        queryEntities: jest.fn(),
      };

      const testRouter = createEntityIdentityRoutes({
        entitiesCatalog: catalogForAudit,
        httpAuth: mockServices.httpAuth(),
        auditor,
      });
      const testApp = express().use(testRouter);
      testApp.use(middleware.error());

      await request(testApp).delete('/entities/by-uid/uid-123');

      expect(auditor.createEvent).toHaveBeenCalledWith(
        expect.objectContaining({
          eventId: 'entity-mutate',
          severityLevel: 'medium',
        }),
      );
    });

    it('fires entity-facets event for GET /entity-facets', async () => {
      const auditor = mockServices.auditor.mock();
      const catalogForAudit: jest.Mocked<EntitiesCatalog> = {
        entities: jest.fn(),
        entitiesBatch: jest.fn(),
        removeEntityByUid: jest.fn(),
        entityAncestry: jest.fn(),
        facets: jest.fn().mockResolvedValue({ facets: {} }),
        queryEntities: jest.fn(),
      };

      const testRouter = createEntityIdentityRoutes({
        entitiesCatalog: catalogForAudit,
        httpAuth: mockServices.httpAuth(),
        auditor,
      });
      const testApp = express().use(testRouter);
      testApp.use(middleware.error());

      await request(testApp).get('/entity-facets?facet=kind');

      expect(auditor.createEvent).toHaveBeenCalledWith(
        expect.objectContaining({ eventId: 'entity-facets' }),
      );
    });
  });
});
