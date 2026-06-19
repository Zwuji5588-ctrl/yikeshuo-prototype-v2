/* ════════════════════════════════════════════════════════════
   语法训练状态管理（GrammarStore）
   ──────────────────────────────────────
   统一管理语法训练的统计数据、薄弱分类、答题记录。
   app.js 中的 saveGrammarResult / syncGrammarTraining 逻辑集中于此。
   Flutter 生成时映射为 ChangeNotifier / Riverpod State。
   ════════════════════════════════════════════════════════════ */

const GrammarStore = (() => {
  /* ── 存储键 ── */
  const STORAGE_KEY = "yks_grammar_training";

  /* ── 默认数据 ── */
  const DEFAULT_DATA = {
    history: [],
    todayDate: "",
    todayCount: 0,
    total: 0,
    correct: 0,
    weakPoints: [],
  };

  /* ── 订阅者 ── */
  const _listeners = [];

  function _notify(data) {
    _listeners.forEach(fn => { try { fn(data); } catch {} });
  }

  /* ── 读取 ── */
  function getData() {
    return STORE.getJSON(STORAGE_KEY, DEFAULT_DATA);
  }

  /* ── 保存 ── */
  function setData(data) {
    STORE.setJSON(STORAGE_KEY, data);
    _notify(data);
  }

  /* ── 记录一次答题结果 ── */
  function recordResult(isCorrect, categoryTag) {
    const today = new Date().toDateString();
    const data = getData();

    /* 重置今日计数 */
    if (data.todayDate !== today) {
      data.todayDate = today;
      data.todayCount = 0;
    }

    data.total++;
    if (isCorrect) {
      data.correct++;
      /* 答对时清除该分类的薄弱语法点 */
      const weakName = GRAMMAR_TAG_TO_WEAK[categoryTag];
      if (weakName) WeakPointStore.clearGrammar(weakName);
    } else {
      /* 添加薄弱点到语法训练自身存储 */
      if (!data.weakPoints) data.weakPoints = [];
      if (!data.weakPoints.includes(categoryTag)) {
        data.weakPoints.push(categoryTag);
      }
      /* 同步写入全局 weakGrammar（打通今日强化推荐） */
      const weakName = GRAMMAR_TAG_TO_WEAK[categoryTag];
      if (weakName) WeakPointStore.addGrammar(weakName);
    }
    data.todayCount++;

    setData(data);
    return data;
  }

  /* ── 获取统计快照 ── */
  function getStats() {
    const data = getData();
    return {
      total: data.total || 0,
      correct: data.correct || 0,
      accuracy: data.total > 0 ? Math.round((data.correct / data.total) * 100) : 0,
      todayCount: data.todayCount || 0,
      weakPoints: data.weakPoints || [],
    };
  }

  /* ── 订阅 ── */
  function on(fn) {
    _listeners.push(fn);
    return () => {
      const idx = _listeners.indexOf(fn);
      if (idx >= 0) _listeners.splice(idx, 1);
    };
  }

  return {
    getData, setData,
    recordResult,
    getStats,
    on,
  };
})();
/* 显式暴露为全局变量 */
window.GrammarStore = GrammarStore;
