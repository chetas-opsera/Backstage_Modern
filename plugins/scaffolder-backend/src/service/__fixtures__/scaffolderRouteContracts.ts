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
 * Deterministic fixtures for Scaffolder route-contract characterization tests.
 *
 * All identities, secrets, and tokens in this file are synthetic.  No live
 * credentials or personal data are present.
 */

import { TaskSpec } from '@backstage/plugin-scaffolder-common';
import {
  SerializedTask,
  SerializedTaskEvent,
} from '@backstage/plugin-scaffolder-node';

// ---------------------------------------------------------------------------
// Template fixtures
// ---------------------------------------------------------------------------

/**
 * A minimal v1beta3 Template entity with two parameter steps (one restricted)
 * and two action steps (one restricted), plus a secret schema with one
 * required field.  Uses a placeholder annotation so the catalog mock can
 * resolve a base URL.
 */
export const CONTRACT_TEMPLATE = {
  apiVersion: 'scaffolder.backstage.io/v1beta3' as const,
  kind: 'Template' as const,
  metadata: {
    name: 'contract-template',
    namespace: 'default',
    title: 'Contract Template',
    description: 'Deterministic template used for route-contract assertions.',
    annotations: {
      'backstage.io/managed-by-location':
        'url:https://example.com/contract-template.yaml',
    },
  },
  spec: {
    owner: 'team:default/platform',
    type: 'service',
    parameters: [
      {
        title: 'Service details',
        type: 'object',
        required: ['repoName'],
        properties: {
          repoName: {
            type: 'string',
            description: 'Repository name',
          },
        },
      },
      {
        title: 'Restricted step',
        type: 'object',
        'backstage:permissions': { tags: ['restricted-params'] },
        properties: {
          internalNote: {
            type: 'string',
            description: 'Internal field',
          },
        },
      },
    ],
    steps: [
      {
        id: 'log-name',
        name: 'Log repo name',
        action: 'debug:log',
        input: { message: 'Creating ${{ parameters.repoName }}' },
      },
      {
        id: 'restricted-step',
        name: 'Restricted step',
        action: 'debug:log',
        'backstage:permissions': { tags: ['restricted-steps'] },
        input: { message: 'Internal only' },
      },
    ],
    output: {
      text: [{ title: 'Result', content: 'done' }],
    },
  },
};

/**
 * A template with a secrets schema so that secret validation is exercisable.
 */
export const CONTRACT_TEMPLATE_WITH_SECRETS = {
  ...CONTRACT_TEMPLATE,
  metadata: {
    ...CONTRACT_TEMPLATE.metadata,
    name: 'contract-template-secrets',
  },
  spec: {
    ...CONTRACT_TEMPLATE.spec,
    secrets: {
      schema: {
        type: 'object',
        required: ['DEPLOY_TOKEN'],
        properties: {
          DEPLOY_TOKEN: {
            type: 'string',
            description: 'Deployment token (synthetic placeholder)',
          },
        },
      },
    },
  },
};

// ---------------------------------------------------------------------------
// Task fixtures
// ---------------------------------------------------------------------------

/**
 * Minimal TaskSpec used for dispatching characterization tasks.
 */
export const CONTRACT_TASK_SPEC: TaskSpec = {
  apiVersion: 'scaffolder.backstage.io/v1beta3',
  steps: [
    {
      id: 'step-1',
      name: 'Log step',
      action: 'debug:log',
      input: { message: 'contract test' },
    },
  ],
  parameters: { repoName: 'contract-repo' },
  output: {},
  templateInfo: {
    entityRef: 'template:default/contract-template',
    baseUrl: 'https://example.com',
    entity: { metadata: CONTRACT_TEMPLATE.metadata },
  },
  user: { ref: 'user:default/contract-user', entity: undefined },
};

/**
 * A fully-populated SerializedTask that exercises the secret-redaction contract.
 * The `secrets` and `state` fields carry synthetic placeholder values to confirm
 * they are stripped from HTTP responses.
 */
export const CONTRACT_SERIALIZED_TASK: SerializedTask & {
  secrets?: Record<string, string>;
  state?: Record<string, unknown>;
} = {
  id: 'contract-task-id',
  spec: CONTRACT_TASK_SPEC,
  status: 'completed',
  createdAt: '2026-01-01T00:00:00.000Z',
  lastHeartbeatAt: '2026-01-01T00:01:00.000Z',
  createdBy: 'user:default/contract-user',
  secrets: {
    DEPLOY_TOKEN: 'PLACEHOLDER_DO_NOT_USE',
    backstageToken: 'PLACEHOLDER_BACKSTAGE_TOKEN',
    __initiatorCredentials: JSON.stringify({
      $$type: '@backstage/BackstageCredentials',
      principal: { type: 'user', userEntityRef: 'user:default/contract-user' },
    }),
  },
  state: {
    checkpoints: {
      'step-1': { value: 'PLACEHOLDER_CHECKPOINT_VALUE' },
    },
  },
};

// ---------------------------------------------------------------------------
// Action fixture
// ---------------------------------------------------------------------------

/**
 * Shape of an action summary returned by GET /v2/actions.
 */
export const CONTRACT_ACTION_SUMMARY = {
  id: 'debug:log',
  description: 'Logs a message to the task output',
  schema: {
    input: {
      type: 'object',
      properties: {
        message: { type: 'string' },
      },
    },
  },
};

// ---------------------------------------------------------------------------
// Task event fixtures
// ---------------------------------------------------------------------------

/**
 * A synthetic log event.
 */
export const CONTRACT_LOG_EVENT: SerializedTaskEvent = {
  id: 1,
  taskId: 'contract-task-id',
  type: 'log',
  createdAt: '2026-01-01T00:00:01.000Z',
  body: { message: 'contract log event' },
};

/**
 * A synthetic completion event (non-recoverable).
 */
export const CONTRACT_COMPLETION_EVENT: SerializedTaskEvent = {
  id: 2,
  taskId: 'contract-task-id',
  type: 'completion',
  createdAt: '2026-01-01T00:00:02.000Z',
  body: {
    message: 'Task completed successfully',
    output: { text: [{ title: 'Result', content: 'done' }] },
  },
};

// ---------------------------------------------------------------------------
// Autocomplete fixtures
// ---------------------------------------------------------------------------

/**
 * Synthetic autocomplete request body.  The token field is a placeholder.
 */
export const CONTRACT_AUTOCOMPLETE_REQUEST = {
  token: 'PLACEHOLDER_PROVIDER_TOKEN',
  context: { repoName: 'contract-repo' },
};

/**
 * Synthetic autocomplete results.
 */
export const CONTRACT_AUTOCOMPLETE_RESULTS = {
  results: [
    { id: 'option-1', title: 'Option 1' },
    { id: 'option-2', title: 'Option 2' },
  ],
};

// ---------------------------------------------------------------------------
// Dry-run fixture
// ---------------------------------------------------------------------------

/**
 * A complete dry-run request body using CONTRACT_TEMPLATE.  Secrets and tokens
 * are synthetic placeholders.
 */
export const CONTRACT_DRY_RUN_REQUEST = {
  template: CONTRACT_TEMPLATE,
  values: { repoName: 'dry-run-repo' },
  secrets: { DEPLOY_TOKEN: 'PLACEHOLDER_DO_NOT_USE' },
  directoryContents: [],
};
