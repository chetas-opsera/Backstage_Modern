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
  entitiesBatchRequest,
  parseEntityFilterParams,
  parseEntityTransformParams,
  parseQueryEntitiesParams,
} from './request';
import { parseEntityOrderParams } from './request/parseEntityOrderParams';
import { parseEntityPaginationParams } from './request/parseEntityPaginationParams';
import { parseEntityQuery } from './request/parseEntityQuery';
import {
  createEntityArrayJsonStream,
  writeEntitiesResponse,
} from './response';
import { streamEntities } from './entityQueryStreaming';
import { encodeCursor } from './util';

/**
 * Options for the entity query route factory.
 *
 * @internal
 */
export interface CreateEntityQueryRoutesOptions {
  entitiesCatalog: EntitiesCatalog;
  httpAuth: HttpAuthService;
  auditor: AuditorService;
}

/**
 * Creates a focused Express router for the four entity query and batch
 * endpoints: GET /entities, GET /entities/by-query, POST /entities/by-query,
 * and POST /entities/by-refs.
 *
 * The returned router is meant to be mounted inside the catalog createRouter
 * via `router.use(...)` without creating a second OpenAPI router.
 *
 * @internal
 */
export function createEntityQueryRoutes(
  options: CreateEntityQueryRoutesOptions,
): express.Router {
  const { entitiesCatalog, httpAuth, auditor } = options;
  const router = express.Router();

  router.get('/entities', async (req, res) => {
    const auditorEvent = await auditor.createEvent({
      eventId: 'entity-fetch',
      request: req,
      meta: {
        queryType: 'all',
        query: req.query,
      },
    });

    try {
      const filter = parseEntityFilterParams(req.query);
      const fields = parseEntityTransformParams(req.query);
      const order = parseEntityOrderParams(req.query);
      const pagination = parseEntityPaginationParams(req.query);
      const credentials = await httpAuth.credentials(req);

      // When pagination parameters are passed in, use the legacy slow path
      // that loads all entities into memory
      if (pagination) {
        const { entities, pageInfo } = await entitiesCatalog.entities({
          filter,
          fields,
          order,
          pagination,
          credentials,
        });

        // Add a Link header to the next page
        if (pageInfo.hasNextPage) {
          const url = new URL(`http://ignored${req.url}`);
          url.searchParams.delete('offset');
          url.searchParams.set('after', pageInfo.endCursor);
          res.setHeader('link', `<${url.pathname}${url.search}>; rel="next"`);
        }

        await auditorEvent?.success();

        await writeEntitiesResponse({
          res,
          items: entities,
        });
        return;
      }

      const responseStream = createEntityArrayJsonStream(res);
      const completed = await streamEntities({
        entitiesCatalog,
        credentials,
        filter,
        fields,
        order,
        responseStream,
      });
      if (completed) {
        await auditorEvent?.success();
      }
    } catch (err) {
      await auditorEvent?.fail({ error: err });
      throw err;
    }
  });

  router.post('/entities/by-query', async (req, res) => {
    const auditorEvent = await auditor.createEvent({
      eventId: 'entity-fetch',
      request: req,
      meta: {
        queryType: 'by-query',
      },
    });

    try {
      const credentials = await httpAuth.credentials(req);
      const { fields: rawFields, ...parsed } = parseEntityQuery(req.body ?? {});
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
  });

  router.get('/entities/by-query', async (req, res) => {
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
  });

  router.post('/entities/by-refs', async (req, res) => {
    const auditorEvent = await auditor.createEvent({
      eventId: 'entity-fetch',
      request: req,
      meta: {
        queryType: 'by-refs',
      },
    });

    try {
      const request = entitiesBatchRequest(req);
      const parsedFilter = parseEntityFilterParams(req.query);
      const combinedFilter =
        parsedFilter && request.filter
          ? { $all: [parsedFilter, request.filter] }
          : parsedFilter ?? request.filter;
      const { items } = await entitiesCatalog.entitiesBatch({
        entityRefs: request.entityRefs,
        filter: combinedFilter,
        fields: parseEntityTransformParams(req.query, request.fields),
        credentials: await httpAuth.credentials(req),
      });

      await auditorEvent?.success({
        meta: {
          ...request,
        },
      });

      await writeEntitiesResponse({
        res,
        items,
        responseWrapper: entities => ({
          items: entities,
        }),
      });
    } catch (err) {
      await auditorEvent?.fail({ error: err });
      throw err;
    }
  });

  return router;
}
