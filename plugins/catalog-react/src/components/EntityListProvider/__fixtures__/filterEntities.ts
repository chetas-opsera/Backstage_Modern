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

/** Component entities used as a stable baseline for entity-list filter tests. */
export const componentEntities: Entity[] = [
  {
    apiVersion: 'backstage.io/v1alpha1',
    kind: 'Component',
    metadata: {
      name: 'service-a',
      namespace: 'default',
      tags: ['java', 'backend'],
    },
    spec: { type: 'service', lifecycle: 'production', owner: 'team-a' },
    relations: [
      { type: 'ownedBy', targetRef: 'group:default/team-a' },
    ],
  },
  {
    apiVersion: 'backstage.io/v1alpha1',
    kind: 'Component',
    metadata: {
      name: 'frontend-b',
      namespace: 'default',
      tags: ['react', 'frontend'],
    },
    spec: { type: 'website', lifecycle: 'experimental', owner: 'team-b' },
    relations: [
      { type: 'ownedBy', targetRef: 'group:default/team-b' },
    ],
  },
  {
    apiVersion: 'backstage.io/v1alpha1',
    kind: 'Component',
    metadata: {
      name: 'library-c',
      namespace: 'platform',
      tags: ['typescript'],
    },
    spec: { type: 'library', lifecycle: 'deprecated', owner: 'team-a' },
    relations: [
      { type: 'ownedBy', targetRef: 'group:default/team-a' },
    ],
  },
];

/** An entity with no tags or relations, for edge-case filter tests. */
export const bareEntity: Entity = {
  apiVersion: 'backstage.io/v1alpha1',
  kind: 'Component',
  metadata: {
    name: 'bare-entity',
    namespace: 'default',
  },
  spec: {},
};
