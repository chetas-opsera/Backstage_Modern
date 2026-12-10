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

/**
 * A fully-specified template with two parameter steps (one with a title,
 * one without), presentation metadata, ui:options, and form decorators.
 * Used as the baseline characterization fixture.
 */
export const baselineTemplate: TemplateEntityV1beta3 = {
  apiVersion: 'scaffolder.backstage.io/v1beta3',
  kind: 'Template',
  metadata: {
    name: 'example',
    namespace: 'default',
    title: 'Example Template',
    description: 'An example template for testing',
    annotations: {
      'backstage.io/managed-by-location': 'url:https://example.com',
    },
  },
  spec: {
    owner: 'team@example.com',
    type: 'service',
    steps: [],
    parameters: [
      {
        title: 'Step One',
        type: 'object',
        required: ['repoUrl'],
        properties: {
          repoUrl: {
            type: 'string',
            description: 'The repository URL',
          },
        },
      },
      {
        type: 'object',
        required: ['name'],
        properties: {
          name: {
            type: 'string',
            description: 'The name of the new component',
          },
        },
      },
    ],
  },
};

/**
 * A template with no parameters and no presentation metadata. Tests the
 * edge case where spec.parameters is absent or empty.
 */
export const templateWithNoParameters: TemplateEntityV1beta3 = {
  apiVersion: 'scaffolder.backstage.io/v1beta3',
  kind: 'Template',
  metadata: {
    name: 'no-params',
    namespace: 'default',
    title: 'No Parameters Template',
    annotations: {},
  },
  spec: {
    owner: 'team@example.com',
    type: 'service',
    steps: [],
  },
};

/**
 * A template with presentation metadata and ui:options at the metadata level.
 */
export const templateWithPresentation: TemplateEntityV1beta3 = {
  apiVersion: 'scaffolder.backstage.io/v1beta3',
  kind: 'Template',
  metadata: {
    name: 'with-presentation',
    namespace: 'default',
    title: 'Template with Presentation',
    description: 'Has presentation options',
    annotations: {},
  },
  spec: {
    owner: 'team@example.com',
    type: 'service',
    steps: [],
    presentation: {
      buttonLabels: {
        createButtonText: 'Deploy',
      },
    },
    parameters: [
      {
        title: 'Configure',
        type: 'object',
        properties: {
          env: { type: 'string' },
        },
      },
    ],
  },
};

/**
 * A template with conditional steps. The first step is always visible.
 * The second step has a string when condition. The third step has a boolean
 * false condition and should be excluded from the response.
 */
export const templateWithConditionalSteps: TemplateEntityV1beta3 = {
  apiVersion: 'scaffolder.backstage.io/v1beta3',
  kind: 'Template',
  metadata: {
    name: 'conditional',
    namespace: 'default',
    title: 'Conditional Steps Template',
    annotations: {},
  },
  spec: {
    owner: 'team@example.com',
    type: 'service',
    steps: [],
    parameters: [
      {
        title: 'Base Step',
        type: 'object',
        required: ['provider'],
        properties: {
          provider: { type: 'string' },
        },
      },
      {
        title: 'AWS Step',
        type: 'object',
        when: "${{ parameters.provider === 'AWS' }}",
        required: ['awsRegion'],
        properties: {
          awsRegion: { type: 'string' },
        },
      },
      {
        title: 'Hidden Step',
        type: 'object',
        when: false,
        required: ['secret'],
        properties: {
          secret: { type: 'string' },
        },
      },
    ],
  },
};

/**
 * A template whose first parameter step has no title, so the response should
 * use the default fallback title 'Please enter the following information'.
 */
export const templateWithDefaultTitle: TemplateEntityV1beta3 = {
  apiVersion: 'scaffolder.backstage.io/v1beta3',
  kind: 'Template',
  metadata: {
    name: 'default-title',
    namespace: 'default',
    title: 'Default Title Template',
    annotations: {},
  },
  spec: {
    owner: 'team@example.com',
    type: 'service',
    steps: [],
    parameters: [
      {
        type: 'object',
        properties: {
          value: { type: 'string' },
        },
      },
    ],
  },
};

/**
 * A template with the EXPERIMENTAL_formDecorators field set but
 * spec.formDecorators absent, to test the fallback behavior.
 */
export const templateWithExperimentalDecorator: TemplateEntityV1beta3 = {
  apiVersion: 'scaffolder.backstage.io/v1beta3',
  kind: 'Template',
  metadata: {
    name: 'experimental-decorator',
    namespace: 'default',
    title: 'Experimental Decorator Template',
    annotations: {},
  },
  spec: {
    owner: 'team@example.com',
    type: 'service',
    steps: [],
    parameters: [
      {
        title: 'Configure',
        type: 'object',
        properties: {
          name: { type: 'string' },
        },
      },
    ],
    EXPERIMENTAL_formDecorators: [
      {
        id: 'my-decorator',
      },
    ],
  },
};

/**
 * Expected response body for the baseline template, with both ALLOW
 * authorization decisions so all parameters are visible.
 */
export const baselineExpectedResponse = {
  title: 'Example Template',
  description: 'An example template for testing',
  steps: [
    {
      title: 'Step One',
      description: undefined,
      schema: {
        title: 'Step One',
        type: 'object',
        required: ['repoUrl'],
        properties: {
          repoUrl: {
            type: 'string',
            description: 'The repository URL',
          },
        },
      },
    },
    {
      title: 'Please enter the following information',
      description: undefined,
      schema: {
        type: 'object',
        required: ['name'],
        properties: {
          name: {
            type: 'string',
            description: 'The name of the new component',
          },
        },
      },
    },
  ],
};
