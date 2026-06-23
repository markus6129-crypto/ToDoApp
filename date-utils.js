window.DateUtils = (function () {
  function todayISO() {
    return new Date().toISOString();
  }

  function startOfDay(isoString) {
    const d = new Date(isoString);
    d.setHours(0, 0, 0, 0);
    return d;
  }

  function daysBetween(isoA, isoB) {
    const a = startOfDay(isoA);
    const b = startOfDay(isoB);
    return Math.round((b - a) / 86400000);
  }

  function formatAge(days) {
    if (days <= 0) return "Today";
    if (days === 1) return "1 day";
    return days + " days";
  }

  function formatDate(isoString) {
    return new Date(isoString).toLocaleDateString(undefined, {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  }

  return { todayISO, daysBetween, formatAge, formatDate };
})();
