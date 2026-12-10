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
 * Tests for the circular dependency catalog generator.
 *
 * Run with:
 *   CI=1 yarn test scripts/__tests__/generate-circular-dependency-catalog.test.ts
 */

/* eslint-disable @backstage/no-undeclared-imports */

import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';

// Use require() for the CJS modules since they export via module.exports
const lib = require('../lib/circular-inventory.cjs') as {
  canonicalizeCycle: (files: string[]) => string[];
  getSignature: (files: string[]) => string;
  deduplicateCycles: (cycles: string[][]) => string[][];
  normalizeRelativePaths: (files: string[], rootDir: string) => string[];
  getModules: (files: string[]) => string[];
  parseCodeowners: (content: string) => (filePath: string) => string[] | null;
  resolveCycleOwner: (
    files: string[],
    resolver: (filePath: string) => string[] | null,
  ) => { owner: string; ownerSource: string } | null;
};

const generator = require('../generate-circular-dependency-catalog.cjs') as {
  processCycles: (
    rawCycles: string[][],
    codeownersResolver: (filePath: string) => string[] | null,
  ) => Array<{
    id: string;
    path: string[];
    signature: string;
    modules: string[];
    owner: string;
    ownerSource: string;
    findingId: string;
    proposedContractBoundary: string;
    remediationStatus: string;
  }>;
  buildInventory: (
    cycleEntries: object[],
    generatedAt: string,
  ) => {
    schema: string;
    generatedAt: string;
    cycles: object[];
    layerViolations: object[];
    helperFanInBaseline: Array<{ name: string; fanIn: number }>;
  };
  renderMarkdownCatalog: (inventory: object) => string;
  checkConsistency: (inventory: object, catalogMarkdown: string) => string[];
  LAYER_VIOLATIONS: Array<{ id: string; owner: string }>;
  HELPER_FAN_IN_BASELINE: Array<{ name: string; fanIn: number }>;
};

const FIXTURES_DIR = path.join(
  __dirname,
  '..',
  '__fixtures__',
  'circular-dependency-catalog',
);

// ─── lib: canonicalizeCycle ────────────────────────────────────────────────────

describe('canonicalizeCycle', () => {
  it('rotates to the lexicographically smallest starting file', () => {
    const input = [
      'packages/frontend-plugin-api/src/analytics/index.ts',
      'packages/frontend-plugin-api/src/analytics/useAnalytics.tsx',
      'packages/frontend-plugin-api/src/analytics/Tracker.ts',
    ];
    const result = lib.canonicalizeCycle(input);
    // 'T' (84) < 'i' (105) < 'u' (117) so Tracker.ts should come first
    expect(result[0]).toBe(
      'packages/frontend-plugin-api/src/analytics/Tracker.ts',
    );
    expect(result).toHaveLength(3);
    // Direction is preserved: Tracker.ts → index.ts → useAnalytics.tsx
    expect(result[1]).toBe(
      'packages/frontend-plugin-api/src/analytics/index.ts',
    );
    expect(result[2]).toBe(
      'packages/frontend-plugin-api/src/analytics/useAnalytics.tsx',
    );
  });

  it('produces the same canonical form regardless of the input rotation', () => {
    const files = ['packages/b.ts', 'packages/c.ts', 'packages/a.ts'];
    const rotated1 = ['packages/a.ts', 'packages/b.ts', 'packages/c.ts'];
    const rotated2 = ['packages/c.ts', 'packages/a.ts', 'packages/b.ts'];

    const c1 = lib.canonicalizeCycle(files);
    const c2 = lib.canonicalizeCycle(rotated1);
    const c3 = lib.canonicalizeCycle(rotated2);

    expect(c1).toEqual(c2);
    expect(c2).toEqual(c3);
    expect(lib.getSignature(c1)).toBe(lib.getSignature(c2));
  });

  it('handles a two-node cycle', () => {
    const input = ['packages/z.ts', 'packages/a.ts'];
    const result = lib.canonicalizeCycle(input);
    expect(result[0]).toBe('packages/a.ts');
    expect(result[1]).toBe('packages/z.ts');
  });

  it('handles an empty array', () => {
    expect(lib.canonicalizeCycle([])).toEqual([]);
  });
});

// ─── lib: deduplicateCycles ────────────────────────────────────────────────────

describe('deduplicateCycles', () => {
  it('removes a cycle that is a rotation of an earlier cycle', () => {
    const c1 = ['packages/a.ts', 'packages/b.ts', 'packages/c.ts'];
    const c2 = ['packages/b.ts', 'packages/c.ts', 'packages/a.ts']; // same cycle, different rotation
    const c3 = ['packages/x.ts', 'packages/y.ts']; // distinct cycle

    const result = lib.deduplicateCycles([c1, c2, c3]);
    expect(result).toHaveLength(2);
    // The first occurrence is kept
    expect(result[0]).toEqual(c1);
    expect(result[1]).toEqual(c3);
  });

  it('keeps identical duplicates as one entry', () => {
    const c = ['packages/a.ts', 'packages/b.ts'];
    expect(lib.deduplicateCycles([c, c, c])).toHaveLength(1);
  });

  it('returns an empty array when given an empty array', () => {
    expect(lib.deduplicateCycles([])).toEqual([]);
  });
});

