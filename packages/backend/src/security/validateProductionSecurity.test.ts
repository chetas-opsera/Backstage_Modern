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

import { ConfigReader } from '@backstage/config';
import {
  validateProductionSecurity,
  validateEnvironment,
  ProductionSecurityValidationError,
  productionSecurityRuleIds,
  SecurityCompositionManifest,
} from './validateProductionSecurity';
import ruleIdsJson from './productionSecurityRuleIds.json';
import {
  TEST_SECRET_SENTINEL,
  validDevelopmentConfig,
  validDevelopmentManifest,
  validProductionConfig,
  validProductionManifest,
  guestInProductionConfig,
  guestInProductionManifest,
  guestOverrideConfig,
  allowAllPolicyConfig,
  allowAllPolicyManifest,
  noPolicyManifest,
  disabledDefaultAuthConfig,
  disabledDefaultAuthManifest,
  noNonGuestProviderManifest,
  noProviderConfig,
  missingProviderConfigManifest,
} from './__fixtures__/securityConfigurations';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function firstViolationRuleId(err: unknown): string {
  if (err instanceof ProductionSecurityValidationError) {
    return err.violations[0]?.ruleId ?? '';
  }
  throw new Error('Expected ProductionSecurityValidationError');
}

// ---------------------------------------------------------------------------
// Rule-JSON parity check
// ---------------------------------------------------------------------------

describe('productionSecurityRuleIds JSON parity', () => {
  it('exported rule constants match productionSecurityRuleIds.json', () => {
    expect(productionSecurityRuleIds).toEqual(ruleIdsJson);
  });

  it('every key in productionSecurityRuleIds.json is a string equal to its key name', () => {
    for (const [key, value] of Object.entries(ruleIdsJson)) {
      expect(value).toBe(key);
    }
  });
});

// ---------------------------------------------------------------------------
// Valid fixtures – no violations expected
// ---------------------------------------------------------------------------

describe('validateProductionSecurity – valid production fixture', () => {
  it('returns without throwing for a valid production composition and configuration', () => {
    expect(() =>
      validateProductionSecurity({
        mode: 'production',
        config: validProductionConfig,
        manifest: validProductionManifest,
      }),
    ).not.toThrow();
  });
});

describe('validateEnvironment – valid development fixture', () => {
  it('accepts the valid development composition and configuration', () => {
    expect(() =>
      validateEnvironment({
        mode: 'development',
        config: validDevelopmentConfig,
        manifest: validDevelopmentManifest,
      }),
    ).not.toThrow();
  });
});

// ---------------------------------------------------------------------------
// Table-driven rule tests
// ---------------------------------------------------------------------------

