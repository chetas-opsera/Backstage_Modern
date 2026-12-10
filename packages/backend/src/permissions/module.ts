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

import { createBackendModule } from '@backstage/backend-plugin-api';
import { policyExtensionPoint } from '@backstage/plugin-permission-node/alpha';
import { ReferencePermissionPolicy } from './ReferencePermissionPolicy';

/**
 * A permission policy module that installs the production deny-by-default
 * reference policy. This module must only be loaded by the production
 * composition; the development composition retains the allow-all policy module
 * for local convenience.
 *
 * The module identity (`deny-by-default-policy`) is recorded in
 * packages/backend/src/security/productionSecurityManifest.json so that
 * automated validation can confirm the production composition includes it.
 */
export const permissionModuleDenyByDefaultPolicy = createBackendModule({
  pluginId: 'permission',
  moduleId: 'deny-by-default-policy',
  register(reg) {
    reg.registerInit({
      deps: { policy: policyExtensionPoint },
      async init({ policy }) {
        policy.setPolicy(new ReferencePermissionPolicy());
      },
    });
  },
});