// ─── lib: parseCodeowners / resolveCycleOwner ─────────────────────────────────

describe('parseCodeowners and resolveCycleOwner', () => {
  it('resolves owner from CODEOWNERS for a matched path', () => {
    const content = `
*                      @backstage/maintainers
/packages              @backstage/framework-maintainers
/plugins/catalog-react @backstage/maintainers @backstage/catalog-maintainers
`.trim();
    const resolver = lib.parseCodeowners(content);

    const result = lib.resolveCycleOwner(
      ['packages/frontend-plugin-api/src/index.ts'],
      resolver,
    );
    expect(result).not.toBeNull();
    expect(result!.owner).toBe('@backstage/framework-maintainers');
    expect(result!.ownerSource).toContain('CODEOWNERS');
  });

  it('returns null for a path with no CODEOWNERS entry when no wildcard is set', () => {
    const content = `/specific/path @some/team\n`;
    const resolver = lib.parseCodeowners(content);

    const result = lib.resolveCycleOwner(
      ['packages/unowned-module/src/file.ts'],
      resolver,
    );
    expect(result).toBeNull();
  });

  it('applies last-match-wins semantics', () => {
    const content = `
*                @backstage/maintainers
/packages        @backstage/framework-maintainers
/packages/cli    @backstage/tooling-maintainers
`.trim();
    const resolver = lib.parseCodeowners(content);
    const result = lib.resolveCycleOwner(
      ['packages/cli/src/main.ts'],
      resolver,
    );
    expect(result!.owner).toBe('@backstage/tooling-maintainers');
  });
});

// ─── generator: processCycles ─────────────────────────────────────────────────

describe('processCycles', () => {
  const codeownersContent = fs.readFileSync(
    path.join(FIXTURES_DIR, 'codeowners.txt'),
    'utf8',
  );
  const resolver = lib.parseCodeowners(codeownersContent);

  it('assigns sequential IDs and correct owners from fixture CODEOWNERS', () => {
    const rawCycles: string[][] = JSON.parse(
      fs.readFileSync(path.join(FIXTURES_DIR, 'madge-output.json'), 'utf8'),
    );
    const entries = generator.processCycles(rawCycles, resolver);

    expect(entries.length).toBeGreaterThanOrEqual(3);
    // All entries should have an owner
    for (const entry of entries) {
      expect(entry.owner).toBeTruthy();
      expect(entry.findingId).toBe('G1');
      expect(entry.remediationStatus).toBe('pending');
    }
    // IDs should be sequential
    expect(entries[0].id).toBe('C001');
    expect(entries[1].id).toBe('C002');
  });

  it('deduplicates rotated representations of the same cycle', () => {
    const c1 = [
      'packages/frontend-plugin-api/src/a.ts',
      'packages/frontend-plugin-api/src/b.ts',
      'packages/frontend-plugin-api/src/c.ts',
    ];
    // c2 is the same cycle starting from a different file
    const c2 = [
      'packages/frontend-plugin-api/src/b.ts',
      'packages/frontend-plugin-api/src/c.ts',
      'packages/frontend-plugin-api/src/a.ts',
    ];
    const entries = generator.processCycles([c1, c2], resolver);
    expect(entries).toHaveLength(1);
  });

  it('exits the process with status 1 when a cycle has no owner', () => {
    // Use a resolver that never matches
    const noOwnerResolver = (_path: string) => null;
    const rawCycles = [
      ['packages/unowned-module/src/a.ts', 'packages/unowned-module/src/b.ts'],
    ];

    const mockExit = jest
      .spyOn(process, 'exit')
      .mockImplementation((_code?: number | string) => {
        throw new Error('process.exit called');
      });
    const mockStderr = jest
      .spyOn(process.stderr, 'write')
      .mockImplementation(() => true);

    expect(() => generator.processCycles(rawCycles, noOwnerResolver)).toThrow(
      'process.exit called',
    );
    expect(mockExit).toHaveBeenCalledWith(1);
    expect(mockStderr).toHaveBeenCalledWith(
      expect.stringContaining('No owner found'),
    );

    mockExit.mockRestore();
    mockStderr.mockRestore();
  });
});

// ─── generator: renderMarkdownCatalog ─────────────────────────────────────────

describe('renderMarkdownCatalog', () => {
  it('includes all cycle signatures in the markdown output', () => {
    const rawCycles: string[][] = JSON.parse(
      fs.readFileSync(path.join(FIXTURES_DIR, 'madge-output.json'), 'utf8'),
    );
    const codeownersContent = fs.readFileSync(
      path.join(FIXTURES_DIR, 'codeowners.txt'),
      'utf8',
    );
    const resolver = lib.parseCodeowners(codeownersContent);
    const entries = generator.processCycles(rawCycles, resolver);
    const inventory = generator.buildInventory(entries, '2026-12-10T00:00:00.000Z');
    const markdown = generator.renderMarkdownCatalog(inventory);

    // Every cycle signature should appear in the output
    for (const entry of entries) {
      expect(markdown).toContain(entry.signature);
    }
    // Should include layer violations section
    expect(markdown).toContain('## Layer violations');
    expect(markdown).toContain('LV1');
    expect(markdown).toContain('LV5');
    // Should include fan-in baseline section
    expect(markdown).toContain('## High-fan-in helper baseline');
    expect(markdown).toContain('`filter`');
    expect(markdown).toContain('35');
    expect(markdown).toContain('`createRouter`');
    expect(markdown).toContain('9');
  });
});

