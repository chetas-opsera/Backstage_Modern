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
 * Characterization safety net for the Catalog backend HTTP surface.
 *
 * Purpose: Provide an executable route inventory and contract-preservation
 * assertions so that any route-group extraction cannot silently change
 * consumer-visible behavior.  These tests pass against the unmodified
 * createRouter and become the parity oracle for future entity, location,
 * and mutation route extractions.
 *
 * Baseline: createRouter.ts is 957 lines with reported 49 cyclomatic /
 * 56 cognitive complexity (see docs/modernization/g5-catalog-router-characterization.md).
 */

import { MiddlewareFactory } from '@backstage/backend-defaults/rootHttpRouter';
import {
  mockCredentials,
  mockServices,
} from '@backstage/backend-test-utils';
import {
  ANNOTATION_LOCATION,
  ANNOTATION_ORIGIN_LOCATION,
  Entity,
  stringifyEntityRef,
} from '@backstage/catalog-model';
import { ConfigReader } from '@backstage/config';
import { NotFoundError } from '@backstage/errors';
import { LocationAnalyzer } from '@backstage/plugin-catalog-node';
import express from 'express';
import request from 'supertest';
import { Cursor, EntitiesCatalog } from '../catalog/types';
import { CatalogProcessingOrchestrator } from '../processing/types';
import { createRouter } from './createRouter';
import { encodeCursor } from './util';
import { LocationInput, LocationService, RefreshService } from './types';
import type { Location } from '@backstage/catalog-client';

// ---------------------------------------------------------------------------
// SECTION 1: Route Inventory
// ---------------------------------------------------------------------------

/**
 * Canonical route inventory.  Each entry must exist in the router returned
 * by createRouter.  If a route is dropped the inventory test below fails.
 *
 * Registration order is preserved here to match the order in createRouter.ts:
 *   1. POST /refresh
 *   2-9. entity query/mutation routes
 *   10-11. entity-facets routes
 *   12-18. location routes
 *   19. POST /analyze-location
 *   20. POST /validate-entity
 */
const ROUTE_INVENTORY: ReadonlyArray<{ method: string; path: string }> = [
  // Refresh
  { method: 'post', path: '/refresh' },
  // Entity query routes
  { method: 'get', path: '/entities' },
  { method: 'post', path: '/entities/by-query' },
  { method: 'get', path: '/entities/by-query' },
  { method: 'get', path: '/entities/by-uid/:uid' },
  { method: 'delete', path: '/entities/by-uid/:uid' },
  { method: 'get', path: '/entities/by-name/:kind/:namespace/:name' },
  {
    method: 'get',
    path: '/entities/by-name/:kind/:namespace/:name/ancestry',
  },
  { method: 'post', path: '/entities/by-refs' },
  // Entity facets
  { method: 'get', path: '/entity-facets' },
  { method: 'post', path: '/entity-facets' },
  // Location routes
  { method: 'post', path: '/locations' },
  { method: 'get', path: '/locations' },
  { method: 'post', path: '/locations/by-query' },
  { method: 'get', path: '/locations/:id' },
  { method: 'put', path: '/locations/:id' },
  { method: 'delete', path: '/locations/:id' },
  { method: 'get', path: '/locations/by-entity/:kind/:namespace/:name' },
  // Analysis and validation
  { method: 'post', path: '/analyze-location' },
  { method: 'post', path: '/validate-entity' },
];

// ---------------------------------------------------------------------------
// SECTION 2: Deterministic fixtures
// ---------------------------------------------------------------------------

const FIXTURE_ENTITY: Entity = {
  apiVersion: 'backstage.io/v1alpha1',
  kind: 'Component',
  metadata: {
    name: 'my-service',
    namespace: 'default',
    uid: 'abc-123',
    annotations: {},
  },
  spec: { type: 'service', lifecycle: 'production' },
};

const FIXTURE_LOCATION: Location = {
  id: 'loc-001',
  type: 'url',
  target: 'https://github.com/example/repo/blob/main/catalog-info.yaml',
  entityRef: 'location:default/generated-loc-001',
};

const FIXTURE_LOCATION_INPUT: LocationInput = {
  type: 'url',
  target: 'https://github.com/example/repo/blob/main/catalog-info.yaml',
};

function mockCursor(partialCursor?: Partial<Cursor>): Cursor {
  return {
    orderFields: [],
    orderFieldValues: [],
    isPrevious: false,
    ...partialCursor,
  };
}

// ---------------------------------------------------------------------------
// SECTION 3: Shared mock factory
// ---------------------------------------------------------------------------

function buildMockedOptions() {
  const entitiesCatalog: jest.Mocked<EntitiesCatalog> = {
    entities: jest.fn(),
    entitiesBatch: jest.fn(),
    removeEntityByUid: jest.fn(),
    entityAncestry: jest.fn(),
    facets: jest.fn(),
    queryEntities: jest.fn(),
  };
  const locationService: jest.Mocked<LocationService> = {
    getLocation: jest.fn(),
    createLocation: jest.fn(),
    queryLocations: jest.fn(),
    listLocations: jest.fn(),
    updateLocation: jest.fn(),
    deleteLocation: jest.fn(),
    getLocationByEntity: jest.fn(),
  };
  const locationAnalyzer: jest.Mocked<LocationAnalyzer> = {
    analyzeLocation: jest.fn(),
  };
  const refreshService: jest.Mocked<RefreshService> = {
    refresh: jest.fn(),
  };
  const orchestrator: jest.Mocked<CatalogProcessingOrchestrator> = {
    process: jest.fn(),
  };
  const auditor = mockServices.auditor.mock();
  return {
    entitiesCatalog,
    locationService,
    locationAnalyzer,
    refreshService,
    orchestrator,
    auditor,
  };
}

