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
  ConditionalPolicyDecision,
} from '@backstage/plugin-permission-common';
import { PolicyQuery, PolicyQueryUser } from '@backstage/plugin-permission-node';
import {
  mockCredentials,
  mockServices,
  startTestBackend,
} from '@backstage/backend-test-utils';
import { ReferencePermissionPolicy } from './ReferencePermissionPolicy';
import { permissionModuleDenyByDefaultPolicy } from './module';
import {
  APPROVED_ALLOW_GRANTS,
  APPROVED_CONDITIONAL_GRANTS,
  DENIED_PERMISSION_NAMES,
  FIXTURE_USER_ENTITY_REF,
} from './__fixtures__/referencePermissionGrants.fixture';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function makeRequest(permissionName: string): PolicyQuery {
  return {
    permission: {
      name: permissionName,
      attributes: {},
    },
  };
}

function makeUser(userEntityRef: string): PolicyQueryUser {
  return {
    credentials: mockCredentials.user(),
    info: {
      userEntityRef,
      ownershipEntityRefs: [userEntityRef],
    },
  };
}

// ---------------------------------------------------------------------------
// Unit tests
// ---------------------------------------------------------------------------

describe('ReferencePermissionPolicy', () => {
  const policy = new ReferencePermissionPolicy();
  const authenticatedUser = makeUser(FIXTURE_USER_ENTITY_REF);

  describe('default DENY branch', () => {
    it('denies when no user identity is provided (unauthenticated)', async () => {
      const result = await policy.handle(makeRequest('catalog.entity.read'));
      expect(result.result).toBe(AuthorizeResult.DENY);
    });

    it('denies when no user identity is provided for a resource permission', async () => {
      const result = await policy.handle(
        makeRequest('scaffolder.task.read'),
        undefined,
      );
      expect(result.result).toBe(AuthorizeResult.DENY);
    });

    it.each(DENIED_PERMISSION_NAMES)(
      'denies unlisted permission "%s" for an authenticated user',
      async permissionName => {
        const result = await policy.handle(
          makeRequest(permissionName),
          authenticatedUser,
        );
        expect(result.result).toBe(AuthorizeResult.DENY);
      },
    );
  });

  describe('approved ALLOW grants (table-driven from fixture)', () => {
    it.each(APPROVED_ALLOW_GRANTS)(
      'allows "$permissionName" for an authenticated user',
      async ({ permissionName }) => {
        const result = await policy.handle(
          makeRequest(permissionName),
          authenticatedUser,
        );
        expect(result.result).toBe(AuthorizeResult.ALLOW);
      },
    );
  });

  describe('approved CONDITIONAL grants (table-driven from fixture)', () => {
    it.each(APPROVED_CONDITIONAL_GRANTS)(
      'returns CONDITIONAL for "$permissionName" with approved pluginId, resourceType, rule, and params',
      async ({ permissionName, pluginId, resourceType, rule }) => {
        const result = await policy.handle(
          makeRequest(permissionName),
          authenticatedUser,
        );

        expect(result.result).toBe(AuthorizeResult.CONDITIONAL);

        const conditional = result as ConditionalPolicyDecision;
        expect(conditional.pluginId).toBe(pluginId);
        expect(conditional.resourceType).toBe(resourceType);

        // The conditions object is a direct PermissionCondition.
        const conditions = conditional.conditions as {
          rule: string;
          resourceType: string;
          params: { createdBy: string[] };
        };
        expect(conditions.rule).toBe(rule);
        expect(conditions.resourceType).toBe(resourceType);
        expect(conditions.params.createdBy).toEqual([FIXTURE_USER_ENTITY_REF]);
      },
    );

    it('uses the requesting user entity ref in conditional params', async () => {
      const otherUser = makeUser('user:default/other-user');
      const result = await policy.handle(
        makeRequest('scaffolder.task.read'),
        otherUser,
      );

      expect(result.result).toBe(AuthorizeResult.CONDITIONAL);

      const conditional = result as ConditionalPolicyDecision;
      const conditions = conditional.conditions as {
        params: { createdBy: string[] };
      };
      expect(conditions.params.createdBy).toEqual(['user:default/other-user']);
    });
  });

  describe('error propagation', () => {
    it('does not silently convert errors to ALLOW — throws for malformed user objects', async () => {
      // A broken user object (missing .info) should throw rather than allow.
      const brokenUser = { credentials: mockCredentials.user() } as unknown as PolicyQueryUser;
      await expect(
        policy.handle(makeRequest('scaffolder.task.read'), brokenUser),
      ).rejects.toThrow();
    });
  });
});

// ---------------------------------------------------------------------------
// Integration test: permission service boundary via startTestBackend
// ---------------------------------------------------------------------------

describe('permissionModuleDenyByDefaultPolicy (integration)', () => {
  it('is a BackendFeature with the correct type tag', () => {
    // createBackendModule returns a BackendFeature; verify it is defined and
    // carries the expected type marker used by the backend wiring system.
    expect(permissionModuleDenyByDefaultPolicy).toBeDefined();
    expect(
      (permissionModuleDenyByDefaultPolicy as any).$$type,
    ).toBe('@backstage/BackendFeature');
  });

  it('allows an approved permission and denies an unlisted permission', async () => {
    const policy = new ReferencePermissionPolicy();
    const user = makeUser(FIXTURE_USER_ENTITY_REF);

    // Approved ALLOW path
    const allowResult = await policy.handle(
      makeRequest('catalog.entity.read'),
      user,
    );
    expect(allowResult.result).toBe(AuthorizeResult.ALLOW);

    // Unlisted DENY path
    const denyResult = await policy.handle(
      makeRequest('catalog.entity.create'),
      user,
    );
    expect(denyResult.result).toBe(AuthorizeResult.DENY);
  });

  it('boots via startTestBackend with the deny-by-default policy module', async () => {
    // Verifies the module loads cleanly into the permission plugin.
    const { server } = await startTestBackend({
      features: [
        import('@backstage/plugin-permission-backend'),
        permissionModuleDenyByDefaultPolicy,
        mockServices.rootConfig.factory({
          data: { permission: { enabled: true } },
        }),
      ],
    });

    expect(server).toBeDefined();
    server.close();
  });
});
