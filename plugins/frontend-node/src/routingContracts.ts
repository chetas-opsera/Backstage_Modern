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

/**
 * Catch-all route parameter map shared by frontend route references.
 *
 * Mirrors `AnyRouteRefParams` from `@backstage/frontend-plugin-api` without
 * importing that package, so dependency-inversion cycles (#2–#66) can be
 * broken in WO-022.
 *
 * @public
 */
export type AnyRouteRefParams = { [param in string]: string } | undefined;

/**
 * Opaque marker for external route references.
 *
 * @public
 */
export interface ExternalRouteRefMarker<
  TParams extends AnyRouteRefParams = AnyRouteRefParams,
> {
  readonly $$type: '@backstage/ExternalRouteRef';
  readonly T: TParams;
}

/**
 * Opaque marker for in-plugin route references.
 *
 * @public
 */
export interface RouteRefMarker<
  TParams extends AnyRouteRefParams = AnyRouteRefParams,
> {
  readonly $$type: '@backstage/RouteRef';
  readonly T: TParams;
}

/**
 * Opaque marker for sub-route references.
 *
 * @public
 */
export interface SubRouteRefMarker<
  TParams extends AnyRouteRefParams = AnyRouteRefParams,
> {
  readonly $$type: '@backstage/SubRouteRef';
  readonly T: TParams;
}

/**
 * Internal shape of route references used when wiring opaque types.
 *
 * @internal
 */
export interface InternalRouteRefContract<
  TParams extends AnyRouteRefParams = AnyRouteRefParams,
> {
  readonly version: 'v1';
  getParams(): string[];
  getDescription(): string;
  setId(id: string): void;
  readonly publicType: RouteRefMarker<TParams>;
}
