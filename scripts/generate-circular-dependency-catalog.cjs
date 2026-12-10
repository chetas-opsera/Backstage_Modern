#!/usr/bin/env node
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

/* eslint-disable @backstage/no-undeclared-imports */

/**
 * Generator for the circular dependency catalog.
 *
 * Usage:
 *   node scripts/generate-circular-dependency-catalog.cjs
 *       Generate docs/circular-dependency-inventory.json and
 *       docs/circular-dependency-catalog.md from the current Madge output.
 *
 *   node scripts/generate-circular-dependency-catalog.cjs --check
 *       Verify that docs/circular-dependency-inventory.json and
 *       docs/circular-dependency-catalog.md are internally consistent.
 *       Exits non-zero on any inconsistency.
 *
 *   node scripts/generate-circular-dependency-catalog.cjs \
 *       --fixtures scripts/__fixtures__/circular-dependency-catalog
 *       Use fixture files instead of running Madge live.
 *
 * The generator fails closed:
 *   - Madge failure or malformed output → non-zero exit with error details
 *   - Unresolved ownership for any cycle → non-zero exit naming the module
 *   - Write failures → non-zero exit
 */

'use strict';

const fs = require('node:fs');
const path = require('node:path');

const {
  runMadge,
  canonicalizeCycle,
  normalizeRelativePaths,
  deduplicateCycles,
  getSignature,
  getModules,
  parseCodeowners,
  resolveCycleOwner,
} = require('./lib/circular-inventory.cjs');

// ─── Constants ────────────────────────────────────────────────────────────────

const ROOT_DIR = path.resolve(__dirname, '..');
const INVENTORY_PATH = path.join(ROOT_DIR, 'docs', 'circular-dependency-inventory.json');
const CATALOG_PATH = path.join(ROOT_DIR, 'docs', 'circular-dependency-catalog.md');
const CODEOWNERS_PATH = path.join(ROOT_DIR, '.github', 'CODEOWNERS');
const FINDING_ID = 'G1';

/**
 * Layer violations as identified by architectural analysis.
 * These are static observations — they do not come from Madge output.
 */
const LAYER_VIOLATIONS = [
  {
    id: 'LV1',
    sourceModule: 'packages/core-plugin-api',
    targetModule: 'packages/frontend-plugin-api',
    sourceSymbol: 'Tracker',
    targetSymbol: 'AnalyticsApi',
    sourceLayer: 'old-frontend',
    targetLayer: 'new-frontend',
    sourceFile: 'packages/core-plugin-api/src/analytics/Tracker.ts',
    targetFile: 'packages/frontend-plugin-api/src/analytics/index.ts',
    owner: '@backstage/framework-maintainers',
    remediationStatus: 'pending',
    notes:
      'Old frontend system (core-plugin-api) imports analytics contract from new system (frontend-plugin-api); should use a shared abstraction.',
  },
  {
    id: 'LV2',
    sourceModule: 'packages/frontend-plugin-api',
    targetModule: 'packages/frontend-internal',
    sourceSymbol: 'ApiRef',
    targetSymbol: 'OpaqueApiRef',
    sourceLayer: 'plugin-api',
    targetLayer: 'app-internal',
    sourceFile: 'packages/frontend-plugin-api/src/apis/system/ApiRef.ts',
    targetFile: 'packages/frontend-internal/src/index.ts',
    owner: '@backstage/framework-maintainers',
    remediationStatus: 'pending',
    notes:
      'Public plugin API layer imports opaque marker types from internal app layer; markers should be in a shared contract module.',
  },
  {
    id: 'LV3',
    sourceModule: 'packages/frontend-plugin-api',
    targetModule: 'packages/frontend-internal',
    sourceSymbol: 'InternalExtensionDefinition',
    targetSymbol: 'createExtension',
    sourceLayer: 'app-internal',
    targetLayer: 'plugin-api',
    sourceFile: 'packages/frontend-internal/src/wiring/InternalExtensionDefinition.ts',
    targetFile: 'packages/frontend-plugin-api/src/wiring/createExtension.ts',
    owner: '@backstage/framework-maintainers',
    remediationStatus: 'pending',
    notes:
      'App-internal wiring layer imports from public plugin-api wiring layer, creating a bidirectional dependency across the internal/public boundary.',
  },
  {
    id: 'LV4',
    sourceModule: 'plugins/catalog-react',
    targetModule: 'packages/core-compat-api',
    sourceSymbol: 'convertLegacyEntityCardExtension',
    targetSymbol: 'collectEntityPageContents',
    sourceLayer: 'frontend-plugin',
    targetLayer: 'compat-layer',
    sourceFile: 'plugins/catalog-react/src/alpha/converters/convertLegacyEntityCardExtension.tsx',
    targetFile: 'packages/core-compat-api/src/collectEntityPageContents.ts',
    owner: '@backstage/catalog-maintainers',
    remediationStatus: 'pending',
    notes:
      'Frontend plugin (catalog-react) depends on compatibility-layer package (core-compat-api), which in turn depends on catalog-react; circular across the compat boundary.',
  },
  {
    id: 'LV5',
    sourceModule: 'packages/cli-node',
    targetModule: 'packages/cli-internal',
    sourceSymbol: 'createCliModule',
    targetSymbol: 'InternalCliModule',
    sourceLayer: 'tooling-node',
    targetLayer: 'tooling-internal',
    sourceFile: 'packages/cli-node/src/cli-module/createCliModule.ts',
    targetFile: 'packages/cli-internal/src/InternalCliModule.ts',
    owner: '@backstage/tooling-maintainers',
    remediationStatus: 'pending',
    notes:
      'CLI node contracts package imports from CLI internal package, violating the intended unidirectional dependency from internal to node.',
  },
];

