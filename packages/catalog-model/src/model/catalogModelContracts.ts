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
 * Leaf contract module for catalog-model operation and compilation types.
 *
 * This module is intentionally a dependency leaf: it does not import from
 * compileCatalogModel, the model index barrel, or any module that transitively
 * re-exports those composition roots. Operation modules and the compiler both
 * depend on this contract; nothing in this file depends on them.
 *
 * @internal
 */

import type { OpDeclareAnnotationV1 } from './operations/declareAnnotation';
import type { OpDeclareKindV1 } from './operations/declareKind';
import type { OpDeclareKindVersionV1 } from './operations/declareKindVersion';
import type { OpDeclareLabelV1 } from './operations/declareLabel';
import type { OpDeclareRelationV1 } from './operations/declareRelation';
import type { OpDeclareTagV1 } from './operations/declareTag';
import type { OpRemoveAnnotationV1 } from './operations/removeAnnotation';
import type { OpRemoveKindV1 } from './operations/removeKind';
import type { OpRemoveLabelV1 } from './operations/removeLabel';
import type { OpRemoveTagV1 } from './operations/removeTag';
import type { OpUpdateAnnotationV1 } from './operations/updateAnnotation';
import type { OpUpdateKindV1 } from './operations/updateKind';
import type { OpUpdateKindVersionV1 } from './operations/updateKindVersion';
import type { OpUpdateLabelV1 } from './operations/updateLabel';
import type { OpUpdateRelationV1 } from './operations/updateRelation';
import type { OpUpdateTagV1 } from './operations/updateTag';

/**
 * The union of all catalog model operation types.
 *
 * Defined here as a contract leaf so that both the operations barrel and the
 * compiler can depend on this type without creating a cycle between them.
 *
 * @internal
 */
export type CatalogModelOp =
  | OpDeclareAnnotationV1
  | OpDeclareKindV1
  | OpDeclareKindVersionV1
  | OpDeclareLabelV1
  | OpDeclareRelationV1
  | OpDeclareTagV1
  | OpRemoveAnnotationV1
  | OpRemoveKindV1
  | OpRemoveLabelV1
  | OpRemoveTagV1
  | OpUpdateAnnotationV1
  | OpUpdateKindV1
  | OpUpdateKindVersionV1
  | OpUpdateLabelV1
  | OpUpdateRelationV1
  | OpUpdateTagV1;

/**
 * Descriptor for a catalog model operation, mapping it to its parser.
 *
 * Shared by the operations utility module and callers that need to introspect
 * the full op registry without depending on the compiler.
 *
 * @internal
 */
export interface CatalogModelOpDescriptor<T extends CatalogModelOp> {
  op: T['op'];
  order: number;
  parse: (data: unknown) => T;
}
