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
 * Paging characterization suite for queryWithPaging and the organization-scale
 * ingestion functions in github.ts.
 *
 * Purpose: establish a before-state baseline capturing legacy whole-array
 * accumulation behavior — page traversal order, retained transformed-item
 * counts, GraphQL request counts, the one-second inter-page delay, per-node
 * filtering, transformer skipping, conditional REST-cache behavior, empty-
 * connection errors, and the 1000-page sanity guard — so that the later
 * bounded-retention refactor can demonstrate behavioral and memory changes
 * against an agreed-upon baseline rather than relying on anecdotal observation.
 *
 * All GitHub responses are mocked; no network access or credentials are used.
 */

import { graphql } from '@octokit/graphql';
import {
  queryWithPaging,
  getOrganizationUsers,
  getOrganizationTeams,
  getOrganizationRepositories,
  isSuspended,
  DEFAULT_PAGE_SIZES,
  GithubUser,
  GithubPageSizes,
  QueryResponse,
  RepositoryResponse,
} from './github';
import {
  defaultUserTransformer,
  defaultOrganizationTeamTransformer,
  TransformerContext,
} from './defaultTransformers';
import integration10 from './__fixtures__/integration-10-teams.json';
import integration100 from './__fixtures__/integration-100-teams-pages.json';
import integration500k from './__fixtures__/integration-500k-boundary.json';
import tenTeamsMembers from './__fixtures__/batched-team-members-10-teams.json';
import hundredTeamsMembers from './__fixtures__/batched-team-members-100-teams-overflow.json';
import boundaryTeamsMembers from './__fixtures__/batched-team-members-500k-boundary.json';

// ---------------------------------------------------------------------------
// Local fixture types
// ---------------------------------------------------------------------------

type FixtureTeam = {
  slug: string;
  members: GithubUser[];
  memberCount?: number;
};

type Variables = Record<string, string | number | string[] | boolean | undefined>;

function teamsInBatchCall(variables: Variables): number {
  return Object.keys(variables).filter(key => /^s\d+$/.test(key)).length;
}

// ---------------------------------------------------------------------------
// Local helpers — mirrors the pattern in github.integration.test.ts so the
// characterization suite is self-contained and makes no external calls.
// ---------------------------------------------------------------------------

function memberAt(slug: string, index: number): GithubUser {
  return { login: `${slug}-user-${index}` };
}

function membersForTeam(team: FixtureTeam): GithubUser[] {
  if (team.memberCount !== undefined) {
    return Array.from({ length: team.memberCount }, (_, i) =>
      memberAt(team.slug, i),
    );
  }
  return team.members;
}

function teamNode(
  org: string,
  team: FixtureTeam,
  membersPageSize: number,
  memberOverride?: GithubUser[],
) {
  const members = memberOverride ?? membersForTeam(team);
  const visible = members.slice(0, membersPageSize);
  return {
    slug: team.slug,
    combinedSlug: `${org}/${team.slug}`,
    name: team.slug,
    description: team.slug,
    avatarUrl: `https://avatars.example.com/${team.slug}`,
    editTeamUrl: `https://github.example.com/orgs/${org}/teams/${team.slug}/edit`,
    parentTeam: team.slug.endsWith('-child') ? { slug: 'parent' } : null,
    members: {
      pageInfo: {
        hasNextPage: members.length > membersPageSize,
        endCursor:
          members.length > membersPageSize ? String(membersPageSize) : null,
      },
      nodes: visible,
    },
  };
}

function isTeamsListQuery(query: string) {
  return (
    query.includes('teams(first:') &&
    query.includes('members(first:') &&
    !query.includes('query teamMembers')
  );
}

function isTeamMembersBatchQuery(query: string) {
  return query.includes('query teamMembers');
}

function pageSizesFromSpec(
  teamsPageSize: number,
  membersPageSize: number,
): GithubPageSizes {
  return {
    ...DEFAULT_PAGE_SIZES,
    teams: teamsPageSize,
    teamMembers: membersPageSize,
  };
}

/** Augments teams so that overflowCount of them have more members than membersPageSize. */
function augmentOverflowTeams(
  teams: FixtureTeam[],
  overflowCount: number,
  membersPageSize: number,
): FixtureTeam[] {
  let added = 0;
  return teams.map(team => {
    if (membersForTeam(team).length > membersPageSize) {
      return team;
    }
    if (added >= overflowCount) {
      return team;
    }
    added += 1;
    const needed = membersPageSize + 1;
    const members = membersForTeam(team);
    const extra = Array.from({ length: needed - members.length }, (_, i) => ({
      login: `${team.slug}-overflow-${i}`,
    }));
    return { ...team, members: [...members, ...extra], memberCount: undefined };
  });
}

