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

import { createTemplateAction } from '@backstage/plugin-scaffolder-node';
import {
  createTemplateFilter,
  createTemplateGlobalFunction,
  createTemplateGlobalValue,
  AutocompleteHandler,
} from '@backstage/plugin-scaffolder-node/alpha';

/**
 * A simple synthetic action used in action route unit tests.
 */
export const fixtureAction = createTemplateAction({
  id: 'test:action',
  description: 'A synthetic test action',
  schema: {
    input: z => z.object({ name: z.string() }),
    output: z => z.object({ result: z.string() }),
  },
  handler: async () => {},
});

/**
 * A second synthetic action to verify list ordering and multi-action scenarios.
 */
export const fixtureActionAlt = createTemplateAction({
  id: 'test:action-alt',
  description: 'An alternate synthetic test action',
  schema: {
    input: z => z.object({ value: z.number() }),
  },
  handler: async () => {},
});

/**
 * A synthetic autocomplete handler that returns a fixed list of results.
 */
export const fixtureAutocompleteHandler: AutocompleteHandler = async ({
  resource,
}) => {
  if (resource === 'known-resource') {
    return { results: [{ title: 'result-one' }, { title: 'result-two' }] };
  }
  return { results: [] };
};

/**
 * A CreatedTemplateFilter fixture with schema metadata.
 */
export const fixtureFilter = createTemplateFilter({
  id: 'test:upper',
  description: 'Converts a string to uppercase',
  schema: z =>
    z
      .function()
      .args(z.string().describe('input string'))
      .returns(z.string().describe('uppercased string')),
  filter: (s: string) => s.toUpperCase(),
});

/**
 * A CreatedTemplateGlobalValue fixture.
 */
export const fixtureGlobalValue = createTemplateGlobalValue({
  id: 'test:constant',
  description: 'A constant test value',
  value: 42,
});

/**
 * A CreatedTemplateGlobalFunction fixture with schema metadata.
 */
export const fixtureGlobalFunction = createTemplateGlobalFunction({
  id: 'test:greet',
  description: 'Returns a greeting string',
  schema: z =>
    z
      .function()
      .args(z.string().describe('name to greet'))
      .returns(z.string().describe('greeting')),
  fn: (name: string) => `Hello, ${name}!`,
});
