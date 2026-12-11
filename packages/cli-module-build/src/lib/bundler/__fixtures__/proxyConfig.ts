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
 * Committed proxy configuration fixture used by integration tests.
 *
 * This file supplies all proxy configuration so that the integration test
 * in server.test.ts requires no developer-local configuration, running
 * services, or external dependencies (AC-5).
 *
 * The entries exercise the full range of supported option shapes:
 * - `context` array (current Rspack option, preferred form)
 * - `pathFilter` string (current Rspack option, alternative path filter)
 * - `context` string with `changeOrigin: false` (minimal required fields)
 *
 * Route ordering is significant: the first matching entry wins. Preserve
 * the order below when extending the fixture.
 */
export const proxyConfig: Array<Record<string, unknown>> = [
  {
    context: ['/api', '/auth'],
    target: 'http://localhost:7007',
    changeOrigin: true,
    secure: false,
  },
  {
    pathFilter: '/graphql',
    target: 'http://localhost:4000',
    changeOrigin: true,
  },
  {
    context: '/catalog',
    target: 'http://localhost:7007',
    changeOrigin: false,
  },
];

/**
 * The expected Rspack-translated proxy route table produced when
 * `proxyConfig` is resolved through the bundler-local contract with
 * `useLegacyWebpack: false`. This baseline is asserted in the integration
 * test to confirm that translation does not reorder or drop routes.
 */
export const expectedProxyRouteTable: Array<Record<string, unknown>> = [
  {
    context: ['/api', '/auth'],
    target: 'http://localhost:7007',
    changeOrigin: true,
    secure: false,
  },
  {
    pathFilter: '/graphql',
    target: 'http://localhost:4000',
    changeOrigin: true,
  },
  {
    context: '/catalog',
    target: 'http://localhost:7007',
    changeOrigin: false,
  },
];
