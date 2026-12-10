/*
 * Copyright 2020 The Backstage Authors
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
  AuthService,
  HttpAuthService,
  LoggerService,
  PermissionsService,
} from '@backstage/backend-plugin-api';
import { stringifyEntityRef } from '@backstage/catalog-model';
import { Config } from '@backstage/config';
import { LocationAnalyzer } from '@backstage/plugin-catalog-node';
import express from 'express';
import yn from 'yn';
import { Cursor, EntitiesCatalog } from '../catalog/types';
import { CatalogProcessingOrchestrator } from '../processing/types';
import { createOpenApiRouter } from '../schema/openapi';
import {
  basicEntityFilter,
  entitiesBatchRequest,
  parseEntityFilterParams,
  parseEntityTransformParams,
  parseQueryEntitiesParams,
} from './request';
import { parseEntityFacetParams } from './request/parseEntityFacetParams';
import { parseEntityFacetsQuery } from './request/parseEntityFacetsQuery';
import { parseEntityOrderParams } from './request/parseEntityOrderParams';
import { parseEntityPaginationParams } from './request/parseEntityPaginationParams';
import {
  createEntityArrayJsonStream,
  writeEntitiesResponse,
  writeSingleEntityResponse,
} from './response';
import { LocationService, RefreshService } from './types';
import {
  disallowReadonlyMode,
  encodeCursor,
  locationInput,
  validateRequestBody,
} from './util';
import {
  encodeLocationQueryCursor,
  parseLocationQuery,
} from './request/parseLocationQuery';
import { parseEntityQuery } from './request/parseEntityQuery';
import { createRefreshRoutes } from './refreshRoutes';
import { createLocationAnalysisRoutes } from './locationAnalysisRoutes';
import { createEntityValidationRoutes } from './entityValidationRoutes';

/**
 * Options used by {@link createRouter}.
 */
export interface RouterOptions {
  entitiesCatalog: EntitiesCatalog;
  locationAnalyzer: LocationAnalyzer;
  locationService: LocationService;
  orchestrator: CatalogProcessingOrchestrator;
  refreshService: RefreshService;
  logger: LoggerService;
  config: Config;
  auth: AuthService;
  httpAuth: HttpAuthService;
  permissionsService: PermissionsService;
  auditor: AuditorService;
}

/**
 * Creates a catalog router.
 */
