/*
 * Copyright 2024 The Backstage Authors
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
  coreServices,
  createBackendFeatureLoader,
} from '@backstage/backend-plugin-api';
import { createBackend } from '@backstage/backend-defaults';

type Backend = ReturnType<typeof createBackend>;

/**
 * Conditional search feature loader — preserved from the original index.ts.
 * Loaded only when Elasticsearch is configured; otherwise the default in-memory
 * search engine is used.
 *
 * @internal
 */
export const searchLoader = createBackendFeatureLoader({
  deps: {
    config: coreServices.rootConfig,
  },
  *loader({ config }) {
    yield import('@backstage/plugin-search-backend');
    yield import('@backstage/plugin-search-backend-module-catalog');
    yield import('@backstage/plugin-search-backend-module-explore');
    yield import('@backstage/plugin-search-backend-module-techdocs');
    if (config.has('search.elasticsearch')) {
      yield import('@backstage/plugin-search-backend-module-elasticsearch');
    }
  },
});

/**
 * Registers every non-security backend feature onto the given backend instance.
 *
 * Security-sensitive modules (auth providers, permission policies) are
 * intentionally excluded and must be added separately via the appropriate
 * environment-specific composition (developmentComposition or
 * productionComposition).
 *
 * The auth-backend and permission-backend base plugins are included here
 * because they provide extension points that both compositions depend on.
 *
 * @internal
 */
export function addSharedFeatures(backend: Backend): void {
  // auth base plugin (providers are added by the composition)
  backend.add(import('@backstage/plugin-auth-backend'));

  // app
  backend.add(import('@backstage/plugin-app-backend'));

  // catalog
  backend.add(import('@backstage/plugin-catalog-backend-module-unprocessed'));
  backend.add(import('@backstage/plugin-catalog-backend-module-ai-model'));
  backend.add(
    import('@backstage/plugin-catalog-backend-module-scaffolder-entity-model'),
  );
  backend.add(import('@backstage/plugin-catalog-backend'));
  backend.add(import('@backstage/plugin-catalog-backend-module-logs'));

  // events
  backend.add(import('@backstage/plugin-events-backend'));

  // devtools
  backend.add(import('@backstage/plugin-devtools-backend'));

  // kubernetes
  backend.add(import('@backstage/plugin-kubernetes-backend'));

  // permission base plugin (policy is added by the composition)
  backend.add(import('@backstage/plugin-permission-backend'));

  // proxy
  backend.add(import('@backstage/plugin-proxy-backend'));

  // scaffolder
  backend.add(import('@backstage/plugin-scaffolder-backend'));
  backend.add(import('@backstage/plugin-scaffolder-backend-module-github'));
  backend.add(
    import('@backstage/plugin-scaffolder-backend-module-notifications'),
  );

  // catalog openapi
  backend.add(
    import('@backstage/plugin-catalog-backend-module-backstage-openapi'),
  );

  // search (conditional: Elasticsearch when configured)
  backend.add(searchLoader);

  // techdocs
  backend.add(import('@backstage/plugin-techdocs-backend'));
  backend.add(import('@backstage/plugin-techdocs-backend-module-zensical'));

  // signals and notifications
  backend.add(import('@backstage/plugin-signals-backend'));
  backend.add(import('@backstage/plugin-notifications-backend'));

  // pubsub and mcp
  backend.add(import('@backstage/plugin-events-backend-module-google-pubsub'));
  backend.add(import('@backstage/plugin-mcp-actions-backend'));

  // user settings
  backend.add(import('@backstage/plugin-user-settings-backend'));
}
