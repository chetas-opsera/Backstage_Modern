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

import { AuditorService, HttpAuthService } from '@backstage/backend-plugin-api';
import express from 'express';
import yn from 'yn';
import {
  disallowReadonlyMode,
  locationInput,
  validateRequestBody,
} from './util';
import {
  encodeLocationQueryCursor,
  parseLocationQuery,
} from './request/parseLocationQuery';
import { LocationService } from './types';

/**
 * Options for {@link createLocationRoutes}.
 *
 * @internal
 */
export interface CreateLocationRoutesOptions {
  locationService: LocationService;
  httpAuth: HttpAuthService;
  auditor: AuditorService;
  readonlyEnabled: boolean;
}

/**
 * Creates an Express router that handles all location lifecycle endpoints.
 *
 * Registers: POST /locations, GET /locations, POST /locations/by-query,
 * GET /locations/:id, PUT /locations/:id, DELETE /locations/:id, and
 * GET /locations/by-entity/:kind/:namespace/:name.
 *
 * @internal
 */
export function createLocationRoutes(
  options: CreateLocationRoutesOptions,
): express.Router {
  const { locationService, httpAuth, auditor, readonlyEnabled } = options;

  const router = express.Router();

  router
    .post('/locations', async (req, res) => {
      const location = await validateRequestBody(req, locationInput);
      const dryRun = yn(req.query.dryRun, { default: false });
      const onConflict = req.query.onConflict;

      const auditorEvent = await auditor.createEvent({
        eventId: 'location-mutate',
        severityLevel: dryRun ? 'low' : 'medium',
        request: req,
        meta: {
          actionType: 'create',
          location: location,
          isDryRun: dryRun,
        },
      });

      try {
        // when in dryRun addLocation is effectively a read operation so we don't
        // need to disallow readonly
        if (!dryRun) {
          disallowReadonlyMode(readonlyEnabled);
        }

        const output = await locationService.createLocation(location, dryRun, {
          onConflict,
          credentials: await httpAuth.credentials(req),
        });

        await auditorEvent?.success({
          meta: {
            location: output.location,
          },
        });

        res.status(201).json(output);
      } catch (err) {
        await auditorEvent?.fail({
          error: err,
          meta: {
            location: location,
            isDryRun: dryRun,
          },
        });
        throw err;
      }
    })
    .get('/locations', async (req, res) => {
      const auditorEvent = await auditor.createEvent({
        eventId: 'location-fetch',
        request: req,
        meta: {
          queryType: 'all',
        },
      });

      try {
        const locations = await locationService.listLocations({
          credentials: await httpAuth.credentials(req),
        });

        await auditorEvent?.success();

        res.status(200).json(locations.map(l => ({ data: l })));
      } catch (err) {
        await auditorEvent?.fail({
          error: err,
        });
        throw err;
      }
    })

    .post('/locations/by-query', async (req, res) => {
      const auditorEvent = await auditor.createEvent({
        eventId: 'location-fetch',
        request: req,
        meta: {
          queryType: 'by-query',
        },
      });

      try {
        const request = parseLocationQuery(req.body ?? {});
        const result = await locationService.queryLocations({
          ...request,
          limit: request.limit + 1,
          credentials: await httpAuth.credentials(req),
        });

        const hasNextPage = result.items.length > request.limit;
        const items = hasNextPage
          ? result.items.slice(0, request.limit)
          : result.items;
        const nextCursor = hasNextPage
          ? encodeLocationQueryCursor({
              limit: request.limit,
              afterId: items[items.length - 1].id,
              query: request.query,
            })
          : undefined;

        await auditorEvent?.success();

        res.status(200).json({
          items,
          totalItems: result.totalItems,
          pageInfo: {
            nextCursor,
          },
        });
      } catch (err) {
        await auditorEvent?.fail({ error: err });
        throw err;
      }
    })

    .get('/locations/:id', async (req, res) => {
      const { id } = req.params;

      const auditorEvent = await auditor.createEvent({
        eventId: 'location-fetch',
        request: req,
        meta: {
          queryType: 'by-id',
          id: id,
        },
      });

      try {
        const output = await locationService.getLocation(id, {
          credentials: await httpAuth.credentials(req),
        });

        await auditorEvent?.success({
          meta: {
            output: output,
          },
        });

        res.status(200).json(output);
      } catch (err) {
        await auditorEvent?.fail({
          error: err,
        });
        throw err;
      }
    })
    .put('/locations/:id', async (req, res) => {
      const { id } = req.params;
      const location = await validateRequestBody(req, locationInput);

      const auditorEvent = await auditor.createEvent({
        eventId: 'location-mutate',
        severityLevel: 'medium',
        request: req,
        meta: {
          actionType: 'update',
          id,
          location,
        },
      });

      disallowReadonlyMode(readonlyEnabled);

      try {
        const output = await locationService.updateLocation(id, location, {
          credentials: await httpAuth.credentials(req),
        });

        await auditorEvent?.success({ meta: { location: output } });

        res.status(200).json(output);
      } catch (err) {
        await auditorEvent?.fail({ error: err });
        throw err;
      }
    })
    .delete('/locations/:id', async (req, res) => {
      const { id } = req.params;

      const auditorEvent = await auditor.createEvent({
        eventId: 'location-mutate',
        severityLevel: 'medium',
        request: req,
        meta: {
          actionType: 'delete',
          id: id,
        },
      });

      disallowReadonlyMode(readonlyEnabled);

      try {
        await locationService.deleteLocation(id, {
          credentials: await httpAuth.credentials(req),
        });

        await auditorEvent?.success();

        res.status(204).end();
      } catch (err) {
        await auditorEvent?.fail({
          error: err,
        });
        throw err;
      }
    })
    .get('/locations/by-entity/:kind/:namespace/:name', async (req, res) => {
      const { kind, namespace, name } = req.params;
      const locationRef = `${kind}:${namespace}/${name}`;

      const auditorEvent = await auditor.createEvent({
        eventId: 'location-fetch',
        request: req,
        meta: {
          queryType: 'by-entity',
          locationRef: locationRef,
        },
      });

      try {
        const output = await locationService.getLocationByEntity(
          { kind, namespace, name },
          { credentials: await httpAuth.credentials(req) },
        );

        await auditorEvent?.success({
          meta: {
            output: output,
          },
        });

        res.status(200).json(output);
      } catch (err) {
        await auditorEvent?.fail({
          error: err,
        });
        throw err;
      }
    });

  return router;
}
