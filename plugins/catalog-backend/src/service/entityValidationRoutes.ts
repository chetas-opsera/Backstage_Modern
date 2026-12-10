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
  PermissionsService,
} from '@backstage/backend-plugin-api';
import {
  ANNOTATION_LOCATION,
  ANNOTATION_ORIGIN_LOCATION,
  Entity,
  parseLocationRef,
} from '@backstage/catalog-model';
import { serializeError } from '@backstage/errors';
import express from 'express';
import { z } from 'zod/v3';
import { CatalogProcessingOrchestrator } from '../processing/types';
import { validateEntityEnvelope } from '../processing/util';
import { AuthorizedValidationService } from './AuthorizedValidationService';
import { validateRequestBody } from './util';

/** @internal */
export interface EntityValidationRoutesOptions {
  orchestrator: CatalogProcessingOrchestrator;
  permissionsService: PermissionsService;
  httpAuth: HttpAuthService;
  auditor: AuditorService;
}

/**
 * Mounts POST /validate-entity on the provided router.
 *
 * @internal
 */
export function attachEntityValidationRoutes(
  router: express.Router,
  options: EntityValidationRoutesOptions,
): void {
  const { orchestrator, permissionsService, httpAuth, auditor } = options;

  router.post('/validate-entity', async (req, res) => {
    const auditorEvent = await auditor.createEvent({
      eventId: 'entity-validate',
      request: req,
    });

    try {
      const bodySchema = z.object({
        entity: z.unknown(),
        location: z.string(),
      });

      let body: z.infer<typeof bodySchema>;
      let entity: Entity;
      let location: { type: string; target: string };
      try {
        body = await validateRequestBody(req, bodySchema);
        entity = validateEntityEnvelope(body.entity);
        location = parseLocationRef(body.location);
        if (location.type !== 'url')
          throw new TypeError(
            `Invalid location ref ${body.location}, only 'url:<target>' is supported, e.g. url:https://host/path`,
          );
      } catch (err) {
        await auditorEvent?.fail({
          error: err,
        });

        return res.status(400).json({
          errors: [serializeError(err)],
        });
      }

      const credentials = await httpAuth.credentials(req);
      const authorizedValidationService = new AuthorizedValidationService(
        orchestrator,
        permissionsService,
      );
      const processingResult = await authorizedValidationService.process(
        {
          entity: {
            ...entity,
            metadata: {
              ...entity.metadata,
              annotations: {
                ...entity.metadata.annotations,
                [ANNOTATION_LOCATION]: body.location,
                [ANNOTATION_ORIGIN_LOCATION]: body.location,
              },
            },
          },
        },
        credentials,
      );

      if (!processingResult.ok) {
        const errors = processingResult.errors.map(e => serializeError(e));

        await auditorEvent?.fail({
          // TODO(Rugvip): Seems like there aren't proper types for AggregateError yet
          error: (AggregateError as any)(errors, 'Could not validate entity'),
        });

        return res.status(400).json({
          errors,
        });
      }

      await auditorEvent?.success();

      return res.status(200).end();
    } catch (err) {
      await auditorEvent?.fail({
        error: err,
      });
      throw err;
    }
  });
}
