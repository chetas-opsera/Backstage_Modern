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

import { JsonObject } from '@backstage/types';

/**
 * Narrow diagnostics contract for GitHub query and ingestion paths.
 *
 * Callers on the organization, user, team, and repository ingestion paths
 * depend only on this interface instead of the full LoggerService, reducing
 * the fan-in on the generic logging surface.
 *
 * @internal
 */
export interface GithubIngestionDiagnostics {
  /**
   * Emit a warning-level diagnostic event.
   *
   * Preserves the same call sites and message text as the previous
   * LoggerService.warn() calls in the GitHub throttling path.
   */
  warn(message: string, meta?: JsonObject): void;
}

/**
 * Narrow warn-only diagnostics contract for the batched team-membership path.
 *
 * BatchedTeamMemberResolver only emits warnings; it does not throw on behalf
 * of its callers. This interface prevents the team-membership path from
 * accidentally depending on error-producing helpers.
 *
 * @internal
 */
export interface TeamMembershipDiagnostics {
  /**
   * Emit a warning-level diagnostic event.
   *
   * Preserves the existing warn call sites in BatchedTeamMemberResolver for
   * missing teams and partial GraphQL errors.
   */
  warn(message: string, meta?: JsonObject): void;
}
