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
  Permission,
  PolicyDecision,
} from '@backstage/plugin-permission-common';
import {
  PermissionPolicy,
  PolicyQuery,
  PolicyQueryUser,
} from '@backstage/plugin-permission-node';

/**
 * Named catalog-read permissions that are explicitly allowed by the
 * production reference policy. All other permissions default to DENY.
 */
const CATALOG_READ_ALLOW_LIST: ReadonlySet<string> = new Set([
  'catalog.entity.read',
  'catalog.location.read',
  'catalog.ingestion.read',
]);

/**
 * Production reference permission policy.
 *
 * Default decision is DENY. Explicit branches return ALLOW only for
 * the named permissions in the catalog-read allow list. All other
 * permissions, including scaffolder, catalog write, and admin
 * operations, are denied unless a separate named grant is added.
 *
 * This implements the least-privilege reference described in the
 * Trust Boundaries security architecture.
 */
export class ProductionPermissionPolicy implements PermissionPolicy {
  async handle(
    request: PolicyQuery,
    _user?: PolicyQueryUser,
  ): Promise<PolicyDecision> {
    if (this.isCatalogReadAllowed(request.permission)) {
      return { result: AuthorizeResult.ALLOW };
    }
    return { result: AuthorizeResult.DENY };
  }

  private isCatalogReadAllowed(permission: Permission): boolean {
    return CATALOG_READ_ALLOW_LIST.has(permission.name);
  }
}
