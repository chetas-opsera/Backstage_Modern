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
import { AuthorizeResult } from '@backstage/plugin-permission-common';
import {
  mockCredentials,
  mockErrorHandler,
  mockServices,
} from '@backstage/backend-test-utils';
import { catalogServiceMock } from '@backstage/plugin-catalog-node/testUtils';
import {
  registerDryRunRoutes,
  DryRunRouteContext,
  DryRunOutput,
} from './dryRunRoutes';
import {
  validDryRunTemplate,
  invalidApiVersionTemplate,
  templateWithSecrets,
  templateWithStrictParams,
  directoryContentsFixture,
  placeholderSecrets,
} from './__fixtures__/dryRunFixtures';
import os from 'node:os';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function buildMockDryRunner(
  override?: Partial<DryRunOutput>,
): jest.Mock<Promise<DryRunOutput>> {
  const defaultOutput: DryRunOutput = {
    log: [{ body: { message: 'dry run log line' } }],
    directoryContents: [
      {
        path: 'README.md',
        executable: false,
        content: Buffer.from('# Hello\n'),
      },
    ],
    output: { repoName: 'my-repo' },
  };
  return jest.fn().mockResolvedValue({ ...defaultOutput, ...override });
}

function buildValidateParameterStepsMock(
  valid = true,
): jest.Mock {
  if (valid) {
    return jest.fn().mockReturnValue({ values: { repoName: 'my-repo' } });
  }
  const errors = [{ message: 'repoName is required', property: 'instance' }];
  return jest.fn().mockReturnValue({ result: { valid: false, errors }, values: {} });
}

function buildValidateSecretsMock(valid = true): jest.Mock {
  return jest.fn().mockImplementation(async ({ res }) => {
    if (!valid) {
      res.status(400).json({
        errors: [{ property: 'secrets', message: 'secrets.NPM_TOKEN is required' }],
      });
      return false;
    }
    return true;
  });
}

