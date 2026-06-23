---
name: project-architecture
description: ToDoApp data model, file responsibilities, and hard architectural constraints (zero-build, no ES modules, file:// support)
metadata:
  type: project
---

ToDoApp is a zero-build, zero-dependency static to-do app at
C:\Users\huxle\OneDrive\Desktop\ClaudeCodeKristian\ToDoApp. Full constraints are documented in
the repo's own CLAUDE.md — read that first, it is authoritative and kept in sync with the code.

Key facts worth remembering (verified directly against source as of 2026-06-22):

- Load order: `date-utils.js` -> `storage.js` -> `app.js`, plain `<script src>` tags, no
  `type="module"`. This is intentional — ES modules are blocked by CORS under `file://` in
  Chromium, and double-click-to-open is a hard requirement. Never suggest a build step, bundler,
  or npm dependency.
- Single localStorage key `todoapp.state.v1`. Shape: `{ version, buckets: [{id, name, createdAt}],
  todos: [{id, bucketId, title, priority: High|Medium|Low (default Low), completed, createdAt,
  completedAt}] }`. `storage.js` (`loadState`/`saveState`/`getDefaultState`) is the only file that
  touches `localStorage`.
- `app.js` is one closed IIFE holding all state/CRUD/render/sorting logic. Full re-render of
  `#bucketsContainer.innerHTML` on every mutation, no diffing. Event delegation only — listeners
  attached once to `bucketsContainer` (submit/click/change), dispatched via `data-action`
  attributes, never per-row listeners. Any new interactive element in a row template must go
  through this same delegation pattern.
- Aging (`daysBetween`/`formatAge` in date-utils.js) is computed live at render time from
  createdAt/completedAt/now — never persisted. `setInterval(render, 60000)` keeps it fresh.
- Sorting (recomputed every render, not stored): active tasks by priority High->Medium->Low then
  createdAt ascending; completed tasks by completedAt descending.
- Bucket deletion cascades (deletes bucket + all todos with that bucketId), confirm()-gated, no
  "uncategorized" fallback — never leave orphaned bucketId references.
- XSS: task titles/bucket names go through `escapeHtml()` in app.js before insertion into
  innerHTML template strings — preserve this in any new template.
- Duplicate bucket names (case-insensitive) are blocked via `alert()` in `addBucket`.

See [[features-implemented]] for what already exists (don't re-suggest) and
[[features-suggested-history]] for prior suggestions and outcomes.
