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

import {
  AuditorService,
  HttpAuthService,
} from '@backstage/backend-plugin-api';
import { stringifyEntityRef } from '@backstage/catalog-model';
import express from 'express';
import { EntitiesCatalog } from '../catalog/types';
import { basicEntityFilter, parseEntityFilterParams } from './request';
import { parseEntityFacetParams } from './request/parseEntityFacetParams';
import { parseEntityFacetsQuery } from './request/parseEntityFacetsQuery';
import { writeSingleEntityResponse } from './response';

/**
 * Options for the entity identity, ancestry, facet, and deletion route group.
 *
 * @internal
 */
export interface CreateEntityIdentityRoutesOptions {
  entitiesCatalog: EntitiesCatalog;
  httpAuth: HttpAuthService;
  auditor: AuditorService;
}

/**
 * Creates an Express router that handles entity identity, ancestry, facet,
 * and deletion routes. The returned router is intended to be mounted on the
 * catalog OpenAPI router.
 *
 * Routes registered:
 *   GET    /entities/by-uid/:uid
 *   DELETE /entities/by-uid/:uid
 *   GET    /entities/by-name/:kind/:namespace/:name
 *   GET    /entities/by-name/:kind/:namespace/:name/ancestry
 *   GET    /entity-facets
 *   POST   /entity-facets
 *
 * @internal
 */
export function createEntityIdentityRoutes(
  options: CreateEntityIdentityRoutesOptions,
): express.Router {
  const { entitiesCatalog, httpAuth, auditor } = options;

  const router = express.Router();

  router
    .get('/entities/by-uid/:uid', async (req, res) => {
      const { uid } = req.params;

      const auditorEvent = await auditor.createEvent({
        eventId: 'entity-fetch',
        request: req,
        meta: {
          queryType: 'by-uid',
          uid: uid,
        },
      });

      try {
        const { entities } = await entitiesCatalog.entities({
          filter: basicEntityFilter({ 'metadata.uid': uid }),
          credentials: await httpAuth.credentials(req),
        });

        writeSingleEntityResponse(res, entities, `No entity with uid ${uid}`);

        await auditorEvent?.success({
          meta: {
            // stringify to entity refs
            entities: entities.entities.reduce((arr, element) => {
              if (!element) {
                return arr;
              }

              if (typeof element === 'string') {
                arr.push(element);
                return arr;
              }

              arr.push(stringifyEntityRef(element));
              return arr;
            }, [] as string[]),
          },
        });
      } catch (err) {
        await auditorEvent?.fail({
          error: err,
        });
        throw err;
      }
    })
    .delete('/entities/by-uid/:uid', async (req, res) => {
      const { uid } = req.params;

      const auditorEvent = await auditor.createEvent({
        eventId: 'entity-mutate',
        severityLevel: 'medium',
        request: req,
        meta: {
          actionType: 'delete',
          uid: uid,
        },
      });

      try {
        await entitiesCatalog.removeEntityByUid(uid, {
          credentials: await httpAuth.credentials(req),
        });

        await auditorEvent?.success();

        res.status(204).end();
      } catch (err) {
        await auditorEvent?.fail({
          error: err,
        });
        throw err;
      }
    })
    .get('/entities/by-name/:kind/:namespace/:name', async (req, res) => {
      const { kind, namespace, name } = req.params;
      const entityRef = stringifyEntityRef({ kind, namespace, name });

      const auditorEvent = await auditor.createEvent({
        eventId: 'entity-fetch',
        request: req,
        meta: {
          queryType: 'by-name',
          entityRef: entityRef,
        },
      });

      try {
        const { items } = await entitiesCatalog.entitiesBatch({
          entityRefs: [stringifyEntityRef({ kind, namespace, name })],
          credentials: await httpAuth.credentials(req),
        });

        await auditorEvent?.success();

        writeSingleEntityResponse(
          res,
          items,
          `No entity named '${name}' found, with kind '${kind}' in namespace '${namespace}'`,
        );
      } catch (err) {
        await auditorEvent?.fail({
          error: err,
        });
        throw err;
      }
    })
    .get(
      '/entities/by-name/:kind/:namespace/:name/ancestry',
      async (req, res) => {
        const { kind, namespace, name } = req.params;
        const entityRef = stringifyEntityRef({ kind, namespace, name });

        const auditorEvent = await auditor.createEvent({
          eventId: 'entity-fetch',
          request: req,
          meta: {
            actionType: 'ancestry',
            entityRef: entityRef,
          },
        });

        try {
          const response = await entitiesCatalog.entityAncestry(entityRef, {
            credentials: await httpAuth.credentials(req),
          });

          await auditorEvent?.success({
            meta: {
              rootEntityRef: response.rootEntityRef,
              ancestry: response.items.map(ancestryLink => {
                return {
                  entityRef: stringifyEntityRef(ancestryLink.entity),
                  parentEntityRefs: ancestryLink.parentEntityRefs,
                };
              }),
            },
          });

          res.status(200).json(response);
        } catch (err) {
          await auditorEvent?.fail({
            error: err,
          });
          throw err;
        }
      },
    )
    .get('/entity-facets', async (req, res) => {
      const auditorEvent = await auditor.createEvent({
        eventId: 'entity-facets',
        request: req,
      });

      try {
        const response = await entitiesCatalog.facets({
          filter: parseEntityFilterParams(req.query),
          facets: parseEntityFacetParams(req.query),
          credentials: await httpAuth.credentials(req),
        });

        await auditorEvent?.success();

        res.status(200).json(response);
      } catch (err) {
        await auditorEvent?.fail({
          error: err,
        });
        throw err;
      }
    })
    .post('/entity-facets', async (req, res) => {
      const auditorEvent = await auditor.createEvent({
        eventId: 'entity-facets',
        request: req,
      });

      try {
        const { facets, filter } = parseEntityFacetsQuery(req.body ?? {});

        const response = await entitiesCatalog.facets({
          filter,
          facets,
          credentials: await httpAuth.credentials(req),
        });

        await auditorEvent?.success();

        res.status(200).json(response);
      } catch (err) {
        await auditorEvent?.fail({
          error: err,
        });
        throw err;
      }
    });

  return router;
}
