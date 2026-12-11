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
 * Bundler-local proxy and path resolution contract.
 *
 * Internal callers within packages/cli-module-build/src/lib/bundler import only
 * the operations they require from this module rather than depending on a broad
 * generic resolution surface. This keeps proxy setup decoupled from unrelated
 * resolution callers and allows resolve-attributed cycle paths to be removed
 * independently.
 *
 * WO-030: migrated from the inline resolve surface recorded in
 * docs/circular-dependency-catalog.md (baseline fan-in 23).
 */

/** A single proxy route entry for the bundler dev server. */
export interface BundlerProxyEntry {
  /**
   * Path filter accepted by both the current Rspack dev server and the legacy
   * WebPack dev server. Preferred over `pathFilter` when targeting the legacy
   * server because it understands `context` natively.
   */
  context?: string | string[];
  /**
   * Path filter used by the current Rspack dev server option names.
   */
  pathFilter?: string | string[];
  /** Proxy target URL. Required for every entry. */
  target: string;
  changeOrigin?: boolean;
  secure?: boolean;
  [key: string]: unknown;
}

/**
 * The resolved proxy route table supplied to the dev server.
 * An empty array means no routes are proxied; `undefined` means the proxy
 * option is absent entirely.
 */
export type BundlerProxyConfig = BundlerProxyEntry[];

/**
 * Inputs to the bundler-local proxy resolution operation.
 * Callers supply the raw value from package.json and declare which dev server
 * variant is active so the resolver can apply the correct translation.
 */
export interface ProxyResolutionInput {
  /**
   * The raw `proxy` value from the target package's package.json.
   * May be `undefined`, `null`, an array of proxy entries, or any other JSON
   * value (the last case produces a {@link BundlerProxyConfigError}).
   */
  rawProxy: unknown;
  /**
   * When `true` the caller uses the legacy WebPack dev server, which accepts
   * the old option names without translation. When `false` the entries are
   * translated to the current Rspack dev server option names.
   */
  useLegacyWebpack: boolean;
}

/**
 * Result of the bundler-local proxy resolution.
 * `proxy` is `undefined` when the input had no proxy configuration.
 */
export interface ProxyResolutionResult {
  proxy: BundlerProxyConfig | undefined;
}

/**
 * Thrown when the proxy configuration in a package.json is structurally
 * invalid (e.g. not an array). The message text is preserved from the
 * pre-migration behaviour so that existing error handling and log parsers
 * continue to work.
 */
export class BundlerProxyConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'BundlerProxyConfigError';
  }
}