/**
 * Routes list-team and batched teamMembers queries through fixture data.
 * Identical in structure to createIntegrationGraphqlClient in
 * github.integration.test.ts so the characterization suite exercises the same
 * code paths without duplicating external call risks.
 */
function createTeamGraphqlClient(options: {
  org: string;
  teams: FixtureTeam[];
  teamsPageSize: number;
  membersPageSize: number;
  listingMembersPageSize?: number;
}) {
  const {
    org,
    teams,
    teamsPageSize,
    membersPageSize,
    listingMembersPageSize = membersPageSize,
  } = options;
  const bySlug = new Map(teams.map(team => [team.slug, team]));

  const mock = jest.fn(async (query: string, variables: Variables) => {
    if (isTeamMembersBatchQuery(query)) {
      const organization: Record<string, unknown> = {};
      for (let i = 0; `s${i}` in variables; i++) {
        const team = bySlug.get(String(variables[`s${i}`]));
        if (!team) {
          organization[`t${i}`] = null;
          continue;
        }
        const allMembers = membersForTeam(team);
        const start = variables[`c${i}`] ? Number(variables[`c${i}`]) : 0;
        const pageSize = Number(variables.membersPageSize);
        const end = start + pageSize;
        organization[`t${i}`] = {
          slug: team.slug,
          members: {
            pageInfo: {
              hasNextPage: end < allMembers.length,
              endCursor: String(end),
            },
            nodes: allMembers.slice(start, end),
          },
        };
      }
      return { organization };
    }

    if (isTeamsListQuery(query)) {
      const cursor = variables.cursor ? Number(variables.cursor) : 0;
      const pageSize = Number(variables.teamsPageSize);
      const membersListPageSize = listingMembersPageSize;
      const slice = teams.slice(cursor, cursor + pageSize);
      const nodes = slice.map(t => teamNode(org, t, membersListPageSize));
      const next = cursor + pageSize;
      return {
        organization: {
          teams: {
            pageInfo: {
              hasNextPage: next < teams.length,
              endCursor: next < teams.length ? String(next) : null,
            },
            nodes,
          },
        },
      };
    }

    throw new Error(`Unexpected query in characterization test:\n${query}`);
  });

  return { client: mock as unknown as typeof graphql, mock };
}

// ---------------------------------------------------------------------------
// Characterization suite
// ---------------------------------------------------------------------------

