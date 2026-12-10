# G5 Trust Baseline Decision Record

**Finding ID:** G5-TRUST-BASELINE-001  
**Assessment Date:** 2026-12-10  
**Repository Revision:** `0f1cf5e` (branch `modern/master`)  
**Measurement Method:** Static composition inspection of `packages/backend/src/index.ts`, `app-config.yaml`, and `packages/backend/Dockerfile`; cross-referenced against historical ForgeScore export  
**Scope:** `packages/backend` authentication and authorization composition; reference app-config security keys  

---

## Authoritative Composite Baseline

**Selected composite baseline score: 70**

The automated ForgeScore assessment dated 2026-12-10 against revision `0f1cf5e` reports a composite of **70**. This value is selected as the authoritative baseline because:

1. It is derived from the current repository state at a known, reproducible revision.
2. The historical score of 66 (recorded in [WO-037](wo-037-forgescore-complexity.md) on 2026-12-02 against tip `19e37e5568`) reflects an earlier snapshot; modernization work in WO-005, WO-008, WO-009, WO-016–WO-019, WO-024 landed between the two measurement points.
3. The 66 value itself acknowledges in its source document that "the score text [is] lagging" because the fork had already landed BatchedTeamMemberResolver and queryEntities decomposition that the Forge analysis had not yet consumed.

**Disposition of the historical 66:** The 66 score is preserved as a historical measurement in `wo-037-forgescore-complexity.md` and must not be deleted or averaged with 70. It is superseded — not invalidated — by the 70 baseline; the delta of +4 is a reasonable consequence of the landed modernization work. No claim of a Trust-delta uplift may be made using the 66 as the starting point for work measured against the 70 baseline.

---

## Score Source Metadata

| Field                  | Value                                                              |
|------------------------|---------------------------------------------------------------------|
| Authoritative score    | **70** (composite)                                                  |
| Score source           | Automated ForgeScore assessment — project `e888933a-47b7-403d-8e82-a0040e67b133` |
| Assessment date        | 2026-12-10                                                          |
| Repository revision    | `0f1cf5e` (`modern/master`)                                        |
| Historical score       | **66** (composite) — recorded 2026-12-02, tip `19e37e5568`        |
| Historical source      | `get_forge_score` export, preserved in `wo-037-forgescore-complexity.md` |
| Reconciliation method  | Select the later, revision-anchored value; document the delta      |

---

## Phase Targets

The following targets are recorded for planning purposes. Neither target has been achieved as of this baseline assessment.

| Metric    | Target         | Current (baseline) | Status           |
|-----------|----------------|--------------------|------------------|
| Trust     | ≥ 72           | Not yet assessed   | **Not achieved** |
| Composite | ≥ 75           | 70                 | **Not achieved** |

Subsequent security implementation work (enforcement of `dangerouslyDisableDefaultAuthPolicy`, removal of allow-all policy, guest provider hardening) must demonstrate a measurable delta from this 70 baseline before Trust and composite targets can be claimed.

---

## Security Findings Requiring Remediation Before Re-score

The composition snapshot at [`g5-backend-security-composition.json`](g5-backend-security-composition.json) records the following unsafe conditions that must be remediated before a re-score can close the gap to the ≥ 75 composite target:

1. `backend.auth.dangerouslyDisableDefaultAuthPolicy: true` is active in `app-config.yaml` and is in scope for the Docker CMD config layer.
2. `@backstage/plugin-auth-backend-module-guest-provider` is registered — anonymous guest login is enabled.
3. `@backstage/plugin-permission-backend-module-allow-all-policy` is registered — the permission system is a no-op.
4. `auth.providers.guest: {}` appears in both `create-app` production configuration templates.

---

## Constraints and Limitations

- This record does not change runtime behavior, approve production grants, implement validation, or perform the final Trust re-score.
- If a later automated assessment cannot be reproduced from the same revision, that limitation must be recorded and downstream score-delta claims must be blocked rather than estimated from an average.
- Secret values, resolved tokens, and credentials are not captured in this document or in the companion JSON snapshot.

---

## Related Artifacts

- Composition snapshot: [`docs/modernization/g5-backend-security-composition.json`](g5-backend-security-composition.json)
- Historical ForgeScore record: [`docs/modernization/wo-037-forgescore-complexity.md`](wo-037-forgescore-complexity.md)
- Backend package: [`packages/backend/README.md`](../../packages/backend/README.md)
