# WO-032 — queryEntities latency parity method

**Status:** method + harness notes (full multi-DB bench requires replica access)

## Target

≤ ±5% deviation at p50/p95/p99 vs pre-decomposition baseline across PostgreSQL, MySQL, SQLite.

## Harness

Use `plugins/catalog-backend` integration tests + optional replica battery from
`.agents/skills/catalog-db-performance/` when a DB replica is available.

Representative patterns:

1. Unfiltered first page
2. Filtered by kind
3. Full-text search
4. Multi-field ordering
5. Forward cursor pagination
6. Backward cursor pagination

## Local session (2026-12-02)

WO-024 orchestrator is merged (`#21`). Tip `19e37e5568`. Full latency matrix not executed in this agent session (no multi-engine replica). Re-run the catalog-db-performance skill against a staging replica before production cutover.
