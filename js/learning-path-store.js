/* LearningPathStore: learning-only daily path, separate from practice weak-point reinforcement. */
const LearningPathStore = (() => {
  const DAY_MS = 86400000;

  const phaseCopy = {
    foundation: {
      titlePrefix: "今日学习",
      desc: "先把核心句型学顺，建立稳定开口节奏。",
      steps: ["听懂输入", "跟读成句", "替换表达", "完成情景"],
    },
    adaptive: {
      titlePrefix: "今日学习",
      desc: "继续推进课程，同时把新句型放进真实场景。",
      steps: ["复习一句", "学习新句", "场景应用", "完成练习"],
    },
    consolidate: {
      titlePrefix: "今日巩固",
      desc: "今天先放慢一点，把当前课程学扎实。",
      steps: ["回听课程", "跟读重点", "补齐进度", "完成小测"],
    },
    accelerate: {
      titlePrefix: "今日进阶",
      desc: "当前进度很好，可以进入下一组表达训练。",
      steps: ["快速复习", "学习新表达", "自由回答", "进入下一课"],
    },
  };

  function key() {
    return (typeof STORE !== "undefined" && STORE.KEYS && STORE.KEYS.LEARNING_PATH) || "yks_learning_path";
  }

  function todayKey() {
    return new Date().toISOString().slice(0, 10);
  }

  function clampProgress(progress) {
    const value = Math.round(Number(progress) || 0);
    return Math.max(0, Math.min(100, value));
  }

  function getPlanDay(state = {}) {
    const streak = Math.max(0, Number(state.streak) || 0);
    return Math.max(1, streak || 1);
  }

  function choosePhase(day, progress) {
    if (day <= 7) return "foundation";
    if (day <= 14) return "adaptive";
    if (progress >= 80) return "accelerate";
    if (progress <= 25) return "consolidate";
    return "adaptive";
  }

  function build({ level = "Pre-A1", levelConfig = {}, state = {} } = {}) {
    const progress = clampProgress(state.progress || levelConfig.heroProgress || 0);
    const day = getPlanDay(state);
    const phase = choosePhase(day, progress);
    const copy = phaseCopy[phase] || phaseCopy.foundation;
    const theme = state.theme || levelConfig.heroTitle || "今日课程";
    const plan = {
      id: `${todayKey()}_${level}_${phase}`,
      date: todayKey(),
      level,
      day,
      phase,
      focus: "learning",
      targetPage: "lesson",
      title: `${copy.titlePrefix}：${theme}`,
      desc: copy.desc,
      progress,
      steps: copy.steps.map((label, index) => ({
        id: `learn_${index + 1}`,
        label,
        status: index < Math.floor(progress / 25) ? "done" : index === Math.floor(progress / 25) ? "current" : "todo",
      })),
    };
    persist(plan);
    return plan;
  }

  function persist(plan) {
    try { STORE.setJSON(key(), plan); } catch {}
  }

  function current() {
    try { return STORE.getJSON(key(), null); } catch { return null; }
  }

  return { build, current };
})();

window.LearningPathStore = LearningPathStore;