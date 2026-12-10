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
 * Contract tests for the catalog-model leaf contract modules.
 *
 * These tests verify that the import migration from operations/index.ts to
 * catalogModelContracts.ts did not change compilation semantics, operation
 * ordering, or error messages. Each test exercises the compiler through the
 * fixtures defined in __fixtures__/catalogModelContractFixtures.ts.
 */

import { InputError } from '@backstage/errors';
import { compileCatalogModel } from './compileCatalogModel';
import {
  conflictingKindLayer,
  duplicateMinimalKindLayer,
  metadataLayer,
  minimalKindLayer,
  removeKindLayer,
  removeUndeclaredKindLayer,
  updateKindLayer,
  updateUndeclaredKindLayer,
} from './__fixtures__/catalogModelContractFixtures';

describe('catalogModelContracts — compileCatalogModel via contract fixtures', () => {
  describe('success paths', () => {
    it('compiles a minimal kind layer and resolves the kind by name and apiVersion', () => {
      const model = compileCatalogModel([minimalKindLayer]);
      const kinds = model.listKinds();
      expect(kinds).toHaveLength(1);
      expect(kinds[0].names.kind).toBe('Widget');
      expect(kinds[0].names.singular).toBe('widget');
      expect(kinds[0].names.plural).toBe('widgets');
      expect(kinds[0].description).toBe('A test widget kind');

      const kind = model.getKind({
        kind: 'Widget',
        apiVersion: 'test.com/v1',
      });
      expect(kind).toBeDefined();
      expect(kind?.names.kind).toBe('Widget');
      expect(kind?.jsonSchema).toMatchObject({
        type: 'object',
        properties: {
          apiVersion: { const: 'test.com/v1' },
          kind: { const: 'Widget' },
        },
      });
    });

    it('compiles metadata annotation, label, and tag layers', () => {
      const model = compileCatalogModel([metadataLayer]);
      const { annotations, labels, tags } = model.getMetadata();
      expect(annotations).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ name: 'test.com/example-annotation' }),
        ]),
      );
      expect(labels).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ name: 'test.com/example-label' }),
        ]),
      );
      expect(tags).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ name: 'test.com/example-tag' }),
        ]),
      );
    });

    it('applies update operations after declarations (operation ordering)', () => {
      // updateKindLayer must be sorted after minimalKindLayer's declareKind
      const model = compileCatalogModel([updateKindLayer, minimalKindLayer]);
      const kinds = model.listKinds();
      expect(kinds).toHaveLength(1);
      // The update changes the description; original plural and singular remain
      expect(kinds[0].description).toBe('An updated test widget kind');
      expect(kinds[0].names.singular).toBe('widget');
    });

    it('applies remove operations last (operation ordering)', () => {
      const model = compileCatalogModel([
        removeKindLayer,
        minimalKindLayer,
      ]);
      // After removal the kind should not be in the list
      const kinds = model.listKinds();
      expect(kinds).toHaveLength(0);
    });

    it('deduplicates layers with the same layerId and identical content', () => {
      // The duplicate layer has the same layerId and content — it should be
      // treated as a single layer, so the result is equivalent to compiling
      // minimalKindLayer alone.
      const model = compileCatalogModel([
        minimalKindLayer,
        duplicateMinimalKindLayer,
      ]);
      const kinds = model.listKinds();
      expect(kinds).toHaveLength(1);
      expect(kinds[0].names.kind).toBe('Widget');
    });
  });

  describe('failure paths — InputError categories and messages', () => {
    it('throws InputError with conflicting layer IDs message', () => {
      expect(() =>
        compileCatalogModel([minimalKindLayer, conflictingKindLayer]),
      ).toThrow(InputError);
      expect(() =>
        compileCatalogModel([minimalKindLayer, conflictingKindLayer]),
      ).toThrow(/conflicting definitions/);
    });

    it('throws InputError for duplicate kind declarations in the same layer', () => {
      // addKind twice with the same kind name in the same layer
      const { createCatalogModelLayer } = require('./createCatalogModelLayer');
      const layer = createCatalogModelLayer({
        layerId: 'test.com/dup-kind',
        builder: (b: any) => {
          b.addKind({
            group: 'test.com',
            names: { kind: 'Dupe', singular: 'dupe', plural: 'dupes' },
            description: 'First',
            versions: [],
          });
          b.addKind({
            group: 'test.com',
            names: { kind: 'Dupe', singular: 'dupe', plural: 'dupes' },
            description: 'Second',
            versions: [],
          });
        },
      });
      expect(() => compileCatalogModel([layer])).toThrow(InputError);
      expect(() => compileCatalogModel([layer])).toThrow(/declared more than once/);
    });

    it('throws InputError with unknown-kind message for invalid update', () => {
      expect(() =>
        compileCatalogModel([updateUndeclaredKindLayer]),
      ).toThrow(InputError);
      expect(() =>
        compileCatalogModel([updateUndeclaredKindLayer]),
      ).toThrow(/Cannot update unknown kind/);
    });

    it('throws InputError with unknown-kind message for invalid removal', () => {
      expect(() =>
        compileCatalogModel([removeUndeclaredKindLayer]),
      ).toThrow(InputError);
      expect(() =>
        compileCatalogModel([removeUndeclaredKindLayer]),
      ).toThrow(/Cannot remove unknown kind/);
    });

    it('throws for unknown op type (ops not in CatalogModelOp union)', () => {
      // Inject an op with an unrecognised type to verify the default branch
      const { createCatalogModelLayer } = require('./createCatalogModelLayer');
      const { OpaqueCatalogModelLayer } = require('./types');
      const layer = OpaqueCatalogModelLayer.createInstance('v1', {
        layerId: 'test.com/unknown-op',
        ops: [{ op: 'unknownOp.v1' }],
      });
      expect(() => compileCatalogModel([layer])).toThrow(InputError);
      expect(() => compileCatalogModel([layer])).toThrow(/Unknown op type/);
    });
  });
});
