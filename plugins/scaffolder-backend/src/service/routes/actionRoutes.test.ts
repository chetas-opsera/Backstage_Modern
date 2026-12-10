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

import express from 'express';
import request from 'supertest';
import { ConfigReader } from '@backstage/config';
import { ScmIntegrations } from '@backstage/integration';
import {
  mockCredentials,
  mockErrorHandler,
  mockServices,
} from '@backstage/backend-test-utils';
import { actionsRegistryServiceMock } from '@backstage/backend-test-utils/alpha';
import { DefaultTemplateActionRegistry } from '../../scaffolder/actions/TemplateActionRegistry';
import { ActionRouteContext, registerActionRoutes } from './actionRoutes';
import {
  extractFilterMetadata,
  extractGlobalFunctionMetadata,
  extractGlobalValueMetadata,
} from '../../util/templating';
import { createDefaultFilters } from '../../lib/templating/filters/createDefaultFilters';
import {
  fixtureAction,
  fixtureActionAlt,
  fixtureAutocompleteHandler,
  fixtureFilter,
  fixtureGlobalValue,
  fixtureGlobalFunction,
} from './__fixtures__/actionRouteFixtures';

const config = new ConfigReader({});
const integrations = ScmIntegrations.fromConfig(config);

function buildRouter(ctx: ActionRouteContext): express.Express {
  const app = express();
  app.use(express.json());
  const router = express.Router();
  registerActionRoutes(router, ctx);
  app.use(router);
  app.use(mockErrorHandler());
  return app;
}

function buildContext(
  overrides: Partial<ActionRouteContext> = {},
): ActionRouteContext {
  const actionsRegistry = actionsRegistryServiceMock();
  const logger = mockServices.logger.mock();
  const actionRegistry = new DefaultTemplateActionRegistry(
    actionsRegistry,
    logger,
  );
  return {
    actionRegistry,
    autocompleteHandlers: {},
    integrations,
    logger,
    httpAuth: mockServices.httpAuth(),
    ...overrides,
  };
}

