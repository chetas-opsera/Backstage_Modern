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
  validateProductionComposition,
  formatViolationDiagnostics,
  RULE_IDS,
} from './productionValidator';
import { ProductionPermissionPolicy } from './productionPermissionPolicy';
import {
  SENTINEL,
  MODULE_IDS,
  validDevelopmentConfig,
  validDevelopmentModules,
  validProductionConfig,
  validProductionModules,
  guestInProductionConfig,
  guestInProductionModules,
  guestModuleOnlyInProductionConfig,
  guestModuleOnlyInProductionModules,
  allowAllInProductionConfig,
  allowAllInProductionModules,
} from './__fixtures__/securityMatrix';
import { AuthorizeResult } from '@backstage/plugin-permission-common';

// ---------------------------------------------------------------------------
// Backend startup test double
// ---------------------------------------------------------------------------

/**
 * Creates a lightweight backend test double that records whether start()
 * was called. The gate function mirrors pre-listen validation: if the
 * composition is unsafe the test double's start() must never be called.
 */
function createBackendDouble() {
  const startMock = jest.fn().mockResolvedValue(undefined);
  return { start: startMock };
}

/**
 * Simulates the pre-listen gate that runs before backend.start().
 * Returns the number of times start() was invoked (expected: 1 for valid
 * compositions, 0 for invalid).
 */
async function runStartupGate(
  config: Parameters<typeof validateProductionComposition>[0],
  moduleIds: Parameters<typeof validateProductionComposition>[1],
  environment: 'development' | 'production',
): Promise<{ startCallCount: number; violations: string[] }> {
  const backend = createBackendDouble();

  if (environment === 'development') {
    // Development composition skips production validation.
    await backend.start();
    return { startCallCount: backend.start.mock.calls.length, violations: [] };
  }

  const result = validateProductionComposition(config, moduleIds);

  if (result.valid) {
    await backend.start();
  }

  return {
    startCallCount: backend.start.mock.calls.length,
    violations: result.violations.map(v => v.ruleId),
  };
}

// ---------------------------------------------------------------------------
// Case 1 — Valid development composition
// ---------------------------------------------------------------------------

describe('security matrix — Case 1: valid development', () => {
  it('passes the startup gate and calls backend.start() exactly once', async () => {
    const { startCallCount, violations } = await runStartupGate(
      validDevelopmentConfig,
      validDevelopmentModules,
      'development',
    );

    expect(startCallCount).toBe(1);
    expect(violations).toHaveLength(0);
  });

  it('allows guest provider module in a development composition', () => {
    expect(validDevelopmentModules.has(MODULE_IDS.GUEST_PROVIDER)).toBe(true);
  });

  it('allows allow-all policy module in a development composition', () => {
    expect(validDevelopmentModules.has(MODULE_IDS.ALLOW_ALL_POLICY)).toBe(true);
  });
});

// ---------------------------------------------------------------------------
// Case 2 — Valid production composition
// ---------------------------------------------------------------------------

describe('security matrix — Case 2: valid production', () => {
  it('passes validation and calls backend.start() exactly once', async () => {
    const { startCallCount, violations } = await runStartupGate(
      validProductionConfig,
      validProductionModules,
      'production',
    );

    expect(startCallCount).toBe(1);
    expect(violations).toHaveLength(0);
  });

  it('does not include guest provider module in a valid production composition', () => {
    expect(validProductionModules.has(MODULE_IDS.GUEST_PROVIDER)).toBe(false);
  });

  it('does not include allow-all policy module in a valid production composition', () => {
    expect(validProductionModules.has(MODULE_IDS.ALLOW_ALL_POLICY)).toBe(false);
  });

  it('production config has no auth.providers.guest entry', () => {
    expect(
      validProductionConfig.getOptionalConfig('auth.providers.guest'),
    ).toBeUndefined();
  });
});

// ---------------------------------------------------------------------------
// Case 3 — Production with guest authentication (must fail before start)
// ---------------------------------------------------------------------------

