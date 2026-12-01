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

import type { JsonObject, JsonValue } from '@backstage/types';

/**
 * Shared opaque marker for scaffolder form decorators.
 *
 * Extracted for cycles #88/#89 involving `@backstage/plugin-scaffolder-react`
 * and `packages/scaffolder-internal`. Rewired in WO-022.
 *
 * @alpha
 */
export interface ScaffolderFormDecoratorMarker<
  TInput extends JsonObject = JsonObject,
> {
  readonly $$type: '@backstage/scaffolder/FormDecorator';
  readonly id: string;
  readonly TInput: TInput;
}

/**
 * Minimal context contract passed to decorator implementations.
 *
 * @alpha
 */
export interface ScaffolderFormDecoratorContextContract<
  TInput extends JsonObject = JsonObject,
> {
  readonly input: TInput;
  readonly formState: Record<string, JsonValue>;
}
