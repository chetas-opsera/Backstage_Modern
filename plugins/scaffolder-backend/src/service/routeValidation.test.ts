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

import { ValidatorResult } from 'jsonschema';
import { TemplateEntityV1beta3 } from '@backstage/plugin-scaffolder-common';
import {
  formatSecretsValidationErrors,
  validateParameterSteps,
  validateSecrets,
} from './routeValidation';

function makeTemplate(overrides?: Partial<TemplateEntityV1beta3['spec']>): TemplateEntityV1beta3 {
  return {
    apiVersion: 'scaffolder.backstage.io/v1beta3',
    kind: 'Template',
    metadata: { name: 'test', namespace: 'default' },
    spec: {
      steps: [],
      output: {},
      ...overrides,
    },
  };
}

describe('formatSecretsValidationErrors', () => {
  it('formats required errors with the secret name', () => {
    const result = {
      errors: [
        {
          name: 'required',
          property: 'instance',
          argument: 'mySecret',
          message: 'is required',
          instance: { mySecret: 'value' },
          schema: {},
          path: [],
          stack: '',
        },
      ],
    } as unknown as ValidatorResult;

    const formatted = formatSecretsValidationErrors(result);
    expect(formatted).toHaveLength(1);
    expect(formatted[0].message).toBe('secrets.mySecret is required');
    expect(formatted[0].property).toBe('secrets');
    expect(formatted[0].instance).toEqual({});
  });

  it('formats non-required errors with property path', () => {
    const result = {
      errors: [
        {
          name: 'type',
          property: 'instance.mySecret',
          argument: 'string',
          message: 'is not of a type(s) string',
          instance: 'not-a-string-but-rendered-as-one',
          schema: {},
          path: ['mySecret'],
          stack: '',
        },
      ],
    } as unknown as ValidatorResult;

    const formatted = formatSecretsValidationErrors(result);
    expect(formatted).toHaveLength(1);
    expect(formatted[0].message).toBe('secrets.mySecret is not of a type(s) string');
    expect(formatted[0].property).toBe('secrets.mySecret');
    expect(formatted[0].instance).toEqual({});
  });

  it('redacts the secret instance value', () => {
    const result = {
      errors: [
        {
          name: 'required',
          property: 'instance',
          argument: 'token',
          message: 'is required',
          instance: { token: 'super-secret-value' },
          schema: {},
          path: [],
          stack: '',
        },
      ],
    } as unknown as ValidatorResult;

    const formatted = formatSecretsValidationErrors(result);
    expect(formatted[0].instance).toEqual({});
    expect(JSON.stringify(formatted)).not.toContain('super-secret-value');
  });
});

describe('validateSecrets', () => {
  it('returns true when no secrets schema is defined', async () => {
    const template = makeTemplate();
    const res = { status: jest.fn().mockReturnThis(), json: jest.fn() } as any;
    const result = await validateSecrets({ template, secrets: {}, res });
    expect(result).toBe(true);
    expect(res.status).not.toHaveBeenCalled();
  });

  it('returns true when secrets pass the schema', async () => {
    const template = makeTemplate({
      secrets: {
        schema: {
          type: 'object',
          required: ['token'],
          properties: { token: { type: 'string' } },
        },
      } as any,
    });
    const res = { status: jest.fn().mockReturnThis(), json: jest.fn() } as any;
    const result = await validateSecrets({
      template,
      secrets: { token: 'abc123' },
      res,
    });
    expect(result).toBe(true);
  });

  it('returns false and writes 400 when secrets fail the schema', async () => {
    const template = makeTemplate({
      secrets: {
        schema: {
          type: 'object',
          required: ['token'],
          properties: { token: { type: 'string' } },
        },
      } as any,
    });
    const res = { status: jest.fn().mockReturnThis(), json: jest.fn() } as any;
    const auditorEvent = { fail: jest.fn() } as any;
    const result = await validateSecrets({
      template,
      secrets: {},
      res,
      auditorEvent,
    });
    expect(result).toBe(false);
    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ errors: expect.any(Array) }),
    );
    expect(auditorEvent.fail).toHaveBeenCalled();
  });

  it('does not include secret values in validation error response', async () => {
    const template = makeTemplate({
      secrets: {
        schema: {
          type: 'object',
          required: ['token'],
          properties: { token: { type: 'number' } },
        },
      } as any,
    });
    const res = { status: jest.fn().mockReturnThis(), json: jest.fn() } as any;
    await validateSecrets({
      template,
      secrets: { token: 'this-should-be-redacted' },
      res,
    });
    const responseBody = res.json.mock.calls[0][0];
    expect(JSON.stringify(responseBody)).not.toContain('this-should-be-redacted');
  });
});

describe('validateParameterSteps', () => {
  it('returns empty values when no parameters are defined', () => {
    const template = makeTemplate();
    const result = validateParameterSteps(template, {});
    expect(result.result).toBeUndefined();
    expect(result.values).toEqual({});
  });

  it('returns valid values when all required fields are present', () => {
    const template = makeTemplate({
      parameters: [
        {
          type: 'object',
          required: ['name'],
          properties: { name: { type: 'string' } },
        },
      ],
    });
    const result = validateParameterSteps(template, { name: 'test' });
    expect(result.result).toBeUndefined();
    expect(result.values).toMatchObject({ name: 'test' });
  });

  it('returns a validation result when required field is missing', () => {
    const template = makeTemplate({
      parameters: [
        {
          type: 'object',
          required: ['name'],
          properties: { name: { type: 'string' } },
        },
      ],
    });
    const result = validateParameterSteps(template, {});
    expect(result.result).toBeDefined();
    expect(result.result!.valid).toBe(false);
  });

  it('filters out values belonging to hidden steps', () => {
    const template = makeTemplate({
      parameters: [
        {
          type: 'object',
          properties: { visible: { type: 'string' } },
          when: true,
        },
        {
          type: 'object',
          properties: { hidden: { type: 'string' } },
          when: false,
        },
      ],
    });
    const result = validateParameterSteps(template, {
      visible: 'yes',
      hidden: 'shouldBeRemoved',
    });
    expect(result.result).toBeUndefined();
    expect(result.values).toHaveProperty('visible', 'yes');
    expect(result.values).not.toHaveProperty('hidden');
  });
});
