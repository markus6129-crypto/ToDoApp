window.Storage = (function () {
  const KEY = "todoapp.state.v1";

  function getDefaultState() {
    return { version: 1, buckets: [], todos: [] };
  }

  function loadState() {
    const raw = localStorage.getItem(KEY);
    if (!raw) return getDefaultState();
    try {
      const parsed = JSON.parse(raw);
      if (!parsed || !Array.isArray(parsed.buckets) || !Array.isArray(parsed.todos)) {
        throw new Error("Malformed state shape");
      }
      return parsed;
    } catch (err) {
      console.warn("Failed to parse stored to-do state, resetting:", err);
      return getDefaultState();
    }
  }

  function saveState(state) {
    localStorage.setItem(KEY, JSON.stringify(state));
  }

  return { loadState, saveState, getDefaultState };
})();
