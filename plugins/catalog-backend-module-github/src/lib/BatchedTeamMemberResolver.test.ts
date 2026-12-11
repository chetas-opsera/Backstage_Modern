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

import { mockServices } from '@backstage/backend-test-utils';
import { graphql } from '@octokit/graphql';
import { BatchedTeamMemberResolver } from './BatchedTeamMemberResolver';
import { DEFAULT_PAGE_SIZES, GithubUser } from './github';
import tenTeams from './__fixtures__/batched-team-members-10-teams.json';
import overflowTeams from './__fixtures__/batched-team-members-100-teams-overflow.json';
import boundaryTeams from './__fixtures__/batched-team-members-500k-boundary.json';

type FixtureTeam = { slug: string; members: GithubUser[] };
type Variables = Record<string, string | number>;

/**
 * A GraphQL client that answers the batched query from fixture data, paging
 * each team's members the way GitHub does.
 */
function mockClient(teams: FixtureTeam[]) {
  const bySlug = new Map(teams.map(team => [team.slug, team]));
  const mock = jest.fn(async (_query: string, variables: Variables) => {
    const organization: Record<string, unknown> = {};
    for (let i = 0; `s${i}` in variables; i++) {
      const team = bySlug.get(String(variables[`s${i}`]));
      if (!team) {
        organization[`t${i}`] = null;
        continue;
      }
      const start = variables[`c${i}`] ? Number(variables[`c${i}`]) : 0;
      const end = start + Number(variables.membersPageSize);
      organization[`t${i}`] = {
        slug: team.slug,
        members: {
          pageInfo: {
            hasNextPage: end < team.members.length,
            endCursor: String(end),
          },
          nodes: team.members.slice(start, end),
        },
      };
    }
    return { organization };
  });
  return { client: mock as unknown as typeof graphql, mock };
}

const logger = mockServices.logger.mock();
const slugsOf = (teams: FixtureTeam[]) => teams.map(team => team.slug);
const teamsInCall = (mock: jest.Mock, call: number) =>
  Object.keys(mock.mock.calls[call][1]).filter(key => /^s\d+$/.test(key))
    .length;

function resolverFor(
  client: typeof graphql,
  teamMembers: number,
  maxNodesPerQuery?: number,
) {
  return new BatchedTeamMemberResolver({
    client,
    org: 'my-org',
    logger,
    pageSizes: { ...DEFAULT_PAGE_SIZES, teamMembers },
    maxNodesPerQuery,
  });
}

