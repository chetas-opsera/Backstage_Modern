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
 * Applies the development security composition to the given backend instance.
 *
 * The development composition includes:
 * - Guest authentication provider (development convenience only)
 * - Allow-all permission policy (development convenience only)
 *
 * WARNING: Never load the development composition in a production environment.
 * The guest provider and allow-all policy grant unauthenticated and
 * unconditionally authorized access and are unsafe for production use.
 */
export function applyDevelopmentComposition(backend: Backend): void {
  // Shared non-security features
  addSharedFeatures(backend);

  // --- Authentication providers ---
  // Guest provider — development convenience only, MUST NOT be loaded in production
  // See https://backstage.io/docs/backend-system/building-backends/migrating#the-auth-plugin
  backend.add(import('@backstage/plugin-auth-backend-module-guest-provider'));
  // See https://backstage.io/docs/auth/guest/provider

  // --- Permission policy ---
  // Allow-all policy — development convenience only, MUST NOT be loaded in production
  // See https://backstage.io/docs/permissions/getting-started for how to create your own permission policy
  backend.add(
    import('@backstage/plugin-permission-backend-module-allow-all-policy'),
  );
}
