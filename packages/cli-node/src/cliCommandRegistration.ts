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

import type { CliCommand, CliPackageContext } from './cli-module/types';

/**
 * Marker interface for opaque CLI command registrations.
 *
 * Introduced for circular-dependency cycle #68/#69 (`@backstage/cli-node`
 * ↔ `@internal/cli`). Consumer modules will adopt this contract in WO-022.
 *
 * @public
 */
export interface CliCommandEntry {
  readonly $$type: '@backstage/CliCommand';
}

/**
 * Marker interface for opaque CLI package-command registrations.
 *
 * @public
 */
export interface CliPackageCommandEntry {
  readonly $$type: '@backstage/CliPackageCommand';
}

/**
 * Union of registrations stored on a {@link CliModule}.
 *
 * @public
 */
export type CliCommandRegistration =
  | CliCommandEntry
  | CliPackageCommandEntry
  | (CliCommand & { readonly $$type?: undefined });

/**
 * Marker nodes in the compiled CLI command tree (cycle #69).
 *
 * @public
 */
export interface CommandTreeNodeMarker {
  readonly $$type: '@backstage/CommandTreeNode';
}

/**
 * @public
 */
export interface CommandLeafNodeMarker {
  readonly $$type: '@backstage/CommandLeafNode';
}

/**
 * @public
 */
export type CommandNodeMarker = CommandTreeNodeMarker | CommandLeafNodeMarker;

/**
 * Metadata exposed when unwrapping a package command registration.
 *
 * @public
 */
export interface UnwrappedCliPackageCommand {
  readonly command: CliCommand;
  readonly if?: (context: CliPackageContext) => boolean | Promise<boolean>;
}
