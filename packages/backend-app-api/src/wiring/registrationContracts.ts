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
 * Leaf contract module for backend registration types.
 *
 * This module contains only the types and interfaces genuinely shared between
 * the registration enumeration phase and the plugin initialization phase inside
 * BackendInitializer. It must not import BackendInitializer.ts or any barrel
 * that re-exports it, so that it can be imported in isolation without
 * triggering backend service initialization.
 */

import type { ServiceOrExtensionPoint } from './types';

/**
 * Internal contract describing the initialization descriptor for a plugin or
 * module registration. Shared between the registration enumeration phase and
 * the plugin initialization phase inside BackendInitializer.
 *
 * @internal
 */
export interface BackendRegisterInit {
  /**
   * The set of extension points and services that this registration provides.
   */
  provides: Set<ServiceOrExtensionPoint>;
  /**
   * The set of extension points and services that this registration consumes.
   */
  consumes: Set<ServiceOrExtensionPoint>;
  /**
   * The initialization descriptor with dependency references and the async
   * factory function.
   */
  init: {
    deps: { [name: string]: ServiceOrExtensionPoint };
    func: (deps: { [name: string]: unknown }) => Promise<void>;
  };
}