async function buildTestApp(
  ctxOverrides: Partial<DryRunRouteContext> = {},
): Promise<{ app: express.Express; dryRunner: jest.Mock; mockCtx: DryRunRouteContext }> {
  const permissions = mockServices.permissions();
  const auth = mockServices.auth();
  const httpAuth = mockServices.httpAuth();
  const catalog = catalogServiceMock({ entities: [] });

  const dryRunner = buildMockDryRunner();
  const validateParameterSteps = buildValidateParameterStepsMock(true);
  const validateSecrets = buildValidateSecretsMock(true);

  const mockCtx: DryRunRouteContext = {
    logger: mockServices.logger.mock(),
    catalog,
    auth,
    httpAuth,
    permissions,
    auditor: undefined,
    workingDirectory: os.tmpdir(),
    dryRunner,
    validateParameterSteps,
    validateSecrets,
    ...ctxOverrides,
  };

  const router = express.Router();
  registerDryRunRoutes(router, mockCtx);
  router.use(mockErrorHandler());

  const app = express();
  app.use(express.json({ limit: '10MB' }));
  app.use('/', router);

  return { app, dryRunner, mockCtx };
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe('dryRunRoutes', () => {
  const userToken = mockCredentials.user.token();

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('POST /v2/dry-run', () => {
    it('returns 200 with log, output, and directory-content fields on success', async () => {
      const { app } = await buildTestApp();

      const response = await request(app)
        .post('/v2/dry-run')
        .set('Authorization', `Bearer ${userToken}`)
        .send({
          template: validDryRunTemplate,
          values: { repoName: 'my-repo' },
          directoryContents: [],
        });

      expect(response.status).toBe(200);
      expect(response.body).toMatchObject({
        log: expect.arrayContaining([
          expect.objectContaining({ body: expect.objectContaining({ message: expect.any(String) }) }),
        ]),
        output: expect.any(Object),
        directoryContents: expect.arrayContaining([
          expect.objectContaining({ path: 'README.md', base64Content: expect.any(String) }),
        ]),
        steps: expect.any(Array),
      });
    });

    it('passes directoryContents as decoded buffers to the dry runner', async () => {
      const { app, dryRunner } = await buildTestApp();

      await request(app)
        .post('/v2/dry-run')
        .set('Authorization', `Bearer ${userToken}`)
        .send({
          template: validDryRunTemplate,
          values: { repoName: 'my-repo' },
          directoryContents: directoryContentsFixture,
        });

      expect(dryRunner).toHaveBeenCalledWith(
        expect.objectContaining({
          directoryContents: expect.arrayContaining([
            expect.objectContaining({
              path: 'README.md',
              content: expect.any(Buffer),
            }),
          ]),
        }),
      );
    });

    it('returns 400 when zod body parsing fails (malformed request)', async () => {
      const { app } = await buildTestApp();

      const response = await request(app)
        .post('/v2/dry-run')
        .set('Authorization', `Bearer ${userToken}`)
        .send({
          // missing required fields: template, directoryContents
          values: {},
        });

      expect(response.status).toBe(400);
    });

    it('returns 400 when the template has an unsupported apiVersion', async () => {
      const { app } = await buildTestApp();

      const response = await request(app)
        .post('/v2/dry-run')
        .set('Authorization', `Bearer ${userToken}`)
        .send({
          template: invalidApiVersionTemplate,
          values: {},
          directoryContents: [],
        });

      expect(response.status).toBe(400);
    });

    it('returns 400 when parameter validation fails', async () => {
      const errors = [{ message: 'repoName is required', property: 'instance' }];
      const { app } = await buildTestApp({
        validateParameterSteps: jest.fn().mockReturnValue({
          result: { valid: false, errors },
          values: {},
        }),
      });

      const response = await request(app)
        .post('/v2/dry-run')
        .set('Authorization', `Bearer ${userToken}`)
        .send({
          template: validDryRunTemplate,
          values: {},
          directoryContents: [],
        });

      expect(response.status).toBe(400);
      expect(response.body).toHaveProperty('errors');
    });

    it('returns 400 when secret validation fails', async () => {
      const { app } = await buildTestApp({
        validateSecrets: buildValidateSecretsMock(false),
      });

      const response = await request(app)
        .post('/v2/dry-run')
        .set('Authorization', `Bearer ${userToken}`)
        .send({
          template: templateWithSecrets,
          values: {},
          directoryContents: [],
          // no secrets
        });

      expect(response.status).toBe(400);
      expect(response.body.errors).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ message: 'secrets.NPM_TOKEN is required' }),
        ]),
      );
    });

    it('returns 403 when templateDryRunPermission is denied', async () => {
      const permissions = mockServices.permissions();
      jest.spyOn(permissions, 'authorize').mockImplementation(async requests =>
        requests.map(permRequest => ({
          result:
            permRequest.permission.name === 'scaffolder.template.dry-run'
              ? AuthorizeResult.DENY
              : AuthorizeResult.ALLOW,
        })),
      );

      const { app } = await buildTestApp({ permissions });

      const response = await request(app)
        .post('/v2/dry-run')
        .set('Authorization', `Bearer ${userToken}`)
        .send({
          template: validDryRunTemplate,
          values: { repoName: 'my-repo' },
          directoryContents: [],
        });

      expect(response.status).toBe(403);
    });

    it('returns 403 when taskCreatePermission is denied', async () => {
      const permissions = mockServices.permissions();
      jest.spyOn(permissions, 'authorize').mockImplementation(async requests =>
        requests.map(permRequest => ({
          result:
            permRequest.permission.name === 'scaffolder.task.create'
              ? AuthorizeResult.DENY
              : AuthorizeResult.ALLOW,
        })),
      );

      const { app } = await buildTestApp({ permissions });

      const response = await request(app)
        .post('/v2/dry-run')
        .set('Authorization', `Bearer ${userToken}`)
        .send({
          template: validDryRunTemplate,
          values: { repoName: 'my-repo' },
          directoryContents: [],
        });

      expect(response.status).toBe(403);
    });

    it('passes caller credentials through to catalog and dry runner', async () => {
      const catalog = catalogServiceMock({ entities: [] });
      const getEntityByRefSpy = jest.spyOn(catalog, 'getEntityByRef');

      const auth = mockServices.auth();
      const httpAuth = mockServices.httpAuth();

      const { app, dryRunner } = await buildTestApp({ catalog, auth, httpAuth });

      await request(app)
        .post('/v2/dry-run')
        .set('Authorization', `Bearer ${userToken}`)
        .send({
          template: validDryRunTemplate,
          values: { repoName: 'my-repo' },
          directoryContents: [],
        });

      // Catalog should have been called with the user entity ref
      expect(getEntityByRefSpy).toHaveBeenCalledWith(
        'user:default/mock',
        expect.anything(),
      );

      // Dry runner should have been called with credentials
      expect(dryRunner).toHaveBeenCalledWith(
        expect.objectContaining({ credentials: expect.any(Object) }),
      );
    });

    it('passes placeholder secrets to the dry runner (not echoed in output)', async () => {
      const { app, dryRunner } = await buildTestApp();

      await request(app)
        .post('/v2/dry-run')
        .set('Authorization', `Bearer ${userToken}`)
        .send({
          template: templateWithSecrets,
          values: {},
          directoryContents: [],
          secrets: placeholderSecrets,
        });

      // Dry runner receives secrets
      expect(dryRunner).toHaveBeenCalledWith(
        expect.objectContaining({
          secrets: expect.objectContaining({ NPM_TOKEN: 'placeholder-npm-token' }),
        }),
      );

      // Response body must not contain the placeholder secret value
      const callArgs = dryRunner.mock.calls[0][0];
      const responseHasSecret =
        JSON.stringify(callArgs.spec).includes('placeholder-npm-token') ||
        JSON.stringify(callArgs.output ?? {}).includes('placeholder-npm-token');
      expect(responseHasSecret).toBe(false);
    });

    it('encodes output directory-content as base64', async () => {
      const fileContent = Buffer.from('# Generated\n');
      const { app } = await buildTestApp({
        dryRunner: jest.fn().mockResolvedValue({
          log: [],
          output: {},
          directoryContents: [
            { path: 'README.md', executable: false, content: fileContent },
          ],
        }),
      });

      const response = await request(app)
        .post('/v2/dry-run')
        .set('Authorization', `Bearer ${userToken}`)
        .send({
          template: validDryRunTemplate,
          values: { repoName: 'my-repo' },
          directoryContents: [],
        });

      expect(response.status).toBe(200);
      expect(response.body.directoryContents[0].base64Content).toBe(
        fileContent.toString('base64'),
      );
    });

    it('does not invoke validateParameterSteps or dry runner when permissions are denied', async () => {
      const permissions = mockServices.permissions();
      jest.spyOn(permissions, 'authorize').mockResolvedValue([
        { result: AuthorizeResult.DENY },
      ]);
      const validateParameterSteps = jest.fn();
      const dryRunner = buildMockDryRunner();

      const { app } = await buildTestApp({
        permissions,
        validateParameterSteps,
        dryRunner,
      });

      await request(app)
        .post('/v2/dry-run')
        .set('Authorization', `Bearer ${userToken}`)
        .send({
          template: validDryRunTemplate,
          values: { repoName: 'my-repo' },
          directoryContents: [],
        });

      expect(validateParameterSteps).not.toHaveBeenCalled();
      expect(dryRunner).not.toHaveBeenCalled();
    });

    it('handles parameter schema with strict type constraints and returns 400 for invalid data', async () => {
      const { app } = await buildTestApp({
        validateParameterSteps: jest.fn().mockReturnValue({
          result: {
            valid: false,
            errors: [
              { message: 'does not meet minimum length of 3', property: 'instance.projectName' },
            ],
          },
          values: {},
        }),
      });

      const response = await request(app)
        .post('/v2/dry-run')
        .set('Authorization', `Bearer ${userToken}`)
        .send({
          template: templateWithStrictParams,
          values: { projectName: 'ab' }, // too short
          directoryContents: [],
        });

      expect(response.status).toBe(400);
      expect(response.body.errors).toBeDefined();
    });
  });
});
