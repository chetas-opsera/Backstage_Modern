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

import { PermissionsRegistryService } from '@backstage/backend-plugin-api';
import {
  ConditionTransformer,
  createConditionAuthorizer,
  createConditionTransformer,
} from '@backstage/plugin-permission-node';
import {
  scaffolderActionPermissions,
  scaffolderTaskPermissions,
  scaffolderTemplatePermissions,
  taskCreatePermission,
  templateDryRunPermission,
  templateManagementPermission,
} from '@backstage/plugin-scaffolder-common/alpha';
import { TaskBroker, TaskFilters } from '@backstage/plugin-scaffolder-node';
import {
  scaffolderActionPermissionResourceRef,
  scaffolderTaskPermissionResourceRef,
  scaffolderTemplatePermissionResourceRef,
} from '@backstage/plugin-scaffolder-node/alpha';
import { PolicyDecision } from '@backstage/plugin-permission-common';
import {
  ActionPermissionRuleInput,
  TaskPermissionRuleInput,
  TemplatePermissionRuleInput,
} from './permissions';

export interface PermissionRegistrationResult {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  isTemplateAuthorized: (decision: PolicyDecision, resource: any) => boolean;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  isTaskAuthorized: (decision: PolicyDecision, resource: any) => boolean;
  taskTransformConditions: ConditionTransformer<TaskFilters>;
}

/**
 * Registers all scaffolder permission resource types, rules, and standalone
 * permissions with the registry. The getResources callback keeps a live
 * closure over taskBroker so that an injected broker is always used at
 * resolution time. Returns the condition authorizers and transformer derived
 * from the live task ruleset so that permission rules added after router
 * creation remain visible through the returned references.
 */
export function registerScaffolderPermissions(options: {
  permissionsRegistry: PermissionsRegistryService;
  taskBroker: TaskBroker;
  templateRules: TemplatePermissionRuleInput[];
  actionRules: ActionPermissionRuleInput[];
  taskRules: TaskPermissionRuleInput[];
}): PermissionRegistrationResult {
  const { permissionsRegistry, taskBroker, templateRules, actionRules, taskRules } =
    options;

  const isTemplateAuthorized = createConditionAuthorizer(
    Object.values(templateRules),
  );

  const taskRuleset = permissionsRegistry.getPermissionRuleset(
    scaffolderTaskPermissionResourceRef,
  );
  const isTaskAuthorized = createConditionAuthorizer(taskRuleset);
  const taskTransformConditions: ConditionTransformer<TaskFilters> =
    createConditionTransformer(taskRuleset);

  permissionsRegistry.addResourceType({
    resourceRef: scaffolderTemplatePermissionResourceRef,
    permissions: scaffolderTemplatePermissions,
    rules: templateRules,
  });

  permissionsRegistry.addResourceType({
    resourceRef: scaffolderActionPermissionResourceRef,
    permissions: scaffolderActionPermissions,
    rules: actionRules,
  });

  permissionsRegistry.addResourceType({
    resourceRef: scaffolderTaskPermissionResourceRef,
    permissions: scaffolderTaskPermissions,
    rules: taskRules,
    getResources: async resourceRefs => {
      return Promise.all(
        resourceRefs.map(async taskId => {
          return await taskBroker.get(taskId);
        }),
      );
    },
  });

  permissionsRegistry.addPermissions([
    taskCreatePermission,
    templateDryRunPermission,
    templateManagementPermission,
  ]);

  return { isTemplateAuthorized, isTaskAuthorized, taskTransformConditions };
}
