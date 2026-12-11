/*
 * Copyright 2024 The Backstage Authors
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
import { catalogServiceMock } from '@backstage/plugin-catalog-node/testUtils';
import { TaskBroker } from '@backstage/plugin-scaffolder-node';
import {
  ActionRegistryContext,
  ActionRouteContext,
  AutocompleteRouteContext,
  DryRunRouteContext,
  TaskRouteContext,
  TemplateRouteContext,
} from '../routeGroupContexts';

/**
 * Returns a typed mock {@link ActionRouteContext} suitable for use in
 * route-group unit tests. The caller may override individual fields.
 *
 * @internal
 */
export function mockActionRouteContext(
  overrides?: Partial<ActionRouteContext>,
): ActionRouteContext & { actionRegistry: jest.Mocked<ActionRegistryContext> } {
  const actionRegistry: jest.Mocked<ActionRegistryContext> =
    overrides?.actionRegistry ?? {
      list: jest.fn().mockResolvedValue(new Map()),
    };
  return {
    actionRegistry,
    httpAuth: overrides?.httpAuth ?? mockServices.httpAuth(),
    auditor: overrides?.auditor ?? mockServices.auditor.mock(),
  };
}

/**
 * Returns a typed mock {@link TemplateRouteContext} suitable for use in
 * route-group unit tests. The caller may override individual fields.
 *
 * @internal
 */
export function mockTemplateRouteContext(
  overrides?: Partial<TemplateRouteContext>,
): TemplateRouteContext {
  return {
    catalog: overrides?.catalog ?? catalogServiceMock(),
    httpAuth: overrides?.httpAuth ?? mockServices.httpAuth(),
    auditor: overrides?.auditor ?? mockServices.auditor.mock(),
    permissions: overrides?.permissions ?? mockServices.permissions(),
    auth: overrides?.auth ?? mockServices.auth(),
  };
}

/**
 * Returns a typed mock {@link TaskRouteContext} suitable for use in
 * route-group unit tests. The caller may override individual fields.
 *
 * @internal
 */
export function mockTaskRouteContext(
  overrides?: Partial<TaskRouteContext> & {
    taskBroker?: jest.Mocked<TaskBroker>;
  },
): TaskRouteContext & { taskBroker: jest.Mocked<TaskBroker> } {
  const taskBroker: jest.Mocked<TaskBroker> = overrides?.taskBroker ?? {
    claim: jest.fn(),
    cancel: jest.fn(),
    retry: jest.fn(),
    dispatch: jest.fn(),
    get: jest.fn(),
    list: jest.fn(),
    event$: jest.fn(),
    vacuumTasks: jest.fn(),
    recoverTasks: jest.fn(),
  };
  return {
    taskBroker,
    httpAuth: overrides?.httpAuth ?? mockServices.httpAuth(),
    auth: overrides?.auth ?? mockServices.auth(),
    catalog: overrides?.catalog ?? catalogServiceMock(),
    auditor: overrides?.auditor ?? mockServices.auditor.mock(),
    permissions: overrides?.permissions ?? mockServices.permissions(),
    logger: overrides?.logger ?? mockServices.logger.mock(),
  };
}

/**
 * Returns a typed mock {@link DryRunRouteContext} suitable for use in
 * route-group unit tests. The caller may override individual fields.
 *
 * @internal
 */
export function mockDryRunRouteContext(
  overrides?: Partial<DryRunRouteContext>,
): DryRunRouteContext {
  return {
    dryRunner: overrides?.dryRunner ?? jest.fn().mockResolvedValue({}),
    httpAuth: overrides?.httpAuth ?? mockServices.httpAuth(),
    auth: overrides?.auth ?? mockServices.auth(),
    catalog: overrides?.catalog ?? catalogServiceMock(),
    auditor: overrides?.auditor ?? mockServices.auditor.mock(),
    permissions: overrides?.permissions ?? mockServices.permissions(),
    logger: overrides?.logger ?? mockServices.logger.mock(),
  };
}

/**
 * Returns a typed mock {@link AutocompleteRouteContext} suitable for use in
 * route-group unit tests. The caller may override individual fields.
 *
 * @internal
 */
export function mockAutocompleteRouteContext(
  overrides?: Partial<AutocompleteRouteContext>,
): AutocompleteRouteContext {
  return {
    autocompleteHandlers: overrides?.autocompleteHandlers ?? {},
  };
}
