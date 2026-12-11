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

import { LoggerService } from '@backstage/backend-plugin-api';
import { graphql } from '@octokit/graphql';
import { chunk } from 'lodash';
import {
  Connection,
  DEFAULT_PAGE_SIZES,
  GithubPageSizes,
  GithubUser,
} from './github';

/**
 * GitHub rejects queries that could return more than 500,000 nodes. This
 * leaves some margin below that limit.
 */
const DEFAULT_MAX_NODES_PER_QUERY = 400_000;

/**
 * Guards against a response that never stops reporting more pages.
 */
const MAX_ROUNDS = 1000;

/**
 * Options for {@link BatchedTeamMemberResolver}.
 */
export type BatchedTeamMemberResolverOptions = {
  client: typeof graphql;
  org: string;
  logger: LoggerService;
  /**
   * Only `teamMembers` is used. Defaults to the same page sizes as the rest of
   * the GitHub module.
   */
  pageSizes?: GithubPageSizes;
  /**
   * The largest number of nodes a single query is allowed to request. Defaults
   * to 400,000, which stays below GitHub's limit of 500,000.
   */
  maxNodesPerQuery?: number;
  /**
   * Maximum number of team entries to yield per batch from resolveBatches.
   * Defaults to Infinity (all resolved entries yielded in one batch).
   */
  batch?: number;
};

type TeamToFetch = {
  slug: string;
  /** Set when continuing a team whose members did not fit in one page */
  cursor?: string;
};

type GraphqlResponseError = {
  message: string;
  type: string;
  path?: ReadonlyArray<string | number>;
};

type TeamPartialError = {
  message: string;
  type: string;
};

type BatchResponse = {
  organization?: Record<
    string,
    { slug: string; members: Connection<GithubUser> } | null | undefined
  >;
  errors?: GraphqlResponseError[];
};

/**
 * Resolves the members of many GitHub teams with a few GraphQL queries,
 * instead of one sequence of paged queries per team.
 *
 * Teams are requested as aliased fields of a single query. When the requested
 * teams could return more nodes than GitHub allows, they are split into the
 * fewest queries that stay within the limit. Teams with more members than fit
 * in one page are collected and requested again, together, until all members
 * have been read.
 */
export class BatchedTeamMemberResolver {
  readonly #client: typeof graphql;
  readonly #org: string;
  readonly #logger: LoggerService;
  readonly #pageSizes: GithubPageSizes;
  readonly #maxNodesPerQuery: number;
  readonly #batch: number;

  constructor(options: BatchedTeamMemberResolverOptions) {
    this.#client = options.client;
    this.#org = options.org;
    this.#logger = options.logger;
    this.#pageSizes = options.pageSizes ?? DEFAULT_PAGE_SIZES;
    this.#maxNodesPerQuery =
      options.maxNodesPerQuery ?? DEFAULT_MAX_NODES_PER_QUERY;
    this.#batch = options.batch ?? Infinity;
  }

  /**
   * Reads the immediate members of every given team, yielding resolved entries
   * in bounded batches as they become available.
   *
   * Each yielded Map contains at most the number of team entries specified by
   * the `batch` constructor option. Teams are yielded in the order they are
   * resolved: teams whose members fit in a single page are yielded before teams
   * that required overflow pages.
   *
   * Throws with the unresolved team slugs identified if MAX_ROUNDS is exhausted
   * before all teams are resolved.
   *
   * @param teamSlugs - The slugs of the teams to read
   */
  async *resolveBatches(
    teamSlugs: string[],
  ): AsyncGenerator<Map<string, GithubUser[]>, void, void> {
    const batchSize = this.#batch;
    const accumulated = new Map<string, GithubUser[]>();

    let pending: TeamToFetch[] = [...new Set(teamSlugs)].map(slug => ({
      slug,
    }));

    for (let round = 0; pending.length > 0; round++) {
      if (round >= MAX_ROUNDS) {
        const unresolvedSlugs = [...new Set(pending.map(t => t.slug))].join(
          ', ',
        );
        throw new Error(
          `Gave up reading team members of ${this.#org} after ${MAX_ROUNDS} rounds; ` +
            `unresolved teams: ${unresolvedSlugs}`,
        );
      }

      const overflow: TeamToFetch[] = [];

      for (const graphqlBatch of this.#partition(pending)) {
        const batchOverflow = await this.#fetchBatch(graphqlBatch, accumulated);
        overflow.push(...batchOverflow);

        const overflowSlugs = new Set(batchOverflow.map(t => t.slug));

        // Teams from this batch that are now fully resolved (not in overflow)
        // and present in accumulated (not missing teams)
        const justResolved: string[] = [];
        for (const { slug } of graphqlBatch) {
          if (!overflowSlugs.has(slug) && accumulated.has(slug)) {
            justResolved.push(slug);
          }
        }

        // Yield resolved teams in bounded chunks
        for (let i = 0; i < justResolved.length; i += batchSize) {
          const chunk = justResolved.slice(i, i + batchSize);
          const result = new Map<string, GithubUser[]>();
          for (const slug of chunk) {
            result.set(slug, accumulated.get(slug)!);
            accumulated.delete(slug);
          }
          yield result;
        }
      }

      pending = overflow;
    }
  }

  /**
   * Reads the immediate members of every given team.
   *
   * Collects the full output of {@link resolveBatches} into a single Map for
   * callers that require the complete result before proceeding.
   *
   * @param teamSlugs - The slugs of the teams to read
   * @returns The members of each team, keyed by team slug. Teams that do not
   *   exist are left out.
   */
  async resolveAll(teamSlugs: string[]): Promise<Map<string, GithubUser[]>> {
    const result = new Map<string, GithubUser[]>();
    for await (const batch of this.resolveBatches(teamSlugs)) {
      for (const [slug, members] of batch) {
        result.set(slug, members);
      }
    }
    return result;
  }

