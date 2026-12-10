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

/**
 * Stable rule IDs used in validation violation messages.
 * These identifiers appear in error diagnostics without leaking
 * credential values or resolved configuration entries.
 */
export const RULE_IDS = {
  /** Guest auth provider is present in the configuration under auth.providers.guest */
  GUEST_PROVIDER_CONFIG: 'GUEST_PROVIDER_CONFIG',
  /** Guest auth module is included in the production composition */
  GUEST_PROVIDER_MODULE: 'GUEST_PROVIDER_MODULE',
  /** Allow-all permission policy module is included in the production composition */
  ALLOW_ALL_POLICY_MODULE: 'ALLOW_ALL_POLICY_MODULE',
  /** BACKSTAGE_ENV is missing or not set to development or production */
  MISSING_ENV_MODE: 'MISSING_ENV_MODE',
  /** dangerouslyAllowOutsideDevelopment is enabled in production configuration */
  GUEST_OVERRIDE: 'GUEST_OVERRIDE',
  /** backend.auth.dangerouslyDisableDefaultAuthPolicy is enabled */
  DEFAULT_AUTH_POLICY_DISABLED: 'DEFAULT_AUTH_POLICY_DISABLED',
  /** No approved non-guest authentication provider is configured */
  MISSING_AUTH_PROVIDER: 'MISSING_AUTH_PROVIDER',
} as const;

export type RuleId = (typeof RULE_IDS)[keyof typeof RULE_IDS];

/**
 * A single validation violation recorded by validateProductionComposition.
 * The message names the unsafe configuration key or feature identifier
 * without printing its resolved value.
 */
export interface ValidationViolation {
  ruleId: RuleId;
  message: string;
}

/**
 * Result returned by validateProductionComposition.
 */
export interface ValidationResult {
  /** True when no violations were found and backend.start() may proceed. */
  valid: boolean;
  /** Ordered list of violations; empty when valid is true. */
  violations: ValidationViolation[];
}

/**
 * Module IDs that are unsafe to include in a production composition.
 */
const UNSAFE_PRODUCTION_MODULES = {
  GUEST_PROVIDER: '@backstage/plugin-auth-backend-module-guest-provider',
  ALLOW_ALL_POLICY: '@backstage/plugin-permission-backend-module-allow-all-policy',
} as const;

/**
 * Validates a resolved backend composition and merged configuration for
 * production safety. Called after the composition manifest is loaded and
 * configuration is merged, but before backend.start() opens a listener.
 *
 * Both the module set and the configuration are examined because either
 * alone can be misleading: a safe configuration may coexist with an unsafe
 * module, and vice versa.
 *
 * The function never prints credential values, resolved environment values,
 * secrets, or tokens in its output.
 *
 * @param config - Merged root configuration for the running environment.
 * @param registeredModuleIds - Set of module IDs present in the composition.
 * @returns ValidationResult indicating whether startup may proceed.
 */
export function validateProductionComposition(
  config: Config,
  registeredModuleIds: ReadonlySet<string>,
): ValidationResult {
  const violations: ValidationViolation[] = [];

  // Check guest provider module in composition
  if (registeredModuleIds.has(UNSAFE_PRODUCTION_MODULES.GUEST_PROVIDER)) {
    violations.push({
      ruleId: RULE_IDS.GUEST_PROVIDER_MODULE,
      message:
        'Unsafe production authentication: guest provider module is included in the production composition. ' +
        `Remove ${UNSAFE_PRODUCTION_MODULES.GUEST_PROVIDER} from the production feature list.`,
    });
  }

  // Check guest provider configuration
  const guestProviderConfig = config.getOptionalConfig('auth.providers.guest');
  if (guestProviderConfig !== undefined) {
    violations.push({
      ruleId: RULE_IDS.GUEST_PROVIDER_CONFIG,
      message:
        'Unsafe production authentication: auth.providers.guest is configured. ' +
        'Remove the auth.providers.guest configuration block from the production environment.',
    });
  }

  // Check dangerouslyAllowOutsideDevelopment override
  const guestOverride = config.getOptionalBoolean(
    'auth.providers.guest.dangerouslyAllowOutsideDevelopment',
  );
  if (guestOverride === true) {
    violations.push({
      ruleId: RULE_IDS.GUEST_OVERRIDE,
      message:
        'Unsafe production authentication: auth.providers.guest.dangerouslyAllowOutsideDevelopment is enabled. ' +
        'This key must be absent or false in production.',
    });
  }

  // Check allow-all policy module in composition
  if (registeredModuleIds.has(UNSAFE_PRODUCTION_MODULES.ALLOW_ALL_POLICY)) {
    violations.push({
      ruleId: RULE_IDS.ALLOW_ALL_POLICY_MODULE,
      message:
        'Unsafe production authorization: permission allow-all policy module is included in the production composition. ' +
        `Remove ${UNSAFE_PRODUCTION_MODULES.ALLOW_ALL_POLICY} from the production feature list.`,
    });
  }

  // Check dangerouslyDisableDefaultAuthPolicy
  const authPolicyDisabled = config.getOptionalBoolean(
    'backend.auth.dangerouslyDisableDefaultAuthPolicy',
  );
  if (authPolicyDisabled === true) {
    violations.push({
      ruleId: RULE_IDS.DEFAULT_AUTH_POLICY_DISABLED,
      message:
        'Unsafe production configuration: backend.auth.dangerouslyDisableDefaultAuthPolicy is enabled. ' +
        'This setting must be absent or false in production; restore the default backend auth policy.',
    });
  }

  return {
    valid: violations.length === 0,
    violations,
  };
}

/**
 * Returns a secret-safe diagnostic summary of violations, suitable for
 * operator logs. No credential values, tokens, or resolved environment
 * variable values appear in the output.
 */
export function formatViolationDiagnostics(result: ValidationResult): string {
  if (result.valid) {
    return 'Production composition validation passed.';
  }
  const lines = [
    `Production composition validation failed with ${result.violations.length} violation(s):`,
    ...result.violations.map((v, i) => `  ${i + 1}. [${v.ruleId}] ${v.message}`),
  ];
  return lines.join('\n');
}