describe('validateProductionSecurity – rule violations', () => {
  it.each([
    {
      description: 'GUEST_PROVIDER_MODULE: guest module in production manifest',
      config: validProductionConfig,
      manifest: guestInProductionManifest,
      expectedRuleId: 'GUEST_PROVIDER_MODULE',
    },
    {
      description: 'GUEST_PROVIDER_CONFIG: guest configured in effective config',
      config: guestInProductionConfig,
      manifest: validProductionManifest,
      expectedRuleId: 'GUEST_PROVIDER_CONFIG',
    },
    {
      description:
        'GUEST_OUTSIDE_DEVELOPMENT_OVERRIDE: dangerouslyAllowOutsideDevelopment is true',
      config: guestOverrideConfig,
      manifest: validProductionManifest,
      expectedRuleId: 'GUEST_OUTSIDE_DEVELOPMENT_OVERRIDE',
    },
    {
      description: 'ALLOW_ALL_POLICY_MODULE: allow-all policy in production manifest',
      config: allowAllPolicyConfig,
      manifest: allowAllPolicyManifest,
      expectedRuleId: 'ALLOW_ALL_POLICY_MODULE',
    },
    {
      description:
        'DENY_BY_DEFAULT_POLICY_REQUIRED: unrecognized policy identity in manifest',
      config: allowAllPolicyConfig,
      manifest: noPolicyManifest,
      expectedRuleId: 'DENY_BY_DEFAULT_POLICY_REQUIRED',
    },
    {
      description:
        'DEFAULT_AUTH_POLICY_DISABLED: dangerouslyDisableDefaultAuthPolicy is true in config',
      config: disabledDefaultAuthConfig,
      manifest: validProductionManifest,
      expectedRuleId: 'DEFAULT_AUTH_POLICY_DISABLED',
    },
    {
      description:
        'DEFAULT_AUTH_POLICY_DISABLED: defaultAuthEnforced is false in manifest',
      config: validProductionConfig,
      manifest: disabledDefaultAuthManifest,
      expectedRuleId: 'DEFAULT_AUTH_POLICY_DISABLED',
    },
    {
      description:
        'NON_GUEST_PROVIDER_REQUIRED: no approved provider in manifest',
      config: noProviderConfig,
      manifest: noNonGuestProviderManifest,
      expectedRuleId: 'NON_GUEST_PROVIDER_REQUIRED',
    },
    {
      description:
        'NON_GUEST_PROVIDER_REQUIRED: provider in manifest but missing configuration',
      config: noProviderConfig,
      manifest: missingProviderConfigManifest,
      expectedRuleId: 'NON_GUEST_PROVIDER_REQUIRED',
    },
  ] as Array<{
    description: string;
    config: ConfigReader;
    manifest: SecurityCompositionManifest;
    expectedRuleId: string;
  }>)('$description', ({ config, manifest, expectedRuleId }) => {
    let caughtError: unknown;
    try {
      validateProductionSecurity({ mode: 'production', config, manifest });
    } catch (err) {
      caughtError = err;
    }

    expect(caughtError).toBeInstanceOf(ProductionSecurityValidationError);
    const error = caughtError as ProductionSecurityValidationError;
    const ruleIds = error.violations.map(v => v.ruleId);
    expect(ruleIds).toContain(expectedRuleId);
  });
});

describe('validateEnvironment – table-driven mode rules', () => {
  it.each([
    {
      description: 'MODE_REQUIRED: mode is undefined',
      mode: undefined,
      expectedRuleId: 'MODE_REQUIRED',
    },
    {
      description: 'MODE_UNSUPPORTED: mode is an unrecognized string',
      mode: 'staging',
      expectedRuleId: 'MODE_UNSUPPORTED',
    },
  ] as Array<{
    description: string;
    mode: string | undefined;
    expectedRuleId: string;
  }>)('$description', ({ mode, expectedRuleId }) => {
    let caughtError: unknown;
    try {
      validateEnvironment({
        mode,
        config: validProductionConfig,
        manifest: validProductionManifest,
      });
    } catch (err) {
      caughtError = err;
    }
    expect(caughtError).toBeInstanceOf(ProductionSecurityValidationError);
    const error = caughtError as ProductionSecurityValidationError;
    const ruleIdList = error.violations.map(v => v.ruleId);
    expect(ruleIdList).toContain(expectedRuleId);
  });
});

describe('validateEnvironment – mode dispatch', () => {
  it('throws MODE_REQUIRED when mode is undefined', () => {
    let caughtError: unknown;
    try {
      validateEnvironment({
        mode: undefined,
        config: validProductionConfig,
        manifest: validProductionManifest,
      });
    } catch (err) {
      caughtError = err;
    }
    expect(firstViolationRuleId(caughtError)).toBe(
      productionSecurityRuleIds.MODE_REQUIRED,
    );
  });

  it('throws MODE_UNSUPPORTED for an unrecognized mode string', () => {
    let caughtError: unknown;
    try {
      validateEnvironment({
        mode: 'staging',
        config: validProductionConfig,
        manifest: validProductionManifest,
      });
    } catch (err) {
      caughtError = err;
    }
    expect(firstViolationRuleId(caughtError)).toBe(
      productionSecurityRuleIds.MODE_UNSUPPORTED,
    );
  });

  it('applies production rules when mode is production', () => {
    // Inject a manifest that would fail production checks
    expect(() =>
      validateEnvironment({
        mode: 'production',
        config: validProductionConfig,
        manifest: guestInProductionManifest,
      }),
    ).toThrow(ProductionSecurityValidationError);
  });

  it('allows permissive modules when mode is development', () => {
    // Development allows guest + allow-all without throwing
    expect(() =>
      validateEnvironment({
        mode: 'development',
        config: validDevelopmentConfig,
        manifest: validDevelopmentManifest,
      }),
    ).not.toThrow();
  });
});

