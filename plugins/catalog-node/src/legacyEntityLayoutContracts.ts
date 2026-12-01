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

import type { Entity } from '@backstage/catalog-model';

/**
 * Entity layout predicate shared by legacy catalog UI conversions.
 *
 * Mirrors the filter shape used by `packages/core-compat-api` when collecting
 * legacy entity page contents (cycle #92). Consumers adopt this in WO-022.
 *
 * @public
 */
export type LegacyEntityLayoutFilter = string | ((entity: Entity) => boolean);

/**
 * Options for converting legacy entity card extensions to the new system.
 *
 * @public
 */
export interface LegacyEntityCardConversionContract {
  name?: string;
  filter?: LegacyEntityLayoutFilter;
}
