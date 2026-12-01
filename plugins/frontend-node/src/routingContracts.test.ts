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

import type {
  ExternalRouteRefMarker,
  RouteRefMarker,
  SubRouteRefMarker,
} from './routingContracts';

describe('routingContracts types', () => {
  it('compiles frontend route reference markers', () => {
    const external: ExternalRouteRefMarker = {
      $$type: '@backstage/ExternalRouteRef',
      T: { id: 'x' },
    };
    const route: RouteRefMarker = {
      $$type: '@backstage/RouteRef',
      T: undefined,
    };
    const subRoute: SubRouteRefMarker<{ tab: string }> = {
      $$type: '@backstage/SubRouteRef',
      T: { tab: 'overview' },
    };

    expect(external.$$type).toBe('@backstage/ExternalRouteRef');
    expect(route.$$type).toBe('@backstage/RouteRef');
    expect(subRoute.T).toEqual({ tab: 'overview' });
  });
});
