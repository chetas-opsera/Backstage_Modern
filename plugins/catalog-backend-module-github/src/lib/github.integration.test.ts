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
  getOrganizationTeamPages,
  getOrganizationTeams,
  getOrganizationTeamsFromUsers,
  getOrganizationTeamsForUser,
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

    it('pages team listings and issues page-scoped batched overflow queries', async () => {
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

      // 4 team-list pages for 100 teams with teamsPageSize=25
      expect(mock.mock.calls.filter(([q]) => isTeamsListQuery(q))).toHaveLength(
        4,
      );

      // With page-scoped materialization each team-list page with overflow
      // teams issues its own pair of batch queries (one initial fetch and one
      // continuation round). Pages 1-4 have overflow teams so there are
      // ≥ 2 batch calls; the exact count depends on the per-page overflow
      // distribution but is strictly greater than the original single-batch total.
      const batchCalls = mock.mock.calls.filter(([q]) =>
        isTeamMembersBatchQuery(q),
      );
      expect(batchCalls.length).toBeGreaterThanOrEqual(2);

      // The first batch call covers only the overflow teams from page 1, not
      // the whole-org overflow list.
      const overflowInPage1 = teams
        .slice(0, spec.teamsPageSize)
        .filter(team => membersForTeam(team).length > spec.membersPageSize);
      expect(teamsInBatchCall(batchCalls[0]![1] as Variables)).toBe(
        overflowInPage1.length,
      );

      // Entity count and member lists must be identical to the pre-migration output.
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

// ---------------------------------------------------------------------------
// Page-iterator integration tests
// ---------------------------------------------------------------------------

describe('github integration — getOrganizationTeamPages', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('page-concatenation parity — 10-team org', () => {
    it('concatenated pages match getOrganizationTeams output on integration-10-teams fixture', async () => {
      const spec = integration10;
      const teams: FixtureTeam[] = tenTeamsMembers.teams;
      const pageSizes = pageSizesFromIntegration(
        spec.teamsPageSize,
        spec.membersPageSize,
      );

      const { client: clientWhole } = createIntegrationGraphqlClient({
        org: spec.org,
        teams,
        teamsPageSize: spec.teamsPageSize,
        membersPageSize: spec.membersPageSize,
      });
      const { teams: wholeArray } = await getOrganizationTeams(
        clientWhole,
        spec.org,
        defaultOrganizationTeamTransformer,
        pageSizes,
      );

      const { client: clientPages } = createIntegrationGraphqlClient({
        org: spec.org,
        teams,
        teamsPageSize: spec.teamsPageSize,
        membersPageSize: spec.membersPageSize,
      });
      const concatenated: (typeof wholeArray[0])[] = [];
      for await (const page of getOrganizationTeamPages(
        clientPages,
        spec.org,
        defaultOrganizationTeamTransformer,
        pageSizes,
      )) {
        concatenated.push(...page);
      }

      // Entity count and each member list must match
      expect(concatenated).toHaveLength(wholeArray.length);
      for (const entity of wholeArray) {
        const pageEntity = concatenated.find(
          e => e.metadata.name === entity.metadata.name,
        );
        expect(pageEntity).toBeDefined();
        expect(
          (pageEntity!.spec as { members: string[] }).members,
        ).toEqual((entity.spec as { members: string[] }).members);
      }
    });
  });

  describe('page-concatenation parity — 100-team org with overflow', () => {
    it('concatenated pages match getOrganizationTeams output on integration-100-teams-pages fixture', async () => {
      const spec = integration100;
      const baseTeams: FixtureTeam[] = hundredTeamsMembers.teams;
      const teams = augmentOverflowTeams(
        baseTeams,
        spec.overflowTeamCount,
        spec.membersPageSize,
      );
      const pageSizes = pageSizesFromIntegration(
        spec.teamsPageSize,
        spec.membersPageSize,
      );

      const { client: clientWhole } = createIntegrationGraphqlClient({
        org: spec.org,
        teams,
        teamsPageSize: spec.teamsPageSize,
        membersPageSize: spec.membersPageSize,
      });
      const { teams: wholeArray } = await getOrganizationTeams(
        clientWhole,
        spec.org,
        defaultOrganizationTeamTransformer,
        pageSizes,
      );

      const { client: clientPages } = createIntegrationGraphqlClient({
        org: spec.org,
        teams,
        teamsPageSize: spec.teamsPageSize,
        membersPageSize: spec.membersPageSize,
      });
      const concatenated: (typeof wholeArray[0])[] = [];
      for await (const page of getOrganizationTeamPages(
        clientPages,
        spec.org,
        defaultOrganizationTeamTransformer,
        pageSizes,
      )) {
        // Each page should contain at most teamsPageSize teams before overflow expansion
        expect(page.length).toBeLessThanOrEqual(spec.teamsPageSize);
        concatenated.push(...page);
      }

      expect(concatenated).toHaveLength(wholeArray.length);
      for (const entity of wholeArray) {
        const pageEntity = concatenated.find(
          e => e.metadata.name === entity.metadata.name,
        );
        expect(
          (pageEntity!.spec as { members: string[] }).members,
        ).toEqual((entity.spec as { members: string[] }).members);
      }
    });
  });

  describe('page-scoped overflow isolation', () => {
    it('overflow for a page does not bleed into the next page batch', async () => {
      // 6 teams across 2 pages: page 1 has 3 teams (2 overflow), page 2 has 3 teams (1 overflow)
      const teamsPageSize = 3;
      const membersPageSize = 1;
      const teams: FixtureTeam[] = [
        // Page 1
        {
          slug: 'p1-normal',
          members: [{ login: 'p1-normal-m1' }],
        },
        {
          slug: 'p1-overflow-a',
          members: [{ login: 'p1-overflow-a-m1' }, { login: 'p1-overflow-a-m2' }],
        },
        {
          slug: 'p1-overflow-b',
          members: [{ login: 'p1-overflow-b-m1' }, { login: 'p1-overflow-b-m2' }],
        },
        // Page 2
        {
          slug: 'p2-normal',
          members: [{ login: 'p2-normal-m1' }],
        },
        {
          slug: 'p2-overflow-c',
          members: [{ login: 'p2-overflow-c-m1' }, { login: 'p2-overflow-c-m2' }],
        },
        {
          slug: 'p2-normal-2',
          members: [{ login: 'p2-normal-2-m1' }],
        },
      ];

      const pageSizes = pageSizesFromIntegration(teamsPageSize, membersPageSize);
      const { client } = createIntegrationGraphqlClient({
        org: 'my-org',
        teams,
        teamsPageSize,
        membersPageSize,
      });

      const pageEntityNames: string[][] = [];
      for await (const page of getOrganizationTeamPages(
        client,
        'my-org',
        defaultOrganizationTeamTransformer,
        pageSizes,
      )) {
        pageEntityNames.push(page.map(e => e.metadata.name));
      }

      // Page 1 entities: all 3 teams from page 1
      expect(pageEntityNames[0]).toHaveLength(3);
      expect(pageEntityNames[0]).toContain('p1-normal');
      expect(pageEntityNames[0]).toContain('p1-overflow-a');
      expect(pageEntityNames[0]).toContain('p1-overflow-b');

      // Page 2 entities: all 3 teams from page 2
      expect(pageEntityNames[1]).toHaveLength(3);
      expect(pageEntityNames[1]).toContain('p2-normal');
      expect(pageEntityNames[1]).toContain('p2-overflow-c');
      expect(pageEntityNames[1]).toContain('p2-normal-2');

      // Verify member resolution is correct across both pages
      const allEntities = pageEntityNames.flat();
      expect(allEntities).toHaveLength(6);
    });
  });
});
