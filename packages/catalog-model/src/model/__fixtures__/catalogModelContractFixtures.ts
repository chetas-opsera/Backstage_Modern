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
 * Deterministic test fixtures for the catalog model contract modules.
 *
 * These fixtures cover the compiler boundary (compileCatalogModel) and the
 * operation modules (modelActions and operations) exercised through the
 * migrated imports from catalogModelContracts. They are used by contract tests
 * to prove that the import restructuring did not change compilation or
 * operation semantics.
 *
 * @internal
 */

import { createCatalogModelLayer } from '../createCatalogModelLayer';
import type { CatalogModelLayer } from '../types';

/**
 * A minimal valid kind declaration layer, used to exercise the success path
 * through compileCatalogModel.
 */
export const minimalKindLayer: CatalogModelLayer = createCatalogModelLayer({
  layerId: 'test.com/fixtures/minimal-kind',
  builder: b => {
    b.addKind({
      group: 'test.com',
      names: { kind: 'Widget', singular: 'widget', plural: 'widgets' },
      description: 'A test widget kind',
      versions: [
        {
          name: 'v1',
          schema: {
            jsonSchema: {
              type: 'object',
              properties: {
                spec: {
                  type: 'object',
                  additionalProperties: false,
                  properties: {
                    color: { type: 'string' },
                  },
                },
              },
            },
          },
        },
      ],
    });
  },
});

/**
 * A layer that declares an annotation, label, and tag, used to verify that
 * the metadata operation modules are correctly wired to the contract.
 */
export const metadataLayer: CatalogModelLayer = createCatalogModelLayer({
  layerId: 'test.com/fixtures/metadata',
  builder: b => {
    b.addAnnotation({
      name: 'test.com/example-annotation',
      description: 'An example annotation for testing',
    });
    b.addLabel({
      name: 'test.com/example-label',
      description: 'An example label for testing',
    });
    b.addTag({
      name: 'test.com/example-tag',
      description: 'An example tag for testing',
    });
  },
});

/**
 * A layer that updates a kind declared in `minimalKindLayer`, used to verify
 * that update operations work correctly through the contract.
 */
export const updateKindLayer: CatalogModelLayer = createCatalogModelLayer({
  layerId: 'test.com/fixtures/update-kind',
  builder: b => {
    b.updateKind({
      kind: 'Widget',
      description: 'An updated test widget kind',
    });
  },
});

/**
 * A layer that removes the kind declared in `minimalKindLayer`. When compiled
 * together with `minimalKindLayer` and `removeKindLayer`, the Widget kind
 * should not be present in the resulting model.
 */
export const removeKindLayer: CatalogModelLayer = createCatalogModelLayer({
  layerId: 'test.com/fixtures/remove-kind',
  builder: b => {
    b.removeKind({ kind: 'Widget' });
  },
});

/**
 * A second layer with the same layerId as `minimalKindLayer` but identical
 * content, used to verify that duplicate-layer deduplication works correctly.
 */
export const duplicateMinimalKindLayer: CatalogModelLayer =
  createCatalogModelLayer({
    layerId: 'test.com/fixtures/minimal-kind',
    builder: b => {
      b.addKind({
        group: 'test.com',
        names: { kind: 'Widget', singular: 'widget', plural: 'widgets' },
        description: 'A test widget kind',
        versions: [
          {
            name: 'v1',
            schema: {
              jsonSchema: {
                type: 'object',
                properties: {
                  spec: {
                    type: 'object',
                    additionalProperties: false,
                    properties: {
                      color: { type: 'string' },
                    },
                  },
                },
              },
            },
          },
        ],
      });
    },
  });

/**
 * A layer that declares a conflicting definition for the same layerId as
 * `minimalKindLayer` but with different content. Compiling `minimalKindLayer`
 * and `conflictingKindLayer` together should throw an InputError.
 */
export const conflictingKindLayer: CatalogModelLayer = createCatalogModelLayer(
  {
    layerId: 'test.com/fixtures/minimal-kind',
    builder: b => {
      b.addKind({
        group: 'other.com',
        names: { kind: 'Widget', singular: 'widget', plural: 'widgets' },
        description: 'A conflicting widget kind',
        versions: [],
      });
    },
  },
);

/**
 * A layer that attempts to update a kind that was never declared. Compiling
 * this layer alone should throw an InputError.
 */
export const updateUndeclaredKindLayer: CatalogModelLayer =
  createCatalogModelLayer({
    layerId: 'test.com/fixtures/update-undeclared-kind',
    builder: b => {
      b.updateKind({
        kind: 'NonExistent',
        description: 'Should fail',
      });
    },
  });

/**
 * A layer that attempts to remove a kind that was never declared. Compiling
 * this layer alone should throw an InputError.
 */
export const removeUndeclaredKindLayer: CatalogModelLayer =
  createCatalogModelLayer({
    layerId: 'test.com/fixtures/remove-undeclared-kind',
    builder: b => {
      b.removeKind({ kind: 'NonExistent' });
    },
  });

/**
 * A layer with an invalid JSON schema (missing required `type` field at root),
 * used to verify that root-schema validation failures are caught with the
 * correct InputError.
 */
export const invalidSchemaLayer: CatalogModelLayer = createCatalogModelLayer({
  layerId: 'test.com/fixtures/invalid-schema',
  builder: b => {
    b.addKind({
      group: 'test.com',
      names: {
        kind: 'Broken',
        singular: 'broken',
        plural: 'brokens',
      },
      description: 'A kind with an invalid schema',
      versions: [
        {
          name: 'v1',
          schema: {
            // A schema that mergeJsonSchemas/validateMetaSchema will reject
            jsonSchema: { type: 'object' } as any,
          },
        },
      ],
    });
  },
});
