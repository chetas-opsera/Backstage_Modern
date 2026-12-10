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

import { AuditorService, HttpAuthService } from '@backstage/backend-plugin-api';
import { InputError } from '@backstage/errors';
import { LocationAnalyzer } from '@backstage/plugin-catalog-node';
import express from 'express';
import { z } from 'zod/v3';
import { locationInput, validateRequestBody } from './util';

/** @internal */
export interface LocationAnalysisRoutesOptions {
  locationAnalyzer: LocationAnalyzer;
  httpAuth: HttpAuthService;
  auditor: AuditorService;
}

/**
 * Mounts POST /analyze-location on the provided router.
 *
 * @internal
 */
export function attachLocationAnalysisRoutes(
  router: express.Router,
  options: LocationAnalysisRoutesOptions,
): void {
  const { locationAnalyzer, httpAuth, auditor } = options;

  router.post('/analyze-location', async (req, res) => {
    const auditorEvent = await auditor.createEvent({
      eventId: 'location-analyze',
      request: req,
    });

    try {
      const parsedBody = await validateRequestBody(
        req,
        z.object({
          location: locationInput,
          catalogFilename: z.string().optional(),
        }),
      );
      const credentials = await httpAuth.credentials(req);
      try {
        const output = await locationAnalyzer.analyzeLocation(
          parsedBody,
          credentials,
        );

        await auditorEvent?.success({
          meta: {
            output: output,
          },
        });

        res.status(200).json(output);
      } catch (err) {
        if (
          // Catch errors from parse-url library.
          err.name === 'Error' &&
          'subject_url' in err
        ) {
          throw new InputError('The given location.target is not a URL');
        }
        throw err;
      }
    } catch (err) {
      await auditorEvent?.fail({
        error: err,
      });
      throw err;
    }
  });
}
