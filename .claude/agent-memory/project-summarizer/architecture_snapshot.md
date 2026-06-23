---
name: architecture-snapshot
description: ToDoApp file-by-file architecture, data model, and rendering/event patterns as verified directly against source (not just CLAUDE.md)
metadata:
  type: project
---

Verified 2026-06-22 by reading all 5 source files directly (index.html, date-utils.js, storage.js, app.js, style.css). CLAUDE.md's architecture description is accurate — no discrepancies found between documented behavior and actual code. Full file set is exactly: index.html, date-utils.js, storage.js, app.js, style.css, CLAUDE.md, plus .claude/ config dir. No package.json, no README, no git repo, no other assets.

**Load order**: index.html loads `date-utils.js` → `storage.js` → `app.js` as plain (non-module) script tags, in that order, at the end of `<body>`.

**Data model** (single localStorage key `todoapp.state.v1`, written via `Storage.saveState`):
```js
{ version: 1,
  buckets: [{ id, name, createdAt }],
  todos:   [{ id, bucketId, title, priority /* "High"|"Medium"|"Low", default "Low" */,
              completed, createdAt, completedAt /* null until completed */ }] }
```
Note: priority values are capitalized strings ("High"/"Medium"/"Low") used directly as object keys in `PRIORITY_RANK = { High: 0, Medium: 1, Low: 2 }` in app.js. CSS classes lowercase them (`priority-high` etc.) via `todo.priority.toLowerCase()`.

**ID generation**: `genId(prefix)` in app.js = `prefix + "_" + Date.now().toString(36) + Math.random().toString(36).slice(2,7)`. Buckets get `"b_..."` ids, todos get `"t_..."` ids. Not in CLAUDE.md but a useful implementation detail.

**Duplicate bucket name guard**: `addBucket` in app.js rejects case-insensitive duplicate bucket names via `alert()` — not documented in CLAUDE.md, worth knowing if extending bucket creation logic.

**Render entry points / triggers**: every CRUD function (addBucket, deleteBucket, addTodo, setPriority, toggleComplete, deleteTodo) calls `persist()` then `render()` synchronously. Additionally `init()` sets `setInterval(render, 60000)` purely to keep relative aging text ("2 days open") fresh if a tab is left open across midnight — this is a periodic re-render with no state mutation, easy to miss when scanning for "what triggers render."

**View state**: `currentView` ("active"|"completed") is in-memory only in app.js's closure, not persisted — always resets to "active" tab on reload.

**Event delegation**: three listeners on `bucketsContainer` — `submit` (add-task forms via `data-action="add-task"`), `click` (delete-bucket/delete-task via `data-action`), `change` (toggle-complete checkbox + set-priority select). Plus two non-delegated listeners attached once at init: `addBucketForm` submit, and the two tab buttons' click handlers (these are static DOM elements from index.html, not dynamically generated, so no delegation needed there).

**escapeHtml implementation**: uses the textContent/innerHTML trick — `div.textContent = str; return div.innerHTML;` — applied to `todo.title` and `bucket.name` only at render time in the row/card template strings (`renderTaskRowActive`, `renderTaskRowCompleted`, `renderBucketCard`).

**Sorting**: confirmed exactly as CLAUDE.md states — active tasks: priority rank asc then createdAt asc (oldest first); completed tasks: completedAt desc (most recent first). Implemented in `sortActiveTasks`/`sortCompletedTasks` in app.js, recomputed every render, never persisted.

**Bucket deletion cascade**: `deleteBucket` confirms via `confirm()` with a message that varies based on whether the bucket has tasks (pluralized task count), then filters both `state.buckets` and `state.todos` by bucketId. No orphaned todos possible.

**Aging computed at render time, never stored**: `date-utils.js` exports pure functions `todayISO, daysBetween, formatAge, formatDate` (note: `formatAge` itself is unused by app.js — app.js defines its own three label variants `ageLabelActive`, `ageLabelTook`, `ageLabelCompletedAgo` instead, all wrapping `DateUtils.daysBetween`). This is a minor dead-code/duplication note worth flagging if asked about cleanup — `DateUtils.formatAge` exists but nothing calls it.

**Styling**: style.css priority color-coding via border-left-color on `.task-row.priority-high/medium/low`; completed rows get reduced opacity + strikethrough title. No CSS frameworks, hand-rolled flexbox layout, max-width 720px centered single-column.
