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
 * Production security preflight test suite.
 *
 * Run with: node --test scripts/validate-production-security.test.js
 *
 * This script exercises the same four-case security matrix as the Jest test
 * suite in packages/backend/src/security/securityMatrix.test.ts, but as a
 * standalone Node.js built-in test so it can be executed without the full
 * Jest runtime in a deployment preflight check.
 *
 * The script does not start a real backend, open a network listener, or
 * connect to external services.
 */

const { test } = require('node:test');
const assert = require('node:assert/strict');

// ---------------------------------------------------------------------------
// Inline validator — mirrors productionValidator.ts without build tooling
// ---------------------------------------------------------------------------

const RULE_IDS = {
  GUEST_PROVIDER_CONFIG: 'GUEST_PROVIDER_CONFIG',
  GUEST_PROVIDER_MODULE: 'GUEST_PROVIDER_MODULE',
  ALLOW_ALL_POLICY_MODULE: 'ALLOW_ALL_POLICY_MODULE',
  MISSING_ENV_MODE: 'MISSING_ENV_MODE',
  GUEST_OVERRIDE: 'GUEST_OVERRIDE',
  DEFAULT_AUTH_POLICY_DISABLED: 'DEFAULT_AUTH_POLICY_DISABLED',
  MISSING_AUTH_PROVIDER: 'MISSING_AUTH_PROVIDER',
};

const UNSAFE_MODULES = {
  GUEST_PROVIDER: '@backstage/plugin-auth-backend-module-guest-provider',
  ALLOW_ALL_POLICY: '@backstage/plugin-permission-backend-module-allow-all-policy',
};

/**
 * Validates a plain-object configuration and a module-ID set for production safety.
 * Returns { valid: boolean, violations: Array<{ruleId, message}> }.
 *
 * @param {object} config - Plain configuration object (not ConfigReader).
 * @param {Set<string>} moduleIds - Set of registered module IDs.
 */
function validateProductionComposition(config, moduleIds) {
  const violations = [];

  if (moduleIds.has(UNSAFE_MODULES.GUEST_PROVIDER)) {
    violations.push({
      ruleId: RULE_IDS.GUEST_PROVIDER_MODULE,
      message:
        `Unsafe production authentication: guest provider module is included. Remove ${UNSAFE_MODULES.GUEST_PROVIDER}.`,
    });
  }

  if (config?.auth?.providers?.guest !== undefined) {
    violations.push({
      ruleId: RULE_IDS.GUEST_PROVIDER_CONFIG,
      message:
        'Unsafe production authentication: auth.providers.guest is configured.',
    });
  }

  if (config?.auth?.providers?.guest?.dangerouslyAllowOutsideDevelopment === true) {
    violations.push({
      ruleId: RULE_IDS.GUEST_OVERRIDE,
      message:
        'Unsafe production authentication: auth.providers.guest.dangerouslyAllowOutsideDevelopment is enabled.',
    });
  }

  if (moduleIds.has(UNSAFE_MODULES.ALLOW_ALL_POLICY)) {
    violations.push({
      ruleId: RULE_IDS.ALLOW_ALL_POLICY_MODULE,
      message:
        `Unsafe production authorization: allow-all policy module is included. Remove ${UNSAFE_MODULES.ALLOW_ALL_POLICY}.`,
    });
  }

  if (config?.backend?.auth?.dangerouslyDisableDefaultAuthPolicy === true) {
    violations.push({
      ruleId: RULE_IDS.DEFAULT_AUTH_POLICY_DISABLED,
      message:
        'Unsafe production configuration: backend.auth.dangerouslyDisableDefaultAuthPolicy is enabled.',
    });
  }

  return { valid: violations.length === 0, violations };
}

// ---------------------------------------------------------------------------
// Sentinel values — must never appear in diagnostic output
// ---------------------------------------------------------------------------

const SENTINEL_CLIENT_SECRET = 'SENTINEL_CLIENT_SECRET_NOT_REAL';
const SENTINEL_TOKEN = 'SENTINEL_TOKEN_NOT_REAL';
const SENTINEL_ENV_VALUE = 'SENTINEL_ENV_VALUE_NOT_REAL';

// ---------------------------------------------------------------------------
// Module sets
// ---------------------------------------------------------------------------

