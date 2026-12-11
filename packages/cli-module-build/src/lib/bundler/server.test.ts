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

import { setupProxyPromise } from './server';
import {
  proxyConfig,
  expectedProxyRouteTable,
} from './__fixtures__/proxyConfig';

describe('setupProxyPromise', () => {
  let warn: jest.SpyInstance;

  beforeEach(() => {
    warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
  });

  afterEach(() => {
    warn.mockRestore();
  });

  describe('valid proxy targets', () => {
    it('resolves a current-style proxy config array unchanged (Rspack path)', async () => {
      const input = [
        { context: ['/api'], target: 'http://localhost:7007', changeOrigin: true },
      ];
      const result = await setupProxyPromise({
        rawProxy: input,
        useLegacyWebpack: false,
      });
      expect(result.proxy).toEqual(input);
    });

    it('passes proxy config through without translation on the legacy WebPack path', async () => {
      const input = [
        {
          path: '/legacy',
          target: 'http://localhost:7007',
          changeOrigin: true,
        },
      ];
      const result = await setupProxyPromise({
        rawProxy: input,
        useLegacyWebpack: true,
      });
      // Legacy path: entries are returned as-is, including deprecated `path`
      expect(result.proxy).toEqual(input);
    });

    it('translates the deprecated `path` option to `pathFilter` on the Rspack path', async () => {
      const result = await setupProxyPromise({
        rawProxy: [
          { path: '/old', target: 'http://localhost:7007', changeOrigin: true },
        ],
        useLegacyWebpack: false,
      });
      expect(result.proxy).toEqual([
        { pathFilter: '/old', target: 'http://localhost:7007', changeOrigin: true },
      ]);
    });
  });

  describe('missing targets', () => {
    it('returns undefined proxy when rawProxy is undefined', async () => {
      const result = await setupProxyPromise({
        rawProxy: undefined,
        useLegacyWebpack: false,
      });
      expect(result.proxy).toBeUndefined();
    });

    it('returns undefined proxy when rawProxy is null', async () => {
      const result = await setupProxyPromise({
        rawProxy: null,
        useLegacyWebpack: false,
      });
      expect(result.proxy).toBeUndefined();
    });

    it('returns undefined proxy on the legacy WebPack path when rawProxy is undefined', async () => {
      const result = await setupProxyPromise({
        rawProxy: undefined,
        useLegacyWebpack: true,
      });
      expect(result.proxy).toBeUndefined();
    });

    it('returns an empty route table for an empty array', async () => {
      const result = await setupProxyPromise({
        rawProxy: [],
        useLegacyWebpack: false,
      });
      expect(result.proxy).toEqual([]);
    });
  });

  describe('malformed configuration', () => {
    it('throws when the proxy config is an object instead of an array (Rspack path)', async () => {
      await expect(
        setupProxyPromise({
          rawProxy: { '/api': 'http://localhost:7007' },
          useLegacyWebpack: false,
        }),
      ).rejects.toThrow('must be an array');
    });

    it('throws when the proxy config is a plain string (Rspack path)', async () => {
      await expect(
        setupProxyPromise({
          rawProxy: 'http://localhost:7007',
          useLegacyWebpack: false,
        }),
      ).rejects.toThrow('must be an array');
    });

    it('does not throw for an object proxy config on the legacy WebPack path (passes through as-is)', async () => {
      // The legacy WebPack dev server accepts object proxy configs; we do not
      // validate them on that path.
      const rawProxy = { '/api': 'http://localhost:7007' };
      const result = await setupProxyPromise({
        rawProxy,
        useLegacyWebpack: true,
      });
      expect(result.proxy).toEqual(rawProxy);
    });
  });

  describe('paths containing encoded characters', () => {
    it('preserves percent-encoded path segments unchanged', async () => {
      const result = await setupProxyPromise({
        rawProxy: [
          {
            context: '/api%2Ftest',
            target: 'http://localhost:7007',
          },
        ],
        useLegacyWebpack: false,
      });
      expect(result.proxy).toEqual([
        { context: '/api%2Ftest', target: 'http://localhost:7007' },
      ]);
    });

    it('preserves encoded characters in target URLs unchanged', async () => {
      const encodedTarget = 'http://localhost:7007/base%2Fpath';
      const result = await setupProxyPromise({
        rawProxy: [{ context: '/api', target: encodedTarget }],
        useLegacyWebpack: false,
      });
      expect((result.proxy as Array<{ target: string }>)[0].target).toBe(
        encodedTarget,
      );
    });
  });
});

describe('proxy route table integration (fixture)', () => {
  it('builds the expected route table from proxyConfig fixture with useLegacyWebpack: false', async () => {
    const result = await setupProxyPromise({
      rawProxy: proxyConfig,
      useLegacyWebpack: false,
    });
    expect(result.proxy).toEqual(expectedProxyRouteTable);
  });

  it('preserves route ordering from the fixture', async () => {
    const result = await setupProxyPromise({
      rawProxy: proxyConfig,
      useLegacyWebpack: false,
    });
    const routes = result.proxy as Array<Record<string, unknown>>;
    expect(routes).toHaveLength(proxyConfig.length);
    // First entry: context array ['/api', '/auth']
    expect(routes[0].context).toEqual(['/api', '/auth']);
    // Second entry: pathFilter '/graphql'
    expect(routes[1].pathFilter).toBe('/graphql');
    // Third entry: context string '/catalog'
    expect(routes[2].context).toBe('/catalog');
  });

  it('preserves the target for every fixture route', async () => {
    const result = await setupProxyPromise({
      rawProxy: proxyConfig,
      useLegacyWebpack: false,
    });
    const routes = result.proxy as Array<Record<string, unknown>>;
    for (let i = 0; i < proxyConfig.length; i++) {
      expect(routes[i].target).toBe(proxyConfig[i].target);
    }
  });

  it('passes the fixture through unchanged on the legacy WebPack path', async () => {
    const result = await setupProxyPromise({
      rawProxy: proxyConfig,
      useLegacyWebpack: true,
    });
    expect(result.proxy).toEqual(proxyConfig);
  });
});
