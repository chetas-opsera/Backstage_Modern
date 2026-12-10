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

import { SerializedTask, SerializedTaskEvent } from '@backstage/plugin-scaffolder-node';
import { TaskSpec } from '@backstage/plugin-scaffolder-common';
import {
  AuthorizeResult,
  ConditionalPolicyDecision,
} from '@backstage/plugin-permission-common';

/** A synthetic task owned by 'user:default/requester'. */
export const FIXTURE_TASK_ID = 'fixture-task-id';
export const FIXTURE_SECRET_VALUE = 'super-secret-token';
export const FIXTURE_SECRET_KEY = 'NPM_TOKEN';

/** A synthetic task with an owner credential for ownership-filter tests. */
export const fixtureTask: SerializedTask = {
  id: FIXTURE_TASK_ID,
  spec: {
    apiVersion: 'scaffolder.backstage.io/v1beta3',
    steps: [],
    parameters: {},
    output: {},
  } as TaskSpec,
  status: 'open',
  createdAt: '2026-08-19T12:00:00.000Z',
  createdBy: 'user:default/requester',
};

/** A completed task with an internal secrets field that must not appear in responses. */
export const fixtureCompletedTask: SerializedTask = {
  id: 'completed-task-id',
  spec: {
    apiVersion: 'scaffolder.backstage.io/v1beta3',
    steps: [],
    parameters: {},
    output: {},
  } as TaskSpec,
  status: 'completed',
  createdAt: '2026-08-19T12:00:00.000Z',
  lastHeartbeatAt: '2026-08-19T12:01:00.000Z',
  createdBy: 'user:default/requester',
  secrets: {
    [FIXTURE_SECRET_KEY]: FIXTURE_SECRET_VALUE,
    __initiatorCredentials: '{"$$type":"BackstageCredentials","token":"token"}',
  },
};

/** A task that has internal state that must not appear in responses. */
export const fixtureTaskWithInternalState: SerializedTask = {
  id: 'state-task-id',
  spec: {
    apiVersion: 'scaffolder.backstage.io/v1beta3',
    steps: [],
    parameters: {},
    output: {},
  } as TaskSpec,
  status: 'completed',
  createdAt: '2026-08-19T12:00:00.000Z',
  createdBy: 'user:default/requester',
  state: {
    checkpoints: {
      'checkpoint-secret-key': {
        value: 'checkpoint-secret-value',
      },
    },
  },
};

/** A synthetic template entity with a secrets schema. */
export const fixtureTemplateWithSecrets = {
  apiVersion: 'scaffolder.backstage.io/v1beta3' as const,
  kind: 'Template' as const,
  metadata: {
    name: 'fixture-template',
    namespace: 'default',
    description: 'Fixture template with secrets',
    annotations: {
      'backstage.io/managed-by-location': 'url:https://dev.azure.com',
    },
  },
  spec: {
    owner: 'team@example.com',
    type: 'service',
    parameters: [
      {
        type: 'object' as const,
        required: ['name'],
        properties: {
          name: { type: 'string' as const, description: 'Name' },
        },
      },
    ],
    steps: [
      {
        id: 'step-1',
        name: 'First step',
        action: 'debug:log',
        input: { message: 'hello' },
      },
    ],
    output: {},
    secrets: {
      schema: {
        type: 'object',
        required: [FIXTURE_SECRET_KEY],
        properties: {
          [FIXTURE_SECRET_KEY]: { type: 'string' },
        },
      },
    },
  },
};

/** A minimal template entity without a secrets schema. */
export const fixtureTemplate = {
  apiVersion: 'scaffolder.backstage.io/v1beta3' as const,
  kind: 'Template' as const,
  metadata: {
    name: 'fixture-template',
    namespace: 'default',
    description: 'Fixture template',
    annotations: {
      'backstage.io/managed-by-location': 'url:https://dev.azure.com',
    },
  },
  spec: {
    owner: 'team@example.com',
    type: 'service',
    parameters: [
      {
        type: 'object' as const,
        required: ['name'],
        properties: {
          name: { type: 'string' as const, description: 'Name' },
        },
      },
    ],
    steps: [
      {
        id: 'step-1',
        name: 'First step',
        action: 'debug:log',
        input: { message: 'hello' },
      },
    ],
    output: {},
  },
};

/** A synthetic event sequence: a log event followed by a completion event. */
export const fixtureEventSequence: SerializedTaskEvent[] = [
  {
    id: 0,
    taskId: FIXTURE_TASK_ID,
    type: 'log',
    createdAt: '2026-08-19T12:00:00.000Z',
    body: { message: 'Starting task' },
  },
  {
    id: 1,
    taskId: FIXTURE_TASK_ID,
    type: 'completion',
    createdAt: '2026-08-19T12:01:00.000Z',
    body: { message: 'Task completed', status: 'completed' },
  },
];

/** A conditional permission decision that allows only a specific task id. */
export function taskOwnerCondition(taskId: string): ConditionalPolicyDecision {
  return {
    result: AuthorizeResult.CONDITIONAL,
    pluginId: 'scaffolder',
    resourceType: 'scaffolder-task',
    conditions: {
      rule: 'IS_TASK_OWNER',
      resourceType: 'scaffolder-task',
      params: { createdBy: ['user:default/requester'] },
    },
  };
}

/** A DENY permission decision. */
export const fixturePermissionDeny = {
  result: AuthorizeResult.DENY as const,
};

/** An ALLOW permission decision. */
export const fixturePermissionAllow = {
  result: AuthorizeResult.ALLOW as const,
};
