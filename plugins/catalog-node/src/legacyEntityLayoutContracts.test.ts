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

import type {
  LegacyEntityCardConversionContract,
  LegacyEntityLayoutFilter,
} from './legacyEntityLayoutContracts';

describe('legacyEntityLayoutContracts types', () => {
  it('accepts catalog entity filters', () => {
    const stringFilter: LegacyEntityLayoutFilter = 'kind:component';
    const fnFilter: LegacyEntityLayoutFilter = (_entity: Entity) => true;
    const contract: LegacyEntityCardConversionContract = {
      name: 'overview',
      filter: fnFilter,
    };

    expect(stringFilter).toBe('kind:component');
    expect(fnFilter({ apiVersion: 'v1', kind: 'Component' } as Entity)).toBe(
      true,
    );
    expect(contract.name).toBe('overview');
  });
});
