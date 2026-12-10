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

/**
 * In-memory feature fixtures for BackendInitializer registration and lifecycle
 * tests. These fixtures provide deterministic plugin, module, extension-point,
 * and failing-registration cases that can be used without external services or
 * network access.
 *
 * All fixtures are pure in-memory constructs: they do not start HTTP servers,
 * connect to databases, or require process environment variables.
 */

import {
  createBackendPlugin,
  createBackendModule,
  createExtensionPoint,
  BackendFeature,
} from '@backstage/backend-plugin-api';

// ---------------------------------------------------------------------------
// Extension points used across fixtures
// ---------------------------------------------------------------------------

/**
 * An extension point that accepts string values. Used to verify that modules
 * providing and consuming the same extension point are ordered correctly.
 */
export const valueExtensionPoint = createExtensionPoint<{ values: string[] }>({
  id: 'fixture.values',
});

/**
 * A secondary extension point used to construct cross-plugin dependency
 * scenarios (illegal dependency tests).
 */
export const secondaryExtensionPoint = createExtensionPoint<{
  items: number[];
}>({
  id: 'fixture.secondary',
});

// ---------------------------------------------------------------------------
// Plugins
// ---------------------------------------------------------------------------

/**
 * A minimal no-op plugin. Use as the host for modules in ordering and
 * lifecycle tests.
 */
export const noopPlugin: BackendFeature = createBackendPlugin({
  pluginId: 'fixture-noop',
  register(reg) {
    reg.registerInit({ deps: {}, async init() {} });
  },
});

/**
 * A plugin that records the timestamp at which its init function was invoked.
 * Useful for verifying that the plugin runs after its modules.
 */
export function createOrderRecordingPlugin(
  pluginId: string,
  orderLog: string[],
): BackendFeature {
  return createBackendPlugin({
    pluginId,
    register(reg) {
      reg.registerInit({
        deps: {},
        async init() {
          orderLog.push(`plugin:${pluginId}`);
        },
      });
    },
  });
}

/**
 * A plugin that throws during init. Used to verify boot-failure policy
 * behavior (abort vs. continue).
 */
export function createFailingPlugin(
  pluginId: string,
  message = 'fixture boot failure',
): BackendFeature {
  return createBackendPlugin({
    pluginId,
    register(reg) {
      reg.registerInit({
        deps: {},
        async init() {
          throw new Error(message);
        },
      });
    },
  });
}

// ---------------------------------------------------------------------------
// Modules
// ---------------------------------------------------------------------------

/**
 * A module that records the timestamp at which its init function was invoked,
 * then pushes a value onto the shared extension point.
 */
export function createOrderRecordingModule(options: {
  pluginId: string;
  moduleId: string;
  orderLog: string[];
  extensionValues?: string[];
}): BackendFeature {
  const { pluginId, moduleId, orderLog, extensionValues = [] } = options;
  return createBackendModule({
    pluginId,
    moduleId,
    register(reg) {
      if (extensionValues.length > 0) {
        reg.registerExtensionPoint(valueExtensionPoint, {
          values: [...extensionValues],
        });
      }
      reg.registerInit({
        deps: {},
        async init() {
          orderLog.push(`module:${pluginId}/${moduleId}`);
        },
      });
    },
  });
}

/**
 * A consumer module that depends on `valueExtensionPoint` and records what
 * values it observed when initialized. Used to verify that the provider module
 * has been initialized before the consuming module records its observation.
 */
export function createExtensionConsumerModule(options: {
  pluginId: string;
  moduleId: string;
  observations: string[][];
}): BackendFeature {
  const { pluginId, moduleId, observations } = options;
  return createBackendModule({
    pluginId,
    moduleId,
    register(reg) {
      reg.registerInit({
        deps: { ext: valueExtensionPoint },
        async init({ ext }) {
          observations.push([...ext.values]);
        },
      });
    },
  });
}

/**
 * A module that throws during init. Used to verify that the boot-failure
 * policy is applied and that other modules/plugins are unaffected.
 */
export function createFailingModule(options: {
  pluginId: string;
  moduleId: string;
  message?: string;
}): BackendFeature {
  const { pluginId, moduleId, message = 'fixture module boot failure' } =
    options;
  return createBackendModule({
    pluginId,
    moduleId,
    register(reg) {
      reg.registerInit({
        deps: {},
        async init() {
          throw new Error(message);
        },
      });
    },
  });
}

// ---------------------------------------------------------------------------
// Circular-module scenario
// ---------------------------------------------------------------------------

/**
 * A pair of modules whose extension-point dependencies form a cycle:
 *   circularModuleA provides extA and depends on extB
 *   circularModuleB provides extB and depends on extA
 *
 * Adding both to a backend targeting the same pluginId must throw a
 * ConflictError naming the cycle.
 */
export const circularExtA = createExtensionPoint<string>({ id: 'fixture.cA' });
export const circularExtB = createExtensionPoint<string>({ id: 'fixture.cB' });

export function createCircularModuleA(pluginId: string): BackendFeature {
  return createBackendModule({
    pluginId,
    moduleId: 'fixture-circular-a',
    register(reg) {
      reg.registerExtensionPoint(circularExtA, 'a');
      reg.registerInit({
        deps: { b: circularExtB },
        async init() {},
      });
    },
  });
}

export function createCircularModuleB(pluginId: string): BackendFeature {
  return createBackendModule({
    pluginId,
    moduleId: 'fixture-circular-b',
    register(reg) {
      reg.registerExtensionPoint(circularExtB, 'b');
      reg.registerInit({
        deps: { a: circularExtA },
        async init() {},
      });
    },
  });
}
