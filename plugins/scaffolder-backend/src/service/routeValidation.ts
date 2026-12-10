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

import { AuditorServiceEvent } from '@backstage/backend-plugin-api';
import { InputError } from '@backstage/errors';
import { TemplateEntityV1beta3 } from '@backstage/plugin-scaffolder-common';
import { resolveParameterSteps } from '@backstage/plugin-scaffolder-common/alpha';
import { JsonValue } from '@backstage/types';
import express from 'express';
import { validate, ValidatorResult } from 'jsonschema';

/**
 * Formats secrets validation errors into user-facing messages with
 * redacted secret instances.
 */
export function formatSecretsValidationErrors(result: ValidatorResult) {
  return result.errors.map(err => {
    const property = err.property.replace(/^instance/, 'secrets');
    const secretName = err.argument;
    const message =
      err.name === 'required'
        ? `secrets.${secretName} is required`
        : `${property} ${err.message}`;
    return {
      ...err,
      property,
      message,
      instance: {},
    };
  });
}

/**
 * Validates secrets against the template's secrets schema.
 * Returns true if valid or no schema defined; writes a 400 response and
 * returns false otherwise. Secret instances are never included in error
 * responses.
 */
export async function validateSecrets(options: {
  template: TemplateEntityV1beta3;
  secrets: Record<string, unknown>;
  res: express.Response;
  auditorEvent?: AuditorServiceEvent;
}): Promise<boolean> {
  const { template, secrets, res, auditorEvent } = options;
  if (!template.spec.secrets?.schema) {
    return true;
  }

  const result = validate(secrets, template.spec.secrets.schema);
  if (result.valid) {
    return true;
  }

  await auditorEvent?.fail({
    error: new InputError('Secrets validation failed'),
  });

  res.status(400).json({
    errors: formatSecretsValidationErrors(result),
  });
  return false;
}

/**
 * Validates values against the visible parameter steps of a template and
 * returns values with those belonging only to hidden steps removed.
 */
export function validateParameterSteps(
  template: TemplateEntityV1beta3,
  values: Record<string, JsonValue>,
): { result?: ValidatorResult; values: Record<string, JsonValue> } {
  const parameters = [template.spec.parameters ?? []].flat();
  const resolved = resolveParameterSteps(
    values,
    parameters.map(schema => ({ schema, when: schema.when })),
  );
  for (const [index, schema] of parameters.entries()) {
    if (!resolved.visible[index]) continue;
    const result = validate(values, schema);
    if (!result.valid) {
      return { result, values: resolved.values };
    }
  }
  return { values: resolved.values };
}
