/**
 * التخزين المحلي: كل التقدم والإحصاءات تبقى في متصفح المستخدم فقط،
 * دون أي خادم أو حساب.
 */
(function (root) {
  "use strict";

  var PREFIX = "nizamQuiz.v1.";
  var memory = {};
  var available = (function () {
    try {
      var key = PREFIX + "__test";
      window.localStorage.setItem(key, "1");
      window.localStorage.removeItem(key);
      return true;
    } catch (e) {
      return false;
    }
  })();

  function get(key) {
    try {
      var raw = available ? window.localStorage.getItem(PREFIX + key) : memory[key];
      return raw == null ? null : JSON.parse(raw);
    } catch (e) {
      return null;
    }
  }

  function set(key, value) {
    try {
      var raw = JSON.stringify(value);
      if (available) window.localStorage.setItem(PREFIX + key, raw);
      else memory[key] = raw;
    } catch (e) {
      /* تجاهل امتلاء التخزين */
    }
  }

  function remove(key) {
    try {
      if (available) window.localStorage.removeItem(PREFIX + key);
      else delete memory[key];
    } catch (e) {
      /* تجاهل */
    }
  }

  var DEFAULT_STATS = {
    attempts: 0,
    bestPercentage: 0,
    lastScore: 0,
    lastTotal: 100,
    lastMistakes: 0
  };

  function loadStats() {
    var stats = get("stats");
    if (!stats || typeof stats !== "object") return Object.assign({}, DEFAULT_STATS);
    return Object.assign({}, DEFAULT_STATS, stats);
  }

  /** حفظ محاولة مكتملة وتحديث الإحصاءات التراكمية. */
  function saveAttempt(score, total, mistakesCount, answers) {
    var previous = loadStats();
    var percent = total > 0 ? Math.floor((score * 100) / total) : 0;
    var next = {
      attempts: previous.attempts + 1,
      bestPercentage: Math.max(previous.bestPercentage, percent),
      lastScore: score,
      lastTotal: total,
      lastMistakes: mistakesCount
    };
    set("stats", next);
    set("lastAnswers", answers || []);
    return next;
  }

  function loadSession() {
    return get("session");
  }

  function saveSession(session) {
    set("session", session);
  }

  function clearSession() {
    remove("session");
  }

  function loadTheme() {
    var theme = get("theme");
    return theme === "dark" || theme === "light" || theme === "system" ? theme : "system";
  }

  function saveTheme(theme) {
    set("theme", theme);
  }

  function loadShuffle() {
    var value = get("shuffle");
    return value !== false;
  }

  function saveShuffle(enabled) {
    set("shuffle", !!enabled);
  }

  function loadLastAnswers() {
    var answers = get("lastAnswers");
    return Array.isArray(answers) ? answers : [];
  }

  root.NizamStorage = {
    available: available,
    get: get,
    set: set,
    remove: remove,
    loadStats: loadStats,
    saveAttempt: saveAttempt,
    loadSession: loadSession,
    saveSession: saveSession,
    clearSession: clearSession,
    loadTheme: loadTheme,
    saveTheme: saveTheme,
    loadShuffle: loadShuffle,
    saveShuffle: saveShuffle,
    loadLastAnswers: loadLastAnswers
  };
})(window);
