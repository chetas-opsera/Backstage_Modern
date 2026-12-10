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

import { TemplateEntityV1beta3 } from '@backstage/plugin-scaffolder-common';

/** A minimal valid template for dry-run tests. */
export const validDryRunTemplate: TemplateEntityV1beta3 = {
  apiVersion: 'scaffolder.backstage.io/v1beta3',
  kind: 'Template',
  metadata: {
    name: 'dry-run-test-template',
    namespace: 'default',
    description: 'Template used in dry-run unit tests',
    annotations: {},
  },
  spec: {
    owner: 'test@example.com',
    type: 'service',
    steps: [
      {
        id: 'step-one',
        name: 'Log step',
        action: 'debug:log',
        input: { message: 'hello dry run' },
      },
    ],
    parameters: [
      {
        type: 'object',
        required: ['repoName'],
        properties: {
          repoName: {
            type: 'string',
            description: 'Name of the repository to create',
          },
        },
      },
    ],
    output: { repoName: '${{ parameters.repoName }}' },
  },
};

/** Template with an unsupported apiVersion (must be rejected). */
export const invalidApiVersionTemplate = {
  apiVersion: 'scaffolder.backstage.io/v1alpha1',
  kind: 'Template',
  metadata: {
    name: 'old-template',
    namespace: 'default',
    annotations: {},
  },
  spec: {
    owner: 'test@example.com',
    type: 'service',
    steps: [],
  },
};

/** Template that requires the secret NPM_TOKEN. */
export const templateWithSecrets: TemplateEntityV1beta3 = {
  apiVersion: 'scaffolder.backstage.io/v1beta3',
  kind: 'Template',
  metadata: {
    name: 'secret-template',
    namespace: 'default',
    description: 'Template with required secrets',
    annotations: {},
  },
  spec: {
    owner: 'test@example.com',
    type: 'service',
    steps: [
      {
        id: 'step-one',
        name: 'Log step',
        action: 'debug:log',
        input: { message: 'hello with secrets' },
      },
    ],
    parameters: [],
    secrets: {
      schema: {
        type: 'object',
        required: ['NPM_TOKEN'],
        properties: {
          NPM_TOKEN: { type: 'string' },
        },
      },
    },
    output: {},
  },
};

/** Template with a parameter that has a strict type constraint (for rejection tests). */
export const templateWithStrictParams: TemplateEntityV1beta3 = {
  apiVersion: 'scaffolder.backstage.io/v1beta3',
  kind: 'Template',
  metadata: {
    name: 'strict-param-template',
    namespace: 'default',
    description: 'Template with required parameters',
    annotations: {},
  },
  spec: {
    owner: 'test@example.com',
    type: 'service',
    steps: [
      {
        id: 'step-one',
        name: 'Log step',
        action: 'debug:log',
        input: { message: 'hello' },
      },
    ],
    parameters: [
      {
        type: 'object',
        required: ['projectName'],
        properties: {
          projectName: {
            type: 'string',
            minLength: 3,
          },
        },
      },
    ],
    output: {},
  },
};

/** A sample generated file, encoded as base64. */
export const generatedFileFixture = {
  path: 'README.md',
  base64Content: Buffer.from('# Hello World\n').toString('base64'),
};

/** A directory-content fixture representing a generated file. */
export const directoryContentsFixture = [generatedFileFixture];

/** Placeholder secrets for tests that accept secrets. */
export const placeholderSecrets: Record<string, string> = {
  NPM_TOKEN: 'placeholder-npm-token',
};

/** A traversal path that attempts to escape the working directory. */
export const traversalPath = '../../../etc/passwd';
