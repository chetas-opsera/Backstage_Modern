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
 * The production composition excludes the guest authentication provider and
 * the allow-all permission policy. A deny-by-default permission policy module
 * must be registered at the DENY_BY_DEFAULT_POLICY_REGISTRATION_POINT below.
 *
 * See https://backstage.io/docs/permissions/getting-started for how to create
 * your own permission policy.
 */
export function applyProductionComposition(backend: Backend): void {
  // Shared non-security features
  addSharedFeatures(backend);

  // Guest provider is intentionally absent in production.
  // Allow-all policy is intentionally absent in production.

  // --- Deny-by-default permission policy integration point ---
  //
  // DENY_BY_DEFAULT_POLICY_REGISTRATION_POINT
  //
  // Wire in a deny-by-default permission policy module here. Example:
  //
  //   backend.add(import('./permissionPolicyModule'));
  //
  // See https://backstage.io/docs/permissions/getting-started
}
