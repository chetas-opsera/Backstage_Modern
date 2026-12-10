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

import { BackstageCredentials } from '@backstage/backend-plugin-api';
import { Entity } from '@backstage/catalog-model';
import type { FilterPredicate } from '@backstage/filter-predicates';
import { Cursor, EntitiesCatalog, EntityOrder } from '../catalog/types';
import { EntityArrayJsonStream } from './response/createEntityArrayJsonStream';

/** @internal */
export interface StreamEntitiesOptions {
  entitiesCatalog: EntitiesCatalog;
  credentials: BackstageCredentials;
  filter?: FilterPredicate;
  fields?: (entity: Entity) => Entity;
  order?: EntityOrder[];
  responseStream: EntityArrayJsonStream;
}

/**
 * Streams all entities from the catalog through the given response stream,
 * iterating cursor pages of up to 10000 items each.
 *
 * Returns `true` when streaming completed normally, or `false` when the client
 * disconnected before all pages were sent. Throws if `entitiesCatalog` rejects.
 * The response stream's `close` method is always called in a finally block.
 *
 * @internal
 */
export async function streamEntities(
  options: StreamEntitiesOptions,
): Promise<boolean> {
  const { entitiesCatalog, credentials, filter, fields, order, responseStream } =
    options;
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
        return false; // Client closed connection
      }

      if (result.items.entities.length) {
        currentWrite = responseStream.send(result.items);
      }

      cursor = result.pageInfo?.nextCursor;
    } while (cursor);

    // Wait for last write to complete
    await currentWrite;

    responseStream.complete();
    return true;
  } finally {
    responseStream.close();
  }
}
