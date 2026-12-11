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
  NormalizedOption,
  NormalizedOptionSection,
} from '../../types/selectableCollection';

/**
 * A combobox option that participates in client-side filtering.
 * Alias for the internal NormalizedOption to scope the contract to combobox
 * callers only.
 * @internal
 */
export type ComboboxFilterOption = NormalizedOption;

/**
 * A group of combobox options that participates in client-side filtering.
 * @internal
 */
export type ComboboxFilterSection = NormalizedOptionSection;

/**
 * A predicate applied to a single combobox option when the user types a query.
 * Returns true when the option should be included in the filtered result.
 * @internal
 */
export type ComboboxOptionFilter = (
  option: ComboboxFilterOption,
  query: string,
) => boolean;

/**
 * Filters a flat-or-sectioned list of combobox options using the supplied
 * predicate.
 *
 * - Flat options that do not match are removed.
 * - Sections whose options are all excluded are removed entirely.
 * - The original option order is preserved for matching entries.
 *
 * This function does not apply any fast-path for an empty query; callers are
 * responsible for skipping the call when no filtering is needed.
 *
 * @internal
 */
export function filterComboboxOptionSections(
  options: ReadonlyArray<ComboboxFilterOption | ComboboxFilterSection>,
  query: string,
  filter: ComboboxOptionFilter,
): Array<ComboboxFilterOption | ComboboxFilterSection> {
  return options.flatMap(option => {
    if (!('options' in option)) {
      return filter(option, query) ? option : [];
    }

    const filteredOptions = option.options.filter(item => filter(item, query));
    if (filteredOptions.length === 0) {
      return [];
    }

    return { title: option.title, options: filteredOptions };
  });
}
