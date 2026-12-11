---
'@backstage/plugin-catalog-backend-module-github': patch
---

GitHub organization providers now consume user and team data one page at a time rather than accumulating all pages before processing. Team member overflow is resolved per team-list page. Final catalog entity outputs and full-mutation payloads are unchanged.
