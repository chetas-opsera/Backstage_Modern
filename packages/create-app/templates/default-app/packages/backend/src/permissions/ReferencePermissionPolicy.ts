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
  AuthorizeResult,
  PolicyDecision,
} from '@backstage/plugin-permission-common';
import {
  PermissionPolicy,
  PolicyQuery,
  PolicyQueryUser,
} from '@backstage/plugin-permission-node';
import {
  ALLOW_GRANT_NAMES,
  TASK_OWNER_CONDITIONAL_GRANTS,
} from './referencePermissionGrants';

/**
 * Production permission policy that denies all requests by default.
 *
 * Only permissions explicitly listed in referencePermissionGrants.ts receive
 * ALLOW or CONDITIONAL decisions. All other permissions are denied.
 * Requests without an authenticated user identity are always denied.
 */
export class ReferencePermissionPolicy implements PermissionPolicy {
  async handle(
    request: PolicyQuery,
    user?: PolicyQueryUser,
  ): Promise<PolicyDecision> {
    const permissionName = request.permission.name;

    if (!user) {
      return { result: AuthorizeResult.DENY };
    }

    if (ALLOW_GRANT_NAMES.has(permissionName)) {
      return { result: AuthorizeResult.ALLOW };
    }

    const conditionalGrant = TASK_OWNER_CONDITIONAL_GRANTS.get(permissionName);
    if (conditionalGrant) {
      const userEntityRef = user.info.userEntityRef;
      return {
        result: AuthorizeResult.CONDITIONAL,
        pluginId: conditionalGrant.pluginId,
        resourceType: conditionalGrant.resourceType,
        conditions: {
          rule: conditionalGrant.rule,
          resourceType: conditionalGrant.resourceType,
          params: { createdBy: [userEntityRef] },
        },
      };
    }

    return { result: AuthorizeResult.DENY };
  }
}
