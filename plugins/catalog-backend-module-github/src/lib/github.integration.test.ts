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

import { graphql } from '@octokit/graphql';
import { defaultOrganizationTeamTransformer } from './defaultTransformers';
import {
  DEFAULT_PAGE_SIZES,
  GithubPageSizes,
  GithubUser,
  getOrganizationTeams,
  getOrganizationTeamsFromUsers,
  getOrganizationTeamsForUser,
  collectAllPages,
  queryWithPagingIterator,
  QueryResponse,
} from './github';
import integration10 from './__fixtures__/integration-10-teams.json';
import integration100 from './__fixtures__/integration-100-teams-pages.json';
import integration500k from './__fixtures__/integration-500k-boundary.json';
import tenTeamsMembers from './__fixtures__/batched-team-members-10-teams.json';
import hundredTeamsMembers from './__fixtures__/batched-team-members-100-teams-overflow.json';
import boundaryTeamsMembers from './__fixtures__/batched-team-members-500k-boundary.json';

type FixtureTeam = {
  slug: string;
  members: GithubUser[];
  memberCount?: number;
};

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
type Variables = Record<
  string,
  string | number | string[] | boolean | undefined
>;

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

function teamsInBatchCall(variables: Variables) {
  return Object.keys(variables).filter(key => /^s\d+$/.test(key)).length;
}

/** Routes list-team and batched teamMembers queries through fixture data. */
function createIntegrationGraphqlClient(options: {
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
      const membersListPageSize =
        listingMembersPageSize ?? Number(variables.membersPageSize);
      const slice = teams.slice(cursor, cursor + pageSize);
      const nodes = slice.map(team => teamNode(org, team, membersListPageSize));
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

    if (
      query.includes('teams(first:') &&
      query.includes('userLogins:') &&
      !query.includes('members(first:')
    ) {
      const cursor = variables.cursor ? Number(variables.cursor) : 0;
      const pageSize = Number(variables.teamsPageSize);
      const slice = teams.slice(cursor, cursor + pageSize);
      const nodes = slice.map(team => ({
        slug: team.slug,
        combinedSlug: `${org}/${team.slug}`,
        name: team.slug,
        description: team.slug,
        avatarUrl: '',
        editTeamUrl: '',
        parentTeam: null,
      }));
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

    throw new Error(`Unexpected GraphQL query in integration test:\n${query}`);
  });

  return { client: mock as unknown as typeof graphql, mock };
}

function membersFromEntities(teams: { spec: { members?: string[] } }[]) {
  return teams.map(entity => entity.spec.members ?? []);
}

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

function pageSizesFromIntegration(
  teamsPageSize: number,
  membersPageSize: number,
): GithubPageSizes {
  return {
    ...DEFAULT_PAGE_SIZES,
    teams: teamsPageSize,
    teamMembers: membersPageSize,
  };
}

