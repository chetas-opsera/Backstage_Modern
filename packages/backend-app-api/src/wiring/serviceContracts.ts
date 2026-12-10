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
 * Leaf contract module for backend service resolution types.
 *
 * This module contains only the narrow interfaces that describe the service
 * resolution capability required by the registration initialization phase.
 * It must not import BackendInitializer.ts, ServiceRegistry.ts, or any barrel
 * that re-exports them, so that registration consumers can depend on these
 * contracts without reaching back through concrete implementation modules.
 */

import type { ServiceRef } from '@backstage/backend-plugin-api';

/**
 * Narrow service resolver interface used by the registration initialization
 * phase inside BackendInitializer.
 *
 * Isolates the resolution capability from the concrete ServiceRegistry
 * implementation, preventing the registration path from acquiring a compile-time
 * or runtime dependency on registry implementation details.
 *
 * @internal
 */
export interface RegistrationServiceResolver {
  /**
   * Resolves the implementation for the given service reference in the
   * context of the specified plugin. Returns undefined when no factory is
   * registered for the service.
   */
  get<T>(
    ref: ServiceRef<T, 'plugin' | 'root'>,
    pluginId: string,
  ): Promise<T> | undefined;
}
