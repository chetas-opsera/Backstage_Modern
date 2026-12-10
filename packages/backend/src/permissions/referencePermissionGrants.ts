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
 * Typed, immutable grant configuration for the production reference permission
 * policy. Grants are keyed by exact permission name. The source of truth for the
 * approved matrix is docs/modernization/g5-production-security-matrix.md.
 */

/**
 * Metadata describing the conditional decision to return for a resource
 * permission when a user's task-ownership must be verified.
 */
export interface TaskOwnerGrant {
  /** Plugin that owns the resource and will evaluate the condition. */
  readonly pluginId: string;
  /** Resource type registered by the plugin for condition evaluation. */
  readonly resourceType: string;
  /** Permission rule name that the plugin will use to check ownership. */
  readonly rule: string;
}

/**
 * Set of permission names that unconditionally ALLOW when the requesting
 * principal has a resolved authenticated identity.
 *
 * These are non-resource or broad-read permissions for which ownership-based
 * filtering is not required.
 */
export const ALLOW_GRANT_NAMES: ReadonlySet<string> = new Set([
  'catalog.entity.read',
  'catalog.entity.validate',
  'catalog.location.read',
  'catalog.location.analyze',
  'scaffolder.task.create',
  'scaffolder.template.dry-run',
  'scaffolder.template.parameter.read',
  'scaffolder.template.step.read',
]);

/**
 * Map of permission names whose decisions are CONDITIONAL, keyed by permission
 * name. Each entry describes the plugin ID, resource type, and rule that the
 * permission backend will use when resolving the condition against a resource.
 *
 * The `createdBy` parameter is populated at handle time from the requesting
 * user's entity ref so that only owned resources are accessible.
 */
export const TASK_OWNER_CONDITIONAL_GRANTS: ReadonlyMap<string, TaskOwnerGrant> =
  new Map([
    [
      'scaffolder.task.read',
      {
        pluginId: 'scaffolder',
        resourceType: 'scaffolder-task',
        rule: 'IS_TASK_OWNER',
      },
    ],
    [
      'scaffolder.task.cancel',
      {
        pluginId: 'scaffolder',
        resourceType: 'scaffolder-task',
        rule: 'IS_TASK_OWNER',
      },
    ],
  ]);
