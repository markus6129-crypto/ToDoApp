---
name: features-implemented
description: Checklist of ToDoApp features that already exist, to avoid re-suggesting them
metadata:
  type: project
---

Confirmed implemented as of 2026-06-22 (by reading app.js, storage.js, date-utils.js, index.html,
style.css directly):

- Buckets: add (with case-insensitive duplicate-name blocking via alert), delete (confirm()-gated,
  cascades to delete contained todos, no fallback bucket).
- Todos: add (default priority Low), delete, toggle complete/incomplete (sets/clears
  completedAt), set priority (High/Medium/Low via inline `<select>` per row).
- Two views: Active tab and Completed tab, switched via `currentView` in-memory var, re-rendered
  on switch.
- Sorting: active by priority then createdAt asc; completed by completedAt desc. Recomputed every
  render, never persisted.
- Live aging labels: "Opened today/N days open" (active), "Took N days · Completed N days ago"
  (completed) — computed fresh via date-utils.js, refreshed every 60s via setInterval.
- Priority color-coding via CSS classes `.priority-high/medium/low` on `.task-row` (left border
  color), plus a `.priority-badge` shown only in completed view.
- XSS-safe rendering via escapeHtml() for all user-entered text.
- Empty states for: no buckets at all, no active tasks in a bucket, no completed tasks in a
  bucket, no completed tasks anywhere.

NOT implemented (confirmed by reading, not assumed) — these are open territory for suggestions:
- No editing of existing task titles or bucket names after creation (only delete + recreate).
- No due dates, no tags/labels beyond priority, no notes/descriptions on tasks.
- No search or filter (by text, priority, bucket, or date).
- No drag-and-drop reordering (manual sort overrides priority/date sort).
- No export/import or backup/restore of state.
- No multi-device sync (single localStorage key, single browser/profile only).
- No keyboard shortcuts.
- No undo for delete (delete is immediate after confirm(), no toast/undo window).
- No per-bucket stats/insights (e.g., completion rate, average time-to-complete).
- No bucket reordering or archiving (deleted only).

Re-verify this list by reading the actual files before relying on it in a future session —
update this memory if the code has moved on.