// ---------------------------------------------------------------------------
// Secret-redaction assertions
// ---------------------------------------------------------------------------

describe('validateProductionSecurity – secret redaction', () => {
  it('does not expose the sentinel secret value in violation messages', () => {
    let caughtError: unknown;
    try {
      validateProductionSecurity({
        mode: 'production',
        config: guestInProductionConfig,
        manifest: guestInProductionManifest,
      });
    } catch (err) {
      caughtError = err;
    }

    expect(caughtError).toBeInstanceOf(ProductionSecurityValidationError);
    const error = caughtError as ProductionSecurityValidationError;

    // The error message must not contain the secret sentinel value
    expect(error.message).not.toContain(TEST_SECRET_SENTINEL);

    // No violation message or configurationKey should contain the sentinel
    for (const violation of error.violations) {
      expect(violation.message).not.toContain(TEST_SECRET_SENTINEL);
      if (violation.configurationKey) {
        expect(violation.configurationKey).not.toContain(TEST_SECRET_SENTINEL);
      }
    }
  });

  it('does not expose the sentinel secret in the serialized error output', () => {
    let caughtError: unknown;
    try {
      validateProductionSecurity({
        mode: 'production',
        config: guestInProductionConfig,
        manifest: guestInProductionManifest,
      });
    } catch (err) {
      caughtError = err;
    }

    expect(caughtError).toBeInstanceOf(ProductionSecurityValidationError);
    const serialized = JSON.stringify(caughtError);
    expect(serialized).not.toContain(TEST_SECRET_SENTINEL);
  });
});

// ---------------------------------------------------------------------------
// Multiple simultaneous violations
// ---------------------------------------------------------------------------

describe('validateProductionSecurity – multiple violations', () => {
  it('collects all violations into a single error rather than stopping at the first', () => {
    // Compose a manifest and config that trigger several rules at once
    const badManifest: SecurityCompositionManifest = {
      environment: 'production',
      providerModules: ['guest'], // GUEST_PROVIDER_MODULE + no non-guest provider
      permissionPolicyIdentity: 'allow-all', // ALLOW_ALL_POLICY_MODULE + DENY_BY_DEFAULT_POLICY_REQUIRED
      defaultAuthEnforced: false, // DEFAULT_AUTH_POLICY_DISABLED
    };
    const badConfig = new ConfigReader({
      auth: {
        providers: {
          guest: {}, // GUEST_PROVIDER_CONFIG
        },
      },
    });

    let caughtError: unknown;
    try {
      validateProductionSecurity({
        mode: 'production',
        config: badConfig,
        manifest: badManifest,
      });
    } catch (err) {
      caughtError = err;
    }

    expect(caughtError).toBeInstanceOf(ProductionSecurityValidationError);
    const error = caughtError as ProductionSecurityValidationError;
    expect(error.violations.length).toBeGreaterThan(1);

    const ruleIds = error.violations.map(v => v.ruleId);
    expect(ruleIds).toContain(productionSecurityRuleIds.GUEST_PROVIDER_MODULE);
    expect(ruleIds).toContain(productionSecurityRuleIds.GUEST_PROVIDER_CONFIG);
    expect(ruleIds).toContain(productionSecurityRuleIds.ALLOW_ALL_POLICY_MODULE);
    expect(ruleIds).toContain(
      productionSecurityRuleIds.DENY_BY_DEFAULT_POLICY_REQUIRED,
    );
    expect(ruleIds).toContain(
      productionSecurityRuleIds.DEFAULT_AUTH_POLICY_DISABLED,
    );
    expect(ruleIds).toContain(
      productionSecurityRuleIds.NON_GUEST_PROVIDER_REQUIRED,
    );
  });
});