/**
 * Baseline fan-in measurements for high-fan-in helper symbols.
 * These are static observations recorded before any remediation.
 */
const HELPER_FAN_IN_BASELINE = [
  {
    name: 'filter',
    fanIn: 35,
    description:
      'Generic filter utility used by catalog model and frontend packages; high fan-in increases change amplification.',
  },
  {
    name: 'resolve',
    fanIn: 23,
    description:
      'Path/reference resolution helper imported across backend and frontend packages.',
  },
  {
    name: 'error',
    fanIn: 13,
    description:
      'Generic error helper imported by multiple plugin packages; coupling should be reduced via domain-specific error types.',
  },
  {
    name: 'warn',
    fanIn: 13,
    description:
      'Generic warning helper with the same coupling pattern as the error helper.',
  },
  {
    name: 'createRouter',
    fanIn: 9,
    description:
      'High-complexity router factory (Scaffolder 1,306 lines, Catalog ~1,000 lines) used as an integration point; fan-in baseline recorded before route-group extraction.',
  },
];

// ─── Main ─────────────────────────────────────────────────────────────────────

function parseArgs(argv) {
  const args = argv.slice(2);
  let check = false;
  let fixturesDir = null;

  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--check') {
      check = true;
    } else if (args[i] === '--fixtures' && i + 1 < args.length) {
      fixturesDir = path.resolve(args[i + 1]);
      i++;
    }
  }

  return { check, fixturesDir };
}

function loadCycles(fixturesDir) {
  if (fixturesDir) {
    const madgeFixturePath = path.join(fixturesDir, 'madge-output.json');
    let raw;
    try {
      raw = fs.readFileSync(madgeFixturePath, 'utf8');
    } catch (e) {
      throw new Error(
        `Failed to read madge fixture at ${madgeFixturePath}: ${e.message}`,
      );
    }
    let parsed;
    try {
      parsed = JSON.parse(raw);
    } catch (e) {
      throw new Error(
        `Failed to parse madge fixture JSON at ${madgeFixturePath}: ${e.message}`,
      );
    }
    if (!Array.isArray(parsed)) {
      throw new Error(
        `Malformed madge fixture at ${madgeFixturePath}: expected array, got ${typeof parsed}`,
      );
    }
    // Validate structure
    for (let i = 0; i < parsed.length; i++) {
      const cycle = parsed[i];
      if (!Array.isArray(cycle) || cycle.length === 0) {
        throw new Error(
          `Malformed madge fixture at ${madgeFixturePath}: element ${i} is not a non-empty array`,
        );
      }
      for (let j = 0; j < cycle.length; j++) {
        if (typeof cycle[j] !== 'string') {
          throw new Error(
            `Malformed madge fixture at ${madgeFixturePath}: element [${i}][${j}] is not a string`,
          );
        }
      }
    }
    return parsed;
  }
  return runMadge(ROOT_DIR);
}

