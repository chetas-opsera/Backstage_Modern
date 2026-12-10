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
import type { Location } from '@backstage/catalog-client';
import { NotFoundError } from '@backstage/errors';
import express from 'express';
import request from 'supertest';
import { createLocationRoutes } from './locationRoutes';
import { LocationInput, LocationService } from './types';

const middleware = MiddlewareFactory.create({
  logger: mockServices.logger.mock(),
  config: mockServices.rootConfig(),
});

function buildApp(
  locationService: jest.Mocked<LocationService>,
  readonlyEnabled: boolean,
) {
  const router = createLocationRoutes({
    locationService,
    httpAuth: mockServices.httpAuth(),
    auditor: mockServices.auditor.mock(),
    readonlyEnabled,
  });
  router.use(middleware.error());
  return express().use(router);
}

function mockLocationService(): jest.Mocked<LocationService> {
  return {
    getLocation: jest.fn(),
    createLocation: jest.fn(),
    queryLocations: jest.fn(),
    listLocations: jest.fn(),
    updateLocation: jest.fn(),
    deleteLocation: jest.fn(),
    getLocationByEntity: jest.fn(),
  };
}

/** Valid fixture for location creation/update. */
const validLocationInput: LocationInput = {
  type: 'url',
  target: 'https://example.com/catalog-info.yaml',
};

/** An example Location as returned by the service. */
const exampleLocation: Location = {
  id: 'loc-1',
  type: 'url',
  target: 'https://example.com/catalog-info.yaml',
  entityRef: 'location:default/generated-loc-1',
};

