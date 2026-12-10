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

import { mockCredentials, mockServices } from '@backstage/backend-test-utils';
import { catalogServiceMock } from '@backstage/plugin-catalog-node/testUtils';
import { AuthorizeResult } from '@backstage/plugin-permission-common';
import { createAuthorizeTemplate } from './templateAuthorization';

const baseTemplate = {
  apiVersion: 'scaffolder.backstage.io/v1beta3',
  kind: 'Template',
  metadata: {
    name: 'test-template',
    namespace: 'default',
  },
  spec: {
    type: 'service',
    steps: [
      {
        id: 'step-1',
        action: 'debug:log',
        name: 'Log step',
        'backstage:permissions': { tags: ['step-tag'] },
      },
    ],
    parameters: [
      {
        type: 'object',
        properties: { name: { type: 'string' } },
        'backstage:permissions': { tags: ['param-tag'] },
      },
    ],
    output: {},
  },
};

describe('createAuthorizeTemplate', () => {
  const credentials = mockCredentials.user();

  it('returns the template unchanged when permissions service is absent', async () => {
    const catalog = catalogServiceMock({ entities: [baseTemplate] });
    const isTemplateAuthorized = jest.fn().mockReturnValue(true);

    const authorizeTemplate = createAuthorizeTemplate({
      catalog,
      permissions: undefined,
      isTemplateAuthorized,
    });

    const result = await authorizeTemplate(
      { kind: 'Template', namespace: 'default', name: 'test-template' },
      credentials,
    );

    expect(result.metadata.name).toBe('test-template');
    expect(isTemplateAuthorized).not.toHaveBeenCalled();
  });

  it('throws InputError for unsupported template apiVersion', async () => {
    const badTemplate = { ...baseTemplate, apiVersion: 'unsupported/v1' };
    const catalog = catalogServiceMock({ entities: [badTemplate] });
    const permissions = mockServices.permissions();
    const isTemplateAuthorized = jest.fn().mockReturnValue(true);

    const authorizeTemplate = createAuthorizeTemplate({
      catalog,
      permissions,
      isTemplateAuthorized,
    });

    await expect(
      authorizeTemplate(
        { kind: 'Template', namespace: 'default', name: 'test-template' },
        credentials,
      ),
    ).rejects.toThrow('Unsupported apiVersion');
  });

  it('filters hidden parameters when parameter decision denies', async () => {
    const catalog = catalogServiceMock({ entities: [baseTemplate] });
    const permissions = mockServices.permissions.mock({
      authorizeConditional: async () => [
        { result: AuthorizeResult.DENY },
        { result: AuthorizeResult.ALLOW },
      ],
    });
    const isTemplateAuthorized = jest.fn((decision: any) => {
      return decision.result === AuthorizeResult.ALLOW;
    });

    const authorizeTemplate = createAuthorizeTemplate({
      catalog,
      permissions,
      isTemplateAuthorized,
    });

    const result = await authorizeTemplate(
      { kind: 'Template', namespace: 'default', name: 'test-template' },
      credentials,
    );

    expect(result.spec.parameters).toEqual([]);
    expect(result.spec.steps).toHaveLength(1);
  });

  it('filters hidden steps when step decision denies', async () => {
    const catalog = catalogServiceMock({ entities: [baseTemplate] });
    const permissions = mockServices.permissions.mock({
      authorizeConditional: async () => [
        { result: AuthorizeResult.ALLOW },
        { result: AuthorizeResult.DENY },
      ],
    });
    const isTemplateAuthorized = jest.fn((decision: any) => {
      return decision.result === AuthorizeResult.ALLOW;
    });

    const authorizeTemplate = createAuthorizeTemplate({
      catalog,
      permissions,
      isTemplateAuthorized,
    });

    const result = await authorizeTemplate(
      { kind: 'Template', namespace: 'default', name: 'test-template' },
      credentials,
    );

    expect(result.spec.parameters).toHaveLength(1);
    expect(result.spec.steps).toEqual([]);
  });

  it('sets parameters to undefined when single parameter object is denied', async () => {
    const templateWithSingleParam = {
      ...baseTemplate,
      spec: {
        ...baseTemplate.spec,
        parameters: {
          type: 'object',
          properties: { name: { type: 'string' } },
          'backstage:permissions': { tags: ['param-tag'] },
        },
      },
    };
    const catalog = catalogServiceMock({ entities: [templateWithSingleParam] });
    const permissions = mockServices.permissions.mock({
      authorizeConditional: async () => [
        { result: AuthorizeResult.DENY },
        { result: AuthorizeResult.ALLOW },
      ],
    });
    const isTemplateAuthorized = jest.fn((decision: any) => {
      return decision.result === AuthorizeResult.ALLOW;
    });

    const authorizeTemplate = createAuthorizeTemplate({
      catalog,
      permissions,
      isTemplateAuthorized,
    });

    const result = await authorizeTemplate(
      { kind: 'Template', namespace: 'default', name: 'test-template' },
      credentials,
    );

    expect(result.spec.parameters).toBeUndefined();
  });
});