function loadCodeownersResolver(fixturesDir) {
  const codeownersFile = fixturesDir
    ? path.join(fixturesDir, 'codeowners.txt')
    : CODEOWNERS_PATH;
  let content;
  try {
    content = fs.readFileSync(codeownersFile, 'utf8');
  } catch (e) {
    throw new Error(
      `Failed to read CODEOWNERS at ${codeownersFile}: ${e.message}`,
    );
  }
  return parseCodeowners(content);
}

/**
 * Process raw Madge output into inventory cycle objects.
 * Throws if any cycle has no resolvable owner.
 *
 * @param {string[][]} rawCycles
 * @param {function} codeownersResolver
 * @returns {object[]} Processed cycle entries
 */
function processCycles(rawCycles, codeownersResolver) {
  // Normalize to repo-relative paths
  const normalised = rawCycles.map(cycle =>
    normalizeRelativePaths(cycle, ROOT_DIR),
  );

  // Canonicalize and deduplicate
  const canonical = normalised.map(cycle => canonicalizeCycle(cycle));
  const unique = deduplicateCycles(canonical);

  const entries = [];
  for (let i = 0; i < unique.length; i++) {
    const cyclePaths = unique[i];
    const modules = getModules(cyclePaths);
    const signature = getSignature(cyclePaths);

    const ownerResult = resolveCycleOwner(cyclePaths, codeownersResolver);
    if (!ownerResult) {
      const affectedModule = modules[0] || cyclePaths[0];
      process.stderr.write(
        `ERROR: No owner found for cycle involving module: ${affectedModule}\n` +
          `       Cycle signature: ${signature}\n` +
          `       Add an entry to .github/CODEOWNERS for this path.\n`,
      );
      process.exit(1);
    }

    // Determine proposed contract boundary from heuristics
    const isCrossPackage = modules.length > 1;
    const isDistTypes = cyclePaths.some(p => p.startsWith('dist-types/'));
    let proposedContractBoundary;
    if (isDistTypes) {
      proposedContractBoundary = 'import restructuring (dist-types echo)';
    } else if (isCrossPackage) {
      proposedContractBoundary = 'dependency inversion';
    } else {
      proposedContractBoundary = 'import restructuring';
    }

    entries.push({
      id: `C${String(i + 1).padStart(3, '0')}`,
      path: cyclePaths,
      signature,
      modules,
      owner: ownerResult.owner,
      ownerSource: ownerResult.ownerSource,
      findingId: FINDING_ID,
      proposedContractBoundary,
      remediationStatus: 'pending',
    });
  }

  return entries;
}

function buildInventory(cycleEntries, generatedAt) {
  return {
    schema: '1',
    generatedAt,
    tool: 'madge',
    toolVersion: '^8.0.0',
    config: {
      fileExtensions: ['ts', 'tsx', 'js', 'jsx'],
      skipTypeImports: true,
      tsConfig: './tsconfig.json',
    },
    cycles: cycleEntries,
    layerViolations: LAYER_VIOLATIONS,
    helperFanInBaseline: HELPER_FAN_IN_BASELINE,
  };
}

