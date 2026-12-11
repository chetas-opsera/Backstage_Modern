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
 * Internal leaf module containing shared GitHub ingestion contracts.
 *
 * This module must not import from any other module in the
 * catalog-backend-module-github lib directory. It exists solely to hold
 * shared types and narrow capability interfaces so that github.ts,
 * defaultTransformers.ts, withLocations.ts, and BatchedTeamMemberResolver.ts
 * can import from a common leaf and avoid import cycles.
 *
 * @internal
 */

import type { Entity } from '@backstage/catalog-model';
import type { LoggerService } from '@backstage/backend-plugin-api';
import type { graphql } from '@octokit/graphql';

// === Paging support ===

/** @internal */
export type PageInfo = {
  hasNextPage: boolean;
  endCursor?: string;
};

/** @internal */
export type Connection<T> = {
  pageInfo: PageInfo;
  nodes: T[];
};

// === GitHub entity types ===

/** @internal */
export type GithubOrg = {
  login: string;
};

/**
 * Github User
 *
 * @public
 */
export type GithubUser = {
  login: string;
  id?: string;
  bio?: string;
  avatarUrl?: string;
  email?: string;
  name?: string;
  organizationVerifiedDomainEmails?: string[];
  suspendedAt?: string;
};

/**
 * Github Team
 *
 * @public
 */
export type GithubTeam = {
  slug: string;
  combinedSlug: string;
  name?: string;
  description?: string;
  avatarUrl?: string;
  editTeamUrl?: string;
  parentTeam?: GithubTeam;
  members: GithubUser[];
};

/** @internal */
export type GithubTeamResponse = Omit<GithubTeam, 'members'> & {
  members: Connection<GithubUser>;
};

// === Page sizes ===

/**
 * Configuration for GitHub GraphQL API page sizes.
 *
 * @public
 */
export type GithubPageSizes = {
  /**
   * Number of teams to fetch per page when querying organization teams.
   * Default: 25
   */
  teams: number;
  /**
   * Number of team members to fetch per page when querying team members.
   * Default: 50
   */
  teamMembers: number;
  /**
   * Number of organization members to fetch per page when querying org members.
   * Default: 50
   */
  organizationMembers: number;
  /**
   * Number of repositories to fetch per page when querying repositories.
   * Default: 25
   */
  repositories: number;
};

/**
 * Default page sizes for GitHub GraphQL API queries.
 * These values are reduced to prevent RESOURCE_LIMITS_EXCEEDED errors with large organizations.
 *
 * @public
 */
export const DEFAULT_PAGE_SIZES: GithubPageSizes = {
  teams: 25,
  teamMembers: 50,
  organizationMembers: 50,
  repositories: 25,
};

// === GraphQL response types ===

type RepositoryTopics = {
  nodes: TopicNodes[];
};

type TopicNodes = {
  topic: {
    name: string;
  };
};

/** @internal */
export type RepositoryResponse = {
  name: string;
  url: string;
  isArchived: boolean;
  isFork: boolean;
  repositoryTopics: RepositoryTopics;
  defaultBranchRef: {
    name: string;
  } | null;
  catalogInfoFile: {
    __typename: string;
    id: string;
    text: string;
  } | null;
  visibility: string;
};

type RepositoryOwnerResponse = {
  repositories?: Connection<RepositoryResponse>;
  repository?: RepositoryResponse;
};

/** @internal */
export type OrganizationResponse = {
  membersWithRole?: Connection<GithubUser>;
  team?: GithubTeamResponse;
  teams?: Connection<GithubTeamResponse>;
  repositories?: Connection<RepositoryResponse>;
};

/** @internal */
export type UserResponse = {
  organizations?: Connection<GithubOrg>;
};

/** @internal */
export type QueryResponse = {
  organization?: OrganizationResponse;
  repositoryOwner?: RepositoryOwnerResponse;
  user?: UserResponse;
};

// === Transformer context and types ===

/**
 * Context passed to Transformers
 *
 * @public
 */
export interface TransformerContext {
  client: typeof graphql;
  query: string;
  org: string;
}

/**
 * Transformer for GitHub users to an Entity
 *
 * @public
 */
export type UserTransformer = (
  item: GithubUser,
  ctx: TransformerContext,
) => Promise<Entity | undefined>;

/**
 * Transformer for GitHub Team to an Entity
 *
 * @public
 */
export type TeamTransformer = (
  item: GithubTeam,
  ctx: TransformerContext,
) => Promise<Entity | undefined>;

// === Narrow logger capability ===

/**
 * Narrow logger capability required by GitHub ingestion helpers.
 *
 * Helpers that only emit warnings or errors accept this interface rather than
 * the full LoggerService, making their logging dependency explicit and
 * preventing them from being wired into broader logging surfaces.
 *
 * @internal
 */
export type GithubIngestionLogger = Pick<LoggerService, 'warn' | 'error'>;
