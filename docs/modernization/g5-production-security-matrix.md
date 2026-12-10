# G5 Production Security Permission Matrix

This document defines the approved permission grants for the reference production
backend. The `ReferencePermissionPolicy` enforces this matrix; any permission not
listed here returns DENY by default.

## Approved Grants

| Permission Name | Decision | Plugin ID | Resource Type | Rule | Notes |
|---|---|---|---|---|---|
| `catalog.entity.read` | ALLOW | — | — | — | Authenticated users may read all catalog entities |
| `catalog.entity.validate` | ALLOW | — | — | — | Authenticated users may validate entity YAML |
| `catalog.location.read` | ALLOW | — | — | — | Authenticated users may read catalog locations |
| `catalog.location.analyze` | ALLOW | — | — | — | Authenticated users may analyze catalog locations |
| `scaffolder.task.create` | ALLOW | — | — | — | Authenticated users may execute software templates |
| `scaffolder.template.dry-run` | ALLOW | — | — | — | Authenticated users may dry-run inline templates |
| `scaffolder.template.parameter.read` | ALLOW | — | — | — | Authenticated users may read template parameters |
| `scaffolder.template.step.read` | ALLOW | — | — | — | Authenticated users may read template steps |
| `scaffolder.task.read` | CONDITIONAL | `scaffolder` | `scaffolder-task` | `IS_TASK_OWNER` | Users may read only their own tasks |
| `scaffolder.task.cancel` | CONDITIONAL | `scaffolder` | `scaffolder-task` | `IS_TASK_OWNER` | Users may cancel only their own tasks |

## Denied Grants (by default)

All permissions not in the table above are denied, including:

- `catalog.entity.create` — catalog entity creation (requires separate admin grant)
- `catalog.entity.delete` — catalog entity deletion (requires separate admin grant)
- `catalog.entity.refresh` — catalog entity refresh trigger (requires separate admin grant)
- `catalog.location.create` — catalog location creation (requires separate admin grant)
- `catalog.location.delete` — catalog location deletion (requires separate admin grant)
- `catalog.ingestion.read` — ingestion status (admin only)
- `catalog.ingestion.manage` — ingestion management (admin only)
- `scaffolder.action.execute` — direct scaffolder action execution (admin only)
- `scaffolder.template.management` — template management operations (admin only)

## Identity Requirement

All grants require an authenticated identity. Requests without a resolved user
identity are denied unconditionally.

## Conditional Decision Structure

For CONDITIONAL grants the policy returns a `ConditionalPolicyDecision` with:

- `result`: `CONDITIONAL`
- `pluginId`: as listed in the table
- `resourceType`: as listed in the table
- `conditions.rule`: as listed in the table
- `conditions.params.createdBy`: the requesting user's entity ref

This passes ownership evaluation to the plugin's condition applier, ensuring that
the resource (e.g. a scaffolder task) is loaded and checked before access is granted.