function renderMarkdownCatalog(inventory) {
  const lines = [];

  lines.push('# Circular Dependency Catalog');
  lines.push('');
  lines.push(
    '> **Generated file** — do not edit manually. ' +
      'Run `yarn generate:circular-catalog` to regenerate.',
  );
  lines.push('');
  lines.push('## Scan metadata');
  lines.push('');
  lines.push('| Field | Value |');
  lines.push('| ----- | ----- |');
  lines.push(`| Generated at | ${inventory.generatedAt} |`);
  lines.push(`| Tool | \`${inventory.tool}\` ${inventory.toolVersion} |`);
  lines.push(
    `| Config | fileExtensions: ${inventory.config.fileExtensions.join(', ')}; ` +
      `skipTypeImports: ${inventory.config.skipTypeImports} |`,
  );
  lines.push(`| Total cycles | **${inventory.cycles.length}** |`);
  lines.push(
    `| Source cycles | **${inventory.cycles.filter(c => !c.path.some(p => p.startsWith('dist-types/'))).length}** |`,
  );
  lines.push(
    `| dist-types echoes | **${inventory.cycles.filter(c => c.path.some(p => p.startsWith('dist-types/'))).length}** |`,
  );
  lines.push('');

  // Layer violations
  lines.push('## Layer violations');
  lines.push('');
  lines.push(
    'The following cross-layer dependency violations were identified by architectural analysis.',
  );
  lines.push('');
  lines.push(
    '| ID | Source module | Target module | Source layer | Target layer | Owner | Status |',
  );
  lines.push(
    '| -- | ------------- | ------------- | ------------ | ------------ | ----- | ------ |',
  );
  for (const lv of inventory.layerViolations) {
    lines.push(
      `| ${lv.id} | \`${lv.sourceModule}\` | \`${lv.targetModule}\` | ${lv.sourceLayer} | ${lv.targetLayer} | ${lv.owner} | ${lv.remediationStatus} |`,
    );
  }
  lines.push('');

  // Fan-in baseline
  lines.push('## High-fan-in helper baseline');
  lines.push('');
  lines.push('Baseline import-fan-in counts recorded before remediation.');
  lines.push('');
  lines.push('| Symbol | Fan-in | Notes |');
  lines.push('| ------ | ------ | ----- |');
  for (const h of inventory.helperFanInBaseline) {
    lines.push(`| \`${h.name}\` | ${h.fanIn} | ${h.description} |`);
  }
  lines.push('');

  // Cycle entries
  lines.push('## Cycles');
  lines.push('');
  lines.push(
    `${inventory.cycles.length} unique cycles (after canonicalisation and deduplication).`,
  );
  lines.push('');

  for (const cycle of inventory.cycles) {
    lines.push(`### ${cycle.id}`);
    lines.push('');
    lines.push(`- **Signature:** \`${cycle.signature}\``);
    lines.push(`- **Finding:** ${cycle.findingId}`);
    lines.push(`- **Owner:** ${cycle.owner}`);
    lines.push(`- **Owner source:** ${cycle.ownerSource}`);
    lines.push(`- **Modules:** ${cycle.modules.map(m => `\`${m}\``).join(', ')}`);
    lines.push(`- **Proposed contract boundary:** ${cycle.proposedContractBoundary}`);
    lines.push(`- **Remediation status:** ${cycle.remediationStatus}`);
    lines.push('- **Cycle path:**');
    for (const p of cycle.path) {
      lines.push(`  - \`${p}\``);
    }
    lines.push('');
  }

  return lines.join('\n');
}

/**
 * Verify that inventory.json and catalog.md are internally consistent:
 *   - Every cycle in inventory.json has an entry in catalog.md
 *   - Every cycle has a non-empty owner
 *   - Layer violations are present (exactly the five expected)
 *   - Fan-in baseline has the five expected entries
 */
function checkConsistency(inventory, catalogMarkdown) {
  const errors = [];

  // Check layer violations
  if (!Array.isArray(inventory.layerViolations) || inventory.layerViolations.length !== 5) {
    errors.push(
      `Expected 5 layer violations, found ${(inventory.layerViolations || []).length}`,
    );
  }

  // Check fan-in baseline entries
  const expectedFanIn = { filter: 35, resolve: 23, error: 13, warn: 13, createRouter: 9 };
  if (!Array.isArray(inventory.helperFanInBaseline)) {
    errors.push('helperFanInBaseline must be an array');
  } else {
    for (const [name, expected] of Object.entries(expectedFanIn)) {
      const entry = inventory.helperFanInBaseline.find(h => h.name === name);
      if (!entry) {
        errors.push(`Fan-in baseline missing entry for '${name}'`);
      } else if (entry.fanIn !== expected) {
        errors.push(
          `Fan-in baseline for '${name}': expected ${expected}, found ${entry.fanIn}`,
        );
      }
    }
  }

  // Check each cycle has an owner and appears in the catalog
  for (const cycle of inventory.cycles) {
    if (!cycle.owner) {
      errors.push(`Cycle ${cycle.id} has no owner`);
    }
    if (!cycle.findingId) {
      errors.push(`Cycle ${cycle.id} has no findingId`);
    }
    // Verify the cycle signature appears in the catalog markdown
    if (!catalogMarkdown.includes(cycle.signature)) {
      errors.push(
        `Cycle ${cycle.id} signature not found in catalog: ${cycle.signature.slice(0, 80)}...`,
      );
    }
  }

  return errors;
}

