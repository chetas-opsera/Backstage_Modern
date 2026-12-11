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
  queryWithPagingIterator,
  queryWithPaging,
  Connection,
  GithubTeamResponse,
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

// ---------------------------------------------------------------------------
// queryWithPagingIterator unit tests
// ---------------------------------------------------------------------------

type TestNode = { id: string };
type TestResponse = {
  data?: {
    items?: Connection<TestNode>;
  };
};

/** Build a minimal synthetic GraphQL page response. */
function pageResponse(
  ids: string[],
  hasNextPage: boolean,
  endCursor: string | null = hasNextPage ? 'next-cursor' : null,
): TestResponse {
  return {
    data: {
      items: {
        pageInfo: { hasNextPage, endCursor: endCursor ?? undefined },
        nodes: ids.map(id => ({ id })),
      },
    },
  };
}

/** Standard params for a queryWithPagingIterator call with TestNode → string. */
function makeIteratorParams(
  mock: jest.Mock,
  opts: {
    org?: string;
    filter?: (n: TestNode) => Promise<boolean> | boolean;
    transformer?: (
      n: TestNode,
    ) => Promise<string | undefined>;
  } = {},
) {
  return {
    client: mock as unknown as typeof graphql,
    query: 'query test($cursor: String) { }',
    org: opts.org ?? 'test-org',
    connection: (r: TestResponse) => r.data?.items,
    transformer: opts.transformer ?? (async (n: TestNode) => n.id),
    variables: { org: opts.org ?? 'test-org' },
    filter: opts.filter,
  };
}

