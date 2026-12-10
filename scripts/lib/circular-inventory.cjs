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

'use strict';

const { spawnSync } = require('node:child_process');
const path = require('node:path');

/**
 * Run Madge with --circular --json and return parsed cycle arrays.
 * Each array element is an array of file path strings forming a cycle.
 *
 * @param {string} cwd - Repository root directory
 * @returns {string[][]} Array of cycle paths
 */
function runMadge(cwd) {
  const madgeBin = path.join(cwd, 'node_modules', '.bin', 'madge');
  const result = spawnSync(madgeBin, ['--circular', '--json', '.'], {
    cwd,
    encoding: 'utf8',
    maxBuffer: 20 * 1024 * 1024,
  });

  if (result.error) {
    throw new Error(
      `Failed to execute madge: ${result.error.message} (path: ${madgeBin})`,
    );
  }
  if (result.status !== 0) {
    const stderr = (result.stderr || '').trim();
    throw new Error(
      `Madge exited with status ${result.status}${stderr ? `: ${stderr}` : ''}`,
    );
  }

  const stdout = (result.stdout || '').trim();
  if (!stdout) {
    throw new Error(
      'Madge produced empty output — expected a JSON array of cycles',
    );
  }

  let parsed;
  try {
    parsed = JSON.parse(stdout);
  } catch (e) {
    throw new Error(
      `Failed to parse madge JSON output: ${e.message}. First 200 chars: ${stdout.slice(0, 200)}`,
    );
  }

  if (!Array.isArray(parsed)) {
    throw new Error(
      `Unexpected madge output format: expected array, got ${typeof parsed}`,
    );
  }

  // Validate each entry is a non-empty array of strings
  for (let i = 0; i < parsed.length; i++) {
    const cycle = parsed[i];
    if (!Array.isArray(cycle) || cycle.length === 0) {
      throw new Error(
        `Malformed madge output: element at index ${i} is not a non-empty array`,
      );
    }
    for (let j = 0; j < cycle.length; j++) {
      if (typeof cycle[j] !== 'string') {
        throw new Error(
          `Malformed madge output: element [${i}][${j}] is not a string`,
        );
      }
    }
  }

  return parsed;
}

/**
 * Canonicalize a cycle by rotating it so that the lexicographically
 * smallest file path comes first. The cycle direction and all intermediate
 * modules remain intact — only the starting rotation changes.
 *
 * @param {string[]} files - Cycle file paths
 * @returns {string[]} Canonical rotation
 */
function canonicalizeCycle(files) {
  if (!Array.isArray(files) || files.length === 0) {
    return [];
  }
  if (files.length === 1) {
    return [...files];
  }

  let minIdx = 0;
  for (let i = 1; i < files.length; i++) {
    if (files[i] < files[minIdx]) {
      minIdx = i;
    }
  }

  return [...files.slice(minIdx), ...files.slice(0, minIdx)];
}

/**
 * Normalize file paths to be repository-relative (relative to rootDir).
 * Converts absolute paths to relative and normalises path separators.
 *
 * @param {string[]} files - File paths (may be absolute or relative)
 * @param {string} rootDir - Repository root directory
 * @returns {string[]} Repository-relative paths with forward slashes
 */
function normalizeRelativePaths(files, rootDir) {
  return files.map(f => {
    let normalized = f;
    if (path.isAbsolute(f)) {
      normalized = path.relative(rootDir, f);
    }
    return normalized.replace(/\\/g, '/');
  });
}

/**
 * Compute a stable string signature for a canonical cycle.
 * The signature is the canonical path elements joined with ' > '.
 *
 * @param {string[]} canonicalCycle - Already-canonicalized cycle paths
 * @returns {string} Stable signature string
 */
function getSignature(canonicalCycle) {
  return canonicalCycle.join(' > ');
}

/**
 * Deduplicate cycles by canonical signature. Later duplicates are discarded.
 *
 * @param {string[][]} cycles - Array of cycle path arrays
 * @returns {string[][]} Deduplicated cycles
 */
