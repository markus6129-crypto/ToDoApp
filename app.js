(function () {
  let state = null;
  let currentView = "active"; // "active" | "completed"
  let searchQuery = ""; // free-text task filter, not persisted
  let editingTarget = null; // { type: "todo" | "bucket", id } | null, not persisted

  const bucketsContainer = document.getElementById("bucketsContainer");
  const addBucketForm = document.getElementById("addBucketForm");
  const newBucketNameInput = document.getElementById("newBucketName");
  const tabActiveBtn = document.getElementById("tabActive");
  const tabCompletedBtn = document.getElementById("tabCompleted");
  const taskSearchInput = document.getElementById("taskSearch");

  const PRIORITY_RANK = { High: 0, Medium: 1, Low: 2 };

  function genId(prefix) {
    return prefix + "_" + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  }

  function escapeHtml(str) {
    const div = document.createElement("div");
    div.textContent = str;
    return div.innerHTML;
  }

  function persist() {
    Storage.saveState(state);
  }

  // ---- Bucket CRUD ----

  function addBucket(name) {
    const trimmed = name.trim();
    if (!trimmed) return;
    const exists = state.buckets.some(
      (b) => b.name.toLowerCase() === trimmed.toLowerCase()
    );
    if (exists) {
      alert('A bucket named "' + trimmed + '" already exists.');
      return;
    }
    state.buckets.push({
      id: genId("b"),
      name: trimmed,
      createdAt: DateUtils.todayISO(),
    });
    persist();
    render();
  }

  function deleteBucket(bucketId) {
    const bucket = state.buckets.find((b) => b.id === bucketId);
    if (!bucket) return;
    const taskCount = state.todos.filter((t) => t.bucketId === bucketId).length;
    const message =
      taskCount > 0
        ? 'This bucket has ' + taskCount + ' task(s). Deleting it will also delete its tasks. Continue?'
        : 'Delete bucket "' + bucket.name + '"?';
    if (!confirm(message)) return;
    state.buckets = state.buckets.filter((b) => b.id !== bucketId);
    state.todos = state.todos.filter((t) => t.bucketId !== bucketId);
    persist();
    render();
  }

  function updateBucketName(bucketId, name) {
    const bucket = state.buckets.find((b) => b.id === bucketId);
    if (!bucket) return;
    const trimmed = name.trim();
    if (trimmed && trimmed.toLowerCase() !== bucket.name.toLowerCase()) {
      const exists = state.buckets.some(
        (b) => b.id !== bucketId && b.name.toLowerCase() === trimmed.toLowerCase()
      );
      if (exists) {
        alert('A bucket named "' + trimmed + '" already exists.');
      } else {
        bucket.name = trimmed;
      }
    }
    persist();
    render();
  }

  // ---- Todo CRUD ----

  function addTodo(bucketId, title) {
    const trimmed = title.trim();
    if (!trimmed) return;
    state.todos.push({
      id: genId("t"),
      bucketId: bucketId,
      title: trimmed,
      priority: "Low",
      completed: false,
      createdAt: DateUtils.todayISO(),
      completedAt: null,
      dueDate: null,
    });
    persist();
    render();
  }

  function updateTodoTitle(todoId, title) {
    const todo = state.todos.find((t) => t.id === todoId);
    if (!todo) return;
    const trimmed = title.trim();
    if (trimmed) todo.title = trimmed;
    persist();
    render();
  }

  function setPriority(todoId, priority) {
    const todo = state.todos.find((t) => t.id === todoId);
    if (!todo) return;
    todo.priority = priority;
    persist();
    render();
  }

  function setDueDate(todoId, dueDate) {
    const todo = state.todos.find((t) => t.id === todoId);
    if (!todo) return;
    todo.dueDate = dueDate || null;
    persist();
    render();
  }

  function toggleComplete(todoId) {
    const todo = state.todos.find((t) => t.id === todoId);
    if (!todo) return;
    todo.completed = !todo.completed;
    todo.completedAt = todo.completed ? DateUtils.todayISO() : null;
    persist();
    render();
  }

  function deleteTodo(todoId) {
    state.todos = state.todos.filter((t) => t.id !== todoId);
    persist();
    render();
  }

  // ---- Inline editing (title/name only; not persisted as its own state) ----

  function startEditing(type, id) {
    editingTarget = { type: type, id: id };
    render();
  }

  function cancelEdit() {
    editingTarget = null;
    render();
  }

  function commitEdit(value) {
    if (!editingTarget) return;
    const target = editingTarget;
    editingTarget = null;
    if (target.type === "todo") {
      updateTodoTitle(target.id, value);
    } else {
      updateBucketName(target.id, value);
    }
  }

  // ---- Sorting ----

  function dueDateSortValue(todo) {
    return todo.dueDate ? new Date(todo.dueDate).getTime() : Infinity;
  }

  function sortActiveTasks(todos) {
    return todos.slice().sort((a, b) => {
      const rankDiff = PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority];
      if (rankDiff !== 0) return rankDiff;
      const dueDiff = dueDateSortValue(a) - dueDateSortValue(b);
      if (dueDiff !== 0) return dueDiff;
      return new Date(a.createdAt) - new Date(b.createdAt);
    });
  }

  function sortCompletedTasks(todos) {
    return todos.slice().sort((a, b) => new Date(b.completedAt) - new Date(a.completedAt));
  }

  // ---- Age & due date label helpers ----

  function ageLabelActive(days) {
    if (days <= 0) return "Opened today";
    if (days === 1) return "1 day open";
    return days + " days open";
  }

  function ageLabelTook(days) {
    if (days <= 0) return "Took less than a day";
    if (days === 1) return "Took 1 day";
    return "Took " + days + " days";
  }

  function ageLabelCompletedAgo(days) {
    if (days <= 0) return "Completed today";
    if (days === 1) return "Completed 1 day ago";
    return "Completed " + days + " days ago";
  }

  function isOverdue(todo) {
    if (!todo.dueDate || todo.completed) return false;
    return DateUtils.daysBetween(DateUtils.todayISO(), todo.dueDate) < 0;
  }

  function dueLabel(todo) {
    if (!todo.dueDate) return "";
    const diff = DateUtils.daysBetween(DateUtils.todayISO(), todo.dueDate);
    if (diff === 0) return "Due today";
    if (diff > 0) return "Due in " + diff + " day" + (diff === 1 ? "" : "s");
    const overdueDays = -diff;
    return "Overdue by " + overdueDays + " day" + (overdueDays === 1 ? "" : "s");
  }

  // ---- Rendering ----

  function renderTaskTitle(todo) {
    if (editingTarget && editingTarget.type === "todo" && editingTarget.id === todo.id) {
      return (
        '<input type="text" class="edit-input" data-action="edit-todo-title" ' +
          'data-todo-id="' + todo.id + '" value="' + escapeHtml(todo.title) + '" />'
      );
    }
    return (
      '<span class="task-title" data-action="start-edit-title" data-todo-id="' + todo.id + '" title="Click to edit">' +
        escapeHtml(todo.title) +
      '</span>'
    );
  }

  function renderBucketName(bucket) {
    if (editingTarget && editingTarget.type === "bucket" && editingTarget.id === bucket.id) {
      return (
        '<input type="text" class="edit-input bucket-name-input" data-action="edit-bucket-name" ' +
          'data-bucket-id="' + bucket.id + '" value="' + escapeHtml(bucket.name) + '" />'
      );
    }
    return (
      '<h2 data-action="start-edit-bucket-name" data-bucket-id="' + bucket.id + '" title="Click to rename">' +
        escapeHtml(bucket.name) +
      '</h2>'
    );
  }

  function renderTaskRowActive(todo) {
    const today = DateUtils.todayISO();
    const days = DateUtils.daysBetween(todo.createdAt, today);
    const overdue = isOverdue(todo);
    const due = dueLabel(todo);
    return (
      '<li class="task-row priority-' + todo.priority.toLowerCase() + (overdue ? " overdue" : "") +
        '" data-todo-id="' + todo.id + '">' +
        '<input type="checkbox" data-action="toggle-complete" data-todo-id="' + todo.id + '" />' +
        renderTaskTitle(todo) +
        '<select data-action="set-priority" data-todo-id="' + todo.id + '">' +
          '<option value="High"' + (todo.priority === "High" ? " selected" : "") + '>High</option>' +
          '<option value="Medium"' + (todo.priority === "Medium" ? " selected" : "") + '>Medium</option>' +
          '<option value="Low"' + (todo.priority === "Low" ? " selected" : "") + '>Low</option>' +
        '</select>' +
        '<input type="date" class="due-date-input" data-action="set-due-date" data-todo-id="' + todo.id + '" value="' + (todo.dueDate || "") + '" />' +
        (due ? '<span class="due-label">' + due + '</span>' : "") +
        '<span class="task-age" title="Created ' + DateUtils.formatDate(todo.createdAt) + '">' + ageLabelActive(days) + '</span>' +
        '<button class="icon-btn delete-task-btn" data-action="delete-task" data-todo-id="' + todo.id + '" title="Delete task">✕</button>' +
      '</li>'
    );
  }

  function renderTaskRowCompleted(todo) {
    const today = DateUtils.todayISO();
    const tookDays = DateUtils.daysBetween(todo.createdAt, todo.completedAt);
    const agoDays = DateUtils.daysBetween(todo.completedAt, today);
    const tooltip = "Created " + DateUtils.formatDate(todo.createdAt) + " · Completed " + DateUtils.formatDate(todo.completedAt);
    return (
      '<li class="task-row completed priority-' + todo.priority.toLowerCase() + '" data-todo-id="' + todo.id + '">' +
        '<input type="checkbox" data-action="toggle-complete" data-todo-id="' + todo.id + '" checked />' +
        renderTaskTitle(todo) +
        '<span class="priority-badge">' + todo.priority + '</span>' +
        '<span class="task-age" title="' + tooltip + '">' + ageLabelTook(tookDays) + ' · ' + ageLabelCompletedAgo(agoDays) + '</span>' +
        '<button class="icon-btn delete-task-btn" data-action="delete-task" data-todo-id="' + todo.id + '" title="Delete task">✕</button>' +
      '</li>'
    );
  }

  function renderBucketCard(bucket, view) {
    const query = searchQuery.toLowerCase();
    let tasks = state.todos.filter(
      (t) =>
        t.bucketId === bucket.id &&
        t.completed === (view === "completed") &&
        (!query || t.title.toLowerCase().includes(query))
    );
    let tasksHtml;
    let rowFn;

    if (view === "active") {
      tasks = sortActiveTasks(tasks);
      rowFn = renderTaskRowActive;
    } else {
      tasks = sortCompletedTasks(tasks);
      rowFn = renderTaskRowCompleted;
    }

    if (tasks.length === 0) {
      let emptyMsg;
      if (searchQuery) {
        emptyMsg = 'No tasks match "' + escapeHtml(searchQuery) + '".';
      } else {
        emptyMsg = view === "active" ? "No active tasks." : "No completed tasks.";
      }
      tasksHtml = '<li class="empty-row">' + emptyMsg + '</li>';
    } else {
      tasksHtml = tasks.map(rowFn).join("");
    }

    const addTaskRow =
      view === "active"
        ? '<form class="add-task-form" data-action="add-task" data-bucket-id="' + bucket.id + '">' +
            '<input type="text" class="new-task-input" placeholder="Add a task..." autocomplete="off" />' +
            '<button type="submit">Add</button>' +
          '</form>'
        : "";

    return (
      '<section class="bucket-card" data-bucket-id="' + bucket.id + '">' +
        '<div class="bucket-header">' +
          renderBucketName(bucket) +
          '<button class="icon-btn delete-bucket-btn" data-action="delete-bucket" data-bucket-id="' + bucket.id + '" title="Delete bucket">✕</button>' +
        '</div>' +
        addTaskRow +
        '<ul class="task-list">' + tasksHtml + '</ul>' +
      '</section>'
    );
  }

  function render() {
    tabActiveBtn.classList.toggle("active", currentView === "active");
    tabCompletedBtn.classList.toggle("active", currentView === "completed");
    addBucketForm.style.display = currentView === "active" ? "" : "none";

    if (state.buckets.length === 0) {
      bucketsContainer.innerHTML =
        '<p class="empty-state">No buckets yet — add one above to get started.</p>';
      return;
    }

    if (currentView === "completed") {
      const anyCompleted = state.todos.some((t) => t.completed);
      if (!anyCompleted) {
        bucketsContainer.innerHTML = '<p class="empty-state">No completed tasks yet.</p>';
        return;
      }
    }

    bucketsContainer.innerHTML = state.buckets
      .map((bucket) => renderBucketCard(bucket, currentView))
      .join("");

    if (editingTarget) {
      const input = bucketsContainer.querySelector(".edit-input");
      if (input) {
        input.focus();
        input.select();
      }
    }
  }

  // ---- Event wiring ----

  function initEventListeners() {
    addBucketForm.addEventListener("submit", function (e) {
      e.preventDefault();
      addBucket(newBucketNameInput.value);
      newBucketNameInput.value = "";
      newBucketNameInput.focus();
    });

    tabActiveBtn.addEventListener("click", function () {
      currentView = "active";
      render();
    });

    tabCompletedBtn.addEventListener("click", function () {
      currentView = "completed";
      render();
    });

    taskSearchInput.addEventListener("input", function () {
      searchQuery = taskSearchInput.value.trim();
      render();
    });

    bucketsContainer.addEventListener("submit", function (e) {
      const form = e.target.closest('[data-action="add-task"]');
      if (!form) return;
      e.preventDefault();
      const input = form.querySelector(".new-task-input");
      addTodo(form.dataset.bucketId, input.value);
    });

    bucketsContainer.addEventListener("click", function (e) {
      const deleteBucketBtn = e.target.closest('[data-action="delete-bucket"]');
      if (deleteBucketBtn) {
        deleteBucket(deleteBucketBtn.dataset.bucketId);
        return;
      }
      const deleteTaskBtn = e.target.closest('[data-action="delete-task"]');
      if (deleteTaskBtn) {
        deleteTodo(deleteTaskBtn.dataset.todoId);
        return;
      }
      const titleSpan = e.target.closest('[data-action="start-edit-title"]');
      if (titleSpan) {
        startEditing("todo", titleSpan.dataset.todoId);
        return;
      }
      const bucketNameEl = e.target.closest('[data-action="start-edit-bucket-name"]');
      if (bucketNameEl) {
        startEditing("bucket", bucketNameEl.dataset.bucketId);
        return;
      }
    });

    bucketsContainer.addEventListener("change", function (e) {
      const checkbox = e.target.closest('[data-action="toggle-complete"]');
      if (checkbox) {
        toggleComplete(checkbox.dataset.todoId);
        return;
      }
      const select = e.target.closest('[data-action="set-priority"]');
      if (select) {
        setPriority(select.dataset.todoId, select.value);
        return;
      }
      const dueInput = e.target.closest('[data-action="set-due-date"]');
      if (dueInput) {
        setDueDate(dueInput.dataset.todoId, dueInput.value);
        return;
      }
    });

    bucketsContainer.addEventListener("keydown", function (e) {
      const input = e.target.closest('[data-action="edit-todo-title"], [data-action="edit-bucket-name"]');
      if (!input) return;
      if (e.key === "Enter") {
        e.preventDefault();
        commitEdit(input.value);
      } else if (e.key === "Escape") {
        e.preventDefault();
        cancelEdit();
      }
    });

    bucketsContainer.addEventListener("focusout", function (e) {
      const input = e.target.closest('[data-action="edit-todo-title"], [data-action="edit-bucket-name"]');
      if (!input) return;
      commitEdit(input.value);
    });
  }

  function init() {
    state = Storage.loadState();
    initEventListeners();
    render();
    // Keep relative aging text fresh if the tab is left open across midnight.
    setInterval(render, 60000);
  }

  document.addEventListener("DOMContentLoaded", init);
})();