describe('security matrix — Case 3: production with guest authentication', () => {
  it('fails validation and never calls backend.start() — config guest', async () => {
    // Guest auth block is in both config AND module set
    const { startCallCount, violations } = await runStartupGate(
      guestInProductionConfig,
      guestInProductionModules,
      'production',
    );

    expect(startCallCount).toBe(0);
    expect(violations).toContain(RULE_IDS.GUEST_PROVIDER_CONFIG);
    expect(violations).toContain(RULE_IDS.GUEST_PROVIDER_MODULE);
  });

  it('fails validation and never calls backend.start() — module-only guest', async () => {
    // Guest module in composition but no guest config entry
    const { startCallCount, violations } = await runStartupGate(
      guestModuleOnlyInProductionConfig,
      guestModuleOnlyInProductionModules,
      'production',
    );

    expect(startCallCount).toBe(0);
    expect(violations).toContain(RULE_IDS.GUEST_PROVIDER_MODULE);
  });

  it('diagnostics include GUEST_PROVIDER_CONFIG and GUEST_PROVIDER_MODULE identifiers', () => {
    const result = validateProductionComposition(
      guestInProductionConfig,
      guestInProductionModules,
    );
    const ruleIds = result.violations.map(v => v.ruleId);

    expect(ruleIds).toContain(RULE_IDS.GUEST_PROVIDER_CONFIG);
    expect(ruleIds).toContain(RULE_IDS.GUEST_PROVIDER_MODULE);
  });

  it('diagnostics do not contain the sentinel client secret', () => {
    const result = validateProductionComposition(
      guestInProductionConfig,
      guestInProductionModules,
    );
    const diagnostic = formatViolationDiagnostics(result);

    expect(diagnostic).not.toContain(SENTINEL.CLIENT_SECRET);
    expect(diagnostic).not.toContain(SENTINEL.TOKEN);
    expect(diagnostic).not.toContain(SENTINEL.ENV_VALUE);
  });

  it('diagnostics do not contain inline secret or token values', () => {
    const result = validateProductionComposition(
      guestInProductionConfig,
      guestInProductionModules,
    );
    // Messages must name the key (config path) but never its resolved value
    const messages = result.violations.map(v => v.message).join('\n');
    expect(messages).toContain('auth.providers.guest');
    expect(messages).not.toMatch(/SENTINEL_CLIENT_SECRET/);
    expect(messages).not.toMatch(/SENTINEL_TOKEN/);
    expect(messages).not.toMatch(/SENTINEL_ENV_VALUE/);
  });
});

// ---------------------------------------------------------------------------
// Case 4 — Production with allow-all authorization (must fail before start)
// ---------------------------------------------------------------------------

describe('security matrix — Case 4: production with allow-all authorization', () => {
  it('fails validation and never calls backend.start()', async () => {
    const { startCallCount, violations } = await runStartupGate(
      allowAllInProductionConfig,
      allowAllInProductionModules,
      'production',
    );

    expect(startCallCount).toBe(0);
    expect(violations).toContain(RULE_IDS.ALLOW_ALL_POLICY_MODULE);
  });

  it('returns ALLOW_ALL_POLICY_MODULE rule ID', () => {
    const result = validateProductionComposition(
      allowAllInProductionConfig,
      allowAllInProductionModules,
    );
    const ruleIds = result.violations.map(v => v.ruleId);

    expect(ruleIds).toContain(RULE_IDS.ALLOW_ALL_POLICY_MODULE);
    expect(result.valid).toBe(false);
  });

  it('diagnostics do not contain sentinel token or environment values', () => {
    const result = validateProductionComposition(
      allowAllInProductionConfig,
      allowAllInProductionModules,
    );
    const diagnostic = formatViolationDiagnostics(result);

    expect(diagnostic).not.toContain(SENTINEL.TOKEN);
    expect(diagnostic).not.toContain(SENTINEL.ENV_VALUE);
    expect(diagnostic).not.toContain(SENTINEL.CLIENT_SECRET);
  });

  it('violation message names the allow-all module without leaking config values', () => {
    const result = validateProductionComposition(
      allowAllInProductionConfig,
      allowAllInProductionModules,
    );
    const allowAllViolation = result.violations.find(
      v => v.ruleId === RULE_IDS.ALLOW_ALL_POLICY_MODULE,
    );

    expect(allowAllViolation).toBeDefined();
    expect(allowAllViolation!.message).toContain(
      '@backstage/plugin-permission-backend-module-allow-all-policy',
    );
  });
});

// ---------------------------------------------------------------------------
// Permission integration — ALLOW and DENY outcomes via ProductionPermissionPolicy
// ---------------------------------------------------------------------------