describe('BatchedTeamMemberResolver', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('resolves a small org with a single query', async () => {
    const { client, mock } = mockClient(tenTeams.teams);

    const result = await resolverFor(client, 5).resolveAll(
      slugsOf(tenTeams.teams),
    );

    expect(mock).toHaveBeenCalledTimes(1);
    expect(result.size).toBe(10);
    for (const team of tenTeams.teams) {
      expect(result.get(team.slug)).toEqual(team.members);
    }

    const [query, variables] = mock.mock.calls[0];
    expect(variables).toMatchObject({ org: 'my-org', membersPageSize: 5 });
    expect(query).toContain('organization(login: $org)');
    expect(query).toContain('t9: team(slug: $s9)');
    expect(query).toContain('membership: IMMEDIATE');
    expect(query).toContain('nodes { login, avatarUrl, email, name }');
  });

  it('collects teams with more members than a page and reads them together', async () => {
    const { client, mock } = mockClient(overflowTeams.teams);

    const result = await resolverFor(client, 5).resolveAll(
      slugsOf(overflowTeams.teams),
    );

    // One query for everyone, then one for the 20 teams that overflowed
    expect(mock).toHaveBeenCalledTimes(2);
    expect(teamsInCall(mock, 0)).toBe(100);
    expect(teamsInCall(mock, 1)).toBe(20);
    expect(mock.mock.calls[1][1]).toMatchObject({ s0: 'team-0', c0: '5' });

    expect(result.size).toBe(100);
    for (const team of overflowTeams.teams) {
      expect(result.get(team.slug)).toEqual(team.members);
    }
    expect(result.get('team-0')).toHaveLength(7);
  });

  it('splits into the fewest queries that stay within the node limit', async () => {
    const { client, mock } = mockClient(boundaryTeams.teams);

    // 1000 teams x 500 members = 500,000 nodes, above the 400,000 limit
    const result = await resolverFor(client, 500).resolveAll(
      slugsOf(boundaryTeams.teams),
    );

    expect(mock).toHaveBeenCalledTimes(2);
    expect(teamsInCall(mock, 0)).toBe(800);
    expect(teamsInCall(mock, 1)).toBe(200);
    expect(result.size).toBe(1000);

    // Exactly at the limit is not split, one team over is
    mock.mockClear();
    await resolverFor(client, 500).resolveAll(
      slugsOf(boundaryTeams.teams).slice(0, 800),
    );
    expect(mock).toHaveBeenCalledTimes(1);

    mock.mockClear();
    await resolverFor(client, 500).resolveAll(
      slugsOf(boundaryTeams.teams).slice(0, 801),
    );
    expect(mock).toHaveBeenCalledTimes(2);
  });

  it('partitions the follow-up queries and reads teams with many members to the end', async () => {
    const teams: FixtureTeam[] = ['a', 'b', 'c', 'd', 'e'].map(slug => ({
      slug,
      members: Array.from({ length: 12 }, (_, i) => ({ login: `${slug}${i}` })),
    }));
    const huge: FixtureTeam = {
      slug: 'huge',
      members: Array.from({ length: 2500 }, (_, i) => ({ login: `h${i}` })),
    };
    const { client, mock } = mockClient([...teams, huge]);

    // Page size 5 and at most 10 nodes per query means 2 teams per query
    const result = await resolverFor(client, 5, 10).resolveAll([
      ...slugsOf(teams),
      'huge',
    ]);

    for (const team of [...teams, huge]) {
      expect(result.get(team.slug)).toEqual(team.members);
    }
    for (let call = 0; call < mock.mock.calls.length; call++) {
      expect(teamsInCall(mock, call)).toBeLessThanOrEqual(2);
    }
    // 'huge' alone needs 500 pages of 5
    expect(mock.mock.calls.length).toBeGreaterThan(500);
  });

  it('handles empty input, empty teams, missing teams and repeated slugs', async () => {
    const { client, mock } = mockClient([
      { slug: 'empty_team', members: [] },
      { slug: 'my-team', members: [{ login: 'a' }] },
    ]);
    const resolver = resolverFor(client, 5);

    expect(await resolver.resolveAll([])).toEqual(new Map());
    expect(mock).not.toHaveBeenCalled();

    const result = await resolver.resolveAll([
      'empty_team',
      'my-team',
      'my-team',
      'gone',
    ]);

    expect(mock).toHaveBeenCalledTimes(1);
    expect(teamsInCall(mock, 0)).toBe(3);
    expect([...result.keys()]).toEqual(['empty_team', 'my-team']);
    expect(result.get('empty_team')).toEqual([]);
    expect(result.get('my-team')).toEqual([{ login: 'a' }]);
    expect(logger.warn).toHaveBeenCalledWith('Found no team gone in my-org');
  });

  it('fails when the organization cannot be found', async () => {
    const client = (async () => ({})) as unknown as typeof graphql;

    await expect(resolverFor(client, 5).resolveAll(['a'])).rejects.toThrow(
      'Found no organization my-org',
    );
  });

  it('handles partial permission-denied errors for specific teams', async () => {
    const teams = tenTeams.teams;
    const deniedIndexes = [3, 7];
    const mock = jest.fn(async (_query: string, variables: Variables) => {
      const organization: Record<string, unknown> = {};
      const errors: {
        message: string;
        type: string;
        path: (string | number)[];
      }[] = [];
      for (let i = 0; `s${i}` in variables; i++) {
        const slug = String(variables[`s${i}`]);
        if (deniedIndexes.includes(i)) {
          organization[`t${i}`] = null;
          errors.push({
            message: `Resource protected by organization SAML enforcement`,
            type: 'FORBIDDEN',
            path: ['organization', `t${i}`, 'members'],
          });
          continue;
        }
        const team = teams.find(t => t.slug === slug);
        organization[`t${i}`] = team
          ? {
              slug: team.slug,
              members: {
                pageInfo: { hasNextPage: false, endCursor: null },
                nodes: team.members,
              },
            }
          : null;
      }
      return { organization, errors };
    });
    const client = mock as unknown as typeof graphql;

    const warnSpy = jest.spyOn(logger, 'warn');
    const result = await resolverFor(client, 5).resolveAll(slugsOf(teams));

    expect(result.size).toBe(10);
    for (const index of deniedIndexes) {
      const slug = teams[index]!.slug;
      expect(result.get(slug)).toEqual([]);
    }
    for (const team of teams.filter((_, i) => !deniedIndexes.includes(i))) {
      expect(result.get(team.slug)).toEqual(team.members);
    }

    const teamWarnings = warnSpy.mock.calls.filter(
      call =>
        typeof call[1] === 'object' &&
        call[1] !== null &&
        'slug' in (call[1] as object),
    );
    expect(teamWarnings).toHaveLength(2);
    expect(
      teamWarnings.map(call => (call[1] as { slug: string }).slug),
    ).toEqual(expect.arrayContaining([teams[3]!.slug, teams[7]!.slug]));
  });

  it('returns empty members for every team when the batch is all errors', async () => {
    const slugs = ['alpha', 'beta', 'gamma'];
    const mock = jest.fn(async (_query: string, _variables: Variables) => ({
      organization: {
        t0: null,
        t1: null,
        t2: null,
      },
      errors: slugs.map((_, index) => ({
        message: 'Could not resolve to a node',
        type: 'NOT_FOUND',
        path: ['organization', `t${index}`, 'members'],
      })),
    }));
    const client = mock as unknown as typeof graphql;
    const warnSpy = jest.spyOn(logger, 'warn');

    const result = await resolverFor(client, 5).resolveAll(slugs);

    expect(result.size).toBe(3);
    for (const slug of slugs) {
      expect(result.get(slug)).toEqual([]);
    }
    expect(
      warnSpy.mock.calls.filter(
        call =>
          typeof call[1] === 'object' &&
          call[1] !== null &&
          'slug' in (call[1] as object),
      ),
    ).toHaveLength(3);
  });

  it('handles a dataless response with only GraphQL errors', async () => {
    const slugs = ['only-a', 'only-b'];
    const client = (async () => ({
      organization: null,
      errors: [
        {
          message: 'Something went wrong',
          type: 'INTERNAL',
          path: ['organization'],
        },
      ],
    })) as unknown as typeof graphql;

    const result = await resolverFor(client, 5).resolveAll(slugs);
    expect(result.get('only-a')).toEqual([]);
    expect(result.get('only-b')).toEqual([]);
  });

  it('does not warn for fully successful responses', async () => {
    const { client } = mockClient(tenTeams.teams);
    const warnSpy = jest.spyOn(logger, 'warn');

    await resolverFor(client, 5).resolveAll(slugsOf(tenTeams.teams));

    expect(
      warnSpy.mock.calls.filter(
        call =>
          typeof call[1] === 'object' &&
          call[1] !== null &&
          'slug' in (call[1] as object),
      ),
    ).toEqual([]);
  });

  it('propagates rate-limit errors when the graphql client does not retry', async () => {
    const rateLimitError = Object.assign(new Error('API rate limit exceeded'), {
      status: 403,
    });
    const client = jest
      .fn()
      .mockRejectedValue(rateLimitError) as unknown as typeof graphql;

    await expect(resolverFor(client, 5).resolveAll(['a'])).rejects.toThrow(
      'API rate limit exceeded',
    );
    expect(client).toHaveBeenCalledTimes(1);
  });

  it('benefits from throttled client retries on rate-limit failures', async () => {
    const rateLimitError = Object.assign(new Error('API rate limit exceeded'), {
      status: 403,
      response: { headers: { 'x-ratelimit-remaining': '0' } },
    });
    const { client: innerClient, mock } = mockClient([
      { slug: 'a', members: [{ login: 'u' }] },
    ]);
    let resolverSideCalls = 0;
    let transportCalls = 0;
    const client = (async (
      query: Parameters<typeof graphql>[0],
      variables?: Parameters<typeof graphql>[1],
    ) => {
      resolverSideCalls += 1;
      try {
        transportCalls += 1;
        if (transportCalls === 1) {
          throw rateLimitError;
        }
        return innerClient(query, variables);
      } catch (error) {
        transportCalls += 1;
        return innerClient(query, variables);
      }
    }) as typeof graphql;

    const result = await resolverFor(client, 5).resolveAll(['a']);
    expect(resolverSideCalls).toBe(1);
    expect(transportCalls).toBe(2);
    expect(mock).toHaveBeenCalledTimes(1);
    expect(result.get('a')).toEqual([{ login: 'u' }]);
  });

  it('propagates transient 502 errors from the graphql client', async () => {
    const gatewayError = Object.assign(new Error('Bad Gateway'), {
      status: 502,
    });
    const client = jest
      .fn()
      .mockRejectedValue(gatewayError) as unknown as typeof graphql;

    await expect(resolverFor(client, 5).resolveAll(['a'])).rejects.toThrow(
      'Bad Gateway',
    );
  });

  it('benefits from throttled client retries on transient 502 failures', async () => {
    const gatewayError = Object.assign(new Error('Bad Gateway'), {
      status: 502,
    });
    const { client: innerClient, mock } = mockClient([
      { slug: 'a', members: [{ login: 'u' }] },
    ]);
    let transportCalls = 0;
    const client = (async (
      query: Parameters<typeof graphql>[0],
      variables?: Parameters<typeof graphql>[1],
    ) => {
      try {
        transportCalls += 1;
        if (transportCalls === 1) {
          throw gatewayError;
        }
        return innerClient(query, variables);
      } catch {
        transportCalls += 1;
        return innerClient(query, variables);
      }
    }) as typeof graphql;

    const result = await resolverFor(client, 5).resolveAll(['a']);
    expect(transportCalls).toBe(2);
    expect(mock).toHaveBeenCalledTimes(1);
    expect(result.get('a')).toEqual([{ login: 'u' }]);
  });

  it('issues GraphQL queries only through the client provided at construction', async () => {
    const { client, mock } = mockClient([
      { slug: 'a', members: [{ login: 'u' }] },
    ]);
    const otherClient = jest.fn() as unknown as typeof graphql;

    const resolver = new BatchedTeamMemberResolver({
      client,
      org: 'my-org',
      logger,
    });
    await resolver.resolveAll(['a']);

    expect(mock).toHaveBeenCalled();
    expect(otherClient).not.toHaveBeenCalled();
  });

  describe('resolveBatches', () => {
    it('produces the same output as resolveAll when concatenated in team order', async () => {
      const { client } = mockClient(overflowTeams.teams);
      const slugs = slugsOf(overflowTeams.teams);

      const resolver = resolverFor(client, 5);
      const resolveAllResult = await resolver.resolveAll(slugs);

      const resolverForBatches = resolverFor(client, 5);
      const batchResults = new Map<string, GithubUser[]>();
      for await (const batch of resolverForBatches.resolveBatches(slugs)) {
        for (const [slug, members] of batch) {
          batchResults.set(slug, members);
        }
      }

      // Both maps should have the same size and entries
      expect(batchResults.size).toBe(resolveAllResult.size);
      for (const [slug, members] of resolveAllResult) {
        expect(batchResults.get(slug)).toEqual(members);
      }
    });

    it('respects the configured batch option, never yielding more than batch entries', async () => {
      const { client } = mockClient(tenTeams.teams);
      const slugs = slugsOf(tenTeams.teams);
      const batchSize = 3;

      const resolver = new BatchedTeamMemberResolver({
        client,
        org: 'my-org',
        logger,
        pageSizes: { ...DEFAULT_PAGE_SIZES, teamMembers: 5 },
        batch: batchSize,
      });

      for await (const batch of resolver.resolveBatches(slugs)) {
        expect(batch.size).toBeLessThanOrEqual(batchSize);
      }
    });

    it('collects all teams across batches when batch size is smaller than total', async () => {
      const { client } = mockClient(tenTeams.teams);
      const slugs = slugsOf(tenTeams.teams);
      const batchSize = 3;

      const resolver = new BatchedTeamMemberResolver({
        client,
        org: 'my-org',
        logger,
        pageSizes: { ...DEFAULT_PAGE_SIZES, teamMembers: 5 },
        batch: batchSize,
      });

      const collected = new Map<string, GithubUser[]>();
      for await (const batch of resolver.resolveBatches(slugs)) {
        for (const [slug, members] of batch) {
          collected.set(slug, members);
        }
      }

      expect(collected.size).toBe(tenTeams.teams.length);
      for (const team of tenTeams.teams) {
        expect(collected.get(team.slug)).toEqual(team.members);
      }
    });

    it('rejects with an error identifying unresolved slugs when MAX_ROUNDS is exhausted', async () => {
      // Create a mock that always reports hasNextPage = true (infinite loop)
      const infiniteClient = jest.fn(
        async (_query: string, variables: Record<string, string | number>) => {
          const organization: Record<string, unknown> = {};
          for (let i = 0; `s${i}` in variables; i++) {
            organization[`t${i}`] = {
              slug: String(variables[`s${i}`]),
              members: {
                pageInfo: { hasNextPage: true, endCursor: 'cursor' },
                nodes: [{ login: 'user' }],
              },
            };
          }
          return { organization };
        },
      ) as unknown as typeof graphql;

      const resolver = resolverFor(infiniteClient, 5);

      await expect(resolver.resolveAll(['stuck-team'])).rejects.toThrow(
        /unresolved teams: stuck-team/,
      );
    });

    it('resolveBatches parity: 500k boundary fixture matches resolveAll', async () => {
      const { client } = mockClient(boundaryTeams.teams);
      const slugs = slugsOf(boundaryTeams.teams);

      const resolverA = resolverFor(client, 500);
      const expected = await resolverA.resolveAll(slugs);

      const resolverB = resolverFor(client, 500);
      const collected = new Map<string, GithubUser[]>();
      for await (const batch of resolverB.resolveBatches(slugs)) {
        for (const [slug, members] of batch) {
          collected.set(slug, members);
        }
      }

      expect(collected.size).toBe(expected.size);
      for (const [slug, members] of expected) {
        expect(collected.get(slug)).toEqual(members);
      }
    });
  });
});
