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
import { mockServices } from '@backstage/backend-test-utils';
import {
  ANNOTATION_LOCATION,
  ANNOTATION_ORIGIN_LOCATION,
  Entity,
} from '@backstage/catalog-model';
import { AuthorizeResult } from '@backstage/plugin-permission-common';
import { ServerPermissionClient } from '@backstage/plugin-permission-node';
import express from 'express';
import request from 'supertest';
import { CatalogProcessingOrchestrator } from '../processing/types';
import { createEntityValidationRoutes } from './entityValidationRoutes';

const middleware = MiddlewareFactory.create({
  logger: mockServices.logger.mock(),
  config: mockServices.rootConfig(),
});

describe('createEntityValidationRoutes', () => {
  let orchestrator: jest.Mocked<CatalogProcessingOrchestrator>;
  let app: express.Express;

  beforeEach(() => {
    orchestrator = { process: jest.fn() };

    const router = createEntityValidationRoutes({
      httpAuth: mockServices.httpAuth(),
      orchestrator,
      permissionsService: mockServices.permissions(),
      auditor: mockServices.auditor.mock(),
    });
    router.use(middleware.error());
    app = express().use(express.json()).use(router);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('POST /validate-entity', () => {
    describe('valid entity', () => {
      it('returns 200 for a valid entity with url location', async () => {
        const entity: Entity = {
          apiVersion: 'backstage.io/v1alpha1',
          kind: 'Component',
          metadata: { name: 'my-service' },
        };

        orchestrator.process.mockResolvedValue({
          ok: true,
          state: {},
          completedEntity: entity,
          deferredEntities: [],
          refreshKeys: [],
          relations: [],
          errors: [],
        });

        const response = await request(app)
          .post('/validate-entity')
          .send({ entity, location: 'url:https://example.com/catalog-info.yaml' });

        expect(response.status).toBe(200);
        expect(orchestrator.process).toHaveBeenCalledTimes(1);
        expect(orchestrator.process).toHaveBeenCalledWith({
          entity: {
            ...entity,
            metadata: {
              ...entity.metadata,
              annotations: {
                [ANNOTATION_LOCATION]: 'url:https://example.com/catalog-info.yaml',
                [ANNOTATION_ORIGIN_LOCATION]: 'url:https://example.com/catalog-info.yaml',
              },
            },
          },
        });
      });
    });

    describe('server-assigned location annotations', () => {
      it('overrides entity-supplied location annotations with server-assigned values', async () => {
        const entity: Entity = {
          apiVersion: 'backstage.io/v1alpha1',
          kind: 'Component',
          metadata: {
            name: 'my-service',
            annotations: {
              [ANNOTATION_LOCATION]: 'file:/etc/some-file',
              [ANNOTATION_ORIGIN_LOCATION]: 'file:/etc/some-file',
              'custom.io/annotation': 'retained',
            },
          },
        };

        orchestrator.process.mockResolvedValue({
          ok: true,
          state: {},
          completedEntity: entity,
          deferredEntities: [],
          refreshKeys: [],
          relations: [],
          errors: [],
        });

        const response = await request(app)
          .post('/validate-entity')
          .send({ entity, location: 'url:https://example.com/catalog-info.yaml' });

        expect(response.status).toBe(200);
        expect(orchestrator.process).toHaveBeenCalledWith({
          entity: {
            ...entity,
            metadata: {
              ...entity.metadata,
              annotations: {
                'custom.io/annotation': 'retained',
                [ANNOTATION_LOCATION]: 'url:https://example.com/catalog-info.yaml',
                [ANNOTATION_ORIGIN_LOCATION]: 'url:https://example.com/catalog-info.yaml',
              },
            },
          },
        });
      });
    });

    describe('invalid entity', () => {
      it('returns 400 with error list when processing fails', async () => {
        const entity: Entity = {
          apiVersion: 'backstage.io/v1alpha1',
          kind: 'Component',
          metadata: { name: 'invalid*name' },
        };

        orchestrator.process.mockResolvedValue({
          ok: false,
          errors: [new Error('Invalid entity name')],
        });

        const response = await request(app)
          .post('/validate-entity')
          .send({ entity, location: 'url:https://example.com/catalog-info.yaml' });

        expect(response.status).toBe(400);
        expect(response.body.errors).toHaveLength(1);
        expect(response.body.errors[0].message).toBe('Invalid entity name');
      });

      it('returns 400 with serialized errors for AggregateError-style payloads', async () => {
        const entity: Entity = {
          apiVersion: 'backstage.io/v1alpha1',
          kind: 'Component',
          metadata: { name: 'my-service' },
        };

        orchestrator.process.mockResolvedValue({
          ok: false,
          errors: [
            new Error('First validation error'),
            new Error('Second validation error'),
          ],
        });

        const response = await request(app)
          .post('/validate-entity')
          .send({ entity, location: 'url:https://example.com/catalog-info.yaml' });

        expect(response.status).toBe(400);
        expect(response.body.errors).toHaveLength(2);
        expect(response.body.errors[0].message).toBe('First validation error');
        expect(response.body.errors[1].message).toBe('Second validation error');
      });
    });

    describe('invalid request', () => {
      it('returns 400 when entity is null', async () => {
        const response = await request(app)
          .post('/validate-entity')
          .send({ entity: null, location: 'url:https://example.com/catalog-info.yaml' });

        expect(response.status).toBe(400);
        expect(response.body.errors).toHaveLength(1);
        expect(orchestrator.process).not.toHaveBeenCalled();
      });

      it('returns 400 when location is not provided', async () => {
        const entity: Entity = {
          apiVersion: 'backstage.io/v1alpha1',
          kind: 'Component',
          metadata: { name: 'my-service' },
        };

        const response = await request(app)
          .post('/validate-entity')
          .send({ entity, location: null });

        expect(response.status).toBe(400);
        expect(response.body.errors).toHaveLength(1);
        expect(orchestrator.process).not.toHaveBeenCalled();
      });

      it('returns 400 when location type is not url', async () => {
        const entity: Entity = {
          apiVersion: 'backstage.io/v1alpha1',
          kind: 'Component',
          metadata: { name: 'my-service' },
        };

        const response = await request(app)
          .post('/validate-entity')
          .send({ entity, location: 'file:/etc/some-file' });

        expect(response.status).toBe(400);
        expect(response.body.errors).toHaveLength(1);
        expect(response.body.errors[0].message).toContain(
          "only 'url:<target>' is supported",
        );
        expect(orchestrator.process).not.toHaveBeenCalled();
      });
    });

    describe('permission denial', () => {
      it('returns 403 when permissionsService denies the request', async () => {
        const entity: Entity = {
          apiVersion: 'backstage.io/v1alpha1',
          kind: 'Component',
          metadata: { name: 'my-service' },
        };

        const permissionsService = {
          authorize: jest
            .fn()
            .mockResolvedValue([{ result: AuthorizeResult.DENY }]),
        } as unknown as ServerPermissionClient;

        const router = createEntityValidationRoutes({
          httpAuth: mockServices.httpAuth(),
          orchestrator,
          permissionsService,
          auditor: mockServices.auditor.mock(),
        });
        router.use(middleware.error());
        const deniedApp = express().use(express.json()).use(router);

        const response = await request(deniedApp)
          .post('/validate-entity')
          .send({ entity, location: 'url:https://example.com/catalog-info.yaml' });

        expect(response.status).toBe(403);
        expect(orchestrator.process).not.toHaveBeenCalled();
      });

      it('does not emit an audit success event when permission is denied', async () => {
        const entity: Entity = {
          apiVersion: 'backstage.io/v1alpha1',
          kind: 'Component',
          metadata: { name: 'my-service' },
        };

        const permissionsService = {
          authorize: jest
            .fn()
            .mockResolvedValue([{ result: AuthorizeResult.DENY }]),
        } as unknown as ServerPermissionClient;

        const auditor = mockServices.auditor.mock();
        const auditEventMock = {
          success: jest.fn().mockResolvedValue(undefined),
          fail: jest.fn().mockResolvedValue(undefined),
        };
        auditor.createEvent = jest.fn().mockResolvedValue(auditEventMock);

        const router = createEntityValidationRoutes({
          httpAuth: mockServices.httpAuth(),
          orchestrator,
          permissionsService,
          auditor,
        });
        router.use(middleware.error());
        const deniedApp = express().use(express.json()).use(router);

        const response = await request(deniedApp)
          .post('/validate-entity')
          .send({ entity, location: 'url:https://example.com/catalog-info.yaml' });

        expect(response.status).toBe(403);
        expect(auditEventMock.success).not.toHaveBeenCalled();
        expect(auditEventMock.fail).toHaveBeenCalledTimes(1);
      });
    });

    describe('audit events', () => {
      it('emits an audit success event when validation passes', async () => {
        const entity: Entity = {
          apiVersion: 'backstage.io/v1alpha1',
          kind: 'Component',
          metadata: { name: 'my-service' },
        };

        orchestrator.process.mockResolvedValue({
          ok: true,
          state: {},
          completedEntity: entity,
          deferredEntities: [],
          refreshKeys: [],
          relations: [],
          errors: [],
        });

        const auditor = mockServices.auditor.mock();
        const auditEventMock = {
          success: jest.fn().mockResolvedValue(undefined),
          fail: jest.fn().mockResolvedValue(undefined),
        };
        auditor.createEvent = jest.fn().mockResolvedValue(auditEventMock);

        const router = createEntityValidationRoutes({
          httpAuth: mockServices.httpAuth(),
          orchestrator,
          permissionsService: mockServices.permissions(),
          auditor,
        });
        router.use(middleware.error());
        const testApp = express().use(express.json()).use(router);

        const response = await request(testApp)
          .post('/validate-entity')
          .send({ entity, location: 'url:https://example.com/catalog-info.yaml' });

        expect(response.status).toBe(200);
        expect(auditEventMock.success).toHaveBeenCalledTimes(1);
        expect(auditEventMock.fail).not.toHaveBeenCalled();
      });

      it('emits an audit failure event when processing returns errors', async () => {
        const entity: Entity = {
          apiVersion: 'backstage.io/v1alpha1',
          kind: 'Component',
          metadata: { name: 'invalid*name' },
        };

        orchestrator.process.mockResolvedValue({
          ok: false,
          errors: [new Error('Invalid entity name')],
        });

        const auditor = mockServices.auditor.mock();
        const auditEventMock = {
          success: jest.fn().mockResolvedValue(undefined),
          fail: jest.fn().mockResolvedValue(undefined),
        };
        auditor.createEvent = jest.fn().mockResolvedValue(auditEventMock);

        const router = createEntityValidationRoutes({
          httpAuth: mockServices.httpAuth(),
          orchestrator,
          permissionsService: mockServices.permissions(),
          auditor,
        });
        router.use(middleware.error());
        const testApp = express().use(express.json()).use(router);

        const response = await request(testApp)
          .post('/validate-entity')
          .send({ entity, location: 'url:https://example.com/catalog-info.yaml' });

        expect(response.status).toBe(400);
        expect(auditEventMock.fail).toHaveBeenCalledTimes(1);
        expect(auditEventMock.success).not.toHaveBeenCalled();
      });
    });
  });
});
