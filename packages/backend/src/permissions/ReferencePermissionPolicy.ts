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
 * Production permission policy that denies all requests by default and only
 * allows the permissions explicitly listed in the reference grant matrix
 * (docs/modernization/g5-production-security-matrix.md).
 *
 * Requests without an authenticated user identity are denied unconditionally.
 * Resource permissions that require ownership verification return CONDITIONAL
 * so that the plugin can evaluate the condition against the resource before
 * granting access.
 *
 * Unexpected evaluation errors propagate to the permission framework; they are
 * never converted to ALLOW or silently suppressed.
 */
export class ReferencePermissionPolicy implements PermissionPolicy {
  async handle(
    request: PolicyQuery,
    user?: PolicyQueryUser,
  ): Promise<PolicyDecision> {
    const permissionName = request.permission.name;

    // All grants require an authenticated identity. Deny requests that arrive
    // without a resolved user (e.g. unauthenticated or anonymous requests).
    if (!user) {
      return { result: AuthorizeResult.DENY };
    }

    // Unconditional ALLOW for listed read and create permissions.
    if (ALLOW_GRANT_NAMES.has(permissionName)) {
      return { result: AuthorizeResult.ALLOW };
    }

    // CONDITIONAL for task-ownership-gated permissions. The condition is
    // evaluated by the plugin's condition applier using the requesting user's
    // entity ref so that only the owner's tasks are accessible.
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

    // Default: deny all unlisted permissions, known or unknown.
    return { result: AuthorizeResult.DENY };
  }
}