describe('github integration — BatchedTeamMemberResolver', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('10-team org', () => {
    it('returns all members without a batched follow-up query', async () => {
      const spec = integration10;
      const teams: FixtureTeam[] = tenTeamsMembers.teams;
      const { client, mock } = createIntegrationGraphqlClient({
        org: spec.org,
        teams,
        teamsPageSize: spec.teamsPageSize,
        membersPageSize: spec.membersPageSize,
      });
      const pageSizes = pageSizesFromIntegration(
        spec.teamsPageSize,
        spec.membersPageSize,
      );

      const { teams: entities } = await getOrganizationTeams(
        client,
        spec.org,
        defaultOrganizationTeamTransformer,
        pageSizes,
      );

      const listCalls = mock.mock.calls.filter(([query]) =>
        isTeamsListQuery(query),
      );
      const batchCalls = mock.mock.calls.filter(([query]) =>
        isTeamMembersBatchQuery(query),
      );
      expect(listCalls).toHaveLength(1);
      expect(batchCalls).toHaveLength(0);
      expect(entities).toHaveLength(10);

      for (const team of teams) {
        const entity = entities.find(e => e.metadata.name === team.slug);
        expect(entity).toBeDefined();
        expect((entity!.spec as { members: string[] }).members).toEqual(
          membersForTeam(team).map(member => member.login),
        );
      }
    });
  });

  describe('100-team org with overflow', () => {
    const spec = integration100;
    const baseTeams: FixtureTeam[] = hundredTeamsMembers.teams;
    const teams = augmentOverflowTeams(
      baseTeams,
      spec.overflowTeamCount,
      spec.membersPageSize,
    );

    it('pages team listings and issues one batched overflow query', async () => {
      const { client, mock } = createIntegrationGraphqlClient({
        org: spec.org,
        teams,
        teamsPageSize: spec.teamsPageSize,
        membersPageSize: spec.membersPageSize,
      });
      const pageSizes = pageSizesFromIntegration(
        spec.teamsPageSize,
        spec.membersPageSize,
      );

      const { teams: entities } = await getOrganizationTeams(
        client,
        spec.org,
        defaultOrganizationTeamTransformer,
        pageSizes,
      );

      expect(mock.mock.calls.filter(([q]) => isTeamsListQuery(q))).toHaveLength(
        4,
      );
      const batchCalls = mock.mock.calls.filter(([q]) =>
        isTeamMembersBatchQuery(q),
      );
      expect(batchCalls).toHaveLength(2);
      const overflowTeams = teams.filter(
        team => membersForTeam(team).length > spec.membersPageSize,
      );
      expect(teamsInBatchCall(batchCalls[0]![1] as Variables)).toBe(
        overflowTeams.length,
      );
      expect(entities).toHaveLength(100);

      for (const team of teams) {
        const entity = entities.find(e => e.metadata.name === team.slug);
        expect((entity!.spec as { members: string[] }).members).toEqual(
          membersForTeam(team).map(m => m.login),
        );
      }
    });

    it('getOrganizationTeamsFromUsers uses batched overflow resolution', async () => {
      const subset = teams.slice(0, 3);
      const { client, mock } = createIntegrationGraphqlClient({
        org: spec.org,
        teams: subset,
        teamsPageSize: spec.teamsPageSize,
        membersPageSize: spec.membersPageSize,
      });
      const pageSizes = pageSizesFromIntegration(
        spec.teamsPageSize,
        spec.membersPageSize,
      );

      const { teams: entities } = await getOrganizationTeamsFromUsers(
        client,
        spec.org,
        ['user-a'],
        defaultOrganizationTeamTransformer,
        pageSizes,
      );

      expect(
        mock.mock.calls.filter(([q]) => isTeamMembersBatchQuery(q)),
      ).toHaveLength(2);
      expect(entities).toHaveLength(3);
      const entity = entities.find(e => e.metadata.name === 'team-0');
      expect((entity!.spec as { members: string[] }).members).toEqual(
        membersForTeam(subset[0]!).map(m => m.login),
      );
    });

    it('getOrganizationTeamsForUser lists teams without member batching', async () => {
      const { client, mock } = createIntegrationGraphqlClient({
        org: spec.org,
        teams: teams.slice(0, 3),
        teamsPageSize: spec.teamsPageSize,
        membersPageSize: spec.membersPageSize,
      });
      const pageSizes = pageSizesFromIntegration(
        spec.teamsPageSize,
        spec.membersPageSize,
      );

      const { teams: entities } = await getOrganizationTeamsForUser(
        client,
        spec.org,
        'sole-user',
        defaultOrganizationTeamTransformer,
        pageSizes,
      );

      expect(
        mock.mock.calls.filter(([q]) => isTeamMembersBatchQuery(q)),
      ).toHaveLength(0);
      expect(entities).toHaveLength(3);
      for (const entity of entities) {
        expect((entity.spec as { members: string[] }).members).toEqual([
          'sole-user',
        ]);
      }
    });
  });

  describe('500K-node boundary', () => {
    it('partitions batched member queries when resolving overflow for 801 teams', async () => {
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
      const { client, mock } = createIntegrationGraphqlClient({
        org: spec.org,
        teams,
        teamsPageSize: spec.totalTeams,
        membersPageSize: spec.membersPageSize,
      });
      const pageSizes = pageSizesFromIntegration(
        spec.totalTeams,
        spec.membersPageSize,
      );

      const { teams: entities } = await getOrganizationTeams(
        client,
        spec.org,
        defaultOrganizationTeamTransformer,
        pageSizes,
      );

      expect(entities).toHaveLength(spec.totalTeams);
      const batchCalls = mock.mock.calls.filter(([q]) =>
        isTeamMembersBatchQuery(q),
      );
      expect(batchCalls.length).toBeGreaterThanOrEqual(2);
      const batchTeamCounts = batchCalls.map(call =>
        teamsInBatchCall(call[1] as Variables),
      );
      expect(Math.max(...batchTeamCounts)).toBeLessThanOrEqual(800);
      expect(
        batchTeamCounts.filter(count => count <= 800).length,
      ).toBeGreaterThanOrEqual(2);

      const sample = entities.find(e => e.metadata.name === 'team-0');
      expect((sample!.spec as { members: string[] }).members).toHaveLength(
        membersPerTeam,
      );
      expect((sample!.spec as { members: string[] }).members[0]).toBe(
        'team-0-user-0',
      );
    }, 60_000);
  });

  describe('edge cases', () => {
    it('returns an empty array for an org with no teams', async () => {
      const { client, mock } = createIntegrationGraphqlClient({
        org: 'empty-org',
        teams: [],
        teamsPageSize: 25,
        membersPageSize: 50,
      });

      const { teams } = await getOrganizationTeams(
        client,
        'empty-org',
        defaultOrganizationTeamTransformer,
        pageSizesFromIntegration(25, 50),
      );

      expect(teams).toEqual([]);
      expect(
        mock.mock.calls.filter(([q]) => isTeamMembersBatchQuery(q)),
      ).toHaveLength(0);
    });

    it('materialises teams with zero members when overflow batch returns no nodes', async () => {
      const teams: FixtureTeam[] = [
        { slug: 'empty', members: [] },
        { slug: 'tiny', members: [{ login: 'only' }, { login: 'second' }] },
      ];
      const { client } = createIntegrationGraphqlClient({
        org: 'my-org',
        teams,
        teamsPageSize: 25,
        membersPageSize: 1,
      });

      const { teams: entities } = await getOrganizationTeams(
        client,
        'my-org',
        defaultOrganizationTeamTransformer,
        pageSizesFromIntegration(25, 1),
      );

      expect(membersFromEntities(entities as any)).toEqual([
        [],
        ['only', 'second'],
      ]);
    });
  });
});