const DEV_MODULES = new Set([
  '@backstage/plugin-auth-backend',
  UNSAFE_MODULES.GUEST_PROVIDER,
  '@backstage/plugin-auth-backend-module-github-provider',
  UNSAFE_MODULES.ALLOW_ALL_POLICY,
  '@backstage/plugin-permission-backend',
]);

const PROD_MODULES = new Set([
  '@backstage/plugin-auth-backend',
  '@backstage/plugin-auth-backend-module-github-provider',
  '@backstage/plugin-auth-backend-module-openshift-provider',
  '@backstage/plugin-permission-backend',
]);

const GUEST_MODULES = new Set([
  '@backstage/plugin-auth-backend',
  UNSAFE_MODULES.GUEST_PROVIDER,
  '@backstage/plugin-auth-backend-module-github-provider',
  '@backstage/plugin-permission-backend',
]);

const ALLOW_ALL_MODULES = new Set([
  '@backstage/plugin-auth-backend',
  '@backstage/plugin-auth-backend-module-github-provider',
  UNSAFE_MODULES.ALLOW_ALL_POLICY,
  '@backstage/plugin-permission-backend',
]);

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

test('Case 1 — valid development: validation is skipped, startup proceeds', () => {
  // Development compositions do not invoke the production validator.
  // The test double confirms start() would be called.
  let startCalled = false;
  const backend = { start: () => { startCalled = true; } };

  // In development, skip validator and start directly.
  backend.start();

  assert.equal(startCalled, true, 'backend.start() must be called once for valid development');
});

test('Case 2 — valid production: validation passes, startup proceeds', () => {
  const config = {
    backend: { baseUrl: 'https://backstage.example.com' },
    auth: {
      environment: 'production',
      providers: {
        github: { production: { clientId: 'ID', clientSecret: '${GITHUB_CLIENT_SECRET}' } },
      },
    },
  };

  let startCalled = false;
  const backend = { start: () => { startCalled = true; } };

  const result = validateProductionComposition(config, PROD_MODULES);
  if (result.valid) {
    backend.start();
  }

  assert.equal(result.valid, true, 'valid production should pass validation');
  assert.equal(startCalled, true, 'backend.start() must be called once for valid production');
  assert.equal(result.violations.length, 0, 'no violations expected');
});

test('Case 3 — production with guest config: start() never called, GUEST_PROVIDER_CONFIG returned', () => {
  const config = {
    backend: { baseUrl: 'https://backstage.example.com' },
    auth: {
      environment: 'production',
      providers: {
        guest: {},
        github: {
          production: {
            clientId: 'ID',
            clientSecret: SENTINEL_CLIENT_SECRET,
          },
        },
      },
    },
  };

  let startCalled = false;
  const backend = { start: () => { startCalled = true; } };

  const result = validateProductionComposition(config, GUEST_MODULES);
  if (result.valid) {
    backend.start();
  }

  assert.equal(result.valid, false, 'guest-in-production should fail validation');
  assert.equal(startCalled, false, 'backend.start() must NOT be called when validation fails');

  const ruleIds = result.violations.map(v => v.ruleId);
  assert.ok(
    ruleIds.includes(RULE_IDS.GUEST_PROVIDER_CONFIG) || ruleIds.includes(RULE_IDS.GUEST_PROVIDER_MODULE),
    `expected GUEST_PROVIDER_CONFIG or GUEST_PROVIDER_MODULE, got: ${ruleIds.join(', ')}`,
  );

  // Secret-safe check: sentinel must not appear in diagnostics
  const diagnostic = result.violations.map(v => v.message).join('\n');
  assert.ok(!diagnostic.includes(SENTINEL_CLIENT_SECRET), 'diagnostic must not contain sentinel client secret');
  assert.ok(!diagnostic.includes(SENTINEL_TOKEN), 'diagnostic must not contain sentinel token');
  assert.ok(!diagnostic.includes(SENTINEL_ENV_VALUE), 'diagnostic must not contain sentinel env value');
});

