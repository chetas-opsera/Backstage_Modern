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
import { chunk } from 'lodash';
import {
  Connection,
  DEFAULT_PAGE_SIZES,
  GithubPageSizes,
  GithubUser,
} from './github';
import { TeamMembershipDiagnostics } from './githubDiagnostics';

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
  /**
   * Warn-only diagnostics contract for the team-membership batching path.
   * Accepts any object with a `warn` method, including a full LoggerService.
   */
  logger: TeamMembershipDiagnostics;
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
};

type TeamToFetch = {
  slug: string;
  /** Set when continuing a team whose members did not fit in one page */
  cursor?: string;
};

type BatchResponse = {
  organization?: Record<
    string,
    { slug: string; members: Connection<GithubUser> } | null | undefined
  >;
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
  readonly #logger: TeamMembershipDiagnostics;
  readonly #pageSizes: GithubPageSizes;
  readonly #maxNodesPerQuery: number;

  constructor(options: BatchedTeamMemberResolverOptions) {
    this.#client = options.client;
    this.#org = options.org;
    this.#logger = options.logger;
    this.#pageSizes = options.pageSizes ?? DEFAULT_PAGE_SIZES;
    this.#maxNodesPerQuery =
      options.maxNodesPerQuery ?? DEFAULT_MAX_NODES_PER_QUERY;
  }

  /**
   * Reads the immediate members of every given team.
   *
   * @param teamSlugs - The slugs of the teams to read
   * @returns The members of each team, keyed by team slug. Teams that do not
   *   exist are left out.
   */
  async resolveAll(teamSlugs: string[]): Promise<Map<string, GithubUser[]>> {
    const result = new Map<string, GithubUser[]>();

    let pending: TeamToFetch[] = [...new Set(teamSlugs)].map(slug => ({
      slug,
    }));

    for (let round = 0; pending.length > 0; round++) {
      if (round >= MAX_ROUNDS) {
        throw new Error(
          `Gave up reading team members of ${
            this.#org
          } after ${MAX_ROUNDS} rounds`,
        );
      }

      const overflow: TeamToFetch[] = [];
      for (const batch of this.#partition(pending)) {
        overflow.push(...(await this.#fetchBatch(batch, result)));
      }
      pending = overflow;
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
