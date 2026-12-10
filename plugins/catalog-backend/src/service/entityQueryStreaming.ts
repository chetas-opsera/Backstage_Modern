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
import { Request, Response } from 'express';
import { Cursor, EntitiesCatalog } from '../catalog/types';
import {
  createEntityArrayJsonStream,
  writeEntitiesResponse,
} from './response';
import {
  parseEntityFilterParams,
  parseEntityTransformParams,
} from './request';
import { parseEntityOrderParams } from './request/parseEntityOrderParams';
import { parseEntityPaginationParams } from './request/parseEntityPaginationParams';

/** @internal */
export interface StreamEntitiesOptions {
  entitiesCatalog: EntitiesCatalog;
  httpAuth: HttpAuthService;
  auditor: AuditorService;
}

/**
 * Handles GET /entities, including streaming and legacy paginated paths.
 *
 * @internal
 */
export async function streamEntities(
  req: Request,
  res: Response,
  options: StreamEntitiesOptions,
): Promise<void> {
  const { entitiesCatalog, httpAuth, auditor } = options;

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
    const limit = 10000;
    let cursor: Cursor | undefined;

    try {
      let currentWrite: Promise<'ok' | 'closed'> | undefined = undefined;
      do {
        const result = await entitiesCatalog.queryEntities(
          !cursor
            ? {
                credentials,
                fields,
                limit,
                filter,
                orderFields: order,
                totalItems: 'exclude',
              }
            : { credentials, fields, limit, cursor },
        );

        // Wait for previous write to complete
        if ((await currentWrite) === 'closed') {
          return; // Client closed connection
        }

        if (result.items.entities.length) {
          currentWrite = responseStream.send(result.items);
        }

        cursor = result.pageInfo?.nextCursor;
      } while (cursor);

      // Wait for last write to complete
      await currentWrite;

      await auditorEvent?.success();

      responseStream.complete();
    } finally {
      responseStream.close();
    }
  } catch (err) {
    await auditorEvent?.fail({
      error: err,
    });
    throw err;
  }
}
