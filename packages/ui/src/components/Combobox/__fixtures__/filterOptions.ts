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
  ComboboxFilterOption,
  ComboboxFilterSection,
} from '../comboboxFilterContract';

/** Flat options used as a stable baseline for filter characterization tests. */
export const flatOptions: ComboboxFilterOption[] = [
  { id: 'draft', label: 'Draft' },
  { id: 'published', label: 'Published' },
  { id: 'deprecated', label: 'Deprecated' },
];

/** Sectioned options used as a stable baseline for filter characterization tests. */
export const sectionedOptions: Array<
  ComboboxFilterOption | ComboboxFilterSection
> = [
  {
    title: 'Lifecycle',
    options: [
      { id: 'draft', label: 'Draft' },
      { id: 'published', label: 'Published' },
    ],
  },
  {
    title: 'Visibility',
    options: [
      { id: 'public', label: 'Public' },
      { id: 'private', label: 'Private' },
    ],
  },
];

/** Options with custom description fields for rendering-sensitive filter tests. */
export const optionsWithDescriptions: ComboboxFilterOption[] = [
  { id: 'ada', label: 'Ada Lovelace', description: 'ada@example.com' },
  { id: 'grace', label: 'Grace Hopper', description: 'grace@navy.mil' },
  { id: 'barbara', label: 'Barbara Liskov', description: 'bhl@mit.edu' },
];