describe('collectAllPages compatibility facade — integration', () => {
  let setTimeoutSpy: jest.SpyInstance;

  beforeEach(() => {
    jest.clearAllMocks();
    // Suppress the 1-second inter-page sleep throughout this suite.
    setTimeoutSpy = jest
      .spyOn(globalThis, 'setTimeout')
      .mockImplementation((fn: any) => {
        fn();
        return 0 as any;
      });
  });

  afterEach(() => {
    setTimeoutSpy.mockRestore();
  });

  it('accumulates multi-page fixture results in original order', async () => {
    const spec = integration10;
    const teams: FixtureTeam[] = tenTeamsMembers.teams.slice(0, 3);
    const { client } = createIntegrationGraphqlClient({
      org: spec.org,
      teams,
      teamsPageSize: 1, // force multiple pages
      membersPageSize: spec.membersPageSize,
    });

    const pageSizes = pageSizesFromIntegration(1, spec.membersPageSize);
    const { teams: entities } = await getOrganizationTeams(
      client,
      spec.org,
      defaultOrganizationTeamTransformer,
      pageSizes,
    );

    // All 3 teams should be present and in fixture order.
    expect(entities).toHaveLength(3);
    for (let i = 0; i < 3; i++) {
      expect(entities[i].metadata.name).toBe(teams[i].slug);
    }
  });

  it('queryWithPagingIterator yields independent pages without calling collectAllPages', () => {
    // Structural guard: the iterator must not accumulate via collectAllPages.
    const iteratorSrc = queryWithPagingIterator.toString();
    expect(iteratorSrc).not.toContain('collectAllPages');
  });

  it('collectAllPages returns empty array for a zero-team org via the whole-array reader', async () => {
    const { client } = createIntegrationGraphqlClient({
      org: 'empty-org',
      teams: [],
      teamsPageSize: 25,
      membersPageSize: 50,
    });

    const { teams } = await getOrganizationTeams(
      client,
      'empty-org',
      defaultOrganizationTeamTransformer,
      pageSizesFromIntegration(25, 50),
    );
    expect(teams).toEqual([]);
  });

  it('collectAllPages propagates a source error mid-traversal without returning partial results', async () => {
    let callCount = 0;
    const failingClient = jest.fn(async (query: string, variables: any) => {
      callCount += 1;
      if (isTeamsListQuery(query)) {
        if (callCount === 1) {
          return {
            organization: {
              teams: {
                pageInfo: { hasNextPage: true, endCursor: '1' },
                nodes: [
                  {
                    slug: 'team-0',
                    combinedSlug: 'my-org/team-0',
                    name: 'team-0',
                    description: '',
                    avatarUrl: '',
                    editTeamUrl: '',
                    parentTeam: null,
                    members: {
                      pageInfo: { hasNextPage: false, endCursor: null },
                      nodes: [],
                    },
                  },
                ],
              },
            },
          };
        }
        throw new Error('simulated page-2 failure');
      }
      throw new Error(`unexpected query`);
    }) as unknown as typeof graphql;

    await expect(
      getOrganizationTeams(
        failingClient,
        'my-org',
        defaultOrganizationTeamTransformer,
        pageSizesFromIntegration(1, 50),
      ),
    ).rejects.toThrow('simulated page-2 failure');
  });

  describe('event-handler reader parity — getOrganizationTeamsFromUsers', () => {
    it('produces the same member lists as direct fixture traversal', async () => {
      const spec = integration100;
      const baseTeams: FixtureTeam[] = hundredTeamsMembers.teams;
      const teams = augmentOverflowTeams(
        baseTeams.slice(0, 5),
        2,
        spec.membersPageSize,
      );
      const { client } = createIntegrationGraphqlClient({
        org: spec.org,
        teams,
        teamsPageSize: spec.teamsPageSize,
        membersPageSize: spec.membersPageSize,
      });
      const pageSizes = pageSizesFromIntegration(
        spec.teamsPageSize,
        spec.membersPageSize,
      );

      const { teams: fromUsers } = await getOrganizationTeamsFromUsers(
        client,
        spec.org,
        ['user-a'],
        defaultOrganizationTeamTransformer,
        pageSizes,
      );

      const { teams: allTeams } = await getOrganizationTeams(
        client,
        spec.org,
        defaultOrganizationTeamTransformer,
        pageSizes,
      );

      // Every team returned by getOrganizationTeamsFromUsers must have the same
      // member list as the corresponding entity from getOrganizationTeams.
      for (const fromUsersEntity of fromUsers) {
        const allTeamsEntity = allTeams.find(
          e => e.metadata.name === fromUsersEntity.metadata.name,
        );
        expect(allTeamsEntity).toBeDefined();
        expect(
          (fromUsersEntity.spec as { members?: string[] }).members,
        ).toEqual(
          (allTeamsEntity!.spec as { members?: string[] }).members,
        );
      }
    });
  });

  describe('event-handler reader parity — getOrganizationTeamsForUser', () => {
    it('injects the event user as the sole member of each returned team', async () => {
      const spec = integration10;
      const teams: FixtureTeam[] = tenTeamsMembers.teams.slice(0, 3);
      const { client } = createIntegrationGraphqlClient({
        org: spec.org,
        teams,
        teamsPageSize: spec.teamsPageSize,
        membersPageSize: spec.membersPageSize,
      });
      const pageSizes = pageSizesFromIntegration(
        spec.teamsPageSize,
        spec.membersPageSize,
      );

      const { teams: userTeams } = await getOrganizationTeamsForUser(
        client,
        spec.org,
        'event-user',
        defaultOrganizationTeamTransformer,
        pageSizes,
      );

      expect(userTeams).toHaveLength(3);
      for (const entity of userTeams) {
        expect((entity.spec as { members?: string[] }).members).toEqual([
          'event-user',
        ]);
      }
    });
  });

  describe('collectAllPages direct API', () => {
    it('drains pages from queryWithPagingIterator correctly', async () => {
      const spec = integration10;
      const teams: FixtureTeam[] = tenTeamsMembers.teams.slice(0, 4);
      const { client } = createIntegrationGraphqlClient({
        org: spec.org,
        teams,
        teamsPageSize: 2, // 2 pages of teams
        membersPageSize: spec.membersPageSize,
      });

      // Build the query string that the teams listing uses
      const teamsQuery = `
        query teams($org: String!, $cursor: String, $teamsPageSize: Int!, $membersPageSize: Int!) {
          organization(login: $org) {
            teams(first: $teamsPageSize, after: $cursor) {
              pageInfo { hasNextPage endCursor }
              nodes {
                slug combinedSlug name description avatarUrl editTeamUrl
                parentTeam { slug }
                members(first: $membersPageSize, membership: IMMEDIATE) {
                  pageInfo { hasNextPage }
                  nodes { login }
                }
              }
            }
          }
        }`;

      const collected = await collectAllPages(
        queryWithPagingIterator<
          { slug: string },
          string,
          Record<string, unknown>,
          QueryResponse
        >({
          client,
          query: teamsQuery,
          org: spec.org,
          connection: r => r.organization?.teams as any,
          transformer: async (team: any) => team.slug,
          variables: {
            org: spec.org,
            teamsPageSize: 2,
            membersPageSize: spec.membersPageSize,
          },
        }),
      );

      expect(collected).toHaveLength(4);
      expect(collected[0]).toBe(teams[0].slug);
      expect(collected[1]).toBe(teams[1].slug);
      expect(collected[2]).toBe(teams[2].slug);
      expect(collected[3]).toBe(teams[3].slug);
    });
  });
});
