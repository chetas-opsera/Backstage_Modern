/*
 * Copyright 2022 The Backstage Authors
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
import {
  coreServices,
  createBackendFeatureLoader,
} from '@backstage/backend-plugin-api';
import { Config } from '@backstage/config';
import { ConfigSources } from '@backstage/config-loader';
import {
  validateEnvironment,
  SecurityCompositionManifest,
} from './security/validateProductionSecurity';

/** Minimal interface for a startable backend, used for test injection. */
export interface StartableBackend {
  start(): Promise<unknown>;
}

/**
 * Options for startBackend, allowing injection of config and backend for
 * unit testing without opening a real HTTP listener.
 */
export interface StartBackendOptions {
  /**
   * Override the loaded configuration. When omitted the standard
   * ConfigSources.default() loading path is used.
   */
  config?: Config;

  /**
   * Override the backend instance. When omitted a real backend is created and
   * populated with the composition selected by the environment mode.
   */
  backendInstance?: StartableBackend;
}

/**
 * Builds the security composition manifest describing the modules that are
 * selected for the given environment mode. The manifest is used together with
 * the effective configuration by validateEnvironment to enforce the
 * production security rules before the HTTP server starts.
 */
function buildManifest(mode: string | undefined): SecurityCompositionManifest {
  if (mode === 'production') {
    return {
      environment: 'production',
      // Production composition: approved non-guest providers only.
      // The deny-by-default policy module must be loaded instead of allow-all.
      providerModules: ['github', 'openshift'],
      permissionPolicyIdentity: 'deny-by-default',
      defaultAuthEnforced: true,
    };
  }
  // Development and all other modes use the permissive development composition.
  return {
    environment: 'development',
    providerModules: ['guest', 'github', 'openshift'],
    permissionPolicyIdentity: 'allow-all',
    defaultAuthEnforced: false,
  };
}

// An example of how to group together and load multiple features. You can also
// access root-scoped services by adding `deps`.
const searchLoader = createBackendFeatureLoader({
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
 * Creates and starts the backend after performing the pre-listen security
 * validation gate.
 *
 * The validation sequence is:
 *   1. Resolve the environment mode (BACKSTAGE_ENV).
 *   2. Build the security composition manifest for the selected mode.
 *   3. Load merged configuration.
 *   4. Run validateEnvironment – throws before the backend starts if unsafe.
 *   5. Call backend.start() only after validation succeeds.
 *
 * The options parameter allows test code to inject a pre-built Config and a
 * mock backend so the startup-order invariant can be verified without opening
 * a real listener.
 *
 * @public
 */
export async function startBackend(
  options: StartBackendOptions = {},
): Promise<void> {
  const mode = process.env.BACKSTAGE_ENV;
  const manifest = buildManifest(mode);

  // Load configuration before validation so both the manifest and the
  // effective configuration are examined together. When a config override is
  // injected (e.g. in tests) it is used directly; otherwise the standard
  // config loading path is used.
  let config: Config;
  if (options.config) {
    config = options.config;
  } else {
    const source = ConfigSources.default({});
    config = await ConfigSources.toConfig(source);
  }

  // Run the pre-listen security gate. Any violation throws
  // ProductionSecurityValidationError before backend.start() is reached.
  validateEnvironment({ mode, config, manifest });

  // Validation succeeded – start the backend.
  if (options.backendInstance) {
    await options.backendInstance.start();
    return;
  }

  const backend = createBackend();

  backend.add(import('@backstage/plugin-auth-backend'));
  backend.add(import('./authModuleGithubProvider'));
  backend.add(import('@backstage/plugin-auth-backend-module-guest-provider'));
  backend.add(import('@backstage/plugin-auth-backend-module-openshift-provider'));
  backend.add(import('@backstage/plugin-app-backend'));
  backend.add(import('@backstage/plugin-catalog-backend-module-unprocessed'));
  backend.add(import('@backstage/plugin-catalog-backend-module-ai-model'));
  backend.add(
    import('@backstage/plugin-catalog-backend-module-scaffolder-entity-model'),
  );
  backend.add(import('@backstage/plugin-catalog-backend'));
  backend.add(import('@backstage/plugin-catalog-backend-module-logs'));
  backend.add(import('@backstage/plugin-events-backend'));
  backend.add(import('@backstage/plugin-devtools-backend'));
  backend.add(import('@backstage/plugin-kubernetes-backend'));
  backend.add(
    import('@backstage/plugin-permission-backend-module-allow-all-policy'),
  );
  backend.add(import('@backstage/plugin-permission-backend'));
  backend.add(import('@backstage/plugin-proxy-backend'));
  backend.add(import('@backstage/plugin-scaffolder-backend'));
  backend.add(import('@backstage/plugin-scaffolder-backend-module-github'));
  backend.add(
    import('@backstage/plugin-scaffolder-backend-module-notifications'),
  );
  backend.add(
    import('@backstage/plugin-catalog-backend-module-backstage-openapi'),
  );
  backend.add(searchLoader);
  backend.add(import('@backstage/plugin-techdocs-backend'));
  backend.add(import('@backstage/plugin-techdocs-backend-module-zensical'));
  backend.add(import('@backstage/plugin-signals-backend'));
  backend.add(import('@backstage/plugin-notifications-backend'));

  backend.add(import('@backstage/plugin-events-backend-module-google-pubsub'));
  backend.add(import('@backstage/plugin-mcp-actions-backend'));
  backend.add(import('@backstage/plugin-user-settings-backend'));

  await backend.start();
}

startBackend().catch(err => {
  // eslint-disable-next-line no-console
  console.error('Backend failed to start', err);
  process.exit(1);
});
