/* ════════════════════════════════════════════════════════════
   薄弱点状态管理（WeakPointStore）
   ──────────────────────────────────────
   统一管理 weakPhonemes / weakWords / weakGrammar 的读写。
   app.js 中的全局变量保留兼容，但所有操作逻辑集中于此。
   Flutter 生成时映射为 ChangeNotifier / Riverpod State。
   ════════════════════════════════════════════════════════════ */

const WeakPointStore = (() => {
  /* ── 内部状态 ── */
  let _weakPhonemes = [];
  let _weakWords = [];
  let _weakGrammar = [];
  let _lowScoreCount = 0;

  /* ── 订阅者 ── */
  const _listeners = { phonemes: [], words: [], grammar: [] };

  function _notify(type) {
    _listeners[type].forEach(fn => {
      try { fn(_getSnapshot(type)); } catch {}
    });
  }

  function _getSnapshot(type) {
    if (type === "phonemes") return [..._weakPhonemes];
    if (type === "words") return [..._weakWords];
    if (type === "grammar") return [..._weakGrammar];
    return null;
  }

  /* ── 持久化 ── */
  function persist() {
    try {
      STORE.setJSON(STORE.KEYS.WEAK_POINTS, {
        lowScoreCount: _lowScoreCount,
        weakPhonemes: _weakPhonemes,
        weakWords: _weakWords,
        weakGrammar: _weakGrammar,
        lastUpdate: new Date().toISOString().slice(0, 10),
      });
    } catch {}
  }

  function load() {
    try {
      const data = STORE.getJSON(STORE.KEYS.WEAK_POINTS, {});
      const today = new Date().toISOString().slice(0, 10);
      /* 只恢复当天的薄弱点，跨天清零 */
      if (data.lastUpdate === today) {
        _lowScoreCount = data.lowScoreCount || 0;
        _weakPhonemes = data.weakPhonemes || [];
        _weakWords = data.weakWords || [];
        _weakGrammar = data.weakGrammar || [];
      } else {
        _lowScoreCount = 0;
        _weakPhonemes = [];
        _weakWords = [];
        _weakGrammar = [];
      }
    } catch {}
  }

  /* ── 音标薄弱点 ── */
  function addPhoneme(phoneme) {
    if (!_weakPhonemes.includes(phoneme)) {
      _weakPhonemes.push(phoneme);
      persist();
      _notify("phonemes");
    }
  }

  function clearPhonemes() {
    _weakPhonemes = [];
    persist();
    _notify("phonemes");
  }

  /* ── 单词薄弱点 ── */
  function addWord(word) {
    if (!_weakWords.includes(word)) {
      _weakWords.push(word);
      persist();
      _notify("words");
    }
  }

  function clearWord(word) {
    _weakWords = _weakWords.filter(w => w !== word);
    persist();
    _notify("words");
  }

  /* ── 语法薄弱点 ── */
  function addGrammar(grammar) {
    if (!_weakGrammar.includes(grammar)) {
      _weakGrammar.push(grammar);
      persist();
      _notify("grammar");
    }
  }

  function clearGrammar(grammar) {
    _weakGrammar = _weakGrammar.filter(g => g !== grammar);
    persist();
    _notify("grammar");
  }

  /* ── 低分计数 ── */
  function incrementLowScore() {
    _lowScoreCount++;
    persist();
  }

  function resetLowScore() {
    _lowScoreCount = 0;
    persist();
  }

  /* ── 订阅 ── */
  function on(type, fn) {
    if (!_listeners[type]) return () => {};
    _listeners[type].push(fn);
    return () => {
      _listeners[type] = _listeners[type].filter(f => f !== fn);
    };
  }

  /* ── 快照 ── */
  function snapshot() {
    return {
      weakPhonemes: [..._weakPhonemes],
      weakWords: [..._weakWords],
      weakGrammar: [..._weakGrammar],
      lowScoreCount: _lowScoreCount,
    };
  }

  /* ── 同步到全局变量（兼容 app.js 旧代码） ── */
  function syncToGlobals() {
    /* 这些全局变量在 app.js 中声明，此处仅同步值 */
    if (typeof weakPhonemes !== "undefined") weakPhonemes = _weakPhonemes;
    if (typeof weakWords !== "undefined") weakWords = _weakWords;
    if (typeof weakGrammar !== "undefined") weakGrammar = _weakGrammar;
    if (typeof lessonLowScoreCount !== "undefined") lessonLowScoreCount = _lowScoreCount;
  }

  /* ── 从全局变量同步回（兼容 app.js 旧代码直接修改全局变量的场景） ── */
  function syncFromGlobals() {
    if (typeof weakPhonemes !== "undefined") _weakPhonemes = weakPhonemes;
    if (typeof weakWords !== "undefined") _weakWords = weakWords;
    if (typeof weakGrammar !== "undefined") _weakGrammar = weakGrammar;
    if (typeof lessonLowScoreCount !== "undefined") _lowScoreCount = lessonLowScoreCount;
  }


  /* ---- Phoneme score history: data foundation for weak-point recommendations ---- */
  const PHONEME_SCORE_LIMIT = 240;
  const DAY_MS = 86400000;

  function _phonemeScoreKey() {
    return (typeof STORE !== "undefined" && STORE.KEYS && STORE.KEYS.PHONEME_SCORES) || "yks_phoneme_scores";
  }

  function _normalizePhoneme(phoneme) {
    return String(phoneme || "").replace(/[\/\s]/g, "").trim();
  }

  function _readPhonemeScores() {
    try {
      const data = STORE.getJSON(_phonemeScoreKey(), []);
      return Array.isArray(data) ? data : [];
    } catch {
      return [];
    }
  }

  function _writePhonemeScores(records) {
    try {
      STORE.setJSON(_phonemeScoreKey(), records.slice(-PHONEME_SCORE_LIMIT));
    } catch {}
  }

  function recordPhonemeScore(input = {}) {
    const phoneme = _normalizePhoneme(input.phoneme);
    const score = Math.max(0, Math.min(100, Math.round(Number(input.score) || 0)));
    if (!phoneme || !score) return null;

    const record = {
      phoneme,
      score,
      word: input.word || "",
      source: input.source || "phonetics",
      createdAt: input.createdAt || Date.now(),
    };

    const records = _readPhonemeScores();
    records.push(record);
    _writePhonemeScores(records);

    if (score < 70) addPhoneme(phoneme);
    return record;
  }

  function getPhonemeScoreHistory(phoneme) {
    const target = _normalizePhoneme(phoneme);
    const records = _readPhonemeScores();
    if (!target) return records;
    return records.filter(item => item.phoneme === target);
  }

  function getTopPhonemeWeakness(limit = 3) {
    const records = _readPhonemeScores();
    const groups = new Map();

    records.forEach((item) => {
      const phoneme = _normalizePhoneme(item.phoneme);
      const score = Math.max(0, Math.min(100, Math.round(Number(item.score) || 0)));
      if (!phoneme || !score) return;
      if (!groups.has(phoneme)) groups.set(phoneme, []);
      groups.get(phoneme).push({ ...item, phoneme, score });
    });

    return [...groups.entries()].map(([phoneme, items]) => {
      const recent = items.slice(-5);
      const avg = Math.round(recent.reduce((sum, item) => sum + item.score, 0) / recent.length);
      const lowCount = items.filter(item => item.score < 70).length;
      const last = items[items.length - 1];
      const daysAgo = Math.max(0, Math.floor((Date.now() - (last.createdAt || Date.now())) / DAY_MS));
      const recencyScore = Math.max(0, 14 - daysAgo) * 2;
      const deficitScore = Math.max(0, 78 - avg) * 1.7;
      const frequencyScore = Math.min(30, lowCount * 8 + Math.max(0, items.length - 1) * 2);
      const priority = Math.round(deficitScore + frequencyScore + recencyScore);
      return {
        type: "pronunciation",
        target: phoneme,
        average: avg,
        attempts: items.length,
        lowCount,
        lastScore: last.score,
        lastAt: last.createdAt,
        priority,
        reason: `最近${recent.length}次平均${avg}分`,
        action: `去练 /${phoneme}/`,
      };
    })
      .filter(item => item.average < 82 || item.lowCount > 0)
      .sort((a, b) => b.priority - a.priority || b.lastAt - a.lastAt)
      .slice(0, limit);
  }
  return {
    load,
    persist,
    addPhoneme, clearPhonemes,
    addWord, clearWord,
    addGrammar, clearGrammar,
    incrementLowScore, resetLowScore,
    on,
    snapshot,
    recordPhonemeScore, getPhonemeScoreHistory, getTopPhonemeWeakness,
    syncToGlobals, syncFromGlobals,
    /* 直接访问（只读） */
    get phonemes() { return _weakPhonemes; },
    get words() { return _weakWords; },
    get grammar() { return _weakGrammar; },
    get lowScoreCount() { return _lowScoreCount; },
  };
})();
/* 显式暴露为全局变量 */
window.WeakPointStore = WeakPointStore;
