# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

This is a zero-build, zero-dependency static app — there is no `package.json`, no bundler, no linter, and no test suite.

**Run it:**
- Double-click `index.html` to open directly via `file://`, or
- Serve it locally and open in a browser, e.g.: `python -m http.server 3000` from this directory, then visit `http://localhost:3000/`

**Verify changes:** there is no automated test runner in this repo. Verify manually in a browser:
- Add buckets/tasks, change priorities, complete/un-complete tasks, reload the page to confirm `localStorage` persistence.
- To test aging without waiting real days, open DevTools → Application → Local Storage → edit the `createdAt`/`completedAt`/`dueDate` fields inside the `todoapp.state.v1` JSON blob, then reload.
- Click a task title or bucket name to rename it inline; confirm Enter saves, Escape reverts, and clicking away saves.
- Type in the search box and confirm tasks filter live across the current view (Active/Completed) by title substring.
- Set a due date on a task; confirm the "Due in N days"/"Overdue by N days" label and the red `.overdue` highlight appear/disappear correctly as you edit the date or toggle completion.

## Architecture

**No framework, no ES modules, by design.** Scripts are loaded as plain `<script src="...">` tags (not `type="module"`) because ES modules are blocked by CORS under `file://` in Chromium browsers, and double-click-to-open is a hard requirement. Preserve this constraint — don't introduce `import`/`export` syntax or a build step.

**Load order matters** (`index.html`): `date-utils.js` → `storage.js` → `app.js`. The first two attach a namespaced object to `window` (`window.DateUtils`, `window.Storage`); `app.js` is a self-contained IIFE that consumes them and holds all application state internally (not exposed on `window`).

**Data model** — two entity types, persisted together as one JSON blob under the single localStorage key `todoapp.state.v1`:
```js
{ version: 1,
  buckets: [{ id, name, createdAt }],
  todos:   [{ id, bucketId, title, priority /* High|Medium|Low, default Low */,
              completed, createdAt, completedAt /* null until completed */,
              dueDate /* "YYYY-MM-DD" string from <input type="date">, or null */ }] }
```
`storage.js` (`loadState`/`saveState`/`getDefaultState`) is the only module that touches `localStorage` directly; it falls back to a default empty state on missing or corrupt JSON. `app.js` calls `Storage.saveState(state)` after every mutation — there is no debouncing or diffing, every CRUD op persists immediately. `dueDate` is stored as a bare date string (not a full ISO timestamp like `createdAt`/`completedAt`) since it comes directly from a date input's `.value` and `DateUtils.daysBetween` normalizes to start-of-day anyway. Todos created before this field existed simply have `dueDate === undefined`, which every check (`!todo.dueDate`, `dueDateSortValue`) treats the same as `null` — no migration needed.

**Ephemeral UI state, never persisted**: `app.js` also holds `searchQuery` (current text-search filter) and `editingTarget` (`{ type: "todo" | "bucket", id }` or `null`, tracking which title/name is mid-inline-edit) as module-level variables alongside `currentView`. None of these three are written to `state` or `localStorage` — they reset to defaults on reload, by design.

**Rendering model**: `app.js` does a full re-render of the relevant DOM subtree (`#bucketsContainer.innerHTML = ...`) on every mutation rather than diffing — simplest correct approach at this scale. Because of this, event listeners for dynamically generated bucket/task rows are attached **once**, via delegation on `bucketsContainer` (listening for `submit`/`click`/`change`/`keydown`/`focusout` and dispatching on `data-action` attributes), not re-attached per render. When adding new interactive elements to a row template, wire them through this same delegation pattern rather than attaching listeners directly to generated nodes.

**Inline editing** (task titles, bucket names): clicking a `.task-title` span or a bucket `<h2>` (both carry `data-action="start-edit-*"`) sets the module-level `editingTarget` and calls `render()`; the row template then renders an `<input class="edit-input">` in that one spot instead of the static text. `render()` re-focuses and selects `.edit-input` after every redraw (including the 60s aging-refresh tick) so the in-progress edit survives. Commit/cancel are handled by the delegated `keydown` listener (Enter → `commitEdit()`, Escape → `cancelEdit()`) and a delegated `focusout` listener (clicking away also commits). `commitEdit` no-ops on an empty/whitespace title or bucket name (reverts instead of saving blank text) and reuses the same case-insensitive duplicate-name check as `addBucket` for bucket renames.

**Search filtering**: the `#taskSearch` input drives the module-level `searchQuery`, applied as an additional `t.title.toLowerCase().includes(...)` predicate inside `renderBucketCard`'s existing per-bucket task filter — same pipeline as the active/completed split, no new persisted state. It filters whichever view (Active or Completed) is currently shown, live on every keystroke (no debouncing, consistent with the rest of the app).

**Aging is never stored** — `date-utils.js`'s `daysBetween`/`formatAge` are pure functions computed fresh at render time from `createdAt`/`completedAt`/`now`. This is why toggling completion just flips `completed` and sets/clears `completedAt`; `createdAt` is never touched, so aging is always correct on the next render with no sync logic needed. Due-date status (`isOverdue`/`dueLabel` in `app.js`) follows the identical pattern: computed fresh from `dueDate`/`now` at render time, nothing precomputed or stored.

**Sorting** (in `app.js`, recomputed on every render, not stored): active tasks within a bucket sort by priority (High → Medium → Low), then by due date ascending as a secondary tiebreaker (tasks with no due date sort last), then by `createdAt` ascending (oldest first) as the final tiebreaker. Completed tasks sort by `completedAt` descending (most recently completed first).

**Bucket deletion cascades**: deleting a bucket with `confirm()`-confirmed intent removes the bucket *and* filters out all `todos` referencing its `bucketId` — there is no "uncategorized" fallback bucket, so don't introduce orphaned `bucketId` references when adding features.

**XSS note**: task titles and bucket names are user-supplied free text inserted into `innerHTML` template strings. They are passed through `escapeHtml()` (in `app.js`) before insertion — preserve this when touching any row/card template that includes user-entered text.

### File responsibilities
- `index.html` — page shell only: fixed containers (`#bucketsContainer`, `#addBucketForm`, `#taskSearch`, tab buttons). All dynamic markup is generated by `app.js`.
- `date-utils.js` — pure date/aging helpers, no DOM access: `todayISO`, `daysBetween`, `formatAge`, `formatDate`.
- `storage.js` — the only localStorage boundary: `loadState`, `saveState`, `getDefaultState`.
- `app.js` — everything else: in-memory `state`, bucket/todo CRUD, inline-edit state machine, search filtering, sorting, due-date/overdue helpers, rendering, event delegation, `init()` on `DOMContentLoaded`.
- `style.css` — priority color-coding is class-driven (`.priority-high/.priority-medium/.priority-low` on `.task-row`), matched to the `priority` field value lowercased. Overdue tasks get `.task-row.overdue`; inline-edit inputs share a single `.edit-input` class.