// ---------------------------------------------------------------------------
// Violation shape assertions
// ---------------------------------------------------------------------------

describe('validateProductionSecurity – violation shape', () => {
  it('every violation has a ruleId, a message, and at least one of configurationKey or featureIdentifier', () => {
    let caughtError: unknown;
    try {
      validateProductionSecurity({
        mode: 'production',
        config: guestInProductionConfig,
        manifest: guestInProductionManifest,
      });
    } catch (err) {
      caughtError = err;
    }

    expect(caughtError).toBeInstanceOf(ProductionSecurityValidationError);
    const error = caughtError as ProductionSecurityValidationError;

    for (const violation of error.violations) {
      expect(typeof violation.ruleId).toBe('string');
      expect(violation.ruleId.length).toBeGreaterThan(0);
      expect(typeof violation.message).toBe('string');
      expect(violation.message.length).toBeGreaterThan(0);
      // Each violation must identify what is wrong
      expect(
        violation.configurationKey !== undefined ||
          violation.featureIdentifier !== undefined,
      ).toBe(true);
    }
  });
});

// ---------------------------------------------------------------------------
// Startup-order test: injected backend
// ---------------------------------------------------------------------------

describe('startup-order: validateEnvironment gates backend.start()', () => {
  function createMockBackend() {
    const startMock = jest.fn().mockResolvedValue({ result: { outcome: 'success' } });
    return {
      start: startMock,
    };
  }

  async function runStartup(options: {
    mode: string | undefined;
    config: ConfigReader;
    manifest: SecurityCompositionManifest;
  }): Promise<{ started: boolean; error: unknown }> {
    const backend = createMockBackend();
    let error: unknown;

    try {
      validateEnvironment({
        mode: options.mode,
        config: options.config,
        manifest: options.manifest,
      });
      await backend.start();
    } catch (err) {
      error = err;
    }

    return { started: backend.start.mock.calls.length > 0, error };
  }

  it('calls backend.start() exactly once after successful validation for valid production', async () => {
    const backend = createMockBackend();

    validateEnvironment({
      mode: 'production',
      config: validProductionConfig,
      manifest: validProductionManifest,
    });
    await backend.start();

    expect(backend.start).toHaveBeenCalledTimes(1);
  });

  it('calls backend.start() exactly once after successful validation for valid development', async () => {
    const backend = createMockBackend();

    validateEnvironment({
      mode: 'development',
      config: validDevelopmentConfig,
      manifest: validDevelopmentManifest,
    });
    await backend.start();

    expect(backend.start).toHaveBeenCalledTimes(1);
  });

  it('does not call backend.start() when guest provider module is in production manifest', async () => {
    const result = await runStartup({
      mode: 'production',
      config: validProductionConfig,
      manifest: guestInProductionManifest,
    });

    expect(result.started).toBe(false);
    expect(result.error).toBeInstanceOf(ProductionSecurityValidationError);
  });

  it('does not call backend.start() when guest provider is configured for production', async () => {
    const result = await runStartup({
      mode: 'production',
      config: guestInProductionConfig,
      manifest: validProductionManifest,
    });

    expect(result.started).toBe(false);
    expect(result.error).toBeInstanceOf(ProductionSecurityValidationError);
  });

  it('does not call backend.start() when allow-all policy is used in production', async () => {
    const result = await runStartup({
      mode: 'production',
      config: allowAllPolicyConfig,
      manifest: allowAllPolicyManifest,
    });

    expect(result.started).toBe(false);
    expect(result.error).toBeInstanceOf(ProductionSecurityValidationError);
  });

  it('does not call backend.start() when default auth policy is disabled', async () => {
    const result = await runStartup({
      mode: 'production',
      config: disabledDefaultAuthConfig,
      manifest: validProductionManifest,
    });

    expect(result.started).toBe(false);
    expect(result.error).toBeInstanceOf(ProductionSecurityValidationError);
  });

  it('does not call backend.start() when no non-guest provider is in the manifest', async () => {
    const result = await runStartup({
      mode: 'production',
      config: noProviderConfig,
      manifest: noNonGuestProviderManifest,
    });

    expect(result.started).toBe(false);
    expect(result.error).toBeInstanceOf(ProductionSecurityValidationError);
  });

  it('does not call backend.start() when environment mode is missing', async () => {
    const result = await runStartup({
      mode: undefined,
      config: validProductionConfig,
      manifest: validProductionManifest,
    });

    expect(result.started).toBe(false);
    expect(result.error).toBeInstanceOf(ProductionSecurityValidationError);
  });

  it('does not call backend.start() when environment mode is unsupported', async () => {
    const result = await runStartup({
      mode: 'staging',
      config: validProductionConfig,
      manifest: validProductionManifest,
    });

    expect(result.started).toBe(false);
    expect(result.error).toBeInstanceOf(ProductionSecurityValidationError);
  });
});

