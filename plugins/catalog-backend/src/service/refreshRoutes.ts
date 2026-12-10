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
  AuthService,
  HttpAuthService,
} from '@backstage/backend-plugin-api';
import express from 'express';
import { RefreshService } from './types';

/** @internal */
export interface RefreshRoutesOptions {
  refreshService: RefreshService;
  auth: AuthService;
  httpAuth: HttpAuthService;
  auditor: AuditorService;
}

/**
 * Mounts POST /refresh on the provided router.
 *
 * @internal
 */
export function attachRefreshRoutes(
  router: express.Router,
  options: RefreshRoutesOptions,
): void {
  const { refreshService, auth, httpAuth, auditor } = options;

  // TODO: Potentially find a way to track the ancestor that gets refreshed to refresh this entity (as well as the child of that ancestor?)
  router.post('/refresh', async (req, res) => {
    const { authorizationToken, ...restBody } = req.body;

    const auditorEvent = await auditor.createEvent({
      eventId: 'entity-mutate',
      severityLevel: 'medium',
      meta: {
        queryType: 'refresh',
        entityRef: restBody.entityRef,
      },
      request: req,
    });

    try {
      const credentials = authorizationToken
        ? await auth.authenticate(authorizationToken)
        : await httpAuth.credentials(req);

      await refreshService.refresh({
        ...restBody,
        credentials,
      });

      await auditorEvent?.success();
      res.status(200).end();
    } catch (err) {
      await auditorEvent?.fail({ error: err });
      throw err;
    }
  });
}
