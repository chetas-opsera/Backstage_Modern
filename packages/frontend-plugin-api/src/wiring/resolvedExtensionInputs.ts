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

import type { AppNode } from '../apis/definitions/AppTreeApi';
import { Expand } from '@backstage/types';
import { ExtensionDataRef } from './createExtensionDataRef';
import type { ExtensionInput } from './createExtensionInput';
import type { ExtensionDataContainer } from './types';

type ResolvedExtensionInput<TExtensionInput extends ExtensionInput> =
  TExtensionInput['extensionData'] extends Array<ExtensionDataRef>
    ? {
        node: AppNode;
      } & ExtensionDataContainer<TExtensionInput['extensionData'][number]>
    : never;

export type ResolvedExtensionInputs<
  TInputs extends { [name in string]: ExtensionInput },
> = {
  [InputName in keyof TInputs]: false extends TInputs[InputName]['config']['singleton']
    ? Array<Expand<ResolvedExtensionInput<TInputs[InputName]>>>
    : false extends TInputs[InputName]['config']['optional']
    ? Expand<ResolvedExtensionInput<TInputs[InputName]>>
    : Expand<ResolvedExtensionInput<TInputs[InputName]> | undefined>;
};