describe('github integration — queryWithPagingIterator', () => {
  afterEach(() => {
    jest.useRealTimers();
    jest.clearAllMocks();
  });

  describe('one-request-per-next()', () => {
    it('issues exactly one GraphQL request per next() call and no request before next()', async () => {
      const mock = jest
        .fn()
        .mockResolvedValueOnce(pageResponse(['a', 'b'], true, 'c1'))
        .mockResolvedValueOnce(pageResponse(['c'], false));

      const gen = queryWithPagingIterator(makeIteratorParams(mock));

      // First next() must issue exactly one request and yield page 1
      const r1 = await gen.next();
      expect(mock).toHaveBeenCalledTimes(1);
      expect(r1.value).toEqual(['a', 'b']);
      expect(r1.done).toBe(false);

      // After getting page 1, still only one call — no look-ahead
      expect(mock).toHaveBeenCalledTimes(1);

      // Second next() triggers the inter-page sleep, then page 2
      jest.useFakeTimers();
      const p2 = gen.next();
      await jest.advanceTimersByTimeAsync(1000);
      const r2 = await p2;

      expect(mock).toHaveBeenCalledTimes(2);
      expect(r2.value).toEqual(['c']);
      expect(r2.done).toBe(false);

      // Iterator is exhausted after the second (terminal) page
      const done = await gen.next();
      expect(done.done).toBe(true);
    });

    it('passes the endCursor from the previous page to the next request', async () => {
      const mock = jest
        .fn()
        .mockResolvedValueOnce(pageResponse(['a'], true, 'page1-cursor'))
        .mockResolvedValueOnce(pageResponse(['b'], false));

      jest.useFakeTimers();
      const gen = queryWithPagingIterator(makeIteratorParams(mock));
      await gen.next(); // page 1

      const p2 = gen.next();
      await jest.advanceTimersByTimeAsync(1000);
      await p2; // page 2

      // First call: cursor undefined (no previous page)
      expect(mock.mock.calls[0]![1]).toMatchObject({ cursor: undefined });
      // Second call: cursor is the endCursor from page 1
      expect(mock.mock.calls[1]![1]).toMatchObject({ cursor: 'page1-cursor' });
    });
  });

  describe('early termination', () => {
    it('issues no additional request when consumer calls return() after page 1', async () => {
      const mock = jest
        .fn()
        .mockResolvedValueOnce(pageResponse(['a'], true, 'c1'))
        .mockResolvedValueOnce(pageResponse(['b'], false));

      const gen = queryWithPagingIterator(makeIteratorParams(mock));
      const r1 = await gen.next();
      expect(r1.done).toBe(false);
      expect(mock).toHaveBeenCalledTimes(1);

      // Break — generator exits without sleeping or making another request
      await gen.return(undefined);
      expect(mock).toHaveBeenCalledTimes(1);
    });

    it('issues no additional request when for-await breaks after page 1', async () => {
      const mock = jest
        .fn()
        .mockResolvedValue(pageResponse(['x'], true, 'cx'));

      for await (const _page of queryWithPagingIterator(
        makeIteratorParams(mock),
      )) {
        break;
      }

      expect(mock).toHaveBeenCalledTimes(1);
    });
  });

  describe('inter-page delay', () => {
    it('sleeps exactly 1000 ms between consecutive page requests', async () => {
      const mock = jest
        .fn()
        .mockResolvedValueOnce(pageResponse(['a'], true, 'c1'))
        .mockResolvedValueOnce(pageResponse(['b'], false));

      jest.useFakeTimers();
      const gen = queryWithPagingIterator(makeIteratorParams(mock));
      await gen.next(); // page 1 — no sleep yet
      expect(mock).toHaveBeenCalledTimes(1);

      const p2 = gen.next(); // triggers sleep(1000) inside the generator

      // Advancing 999 ms is not enough — second request must not have fired
      await jest.advanceTimersByTimeAsync(999);
      expect(mock).toHaveBeenCalledTimes(1);

      // One more millisecond completes the sleep
      await jest.advanceTimersByTimeAsync(1);
      const r2 = await p2;
      expect(mock).toHaveBeenCalledTimes(2);
      expect(r2.value).toEqual(['b']);
    });
  });

  describe('page-limit boundary', () => {
    it('rejects with an explicit page-limit error before requesting page 1001', async () => {
      // Every page reports hasNextPage: true so the generator never stops on its own
      const mock = jest
        .fn()
        .mockResolvedValue(pageResponse(['item'], true, 'cursor'));

      jest.useFakeTimers();
      const gen = queryWithPagingIterator(
        makeIteratorParams(mock, { org: 'big-org' }),
      );

      // Page 1 — no sleep before it
      await gen.next();

      // Pages 2-1000 — each preceded by a 1000 ms sleep
      for (let i = 1; i < 1000; i++) {
        const p = gen.next();
        await jest.advanceTimersByTimeAsync(1000);
        await p;
      }

      // The 1001st next() must reject before issuing the 1001st request
      await expect(gen.next()).rejects.toThrow('1000');
      await expect(gen.next()).rejects.toThrow('big-org');
      expect(mock).toHaveBeenCalledTimes(1000);
    }, 30_000);

    it('completes successfully when page 1000 has hasNextPage false', async () => {
      let callCount = 0;
      const mock = jest.fn().mockImplementation(async () => {
        callCount++;
        const hasNextPage = callCount < 1000;
        return pageResponse(
          ['item'],
          hasNextPage,
          hasNextPage ? 'cursor' : null,
        );
      });

      jest.useFakeTimers();
      const gen = queryWithPagingIterator(makeIteratorParams(mock));
      const allPages: string[][] = [];

      // Page 1 — no preceding sleep
      const r1 = await gen.next();
      allPages.push(r1.value as string[]);

      // Pages 2-1000 — each preceded by a 1000 ms sleep
      for (let i = 1; i < 1000; i++) {
        const p = gen.next();
        await jest.advanceTimersByTimeAsync(1000);
        const r = await p;
        allPages.push(r.value as string[]);
      }

      // Generator should now be done (page 1000 had hasNextPage false)
      const done = await gen.next();
      expect(done.done).toBe(true);
      expect(mock).toHaveBeenCalledTimes(1000);
      expect(allPages).toHaveLength(1000);
    }, 30_000);
  });

  describe('error propagation', () => {
    it('rejects with the existing "Found no match" message when connection is absent', async () => {
      const mock = jest.fn().mockResolvedValue({});
      const gen = queryWithPagingIterator(makeIteratorParams(mock));
      await expect(gen.next()).rejects.toThrow('Found no match for');
    });

    it('propagates GraphQL errors from the client on the first request', async () => {
      const error = new Error('GraphQL network error');
      const mock = jest.fn().mockRejectedValue(error);
      const gen = queryWithPagingIterator(makeIteratorParams(mock));
      await expect(gen.next()).rejects.toThrow('GraphQL network error');
    });

    it('propagates GraphQL errors from the client on a later page', async () => {
      const error = new Error('rate limit exceeded');
      const mock = jest
        .fn()
        .mockResolvedValueOnce(pageResponse(['a'], true, 'c1'))
        .mockRejectedValue(error);

      jest.useFakeTimers();
      const gen = queryWithPagingIterator(makeIteratorParams(mock));
      await gen.next(); // page 1 succeeds

      const p2 = gen.next();
      await jest.advanceTimersByTimeAsync(1000);
      await expect(p2).rejects.toThrow('rate limit exceeded');
    });

    it('propagates transformer errors without converting them to empty pages', async () => {
      const mock = jest
        .fn()
        .mockResolvedValue(pageResponse(['a'], false));
      const gen = queryWithPagingIterator({
        ...makeIteratorParams(mock),
        transformer: async () => {
          throw new Error('transform failed');
        },
      });
      await expect(gen.next()).rejects.toThrow('transform failed');
    });
  });

  describe('filtering and transformer semantics', () => {
    it('excludes nodes that do not pass the filter', async () => {
      const mock = jest
        .fn()
        .mockResolvedValue(pageResponse(['keep', 'skip', 'keep2'], false));

      const gen = queryWithPagingIterator({
        ...makeIteratorParams(mock),
        filter: (n: TestNode) => n.id !== 'skip',
      });

      const r = await gen.next();
      expect(r.value).toEqual(['keep', 'keep2']);
    });

    it('excludes nodes where the transformer returns undefined', async () => {
      const mock = jest
        .fn()
        .mockResolvedValue(pageResponse(['a', 'b', 'c'], false));

      const gen = queryWithPagingIterator({
        ...makeIteratorParams(mock),
        transformer: async (n: TestNode) =>
          n.id === 'b' ? undefined : n.id,
      });

      const r = await gen.next();
      expect(r.value).toEqual(['a', 'c']);
    });

    it('yields an empty page when all nodes are filtered out without ending traversal', async () => {
      const mock = jest
        .fn()
        .mockResolvedValueOnce(pageResponse(['skip1', 'skip2'], true, 'c1'))
        .mockResolvedValueOnce(pageResponse(['keep'], false));

      jest.useFakeTimers();
      const gen = queryWithPagingIterator({
        ...makeIteratorParams(mock),
        filter: (n: TestNode) => !n.id.startsWith('skip'),
      });

      const r1 = await gen.next();
      // Empty page — not end of data, traversal must continue
      expect(r1.value).toEqual([]);
      expect(r1.done).toBe(false);

      const p2 = gen.next();
      await jest.advanceTimersByTimeAsync(1000);
      const r2 = await p2;
      expect(r2.value).toEqual(['keep']);
      expect(mock).toHaveBeenCalledTimes(2);
    });

    it('transformer returning undefined for every node produces the same whole-array result through queryWithPaging', async () => {
      // The compatibility delegate must flatten correctly even when all items are dropped
      const mock = jest
        .fn()
        .mockResolvedValue(pageResponse(['a', 'b'], false));

      const result = await (queryWithPaging as any)({
        ...makeIteratorParams(mock),
        transformer: async () => undefined,
      }) as unknown[];

      expect(result).toEqual([]);
    });
  });

  describe('multi-page parity with queryWithPaging', () => {
    it('concatenating yielded pages equals queryWithPaging output for a 4-page sequence with filtering', async () => {
      // 4 pages of items; one item on page 2 is excluded by the filter.
      // Verifies ordering, filtered nodes, and transformer-produced values.
      const pageData: Array<{
        ids: string[];
        hasNext: boolean;
        cursor: string | null;
      }> = [
        { ids: ['t0', 't1', 't2', 't3', 't4'], hasNext: true, cursor: 'p1' },
        { ids: ['t5', 'skip', 't6', 't7'], hasNext: true, cursor: 'p2' },
        { ids: ['t8', 't9'], hasNext: true, cursor: 'p3' },
        { ids: ['t10', 't11', 't12'], hasNext: false, cursor: null },
      ];
      const sharedOpts = { filter: (n: TestNode) => n.id !== 'skip' };

      function buildMock() {
        const m = jest.fn();
        for (const { ids, hasNext, cursor } of pageData) {
          m.mockResolvedValueOnce(pageResponse(ids, hasNext, cursor));
        }
        return m;
      }

      jest.useFakeTimers();
      try {
        // Collect pages via the iterator
        const iteratorMock = buildMock();
        const gen = queryWithPagingIterator(
          makeIteratorParams(iteratorMock, sharedOpts),
        );
        const iteratorPages: string[][] = [];

        const r1 = await gen.next();
        iteratorPages.push(r1.value as string[]);
        for (let i = 1; i < pageData.length; i++) {
          const p = gen.next();
          await jest.advanceTimersByTimeAsync(1000);
          const r = await p;
          iteratorPages.push(r.value as string[]);
        }
        await gen.next(); // consume the done signal

        // Collect via the whole-array delegate; advance timers for its internal sleeps
        const legacyMock = buildMock();
        const legacyPromise = (queryWithPaging as any)(
          makeIteratorParams(legacyMock, sharedOpts),
        ) as Promise<string[]>;
        for (let i = 0; i < pageData.length - 1; i++) {
          await jest.advanceTimersByTimeAsync(1000);
        }
        const legacyResult = await legacyPromise;

        const concatenated = iteratorPages.flat();
        expect(concatenated).toEqual(legacyResult);
        expect(concatenated).toEqual([
          't0', 't1', 't2', 't3', 't4',
          't5', 't6', 't7',
          't8', 't9',
          't10', 't11', 't12',
        ]);
      } finally {
        jest.useRealTimers();
      }
    });

    it('using integration-100-teams-pages fixture: pages arrive in fixture order across all 4 list pages', async () => {
      // Uses the committed multi-page fixture (100 teams, 25 per page → 4 list pages).
      // Calls queryWithPagingIterator directly to verify that concatenating the
      // yielded pages produces all 100 teams in the same order as the fixture.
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

      // The query structure must trigger isTeamsListQuery() in the mock client
      const teamsListQuery = `
        query teams($org: String!, $cursor: String, $teamsPageSize: Int!, $membersPageSize: Int!) {
          organization(login: $org) {
            teams(first: $teamsPageSize, after: $cursor) {
              pageInfo { hasNextPage, endCursor }
              nodes {
                slug combinedSlug name description avatarUrl editTeamUrl
                parentTeam { slug }
                members(first: $membersPageSize, membership: IMMEDIATE) {
                  pageInfo { hasNextPage, endCursor }
                  nodes { login }
                }
              }
            }
          }
        }`;

      const { client, mock } = createIntegrationGraphqlClient({
        org: spec.org,
        teams,
        teamsPageSize: pageSizes.teams,
        membersPageSize: pageSizes.teamMembers,
      });

      jest.useFakeTimers();
      try {
        const listedTeams: GithubTeamResponse[] = [];
        const gen = queryWithPagingIterator<
          GithubTeamResponse,
          GithubTeamResponse,
          Record<string, unknown>,
          QueryResponse
        >({
          client,
          query: teamsListQuery,
          org: spec.org,
          connection: (r: QueryResponse) =>
            r.organization?.teams as Connection<GithubTeamResponse>,
          transformer: async team => team,
          variables: {
            org: spec.org,
            teamsPageSize: pageSizes.teams,
            membersPageSize: pageSizes.teamMembers,
          },
        });

        // 4 pages: first page has no preceding sleep
        const r1 = await gen.next();
        listedTeams.push(...(r1.value as GithubTeamResponse[]));

        for (let i = 1; i < 4; i++) {
          const p = gen.next();
          await jest.advanceTimersByTimeAsync(1000);
          const r = await p;
          listedTeams.push(...(r.value as GithubTeamResponse[]));
        }

        const done = await gen.next();
        expect(done.done).toBe(true);

        // All 100 teams are present and ordered exactly as in the fixture
        expect(listedTeams).toHaveLength(spec.totalTeams);
        expect(listedTeams.map(t => t.slug)).toEqual(teams.map(t => t.slug));

        // Exactly 4 team-list GraphQL requests were issued (one per page)
        expect(
          mock.mock.calls.filter(([q]) => isTeamsListQuery(q)),
        ).toHaveLength(4);
      } finally {
        jest.useRealTimers();
      }
    });
  });
});
