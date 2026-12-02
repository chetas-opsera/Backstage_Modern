# queryEntities latency parity (WO-032)

**Date:** 2026-12-02  
**Tip:** post-PR `#29` on `chetas-opsera/Backstage_Modern`  
**Harness:** `queryEntities.bench.ts` (manual; not part of regular CI)

## Environment

| Item                    | Value                                                     |
| ----------------------- | --------------------------------------------------------- |
| Hardware                | local agent workstation                                   |
| Docker / Testcontainers | unavailable this session                                  |
| Backends attempted      | `SQLITE_3` (in-process); `POSTGRES_*` / `MYSQL_*` skipped |

## Dataset / patterns

Harness seeds ≥1000 entities across Component/API/System/Resource/User/Group and measures:

1. Unfiltered first page
2. Filtered by `kind=Component`
3. Full-text search
4. Multi-field ordering (`metadata.name`)
5. Forward cursor pagination
6. Backward pagination (`isPrevious`)

Warmup: 10 iterations; measurement: 100 iterations; metrics: p50 / p95 / p99 via `performance.now()`.

## Results

### Smoke (this session)

`WO032_RUN=1 WO032_ENTITY_COUNT=30 WO032_SAMPLES=3` on `SQLITE_3` — harness PASS (6 patterns). Absolute ms are warm-cache local numbers, **not** a ±5% parity verdict (no pre-decomposition baseline on this fork):

| Pattern                 | p50 (ms) | p95 (ms) | p99 (ms) |
| ----------------------- | -------: | -------: | -------: |
| unfiltered-first-page   |     0.19 |     0.21 |     0.21 |
| filtered-kind-component |     0.34 |     0.34 |     0.34 |
| full-text-search        |     0.28 |     0.30 |     0.30 |
| order-metadata-name     |     0.29 |     0.35 |     0.35 |
| forward-cursor          |     0.12 |     0.15 |     0.15 |
| backward-cursor         |     0.11 |     0.11 |     0.11 |

| Backend                | ±5% vs baseline | Notes                         |
| ---------------------- | --------------- | ----------------------------- |
| SQLITE_3 (n=1000 full) | DEFERRED        | capture baseline on same host |
| POSTGRES_18            | SKIPPED         | no container runtime          |
| MYSQL_8                | SKIPPED         | no container runtime          |

PostgreSQL `EXPLAIN ANALYZE` CTE-inlining check: **not run** (requires Postgres container).

## How to complete quantitatively

```bash
# Gated behind WO032_RUN so default yarn test skips the harness
WO032_RUN=1 WO032_ENTITY_COUNT=1000 WO032_SAMPLES=100 \
  CI=1 yarn test plugins/catalog-backend/src/service/__benchmarks__/queryEntities.bench.test.ts --watchAll=false

# Multi-DB (Docker required):
WO032_RUN=1 WO032_DB_IDS=POSTGRES_18,MYSQL_8,SQLITE_3 \
  CI=1 yarn test plugins/catalog-backend/src/service/__benchmarks__/queryEntities.bench.test.ts --watchAll=false
```

Pass criterion: ≤ ±5% vs pre-decomposition baseline on the same host.