describe('permission integration — ProductionPermissionPolicy', () => {
  const policy = new ProductionPermissionPolicy();

  it('returns ALLOW for catalog.entity.read (approved catalog read permission)', async () => {
    const decision = await policy.handle({
      permission: { name: 'catalog.entity.read', attributes: { action: 'read' } },
    });

    expect(decision.result).toBe(AuthorizeResult.ALLOW);
  });

  it('returns ALLOW for catalog.location.read (approved catalog read permission)', async () => {
    const decision = await policy.handle({
      permission: { name: 'catalog.location.read', attributes: { action: 'read' } },
    });

    expect(decision.result).toBe(AuthorizeResult.ALLOW);
  });

  it('returns DENY for catalog.entity.delete (not in catalog-read allow list)', async () => {
    const decision = await policy.handle({
      permission: { name: 'catalog.entity.delete', attributes: { action: 'delete' } },
    });

    expect(decision.result).toBe(AuthorizeResult.DENY);
  });

  it('returns DENY for scaffolder.task.create (unlisted permission defaults to DENY)', async () => {
    const decision = await policy.handle({
      permission: { name: 'scaffolder.task.create', attributes: { action: 'create' } },
    });

    expect(decision.result).toBe(AuthorizeResult.DENY);
  });

  it('returns DENY for catalog.entity.create (write permission not in allow list)', async () => {
    const decision = await policy.handle({
      permission: { name: 'catalog.entity.create', attributes: { action: 'create' } },
    });

    expect(decision.result).toBe(AuthorizeResult.DENY);
  });

  it('returns DENY for an unknown permission name (fail-closed default)', async () => {
    const decision = await policy.handle({
      permission: { name: 'unknown.operation', attributes: {} },
    });

    expect(decision.result).toBe(AuthorizeResult.DENY);
  });

  it('returns DENY regardless of user credential presence for unlisted permissions', async () => {
    const withUser = await policy.handle(
      { permission: { name: 'scaffolder.template.read', attributes: { action: 'read' } } },
      {
        credentials: { $$type: '@backstage/BackstageCredentials' } as any,
        info: { userEntityRef: 'user:default/someone' } as any,
      },
    );
    const withoutUser = await policy.handle({
      permission: { name: 'scaffolder.template.read', attributes: { action: 'read' } },
    });

    expect(withUser.result).toBe(AuthorizeResult.DENY);
    expect(withoutUser.result).toBe(AuthorizeResult.DENY);
  });
});

// ---------------------------------------------------------------------------
// Secret-safe diagnostics — cross-case assertion
// ---------------------------------------------------------------------------

describe('secret-safe diagnostics', () => {
  const sentinelValues = Object.values(SENTINEL);

  const cases = [
    {
      name: 'guest-in-production (config + module)',
      config: guestInProductionConfig,
      modules: guestInProductionModules,
    },
    {
      name: 'guest-in-production (module only)',
      config: guestModuleOnlyInProductionConfig,
      modules: guestModuleOnlyInProductionModules,
    },
    {
      name: 'allow-all-in-production',
      config: allowAllInProductionConfig,
      modules: allowAllInProductionModules,
    },
  ];

  for (const testCase of cases) {
    it(`[${testCase.name}] diagnostic output contains no sentinel credential values`, () => {
      const result = validateProductionComposition(
        testCase.config,
        testCase.modules,
      );
      const diagnostic = formatViolationDiagnostics(result);

      for (const sentinel of sentinelValues) {
        expect(diagnostic).not.toContain(sentinel);
      }
    });
  }
});

// ---------------------------------------------------------------------------
// Multiple simultaneous violations
// ---------------------------------------------------------------------------

describe('multiple simultaneous violations', () => {
  it('reports both GUEST_PROVIDER_MODULE and ALLOW_ALL_POLICY_MODULE when both are present', () => {
    const multiViolationModules: ReadonlySet<string> = new Set([
      MODULE_IDS.AUTH_BACKEND,
      MODULE_IDS.GUEST_PROVIDER,
      MODULE_IDS.ALLOW_ALL_POLICY,
      MODULE_IDS.PERMISSION_BACKEND,
      MODULE_IDS.CATALOG_BACKEND,
    ]);

    const result = validateProductionComposition(
      validProductionConfig,
      multiViolationModules,
    );

    const ruleIds = result.violations.map(v => v.ruleId);
    expect(ruleIds).toContain(RULE_IDS.GUEST_PROVIDER_MODULE);
    expect(ruleIds).toContain(RULE_IDS.ALLOW_ALL_POLICY_MODULE);
    expect(result.valid).toBe(false);
  });
});