describe('registerActionRoutes', () => {
  afterEach(() => jest.clearAllMocks());

  describe('GET /v2/actions', () => {
    it('returns an empty sorted list when no actions are registered', async () => {
      const app = buildRouter(buildContext());
      const response = await request(app).get('/v2/actions').send();
      expect(response.status).toEqual(200);
      expect(response.body).toEqual([]);
    });

    it('returns registered actions sorted by id', async () => {
      const ctx = buildContext();
      ctx.actionRegistry.register(fixtureActionAlt);
      ctx.actionRegistry.register(fixtureAction);

      const app = buildRouter(ctx);
      const response = await request(app).get('/v2/actions').send();

      expect(response.status).toEqual(200);
      expect(response.body.length).toEqual(2);
      // Sorted alphabetically by id
      expect(response.body[0].id).toEqual('test:action');
      expect(response.body[1].id).toEqual('test:action-alt');
    });

    it('obtains actions from the injected actionRegistry', async () => {
      const ctx = buildContext();
      const listSpy = jest
        .spyOn(ctx.actionRegistry, 'list')
        .mockResolvedValue(new Map([['test:action', fixtureAction]]));

      const app = buildRouter(ctx);
      await request(app)
        .get('/v2/actions')
        .set(
          'Authorization',
          mockCredentials.user.header(),
        )
        .send();

      expect(listSpy).toHaveBeenCalledTimes(1);
    });

    it('includes description and schema in the response', async () => {
      const ctx = buildContext();
      ctx.actionRegistry.register(fixtureAction);

      const app = buildRouter(ctx);
      const response = await request(app).get('/v2/actions').send();

      expect(response.status).toEqual(200);
      expect(response.body[0]).toMatchObject({
        id: 'test:action',
        description: 'A synthetic test action',
      });
      expect(response.body[0].schema).toBeDefined();
    });

    it('includes actions from the remote actions registry', async () => {
      const actionsRegistry = actionsRegistryServiceMock();
      actionsRegistry.register({
        name: 'remote-action',
        title: 'Remote',
        description: 'A remotely sourced action',
        schema: {
          input: z => z.object({ x: z.string() }),
        },
        action: async () => ({ output: {} }),
      });
      const logger = mockServices.logger.mock();
      const actionRegistry = new DefaultTemplateActionRegistry(
        actionsRegistry,
        logger,
      );
      const app = buildRouter(
        buildContext({ actionRegistry, logger }),
      );

      const response = await request(app).get('/v2/actions').send();
      expect(response.status).toEqual(200);
      expect(response.body.some((a: any) => a.id === 'test:remote-action')).toBe(
        true,
      );
    });
  });

  describe('POST /v2/autocomplete/:provider/:resource', () => {
    it('returns 400 when the token is missing', async () => {
      const app = buildRouter(
        buildContext({
          autocompleteHandlers: { 'my-provider': fixtureAutocompleteHandler },
        }),
      );

      const response = await request(app)
        .post('/v2/autocomplete/my-provider/known-resource')
        .send({ context: {} });

      expect(response.status).toEqual(400);
      expect(response.body).toMatchObject({
        error: { name: 'InputError', message: 'Missing token query parameter' },
      });
    });

    it('returns 400 for an unknown provider', async () => {
      const app = buildRouter(
        buildContext({
          autocompleteHandlers: { 'my-provider': fixtureAutocompleteHandler },
        }),
      );

      const response = await request(app)
        .post('/v2/autocomplete/unknown-provider/known-resource')
        .send({ token: 'tok', context: {} });

      expect(response.status).toEqual(400);
      expect(response.body).toMatchObject({
        error: {
          name: 'InputError',
          message: 'Unsupported provider: unknown-provider',
        },
      });
    });

    it('dispatches to the matching injected handler and returns its results', async () => {
      const handler = jest.fn().mockResolvedValue({
        results: [{ title: 'item-one' }],
      });

      const app = buildRouter(
        buildContext({ autocompleteHandlers: { 'my-provider': handler } }),
      );

      const response = await request(app)
        .post('/v2/autocomplete/my-provider/known-resource')
        .send({ token: 'tok', context: { env: 'prod' } });

      expect(response.status).toEqual(200);
      expect(response.body).toEqual({ results: [{ title: 'item-one' }] });
      expect(handler).toHaveBeenCalledWith({
        resource: 'known-resource',
        token: 'tok',
        context: { env: 'prod' },
      });
    });

    it('returns an empty results array when the handler returns no matches', async () => {
      const handler = jest.fn().mockResolvedValue({ results: [] });

      const app = buildRouter(
        buildContext({ autocompleteHandlers: { 'my-provider': handler } }),
      );

      const response = await request(app)
        .post('/v2/autocomplete/my-provider/no-match')
        .send({ token: 'tok' });

      expect(response.status).toEqual(200);
      expect(response.body).toEqual({ results: [] });
    });

    it('does not invoke httpAuth.credentials in the route handler (auth delegated to router barrier)', async () => {
      // AC-5: Verify that the autocomplete handler does NOT call httpAuth.credentials
      // internally. We achieve this by configuring httpAuth.credentials to throw —
      // if the handler called it, the request would fail with a 500; instead it
      // succeeds because authentication is enforced at the outer router barrier.
      const handler = jest.fn().mockResolvedValue({
        results: [{ title: 'item' }],
      });

      const throwingHttpAuth = mockServices.httpAuth.mock({
        credentials: jest.fn().mockRejectedValue(new Error('should not be called by autocomplete')),
      });

      const app = buildRouter(
        buildContext({
          autocompleteHandlers: { 'my-provider': handler },
          httpAuth: throwingHttpAuth,
        }),
      );

      const response = await request(app)
        .post('/v2/autocomplete/my-provider/known-resource')
        .send({ token: 'tok', context: {} });

      // 200 proves httpAuth.credentials was NOT called by the autocomplete handler
      expect(response.status).toEqual(200);
      expect(response.body).toEqual({ results: [{ title: 'item' }] });
    });
  });

  describe('GET /v2/templating-extensions', () => {
    it('returns default filters and empty globals when no additional filters or globals are provided', async () => {
      const app = buildRouter(buildContext());
      const response = await request(app)
        .get('/v2/templating-extensions')
        .send();

      expect(response.status).toEqual(200);
      expect(response.body).toMatchObject({
        filters: {
          ...extractFilterMetadata(createDefaultFilters({ integrations })),
        },
        globals: {
          functions: {},
          values: {},
        },
      });
    });

    it('merges additional CreatedTemplateFilter entries on top of default filters', async () => {
      const app = buildRouter(
        buildContext({ additionalTemplateFilters: [fixtureFilter] }),
      );
      const response = await request(app)
        .get('/v2/templating-extensions')
        .send();

      expect(response.status).toEqual(200);
      expect(response.body.filters).toMatchObject({
        ...extractFilterMetadata(createDefaultFilters({ integrations })),
        'test:upper': expect.any(Object),
      });
    });

    it('includes additional global values and functions', async () => {
      const app = buildRouter(
        buildContext({
          additionalTemplateGlobals: [fixtureGlobalValue, fixtureGlobalFunction],
        }),
      );
      const response = await request(app)
        .get('/v2/templating-extensions')
        .send();

      expect(response.status).toEqual(200);
      expect(response.body.globals).toMatchObject({
        functions: extractGlobalFunctionMetadata([
          fixtureGlobalValue,
          fixtureGlobalFunction,
        ]),
        values: extractGlobalValueMetadata([
          fixtureGlobalValue,
          fixtureGlobalFunction,
        ]),
      });
    });

    it('assembles filter metadata from default plus additional filters', async () => {
      const ctx = buildContext({
        additionalTemplateFilters: [fixtureFilter],
        additionalTemplateGlobals: [fixtureGlobalValue],
      });
      const app = buildRouter(ctx);

      const response = await request(app)
        .get('/v2/templating-extensions')
        .send();

      expect(response.status).toEqual(200);
      // All default filter keys are present
      const defaultKeys = Object.keys(
        extractFilterMetadata(createDefaultFilters({ integrations })),
      );
      for (const key of defaultKeys) {
        expect(response.body.filters).toHaveProperty(key);
      }
      // Additional filter is also present
      expect(response.body.filters).toHaveProperty('test:upper');
    });
  });
});