async function main() {
  const { check, fixturesDir } = parseArgs(process.argv);

  if (check) {
    // Check mode: verify internal consistency of existing files
    let inventoryRaw;
    try {
      inventoryRaw = fs.readFileSync(INVENTORY_PATH, 'utf8');
    } catch (e) {
      process.stderr.write(
        `ERROR: Cannot read ${INVENTORY_PATH}: ${e.message}\n`,
      );
      process.exit(1);
    }

    let inventory;
    try {
      inventory = JSON.parse(inventoryRaw);
    } catch (e) {
      process.stderr.write(
        `ERROR: Cannot parse ${INVENTORY_PATH}: ${e.message}\n`,
      );
      process.exit(1);
    }

    let catalogMarkdown;
    try {
      catalogMarkdown = fs.readFileSync(CATALOG_PATH, 'utf8');
    } catch (e) {
      process.stderr.write(
        `ERROR: Cannot read ${CATALOG_PATH}: ${e.message}\n`,
      );
      process.exit(1);
    }

    const errors = checkConsistency(inventory, catalogMarkdown);
    if (errors.length > 0) {
      process.stderr.write('ERROR: Catalog consistency check failed:\n');
      for (const err of errors) {
        process.stderr.write(`  - ${err}\n`);
      }
      process.exit(1);
    }

    process.stdout.write(
      `OK: ${inventory.cycles.length} cycles, ${inventory.layerViolations.length} layer violations, ` +
        `${inventory.helperFanInBaseline.length} fan-in baseline entries — all consistent.\n`,
    );
    return;
  }

  // Generate mode
  let rawCycles;
  try {
    rawCycles = loadCycles(fixturesDir);
  } catch (e) {
    process.stderr.write(`ERROR: ${e.message}\n`);
    process.exit(1);
  }

  let codeownersResolver;
  try {
    codeownersResolver = loadCodeownersResolver(fixturesDir);
  } catch (e) {
    process.stderr.write(`ERROR: ${e.message}\n`);
    process.exit(1);
  }

  let cycleEntries;
  try {
    cycleEntries = processCycles(rawCycles, codeownersResolver);
  } catch (e) {
    process.stderr.write(`ERROR: ${e.message}\n`);
    process.exit(1);
  }

  const generatedAt = new Date().toISOString();
  const inventory = buildInventory(cycleEntries, generatedAt);
  const catalogMarkdown = renderMarkdownCatalog(inventory);

  // Write inventory.json
  try {
    fs.writeFileSync(INVENTORY_PATH, `${JSON.stringify(inventory, null, 2)}\n`, 'utf8');
  } catch (e) {
    process.stderr.write(
      `ERROR: Failed to write ${INVENTORY_PATH}: ${e.message}\n`,
    );
    process.exit(1);
  }

  // Write catalog.md
  try {
    fs.writeFileSync(CATALOG_PATH, catalogMarkdown, 'utf8');
  } catch (e) {
    process.stderr.write(
      `ERROR: Failed to write ${CATALOG_PATH}: ${e.message}\n`,
    );
    process.exit(1);
  }

  process.stdout.write(
    `Generated ${cycleEntries.length} cycles → ${INVENTORY_PATH}\n`,
  );
  process.stdout.write(`Generated catalog → ${CATALOG_PATH}\n`);
}

// Only run main() when executed directly (not when required by tests)
if (require.main === module) {
  main().catch(e => {
    process.stderr.write(`FATAL: ${e.message}\n`);
    process.exit(1);
  });
}

module.exports = {
  parseArgs,
  loadCycles,
  loadCodeownersResolver,
  processCycles,
  buildInventory,
  renderMarkdownCatalog,
  checkConsistency,
  LAYER_VIOLATIONS,
  HELPER_FAN_IN_BASELINE,
};
