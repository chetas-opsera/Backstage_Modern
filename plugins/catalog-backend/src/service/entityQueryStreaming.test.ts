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

import { mockCredentials } from '@backstage/backend-test-utils';
import { Entity } from '@backstage/catalog-model';
import { Cursor, EntitiesCatalog, EntitiesResponseItems } from '../catalog/types';
import { EntityArrayJsonStream } from './response/createEntityArrayJsonStream';
import { streamEntities } from './entityQueryStreaming';

function mockCursor(partial?: Partial<Cursor>): Cursor {
  return {
    orderFields: [],
    orderFieldValues: [],
    isPrevious: false,
    ...partial,
  };
}

function makeEntities(count: number): Entity[] {
  return Array.from({ length: count }, (_, i) => ({
    apiVersion: 'backstage.io/v1alpha1',
    kind: 'Component',
    metadata: { name: `entity-${i}` },
  }));
}

function makeResponseItems(entities: Entity[]): EntitiesResponseItems {
  return { type: 'object', entities };
}

function makeMockResponseStream(options?: {
  sendResult?: 'ok' | 'closed';
}): jest.Mocked<EntityArrayJsonStream> {
  return {
    send: jest.fn().mockResolvedValue(options?.sendResult ?? 'ok'),
    complete: jest.fn(),
    close: jest.fn(),
  };
}

