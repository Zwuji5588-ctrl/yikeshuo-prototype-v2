/* ReinforcementQueueStore: practice-only weak-point queue. Home learning path does not read this. */
const ReinforcementQueueStore = (() => {
  const ORDER = ["phoneme", "word", "grammar", "lesson"];
  const LABELS = { phoneme: "音标", word: "单词", grammar: "语法", lesson: "听力/口语" };

  function key() {
    return (typeof STORE !== "undefined" && STORE.KEYS && STORE.KEYS.REINFORCEMENT_QUEUE) || "yks_reinforcement_queue";
  }

  function todayKey() {
    return new Date().toISOString().slice(0, 10);
  }

  function readState() {
    try {
      const state = STORE.getJSON(key(), null);
      if (state && state.date === todayKey()) return state;
    } catch {}
    return { date: todayKey(), completed: [] };
  }

  function writeState(state) {
    try { STORE.setJSON(key(), state); } catch {}
  }

  function uniq(items) {
    return [...new Set((items || []).filter(Boolean))];
  }

  function readWeakWords(limit = 3) {
    try {
      const words = STORE.getJSON(STORE.KEYS.WORDS, {});
      return Object.values(words)
        .filter(item => Number(item?.struggles || 0) > 0)
        .sort((a, b) => Number(b.struggles || 0) - Number(a.struggles || 0))
        .slice(0, limit)
        .map(item => item.word || item.term || item.text)
        .filter(Boolean);
    } catch {
      return [];
    }
  }

  function readWeakGrammar(limit = 3) {
    try {
      const book = STORE.getJSON(STORE.KEYS.ERRORBOOK, { errors: [] });
      return (book.errors || [])
        .filter(item => item.cat === "grammar" && item.mastered === false)
        .slice(0, limit)
        .map(item => item.id || item.mistake || "grammar")
        .filter(Boolean);
    } catch {
      return [];
    }
  }

  function readWeakPhonemes(recommended = [], limit = 3) {
    const direct = uniq(recommended).slice(0, limit);
    if (direct.length) return direct;
    try {
      return WeakPointStore.getTopPhonemeWeakness(limit).map(item => item.target).filter(Boolean);
    } catch {
      return [];
    }
  }

  function readLessonLowScoreCount(fallback = 0) {
    try {
      return Math.max(Number(WeakPointStore.lowScoreCount || 0), Number(fallback || 0));
    } catch {
      return Number(fallback || 0);
    }
  }

  function build({ recommendedPhonemes = [], lessonLowScoreCount = 0 } = {}) {
    const state = readState();
    const completed = new Set(state.completed || []);
    const tasks = [];
    const phonemes = readWeakPhonemes(recommendedPhonemes);
    const words = readWeakWords();
    const grammar = readWeakGrammar();
    const lowScoreCount = readLessonLowScoreCount(lessonLowScoreCount);

    if (phonemes.length) tasks.push({ type: "phoneme", label: LABELS.phoneme, targets: phonemes, targetPage: "phonetics" });
    if (words.length) tasks.push({ type: "word", label: LABELS.word, targets: words, targetPage: "word-practice" });
    if (grammar.length) tasks.push({ type: "grammar", label: LABELS.grammar, targets: grammar, targetPage: "errorbook" });
    if (lowScoreCount > 0) tasks.push({ type: "lesson", label: LABELS.lesson, targets: [String(lowScoreCount)], targetPage: "lesson" });

    const openTasks = tasks
      .filter(task => !completed.has(task.type))
      .sort((a, b) => ORDER.indexOf(a.type) - ORDER.indexOf(b.type));

    const queue = {
      date: todayKey(),
      tasks,
      openTasks,
      current: openTasks[0] || null,
      completed: [...completed],
      done: tasks.length > 0 && openTasks.length === 0,
      empty: tasks.length === 0,
      summary: summarize(tasks, openTasks),
    };
    writeState({ date: queue.date, completed: queue.completed });
    return queue;
  }

  function summarize(tasks, openTasks) {
    if (!tasks.length) return "今日没有明显薄弱点，继续保持。";
    if (!openTasks.length) return "今日强化完成";
    const parts = openTasks.map(task => `${task.label} ${task.targets.length}`);
    return `今日需强化 ${openTasks.length} 项：${parts.join(" · ")}`;
  }

  function complete(type) {
    if (!type) return build();
    const state = readState();
    const completed = new Set(state.completed || []);
    completed.add(type);
    writeState({ date: todayKey(), completed: [...completed] });
    return build();
  }

  function resetToday() {
    const state = { date: todayKey(), completed: [] };
    writeState(state);
    return state;
  }

  return { build, complete, resetToday, labels: LABELS };
})();

window.ReinforcementQueueStore = ReinforcementQueueStore;