// ─── generator: checkConsistency ──────────────────────────────────────────────

describe('checkConsistency', () => {
  it('returns no errors for a consistent inventory and catalog', () => {
    const rawCycles: string[][] = JSON.parse(
      fs.readFileSync(path.join(FIXTURES_DIR, 'madge-output.json'), 'utf8'),
    );
    const codeownersContent = fs.readFileSync(
      path.join(FIXTURES_DIR, 'codeowners.txt'),
      'utf8',
    );
    const resolver = lib.parseCodeowners(codeownersContent);
    const entries = generator.processCycles(rawCycles, resolver);
    const inventory = generator.buildInventory(entries, '2026-12-10T00:00:00.000Z');
    const markdown = generator.renderMarkdownCatalog(inventory);

    const errors = generator.checkConsistency(inventory, markdown);
    expect(errors).toHaveLength(0);
  });

  it('reports an error when a cycle signature is missing from the catalog', () => {
    const fakeInventory = {
      cycles: [
        {
          id: 'C001',
          signature: 'packages/a.ts > packages/b.ts',
          path: ['packages/a.ts', 'packages/b.ts'],
          modules: ['packages/a'],
          owner: '@backstage/framework-maintainers',
          findingId: 'G1',
          proposedContractBoundary: 'import restructuring',
          remediationStatus: 'pending',
        },
      ],
      layerViolations: generator.LAYER_VIOLATIONS,
      helperFanInBaseline: generator.HELPER_FAN_IN_BASELINE,
    };
    // Catalog does NOT contain the signature
    const catalogMd = '# Circular Dependency Catalog\n\n## Cycles\n';
    const errors = generator.checkConsistency(fakeInventory, catalogMd);
    expect(errors.length).toBeGreaterThan(0);
    expect(errors[0]).toContain('C001');
  });

  it('reports an error when fan-in baseline values are wrong', () => {
    const fakeInventory = {
      cycles: [],
      layerViolations: generator.LAYER_VIOLATIONS,
      helperFanInBaseline: [
        // Wrong fan-in value for filter
        { name: 'filter', fanIn: 999 },
        { name: 'resolve', fanIn: 23 },
        { name: 'error', fanIn: 13 },
        { name: 'warn', fanIn: 13 },
        { name: 'createRouter', fanIn: 9 },
      ],
    };
    const errors = generator.checkConsistency(fakeInventory, '# catalog\n');
    expect(errors.some(e => e.includes('filter'))).toBe(true);
  });
});

// ─── determinism: two generation runs produce identical output ─────────────────

describe('determinism', () => {
  it('generates identical inventory JSON for the same input on two calls', () => {
    const rawCycles: string[][] = JSON.parse(
      fs.readFileSync(path.join(FIXTURES_DIR, 'madge-output.json'), 'utf8'),
    );
    const codeownersContent = fs.readFileSync(
      path.join(FIXTURES_DIR, 'codeowners.txt'),
      'utf8',
    );
    const resolver = lib.parseCodeowners(codeownersContent);

    const entries1 = generator.processCycles(rawCycles, resolver);
    const inventory1 = generator.buildInventory(entries1, '2026-12-10T00:00:00.000Z');
    const markdown1 = generator.renderMarkdownCatalog(inventory1);

    const entries2 = generator.processCycles(rawCycles, resolver);
    const inventory2 = generator.buildInventory(entries2, '2026-12-10T00:00:00.000Z');
    const markdown2 = generator.renderMarkdownCatalog(inventory2);

    expect(JSON.stringify(inventory1)).toBe(JSON.stringify(inventory2));
    expect(markdown1).toBe(markdown2);
  });
});

// ─── generator: constants ─────────────────────────────────────────────────────

describe('constants', () => {
  it('exports exactly five layer violations', () => {
    expect(generator.LAYER_VIOLATIONS).toHaveLength(5);
    const ids = generator.LAYER_VIOLATIONS.map((lv: { id: string }) => lv.id);
    expect(ids).toEqual(['LV1', 'LV2', 'LV3', 'LV4', 'LV5']);
  });

  it('exports fan-in baseline with the five specified values', () => {
    const baseline = generator.HELPER_FAN_IN_BASELINE;
    const byName = Object.fromEntries(
      baseline.map((h: { name: string; fanIn: number }) => [h.name, h.fanIn]),
    );
    expect(byName.filter).toBe(35);
    expect(byName.resolve).toBe(23);
    expect(byName.error).toBe(13);
    expect(byName.warn).toBe(13);
    expect(byName.createRouter).toBe(9);
  });
});
