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
import {
  NotFoundError,
  NotAllowedError,
} from '@backstage/errors';
import { mockServices } from '@backstage/backend-test-utils';
import {
  registerParameterSchemaRoutes,
  ParameterSchemaRouteContext,
} from './parameterSchemaRoutes';
import {
  baselineTemplate,
  templateWithNoParameters,
  templateWithPresentation,
  templateWithConditionalSteps,
  templateWithDefaultTitle,
  templateWithExperimentalDecorator,
} from './__fixtures__/parameterSchemaFixtures';
import { TemplateEntityV1beta3 } from '@backstage/plugin-scaffolder-common';

function buildApp(context: ParameterSchemaRouteContext): express.Express {
  const router = express.Router();
  registerParameterSchemaRoutes(router, context);
  const app = express();
  app.use(router);
  app.use(
    (
      err: Error,
      _req: express.Request,
      res: express.Response,
      _next: express.NextFunction,
    ) => {
      const status =
        err.name === 'NotFoundError'
          ? 404
          : err.name === 'AuthenticationError'
            ? 401
            : err.name === 'NotAllowedError'
              ? 403
              : 500;
      res.status(status).json({ error: { name: err.name, message: err.message } });
    },
  );
  return app;
}

describe('parameterSchemaRoutes', () => {
  const httpAuth = mockServices.httpAuth();
  const auditor = mockServices.auditor.mock();
  const logger = mockServices.logger.mock();

  describe('GET /v2/templates/:namespace/:kind/:name/parameter-schema', () => {
    it('returns the full schema for a baseline template with both steps visible', async () => {
      const authorizeTemplate = jest.fn().mockResolvedValue(baselineTemplate);
      const app = buildApp({ logger, httpAuth, auditor, authorizeTemplate });

      const response = await request(app).get(
        '/v2/templates/default/template/example/parameter-schema',
      );

      expect(response.status).toBe(200);
      expect(response.body.title).toBe('Example Template');
      expect(response.body.description).toBe(
        'An example template for testing',
      );
      expect(response.body.steps).toHaveLength(2);
      expect(response.body.steps[0].title).toBe('Step One');
      expect(response.body.steps[1].title).toBe(
        'Please enter the following information',
      );

      expect(authorizeTemplate).toHaveBeenCalledWith(
        expect.objectContaining({
          namespace: 'default',
          kind: 'template',
          name: 'example',
        }),
        expect.anything(),
      );
    });

    it('uses the default step title when the parameter step has no title', async () => {
      const authorizeTemplate = jest
        .fn()
        .mockResolvedValue(templateWithDefaultTitle);
      const app = buildApp({ logger, httpAuth, auditor, authorizeTemplate });

      const response = await request(app).get(
        '/v2/templates/default/template/default-title/parameter-schema',
      );

      expect(response.status).toBe(200);
      expect(response.body.steps).toHaveLength(1);
      expect(response.body.steps[0].title).toBe(
        'Please enter the following information',
      );
    });

    it('returns an empty steps array when authorizeTemplate removes all parameters', async () => {
      const filteredTemplate: TemplateEntityV1beta3 = {
        ...baselineTemplate,
        spec: {
          ...baselineTemplate.spec,
          parameters: [],
        },
      };
      const authorizeTemplate = jest.fn().mockResolvedValue(filteredTemplate);
      const app = buildApp({ logger, httpAuth, auditor, authorizeTemplate });

      const response = await request(app).get(
        '/v2/templates/default/template/example/parameter-schema',
      );

      expect(response.status).toBe(200);
      expect(response.body.steps).toHaveLength(0);
      expect(response.body.title).toBe('Example Template');
    });

    it('does not modify the filtered parameters or steps returned by authorizeTemplate', async () => {
      const filteredTemplate: TemplateEntityV1beta3 = {
        ...baselineTemplate,
        spec: {
          ...baselineTemplate.spec,
          parameters: [
            {
              title: 'Only Visible',
              type: 'object',
              properties: {
                repoUrl: { type: 'string' },
              },
            },
          ],
        },
      };
      const authorizeTemplate = jest.fn().mockResolvedValue(filteredTemplate);
      const app = buildApp({ logger, httpAuth, auditor, authorizeTemplate });

      const response = await request(app).get(
        '/v2/templates/default/template/example/parameter-schema',
      );

      expect(response.status).toBe(200);
      expect(response.body.steps).toHaveLength(1);
      expect(response.body.steps[0].title).toBe('Only Visible');
      expect(response.body.steps[0].schema.properties).toEqual({
        repoUrl: { type: 'string' },
      });
    });

    it('includes presentation when the template has spec.presentation', async () => {
      const authorizeTemplate = jest
        .fn()
        .mockResolvedValue(templateWithPresentation);
      const app = buildApp({ logger, httpAuth, auditor, authorizeTemplate });

      const response = await request(app).get(
        '/v2/templates/default/template/with-presentation/parameter-schema',
      );

      expect(response.status).toBe(200);
      expect(response.body.presentation).toEqual({
        buttonLabels: { createButtonText: 'Deploy' },
      });
    });

    it('omits presentation when the template has no spec.presentation', async () => {
      const authorizeTemplate = jest.fn().mockResolvedValue(baselineTemplate);
      const app = buildApp({ logger, httpAuth, auditor, authorizeTemplate });

      const response = await request(app).get(
        '/v2/templates/default/template/example/parameter-schema',
      );

      expect(response.status).toBe(200);
      expect(response.body).not.toHaveProperty('presentation');
    });

    it('returns an empty steps array when spec.parameters is absent', async () => {
      const authorizeTemplate = jest
        .fn()
        .mockResolvedValue(templateWithNoParameters);
      const app = buildApp({ logger, httpAuth, auditor, authorizeTemplate });

      const response = await request(app).get(
        '/v2/templates/default/template/no-params/parameter-schema',
      );

      expect(response.status).toBe(200);
      expect(response.body.steps).toHaveLength(0);
    });

    it('includes string when values in steps for conditional parameters', async () => {
      const authorizeTemplate = jest
        .fn()
        .mockResolvedValue(templateWithConditionalSteps);
      const app = buildApp({ logger, httpAuth, auditor, authorizeTemplate });

      const response = await request(app).get(
        '/v2/templates/default/template/conditional/parameter-schema',
      );

      expect(response.status).toBe(200);

      const steps = response.body.steps;
      // All three steps from the fixture are returned; it is the caller's
      // responsibility (through authorizeTemplate) to remove hidden steps.
      // The route preserves string and boolean when values verbatim.
      const awsStep = steps.find(
        (s: any) => s.schema && s.schema.title === 'AWS Step',
      );
      const hiddenStep = steps.find(
        (s: any) => s.schema && s.schema.title === 'Hidden Step',
      );

      expect(awsStep).toBeDefined();
      expect(awsStep.when).toBe("${{ parameters.provider === 'AWS' }}");

      expect(hiddenStep).toBeDefined();
      expect(hiddenStep.when).toBe(false);
    });

    it('omits the when property for steps whose when is not a string or boolean', async () => {
      const templateWithObjectWhen: TemplateEntityV1beta3 = {
        ...baselineTemplate,
        spec: {
          ...baselineTemplate.spec,
          parameters: [
            {
              title: 'Step A',
              type: 'object',
              when: { someObject: true } as any,
              properties: { field: { type: 'string' } },
            },
          ],
        },
      };
      const authorizeTemplate = jest
        .fn()
        .mockResolvedValue(templateWithObjectWhen);
      const app = buildApp({ logger, httpAuth, auditor, authorizeTemplate });

      const response = await request(app).get(
        '/v2/templates/default/template/example/parameter-schema',
      );

      expect(response.status).toBe(200);
      expect(response.body.steps[0]).not.toHaveProperty('when');
    });

    it('falls back to EXPERIMENTAL_formDecorators when formDecorators is absent', async () => {
      const authorizeTemplate = jest
        .fn()
        .mockResolvedValue(templateWithExperimentalDecorator);
      const app = buildApp({ logger, httpAuth, auditor, authorizeTemplate });

      const response = await request(app).get(
        '/v2/templates/default/template/experimental-decorator/parameter-schema',
      );

      expect(response.status).toBe(200);
      expect(response.body.formDecorators).toEqual([{ id: 'my-decorator' }]);
    });

    it('uses formDecorators over EXPERIMENTAL_formDecorators when both are set', async () => {
      const templateWithBothDecorators: TemplateEntityV1beta3 = {
        ...baselineTemplate,
        spec: {
          ...baselineTemplate.spec,
          formDecorators: [{ id: 'primary-decorator' }],
          EXPERIMENTAL_formDecorators: [{ id: 'experimental-decorator' }],
        },
      };
      const authorizeTemplate = jest
        .fn()
        .mockResolvedValue(templateWithBothDecorators);
      const app = buildApp({ logger, httpAuth, auditor, authorizeTemplate });

      const response = await request(app).get(
        '/v2/templates/default/template/example/parameter-schema',
      );

      expect(response.status).toBe(200);
      expect(response.body.formDecorators).toEqual([
        { id: 'primary-decorator' },
      ]);
    });

    it('propagates a NotFoundError from authorizeTemplate as a 404', async () => {
      const authorizeTemplate = jest
        .fn()
        .mockRejectedValue(
          new NotFoundError(
            'Template template:default/missing not found in catalog',
          ),
        );
      const app = buildApp({ logger, httpAuth, auditor, authorizeTemplate });

      const response = await request(app).get(
        '/v2/templates/default/template/missing/parameter-schema',
      );

      expect(response.status).toBe(404);
    });

    it('propagates a permission-denied error from authorizeTemplate as a 403', async () => {
      const authorizeTemplate = jest
        .fn()
        .mockRejectedValue(
          new NotAllowedError('Permission denied for template'),
        );
      const app = buildApp({ logger, httpAuth, auditor, authorizeTemplate });

      const response = await request(app).get(
        '/v2/templates/default/template/denied/parameter-schema',
      );

      expect(response.status).toBe(403);
    });

    it('emits a success auditor event on successful retrieval', async () => {
      const mockAuditorEvent = {
        success: jest.fn().mockResolvedValue(undefined),
        fail: jest.fn().mockResolvedValue(undefined),
      };
      const mockAuditor = {
        createEvent: jest.fn().mockResolvedValue(mockAuditorEvent),
      } as any;
      const authorizeTemplate = jest.fn().mockResolvedValue(baselineTemplate);
      const app = buildApp({
        logger,
        httpAuth,
        auditor: mockAuditor,
        authorizeTemplate,
      });

      await request(app).get(
        '/v2/templates/default/template/example/parameter-schema',
      );

      expect(mockAuditor.createEvent).toHaveBeenCalledWith(
        expect.objectContaining({
          eventId: 'template-parameter-schema',
          meta: { templateRef: 'template:default/example' },
        }),
      );
      expect(mockAuditorEvent.success).toHaveBeenCalledWith(
        expect.objectContaining({
          meta: { templateRef: 'Template:default/example' },
        }),
      );
      expect(mockAuditorEvent.fail).not.toHaveBeenCalled();
    });

    it('emits a failure auditor event when authorizeTemplate throws', async () => {
      const mockAuditorEvent = {
        success: jest.fn().mockResolvedValue(undefined),
        fail: jest.fn().mockResolvedValue(undefined),
      };
      const mockAuditor = {
        createEvent: jest.fn().mockResolvedValue(mockAuditorEvent),
      } as any;
      const error = new NotFoundError('Template not found');
      const authorizeTemplate = jest.fn().mockRejectedValue(error);
      const app = buildApp({
        logger,
        httpAuth,
        auditor: mockAuditor,
        authorizeTemplate,
      });

      await request(app).get(
        '/v2/templates/default/template/missing/parameter-schema',
      );

      expect(mockAuditorEvent.fail).toHaveBeenCalledWith(
        expect.objectContaining({ error }),
      );
      expect(mockAuditorEvent.success).not.toHaveBeenCalled();
    });

    it('uses template metadata name as title fallback when metadata.title is absent', async () => {
      const templateNoTitle: TemplateEntityV1beta3 = {
        ...baselineTemplate,
        metadata: {
          ...baselineTemplate.metadata,
          title: undefined,
          name: 'my-template-name',
        },
      };
      const authorizeTemplate = jest.fn().mockResolvedValue(templateNoTitle);
      const app = buildApp({ logger, httpAuth, auditor, authorizeTemplate });

      const response = await request(app).get(
        '/v2/templates/default/template/my-template-name/parameter-schema',
      );

      expect(response.status).toBe(200);
      expect(response.body.title).toBe('my-template-name');
    });
  });
});
