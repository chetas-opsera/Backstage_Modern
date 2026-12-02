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

import { mockServices } from '@backstage/backend-test-utils';
import {
  combineCursorFilters,
  resolveQueryEntitiesPipelineContext,
} from './resolveQueryEntitiesPipelineContext';
import { parseCursorParams } from './parseCursorParams';

describe('combineCursorFilters', () => {
  it('returns undefined when the cursor has no filters', () => {
    expect(combineCursorFilters({ orderFields: [] })).toBeUndefined();
  });

  it('combines permission and request filters with $all', () => {
    const combined = combineCursorFilters({
      orderFields: [],
      filter: { key: 'kind', values: ['Component'] },
      query: { kind: 'api' },
    });
    expect(combined).toEqual({
      $all: [{ kind: 'Component' }, { kind: 'api' }],
    });
  });
});

describe('resolveQueryEntitiesPipelineContext', () => {
  const logger = mockServices.logger.mock();

  it('defaults limit and derives sort and text filter fields', () => {
    const request = {
      filter: { kind: 'component' },
      orderFields: [{ field: 'metadata.name', order: 'asc' as const }],
    };
    const parsed = parseCursorParams(request);
    const ctx = resolveQueryEntitiesPipelineContext(request, parsed, {
      logger,
      defaultLimit: 200,
    });

    expect(ctx.limit).toBe(200);
    expect(ctx.sortKey).toBe('metadata.name');
    expect(ctx.textFilterFields).toEqual(['metadata.name']);
    expect(ctx.combinedFilter).toEqual({ kind: 'component' });
    expect(ctx.shouldComputeTotalItems).toBe(true);
  });

  it('warns when multiple sort fields are provided', () => {
    const request = {
      orderFields: [
        { field: 'metadata.name', order: 'asc' as const },
        { field: 'metadata.uid', order: 'desc' as const },
      ],
    };
    const parsed = parseCursorParams(request);
    resolveQueryEntitiesPipelineContext(request, parsed, {
      logger,
      defaultLimit: 50,
    });

    expect(logger.warn).toHaveBeenCalledWith(
      'Only one sort field is supported, ignoring the rest',
    );
  });
});
