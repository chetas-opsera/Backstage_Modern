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

// CatalogModelOp is defined in the leaf contract module so that this barrel
// and compileCatalogModel can both depend on it without creating a cycle.
export type { CatalogModelOp } from '../catalogModelContracts';

export type { OpDeclareAnnotationV1 } from './declareAnnotation';
export type { OpDeclareKindV1 } from './declareKind';
export type { OpDeclareKindVersionV1 } from './declareKindVersion';
export type { OpDeclareLabelV1 } from './declareLabel';
export type { OpDeclareRelationV1 } from './declareRelation';
export type { OpDeclareTagV1 } from './declareTag';
export type { OpRemoveAnnotationV1 } from './removeAnnotation';
export type { OpRemoveKindV1 } from './removeKind';
export type { OpRemoveLabelV1 } from './removeLabel';
export type { OpRemoveTagV1 } from './removeTag';
export type { OpUpdateAnnotationV1 } from './updateAnnotation';
export type { OpUpdateKindV1 } from './updateKind';
export type { OpUpdateKindVersionV1 } from './updateKindVersion';
export type { OpUpdateLabelV1 } from './updateLabel';
export type { OpUpdateRelationV1 } from './updateRelation';
export type { OpUpdateTagV1 } from './updateTag';
