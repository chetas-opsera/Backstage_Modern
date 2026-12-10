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

/**
 * Sentinel values used in fixtures to verify that diagnostic output
 * never leaks credential-shaped content. These are not real secrets.
 */
export const SENTINEL = {
  /** Placeholder client secret – must never appear in validator output. */
  CLIENT_SECRET: 'SENTINEL_CLIENT_SECRET_NOT_REAL',
  /** Placeholder token – must never appear in validator output. */
  TOKEN: 'SENTINEL_TOKEN_NOT_REAL',
  /** Placeholder environment value – must never appear in validator output. */
  ENV_VALUE: 'SENTINEL_ENV_VALUE_NOT_REAL',
} as const;

/**
 * Module IDs used in composition manifests.
 * These match the published package names for guest auth and allow-all policy.
 */
export const MODULE_IDS = {
  GUEST_PROVIDER: '@backstage/plugin-auth-backend-module-guest-provider',
  ALLOW_ALL_POLICY: '@backstage/plugin-permission-backend-module-allow-all-policy',
  GITHUB_PROVIDER: '@backstage/plugin-auth-backend-module-github-provider',
  OPENSHIFT_PROVIDER: '@backstage/plugin-auth-backend-module-openshift-provider',
  PERMISSION_BACKEND: '@backstage/plugin-permission-backend',
  AUTH_BACKEND: '@backstage/plugin-auth-backend',
  CATALOG_BACKEND: '@backstage/plugin-catalog-backend',
} as const;

// ---------------------------------------------------------------------------
// Case 1 — Valid development composition and configuration
// ---------------------------------------------------------------------------

/**
 * Minimal configuration for a valid development environment.
 * Guest authentication and allow-all authorization are permitted in
 * development; the validator is not invoked or returns no violations.
 */
export const validDevelopmentConfig = new ConfigReader({
  backend: {
    baseUrl: 'http://localhost:7007',
    listen: { port: 7007 },
  },
  auth: {
    environment: 'development',
    providers: {
      guest: {},
    },
  },
});

/**
 * Module set for the valid development composition.
 * Includes the guest provider and allow-all policy, which are acceptable
 * in development but prohibited in production.
 */
export const validDevelopmentModules: ReadonlySet<string> = new Set([
  MODULE_IDS.AUTH_BACKEND,
  MODULE_IDS.GUEST_PROVIDER,
  MODULE_IDS.GITHUB_PROVIDER,
  MODULE_IDS.ALLOW_ALL_POLICY,
  MODULE_IDS.PERMISSION_BACKEND,
  MODULE_IDS.CATALOG_BACKEND,
]);

// ---------------------------------------------------------------------------
// Case 2 — Valid production composition and configuration
// ---------------------------------------------------------------------------

/**
 * Minimal configuration for a valid production environment.
 * Guest authentication is absent. A real GitHub provider is configured
 * with a secret reference (not an inline value). Allow-all policy is absent.
 */
export const validProductionConfig = new ConfigReader({
  backend: {
    baseUrl: 'https://backstage.example.com',
    listen: { port: 7007 },
  },
  auth: {
    environment: 'production',
    providers: {
      github: {
        production: {
          clientId: 'GITHUB_CLIENT_ID_REF',
          clientSecret: `\${GITHUB_CLIENT_SECRET}`,
        },
      },
    },
  },
});

/**
 * Module set for the valid production composition.
 * Does not include guest provider or allow-all policy.
 */
export const validProductionModules: ReadonlySet<string> = new Set([
  MODULE_IDS.AUTH_BACKEND,
  MODULE_IDS.GITHUB_PROVIDER,
  MODULE_IDS.OPENSHIFT_PROVIDER,
  MODULE_IDS.PERMISSION_BACKEND,
  MODULE_IDS.CATALOG_BACKEND,
]);

// ---------------------------------------------------------------------------
// Case 3 — Production with guest authentication (must fail)
// ---------------------------------------------------------------------------

/**
 * Production configuration that erroneously retains a guest auth provider.
 * This should produce a GUEST_PROVIDER_CONFIG violation and block startup.
 * The sentinel client secret must not appear in any diagnostic output.
 */
export const guestInProductionConfig = new ConfigReader({
  backend: {
    baseUrl: 'https://backstage.example.com',
    listen: { port: 7007 },
  },
  auth: {
    environment: 'production',
    providers: {
      guest: {},
      github: {
        production: {
          clientId: 'GITHUB_CLIENT_ID_REF',
          clientSecret: SENTINEL.CLIENT_SECRET,
        },
      },
    },
  },
});

/**
 * Production composition that also includes the guest provider module.
 * This should produce a GUEST_PROVIDER_MODULE violation in addition to
 * the GUEST_PROVIDER_CONFIG violation from the configuration check.
 */
export const guestInProductionModules: ReadonlySet<string> = new Set([
  MODULE_IDS.AUTH_BACKEND,
  MODULE_IDS.GUEST_PROVIDER,
  MODULE_IDS.GITHUB_PROVIDER,
  MODULE_IDS.PERMISSION_BACKEND,
  MODULE_IDS.CATALOG_BACKEND,
]);

/**
 * Production composition where only the guest module is present (no config).
 * Should produce a GUEST_PROVIDER_MODULE violation.
 */
export const guestModuleOnlyInProductionModules: ReadonlySet<string> = new Set([
  MODULE_IDS.AUTH_BACKEND,
  MODULE_IDS.GUEST_PROVIDER,
  MODULE_IDS.GITHUB_PROVIDER,
  MODULE_IDS.PERMISSION_BACKEND,
  MODULE_IDS.CATALOG_BACKEND,
]);

/**
 * Valid production configuration (no guest config) paired with a
 * composition that includes the guest module.
 */
export const guestModuleOnlyInProductionConfig = new ConfigReader({
  backend: {
    baseUrl: 'https://backstage.example.com',
    listen: { port: 7007 },
  },
  auth: {
    environment: 'production',
    providers: {
      github: {
        production: {
          clientId: 'GITHUB_CLIENT_ID_REF',
          clientSecret: `\${GITHUB_CLIENT_SECRET}`,
        },
      },
    },
  },
});

// ---------------------------------------------------------------------------
// Case 4 — Production with allow-all authorization policy (must fail)
// ---------------------------------------------------------------------------

/**
 * Production configuration that is otherwise clean, but the composition
 * includes the allow-all policy module.
 * Should produce an ALLOW_ALL_POLICY_MODULE violation.
 * The sentinel token must not appear in any diagnostic output.
 */
export const allowAllInProductionConfig = new ConfigReader({
  backend: {
    baseUrl: 'https://backstage.example.com',
    listen: { port: 7007 },
  },
  auth: {
    environment: 'production',
    providers: {
      github: {
        production: {
          clientId: 'GITHUB_CLIENT_ID_REF',
          clientSecret: `\${GITHUB_CLIENT_SECRET}`,
        },
      },
    },
  },
});

/**
 * Production composition that includes the allow-all policy module.
 * This should produce an ALLOW_ALL_POLICY_MODULE violation and block startup.
 */
export const allowAllInProductionModules: ReadonlySet<string> = new Set([
  MODULE_IDS.AUTH_BACKEND,
  MODULE_IDS.GITHUB_PROVIDER,
  MODULE_IDS.ALLOW_ALL_POLICY,
  MODULE_IDS.PERMISSION_BACKEND,
  MODULE_IDS.CATALOG_BACKEND,
]);
