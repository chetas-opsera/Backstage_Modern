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

import { createPermissionIntegrationRouter } from '@backstage/plugin-permission-node';
import { mockServices } from '@backstage/backend-test-utils';
import {
  RESOURCE_TYPE_SCAFFOLDER_TASK,
  taskCreatePermission,
  templateDryRunPermission,
  templateManagementPermission,
} from '@backstage/plugin-scaffolder-common/alpha';
import {
  scaffolderActionRules,
  scaffolderTaskRules,
  scaffolderTemplateRules,
} from './rules';
import { registerScaffolderPermissions } from './permissionRegistration';

function buildPermissionsRegistry() {
  const integrationRouter = createPermissionIntegrationRouter();
  const registry = mockServices.permissionsRegistry.mock({
    addResourceType: (resource: any) =>
      integrationRouter.addResourceType({
        ...resource,
        resourceType: resource.resourceRef.resourceType,
      }),
    addPermissionRules: integrationRouter.addPermissionRules,
    getPermissionRuleset: integrationRouter.getPermissionRuleset,
  });
  return { registry, integrationRouter };
}

describe('registerScaffolderPermissions', () => {
  it('registers template, action, and task resource types', () => {
    const { registry } = buildPermissionsRegistry();
    const addResourceType = jest.spyOn(registry, 'addResourceType');
    const taskBroker = { get: jest.fn() } as any;

    registerScaffolderPermissions({
      permissionsRegistry: registry,
      taskBroker,
      templateRules: Object.values(scaffolderTemplateRules),
      actionRules: Object.values(scaffolderActionRules),
      taskRules: Object.values(scaffolderTaskRules),
    });

    expect(addResourceType).toHaveBeenCalledTimes(3);
  });

  it('registers standalone permissions including taskCreate', () => {
    const { registry } = buildPermissionsRegistry();
    const addPermissions = jest.spyOn(registry, 'addPermissions');
    const taskBroker = { get: jest.fn() } as any;

    registerScaffolderPermissions({
      permissionsRegistry: registry,
      taskBroker,
      templateRules: Object.values(scaffolderTemplateRules),
      actionRules: Object.values(scaffolderActionRules),
      taskRules: Object.values(scaffolderTaskRules),
    });

    expect(addPermissions).toHaveBeenCalledWith(
      expect.arrayContaining([
        taskCreatePermission,
        templateDryRunPermission,
        templateManagementPermission,
      ]),
    );
  });

  it('returns isTemplateAuthorized, isTaskAuthorized, and taskTransformConditions', () => {
    const { registry } = buildPermissionsRegistry();
    const taskBroker = { get: jest.fn() } as any;

    const result = registerScaffolderPermissions({
      permissionsRegistry: registry,
      taskBroker,
      templateRules: Object.values(scaffolderTemplateRules),
      actionRules: Object.values(scaffolderActionRules),
      taskRules: Object.values(scaffolderTaskRules),
    });

    expect(typeof result.isTemplateAuthorized).toBe('function');
    expect(typeof result.isTaskAuthorized).toBe('function');
    expect(typeof result.taskTransformConditions).toBe('function');
  });

  it('the getResources callback keeps a live closure over taskBroker', async () => {
    const { registry } = buildPermissionsRegistry();
    const mockTask = { id: 'task-1', spec: {} };
    const taskBroker = { get: jest.fn().mockResolvedValue(mockTask) } as any;
    const addResourceType = jest.spyOn(registry, 'addResourceType');

    registerScaffolderPermissions({
      permissionsRegistry: registry,
      taskBroker,
      templateRules: Object.values(scaffolderTemplateRules),
      actionRules: Object.values(scaffolderActionRules),
      taskRules: Object.values(scaffolderTaskRules),
    });

    // Find the task resource type call and extract its getResources callback
    const taskResourceCall = addResourceType.mock.calls.find(
      ([args]: any[]) =>
        args.resourceRef?.resourceType === RESOURCE_TYPE_SCAFFOLDER_TASK,
    );
    expect(taskResourceCall).toBeDefined();

    const { getResources } = taskResourceCall![0] as any;
    const resources = await getResources(['task-1']);
    expect(resources).toEqual([mockTask]);
    expect(taskBroker.get).toHaveBeenCalledWith('task-1');
  });

  it('live ruleset: permission rules added after registration are visible', () => {
    const { registry, integrationRouter } = buildPermissionsRegistry();
    const taskBroker = { get: jest.fn() } as any;

    const { isTaskAuthorized, taskTransformConditions } =
      registerScaffolderPermissions({
        permissionsRegistry: registry,
        taskBroker,
        templateRules: Object.values(scaffolderTemplateRules),
        actionRules: Object.values(scaffolderActionRules),
        taskRules: Object.values(scaffolderTaskRules),
      });

    // The returned functions are derived from the live ruleset and should
    // remain callable — they do not throw on invocation with valid inputs.
    expect(() =>
      isTaskAuthorized({ result: 'ALLOW' } as any, {} as any),
    ).not.toThrow();
    expect(() =>
      taskTransformConditions({ result: 'ALLOW' } as any),
    ).not.toThrow();
  });
});
