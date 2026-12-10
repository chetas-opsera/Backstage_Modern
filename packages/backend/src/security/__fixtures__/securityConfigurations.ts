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
import { SecurityCompositionManifest } from '../validateProductionSecurity';

/**
 * A sentinel secret value used in tests to verify that error messages and
 * serialized output do not contain configuration values.
 */
export const TEST_SECRET_SENTINEL = 'super-secret-github-token-abc123xyz';

// ---------------------------------------------------------------------------
// Valid development fixture
// ---------------------------------------------------------------------------

/** Config fixture for a valid development environment. */
export const validDevelopmentConfig = new ConfigReader({
  backend: {
    baseUrl: 'http://localhost:7007',
  },
  auth: {
    providers: {
      guest: {},
    },
  },
});

/** Manifest fixture for a valid development composition. */
export const validDevelopmentManifest: SecurityCompositionManifest = {
  environment: 'development',
  providerModules: ['guest', 'github'],
  permissionPolicyIdentity: 'allow-all',
  defaultAuthEnforced: false,
};

// ---------------------------------------------------------------------------
// Valid production fixture
// ---------------------------------------------------------------------------

/** Config fixture for a valid production environment. */
export const validProductionConfig = new ConfigReader({
  backend: {
    baseUrl: 'https://backstage.example.com',
  },
  auth: {
    providers: {
      github: {
        development: {
          clientId: 'github-client-id',
          clientSecret: TEST_SECRET_SENTINEL,
        },
      },
    },
  },
});

/** Manifest fixture for a valid production composition. */
export const validProductionManifest: SecurityCompositionManifest = {
  environment: 'production',
  providerModules: ['github'],
  permissionPolicyIdentity: 'deny-by-default',
  defaultAuthEnforced: true,
};

// ---------------------------------------------------------------------------
// Negative fixtures – one violation per rule
// ---------------------------------------------------------------------------

/** Config with guest provider configured (GUEST_PROVIDER_CONFIG). */
export const guestInProductionConfig = new ConfigReader({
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

/** Manifest that includes guest in a production composition (GUEST_PROVIDER_MODULE). */
export const guestInProductionManifest: SecurityCompositionManifest = {
  environment: 'production',
  providerModules: ['guest', 'github'],
  permissionPolicyIdentity: 'deny-by-default',
  defaultAuthEnforced: true,
};

/** Config with guest dangerouslyAllowOutsideDevelopment override set. */
export const guestOverrideConfig = new ConfigReader({
  auth: {
    providers: {
      guest: {
        dangerouslyAllowOutsideDevelopment: true,
      },
      github: {
        development: {
          clientId: 'id',
          clientSecret: TEST_SECRET_SENTINEL,
        },
      },
    },
  },
});

/** Config for allow-all policy test (no additional unsafe settings). */
export const allowAllPolicyConfig = new ConfigReader({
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

/** Manifest with allow-all policy in a production composition (ALLOW_ALL_POLICY_MODULE). */
export const allowAllPolicyManifest: SecurityCompositionManifest = {
  environment: 'production',
  providerModules: ['github'],
  permissionPolicyIdentity: 'allow-all',
  defaultAuthEnforced: true,
};

/** Manifest missing deny-by-default policy (DENY_BY_DEFAULT_POLICY_REQUIRED). */
export const noPolicyManifest: SecurityCompositionManifest = {
  environment: 'production',
  providerModules: ['github'],
  permissionPolicyIdentity: 'custom-unrecognized-policy',
  defaultAuthEnforced: true,
};

/** Config with dangerouslyDisableDefaultAuthPolicy set (DEFAULT_AUTH_POLICY_DISABLED). */
export const disabledDefaultAuthConfig = new ConfigReader({
  backend: {
    auth: {
      dangerouslyDisableDefaultAuthPolicy: true,
    },
  },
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

/** Manifest with defaultAuthEnforced false (DEFAULT_AUTH_POLICY_DISABLED). */
export const disabledDefaultAuthManifest: SecurityCompositionManifest = {
  environment: 'production',
  providerModules: ['github'],
  permissionPolicyIdentity: 'deny-by-default',
  defaultAuthEnforced: false,
};

/** Manifest with no non-guest provider (NON_GUEST_PROVIDER_REQUIRED). */
export const noNonGuestProviderManifest: SecurityCompositionManifest = {
  environment: 'production',
  providerModules: [],
  permissionPolicyIdentity: 'deny-by-default',
  defaultAuthEnforced: true,
};

/** Config with no provider configuration (NON_GUEST_PROVIDER_REQUIRED). */
export const noProviderConfig = new ConfigReader({});

/** Manifest with a provider but missing config (NON_GUEST_PROVIDER_REQUIRED via missing config). */
export const missingProviderConfigManifest: SecurityCompositionManifest = {
  environment: 'production',
  providerModules: ['github'],
  permissionPolicyIdentity: 'deny-by-default',
  defaultAuthEnforced: true,
};