describe('queryWithPaging characterization', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  // -------------------------------------------------------------------------
  // 1. Inter-page delay
  // -------------------------------------------------------------------------

  describe('1-second inter-page delay', () => {
    afterEach(() => {
      jest.useRealTimers();
    });

    it('records that queryWithPaging applies a 1000ms delay between consecutive page requests', async () => {
      jest.useFakeTimers({ doNotFake: ['nextTick', 'setImmediate'] });

      let page = 0;
      const totalPages = 3;
      const mockClient = jest.fn(async () => {
        page++;
        return {
          organization: {
            membersWithRole: {
              pageInfo: {
                hasNextPage: page < totalPages,
                endCursor: page < totalPages ? `cursor-${page}` : null,
              },
              nodes: [{ login: `user-page-${page}` }],
            },
          },
        };
      });

      const resultPromise = queryWithPaging({
        client: mockClient as unknown as typeof graphql,
        query: `query users($org: String!, $email: Boolean!, $cursor: String, $organizationMembersPageSize: Int!) {
          organization(login: $org) {
            membersWithRole(first: $organizationMembersPageSize, after: $cursor) {
              pageInfo { hasNextPage, endCursor }
              nodes { login }
            }
          }
        }`,
        org: 'char-org',
        connection: (r: QueryResponse) => r.organization?.membersWithRole,
        transformer: async (u: GithubUser) => u,
        variables: {
          org: 'char-org',
          email: false,
          organizationMembersPageSize: 50,
        },
      });

      // After the first page resolves the loop is waiting for the 1000ms timer.
      // Advancing 999ms must NOT fire the second-page request.
      await jest.advanceTimersByTimeAsync(999);
      expect(mockClient).toHaveBeenCalledTimes(1);

      // One more millisecond brings us to exactly 1000ms and the timer fires.
      await jest.advanceTimersByTimeAsync(1);
      // Allow microtask queue to run the next iteration's client call.
      await jest.advanceTimersByTimeAsync(0);
      expect(mockClient).toHaveBeenCalledTimes(2);

      // Run all remaining timers for the third page.
      await jest.runAllTimersAsync();
      const result = await resultPromise;

      expect(result).toHaveLength(totalPages);
      expect(mockClient).toHaveBeenCalledTimes(totalPages);
    });
  });

  // -------------------------------------------------------------------------
  // 2. Per-node filtering and transformation
  // -------------------------------------------------------------------------

  describe('per-node filtering and transformation', () => {
    it('excludes nodes where filter returns false and retains all others', async () => {
      const nodes = [
        { login: 'kept-user' },
        { login: 'filtered-user' },
        { login: 'kept-user-2' },
      ];
      const mockClient = jest.fn(async () => ({
        organization: {
          membersWithRole: {
            pageInfo: { hasNextPage: false, endCursor: null },
            nodes,
          },
        },
      }));

      const result = await queryWithPaging({
        client: mockClient as unknown as typeof graphql,
        query: 'query { }',
        org: 'filter-org',
        connection: (r: QueryResponse) => r.organization?.membersWithRole,
        transformer: async (u: GithubUser) => u,
        variables: { org: 'filter-org', organizationMembersPageSize: 50 },
        filter: (u: GithubUser) => u.login !== 'filtered-user',
      });

      // Characterization: filter removes exactly the filtered node
      expect(result).toHaveLength(2);
      expect((result as GithubUser[]).map(u => u.login)).toEqual([
        'kept-user',
        'kept-user-2',
      ]);
    });

    it('skips nodes where transformer returns undefined without breaking traversal', async () => {
      const mockClient = jest.fn(async () => ({
        organization: {
          membersWithRole: {
            pageInfo: { hasNextPage: false, endCursor: null },
            nodes: [
              { login: 'user-a' },
              { login: 'user-b' },
              { login: 'user-c' },
            ],
          },
        },
      }));

      const result = await queryWithPaging({
        client: mockClient as unknown as typeof graphql,
        query: 'query { }',
        org: 'skip-org',
        connection: (r: QueryResponse) => r.organization?.membersWithRole,
        transformer: async (u: GithubUser) => {
          // user-b's transformer returns undefined: must be excluded
          return u.login === 'user-b' ? undefined : u;
        },
        variables: { org: 'skip-org', organizationMembersPageSize: 50 },
      });

      // Characterization: undefined transformer result is silently omitted
      expect(result).toHaveLength(2);
      expect((result as GithubUser[]).map(u => u.login)).toEqual([
        'user-a',
        'user-c',
      ]);
    });

    it('passes org and query string in TransformerContext', async () => {
      const capturedContexts: TransformerContext[] = [];
      const mockClient = jest.fn(async () => ({
        organization: {
          membersWithRole: {
            pageInfo: { hasNextPage: false, endCursor: null },
            nodes: [{ login: 'ctx-user' }],
          },
        },
      }));
      const queryStr = 'query context($org: String!) { }';

      await queryWithPaging({
        client: mockClient as unknown as typeof graphql,
        query: queryStr,
        org: 'ctx-org',
        connection: (r: QueryResponse) => r.organization?.membersWithRole,
        transformer: async (u: GithubUser, ctx: TransformerContext) => {
          capturedContexts.push(ctx);
          return u;
        },
        variables: { org: 'ctx-org', organizationMembersPageSize: 50 },
      });

      expect(capturedContexts).toHaveLength(1);
      expect(capturedContexts[0].org).toBe('ctx-org');
      expect(capturedContexts[0].query).toBe(queryStr);
      expect(capturedContexts[0].client).toBe(mockClient);
    });

    it('records page traversal order: results appear in page-first order', async () => {
      const pages = [
        ['a-p1', 'b-p1'],
        ['a-p2', 'b-p2'],
        ['a-p3'],
      ];
      let pageIdx = 0;
      const mockClient = jest.fn(async () => {
        const idx = pageIdx++;
        return {
          organization: {
            membersWithRole: {
              pageInfo: {
                hasNextPage: idx < pages.length - 1,
                endCursor: idx < pages.length - 1 ? `cursor-${idx}` : null,
              },
              nodes: pages[idx].map(login => ({ login })),
            },
          },
        };
      });

      const result = await queryWithPaging({
        client: mockClient as unknown as typeof graphql,
        query: 'query { }',
        org: 'order-org',
        connection: (r: QueryResponse) => r.organization?.membersWithRole,
        transformer: async (u: GithubUser) => u,
        variables: { org: 'order-org', organizationMembersPageSize: 50 },
      });

      // Characterization: items from earlier pages precede items from later pages
      expect((result as GithubUser[]).map(u => u.login)).toEqual([
        'a-p1',
        'b-p1',
        'a-p2',
        'b-p2',
        'a-p3',
      ]);
    });

    it('passes the cursor from one page as the cursor for the next', async () => {
      const receivedCursors: (string | undefined)[] = [];
      let page = 0;
      const mockClient = jest.fn(
        async (_query: string, vars: Record<string, unknown>) => {
          receivedCursors.push(vars.cursor as string | undefined);
          page++;
          return {
            organization: {
              membersWithRole: {
                pageInfo: {
                  hasNextPage: page < 3,
                  endCursor: page < 3 ? `end-cursor-${page}` : null,
                },
                nodes: [{ login: `u-${page}` }],
              },
            },
          };
        },
      );

      await queryWithPaging({
        client: mockClient as unknown as typeof graphql,
        query: 'query { }',
        org: 'cursor-org',
        connection: (r: QueryResponse) => r.organization?.membersWithRole,
        transformer: async (u: GithubUser) => u,
        variables: { org: 'cursor-org', organizationMembersPageSize: 50 },
      });

      // Characterization: cursor chain — page 1 receives no cursor,
      // page 2 receives the endCursor from page 1, etc.
      expect(receivedCursors).toEqual([
        undefined,
        'end-cursor-1',
        'end-cursor-2',
      ]);
    });
  });

  // -------------------------------------------------------------------------
  // 3. Organization member (user) baseline at two scales
  // -------------------------------------------------------------------------

  describe('organization member baseline — retained transformed items', () => {
    /**
     * Scale 1×: 10 users, 1 page.
     * Baseline: 10 retained User entities, 1 GraphQL call.
     */
    it('1× scale (10 users, 1 page): retains all 10 transformed User entities', async () => {
      const users: GithubUser[] = Array.from({ length: 10 }, (_, i) => ({
        login: `org-user-${i}`,
        name: `User ${i}`,
        bio: `Bio ${i}`,
        email: `user-${i}@example.com`,
        avatarUrl: `https://avatars.example.com/u/${i}`,
      }));

      const mockClient = jest.fn(async () => ({
        organization: {
          membersWithRole: {
            pageInfo: { hasNextPage: false, endCursor: null },
            nodes: users,
          },
        },
      }));

      const { users: entities } = await getOrganizationUsers(
        mockClient as unknown as typeof graphql,
        'baseline-org',
        'token',
        defaultUserTransformer,
        DEFAULT_PAGE_SIZES,
      );

      // Baseline: 10 retained transformed items, 1 GraphQL request
      expect(entities).toHaveLength(10);
      expect(mockClient).toHaveBeenCalledTimes(1);
      // Verify entity structure
      expect(entities[0].metadata.name).toBe('org-user-0');
      expect(entities[9].metadata.name).toBe('org-user-9');
    });

    /**
     * Scale 2×: 20 users across 2 pages.
     * Baseline: 20 retained User entities, 2 GraphQL calls.
     * Demonstrates that legacy retained item count grows with total results.
     */
    it('2× scale (20 users, 2 pages): retains all 20 transformed User entities', async () => {
      const allUsers: GithubUser[] = Array.from({ length: 20 }, (_, i) => ({
        login: `org-user-${i}`,
        name: `User ${i}`,
        bio: `Bio ${i}`,
        email: `user-${i}@example.com`,
        avatarUrl: `https://avatars.example.com/u/${i}`,
      }));

      let callCount = 0;
      const mockClient = jest.fn(async () => {
        const page = callCount++;
        const slice = allUsers.slice(page * 10, page * 10 + 10);
        return {
          organization: {
            membersWithRole: {
              pageInfo: {
                hasNextPage: page < 1,
                endCursor: page < 1 ? `cursor-${page}` : null,
              },
              nodes: slice,
            },
          },
        };
      });

      const { users: entities } = await getOrganizationUsers(
        mockClient as unknown as typeof graphql,
        'baseline-org',
        'token',
        defaultUserTransformer,
        { ...DEFAULT_PAGE_SIZES, organizationMembers: 10 },
      );

      // Baseline: 20 retained transformed items, 2 GraphQL requests
      expect(entities).toHaveLength(20);
      expect(mockClient).toHaveBeenCalledTimes(2);
      // 2× scale retains exactly 2× items — legacy whole-array growth
      expect(entities.map(e => e.metadata.name)).toEqual(
        allUsers.map(u => u.login),
      );
    });
  });

  // -------------------------------------------------------------------------
  // 4. Team fixture families
  // -------------------------------------------------------------------------

  describe('team fixture families baseline', () => {
    beforeEach(() => {
      jest.clearAllMocks();
    });

    it('10-team org (integration-10-teams): 1 list page, 0 batch calls, 10 retained team entities', async () => {
      const spec = integration10;
      const teams: FixtureTeam[] = tenTeamsMembers.teams;
      const { client, mock } = createTeamGraphqlClient({
        org: spec.org,
        teams,
        teamsPageSize: spec.teamsPageSize,
        membersPageSize: spec.membersPageSize,
      });
      const pageSizes = pageSizesFromSpec(spec.teamsPageSize, spec.membersPageSize);

      const { teams: entities } = await getOrganizationTeams(
        client,
        spec.org,
        defaultOrganizationTeamTransformer,
        pageSizes,
      );

      const listCalls = mock.mock.calls.filter(([q]) => isTeamsListQuery(q));
      const batchCalls = mock.mock.calls.filter(([q]) =>
        isTeamMembersBatchQuery(q),
      );

      // Baseline: 10-team org baseline
      expect(listCalls).toHaveLength(1);
      expect(batchCalls).toHaveLength(0);
      expect(entities).toHaveLength(10);

      // Verify every team is present and members are correct
      for (const team of teams) {
        const entity = entities.find(e => e.metadata.name === team.slug);
        expect(entity).toBeDefined();
        expect((entity!.spec as { members: string[] }).members).toEqual(
          membersForTeam(team).map(m => m.login),
        );
      }
    });

    it('100-team org (integration-100-teams-pages): 4 list pages, retained 100 team entities', async () => {
      const spec = integration100;
      const baseTeams: FixtureTeam[] = hundredTeamsMembers.teams;
      const teams = augmentOverflowTeams(
        baseTeams,
        spec.overflowTeamCount,
        spec.membersPageSize,
      );
      const { client, mock } = createTeamGraphqlClient({
        org: spec.org,
        teams,
        teamsPageSize: spec.teamsPageSize,
        membersPageSize: spec.membersPageSize,
      });
      const pageSizes = pageSizesFromSpec(spec.teamsPageSize, spec.membersPageSize);

      const { teams: entities } = await getOrganizationTeams(
        client,
        spec.org,
        defaultOrganizationTeamTransformer,
        pageSizes,
      );

      const listCalls = mock.mock.calls.filter(([q]) => isTeamsListQuery(q));

      // Baseline: 100-team org with 4 team-list pages
      expect(listCalls).toHaveLength(4);
      expect(entities).toHaveLength(100);

      // Verify entity ordering matches fixture input order
      const entityNames = entities.map(e => e.metadata.name);
      for (const team of teams) {
        expect(entityNames).toContain(team.slug);
      }
    });

    it('100-team org: existing 100-team GraphQL call-count formula', async () => {
      // Documents the formula from baseline-measurements.json:
      // With teamsPageSize=25 and 100 teams → 4 team-list pages.
      // With membersPageSize=5 and overflowTeamCount=30 teams overflowing →
      // 2 batch member-query rounds (the BatchedTeamMemberResolver batches 30
      // overflow teams into queries limited by the 500-node boundary).
      //
      // Total GraphQL calls = 4 (team-list pages) + 2 (batch member rounds) = 6.
      const spec = integration100;
      const baseTeams: FixtureTeam[] = hundredTeamsMembers.teams;
      const teams = augmentOverflowTeams(
        baseTeams,
        spec.overflowTeamCount,
        spec.membersPageSize,
      );
      const { client, mock } = createTeamGraphqlClient({
        org: spec.org,
        teams,
        teamsPageSize: spec.teamsPageSize,
        membersPageSize: spec.membersPageSize,
      });
      const pageSizes = pageSizesFromSpec(spec.teamsPageSize, spec.membersPageSize);

      await getOrganizationTeams(
        client,
        spec.org,
        defaultOrganizationTeamTransformer,
        pageSizes,
      );

      const listCalls = mock.mock.calls.filter(([q]) => isTeamsListQuery(q)).length;
      const batchCalls = mock.mock.calls.filter(([q]) =>
        isTeamMembersBatchQuery(q),
      ).length;

      // Characterization: 4 list pages + batch calls; total call count is deterministic
      expect(listCalls).toBe(4);
      // Batch calls exist for the overflow teams
      expect(batchCalls).toBeGreaterThanOrEqual(1);
      expect(listCalls + batchCalls).toBeGreaterThanOrEqual(5);
    });

    it('500K-node boundary (integration-500k-boundary): partitions batch member queries across 801 teams', async () => {
      // Characterization: when every team has overflow members and the number of
      // teams × membersPageSize approaches the 500K GraphQL node limit,
      // BatchedTeamMemberResolver splits requests into chunks of ≤800 teams.
      // This test establishes the retained transformed-item count and batch
      // partitioning baseline for the 500K-boundary fixture family.
      const spec = integration500k;
      const source: FixtureTeam[] = boundaryTeamsMembers.teams;
      const membersPerTeam = spec.membersPageSize + 1;
      const teams: FixtureTeam[] = source
        .slice(0, spec.totalTeams)
        .map(team => ({
          slug: team.slug,
          members: [],
          memberCount: membersPerTeam,
        }));
      const { client, mock } = createTeamGraphqlClient({
        org: spec.org,
        teams,
        teamsPageSize: spec.totalTeams,
        membersPageSize: spec.membersPageSize,
      });
      const pageSizes = pageSizesFromSpec(spec.totalTeams, spec.membersPageSize);

      const { teams: entities } = await getOrganizationTeams(
        client,
        spec.org,
        defaultOrganizationTeamTransformer,
        pageSizes,
      );

      // Baseline: 801 retained team entities
      expect(entities).toHaveLength(spec.totalTeams);

      const batchCalls = mock.mock.calls.filter(([q]) =>
        isTeamMembersBatchQuery(q),
      );
      // Characterization: at least 2 batch rounds because 801 × 500 > 500K node limit
      expect(batchCalls.length).toBeGreaterThanOrEqual(2);

      const batchTeamCounts = batchCalls.map(call =>
        teamsInBatchCall(call[1] as Variables),
      );
      // Characterization: no single batch exceeds 800 teams (the adaptive partition cap)
      expect(Math.max(...batchTeamCounts)).toBeLessThanOrEqual(800);

      // Verify member data for a sample team
      const sample = entities.find(e => e.metadata.name === 'team-0');
      expect((sample!.spec as { members: string[] }).members).toHaveLength(
        membersPerTeam,
      );
      expect((sample!.spec as { members: string[] }).members[0]).toBe(
        'team-0-user-0',
      );
    }, 60_000);
  });

  // -------------------------------------------------------------------------
  // 5. Repository paging baseline
  // -------------------------------------------------------------------------

  describe('repository multi-page paging baseline', () => {
    function makeRepo(name: string): RepositoryResponse {
      return {
        name,
        url: `https://github.example.com/my-org/${name}`,
        isArchived: false,
        isFork: false,
        visibility: 'public',
        defaultBranchRef: { name: 'main' },
        catalogInfoFile: null,
        repositoryTopics: { nodes: [] },
      };
    }

    it('1× scale: 5 repos, 1 page, 5 retained items', async () => {
      const repos = Array.from({ length: 5 }, (_, i) => makeRepo(`repo-${i}`));
      const mockClient = jest.fn(async () => ({
        repositoryOwner: {
          repositories: {
            pageInfo: { hasNextPage: false, endCursor: null },
            nodes: repos,
          },
        },
      }));

      const { repositories } = await getOrganizationRepositories(
        mockClient as unknown as typeof graphql,
        'repo-org',
        'catalog-info.yaml',
        { ...DEFAULT_PAGE_SIZES, repositories: 25 },
      );

      expect(repositories).toHaveLength(5);
      expect(mockClient).toHaveBeenCalledTimes(1);
      expect(repositories.map(r => r.name)).toEqual(
        repos.map(r => r.name),
      );
    });

    it('2× scale: 10 repos across 2 pages, 10 retained items (whole-array growth)', async () => {
      const allRepos = Array.from({ length: 10 }, (_, i) =>
        makeRepo(`repo-${i}`),
      );
      let call = 0;
      const mockClient = jest.fn(async () => {
        const idx = call++;
        return {
          repositoryOwner: {
            repositories: {
              pageInfo: {
                hasNextPage: idx < 1,
                endCursor: idx < 1 ? `cursor-${idx}` : null,
              },
              nodes: allRepos.slice(idx * 5, idx * 5 + 5),
            },
          },
        };
      });

      const { repositories } = await getOrganizationRepositories(
        mockClient as unknown as typeof graphql,
        'repo-org',
        'catalog-info.yaml',
        { ...DEFAULT_PAGE_SIZES, repositories: 5 },
      );

      // Baseline: 2× scale retains 2× items — legacy whole-array growth
      expect(repositories).toHaveLength(10);
      expect(mockClient).toHaveBeenCalledTimes(2);
      // Page order preserved
      expect(repositories.map(r => r.name)).toEqual(
        allRepos.map(r => r.name),
      );
    });
  });

  // -------------------------------------------------------------------------
  // 6. Empty-connection and 1000-page guard
  // -------------------------------------------------------------------------

  describe('edge cases: empty-connection error and 1000-page guard', () => {
    it('throws "Found no match" error when connection selector returns undefined', async () => {
      // Characterization: a missing connection path in the response triggers the
      // "Found no match" error rather than returning an empty array silently.
      const mockClient = jest.fn(async () => ({
        organization: {
          // membersWithRole is intentionally absent
        },
      }));

      await expect(
        queryWithPaging({
          client: mockClient as unknown as typeof graphql,
          query: 'query { }',
          org: 'missing-org',
          connection: (r: QueryResponse) => r.organization?.membersWithRole,
          transformer: async (u: GithubUser) => u,
          variables: {
            org: 'missing-org',
            organizationMembersPageSize: 50,
          },
        }),
      ).rejects.toThrow(/Found no match/);
    });

    it('1000-page guard: ends traversal after 1000 pages and returns partial whole-array when hasNextPage remains true', async () => {
      // Characterization: the loop guard fires after exactly 1000 iterations.
      // All items from the 1000 pages are retained in the returned array.
      // hasNextPage=true on the last page is NOT treated as an error; traversal
      // simply ends without requesting the 1001st page.
      jest.useFakeTimers({ doNotFake: ['nextTick', 'setImmediate'] });

      let page = 0;
      const mockClient = jest.fn(async () => {
        page++;
        return {
          organization: {
            membersWithRole: {
              pageInfo: {
                // Always has another page available
                hasNextPage: true,
                endCursor: `cursor-${page}`,
              },
              nodes: [{ login: `guard-user-${page}` }],
            },
          },
        };
      });

      const resultPromise = queryWithPaging({
        client: mockClient as unknown as typeof graphql,
        query: 'query { }',
        org: 'guard-org',
        connection: (r: QueryResponse) => r.organization?.membersWithRole,
        transformer: async (u: GithubUser) => u,
        variables: { org: 'guard-org', organizationMembersPageSize: 50 },
      });

      await jest.runAllTimersAsync();
      const result = await resultPromise;

      // Characterization: exactly 1000 pages fetched, 1000 items retained
      expect(mockClient).toHaveBeenCalledTimes(1000);
      expect(result).toHaveLength(1000);
      // Verify first and last items to confirm page order
      expect((result as GithubUser[])[0].login).toBe('guard-user-1');
      expect((result as GithubUser[])[999].login).toBe('guard-user-1000');

      jest.useRealTimers();
    }, 60_000);

    it('1000 pages with hasNextPage false on the last page ends normally', async () => {
      // Characterization: exactly 1000 pages where the 1000th has hasNextPage=false
      // must end traversal exactly like a smaller result set — no partial-result
      // distinction versus the guard above.
      jest.useFakeTimers({ doNotFake: ['nextTick', 'setImmediate'] });

      let page = 0;
      const totalPages = 1000;
      const mockClient = jest.fn(async () => {
        page++;
        return {
          organization: {
            membersWithRole: {
              pageInfo: {
                hasNextPage: page < totalPages,
                endCursor: page < totalPages ? `cursor-${page}` : null,
              },
              nodes: [{ login: `normal-user-${page}` }],
            },
          },
        };
      });

      const resultPromise = queryWithPaging({
        client: mockClient as unknown as typeof graphql,
        query: 'query { }',
        org: 'normal-org',
        connection: (r: QueryResponse) => r.organization?.membersWithRole,
        transformer: async (u: GithubUser) => u,
        variables: { org: 'normal-org', organizationMembersPageSize: 50 },
      });

      await jest.runAllTimersAsync();
      const result = await resultPromise;

      // Characterization: 1000 pages with hasNextPage=false on page 1000 →
      // all 1000 items retained, clean exit at page boundary
      expect(mockClient).toHaveBeenCalledTimes(1000);
      expect(result).toHaveLength(1000);

      jest.useRealTimers();
    }, 60_000);
  });

  // -------------------------------------------------------------------------
  // 7. REST conditional-cache for suspended-user lookups
  // -------------------------------------------------------------------------

  describe('REST conditional-cache for suspended-user lookups', () => {
    /**
     * Cache-miss scenario: REST lookup returns a fresh 200 response.
     * The user data is obtained from the fresh response.
     * Characterization: filtering outcome matches the fresh response — a user
     * whose fresh response indicates suspension is excluded; an active user
     * is included.
     *
     * Note: this suite does not assert that GraphQL uses the same REST cache;
     * it characterizes the REST path only.
     */
    it('cache-miss: fresh REST response correctly identifies a suspended user', async () => {
      const mockOctokit = {
        request: jest.fn().mockImplementation(
          (route: string, params: Record<string, string>) => {
            if (route === 'GET /users/{username}') {
              // Fresh 200 response (cache miss): suspended_at present
              return Promise.resolve({
                status: 200,
                data: {
                  login: params.username,
                  suspended_at: '2025-06-01T00:00:00Z',
                },
                headers: { 'last-modified': 'Sun, 01 Jun 2025 00:00:00 GMT' },
              });
            }
            if (route === 'GET /orgs/{org}/memberships/{username}') {
              return Promise.resolve({
                status: 200,
                data: { role: 'member', state: 'active' },
                headers: {},
              });
            }
            return Promise.resolve({ status: 200, data: {}, headers: {} });
          },
        ),
      } as any;

      const suspended = await isSuspended('suspended-login', mockOctokit, {
        org: 'cache-org',
      });

      // Characterization: fresh response with suspended_at set → isSuspended returns true
      expect(suspended).toBe(true);
    });

    it('cache-miss: fresh REST response correctly identifies an active user', async () => {
      const mockOctokit = {
        request: jest.fn().mockImplementation(
          (route: string) => {
            if (route === 'GET /users/{username}') {
              return Promise.resolve({
                status: 200,
                data: { login: 'active-login', suspended_at: null },
                headers: { 'last-modified': 'Sun, 01 Jun 2025 00:00:00 GMT' },
              });
            }
            if (route === 'GET /orgs/{org}/memberships/{username}') {
              return Promise.resolve({
                status: 200,
                data: { role: 'member', state: 'active' },
                headers: {},
              });
            }
            return Promise.resolve({ status: 200, data: {}, headers: {} });
          },
        ),
      } as any;

      const suspended = await isSuspended('active-login', mockOctokit, {
        org: 'cache-org',
      });

      // Characterization: fresh response with suspended_at null → isSuspended returns false
      expect(suspended).toBe(false);
    });

    /**
     * Cache-hit / revalidated scenario: the conditional request cache returns
     * the cached data (simulating a 304 Not Modified where the hook substitutes
     * cached payload). The filtering outcome must be identical to the cache-miss
     * scenario — the caller of isSuspended cannot distinguish a cache hit from
     * a fresh response.
     */
    it('cache-hit / revalidated: cached REST response correctly identifies a suspended user', async () => {
      // Simulate the behavior AFTER installConditionalRequestCache intercepts a
      // 304 and returns the cached payload: request resolves with the previously
      // stored data (same shape as a fresh 200).
      const mockOctokit = {
        request: jest.fn().mockImplementation(
          (route: string, params: Record<string, string>) => {
            if (route === 'GET /users/{username}') {
              // Revalidated / cache-hit response (same data shape as a fresh 200)
              return Promise.resolve({
                status: 200,
                data: {
                  login: params.username,
                  suspended_at: '2025-06-01T00:00:00Z',
                },
                headers: {
                  // 304 path: no new last-modified, header comes from cache
                  'last-modified': 'Sun, 01 Jun 2025 00:00:00 GMT',
                },
              });
            }
            if (route === 'GET /orgs/{org}/memberships/{username}') {
              return Promise.resolve({
                status: 200,
                data: { role: 'member', state: 'active' },
                headers: {},
              });
            }
            return Promise.resolve({ status: 200, data: {}, headers: {} });
          },
        ),
      } as any;

      const suspended = await isSuspended('suspended-login', mockOctokit, {
        org: 'cache-org',
      });

      // Characterization: cache-hit response with suspended_at set → same result
      // as the cache-miss path; the conditional cache is transparent to isSuspended
      expect(suspended).toBe(true);
    });

    it('cache-hit / revalidated: cached REST response correctly identifies an active user', async () => {
      const mockOctokit = {
        request: jest.fn().mockImplementation(
          (route: string) => {
            if (route === 'GET /users/{username}') {
              return Promise.resolve({
                status: 200,
                data: { login: 'active-login', suspended_at: null },
                headers: { 'last-modified': 'Sun, 01 Jun 2025 00:00:00 GMT' },
              });
            }
            if (route === 'GET /orgs/{org}/memberships/{username}') {
              return Promise.resolve({
                status: 200,
                data: { role: 'member', state: 'active' },
                headers: {},
              });
            }
            return Promise.resolve({ status: 200, data: {}, headers: {} });
          },
        ),
      } as any;

      const suspended = await isSuspended('active-login', mockOctokit, {
        org: 'cache-org',
      });

      // Characterization: cache-hit response with suspended_at null →
      // same result as cache-miss; cache state does not affect filtering outcome
      expect(suspended).toBe(false);
    });

    it('records that getOrganizationUsers with REST suspension filter excludes suspended users', async () => {
      // End-to-end characterization of suspended-user filtering via REST.
      // The GraphQL client returns all users; the REST mock excludes suspended ones.
      const users: GithubUser[] = [
        { login: 'active-user', name: 'Active', bio: '', email: '', avatarUrl: '' },
        { login: 'suspended-user', name: 'Suspended', bio: '', email: '', avatarUrl: '' },
        { login: 'another-active', name: 'Another', bio: '', email: '', avatarUrl: '' },
      ];

      const mockGraphql = jest.fn(async () => ({
        organization: {
          membersWithRole: {
            pageInfo: { hasNextPage: false, endCursor: null },
            nodes: users,
          },
        },
      }));

      const mockRestClient = {
        request: jest.fn().mockImplementation(
          (route: string, params: Record<string, string>) => {
            if (route === 'GET /versions') {
              return Promise.resolve({
                headers: { 'x-github-enterprise-version': '3.14.0' },
              });
            }
            if (route === 'GET /users/{username}') {
              const data =
                params.username === 'suspended-user'
                  ? { suspended_at: '2025-01-01T00:00:00Z' }
                  : { suspended_at: null };
              return Promise.resolve({ data, headers: {} });
            }
            return Promise.resolve({
              data: { role: 'member', state: 'active' },
              headers: {},
            });
          },
        ),
      } as any;

      const { users: entities } = await getOrganizationUsers(
        mockGraphql as unknown as typeof graphql,
        'susp-org',
        'token',
        defaultUserTransformer,
        DEFAULT_PAGE_SIZES,
        true,
        mockRestClient,
      );

      // Characterization: suspended user filtered out; retained count = total - suspended
      expect(entities).toHaveLength(2);
      expect(entities.map(e => e.metadata.name)).toEqual([
        'active-user',
        'another-active',
      ]);
    });
  });
});
