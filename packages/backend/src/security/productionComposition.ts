/*
 * Copyright 2024 The Backstage Authors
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
import { addSharedFeatures } from './sharedFeatures';

type Backend = ReturnType<typeof createBackend>;

/**
 * Applies the production security composition to the given backend instance.
 *
 * The production composition includes:
 * - GitHub and OpenShift authentication providers (approved non-guest providers)
 * - A registration point for the deny-by-default permission policy module
 *
 * The guest authentication provider and allow-all permission policy are
 * explicitly absent. The deny-by-default policy module must be wired in
 * separately at the DENY_BY_DEFAULT_POLICY_REGISTRATION_POINT below before
 * this backend is considered fully secure for production use.
 *
 * @internal
 */
export function applyProductionComposition(backend: Backend): void {
  // Shared non-security features
  addSharedFeatures(backend);

  // --- Authentication providers ---
  // GitHub provider (approved non-guest provider)
  backend.add(import('../authModuleGithubProvider'));

  // OpenShift provider (approved non-guest provider)
  backend.add(
    import('@backstage/plugin-auth-backend-module-openshift-provider'),
  );

  // Guest provider is intentionally absent in production.
  // Allow-all policy is intentionally absent in production.

  // --- Deny-by-default permission policy integration point ---
  //
  // DENY_BY_DEFAULT_POLICY_REGISTRATION_POINT
  //
  // Wire in the deny-by-default permission policy module here once WO-004
  // (deny-by-default policy capability) is implemented. Example:
  //
  //   backend.add(import('@backstage/plugin-permission-backend-module-deny-by-default-policy'));
  //
  // Until that module is available, the production backend relies on the
  // base permission-backend defaults. This integration point is the only
  // approved location for adding permission policy modules in production.
}
