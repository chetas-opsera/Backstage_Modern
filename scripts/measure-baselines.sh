#!/usr/bin/env bash
# WO-006: reproducible M0 measurements. Does not modify production source.
# Run from the repository root: bash scripts/measure-baselines.sh
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

if [[ ! -d node_modules ]]; then
  echo "node_modules is missing. Run yarn install from the repo root first." >&2
  exit 1
fi

eslint_out="$(mktemp)"
madge_out="$(mktemp)"
trap 'rm -f "$eslint_out" "$madge_out"' EXIT

# Threshold 1 so every function over the minimum is reported by name.
yarn eslint --no-eslintrc \
  --parser @typescript-eslint/parser \
  --parser-options ecmaVersion:2022,sourceType:module \
  --rule '{"complexity":["error",1]}' \
  --format unix \
  plugins/notifications-backend/src/service/router.ts \
  plugins/catalog-backend/src/service/DefaultEntitiesCatalog.ts \
  >"$eslint_out" 2>&1 || true

set +e
yarn lint:circular-deps >"$madge_out" 2>&1
set -e

mui_count="$(
  rg -c --glob '!**/node_modules/**' \
    "@material-ui/(core|icons|lab)(/[^'\"]*)?['\"]" \
    packages/app/src packages/app-legacy/src packages/core-components/src packages/app-defaults/src \
    | awk -F: '{s+=$2} END {print s+0}'
)"

# The example frontend package is example-app. There is no workspace named app.
yarn workspace example-app build

vendor_bytes="$(
  node -e '
    const fs = require("fs");
    const path = require("path");
    const root = "packages/app/dist";
    const files = [];
    function walk(dir) {
      for (const name of fs.readdirSync(dir)) {
        const full = path.join(dir, name);
        const stat = fs.statSync(full);
        if (stat.isDirectory()) walk(full);
        else if (name.endsWith(".js")) files.push({ full, size: stat.size, name });
      }
    }
    walk(root);
    const vendor = files.filter(f => /vendor/i.test(f.name));
    const pool = vendor.length ? vendor : files;
    if (!pool.length) {
      console.error("no javascript emitted under " + root);
      process.exit(1);
    }
    pool.sort((a, b) => b.size - a.size);
    process.stdout.write(String(pool[0].size));
  '
)"

query_sites="$(rg -n "queryWithPaging\\(" plugins/catalog-backend-module-github/src/lib/github.ts | wc -l | tr -d ' ')"

ESLINT_OUT="$eslint_out" MADGE_OUT="$madge_out" \
MUI_COUNT="$mui_count" VENDOR_BYTES="$vendor_bytes" QUERY_SITES="$query_sites" \
node <<'NODE'
const fs = require('fs');

function score(text, name) {
  const match = text.match(
    new RegExp(`(?:function|method) '${name}' has a complexity of (\\d+)`),
  );
  if (!match) {
    throw new Error(`complexity score for ${name} was not in the eslint output`);
  }
  return Number(match[1]);
}

const eslint = fs.readFileSync(process.env.ESLINT_OUT, 'utf8');
const madge = fs.readFileSync(process.env.MADGE_OUT, 'utf8');
const found = madge.match(/Found (\d+) circular/);
const listed = (madge.match(/^\d+\)/gm) || []).length;
const cycleCount = found ? Number(found[1]) : listed;

const report = {
  createRouter_complexity: score(eslint, 'createRouter'),
  queryEntities_complexity: score(eslint, 'queryEntities'),
  madge_cycle_count: cycleCount,
  mui_v4_reference_count: Number(process.env.MUI_COUNT),
  frontend_bundle_size_bytes: Number(process.env.VENDOR_BYTES),
  frontend_bundle_package: 'example-app',
  github_api_calls_baseline: {
    formula: 'O(teams x pages)',
    queryWithPaging_call_sites: Number(process.env.QUERY_SITES),
    example_100_team_org:
      'With the default team page size of 25, listing 100 teams takes 4 paged organization queries. Each team whose members do not fit in one page then calls getTeamMembers, which pages again. If every team needs one extra member page, that is 4 + 100 = 104 GitHub GraphQL calls.',
  },
};

fs.writeFileSync(
  'scripts/baseline-measurements.json',
  JSON.stringify(report, null, 2) + '\n',
);
console.log(JSON.stringify(report, null, 2));
NODE
