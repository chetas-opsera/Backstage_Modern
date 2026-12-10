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
 * Integration tests that verify the BackendInitializer startup and shutdown
 * behavior using startTestBackend from @backstage/backend-test-utils plus
 * the in-memory feature fixtures from __fixtures__/registrationCycleFixtures.
 *
 * These tests serve as parity checks after the contract extraction: the
 * initialization order, extension-point wiring, and shutdown lifecycle must
 * be unchanged regardless of whether BackendRegisterInit is defined inline
 * or imported from registrationContracts.ts.
 */

import { startTestBackend } from '@backstage/backend-test-utils';
import {
  createBackendModule,
  createBackendPlugin,
  createExtensionPoint,
} from '@backstage/backend-plugin-api';
import {
  createOrderRecordingPlugin,
  createOrderRecordingModule,
  createExtensionConsumerModule,
  createCircularModuleA,
  createCircularModuleB,
  valueExtensionPoint,
} from './__fixtures__/registrationCycleFixtures';

describe('BackendInitializer startup integration (contract extraction parity)', () => {
  it('boots a deterministic feature set and reports success', async () => {
    const orderLog: string[] = [];

    const backend = await startTestBackend({
      features: [
        createOrderRecordingPlugin('alpha', orderLog),
        createOrderRecordingPlugin('beta', orderLog),
        createOrderRecordingModule({
          pluginId: 'alpha',
          moduleId: 'mod-1',
          orderLog,
        }),
        createOrderRecordingModule({
          pluginId: 'beta',
          moduleId: 'mod-2',
          orderLog,
        }),
      ],
    });

    // Both plugins and their modules were initialized
    expect(orderLog).toEqual(
      expect.arrayContaining([
        'module:alpha/mod-1',
        'plugin:alpha',
        'module:beta/mod-2',
        'plugin:beta',
      ]),
    );

    // Each module must be recorded before its owning plugin
    const alphaModIdx = orderLog.indexOf('module:alpha/mod-1');
    const alphaPlugIdx = orderLog.indexOf('plugin:alpha');
    expect(alphaModIdx).toBeLessThan(alphaPlugIdx);

    const betaModIdx = orderLog.indexOf('module:beta/mod-2');
    const betaPlugIdx = orderLog.indexOf('plugin:beta');
    expect(betaModIdx).toBeLessThan(betaPlugIdx);

    await backend.stop();
  });

  it('extension-point consumers see values provided by the provider module', async () => {
    const observations: string[][] = [];

    const providerModule = createBackendModule({
      pluginId: 'ext-test',
      moduleId: 'provider',
      register(reg) {
        reg.registerExtensionPoint(valueExtensionPoint, {
          values: ['initial'],
        });
        reg.registerInit({ deps: {}, async init() {} });
      },
    });

    const consumerModule = createExtensionConsumerModule({
      pluginId: 'ext-test',
      moduleId: 'consumer',
      observations,
    });

    const backend = await startTestBackend({
      features: [
        createBackendPlugin({
          pluginId: 'ext-test',
          register(reg) {
            reg.registerInit({ deps: {}, async init() {} });
          },
        }),
        providerModule,
        consumerModule,
      ],
    });

    // The consumer observed the value provided by the provider module
    expect(observations).toHaveLength(1);
    expect(observations[0]).toContain('initial');

    await backend.stop();
  });

  it('reports successful shutdown after all plugins have been initialized', async () => {
    const shutdownLog: string[] = [];

    const plugin = createBackendPlugin({
      pluginId: 'lifecycle-test',
      register(reg) {
        reg.registerInit({
          deps: {},
          async init() {
            // No-op init
          },
        });
      },
    });

    const backend = await startTestBackend({ features: [plugin] });

    // Backend is running; stopping it should not throw
    await expect(backend.stop()).resolves.toBeUndefined();
    shutdownLog.push('stopped');

    expect(shutdownLog).toContain('stopped');
  });

  it('detects circular module declarations with a ConflictError', async () => {
    const pluginId = 'circular-test';

    await expect(
      startTestBackend({
        features: [
          createBackendPlugin({
            pluginId,
            register(reg) {
              reg.registerInit({ deps: {}, async init() {} });
            },
          }),
          createCircularModuleA(pluginId),
          createCircularModuleB(pluginId),
        ],
      }),
    ).rejects.toThrow(/Circular dependency detected/);
  });

  it('rejects modules that depend on extension points from a different plugin', async () => {
    const foreignExt = createExtensionPoint<string>({ id: 'foreign.ext' });

    const foreignPlugin = createBackendPlugin({
      pluginId: 'foreign',
      register(reg) {
        reg.registerExtensionPoint(foreignExt, 'value');
        reg.registerInit({ deps: {}, async init() {} });
      },
    });

    const violatingModule = createBackendModule({
      pluginId: 'other',
      moduleId: 'violator',
      register(reg) {
        reg.registerInit({
          deps: { ext: foreignExt },
          async init() {},
        });
      },
    });

    await expect(
      startTestBackend({
        features: [
          foreignPlugin,
          createBackendPlugin({
            pluginId: 'other',
            register(reg) {
              reg.registerInit({ deps: {}, async init() {} });
            },
          }),
          violatingModule,
        ],
      }),
    ).rejects.toThrow(
      "Illegal dependency: Module 'violator' for plugin 'other' attempted to depend on extension point 'foreign.ext' for plugin 'foreign'",
    );
  });

  it('rejects duplicate plugin registrations', async () => {
    await expect(
      startTestBackend({
        features: [
          createBackendPlugin({
            pluginId: 'duplicate',
            register(reg) {
              reg.registerInit({ deps: {}, async init() {} });
            },
          }),
          createBackendPlugin({
            pluginId: 'duplicate',
            register(reg) {
              reg.registerInit({ deps: {}, async init() {} });
            },
          }),
        ],
      }),
    ).rejects.toThrow("Plugin 'duplicate' is already registered");
  });
});
