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
 * policy. Grants are keyed by exact permission name. Extend this module to add
 * or remove permissions from the production allow list.
 */

/** Metadata for a task-ownership conditional grant. */
export interface TaskOwnerGrant {
  readonly pluginId: string;
  readonly resourceType: string;
  readonly rule: string;
}

/**
 * Set of permission names that unconditionally ALLOW when the requesting
 * principal has a resolved authenticated identity.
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
 * Map of permission names whose decisions are CONDITIONAL, with metadata
 * describing the plugin and rule that evaluates the condition.
 */
export const TASK_OWNER_CONDITIONAL_GRANTS: ReadonlyMap<
  string,
  TaskOwnerGrant
> = new Map([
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
