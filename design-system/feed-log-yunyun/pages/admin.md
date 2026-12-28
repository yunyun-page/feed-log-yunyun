# Admin Page Overrides

These rules override `MASTER.md` only where admin workflows differ from the global system.

## Layout

- Reuse the same shell, surfaces, typography, and semantic tokens as the public feed.
- Keep login, compose, edit, and delete-confirmation layouts compact and readable at narrow widths.

## Forms and safety

- Retain input values and inline errors after failed submission.
- Announce errors and submission status with appropriate live regions.
- Prevent duplicate submission and do not allow cancellation while saving or deleting.
- Provide password visibility controls with accessible names and pressed state.
- Do not rely on red or green alone for success, warning, or error states.

## Accessibility

- Use visible focus states and keyboard-operable controls throughout.
- Keep destructive actions clearly labelled and separated from routine actions.
- Honor reduced motion for dialogs, uploads, and status transitions.