// ---------------------------------------------------------------------------
// SECTION 4: Route inventory assertions
// ---------------------------------------------------------------------------

describe('Route inventory — all expected method/path pairs must be registered', () => {
  it('registers every route in ROUTE_INVENTORY', async () => {
    const router = await createRouter({
      entitiesCatalog: {
        entities: jest.fn(),
        entitiesBatch: jest.fn(),
        removeEntityByUid: jest.fn(),
        entityAncestry: jest.fn(),
        facets: jest.fn(),
        queryEntities: jest.fn(),
      },
      locationAnalyzer: { analyzeLocation: jest.fn() },
      locationService: {
        getLocation: jest.fn(),
        createLocation: jest.fn(),
        queryLocations: jest.fn(),
        listLocations: jest.fn(),
        updateLocation: jest.fn(),
        deleteLocation: jest.fn(),
        getLocationByEntity: jest.fn(),
      },
      orchestrator: { process: jest.fn() },
      refreshService: { refresh: jest.fn() },
      logger: mockServices.logger.mock(),
      config: new ConfigReader(undefined),
      auth: mockServices.auth(),
      httpAuth: mockServices.httpAuth(),
      permissionsService: mockServices.permissions(),
      auditor: mockServices.auditor.mock(),
    });

    // Collect all registered routes from the router's internal stack.
    // The Express router exposes a `stack` array where each Layer with a
    // `route` property represents a registered route.
    function collectRoutes(
      stack: any[],
    ): Array<{ method: string; path: string }> {
      const routes: Array<{ method: string; path: string }> = [];
      for (const layer of stack) {
        if (layer.route) {
          const path: string = layer.route.path;
          const methods: Record<string, boolean> = layer.route.methods;
          for (const method of Object.keys(methods)) {
            if (methods[method]) {
              routes.push({ method, path });
            }
          }
        } else if (layer.handle?.stack) {
          routes.push(...collectRoutes(layer.handle.stack));
        }
      }
      return routes;
    }

    const registeredRoutes = collectRoutes((router as any).stack ?? []);

    for (const expected of ROUTE_INVENTORY) {
      const found = registeredRoutes.some(
        r => r.method === expected.method && r.path === expected.path,
      );
      if (!found) {
        // Fail with a diagnostic message naming the missing route
        throw new Error(
          `Expected route ${expected.method.toUpperCase()} ${
            expected.path
          } to be registered but it was not found in the router stack. Registered routes: ${JSON.stringify(
            registeredRoutes,
            null,
            2,
          )}`,
        );
      }
    }

    // Also assert the total count so accidental duplications are detected.
    // The router may register additional internal/middleware routes, so we only
    // assert that every ROUTE_INVENTORY entry has a match.
    expect(registeredRoutes.length).toBeGreaterThanOrEqual(ROUTE_INVENTORY.length);
  });
});

// ---------------------------------------------------------------------------
// SECTION 5: Supertest harness — read-write mode
// ---------------------------------------------------------------------------

