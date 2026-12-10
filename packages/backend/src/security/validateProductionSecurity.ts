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

import { Config } from '@backstage/config';
import ruleIds from './productionSecurityRuleIds.json';

/**
 * Stable rule identifiers for production security violations.
 * These identifiers match productionSecurityRuleIds.json and are used by
 * deployment preflight checks for consistent diagnostics.
 *
 * @public
 */
export const productionSecurityRuleIds: Readonly<
  Record<keyof typeof ruleIds, string>
> = ruleIds;

/**
 * The supported backend environment modes.
 */
export type SecurityEnvironmentMode = 'development' | 'production';

/**
 * Describes the security composition of a backend instance: which provider
 * modules are loaded, which permission policy is active, and whether the
 * default backend auth policy is enforced.
 *
 * Both the manifest and effective configuration are validated so that neither
 * can mask unsafe settings in the other.
 */
export interface SecurityCompositionManifest {
  /**
   * The declared environment for this composition.
   */
  environment: SecurityEnvironmentMode;

  /**
   * The provider module identifiers loaded in this composition.
   * Use the short identifier (e.g. 'guest', 'github', 'openshift', 'google').
   */
  providerModules: string[];

  /**
   * The identity of the active permission policy.
   * Use 'allow-all' for the allow-all policy module and 'deny-by-default'
   * for the production deny-by-default policy module.
   */
  permissionPolicyIdentity: string;

  /**
   * Whether the default backend authentication policy is enforced.
   * Must be true for production compositions.
   */
  defaultAuthEnforced: boolean;
}

/**
 * A single detected security violation, including a stable rule ID, the
 * offending configuration key or feature identifier, and an actionable
 * message that never contains configuration values.
 */
export interface SecurityViolation {
  /** Stable rule identifier from productionSecurityRuleIds.json. */
  ruleId: string;

  /**
   * The configuration key that is unsafe, if applicable.
   * Never contains the value of the key.
   */
  configurationKey?: string;

  /**
   * The feature or manifest field that is unsafe, if applicable.
   */
  featureIdentifier?: string;

  /** Actionable, secret-safe message describing the violation. */
  message: string;
}

/**
 * Thrown when one or more production security rules are violated.
 * The violations array contains all detected issues with stable rule IDs.
 *
 * @public
 */
export class ProductionSecurityValidationError extends Error {
  public readonly violations: SecurityViolation[];

  constructor(violations: SecurityViolation[]) {
    const summary = violations.map(v => v.ruleId).join(', ');
    super(
      `Production security validation failed with ${violations.length} violation(s): ${summary}`,
    );
    this.name = 'ProductionSecurityValidationError';
    this.violations = violations;
    // Restore prototype chain for instanceof checks across transpilation
    Object.setPrototypeOf(this, new.target.prototype);
  }
}

/** Guest provider short identifier used in provider module lists. */
const GUEST_PROVIDER_ID = 'guest';

/** Allow-all permission policy identity constant. */
const ALLOW_ALL_POLICY_ID = 'allow-all';

/** Deny-by-default permission policy identity constant. */
const DENY_BY_DEFAULT_POLICY_ID = 'deny-by-default';

/**
 * Provider identifiers that are approved for production use.
 * Any provider other than guest that is in this list is treated as a valid
 * non-guest provider for the NON_GUEST_PROVIDER_REQUIRED check.
 */
const APPROVED_NON_GUEST_PROVIDERS: ReadonlySet<string> = new Set([
  'github',
  'openshift',
  'google',
  'microsoft',
  'okta',
  'gitlab',
  'bitbucket',
  'bitbucketServer',
  'oauth2',
  'oidc',
  'auth0',
  'awsAlb',
  'azureEasyAuth',
  'gcpIap',
  'cfAccess',
  'onelogin',
  'oauth2Proxy',
]);

/**
 * Input to validateProductionSecurity.
 */
export interface ValidateProductionSecurityInput {
  /** Must be 'production' for the production validator. */
  mode: SecurityEnvironmentMode;
  /** The merged effective configuration. */
  config: Config;
  /** The declared security composition manifest. */
  manifest: SecurityCompositionManifest;
}

/**
 * Validates that the resolved environment mode, effective configuration, and
 * security composition manifest are all safe for production use.
 *
 * Collects all detectable violations into a single error. Never prints
 * configuration values into messages or error output.
 *
 * @throws ProductionSecurityValidationError when one or more rules are violated.
 * @public
 */