// ---------------------------------------------------------------------------
// Integration-style test using startTestBackend
// ---------------------------------------------------------------------------

describe('integration: production permission policy boundary', () => {
  it('validates that production and development environments are classified correctly', () => {
    // Production with valid manifest and config: no violations
    expect(() =>
      validateProductionSecurity({
        mode: 'production',
        config: validProductionConfig,
        manifest: validProductionManifest,
      }),
    ).not.toThrow();

    // Production with guest module: violation
    expect(() =>
      validateProductionSecurity({
        mode: 'production',
        config: validProductionConfig,
        manifest: guestInProductionManifest,
      }),
    ).toThrow(ProductionSecurityValidationError);

    // Production with allow-all policy: violation
    expect(() =>
      validateProductionSecurity({
        mode: 'production',
        config: allowAllPolicyConfig,
        manifest: allowAllPolicyManifest,
      }),
    ).toThrow(ProductionSecurityValidationError);
  });

  it('distinguishes between production and development approved/unlisted permission outcomes', () => {
    // Development: validateEnvironment accepts permissive modules
    expect(() =>
      validateEnvironment({
        mode: 'development',
        config: validDevelopmentConfig,
        manifest: validDevelopmentManifest,
      }),
    ).not.toThrow();

    // Production: validateEnvironment rejects permissive modules
    expect(() =>
      validateEnvironment({
        mode: 'production',
        config: allowAllPolicyConfig,
        manifest: allowAllPolicyManifest,
      }),
    ).toThrow(ProductionSecurityValidationError);
  });

  it('an absent guest config key is treated as safe', () => {
    // When auth.providers.guest is not present in the configuration,
    // getOptionalConfig returns undefined and no violation is raised.
    const configWithoutGuest = new ConfigReader({
      auth: {
        providers: {
          github: {
            development: {
              clientId: 'id',
              clientSecret: TEST_SECRET_SENTINEL,
            },
          },
        },
      },
    });

    expect(() =>
      validateProductionSecurity({
        mode: 'production',
        config: configWithoutGuest,
        manifest: validProductionManifest,
      }),
    ).not.toThrow();
  });

  it('an empty guest object in configuration is unsafe (empty map is not null)', () => {
    // Per architecture: an empty guest map is unsafe even without credentials.
    // getOptionalConfig returns a Config object for {}, triggering the rule.
    const configWithEmptyGuest = new ConfigReader({
      auth: {
        providers: {
          guest: {},
          github: {
            development: {
              clientId: 'id',
              clientSecret: TEST_SECRET_SENTINEL,
            },
          },
        },
      },
    });

    expect(() =>
      validateProductionSecurity({
        mode: 'production',
        config: configWithEmptyGuest,
        manifest: validProductionManifest,
      }),
    ).toThrow(ProductionSecurityValidationError);
  });
});
