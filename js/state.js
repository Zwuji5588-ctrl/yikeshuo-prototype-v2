/* ── 集中应用状态管理 ──
   所有可变全局状态集中在这里，通过 AppState 访问。
   不再有散落的 let/var 声明。
──────────────────────────────────── */
const AppState = (() => {
  const listeners = {};
  const data = {
    /* 页面 */
    currentPage: "home",
    onboardingIndex: 0,
    quizIndex: 0,
    quizResultLevel: "Pre-A1",

    /* 课程 */
    lessonStep: 1,         /* 对应 LESSON_STEP */
    lessonLowScoreCount: 0,
    speakIndex: 0,
    speakSequence: [],
    step2Complete: false,
    coachBaseScore: 82,
    currentChapter: 0,

    /* 音标 */
    recommendedPhonemes: [],

    /* 单词 */
    vocabReviewIndex: 0,
    vocabKnown: 0,
    vocabUnknown: 0,

    /* 阅读 */
    listenActive: false,
    readingFilterOpen: false,

    /* 阅读推荐 */
    currentReadingTab: "recommend",

    /* 主题/字体 */
    theme: "light",
    fontSize: 0,
  };

  /** 获取 */
  function get(key) { return data[key]; }

  /** 设置 + 通知订阅者 */
  function set(key, val) {
    const prev = data[key];
    data[key] = val;
    if (prev !== val && listeners[key]) {
      listeners[key].forEach(fn => { try { fn(val, prev); } catch {} });
    }
  }

  /** 多个 key 同时设置 */
  function batch(obj) {
    for (const [k, v] of Object.entries(obj)) set(k, v);
  }

  /** 订阅 */
  function on(key, fn) {
    if (!listeners[key]) listeners[key] = [];
    listeners[key].push(fn);
    return () => {
      listeners[key] = listeners[key].filter(f => f !== fn);
    };
  }

  /** 重置课程状态 */
  function resetLesson() {
    batch({
      lessonStep: 1,
      lessonLowScoreCount: 0,
      speakIndex: 0,
      step2Complete: false,
    });
  }

  /** 重置阅读状态 */
  function resetReading() {
    set("listenActive", false);
  }

  /** 快照（调试用） */
  function snapshot() { return { ...data }; }

  return { get, set, batch, on, resetLesson, resetReading, snapshot };
})();
