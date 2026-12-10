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
 * Fixture data mirroring the G5 production security matrix defined in
 * docs/modernization/g5-production-security-matrix.md. Used by table-driven
 * unit tests for ReferencePermissionPolicy.
 */

/** Entity ref for the test user used in fixture-driven assertions. */
export const FIXTURE_USER_ENTITY_REF = 'user:default/test-user';

/** Fixture entry for a permission that must unconditionally ALLOW. */
export interface AllowGrantFixture {
  readonly permissionName: string;
  readonly expectedResult: 'ALLOW';
}

/** Fixture entry for a permission that must return a CONDITIONAL decision. */
export interface ConditionalGrantFixture {
  readonly permissionName: string;
  readonly expectedResult: 'CONDITIONAL';
  readonly pluginId: string;
  readonly resourceType: string;
  readonly rule: string;
}

/** All approved ALLOW grants from the production security matrix. */
export const APPROVED_ALLOW_GRANTS: readonly AllowGrantFixture[] = [
  { permissionName: 'catalog.entity.read', expectedResult: 'ALLOW' },
  { permissionName: 'catalog.entity.validate', expectedResult: 'ALLOW' },
  { permissionName: 'catalog.location.read', expectedResult: 'ALLOW' },
  { permissionName: 'catalog.location.analyze', expectedResult: 'ALLOW' },
  { permissionName: 'scaffolder.task.create', expectedResult: 'ALLOW' },
  { permissionName: 'scaffolder.template.dry-run', expectedResult: 'ALLOW' },
  {
    permissionName: 'scaffolder.template.parameter.read',
    expectedResult: 'ALLOW',
  },
  {
    permissionName: 'scaffolder.template.step.read',
    expectedResult: 'ALLOW',
  },
];

/** All approved CONDITIONAL grants from the production security matrix. */
export const APPROVED_CONDITIONAL_GRANTS: readonly ConditionalGrantFixture[] =
  [
    {
      permissionName: 'scaffolder.task.read',
      expectedResult: 'CONDITIONAL',
      pluginId: 'scaffolder',
      resourceType: 'scaffolder-task',
      rule: 'IS_TASK_OWNER',
    },
    {
      permissionName: 'scaffolder.task.cancel',
      expectedResult: 'CONDITIONAL',
      pluginId: 'scaffolder',
      resourceType: 'scaffolder-task',
      rule: 'IS_TASK_OWNER',
    },
  ];

/** Permission names that must return DENY when requested by an authenticated user. */
export const DENIED_PERMISSION_NAMES: readonly string[] = [
  'catalog.entity.create',
  'catalog.entity.delete',
  'catalog.entity.refresh',
  'catalog.location.create',
  'catalog.location.delete',
  'catalog.ingestion.read',
  'catalog.ingestion.manage',
  'scaffolder.action.execute',
  'scaffolder.template.management',
  'unknown.unlisted.permission',
];
