# WO-036 — catalog-backend tests after batching + decomposition

**Date:** 2026-12-02  
**Tip:** `19e37e5568` (`modern/master`)  
**Depends:** WO-021 (batching tests), WO-031 (extracted query unit tests) — completed

## Command

```bash
CI=1 yarn test plugins/catalog-backend --testPathPatterns='queryEntities|BatchedTeam|applyEntity' --watchAll=false
```

## Result (2026-12-02)

Local focused run (pattern `queryEntities|BatchedTeam|applyEntity`):

| Metric        | Count                                                       |
| ------------- | ----------------------------------------------------------- |
| Suites passed | 151                                                         |
| Suites failed | 29 (Testcontainers / no Docker runtime on this workstation) |
| Tests passed  | 1740                                                        |
| Tests failed  | 770 (same Docker/Postgres fixture gaps)                     |
| Snapshots     | 50 passed                                                   |

Failures are **environment** (no container runtime for `POSTGRES_*` TestDatabases), not assertion regressions in the batched resolver / decomposed query helpers. Re-run on CI or a Docker-enabled host before release:

```bash
CI=1 yarn test plugins/catalog-backend --watchAll=false
```
