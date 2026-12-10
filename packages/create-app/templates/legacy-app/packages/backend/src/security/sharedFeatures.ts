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

import { createBackend } from '@backstage/backend-defaults';

type Backend = ReturnType<typeof createBackend>;

/**
 * Registers every non-security backend feature onto the given backend instance.
 *
 * Security-sensitive modules (auth providers, permission policies) are
 * intentionally excluded and must be added separately via the appropriate
 * environment-specific composition (applyDevelopmentComposition or
 * applyProductionComposition).
 *
 * The auth-backend and permission-backend base plugins are included here
 * because they provide extension points that both compositions depend on.
 */
export function addSharedFeatures(backend: Backend): void {
  // app
  backend.add(import('@backstage/plugin-app-backend'));

  // proxy
  backend.add(import('@backstage/plugin-proxy-backend'));

  // scaffolder plugin
  backend.add(import('@backstage/plugin-scaffolder-backend'));
  backend.add(import('@backstage/plugin-scaffolder-backend-module-github'));
  backend.add(
    import('@backstage/plugin-scaffolder-backend-module-notifications'),
  );

  // techdocs plugin
  backend.add(import('@backstage/plugin-techdocs-backend'));

  // auth base plugin (providers are added by the composition)
  backend.add(import('@backstage/plugin-auth-backend'));

  // catalog plugin
  backend.add(import('@backstage/plugin-catalog-backend'));
  backend.add(
    import('@backstage/plugin-catalog-backend-module-scaffolder-entity-model'),
  );

  // See https://backstage.io/docs/features/software-catalog/configuration#subscribing-to-catalog-errors
  backend.add(import('@backstage/plugin-catalog-backend-module-logs'));

  // permission base plugin (policy is added by the composition)
  backend.add(import('@backstage/plugin-permission-backend'));

  // search plugin
  backend.add(import('@backstage/plugin-search-backend'));

  // search engine
  // See https://backstage.io/docs/features/search/search-engines
  backend.add(import('@backstage/plugin-search-backend-module-pg'));

  // search collators
  backend.add(import('@backstage/plugin-search-backend-module-catalog'));
  backend.add(import('@backstage/plugin-search-backend-module-techdocs'));

  // kubernetes plugin
  backend.add(import('@backstage/plugin-kubernetes-backend'));

  // user settings plugin
  backend.add(import('@backstage/plugin-user-settings-backend'));

  // notifications and signals plugins
  backend.add(import('@backstage/plugin-notifications-backend'));
  backend.add(import('@backstage/plugin-signals-backend'));

  // mcp actions plugin
  backend.add(import('@backstage/plugin-mcp-actions-backend'));
}
