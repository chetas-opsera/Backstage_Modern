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
import { EntitiesCatalog } from '../catalog/types';
import {
  parseEntityFilterParams,
  parseEntityTransformParams,
  parseQueryEntitiesParams,
} from './request';
import { parseEntityFacetParams } from './request/parseEntityFacetParams';
import { parseEntityFacetsQuery } from './request/parseEntityFacetsQuery';
import { parseEntityQuery } from './request/parseEntityQuery';
import { writeEntitiesResponse } from './response';
import { encodeCursor } from './util';
import { streamEntities } from './entityQueryStreaming';

/** @internal */
export interface EntityQueryRoutesOptions {
  entitiesCatalog: EntitiesCatalog;
  httpAuth: HttpAuthService;
  auditor: AuditorService;
}

/**
 * Mounts GET /entities, POST/GET /entities/by-query, GET/POST /entity-facets
 * on the provided router.
 *
 * @internal
 */
export function attachEntityQueryRoutes(
  router: express.Router,
  options: EntityQueryRoutesOptions,
): void {
  const { entitiesCatalog, httpAuth, auditor } = options;

  router
    .get('/entities', async (req, res) => {
      await streamEntities(req, res, { entitiesCatalog, httpAuth, auditor });
    })
    .post('/entities/by-query', async (req, res) => {
      const auditorEvent = await auditor.createEvent({
        eventId: 'entity-fetch',
        request: req,
        meta: {
          queryType: 'by-query',
        },
      });

      try {
        const credentials = await httpAuth.credentials(req);
        const { fields: rawFields, ...parsed } = parseEntityQuery(
          req.body ?? {},
        );
        const fields = rawFields?.length
          ? parseEntityTransformParams({ fields: rawFields })
          : undefined;

        const { items, pageInfo, totalItems } =
          await entitiesCatalog.queryEntities({
            credentials,
            fields,
            ...parsed,
          });

        const meta = {
          totalItems,
          pageInfo: {
            ...(pageInfo.nextCursor && {
              nextCursor: encodeCursor(pageInfo.nextCursor),
            }),
            ...(pageInfo.prevCursor && {
              prevCursor: encodeCursor(pageInfo.prevCursor),
            }),
          },
        };

        await auditorEvent?.success({ meta });

        await writeEntitiesResponse({
          res,
          items,
          responseWrapper: entities => ({
            items: entities,
            ...meta,
          }),
        });
      } catch (err) {
        await auditorEvent?.fail({ error: err });
        throw err;
      }
    })
    .get('/entities/by-query', async (req, res) => {
      const auditorEvent = await auditor.createEvent({
        eventId: 'entity-fetch',
        request: req,
        meta: {
          queryType: 'by-query',
        },
      });

      try {
        const { items, pageInfo, totalItems } =
          await entitiesCatalog.queryEntities({
            limit: req.query.limit,
            offset: req.query.offset,
            ...parseQueryEntitiesParams(req.query),
            credentials: await httpAuth.credentials(req),
          });

        const meta = {
          totalItems,
          pageInfo: {
            ...(pageInfo.nextCursor && {
              nextCursor: encodeCursor(pageInfo.nextCursor),
            }),
            ...(pageInfo.prevCursor && {
              prevCursor: encodeCursor(pageInfo.prevCursor),
            }),
          },
        };

        await auditorEvent?.success({
          // Let's not log out the entities since this can make the log very big
          meta,
        });

        await writeEntitiesResponse({
          res,
          items,
          responseWrapper: entities => ({
            items: entities,
            ...meta,
          }),
        });
      } catch (err) {
        await auditorEvent?.fail({
          error: err,
        });
        throw err;
      }
    })
    .get('/entity-facets', async (req, res) => {
      const auditorEvent = await auditor.createEvent({
        eventId: 'entity-facets',
        request: req,
      });

      try {
        const response = await entitiesCatalog.facets({
          filter: parseEntityFilterParams(req.query),
          facets: parseEntityFacetParams(req.query),
          credentials: await httpAuth.credentials(req),
        });

        await auditorEvent?.success();

        res.status(200).json(response);
      } catch (err) {
        await auditorEvent?.fail({
          error: err,
        });
        throw err;
      }
    })
    .post('/entity-facets', async (req, res) => {
      const auditorEvent = await auditor.createEvent({
        eventId: 'entity-facets',
        request: req,
      });

      try {
        const { facets, filter } = parseEntityFacetsQuery(req.body ?? {});

        const response = await entitiesCatalog.facets({
          filter,
          facets,
          credentials: await httpAuth.credentials(req),
        });

        await auditorEvent?.success();

        res.status(200).json(response);
      } catch (err) {
        await auditorEvent?.fail({
          error: err,
        });
        throw err;
      }
    });
}
