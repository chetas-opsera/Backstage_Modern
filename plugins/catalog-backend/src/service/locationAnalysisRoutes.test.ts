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

import { MiddlewareFactory } from '@backstage/backend-defaults/rootHttpRouter';
import {
  mockCredentials,
  mockServices,
} from '@backstage/backend-test-utils';
import { LocationAnalyzer } from '@backstage/plugin-catalog-node';
import express from 'express';
import request from 'supertest';
import { createLocationAnalysisRoutes } from './locationAnalysisRoutes';

const middleware = MiddlewareFactory.create({
  logger: mockServices.logger.mock(),
  config: mockServices.rootConfig(),
});

describe('createLocationAnalysisRoutes', () => {
  let locationAnalyzer: jest.Mocked<LocationAnalyzer>;
  let app: express.Express;

  beforeEach(() => {
    locationAnalyzer = { analyzeLocation: jest.fn() };

    const router = createLocationAnalysisRoutes({
      httpAuth: mockServices.httpAuth(),
      locationAnalyzer,
      auditor: mockServices.auditor.mock(),
    });
    router.use(middleware.error());
    app = express().use(express.json()).use(router);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('POST /analyze-location', () => {
    it('returns the analysis result for a valid URL location', async () => {
      const analysisOutput = {
        existingEntityFiles: [],
        generateEntities: [
          {
            entity: {
              apiVersion: 'backstage.io/v1alpha1',
              kind: 'Component',
              metadata: { name: 'my-service' },
              spec: { type: 'service', lifecycle: 'experimental', owner: 'user:default/me' },
            },
            fields: [],
          },
        ],
      };
      locationAnalyzer.analyzeLocation.mockResolvedValue(analysisOutput as any);

      const response = await request(app)
        .post('/analyze-location')
        .send({ location: { type: 'url', target: 'https://example.com/catalog-info.yaml' } });

      expect(response.status).toBe(200);
      expect(response.body).toEqual(analysisOutput);
      expect(locationAnalyzer.analyzeLocation).toHaveBeenCalledWith(
        { location: { type: 'url', target: 'https://example.com/catalog-info.yaml' } },
        mockCredentials.user(),
      );
    });

    it('returns 400 with InputError when the URL cannot be parsed', async () => {
      const parseUrlError = new Error('parse-url error');
      (parseUrlError as any).subject_url = 'not a url';
      locationAnalyzer.analyzeLocation.mockRejectedValue(parseUrlError);

      const response = await request(app)
        .post('/analyze-location')
        .send({ location: { type: 'url', target: 'not a url' } });

      expect(response.status).toBe(400);
      expect(response.body.error.message).toMatch(
        /The given location.target is not a URL/,
      );
    });

    it('re-throws errors that are not URL parse errors', async () => {
      const unexpectedError = new Error('Something went wrong');
      locationAnalyzer.analyzeLocation.mockRejectedValue(unexpectedError);

      const response = await request(app)
        .post('/analyze-location')
        .send({ location: { type: 'url', target: 'https://example.com/catalog-info.yaml' } });

      expect(response.status).toBe(500);
    });

    it('returns 400 for a malformed request body', async () => {
      const response = await request(app)
        .post('/analyze-location')
        .send({ location: { type: 'url' } }); // missing target

      expect(response.status).toBe(400);
      expect(locationAnalyzer.analyzeLocation).not.toHaveBeenCalled();
    });

    it('emits an audit success event when analysis succeeds', async () => {
      locationAnalyzer.analyzeLocation.mockResolvedValue({
        existingEntityFiles: [],
        generateEntities: [],
      } as any);
      const auditor = mockServices.auditor.mock();
      const auditEventMock = {
        success: jest.fn().mockResolvedValue(undefined),
        fail: jest.fn().mockResolvedValue(undefined),
      };
      auditor.createEvent = jest.fn().mockResolvedValue(auditEventMock);

      const router = createLocationAnalysisRoutes({
        httpAuth: mockServices.httpAuth(),
        locationAnalyzer,
        auditor,
      });
      router.use(middleware.error());
      const testApp = express().use(express.json()).use(router);

      const response = await request(testApp)
        .post('/analyze-location')
        .send({ location: { type: 'url', target: 'https://example.com/catalog-info.yaml' } });

      expect(response.status).toBe(200);
      expect(auditEventMock.success).toHaveBeenCalledTimes(1);
      expect(auditEventMock.fail).not.toHaveBeenCalled();
    });

    it('emits an audit failure event when analysis fails', async () => {
      const parseUrlError = new Error('parse-url error');
      (parseUrlError as any).subject_url = 'not a url';
      locationAnalyzer.analyzeLocation.mockRejectedValue(parseUrlError);

      const auditor = mockServices.auditor.mock();
      const auditEventMock = {
        success: jest.fn().mockResolvedValue(undefined),
        fail: jest.fn().mockResolvedValue(undefined),
      };
      auditor.createEvent = jest.fn().mockResolvedValue(auditEventMock);

      const router = createLocationAnalysisRoutes({
        httpAuth: mockServices.httpAuth(),
        locationAnalyzer,
        auditor,
      });
      router.use(middleware.error());
      const testApp = express().use(express.json()).use(router);

      const response = await request(testApp)
        .post('/analyze-location')
        .send({ location: { type: 'url', target: 'not a url' } });

      expect(response.status).toBe(400);
      expect(auditEventMock.fail).toHaveBeenCalledTimes(1);
      expect(auditEventMock.success).not.toHaveBeenCalled();
    });

    it('passes the catalogFilename option to the analyzer when provided', async () => {
      locationAnalyzer.analyzeLocation.mockResolvedValue({
        existingEntityFiles: [],
        generateEntities: [],
      } as any);

      const response = await request(app)
        .post('/analyze-location')
        .send({
          location: { type: 'url', target: 'https://example.com/' },
          catalogFilename: 'my-catalog.yaml',
        });

      expect(response.status).toBe(200);
      expect(locationAnalyzer.analyzeLocation).toHaveBeenCalledWith(
        {
          location: { type: 'url', target: 'https://example.com/' },
          catalogFilename: 'my-catalog.yaml',
        },
        mockCredentials.user(),
      );
    });
  });
});