export function validateProductionSecurity({
  mode,
  config,
  manifest,
}: ValidateProductionSecurityInput): void {
  const violations: SecurityViolation[] = [];

  // Rule: manifest must declare production environment
  if (manifest.environment !== 'production') {
    violations.push({
      ruleId: productionSecurityRuleIds.MODE_UNSUPPORTED,
      featureIdentifier: 'manifest.environment',
      message:
        'Security composition manifest declares a non-production environment; deploy using the production composition',
    });
  }

  // Rule: guest provider module must be absent from production composition
  if (manifest.providerModules.includes(GUEST_PROVIDER_ID)) {
    violations.push({
      ruleId: productionSecurityRuleIds.GUEST_PROVIDER_MODULE,
      featureIdentifier: 'auth-backend-module-guest-provider',
      message:
        'Unsafe production authentication: the guest provider module is included in the production composition',
    });
  }

  // Rule: guest provider must not be configured in effective configuration
  const guestConfig = config.getOptionalConfig('auth.providers.guest');
  if (guestConfig !== undefined) {
    violations.push({
      ruleId: productionSecurityRuleIds.GUEST_PROVIDER_CONFIG,
      configurationKey: 'auth.providers.guest',
      message:
        'Unsafe production authentication: auth.providers.guest is configured; remove the guest provider configuration for production',
    });
  }

  // Rule: dangerouslyAllowOutsideDevelopment override must be absent or false
  const guestOverride = config.getOptionalBoolean(
    'auth.providers.guest.dangerouslyAllowOutsideDevelopment',
  );
  if (guestOverride === true) {
    violations.push({
      ruleId: productionSecurityRuleIds.GUEST_OUTSIDE_DEVELOPMENT_OVERRIDE,
      configurationKey:
        'auth.providers.guest.dangerouslyAllowOutsideDevelopment',
      message:
        'Unsafe production override: auth.providers.guest.dangerouslyAllowOutsideDevelopment must not be enabled in production',
    });
  }

  // Rule: allow-all policy module must be absent from production composition
  if (manifest.permissionPolicyIdentity === ALLOW_ALL_POLICY_ID) {
    violations.push({
      ruleId: productionSecurityRuleIds.ALLOW_ALL_POLICY_MODULE,
      featureIdentifier: 'permission-backend-module-allow-all-policy',
      message:
        'Unsafe production authorization: the allow-all permission policy is enabled; deploy with the deny-by-default policy',
    });
  }

  // Rule: deny-by-default policy must be active in production
  if (manifest.permissionPolicyIdentity !== DENY_BY_DEFAULT_POLICY_ID) {
    violations.push({
      ruleId: productionSecurityRuleIds.DENY_BY_DEFAULT_POLICY_REQUIRED,
      featureIdentifier: 'permissionPolicyIdentity',
      message:
        'Missing production authorization: the deny-by-default permission policy is required; configure the production permission policy module',
    });
  }

  // Rule: dangerouslyDisableDefaultAuthPolicy must be absent or false
  const authPolicyDisabled = config.getOptionalBoolean(
    'backend.auth.dangerouslyDisableDefaultAuthPolicy',
  );
  if (authPolicyDisabled === true) {
    violations.push({
      ruleId: productionSecurityRuleIds.DEFAULT_AUTH_POLICY_DISABLED,
      configurationKey: 'backend.auth.dangerouslyDisableDefaultAuthPolicy',
      message:
        'Unsafe production authentication: backend.auth.dangerouslyDisableDefaultAuthPolicy must not be enabled; remove this setting to restore default backend authentication',
    });
  }

  // Rule: manifest must declare default auth enforcement
  if (!manifest.defaultAuthEnforced) {
    violations.push({
      ruleId: productionSecurityRuleIds.DEFAULT_AUTH_POLICY_DISABLED,
      featureIdentifier: 'manifest.defaultAuthEnforced',
      message:
        'Unsafe production authentication: the production composition must enforce default backend authentication',
    });
  }

  // Rule: at least one approved non-guest provider must be present and configured
  const nonGuestProviders = manifest.providerModules.filter(
    p => p !== GUEST_PROVIDER_ID && APPROVED_NON_GUEST_PROVIDERS.has(p),
  );

  if (nonGuestProviders.length === 0) {
    violations.push({
      ruleId: productionSecurityRuleIds.NON_GUEST_PROVIDER_REQUIRED,
      featureIdentifier: 'providerModules',
      message:
        'Missing production authentication: at least one approved non-guest authentication provider is required in the production composition',
    });
  } else {
    // Each non-guest provider must have required configuration present
    for (const provider of nonGuestProviders) {
      const providerConfig = config.getOptionalConfig(
        `auth.providers.${provider}`,
      );
      if (!providerConfig) {
        violations.push({
          ruleId: productionSecurityRuleIds.NON_GUEST_PROVIDER_REQUIRED,
          configurationKey: `auth.providers.${provider}`,
          message: `Missing production authentication: the ${provider} provider requires configuration at auth.providers.${provider}`,
        });
      }
    }
  }

  if (violations.length > 0) {
    throw new ProductionSecurityValidationError(violations);
  }
}

/**
 * Input to validateEnvironment.
 */
export interface ValidateEnvironmentInput {
  /**
   * The resolved environment mode. Must be 'development' or 'production'.
   * Undefined or unrecognized values are rejected.
   */
  mode: string | undefined;
  /** The merged effective configuration. */
  config: Config;
  /** The declared security composition manifest. */
  manifest: SecurityCompositionManifest;
}

/**
 * Dispatches security validation based on the resolved environment mode.
 *
 * - In production mode: delegates to validateProductionSecurity with all
 *   production rules applied.
 * - In development mode: permits permissive modules such as guest and
 *   allow-all, but still rejects unknown or missing modes.
 *
 * Missing or unrecognized modes are rejected rather than treated as
 * development to prevent misconfigured deployments from accidentally
 * bypassing production rules.
 *
 * @throws ProductionSecurityValidationError for missing mode, unknown mode,
 *   or any production rule violation.
 * @public
 */
export function validateEnvironment({
  mode,
  config,
  manifest,
}: ValidateEnvironmentInput): void {
  if (!mode) {
    throw new ProductionSecurityValidationError([
      {
        ruleId: productionSecurityRuleIds.MODE_REQUIRED,
        featureIdentifier: 'BACKSTAGE_ENV',
        message:
          'Missing explicit backend environment mode; set BACKSTAGE_ENV to development or production',
      },
    ]);
  }

  if (mode !== 'development' && mode !== 'production') {
    throw new ProductionSecurityValidationError([
      {
        ruleId: productionSecurityRuleIds.MODE_UNSUPPORTED,
        featureIdentifier: 'BACKSTAGE_ENV',
        message: `Unsupported backend environment mode; set BACKSTAGE_ENV to development or production`,
      },
    ]);
  }

  if (mode === 'production') {
    validateProductionSecurity({ mode: 'production', config, manifest });
  }
  // Development mode: allow permissive modules; no further checks required
}
