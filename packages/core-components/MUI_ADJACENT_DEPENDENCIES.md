# Known MUI-adjacent dependencies (WO-030)

`@material-ui/core`, `@material-ui/icons`, and `@material-ui/lab` **remain** in
`packages/core-components/package.json` because ~97 source files under
`packages/core-components/src` still import `@material-ui/*` (migration incomplete
relative to the WO-030 assumption that all four packages were fully migrated).

`@material-table/core` remains and transitively expects Material UI v4. It is kept
intentionally until Table is migrated off `@material-table/core`.

Follow-up: finish core-components BUI migration, then remove `@material-ui/*` and
re-evaluate `@material-table/core`.

Tracking issue: https://github.com/chetas-opsera/Backstage_Modern/issues/25