describe('createLocationRoutes (readonly disabled)', () => {
  let locationService: jest.Mocked<LocationService>;
  let app: express.Express;

  beforeEach(() => {
    locationService = mockLocationService();
    app = buildApp(locationService, false);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  // ---- POST /locations ----

  describe('POST /locations', () => {
    it('passes body and dryRun=false, returns 201', async () => {
      locationService.createLocation.mockResolvedValue({
        location: exampleLocation,
        entities: [],
      });

      const response = await request(app)
        .post('/locations')
        .send(validLocationInput);

      expect(response.status).toBe(201);
      expect(locationService.createLocation).toHaveBeenCalledTimes(1);
      expect(locationService.createLocation).toHaveBeenCalledWith(
        validLocationInput,
        false,
        { credentials: mockCredentials.user() },
      );
      expect(response.body).toMatchObject({ location: exampleLocation });
    });

    it('passes dryRun=true when ?dryRun=true, returns 201', async () => {
      locationService.createLocation.mockResolvedValue({
        location: exampleLocation,
        entities: [],
      });

      const response = await request(app)
        .post('/locations?dryRun=true')
        .send(validLocationInput);

      expect(response.status).toBe(201);
      expect(locationService.createLocation).toHaveBeenCalledWith(
        validLocationInput,
        true,
        { credentials: mockCredentials.user() },
      );
    });

    it('returns 400 for malformed body without calling service', async () => {
      const response = await request(app)
        .post('/locations')
        .send({ typez: 'url', target: 'https://example.com' });

      expect(response.status).toBe(400);
      expect(locationService.createLocation).not.toHaveBeenCalled();
    });

    it('returns 400 for missing required fields without calling service', async () => {
      const response = await request(app)
        .post('/locations')
        .send({ type: 'url' });

      expect(response.status).toBe(400);
      expect(locationService.createLocation).not.toHaveBeenCalled();
    });

    it('passes onConflict query parameter to createLocation', async () => {
      locationService.createLocation.mockResolvedValue({
        location: exampleLocation,
        entities: [],
        exists: false,
      });

      const response = await request(app)
        .post('/locations?onConflict=refresh')
        .send(validLocationInput);

      expect(response.status).toBe(201);
      expect(locationService.createLocation).toHaveBeenCalledWith(
        validLocationInput,
        false,
        expect.objectContaining({ onConflict: 'refresh' }),
      );
    });

    it('propagates service errors', async () => {
      locationService.createLocation.mockRejectedValue(new Error('DB error'));

      const response = await request(app)
        .post('/locations')
        .send(validLocationInput);

      expect(response.status).toBe(500);
    });
  });

  // ---- GET /locations ----

  describe('GET /locations', () => {
    it('lists locations and wraps each in {data}, returns 200', async () => {
      locationService.listLocations.mockResolvedValue([exampleLocation]);

      const response = await request(app).get('/locations');

      expect(response.status).toBe(200);
      expect(locationService.listLocations).toHaveBeenCalledWith({
        credentials: mockCredentials.user(),
      });
      expect(response.body).toEqual([{ data: exampleLocation }]);
    });

    it('returns empty array when no locations exist', async () => {
      locationService.listLocations.mockResolvedValue([]);

      const response = await request(app).get('/locations');

      expect(response.status).toBe(200);
      expect(response.body).toEqual([]);
    });
  });

  // ---- POST /locations/by-query ----

  describe('POST /locations/by-query', () => {
    it('queries without pagination, returns 200 with no nextCursor', async () => {
      const locations: Location[] = [
        {
          id: 'loc1',
          type: 'url',
          target: 'https://example.com/a',
          entityRef: 'location:default/generated-loc1',
        },
        {
          id: 'loc2',
          type: 'url',
          target: 'https://example.com/b',
          entityRef: 'location:default/generated-loc2',
        },
      ];
      locationService.queryLocations.mockResolvedValueOnce({
        items: locations,
        totalItems: 2,
      });

      const response = await request(app)
        .post('/locations/by-query')
        .send({ limit: 10 });

      expect(response.status).toBe(200);
      expect(locationService.queryLocations).toHaveBeenCalledWith({
        limit: 11, // limit+1 lookahead
        credentials: mockCredentials.user(),
      });
      expect(response.body).toEqual({
        items: locations,
        totalItems: 2,
        pageInfo: {},
      });
    });

    it('returns nextCursor when limit+1 results are returned (lookahead)', async () => {
      const locations: Location[] = [
        {
          id: 'loc1',
          type: 'url',
          target: 'https://example.com/a',
          entityRef: 'location:default/generated-loc1',
        },
        {
          id: 'loc2',
          type: 'url',
          target: 'https://example.com/b',
          entityRef: 'location:default/generated-loc2',
        },
        {
          id: 'loc3',
          type: 'url',
          target: 'https://example.com/c',
          entityRef: 'location:default/generated-loc3',
        },
      ];
      locationService.queryLocations.mockResolvedValueOnce({
        items: locations, // 3 items returned when limit is 2
        totalItems: 5,
      });

      const response = await request(app)
        .post('/locations/by-query')
        .send({ limit: 2 });

      expect(response.status).toBe(200);
      // Only 2 items returned (lookahead item is sliced off)
      expect(response.body.items).toHaveLength(2);
      expect(response.body.totalItems).toBe(5);
      expect(response.body.pageInfo.nextCursor).toBeDefined();

      const decoded = JSON.parse(
        Buffer.from(response.body.pageInfo.nextCursor, 'base64').toString(
          'utf8',
        ),
      );
      expect(decoded).toEqual({ limit: 2, afterId: 'loc2' });
    });

    it('uses cursor for subsequent pages', async () => {
      const locations: Location[] = [
        {
          id: 'loc3',
          type: 'url',
          target: 'https://example.com/c',
          entityRef: 'location:default/generated-loc3',
        },
      ];
      locationService.queryLocations.mockResolvedValueOnce({
        items: locations,
        totalItems: 3,
      });

      const cursor = Buffer.from(
        JSON.stringify({ limit: 2, afterId: 'loc2' }),
      ).toString('base64');

      const response = await request(app)
        .post('/locations/by-query')
        .send({ cursor });

      expect(response.status).toBe(200);
      expect(locationService.queryLocations).toHaveBeenCalledWith({
        limit: 3,
        afterId: 'loc2',
        credentials: mockCredentials.user(),
      });
      expect(response.body).toEqual({
        items: locations,
        totalItems: 3,
        pageInfo: {},
      });
    });

    it('applies query predicate when provided', async () => {
      locationService.queryLocations.mockResolvedValueOnce({
        items: [],
        totalItems: 0,
      });

      const response = await request(app)
        .post('/locations/by-query')
        .send({ limit: 5, query: { type: 'url' } });

      expect(response.status).toBe(200);
      expect(locationService.queryLocations).toHaveBeenCalledWith({
        limit: 6,
        query: { type: 'url' },
        credentials: mockCredentials.user(),
      });
    });

    it('returns 400 for invalid limit', async () => {
      const response = await request(app)
        .post('/locations/by-query')
        .send({ limit: 0 });

      expect(response.status).toBe(400);
      expect(locationService.queryLocations).not.toHaveBeenCalled();
    });

    it('returns 400 for malformed cursor', async () => {
      const response = await request(app)
        .post('/locations/by-query')
        .send({ cursor: 'not-valid-base64!!!' });

      expect(response.status).toBe(400);
      expect(locationService.queryLocations).not.toHaveBeenCalled();
    });

    it('uses default limit of 1000 when not specified', async () => {
      locationService.queryLocations.mockResolvedValueOnce({
        items: [],
        totalItems: 0,
      });

      const response = await request(app)
        .post('/locations/by-query')
        .send({});

      expect(response.status).toBe(200);
      expect(locationService.queryLocations).toHaveBeenCalledWith({
        limit: 1001,
        credentials: mockCredentials.user(),
      });
    });
  });

  // ---- GET /locations/:id ----

  describe('GET /locations/:id', () => {
    it('returns the location by id, status 200', async () => {
      locationService.getLocation.mockResolvedValue(exampleLocation);

      const response = await request(app).get('/locations/loc-1');

      expect(response.status).toBe(200);
      expect(locationService.getLocation).toHaveBeenCalledWith('loc-1', {
        credentials: mockCredentials.user(),
      });
      expect(response.body).toEqual(exampleLocation);
    });

    it('returns 404 when location is not found', async () => {
      locationService.getLocation.mockRejectedValue(
        new NotFoundError('Not found'),
      );

      const response = await request(app).get('/locations/missing-id');

      expect(response.status).toBe(404);
    });
  });

  // ---- PUT /locations/:id ----

  describe('PUT /locations/:id', () => {
    it('updates the location and returns it, status 200', async () => {
      const updatedLocation: Location = {
        id: 'loc-1',
        type: 'url',
        target: 'https://example.com/updated.yaml',
        entityRef: 'location:default/generated-loc-1',
      };
      locationService.updateLocation.mockResolvedValue(updatedLocation);

      const updateInput: LocationInput = {
        type: 'url',
        target: 'https://example.com/updated.yaml',
      };

      const response = await request(app)
        .put('/locations/loc-1')
        .send(updateInput);

      expect(response.status).toBe(200);
      expect(locationService.updateLocation).toHaveBeenCalledTimes(1);
      expect(locationService.updateLocation).toHaveBeenCalledWith(
        'loc-1',
        updateInput,
        { credentials: mockCredentials.user() },
      );
      expect(response.body).toEqual(updatedLocation);
    });

    it('returns 400 for malformed body without calling service', async () => {
      const response = await request(app)
        .put('/locations/loc-1')
        .send({ typez: 'url', target: 'https://example.com' });

      expect(response.status).toBe(400);
      expect(locationService.updateLocation).not.toHaveBeenCalled();
    });
  });

  // ---- DELETE /locations/:id ----

  describe('DELETE /locations/:id', () => {
    it('deletes the location and returns 204', async () => {
      locationService.deleteLocation.mockResolvedValue(undefined);

      const response = await request(app).delete('/locations/loc-1');

      expect(response.status).toBe(204);
      expect(locationService.deleteLocation).toHaveBeenCalledTimes(1);
      expect(locationService.deleteLocation).toHaveBeenCalledWith('loc-1', {
        credentials: mockCredentials.user(),
      });
    });

    it('returns 404 when location to delete is not found', async () => {
      locationService.deleteLocation.mockRejectedValue(
        new NotFoundError('Not found'),
      );

      const response = await request(app).delete('/locations/missing');

      expect(response.status).toBe(404);
    });
  });

  // ---- GET /locations/by-entity/:kind/:namespace/:name ----

  describe('GET /locations/by-entity/:kind/:namespace/:name', () => {
    it('returns the location for the given entity ref, status 200', async () => {
      locationService.getLocationByEntity.mockResolvedValue(exampleLocation);

      const response = await request(app).get(
        '/locations/by-entity/component/default/my-service',
      );

      expect(response.status).toBe(200);
      expect(locationService.getLocationByEntity).toHaveBeenCalledWith(
        { kind: 'component', namespace: 'default', name: 'my-service' },
        { credentials: mockCredentials.user() },
      );
      expect(response.body).toEqual(exampleLocation);
    });

    it('returns 404 when no location is associated with the entity', async () => {
      locationService.getLocationByEntity.mockRejectedValue(
        new NotFoundError('Not found'),
      );

      const response = await request(app).get(
        '/locations/by-entity/component/default/unknown',
      );

      expect(response.status).toBe(404);
    });
  });
});

describe('createLocationRoutes (readonly enabled)', () => {
  let locationService: jest.Mocked<LocationService>;
  let app: express.Express;

  beforeEach(() => {
    locationService = mockLocationService();
    app = buildApp(locationService, true);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('POST /locations returns 403 and does not call createLocation', async () => {
    const response = await request(app)
      .post('/locations')
      .send(validLocationInput);

    expect(response.status).toBe(403);
    expect(locationService.createLocation).not.toHaveBeenCalled();
  });

  it('POST /locations?dryRun=true is permitted and calls createLocation with dryRun=true', async () => {
    locationService.createLocation.mockResolvedValue({
      location: exampleLocation,
      entities: [],
    });

    const response = await request(app)
      .post('/locations?dryRun=true')
      .send(validLocationInput);

    expect(response.status).toBe(201);
    expect(locationService.createLocation).toHaveBeenCalledWith(
      validLocationInput,
      true,
      { credentials: mockCredentials.user() },
    );
  });

  it('PUT /locations/:id returns 403 and does not call updateLocation', async () => {
    const response = await request(app)
      .put('/locations/loc-1')
      .send(validLocationInput);

    expect(response.status).toBe(403);
    expect(locationService.updateLocation).not.toHaveBeenCalled();
  });

  it('DELETE /locations/:id returns 403 and does not call deleteLocation', async () => {
    const response = await request(app).delete('/locations/loc-1');

    expect(response.status).toBe(403);
    expect(locationService.deleteLocation).not.toHaveBeenCalled();
  });

  it('GET /locations is available in readonly mode', async () => {
    locationService.listLocations.mockResolvedValue([exampleLocation]);

    const response = await request(app).get('/locations');

    expect(response.status).toBe(200);
    expect(locationService.listLocations).toHaveBeenCalled();
  });

  it('GET /locations/:id is available in readonly mode', async () => {
    locationService.getLocation.mockResolvedValue(exampleLocation);

    const response = await request(app).get('/locations/loc-1');

    expect(response.status).toBe(200);
    expect(locationService.getLocation).toHaveBeenCalled();
  });

  it('GET /locations/by-entity/:kind/:namespace/:name is available in readonly mode', async () => {
    locationService.getLocationByEntity.mockResolvedValue(exampleLocation);

    const response = await request(app).get(
      '/locations/by-entity/component/default/my-service',
    );

    expect(response.status).toBe(200);
    expect(locationService.getLocationByEntity).toHaveBeenCalled();
  });
});

describe('createLocationRoutes audit events', () => {
  let locationService: jest.Mocked<LocationService>;
  let auditorMock: ReturnType<typeof mockServices.auditor.mock>;
  let app: express.Express;

  beforeEach(() => {
    locationService = mockLocationService();
    auditorMock = mockServices.auditor.mock();
    const router = createLocationRoutes({
      locationService,
      httpAuth: mockServices.httpAuth(),
      auditor: auditorMock,
      readonlyEnabled: false,
    });
    router.use(middleware.error());
    app = express().use(router);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('creates a location-mutate event with eventId for POST /locations', async () => {
    locationService.createLocation.mockResolvedValue({
      location: exampleLocation,
      entities: [],
    });

    await request(app).post('/locations').send(validLocationInput);

    expect(auditorMock.createEvent).toHaveBeenCalledWith(
      expect.objectContaining({
        eventId: 'location-mutate',
        meta: expect.objectContaining({
          actionType: 'create',
          isDryRun: false,
        }),
      }),
    );
  });

  it('creates a location-fetch event for GET /locations', async () => {
    locationService.listLocations.mockResolvedValue([]);

    await request(app).get('/locations');

    expect(auditorMock.createEvent).toHaveBeenCalledWith(
      expect.objectContaining({
        eventId: 'location-fetch',
        meta: expect.objectContaining({ queryType: 'all' }),
      }),
    );
  });

  it('creates a location-fetch event for GET /locations/:id', async () => {
    locationService.getLocation.mockResolvedValue(exampleLocation);

    await request(app).get('/locations/loc-1');

    expect(auditorMock.createEvent).toHaveBeenCalledWith(
      expect.objectContaining({
        eventId: 'location-fetch',
        meta: expect.objectContaining({ queryType: 'by-id', id: 'loc-1' }),
      }),
    );
  });

  it('creates a location-mutate event for DELETE /locations/:id', async () => {
    locationService.deleteLocation.mockResolvedValue(undefined);

    await request(app).delete('/locations/loc-1');

    expect(auditorMock.createEvent).toHaveBeenCalledWith(
      expect.objectContaining({
        eventId: 'location-mutate',
        meta: expect.objectContaining({ actionType: 'delete', id: 'loc-1' }),
      }),
    );
  });

  it('creates a location-mutate event for PUT /locations/:id', async () => {
    locationService.updateLocation.mockResolvedValue(exampleLocation);

    await request(app).put('/locations/loc-1').send(validLocationInput);

    expect(auditorMock.createEvent).toHaveBeenCalledWith(
      expect.objectContaining({
        eventId: 'location-mutate',
        meta: expect.objectContaining({ actionType: 'update', id: 'loc-1' }),
      }),
    );
  });

  it('creates a location-fetch event for GET /locations/by-entity', async () => {
    locationService.getLocationByEntity.mockResolvedValue(exampleLocation);

    await request(app).get(
      '/locations/by-entity/component/default/my-service',
    );

    expect(auditorMock.createEvent).toHaveBeenCalledWith(
      expect.objectContaining({
        eventId: 'location-fetch',
        meta: expect.objectContaining({ queryType: 'by-entity' }),
      }),
    );
  });
});