export async function createRouter(
  options: RouterOptions,
): Promise<express.Router> {
  const router = await createOpenApiRouter({
    validatorOptions: {
      // We want the spec to be up to date with the expected value, but the return type needs
      //  to be controlled by the router implementation not the request validator.
      ignorePaths: /^\/validate-entity\/?$/,
    },
  });
  const {
    entitiesCatalog,
    locationAnalyzer,
    locationService,
    orchestrator,
    refreshService,
    config,
    logger,
    permissionsService,
    auth,
    httpAuth,
    auditor,
  } = options;

  const readonlyEnabled =
    config.getOptionalBoolean('catalog.readonly') || false;
  if (readonlyEnabled) {
    logger.info('Catalog is running in readonly mode');
  }

  router.use(createRefreshRoutes({ auth, httpAuth, refreshService, auditor }));

  router
    .get('/entities', async (req, res) => {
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
    })
    .post('/entities/by-query', async (req, res) => {
      const auditorEvent = await auditor.createEvent({
        eventId: 'entity-fetch',
        request: req,
        meta: {
          queryType: 'by-query',
        },
      });

      try {
        const credentials = await httpAuth.credentials(req);
        const { fields: rawFields, ...parsed } = parseEntityQuery(
          req.body ?? {},
        );
        const fields = rawFields?.length
          ? parseEntityTransformParams({ fields: rawFields })
          : undefined;

        const { items, pageInfo, totalItems } =
          await entitiesCatalog.queryEntities({
            credentials,
            fields,
            ...parsed,
          });

        const meta = {
          totalItems,
          pageInfo: {
            ...(pageInfo.nextCursor && {
              nextCursor: encodeCursor(pageInfo.nextCursor),
            }),
            ...(pageInfo.prevCursor && {
              prevCursor: encodeCursor(pageInfo.prevCursor),
            }),
          },
        };

        await auditorEvent?.success({ meta });

        await writeEntitiesResponse({
          res,
          items,
          responseWrapper: entities => ({
            items: entities,
            ...meta,
          }),
        });
      } catch (err) {
        await auditorEvent?.fail({ error: err });
        throw err;
      }
    })
    .get('/entities/by-query', async (req, res) => {
      const auditorEvent = await auditor.createEvent({
        eventId: 'entity-fetch',
        request: req,
        meta: {
          queryType: 'by-query',
        },
      });

      try {
        const { items, pageInfo, totalItems } =
          await entitiesCatalog.queryEntities({
            limit: req.query.limit,
            offset: req.query.offset,
            ...parseQueryEntitiesParams(req.query),
            credentials: await httpAuth.credentials(req),
          });

        const meta = {
          totalItems,
          pageInfo: {
            ...(pageInfo.nextCursor && {
              nextCursor: encodeCursor(pageInfo.nextCursor),
            }),
            ...(pageInfo.prevCursor && {
              prevCursor: encodeCursor(pageInfo.prevCursor),
            }),
          },
        };

        await auditorEvent?.success({
          // Let's not log out the entities since this can make the log very big
          meta,
        });

        await writeEntitiesResponse({
          res,
          items,
          responseWrapper: entities => ({
            items: entities,
            ...meta,
          }),
        });
      } catch (err) {
        await auditorEvent?.fail({
          error: err,
        });
        throw err;
      }
    })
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
    .post('/entities/by-refs', async (req, res) => {
      const auditorEvent = await auditor.createEvent({
        eventId: 'entity-fetch',
        request: req,
        meta: {
          queryType: 'by-refs',
        },
      });

      try {
        const request = entitiesBatchRequest(req);
        const parsedFilter = parseEntityFilterParams(req.query);
        const combinedFilter =
          parsedFilter && request.filter
            ? { $all: [parsedFilter, request.filter] }
            : parsedFilter ?? request.filter;
        const { items } = await entitiesCatalog.entitiesBatch({
          entityRefs: request.entityRefs,
          filter: combinedFilter,
          fields: parseEntityTransformParams(req.query, request.fields),
          credentials: await httpAuth.credentials(req),
        });

        await auditorEvent?.success({
          meta: {
            ...request,
          },
        });

        await writeEntitiesResponse({
          res,
          items,
          responseWrapper: entities => ({
            items: entities,
          }),
        });
      } catch (err) {
        await auditorEvent?.fail({
          error: err,
        });
        throw err;
      }
    })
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

  router
    .post('/locations', async (req, res) => {
      const location = await validateRequestBody(req, locationInput);
      const dryRun = yn(req.query.dryRun, { default: false });
      const onConflict = req.query.onConflict;

      const auditorEvent = await auditor.createEvent({
        eventId: 'location-mutate',
        severityLevel: dryRun ? 'low' : 'medium',
        request: req,
        meta: {
          actionType: 'create',
          location: location,
          isDryRun: dryRun,
        },
      });

      try {
        // when in dryRun addLocation is effectively a read operation so we don't
        // need to disallow readonly
        if (!dryRun) {
          disallowReadonlyMode(readonlyEnabled);
        }

        const output = await locationService.createLocation(location, dryRun, {
          onConflict,
          credentials: await httpAuth.credentials(req),
        });

        await auditorEvent?.success({
          meta: {
            location: output.location,
          },
        });

        res.status(201).json(output);
      } catch (err) {
        await auditorEvent?.fail({
          error: err,
          meta: {
            location: location,
            isDryRun: dryRun,
          },
        });
        throw err;
      }
    })
    .get('/locations', async (req, res) => {
      const auditorEvent = await auditor.createEvent({
        eventId: 'location-fetch',
        request: req,
        meta: {
          queryType: 'all',
        },
      });

      try {
        const locations = await locationService.listLocations({
          credentials: await httpAuth.credentials(req),
        });

        await auditorEvent?.success();

        res.status(200).json(locations.map(l => ({ data: l })));
      } catch (err) {
        await auditorEvent?.fail({
          error: err,
        });
        throw err;
      }
    })

    .post('/locations/by-query', async (req, res) => {
      const auditorEvent = await auditor.createEvent({
        eventId: 'location-fetch',
        request: req,
        meta: {
          queryType: 'by-query',
        },
      });

      try {
        const request = parseLocationQuery(req.body ?? {});
        const result = await locationService.queryLocations({
          ...request,
          limit: request.limit + 1,
          credentials: await httpAuth.credentials(req),
        });

        const hasNextPage = result.items.length > request.limit;
        const items = hasNextPage
          ? result.items.slice(0, request.limit)
          : result.items;
        const nextCursor = hasNextPage
          ? encodeLocationQueryCursor({
              limit: request.limit,
              afterId: items[items.length - 1].id,
              query: request.query,
            })
          : undefined;

        await auditorEvent?.success();

        res.status(200).json({
          items,
          totalItems: result.totalItems,
          pageInfo: {
            nextCursor,
          },
        });
      } catch (err) {
        await auditorEvent?.fail({ error: err });
        throw err;
      }
    })

    .get('/locations/:id', async (req, res) => {
      const { id } = req.params;

      const auditorEvent = await auditor.createEvent({
        eventId: 'location-fetch',
        request: req,
        meta: {
          queryType: 'by-id',
          id: id,
        },
      });

      try {
        const output = await locationService.getLocation(id, {
          credentials: await httpAuth.credentials(req),
        });

        await auditorEvent?.success({
          meta: {
            output: output,
          },
        });

        res.status(200).json(output);
      } catch (err) {
        await auditorEvent?.fail({
          error: err,
        });
        throw err;
      }
    })
    .put('/locations/:id', async (req, res) => {
      const { id } = req.params;
      const location = await validateRequestBody(req, locationInput);

      const auditorEvent = await auditor.createEvent({
        eventId: 'location-mutate',
        severityLevel: 'medium',
        request: req,
        meta: {
          actionType: 'update',
          id,
          location,
        },
      });

      disallowReadonlyMode(readonlyEnabled);

      try {
        const output = await locationService.updateLocation(id, location, {
          credentials: await httpAuth.credentials(req),
        });

        await auditorEvent?.success({ meta: { location: output } });

        res.status(200).json(output);
      } catch (err) {
        await auditorEvent?.fail({ error: err });
        throw err;
      }
    })
    .delete('/locations/:id', async (req, res) => {
      const { id } = req.params;

      const auditorEvent = await auditor.createEvent({
        eventId: 'location-mutate',
        severityLevel: 'medium',
        request: req,
        meta: {
          actionType: 'delete',
          id: id,
        },
      });

      disallowReadonlyMode(readonlyEnabled);

      try {
        await locationService.deleteLocation(id, {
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
    .get('/locations/by-entity/:kind/:namespace/:name', async (req, res) => {
      const { kind, namespace, name } = req.params;
      const locationRef = `${kind}:${namespace}/${name}`;

      const auditorEvent = await auditor.createEvent({
        eventId: 'location-fetch',
        request: req,
        meta: {
          queryType: 'by-entity',
          locationRef: locationRef,
        },
      });

      try {
        const output = await locationService.getLocationByEntity(
          { kind, namespace, name },
          { credentials: await httpAuth.credentials(req) },
        );

        await auditorEvent?.success({
          meta: {
            output: output,
          },
        });

        res.status(200).json(output);
      } catch (err) {
        await auditorEvent?.fail({
          error: err,
        });
        throw err;
      }
    });

  router.use(
    createLocationAnalysisRoutes({ httpAuth, locationAnalyzer, auditor }),
  );

  router.use(
    createEntityValidationRoutes({
      httpAuth,
      orchestrator,
      permissionsService,
      auditor,
    }),
  );

  return router;
}