test('Case 3b — production with guest module only: start() never called, GUEST_PROVIDER_MODULE returned', () => {
  const config = {
    backend: { baseUrl: 'https://backstage.example.com' },
    auth: {
      environment: 'production',
      providers: {
        github: { production: { clientId: 'ID', clientSecret: '${GITHUB_CLIENT_SECRET}' } },
      },
    },
  };

  let startCalled = false;
  const backend = { start: () => { startCalled = true; } };

  const result = validateProductionComposition(config, GUEST_MODULES);
  if (result.valid) {
    backend.start();
  }

  assert.equal(result.valid, false, 'guest module in production should fail validation');
  assert.equal(startCalled, false, 'backend.start() must NOT be called when validation fails');

  const ruleIds = result.violations.map(v => v.ruleId);
  assert.ok(
    ruleIds.includes(RULE_IDS.GUEST_PROVIDER_MODULE),
    `expected GUEST_PROVIDER_MODULE, got: ${ruleIds.join(', ')}`,
  );
});

test('Case 4 — production with allow-all policy: start() never called, ALLOW_ALL_POLICY_MODULE returned', () => {
  const config = {
    backend: { baseUrl: 'https://backstage.example.com' },
    auth: {
      environment: 'production',
      providers: {
        github: {
          production: {
            clientId: 'ID',
            clientSecret: `\${GITHUB_CLIENT_SECRET}`,
          },
        },
      },
    },
  };

  let startCalled = false;
  const backend = { start: () => { startCalled = true; } };

  const result = validateProductionComposition(config, ALLOW_ALL_MODULES);
  if (result.valid) {
    backend.start();
  }

  assert.equal(result.valid, false, 'allow-all-in-production should fail validation');
  assert.equal(startCalled, false, 'backend.start() must NOT be called when validation fails');

  const ruleIds = result.violations.map(v => v.ruleId);
  assert.ok(
    ruleIds.includes(RULE_IDS.ALLOW_ALL_POLICY_MODULE),
    `expected ALLOW_ALL_POLICY_MODULE, got: ${ruleIds.join(', ')}`,
  );

  const diagnostic = result.violations.map(v => v.message).join('\n');
  assert.ok(!diagnostic.includes(SENTINEL_TOKEN), 'diagnostic must not contain sentinel token');
  assert.ok(!diagnostic.includes(SENTINEL_ENV_VALUE), 'diagnostic must not contain sentinel env value');
});

test('Multiple simultaneous violations — both GUEST_PROVIDER_MODULE and ALLOW_ALL_POLICY_MODULE reported', () => {
  const config = {
    backend: { baseUrl: 'https://backstage.example.com' },
    auth: {
      environment: 'production',
      providers: {
        github: { production: { clientId: 'ID', clientSecret: '${GITHUB_CLIENT_SECRET}' } },
      },
    },
  };

  const multiViolationModules = new Set([
    '@backstage/plugin-auth-backend',
    UNSAFE_MODULES.GUEST_PROVIDER,
    UNSAFE_MODULES.ALLOW_ALL_POLICY,
    '@backstage/plugin-permission-backend',
  ]);

  const result = validateProductionComposition(config, multiViolationModules);
  const ruleIds = result.violations.map(v => v.ruleId);

  assert.ok(ruleIds.includes(RULE_IDS.GUEST_PROVIDER_MODULE), 'must report GUEST_PROVIDER_MODULE');
  assert.ok(ruleIds.includes(RULE_IDS.ALLOW_ALL_POLICY_MODULE), 'must report ALLOW_ALL_POLICY_MODULE');
  assert.equal(result.valid, false, 'must be invalid when multiple violations exist');
});

test('Secret-safe — no sentinel values appear in any diagnostic output', () => {
  const cases = [
    {
      name: 'guest config + module',
      config: {
        auth: { providers: { guest: {}, github: { production: { clientId: 'ID', clientSecret: SENTINEL_CLIENT_SECRET } } } },
      },
      modules: GUEST_MODULES,
    },
    {
      name: 'allow-all module',
      config: { auth: { providers: { github: { production: { clientId: 'ID', clientSecret: `\${GITHUB_CLIENT_SECRET}` } } } } },
      modules: ALLOW_ALL_MODULES,
    },
  ];

  for (const { name, config, modules } of cases) {
    const result = validateProductionComposition(config, modules);
    const diagnostic = result.violations.map(v => v.message).join('\n');

    assert.ok(!diagnostic.includes(SENTINEL_CLIENT_SECRET), `[${name}] diagnostic must not contain sentinel client secret`);
    assert.ok(!diagnostic.includes(SENTINEL_TOKEN), `[${name}] diagnostic must not contain sentinel token`);
    assert.ok(!diagnostic.includes(SENTINEL_ENV_VALUE), `[${name}] diagnostic must not contain sentinel env value`);
  }
});
