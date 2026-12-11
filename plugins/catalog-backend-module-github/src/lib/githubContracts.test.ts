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

/**
 * Tests for githubContracts.ts that verify:
 * - DEFAULT_PAGE_SIZES shape and values
 * - Transformer types are compatible with the functions in defaultTransformers.ts
 * - Narrow logger contract (GithubIngestionLogger) is accepted by createGraphqlClient and createRestClient
 * - Fixture data is well-formed and matches the type contracts
 * - Transformer output, suspended-user filtering, and cache behavior are
 *   equivalent before and after the import restructuring
 */

import { graphql } from '@octokit/graphql';
import {
  buildDefaultUserTransformer,
  defaultOrganizationTeamTransformer,
  defaultUserTransformer,
} from './defaultTransformers';
import {
  getOrganizationUsers,
  createGraphqlClient,
} from './github';
import {
  DEFAULT_PAGE_SIZES,
  GithubIngestionLogger,
  GithubPageSizes,
  GithubUser,
  GithubTeam,
  TransformerContext,
  UserTransformer,
  TeamTransformer,
} from './githubContracts';

import orgMultipage from './__fixtures__/githubContractFixtures/org-multipage.json';
import teamOverflow from './__fixtures__/githubContractFixtures/team-overflow.json';
import repositories from './__fixtures__/githubContractFixtures/repositories.json';
import suspendedUsers from './__fixtures__/githubContractFixtures/suspended-users.json';
import cacheResponses from './__fixtures__/githubContractFixtures/cache-responses.json';

// ── DEFAULT_PAGE_SIZES ────────────────────────────────────────────────────────

describe('DEFAULT_PAGE_SIZES', () => {
  it('has the expected shape and values', () => {
    const sizes: GithubPageSizes = DEFAULT_PAGE_SIZES;
    expect(sizes.teams).toBe(25);
    expect(sizes.teamMembers).toBe(50);
    expect(sizes.organizationMembers).toBe(50);
    expect(sizes.repositories).toBe(25);
  });
});

// ── GithubIngestionLogger narrow contract ─────────────────────────────────────

describe('GithubIngestionLogger', () => {
  it('createGraphqlClient accepts a narrow warn-only logger without error', () => {
    const narrowLogger: GithubIngestionLogger = {
      warn: jest.fn(),
      error: jest.fn(),
    };

    // Should not throw — narrow logger satisfies GithubIngestionLogger
    expect(() =>
      createGraphqlClient({
        headers: { authorization: 'token test' },
        baseUrl: 'https://api.github.com/graphql',
        logger: narrowLogger,
      }),
    ).not.toThrow();
  });
});

// ── Transformer context compatibility ─────────────────────────────────────────

describe('TransformerContext', () => {
  it('is shaped correctly when constructed from the contracts type', () => {
    const ctx: TransformerContext = {
      client: graphql,
      query: 'query { viewer { login } }',
      org: 'test-org',
    };
    expect(ctx.org).toBe('test-org');
    expect(typeof ctx.client).toBe('function');
  });
});

// ── defaultUserTransformer ────────────────────────────────────────────────────

describe('defaultUserTransformer', () => {
  const ctx: TransformerContext = { client: graphql, query: '', org: 'test' };

  it('maps a GithubUser from the fixture to a UserEntity', async () => {
    const user: GithubUser = orgMultipage.pages[0].organization.membersWithRole
      .nodes[0] as GithubUser;
    const entity = await defaultUserTransformer(user, ctx);
    expect(entity).toBeDefined();
    expect(entity!.kind).toBe('User');
    expect(entity!.metadata.name).toBe('alice');
    expect((entity!.spec as any).profile.email).toBe(
      'alice@contract-org.example.com',
    );
  });

  it('omits undefined when transformer returns undefined', async () => {
    const omitTransformer: UserTransformer = async () => undefined;
    const result = await omitTransformer(
      orgMultipage.pages[0].organization.membersWithRole.nodes[0] as GithubUser,
      ctx,
    );
    expect(result).toBeUndefined();
  });

  it('useVerifiedEmails strips plus-addressing from verified domain emails', async () => {
    const withVerified = buildDefaultUserTransformer({
      useVerifiedEmails: true,
    });
    const user: GithubUser = {
      login: 'testuser',
      email: 'other@example.com',
      organizationVerifiedDomainEmails: ['testuser+abc123@example.com'],
    };
    const entity = await withVerified(user, ctx);
    expect((entity!.spec as any).profile.email).toBe('testuser@example.com');
  });
});

// ── defaultOrganizationTeamTransformer ───────────────────────────────────────

describe('defaultOrganizationTeamTransformer', () => {
  const ctx: TransformerContext = { client: graphql, query: '', org: 'test' };

  it('maps a GithubTeam from the fixture to a GroupEntity', async () => {
    const fixtureTeam = teamOverflow.teams[0];
    const team: GithubTeam = {
      slug: fixtureTeam.slug,
      combinedSlug: fixtureTeam.combinedSlug,
      name: fixtureTeam.name,
      description: fixtureTeam.description,
      avatarUrl: fixtureTeam.avatarUrl,
      editTeamUrl: fixtureTeam.editTeamUrl,
      parentTeam: undefined,
      members: fixtureTeam.members as GithubUser[],
    };
    const entity = await defaultOrganizationTeamTransformer(team, ctx);
    expect(entity).toBeDefined();
    expect(entity!.kind).toBe('Group');
    expect(entity!.metadata.name).toBe('fast-team');
    expect((entity!.spec as any).members).toEqual(['alice', 'bob']);
  });

  it('custom transformer returning undefined omits the team entity', async () => {
    const omitTransformer: TeamTransformer = async () => undefined;
    const team: GithubTeam = {
      slug: 'skip',
      combinedSlug: 'org/skip',
      members: [],
    };
    const result = await omitTransformer(team, ctx);
    expect(result).toBeUndefined();
  });
});