describe('streamEntities', () => {
  let entitiesCatalog: jest.Mocked<EntitiesCatalog>;
  const credentials = mockCredentials.user();

  beforeEach(() => {
    entitiesCatalog = {
      entities: jest.fn(),
      entitiesBatch: jest.fn(),
      removeEntityByUid: jest.fn(),
      entityAncestry: jest.fn(),
      facets: jest.fn(),
      queryEntities: jest.fn(),
    };
  });

  it('streams a single page and completes', async () => {
    const entities = makeEntities(3);
    entitiesCatalog.queryEntities.mockResolvedValueOnce({
      items: makeResponseItems(entities),
      pageInfo: {},
      totalItems: 3,
    });

    const responseStream = makeMockResponseStream();

    const result = await streamEntities({
      entitiesCatalog,
      credentials,
      responseStream,
    });

    expect(result).toBe(true);
    expect(entitiesCatalog.queryEntities).toHaveBeenCalledTimes(1);
    expect(entitiesCatalog.queryEntities).toHaveBeenCalledWith({
      credentials,
      fields: undefined,
      filter: undefined,
      limit: 10000,
      orderFields: undefined,
      totalItems: 'exclude',
    });
    expect(responseStream.send).toHaveBeenCalledTimes(1);
    expect(responseStream.send).toHaveBeenCalledWith(makeResponseItems(entities));
    expect(responseStream.complete).toHaveBeenCalledTimes(1);
    expect(responseStream.close).toHaveBeenCalledTimes(1);
  });

  it('streams multiple pages using cursor advancement', async () => {
    const page1 = makeEntities(3);
    const page2 = makeEntities(2);
    const cursor = mockCursor();

    entitiesCatalog.queryEntities
      .mockResolvedValueOnce({
        items: makeResponseItems(page1),
        pageInfo: { nextCursor: cursor },
        totalItems: 5,
      })
      .mockResolvedValueOnce({
        items: makeResponseItems(page2),
        pageInfo: {},
        totalItems: 5,
      });

    const responseStream = makeMockResponseStream();

    const result = await streamEntities({
      entitiesCatalog,
      credentials,
      responseStream,
    });

    expect(result).toBe(true);
    expect(entitiesCatalog.queryEntities).toHaveBeenCalledTimes(2);
    // First call: initial request (no cursor)
    expect(entitiesCatalog.queryEntities).toHaveBeenNthCalledWith(1, {
      credentials,
      fields: undefined,
      filter: undefined,
      limit: 10000,
      orderFields: undefined,
      totalItems: 'exclude',
    });
    // Second call: cursor request
    expect(entitiesCatalog.queryEntities).toHaveBeenNthCalledWith(2, {
      credentials,
      fields: undefined,
      limit: 10000,
      cursor,
    });
    expect(responseStream.send).toHaveBeenCalledTimes(2);
    expect(responseStream.complete).toHaveBeenCalledTimes(1);
    expect(responseStream.close).toHaveBeenCalledTimes(1);
  });

  it('streams an empty first page and completes without sending', async () => {
    entitiesCatalog.queryEntities.mockResolvedValueOnce({
      items: makeResponseItems([]),
      pageInfo: {},
      totalItems: 0,
    });

    const responseStream = makeMockResponseStream();

    const result = await streamEntities({
      entitiesCatalog,
      credentials,
      responseStream,
    });

    expect(result).toBe(true);
    expect(entitiesCatalog.queryEntities).toHaveBeenCalledTimes(1);
    expect(responseStream.send).not.toHaveBeenCalled();
    expect(responseStream.complete).toHaveBeenCalledTimes(1);
    expect(responseStream.close).toHaveBeenCalledTimes(1);
  });

  it('detects client close between pages and returns false', async () => {
    const page1 = makeEntities(2);
    const cursor = mockCursor();

    entitiesCatalog.queryEntities
      .mockResolvedValueOnce({
        items: makeResponseItems(page1),
        pageInfo: { nextCursor: cursor },
        totalItems: 10,
      })
      .mockResolvedValueOnce({
        items: makeResponseItems(makeEntities(2)),
        pageInfo: {},
        totalItems: 10,
      });

    // First send returns 'closed' simulating client disconnect
    const responseStream: jest.Mocked<EntityArrayJsonStream> = {
      send: jest.fn().mockResolvedValue('closed'),
      complete: jest.fn(),
      close: jest.fn(),
    };

    const result = await streamEntities({
      entitiesCatalog,
      credentials,
      responseStream,
    });

    expect(result).toBe(false);
    // Second page should not be fetched after client closed
    expect(entitiesCatalog.queryEntities).toHaveBeenCalledTimes(2);
    expect(responseStream.complete).not.toHaveBeenCalled();
    // close() must still be called in finally
    expect(responseStream.close).toHaveBeenCalledTimes(1);
  });

  it('calls close in finally even when queryEntities throws', async () => {
    const error = new Error('catalog unavailable');
    entitiesCatalog.queryEntities.mockRejectedValueOnce(error);

    const responseStream = makeMockResponseStream();

    await expect(
      streamEntities({ entitiesCatalog, credentials, responseStream }),
    ).rejects.toThrow('catalog unavailable');

    expect(responseStream.complete).not.toHaveBeenCalled();
    expect(responseStream.close).toHaveBeenCalledTimes(1);
  });

  it('passes filter, fields, and order to initial request', async () => {
    entitiesCatalog.queryEntities.mockResolvedValueOnce({
      items: makeResponseItems([]),
      pageInfo: {},
      totalItems: 0,
    });

    const responseStream = makeMockResponseStream();
    const filter = { kind: 'Component' };
    const fields = (e: Entity) => e;
    const order = [{ field: 'metadata.name', order: 'asc' as const }];

    await streamEntities({
      entitiesCatalog,
      credentials,
      filter,
      fields,
      order,
      responseStream,
    });

    expect(entitiesCatalog.queryEntities).toHaveBeenCalledWith({
      credentials,
      fields,
      filter,
      limit: 10000,
      orderFields: order,
      totalItems: 'exclude',
    });
  });

  it('uses limit 10000 for each page request', async () => {
    // Three pages to verify limit is always 10000
    const cursor1 = mockCursor({ orderFieldValues: ['a'] });
    const cursor2 = mockCursor({ orderFieldValues: ['b'] });

    entitiesCatalog.queryEntities
      .mockResolvedValueOnce({
        items: makeResponseItems(makeEntities(1)),
        pageInfo: { nextCursor: cursor1 },
        totalItems: 3,
      })
      .mockResolvedValueOnce({
        items: makeResponseItems(makeEntities(1)),
        pageInfo: { nextCursor: cursor2 },
        totalItems: 3,
      })
      .mockResolvedValueOnce({
        items: makeResponseItems(makeEntities(1)),
        pageInfo: {},
        totalItems: 3,
      });

    const responseStream = makeMockResponseStream();
    await streamEntities({ entitiesCatalog, credentials, responseStream });

    expect(entitiesCatalog.queryEntities).toHaveBeenCalledTimes(3);
    for (const call of entitiesCatalog.queryEntities.mock.calls) {
      expect((call[0] as any).limit).toBe(10000);
    }
  });
});