  #estimateNodeCount(teamCount: number): number {
    return teamCount * this.#pageSizes.teamMembers;
  }

  /**
   * Splits the teams into the fewest batches that each stay within the node
   * limit. A batch that is exactly at the limit is not split.
   */
  #partition(teams: TeamToFetch[]): TeamToFetch[][] {
    if (this.#estimateNodeCount(teams.length) <= this.#maxNodesPerQuery) {
      return [teams];
    }
    const teamsPerQuery = Math.max(
      1,
      Math.floor(this.#maxNodesPerQuery / this.#pageSizes.teamMembers),
    );
    this.#logger.debug(
      `Splitting ${teams.length} teams of ${
        this.#org
      } into queries of at most ${teamsPerQuery} teams`,
    );
    return chunk(teams, teamsPerQuery);
  }

  async #fetchBatch(
    batch: TeamToFetch[],
    result: Map<string, GithubUser[]>,
  ): Promise<TeamToFetch[]> {
    const response: BatchResponse = await this.#client(
      this.#buildQuery(batch.length),
      this.#buildVariables(batch),
    );

    const errors = response.errors ?? [];
    const partialErrors = this.#parsePartialErrors(errors, batch);
    this.#logPartialErrors(partialErrors, errors, batch);

    const teams = response.organization;
    if (!teams) {
      if (errors.length > 0) {
        for (const { slug } of batch) {
          result.set(slug, []);
        }
        return [];
      }
      throw new Error(`Found no organization ${this.#org}`);
    }

    const overflow: TeamToFetch[] = [];
    batch.forEach(({ slug }, index) => {
      if (partialErrors.has(slug)) {
        result.set(slug, []);
        return;
      }

      const team = teams[`t${index}`];
      if (!team) {
        this.#logger.warn(`Found no team ${slug} in ${this.#org}`);
        return;
      }

      const { pageInfo, nodes } = team.members;
      result.set(slug, [...(result.get(slug) ?? []), ...nodes]);
      if (pageInfo.hasNextPage) {
        overflow.push({ slug, cursor: pageInfo.endCursor });
      }
    });
    return overflow;
  }

  #parsePartialErrors(
    errors: GraphqlResponseError[],
    batch: TeamToFetch[],
  ): Map<string, TeamPartialError> {
    const bySlug = new Map<string, TeamPartialError>();
    for (const error of errors) {
      const index = this.#teamIndexFromErrorPath(error.path);
      if (index === undefined || index < 0 || index >= batch.length) {
        continue;
      }
      const slug = batch[index]!.slug;
      if (!bySlug.has(slug)) {
        bySlug.set(slug, {
          message: error.message,
          type: error.type,
        });
      }
    }
    return bySlug;
  }

  #teamIndexFromErrorPath(
    path: ReadonlyArray<string | number> | undefined,
  ): number | undefined {
    if (!path?.length) {
      return undefined;
    }
    const orgIndex = path.indexOf('organization');
    if (orgIndex < 0 || orgIndex >= path.length - 1) {
      return undefined;
    }
    const segment = path[orgIndex + 1];
    if (typeof segment === 'string' && /^t(\d+)$/.test(segment)) {
      return Number(segment.slice(1));
    }
    const nodesIndex = path.indexOf('nodes', orgIndex);
    if (nodesIndex >= 0 && nodesIndex < path.length - 1) {
      const teamIndex = path[nodesIndex + 1];
      if (typeof teamIndex === 'number') {
        return teamIndex;
      }
      if (typeof teamIndex === 'string' && /^\d+$/.test(teamIndex)) {
        return Number(teamIndex);
      }
    }
    return undefined;
  }

  #logPartialErrors(
    partialErrors: Map<string, TeamPartialError>,
    errors: GraphqlResponseError[],
    batch: TeamToFetch[],
  ): void {
    for (const [slug, { message, type }] of partialErrors) {
      this.#logger.warn(
        `Could not read members of team ${slug} in ${this.#org}: ${message}`,
        { slug, message, type, organization: this.#org },
      );
    }

    const unmapped = errors.filter(
      error => this.#teamIndexFromErrorPath(error.path) === undefined,
    );
    for (const error of unmapped) {
      this.#logger.warn(
        `GraphQL error while reading teams of ${this.#org}: ${error.message}`,
        {
          message: error.message,
          type: error.type,
          path: error.path,
          organization: this.#org,
          teamCount: batch.length,
        },
      );
    }
  }

  #buildQuery(teamCount: number): string {
    const declarations = ['$org: String!', '$membersPageSize: Int!'];
    const fields: string[] = [];
    for (let i = 0; i < teamCount; i++) {
      declarations.push(`$s${i}: String!`, `$c${i}: String`);
      fields.push(`
        t${i}: team(slug: $s${i}) {
          slug
          members(first: $membersPageSize, after: $c${i}, membership: IMMEDIATE) {
            pageInfo { hasNextPage, endCursor }
            nodes { login, avatarUrl, email, name }
          }
        }`);
    }
    return `
      query teamMembers(${declarations.join(', ')}) {
        organization(login: $org) {${fields.join('')}
        }
      }`;
  }

  #buildVariables(batch: TeamToFetch[]): Record<string, string | number> {
    const variables: Record<string, string | number> = {
      org: this.#org,
      membersPageSize: this.#pageSizes.teamMembers,
    };
    batch.forEach(({ slug, cursor }, index) => {
      variables[`s${index}`] = slug;
      if (cursor) {
        variables[`c${index}`] = cursor;
      }
    });
    return variables;
  }
}