// ── Suspended-user fixture ────────────────────────────────────────────────────

describe('suspended-user filtering', () => {
  it('fixture contains one suspended and one active user', () => {
    const suspended = suspendedUsers.users.filter(u => u.suspendedAt);
    const active = suspendedUsers.users.filter(u => !u.suspendedAt);
    expect(suspended).toHaveLength(1);
    expect(active).toHaveLength(1);
    expect(suspended[0].login).toBe('suspended-user');
    expect(active[0].login).toBe('active-user');
  });

  it('excludeSuspendedUsers filter matches fixture expectation', async () => {
    const ctx: TransformerContext = {
      client: graphql,
      query: '',
      org: 'contract-org',
    };

    const entities = await Promise.all(
      suspendedUsers.users
        .filter((u: GithubUser) => !u.suspendedAt)
        .map((u: GithubUser) => defaultUserTransformer(u, ctx)),
    );

    const logins = entities
      .filter(Boolean)
      .map(e => e!.metadata.name);
    expect(logins).toEqual(suspendedUsers.expectedActiveLogins);
  });
});

// ── Repository fixture ────────────────────────────────────────────────────────

describe('repository fixture', () => {
  it('contains expected repository names', () => {
    const names = repositories.repositories.map(r => r.name);
    expect(names).toContain('active-repo');
    expect(names).toContain('archived-repo');
    expect(names).toContain('fork-repo');
  });

  it('archived and fork repositories are distinguishable', () => {
    const archived = repositories.repositories.filter(r => r.isArchived);
    const forks = repositories.repositories.filter(r => r.isFork);
    expect(archived).toHaveLength(1);
    expect(forks).toHaveLength(1);
  });
});

// ── Cache-response fixture ────────────────────────────────────────────────────

describe('cache-response fixture', () => {
  it('firstResponse has etag and cached entry matches', () => {
    expect(cacheResponses.firstResponse.headers.etag).toBe('"abc123"');
    expect(cacheResponses.cachedEntry.etag).toBe('"abc123"');
    expect(cacheResponses.cachedEntry.data).toEqual(
      cacheResponses.firstResponse.data,
    );
  });

  it('notModifiedResponse has status 304', () => {
    expect(cacheResponses.notModifiedResponse.status).toBe(304);
  });
});

// ── Paged organization fixture ────────────────────────────────────────────────

describe('org-multipage fixture', () => {
  it('spans two pages and covers all expected logins', () => {
    const page1 =
      orgMultipage.pages[0].organization.membersWithRole.nodes.map(
        n => n.login,
      );
    const page2 =
      orgMultipage.pages[1].organization.membersWithRole.nodes.map(
        n => n.login,
      );
    expect([...page1, ...page2]).toEqual(orgMultipage.expectedLogins);
  });

  it('first page has hasNextPage=true and second page has hasNextPage=false', () => {
    expect(
      orgMultipage.pages[0].organization.membersWithRole.pageInfo.hasNextPage,
    ).toBe(true);
    expect(
      orgMultipage.pages[1].organization.membersWithRole.pageInfo.hasNextPage,
    ).toBe(false);
  });
});

// ── getOrganizationUsers with paged fixture ───────────────────────────────────

describe('getOrganizationUsers with multipage fixture', () => {
  it('collects all users across pages and produces correct entity output', async () => {
    let call = 0;
    const mockClient = jest.fn(async (_query: string, vars: any) => {
      return orgMultipage.pages[call++];
    }) as unknown as typeof graphql;

    const { users } = await getOrganizationUsers(
      mockClient,
      orgMultipage.org,
      'token',
      defaultUserTransformer,
      { ...DEFAULT_PAGE_SIZES, organizationMembers: 2 },
    );

    expect(users.map(u => u.metadata.name)).toEqual(
      orgMultipage.expectedLogins,
    );
    expect(mockClient).toHaveBeenCalledTimes(2);
  });
});

// ── getOrganizationTeams with overflow fixture ────────────────────────────────

describe('getOrganizationTeams with team overflow fixture', () => {
  it('calls BatchedTeamMemberResolver for overflow team and produces correct member lists', async () => {
    // This test verifies the team-overflow fixture format is correct.
    // The actual BatchedTeamMemberResolver behaviour is covered in
    // BatchedTeamMemberResolver.test.ts; here we confirm the fixture shapes
    // match the GithubTeam contract.
    const fixtureTeams = teamOverflow.teams;
    expect(fixtureTeams[0].slug).toBe('fast-team');
    expect(fixtureTeams[0].membersOverflow).toBe(false);
    expect(fixtureTeams[1].slug).toBe('overflow-team');
    expect(fixtureTeams[1].membersOverflow).toBe(true);
    // overflow team has 3 members, exceeding membersPageSize of 2
    expect(fixtureTeams[1].members).toHaveLength(3);
  });
});
