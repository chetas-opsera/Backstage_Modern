# WO-014: Out-of-scope MUI migrations in core-components

| Legacy                               | Replacement                    | Notes                       |
| ------------------------------------ | ------------------------------ | --------------------------- |
| `@material-ui/core/Badge`            | `NotificationBadge`            | MUI v5 overlay badge        |
| `@material-ui/core/CircularProgress` | `CircularProgress`             | BUI-token CSS/SVG           |
| `@material-ui/core/LinearProgress`   | `LinearProgress`               | BUI-token CSS               |
| `@material-ui/core/Drawer`           | `Drawer`                       | MUI v5 transitional         |
| `@material-ui/core/Snackbar`         | `Snackbar` / `SnackbarContent` | MUI v5 transitional         |
| MUI Stepper stack                    | `SimpleStepper` internals      | MUI v5 via `Stepper` module |
| `@material-ui/lab/Timeline`          | `Timeline` / `TimelineItem`    | BUI layout primitives       |

`AlertDisplay` maps `error` severity to BUI `danger` status.