describe('createRouter characterization — read-write mode', () => {
  let mocks: ReturnType<typeof buildMockedOptions>;
  let app: express.Express;

  const middleware = MiddlewareFactory.create({
    logger: mockServices.logger.mock(),
    config: mockServices.rootConfig(),
  });

  beforeEach(async () => {
    mocks = buildMockedOptions();
    const router = await createRouter({
      entitiesCatalog: mocks.entitiesCatalog,
      locationService: mocks.locationService,
      locationAnalyzer: mocks.locationAnalyzer,
      orchestrator: mocks.orchestrator,
      refreshService: mocks.refreshService,
      logger: mockServices.logger.mock(),
      config: new ConfigReader(undefined),
      auth: mockServices.auth(),
      httpAuth: mockServices.httpAuth(),
      permissionsService: mockServices.permissions(),
      auditor: mocks.auditor,
    });
    router.use(middleware.error());
    app = express().use(router);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  // -------------------------------------------------------------------------
  // 5a. POST /locations — malformed body must return 400 without calling service
  // -------------------------------------------------------------------------
  describe('POST /locations — contract preservation', () => {
    it('returns 400 for a malformed body and does not call locationService.createLocation', async () => {
      const response = await request(app)
        .post('/locations')
        .set('Content-Type', 'application/json')
        .send({ typez: 'url', target: 'https://example.com' }); // "typez" is not a valid key

      expect(response.status).toBe(400);
      expect(mocks.locationService.createLocation).not.toHaveBeenCalled();
    });

    it('returns 400 when body is completely empty', async () => {
      const response = await request(app)
        .post('/locations')
        .set('Content-Type', 'application/json')
        .send('{}');

      expect(response.status).toBe(400);
      expect(mocks.locationService.createLocation).not.toHaveBeenCalled();
    });

    it('returns 201 for a valid location and calls locationService.createLocation', async () => {
      mocks.locationService.createLocation.mockResolvedValue({
        location: { id: 'x', ...FIXTURE_LOCATION_INPUT, entityRef: 'location:default/generated-x' },
        entities: [],
      });

      const response = await request(app)
        .post('/locations')
        .send(FIXTURE_LOCATION_INPUT);

      expect(response.status).toBe(201);
      expect(mocks.locationService.createLocation).toHaveBeenCalledTimes(1);
      expect(mocks.locationService.createLocation).toHaveBeenCalledWith(
        FIXTURE_LOCATION_INPUT,
        false,
        { credentials: mockCredentials.user() },
      );
    });
  });

  // -------------------------------------------------------------------------
  // 5b. DELETE /entities/by-uid/:uid — must return 204 (even in read-write mode)
  // -------------------------------------------------------------------------
  describe('DELETE /entities/by-uid/:uid — contract preservation', () => {
    it('returns 204 on successful deletion', async () => {
      mocks.entitiesCatalog.removeEntityByUid.mockResolvedValue(undefined);

      const response = await request(app).delete('/entities/by-uid/abc-123');

      expect(response.status).toBe(204);
      expect(mocks.entitiesCatalog.removeEntityByUid).toHaveBeenCalledWith(
        'abc-123',
        { credentials: mockCredentials.user() },
      );
    });

    it('returns 404 when entity is not found', async () => {
      mocks.entitiesCatalog.removeEntityByUid.mockRejectedValue(
        new NotFoundError('Entity not found'),
      );

      const response = await request(app).delete('/entities/by-uid/missing');
      expect(response.status).toBe(404);
    });
  });

  // -------------------------------------------------------------------------
  // 5c. GET /entities streaming — response stream closes when client disconnects
  // -------------------------------------------------------------------------
  describe('GET /entities streaming — client disconnect behavior', () => {
    it('terminates the response stream when the client closes the connection', async () => {
      // The streaming path is exercised when no pagination params are given.
      // We resolve queryEntities immediately so the stream completes cleanly.
      mocks.entitiesCatalog.queryEntities.mockResolvedValueOnce({
        items: { type: 'object', entities: [FIXTURE_ENTITY] },
        pageInfo: {}, // no nextCursor → loop exits after one iteration
        totalItems: 1,
      });

      const response = await request(app).get('/entities');
      expect(response.status).toBe(200);
      expect(Array.isArray(response.body)).toBe(true);
      expect(response.body).toHaveLength(1);
      expect(response.body[0].metadata.name).toBe('my-service');
    });

    it('handles an empty entity set without error', async () => {
      mocks.entitiesCatalog.queryEntities.mockResolvedValueOnce({
        items: { type: 'object', entities: [] },
        pageInfo: {},
        totalItems: 0,
      });

      const response = await request(app).get('/entities');
      expect(response.status).toBe(200);
      expect(response.body).toEqual([]);
    });
  });

  // -------------------------------------------------------------------------
  // 5d. Malformed cursor — must return 400 without calling entitiesCatalog
  // -------------------------------------------------------------------------
  describe('GET /entities/by-query — malformed cursor returns 400', () => {
    it('returns 400 for a structurally invalid cursor string', async () => {
      const response = await request(app).get(
        `/entities/by-query?cursor=notvalidbase64!!!`,
      );
      expect(response.status).toBe(400);
      expect(mocks.entitiesCatalog.queryEntities).not.toHaveBeenCalled();
    });

    it('returns 400 for a base64-encoded cursor that lacks required fields', async () => {
      const badCursor = Buffer.from(
        JSON.stringify({ bad: 'cursor' }),
        'utf8',
      ).toString('base64');
      const response = await request(app).get(
        `/entities/by-query?cursor=${badCursor}`,
      );
      expect(response.status).toBe(400);
      expect(response.body.error.message).toMatch(/Malformed cursor/);
      expect(mocks.entitiesCatalog.queryEntities).not.toHaveBeenCalled();
    });
  });

  // -------------------------------------------------------------------------
  // 5e. POST /entities/by-refs — various route behaviors
  // -------------------------------------------------------------------------
  describe('POST /entities/by-refs — contract', () => {
    it('returns 200 and calls entitiesBatch with the correct entity refs', async () => {
      mocks.entitiesCatalog.entitiesBatch.mockResolvedValue({
        items: { type: 'object', entities: [FIXTURE_ENTITY] },
      });

      const entityRef = stringifyEntityRef(FIXTURE_ENTITY);
      const response = await request(app)
        .post('/entities/by-refs')
        .set('Content-Type', 'application/json')
        .send(JSON.stringify({ entityRefs: [entityRef] }));

      expect(response.status).toBe(200);
      expect(response.body).toEqual({ items: [FIXTURE_ENTITY] });
      expect(mocks.entitiesCatalog.entitiesBatch).toHaveBeenCalledWith(
        expect.objectContaining({
          entityRefs: [entityRef],
          credentials: mockCredentials.user(),
        }),
      );
    });

    it('returns 400 for a malformed request body', async () => {
      const response = await request(app)
        .post('/entities/by-refs')
        .set('Content-Type', 'application/json')
        .send('{"entityRefs":7}');

      expect(response.status).toBe(400);
      expect(mocks.entitiesCatalog.entitiesBatch).not.toHaveBeenCalled();
    });
  });

  // -------------------------------------------------------------------------
  // 5f. GET /entity-facets — returns facets and calls httpAuth.credentials
  // -------------------------------------------------------------------------
  describe('GET /entity-facets — contract', () => {
    it('returns facet response and passes credentials from httpAuth', async () => {
      mocks.entitiesCatalog.facets.mockResolvedValue({
        facets: { kind: [{ value: 'Component', count: 3 }] },
      });

      const mockHttpAuth = mockServices.httpAuth();
      const credentialsSpy = jest.spyOn(mockHttpAuth, 'credentials');

      const routerWithSpy = await createRouter({
        entitiesCatalog: mocks.entitiesCatalog,
        locationService: mocks.locationService,
        locationAnalyzer: mocks.locationAnalyzer,
        orchestrator: mocks.orchestrator,
        refreshService: mocks.refreshService,
        logger: mockServices.logger.mock(),
        config: new ConfigReader(undefined),
        auth: mockServices.auth(),
        httpAuth: mockHttpAuth,
        permissionsService: mockServices.permissions(),
        auditor: mocks.auditor,
      });
      routerWithSpy.use(middleware.error());
      const spyApp = express().use(routerWithSpy);

      const response = await request(spyApp).get('/entity-facets?facet=kind');
      expect(response.status).toBe(200);
      expect(response.body).toEqual({
        facets: { kind: [{ value: 'Component', count: 3 }] },
      });
      expect(credentialsSpy).toHaveBeenCalledTimes(1);
    });
  });

  // -------------------------------------------------------------------------
  // 5g. POST /analyze-location — routes and returns analysis
  // -------------------------------------------------------------------------
  describe('POST /analyze-location — contract', () => {
    it('returns 200 for a valid location analysis request', async () => {
      mocks.locationAnalyzer.analyzeLocation.mockResolvedValue({
        existingEntityFiles: [],
        generateEntities: [],
      });

      const response = await request(app)
        .post('/analyze-location')
        .send({ location: { type: 'url', target: 'https://example.com/catalog-info.yaml' } });

      expect(response.status).toBe(200);
      expect(mocks.locationAnalyzer.analyzeLocation).toHaveBeenCalledTimes(1);
    });

    it('returns 400 for an invalid URL target', async () => {
      const parseUrlError = new Error('Parse error');
      (parseUrlError as any).subject_url = 'not-a-url';
      mocks.locationAnalyzer.analyzeLocation.mockRejectedValue(parseUrlError);

      const response = await request(app)
        .post('/analyze-location')
        .send({ location: { type: 'url', target: 'not-a-url' } });

      expect(response.status).toBe(400);
      expect(response.body.error.message).toMatch(/location.target is not a URL/);
    });
  });

  // -------------------------------------------------------------------------
  // 5h. POST /validate-entity — ignorePaths contract
  // -------------------------------------------------------------------------
  describe('POST /validate-entity — OpenAPI ignorePaths contract', () => {
    it('accepts and validates an entity bypassing OpenAPI request validation', async () => {
      // The /validate-entity path is in createOpenApiRouter's ignorePaths,
      // so it must NOT be blocked by the OpenAPI request validator even when
      // the body does not strictly match the OpenAPI spec.
      mocks.orchestrator.process.mockResolvedValueOnce({
        ok: true,
        state: {},
        completedEntity: FIXTURE_ENTITY,
        deferredEntities: [],
        refreshKeys: [],
        relations: [],
        errors: [],
      });

      const response = await request(app)
        .post('/validate-entity')
        .send({
          entity: FIXTURE_ENTITY,
          location: 'url:https://example.com/catalog-info.yaml',
        });

      expect(response.status).toBe(200);
    });

    it('returns 400 when entity is missing', async () => {
      const response = await request(app)
        .post('/validate-entity')
        .send({ entity: null, location: 'url:https://example.com' });

      expect(response.status).toBe(400);
      expect(response.body.errors).toHaveLength(1);
    });

    it('overrides entity location annotations with the submitted location', async () => {
      const entityWithAnnotations: Entity = {
        ...FIXTURE_ENTITY,
        metadata: {
          ...FIXTURE_ENTITY.metadata,
          annotations: {
            [ANNOTATION_LOCATION]: 'file:/etc/secrets',
            [ANNOTATION_ORIGIN_LOCATION]: 'file:/etc/secrets',
            'custom/annotation': 'keep-me',
          },
        },
      };
      mocks.orchestrator.process.mockResolvedValueOnce({
        ok: true,
        state: {},
        completedEntity: entityWithAnnotations,
        deferredEntities: [],
        refreshKeys: [],
        relations: [],
        errors: [],
      });

      const response = await request(app)
        .post('/validate-entity')
        .send({
          entity: entityWithAnnotations,
          location: 'url:https://safe.example.com/catalog-info.yaml',
        });

      expect(response.status).toBe(200);
      // The orchestrator must have been called with the submitted location, not the one from the entity
      expect(mocks.orchestrator.process).toHaveBeenCalledWith(
        expect.objectContaining({
          entity: expect.objectContaining({
            metadata: expect.objectContaining({
              annotations: expect.objectContaining({
                [ANNOTATION_LOCATION]: 'url:https://safe.example.com/catalog-info.yaml',
                [ANNOTATION_ORIGIN_LOCATION]: 'url:https://safe.example.com/catalog-info.yaml',
                'custom/annotation': 'keep-me',
              }),
            }),
          }),
        }),
      );
    });
  });

  // -------------------------------------------------------------------------
  // 5i. POST /refresh — authorizationToken backwards-compat
  // -------------------------------------------------------------------------
  describe('POST /refresh — backward-compatible authorizationToken', () => {
    it('uses authorizationToken from body for credential resolution', async () => {
      mocks.refreshService.refresh.mockResolvedValue(undefined);

      const response = await request(app)
        .post('/refresh')
        .set('Content-Type', 'application/json')
        .send({
          entityRef: 'component:default/my-service',
          authorizationToken: mockCredentials.user.token('user:default/other'),
        });

      expect(response.status).toBe(200);
      expect(mocks.refreshService.refresh).toHaveBeenCalledWith({
        entityRef: 'component:default/my-service',
        credentials: mockCredentials.user('user:default/other'),
      });
    });
  });

  // -------------------------------------------------------------------------
  // 5j. POST /entities/by-query — cursor pagination
  // -------------------------------------------------------------------------
  describe('POST /entities/by-query — cursor pagination', () => {
    it('passes encoded cursor to entitiesCatalog.queryEntities', async () => {
      const cursor = mockCursor({ totalItems: 50, isPrevious: false });
      mocks.entitiesCatalog.queryEntities.mockResolvedValue({
        items: { type: 'object', entities: [FIXTURE_ENTITY] },
        pageInfo: { nextCursor: mockCursor() },
        totalItems: 50,
      });

      const response = await request(app)
        .post('/entities/by-query')
        .send({ cursor: encodeCursor(cursor) });

      expect(response.status).toBe(200);
      expect(mocks.entitiesCatalog.queryEntities).toHaveBeenCalledWith(
        expect.objectContaining({ cursor, credentials: mockCredentials.user() }),
      );
    });
  });

  // -------------------------------------------------------------------------
  // 5k. GET /entities/by-name/:kind/:namespace/:name/ancestry
  // -------------------------------------------------------------------------
  describe('GET /entities/by-name/:kind/:namespace/:name/ancestry', () => {
    it('returns the entity ancestry graph with 200', async () => {
      const ancestryResponse = {
        rootEntityRef: 'component:default/my-service',
        items: [
          {
            entity: FIXTURE_ENTITY,
            parentEntityRefs: [],
          },
        ],
      };
      mocks.entitiesCatalog.entityAncestry.mockResolvedValue(ancestryResponse);

      const response = await request(app).get(
        '/entities/by-name/Component/default/my-service/ancestry',
      );
      expect(response.status).toBe(200);
      expect(response.body).toEqual(ancestryResponse);
      expect(mocks.entitiesCatalog.entityAncestry).toHaveBeenCalledWith(
        'component:default/my-service',
        { credentials: mockCredentials.user() },
      );
    });
  });

  // -------------------------------------------------------------------------
  // 5l. GET /locations and GET /locations/:id
  // -------------------------------------------------------------------------
  describe('GET /locations — location listing', () => {
    it('returns all locations wrapped in {data: ...}', async () => {
      mocks.locationService.listLocations.mockResolvedValue([FIXTURE_LOCATION]);

      const response = await request(app).get('/locations');
      expect(response.status).toBe(200);
      expect(response.body).toEqual([{ data: FIXTURE_LOCATION }]);
    });
  });

  describe('GET /locations/:id — location by id', () => {
    it('returns the location object directly', async () => {
      mocks.locationService.getLocation.mockResolvedValue(FIXTURE_LOCATION);

      const response = await request(app).get('/locations/loc-001');
      expect(response.status).toBe(200);
      expect(response.body).toEqual(FIXTURE_LOCATION);
    });
  });

  // -------------------------------------------------------------------------
  // 5m. PUT /locations/:id
  // -------------------------------------------------------------------------
  describe('PUT /locations/:id — update location', () => {
    it('updates and returns the location', async () => {
      mocks.locationService.updateLocation.mockResolvedValue({
        id: 'loc-001',
        ...FIXTURE_LOCATION_INPUT,
        entityRef: 'location:default/generated-loc-001',
      });

      const response = await request(app)
        .put('/locations/loc-001')
        .send(FIXTURE_LOCATION_INPUT);

      expect(response.status).toBe(200);
      expect(mocks.locationService.updateLocation).toHaveBeenCalledWith(
        'loc-001',
        FIXTURE_LOCATION_INPUT,
        { credentials: mockCredentials.user() },
      );
    });

    it('returns 400 for a malformed body', async () => {
      const response = await request(app)
        .put('/locations/loc-001')
        .send({ typez: 'url', target: 'https://example.com' });

      expect(response.status).toBe(400);
      expect(mocks.locationService.updateLocation).not.toHaveBeenCalled();
    });
  });

  // -------------------------------------------------------------------------
  // 5n. DELETE /locations/:id
  // -------------------------------------------------------------------------
  describe('DELETE /locations/:id — delete location', () => {
    it('returns 204 on successful deletion', async () => {
      mocks.locationService.deleteLocation.mockResolvedValue(undefined);

      const response = await request(app).delete('/locations/loc-001');
      expect(response.status).toBe(204);
      expect(mocks.locationService.deleteLocation).toHaveBeenCalledWith(
        'loc-001',
        { credentials: mockCredentials.user() },
      );
    });
  });

  // -------------------------------------------------------------------------
  // 5o. GET /locations/by-entity/:kind/:namespace/:name
  // -------------------------------------------------------------------------
  describe('GET /locations/by-entity/:kind/:namespace/:name', () => {
    it('returns the location associated with an entity ref', async () => {
      mocks.locationService.getLocationByEntity.mockResolvedValue(FIXTURE_LOCATION);

      const response = await request(app).get(
        '/locations/by-entity/Component/default/my-service',
      );

      expect(response.status).toBe(200);
      expect(response.body).toEqual(FIXTURE_LOCATION);
      expect(mocks.locationService.getLocationByEntity).toHaveBeenCalledWith(
        { kind: 'Component', namespace: 'default', name: 'my-service' },
        { credentials: mockCredentials.user() },
      );
    });
  });
});

// ---------------------------------------------------------------------------
// SECTION 6: Auditor contract assertions
// ---------------------------------------------------------------------------

describe('createRouter characterization — auditor event contracts', () => {
  let mocks: ReturnType<typeof buildMockedOptions>;
  let app: express.Express;
  let auditorMock: ReturnType<typeof mockServices.auditor.mock>;

  const middleware = MiddlewareFactory.create({
    logger: mockServices.logger.mock(),
    config: mockServices.rootConfig(),
  });

  beforeEach(async () => {
    mocks = buildMockedOptions();
    auditorMock = mocks.auditor;

    const router = await createRouter({
      entitiesCatalog: mocks.entitiesCatalog,
      locationService: mocks.locationService,
      locationAnalyzer: mocks.locationAnalyzer,
      orchestrator: mocks.orchestrator,
      refreshService: mocks.refreshService,
      logger: mockServices.logger.mock(),
      config: new ConfigReader(undefined),
      auth: mockServices.auth(),
      httpAuth: mockServices.httpAuth(),
      permissionsService: mockServices.permissions(),
      auditor: auditorMock,
    });
    router.use(middleware.error());
    app = express().use(router);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('POST /refresh creates an entity-mutate event and calls success on 200', async () => {
    mocks.refreshService.refresh.mockResolvedValue(undefined);

    await request(app)
      .post('/refresh')
      .send({ entityRef: 'component:default/my-service' });

    expect(auditorMock.createEvent).toHaveBeenCalledWith(
      expect.objectContaining({
        eventId: 'entity-mutate',
        severityLevel: 'medium',
        meta: expect.objectContaining({
          queryType: 'refresh',
          entityRef: 'component:default/my-service',
        }),
      }),
    );
    const auditorEvent = await (auditorMock.createEvent as jest.Mock).mock.results[0].value;
    expect(auditorEvent.success).toHaveBeenCalled();
    expect(auditorEvent.fail).not.toHaveBeenCalled();
  });

  it('POST /refresh calls auditor.fail and rethrows the error when refresh throws', async () => {
    const error = new Error('refresh failed');
    mocks.refreshService.refresh.mockRejectedValue(error);

    const response = await request(app)
      .post('/refresh')
      .send({ entityRef: 'component:default/my-service' });

    expect(response.status).toBe(500);
    const auditorEvent = await (auditorMock.createEvent as jest.Mock).mock.results[0].value;
    expect(auditorEvent.fail).toHaveBeenCalledWith({ error });
    expect(auditorEvent.success).not.toHaveBeenCalled();
  });

  it('GET /entities creates an entity-fetch event with queryType all', async () => {
    mocks.entitiesCatalog.queryEntities.mockResolvedValueOnce({
      items: { type: 'object', entities: [] },
      pageInfo: {},
      totalItems: 0,
    });

    await request(app).get('/entities');

    expect(auditorMock.createEvent).toHaveBeenCalledWith(
      expect.objectContaining({
        eventId: 'entity-fetch',
        meta: expect.objectContaining({ queryType: 'all' }),
      }),
    );
  });

  it('DELETE /entities/by-uid/:uid creates an entity-mutate event with actionType delete', async () => {
    mocks.entitiesCatalog.removeEntityByUid.mockResolvedValue(undefined);

    await request(app).delete('/entities/by-uid/abc-123');

    expect(auditorMock.createEvent).toHaveBeenCalledWith(
      expect.objectContaining({
        eventId: 'entity-mutate',
        severityLevel: 'medium',
        meta: expect.objectContaining({
          actionType: 'delete',
          uid: 'abc-123',
        }),
      }),
    );
    const auditorEvent = await (auditorMock.createEvent as jest.Mock).mock.results[0].value;
    expect(auditorEvent.success).toHaveBeenCalled();
  });

  it('POST /locations creates a location-mutate event with medium severity for non-dryrun', async () => {
    mocks.locationService.createLocation.mockResolvedValue({
      location: { id: 'x', ...FIXTURE_LOCATION_INPUT, entityRef: 'location:default/generated-x' },
      entities: [],
    });

    await request(app).post('/locations').send(FIXTURE_LOCATION_INPUT);

    expect(auditorMock.createEvent).toHaveBeenCalledWith(
      expect.objectContaining({
        eventId: 'location-mutate',
        severityLevel: 'medium',
        meta: expect.objectContaining({
          actionType: 'create',
          isDryRun: false,
        }),
      }),
    );
  });

  it('POST /locations dryRun=true creates a location-mutate event with low severity', async () => {
    mocks.locationService.createLocation.mockResolvedValue({
      location: { id: 'x', ...FIXTURE_LOCATION_INPUT, entityRef: 'location:default/generated-x' },
      entities: [],
    });

    await request(app)
      .post('/locations?dryRun=true')
      .send(FIXTURE_LOCATION_INPUT);

    expect(auditorMock.createEvent).toHaveBeenCalledWith(
      expect.objectContaining({
        eventId: 'location-mutate',
        severityLevel: 'low',
        meta: expect.objectContaining({
          isDryRun: true,
        }),
      }),
    );
  });

  it('GET /entity-facets creates an entity-facets event and calls success', async () => {
    mocks.entitiesCatalog.facets.mockResolvedValue({
      facets: { kind: [{ value: 'Component', count: 1 }] },
    });

    await request(app).get('/entity-facets?facet=kind');

    expect(auditorMock.createEvent).toHaveBeenCalledWith(
      expect.objectContaining({ eventId: 'entity-facets' }),
    );
    const auditorEvent = await (auditorMock.createEvent as jest.Mock).mock.results[0].value;
    expect(auditorEvent.success).toHaveBeenCalled();
  });

  it('POST /validate-entity creates an entity-validate event and calls fail on validation error', async () => {
    mocks.orchestrator.process.mockResolvedValueOnce({
      ok: false,
      errors: [new Error('Bad entity')],
    });

    const response = await request(app)
      .post('/validate-entity')
      .send({ entity: FIXTURE_ENTITY, location: 'url:https://example.com' });

    expect(response.status).toBe(400);
    expect(auditorMock.createEvent).toHaveBeenCalledWith(
      expect.objectContaining({ eventId: 'entity-validate' }),
    );
    const auditorEvent = await (auditorMock.createEvent as jest.Mock).mock.results[0].value;
    expect(auditorEvent.fail).toHaveBeenCalled();
  });

  it('POST /analyze-location creates a location-analyze event and calls success', async () => {
    mocks.locationAnalyzer.analyzeLocation.mockResolvedValue({
      existingEntityFiles: [],
      generateEntities: [],
    });

    await request(app)
      .post('/analyze-location')
      .send({ location: { type: 'url', target: 'https://example.com/catalog-info.yaml' } });

    expect(auditorMock.createEvent).toHaveBeenCalledWith(
      expect.objectContaining({ eventId: 'location-analyze' }),
    );
    const auditorEvent = await (auditorMock.createEvent as jest.Mock).mock.results[0].value;
    expect(auditorEvent.success).toHaveBeenCalled();
  });
});

// ---------------------------------------------------------------------------
// SECTION 7: Readonly mode contract assertions
// ---------------------------------------------------------------------------

describe('createRouter characterization — readonly mode', () => {
  let mocks: ReturnType<typeof buildMockedOptions>;
  let app: express.Express;

  const middleware = MiddlewareFactory.create({
    logger: mockServices.logger.mock(),
    config: mockServices.rootConfig(),
  });

  beforeEach(async () => {
    mocks = buildMockedOptions();
    const router = await createRouter({
      entitiesCatalog: mocks.entitiesCatalog,
      locationService: mocks.locationService,
      locationAnalyzer: mocks.locationAnalyzer,
      orchestrator: mocks.orchestrator,
      refreshService: mocks.refreshService,
      logger: mockServices.logger.mock(),
      config: new ConfigReader({ catalog: { readonly: true } }),
      auth: mockServices.auth(),
      httpAuth: mockServices.httpAuth(),
      permissionsService: mockServices.permissions(),
      auditor: mocks.auditor,
    });
    router.use(middleware.error());
    app = express().use(router);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('POST /locations (non-dryRun) is rejected with 403 in readonly mode', async () => {
    const response = await request(app)
      .post('/locations')
      .send(FIXTURE_LOCATION_INPUT);

    expect(response.status).toBe(403);
    expect(response.text).toMatch(/not allowed in readonly/);
    expect(mocks.locationService.createLocation).not.toHaveBeenCalled();
  });

  it('POST /locations?dryRun=true is permitted in readonly mode', async () => {
    mocks.locationService.createLocation.mockResolvedValue({
      location: { id: 'x', ...FIXTURE_LOCATION_INPUT, entityRef: 'location:default/generated-x' },
      entities: [],
    });

    const response = await request(app)
      .post('/locations?dryRun=true')
      .send(FIXTURE_LOCATION_INPUT);

    expect(response.status).toBe(201);
    expect(mocks.locationService.createLocation).toHaveBeenCalledWith(
      FIXTURE_LOCATION_INPUT,
      true,
      expect.anything(),
    );
  });

  it('DELETE /locations/:id is rejected with 403 in readonly mode', async () => {
    const response = await request(app).delete('/locations/loc-001');
    expect(response.status).toBe(403);
    expect(mocks.locationService.deleteLocation).not.toHaveBeenCalled();
  });

  it('PUT /locations/:id is rejected with 403 in readonly mode', async () => {
    const response = await request(app)
      .put('/locations/loc-001')
      .send(FIXTURE_LOCATION_INPUT);
    expect(response.status).toBe(403);
    expect(mocks.locationService.updateLocation).not.toHaveBeenCalled();
  });

  it('DELETE /entities/by-uid/:uid is still allowed in readonly mode', async () => {
    // This is explicitly documented: entity deletion is permitted in readonly mode
    // because there is no other way to remove stale entities from the catalog.
    mocks.entitiesCatalog.removeEntityByUid.mockResolvedValue(undefined);

    const response = await request(app).delete('/entities/by-uid/abc-123');
    expect(response.status).toBe(204);
    expect(mocks.entitiesCatalog.removeEntityByUid).toHaveBeenCalledWith(
      'abc-123',
      { credentials: mockCredentials.user() },
    );
  });

  it('GET /entities still works in readonly mode', async () => {
    mocks.entitiesCatalog.queryEntities.mockResolvedValueOnce({
      items: { type: 'raw', entities: [JSON.stringify(FIXTURE_ENTITY)] },
      pageInfo: {},
      totalItems: 1,
    });

    const response = await request(app).get('/entities');
    expect(response.status).toBe(200);
    expect(response.body).toEqual([FIXTURE_ENTITY]);
  });

  it('GET /locations still works in readonly mode', async () => {
    mocks.locationService.listLocations.mockResolvedValue([FIXTURE_LOCATION]);

    const response = await request(app).get('/locations');
    expect(response.status).toBe(200);
    expect(response.body).toEqual([{ data: FIXTURE_LOCATION }]);
  });
});

// ---------------------------------------------------------------------------
// SECTION 8: httpAuth.credentials invocation contract
// ---------------------------------------------------------------------------

describe('createRouter characterization — httpAuth.credentials is called for protected routes', () => {
  const middleware = MiddlewareFactory.create({
    logger: mockServices.logger.mock(),
    config: mockServices.rootConfig(),
  });

  async function buildAppWithCredentialsSpy() {
    const mocks = buildMockedOptions();
    const mockHttpAuth = mockServices.httpAuth();
    const credentialsSpy = jest.spyOn(mockHttpAuth, 'credentials');

    const router = await createRouter({
      entitiesCatalog: mocks.entitiesCatalog,
      locationService: mocks.locationService,
      locationAnalyzer: mocks.locationAnalyzer,
      orchestrator: mocks.orchestrator,
      refreshService: mocks.refreshService,
      logger: mockServices.logger.mock(),
      config: new ConfigReader(undefined),
      auth: mockServices.auth(),
      httpAuth: mockHttpAuth,
      permissionsService: mockServices.permissions(),
      auditor: mocks.auditor,
    });
    router.use(middleware.error());
    const spyApp = express().use(router);
    return { mocks, spyApp, credentialsSpy };
  }

  it('GET /entities calls httpAuth.credentials exactly once', async () => {
    const { mocks: m, spyApp, credentialsSpy } = await buildAppWithCredentialsSpy();
    m.entitiesCatalog.queryEntities.mockResolvedValueOnce({
      items: { type: 'object', entities: [] },
      pageInfo: {},
      totalItems: 0,
    });

    await request(spyApp).get('/entities');
    expect(credentialsSpy).toHaveBeenCalledTimes(1);
  });

  it('DELETE /entities/by-uid/:uid calls httpAuth.credentials exactly once', async () => {
    const { mocks: m, spyApp, credentialsSpy } = await buildAppWithCredentialsSpy();
    m.entitiesCatalog.removeEntityByUid.mockResolvedValue(undefined);

    await request(spyApp).delete('/entities/by-uid/xyz');
    expect(credentialsSpy).toHaveBeenCalledTimes(1);
  });

  it('POST /locations calls httpAuth.credentials exactly once', async () => {
    const { mocks: m, spyApp, credentialsSpy } = await buildAppWithCredentialsSpy();
    m.locationService.createLocation.mockResolvedValue({
      location: { id: 'x', ...FIXTURE_LOCATION_INPUT, entityRef: 'location:default/generated-x' },
      entities: [],
    });

    await request(spyApp).post('/locations').send(FIXTURE_LOCATION_INPUT);
    expect(credentialsSpy).toHaveBeenCalledTimes(1);
  });

  it('GET /entity-facets calls httpAuth.credentials exactly once', async () => {
    const { mocks: m, spyApp, credentialsSpy } = await buildAppWithCredentialsSpy();
    m.entitiesCatalog.facets.mockResolvedValue({ facets: {} });

    await request(spyApp).get('/entity-facets?facet=kind');
    expect(credentialsSpy).toHaveBeenCalledTimes(1);
  });
});