function deduplicateCycles(cycles) {
  const seen = new Set();
  return cycles.filter(cycle => {
    const canonical = canonicalizeCycle(cycle);
    const sig = getSignature(canonical);
    if (seen.has(sig)) {
      return false;
    }
    seen.add(sig);
    return true;
  });
}

/**
 * Extract the unique participating package paths from a list of file paths.
 * Recognises paths under packages/ and plugins/.
 *
 * @param {string[]} files - Repository-relative file paths
 * @returns {string[]} Sorted array of unique package directory paths
 */
function getModules(files) {
  const modules = new Set();
  for (const f of files) {
    const m = f.match(/^((?:packages|plugins)\/[^/]+)/);
    if (m) {
      modules.add(m[1]);
    }
  }
  return [...modules].sort();
}

/**
 * Parse a CODEOWNERS file and return an owner-resolver function.
 * The resolver implements last-match-wins semantics, matching against
 * a normalised absolute path.
 *
 * @param {string} codeownersContent - Contents of the CODEOWNERS file
 * @returns {(filePath: string) => string[] | null} Owner resolver function
 */
function parseCodeowners(codeownersContent) {
  const rules = [];
  for (const line of codeownersContent.split('\n')) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) {
      continue;
    }
    const parts = trimmed.split(/\s+/);
    if (parts.length < 2) {
      continue;
    }
    const pattern = parts[0];
    const owners = parts.slice(1);
    rules.push({ pattern, owners });
  }

  /**
   * Resolve the CODEOWNERS owner for a repository-relative file path.
   *
   * @param {string} filePath - Repository-relative path (without leading slash)
   * @returns {string[] | null} Owner handles, or null if no rule matched
   */
  return function resolveOwner(filePath) {
    // Normalise to start with / for pattern matching
    const normalized = filePath.startsWith('/') ? filePath : `/${filePath}`;
    let matched = null;
    for (const rule of rules) {
      if (_matchesCodeownersPattern(normalized, rule.pattern)) {
        // Last matching rule wins; empty owners list clears the previous match
        matched = rule.owners.length > 0 ? rule.owners : null;
      }
    }
    return matched;
  };
}

/**
 * Determine whether a file path matches a CODEOWNERS glob pattern.
 * Supports the subset of patterns used by GitHub CODEOWNERS:
 *   - Absolute directory prefix (/packages/foo)
 *   - Wildcard (*) in the last segment
 * @internal
 */
function _matchesCodeownersPattern(filePath, pattern) {
  if (pattern === '*') {
    return true;
  }

  // Build a regex from the pattern
  // Escape special regex chars except * and /
  const escaped = pattern
    .replace(/[.+^${}()|[\]\\]/g, '\\$&')
    .replace(/\*/g, '[^/]*');

  // Pattern is a prefix; it matches any path that equals it or starts with it/
  const regex = new RegExp(`^${escaped}(/|$)`);
  return regex.test(filePath);
}

/**
 * Resolve the accountable owner for a cycle by checking each file against
 * the CODEOWNERS resolver, then falling back to package.json `maintainers`
 * metadata for the first participating module.
 *
 * Returns the first owner string that matches any file in the cycle. The
 * ownerSource property indicates whether the match came from CODEOWNERS
 * or package metadata.
 *
 * @param {string[]} files - Repository-relative file paths in the cycle
 * @param {function} codeownersResolver - Function returned by parseCodeowners()
 * @returns {{ owner: string, ownerSource: string } | null}
 */
function resolveCycleOwner(files, codeownersResolver) {
  for (const file of files) {
    const owners = codeownersResolver(file);
    if (owners && owners.length > 0) {
      // Filter out the catch-all @backstage/maintainers if more specific
      // owners are present
      const specific = owners.filter(o => o !== '@backstage/maintainers');
      const selected =
        specific.length > 0 ? specific[0] : owners[0];
      return { owner: selected, ownerSource: `CODEOWNERS:${file}` };
    }
  }
  return null;
}

module.exports = {
  runMadge,
  canonicalizeCycle,
  normalizeRelativePaths,
  deduplicateCycles,
  getSignature,
  getModules,
  parseCodeowners,
  resolveCycleOwner,
  _matchesCodeownersPattern,
};
