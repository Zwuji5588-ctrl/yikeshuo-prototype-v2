/* ── localStorage 数据迁移 ── */
try { STORE.migrate(); } catch(e) {}

/* ── 加载持久化的薄弱点数据 ── */
try { loadWeakPoints(); } catch(e) {}

/* ── 全局 TTS 辅助：预加载语音列表，解决首次调用 getVoices 为空的问题 ── */
const TTSService = {
  _voices: [],
  _ready: false,
  init() {
    if (typeof speechSynthesis === "undefined") return;
    const load = () => {
      this._voices = speechSynthesis.getVoices() || [];
      this._ready = this._voices.length > 0;
    };
    load();
    if (typeof speechSynthesis.onvoiceschanged !== "undefined") {
      speechSynthesis.onvoiceschanged = load;
    }
    /* 兜底：部分浏览器需要触发一次才加载 */
    setTimeout(load, 100);
    setTimeout(load, 500);
  },
  /** 根据语言标签匹配最佳语音 */
  pickVoice(lang) {
    if (!this._voices.length) {
      this._voices = speechSynthesis.getVoices() || [];
    }
    /* 精确匹配 */
    let v = this._voices.find(v => v.lang === lang);
    if (v) return v;
    /* 同语言前缀匹配（如 en-GB 匹配 en-GB-*） */
    const prefix = lang.split('-')[0];
    v = this._voices.find(v => v.lang === prefix || v.lang.startsWith(prefix + '-'));
    if (v) return v;
    /* 大小写不敏感匹配 */
    v = this._voices.find(v => v.lang.toLowerCase() === lang.toLowerCase());
    return v || null;
  },
  /** 朗读文本，可指定语言和速率 */
  speak(text, lang, rate) {
    if (typeof speechSynthesis === "undefined") return false;
    try {
      speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = lang || 'en-US';
      utter.rate = rate || 0.9;
      const voice = this.pickVoice(utter.lang);
      if (voice) utter.voice = voice;
      speechSynthesis.speak(utter);
      return true;
    } catch (e) {
      return false;
    }
  },
};
TTSService.init();

/* ── 跟读序列（必须在其他脚本使用前初始化） ── */
const speakSequence = [
  { type: "word",  text: "my",      label: "跟读这个词",   hint: "注意 /aɪ/ 双元音，嘴巴从大到小" },
  { type: "word",  text: "name",    label: "跟读这个词",   hint: "注意 /eɪ/ 双元音，嘴角向两边拉开" },
  { type: "word",  text: "is",      label: "跟读这个词",   hint: "注意 /ɪ/ 短元音，嘴型放松，轻轻带过" },
  { type: "word",  text: "Li",      label: "跟读这个词",   hint: "注意 /iː/ 长元音，嘴角拉开，像在微笑" },
  { type: "word",  text: "Ming",    label: "跟读这个词",   hint: "注意 /ɪŋ/，舌尖抵下齿，鼻腔收住" },
  { type: "phrase",text: "my name", label: "连起来读",      hint: "\"my\" 尾音和 \"name\" 首音 n 自然衔接" },
  { type: "phrase",text: "Li Ming", label: "连起来读",      hint: "\"Li\" 短促轻声，\"Ming\" 尾音 /ŋ/ 鼻腔收住" },
  { type: "sentence",text:"My name is Li Ming.",label:"完整说出来",hint:"用刚才练过的词和词组，一气呵成" },
];
let speakIndex = 0;

const tabs = document.querySelectorAll(".tab");
const pages = document.querySelectorAll(".page");
const screen = document.querySelector(".screen");
const mainPages = new Set(["home", "practice", "reading", "profile"]);
const onboarding = document.querySelector(".onboarding-flow");
const onboardingSteps = document.querySelectorAll("[data-onboarding-step]");
const onboardingDots = document.querySelectorAll(".onboarding-actions .dots span");
const onboardingNext = document.querySelector("[data-onboarding-action='next']");
let onboardingIndex = 0;

/* ── AI学伴预设回复（全局常量，避免重复定义） ── */
const AI_REPLIES = {
  "怎么高效复习?": "建议采用间隔重复法：第一天复习，第三天再复习，第七天再复习一次，记忆效果最好。",
  "怎么记单词?": "把单词放进句子里记效果最好，比背单独的词强多了。可以用例句法，遇到一个词就造一个和自己生活相关的句子。",
  "帮我制定计划": "建议这样安排：每天15分钟，前5分钟听力热身，中间8分钟单词/音标，最后2分钟口语跟读。坚持21天就能形成习惯。",
  "怎么重新开始?": "不用给自己太大压力，从每天5分钟开始，哪怕只是听一段英语也算。关键是让开口说英语变成日常习惯。",
  "今天练什么好?": "根据你的数据，今天建议：10分钟音标 + 5分钟单词复习。短时高效，比长时间低效练习强多了。",
};

const AI_DEFAULT_REPLIES = [
  "根据你的学习数据，建议先把基础巩固好，再挑战更难的内容。",
  "坚持每天练习最重要，哪怕10分钟也有效果。",
  "口语和听力要同步练，光练一个会有瓶颈。",
  "遇到不懂的词不要跳过，当场查清楚记下来，效果比过后复习好。",
  "放松地练，不要总想着「对不对」，流利比准确更先要培养。",
];

/* ── BUG-01 fix: declare before finishOnboarding() uses it ── */
let quizResultLevel = "Pre-A1";
/* ── BUG-02 fix: declare before pageHooks.lesson.onEnter uses it ── */
let step2Complete = false;
/* ── fix: declare before doSwitchPage uses them ── */
let wmComplete = null;
let wmRoundEnd = null;

const wpBar = document.querySelector(".wp-fixed-bar");
const speakBar = document.querySelector(".wp-speak-bar");
const coachControls = document.querySelector(".coach-controls");
const coachTypeInput = document.querySelector(".coach-type-input");
const coachEnd = document.querySelector(".coach-end");
const searchInput = document.querySelector(".search-input");
const chatPanel = document.querySelector(".chat-panel");
const coachScrollArea = document.querySelector(".coach-scroll-area");

/* 滚动对话到屏幕底部 */
const scrollChatToBottom = () => {
  if (coachScrollArea) {
    coachScrollArea.scrollTop = coachScrollArea.scrollHeight;
  }
};

/* recommended phonemes from practice-recommend "去练" button */
let recommendedPhonemes = [];
let phoneticsViewportScroll = null;

const rememberPhoneticsViewport = () => {
  /* The phone prototype should stay pinned at the top of the browser viewport.
     On mobile, focus()/scrollIntoView() can scroll the outer document and make the tab bar look shifted. */
  phoneticsViewportScroll = { x: 0, y: 0 };
};

const restorePhoneticsViewport = () => {
  const pos = phoneticsViewportScroll || { x: 0, y: 0 };
  window.scrollTo(pos.x, pos.y);
};

const centerPhonemeInPage = (btn) => {
  const page = document.querySelector(".page-phonetics");
  if (!page || !btn) return;
  const pageRect = page.getBoundingClientRect();
  const btnRect = btn.getBoundingClientRect();
  const currentTop = page.scrollTop;
  const targetTop = currentTop + (btnRect.top - pageRect.top) - (page.clientHeight / 2) + (btnRect.height / 2);
  page.scrollTop = Math.max(0, targetTop);
};

/* lesson step constants — use named enum instead of magic numbers */
/* LESSON_STEP 已在 schema.js 中统一定义为 LessonStep，此处保留旧名兼容 */
const LESSON_STEP = LessonStep;

/* coach session base score — simulates realistic, consistent evaluation */
let coachBaseScore = 82;

/* lesson state — must be declared before switchPage (hash-based init may call it) */
let lessonStep = LESSON_STEP.LISTEN;
let lessonLowScoreCount = 0;

/* ── 薄弱点持久化：委托给 WeakPointStore，全局变量保持兼容 ── */
function persistWeakPoints() {
  WeakPointStore.syncFromGlobals();
  WeakPointStore.persist();
}

function loadWeakPoints() {
  WeakPointStore.load();
  WeakPointStore.syncToGlobals();
}

/* 薄弱音标列表：记录用户需要加强的音标 */
let weakPhonemes = [];

/* 薄弱单词列表：记录用户需要复习的单词 */
let weakWords = [];

/* 薄弱语法点列表：记录用户需要复习的语法点 */
let weakGrammar = [];

/* 添加薄弱语法点（委托给 WeakPointStore） */
function addWeakGrammar(grammar) {
  WeakPointStore.addGrammar(grammar);
  weakGrammar = WeakPointStore.grammar;
}

/* 清除薄弱语法点（委托给 WeakPointStore） */
function clearWeakGrammar(grammar) {
  WeakPointStore.clearGrammar(grammar);
  weakGrammar = WeakPointStore.grammar;
}

/* 记录薄弱音标 */
function addWeakPhoneme(phoneme) {
  if (!weakPhonemes.includes(phoneme)) {
    weakPhonemes.push(phoneme);
    persistWeakPoints();
  }
}

/* 清除薄弱音标 */
function clearWeakPhoneme(phoneme) {
  weakPhonemes = weakPhonemes.filter(p => p !== phoneme);
  persistWeakPoints();
}

/* 记录薄弱单词 */
function addWeakWord(word) {
  if (!weakWords.includes(word)) {
    weakWords.push(word);
    persistWeakPoints();
  }
}

/* 清除薄弱单词 */
function clearWeakWord(word) {
  weakWords = weakWords.filter(w => w !== word);
  persistWeakPoints();
}

/* 记录薄弱语法点 */
function addWeakGrammar(grammar) {
  if (!weakGrammar.includes(grammar)) {
    weakGrammar.push(grammar);
    persistWeakPoints();
  }
}

/* 清除薄弱语法点 */
function clearWeakGrammar(grammar) {
  weakGrammar = weakGrammar.filter(g => g !== grammar);
  persistWeakPoints();
}

/* 从文本内容中提取音标 */
function extractPhonemes(text, hint) {
  const phonemes = [];
  
  // 从 hint 中提取音标（格式：/音标/）
  if (hint) {
    const hintMatch = hint.match(/\/([^\/]+)\//g);
    if (hintMatch) {
      hintMatch.forEach(match => {
        const phoneme = match.replace(/\//g, "");
        if (phoneme && !phonemes.includes(phoneme)) {
          phonemes.push(phoneme);
        }
      });
    }
  }
  
  // 如果没有从 hint 中提取到，根据常用单词的发音规则推断
  if (phonemes.length === 0 && text) {
    const wordPhonemes = {
      "my": ["aɪ"],
      "name": ["eɪ"],
      "is": ["ɪ"],
      "hello": ["e", "əʊ"],
      "hi": ["aɪ"],
      "good": ["ʊ"],
      "morning": ["ɔː", "ɪ"],
      "afternoon": ["ɑː", "f", "t", "ə", "n", "uː", "n"],
      "evening": ["iː", "v", "n", "ɪ", "ŋ"],
      "how": ["aʊ"],
      "are": ["ɑː"],
      "you": ["uː"],
      "fine": ["aɪ"],
      "thank": ["θ", "æ", "ŋ", "k"],
      "thanks": ["θ", "æ", "ŋ", "k", "s"],
      "nice": ["aɪ", "s"],
      "meet": ["iː", "t"],
      "too": ["uː"],
    };
    const words = text.toLowerCase().split(/\s+/);
    words.forEach(word => {
      if (wordPhonemes[word]) {
        wordPhonemes[word].forEach(p => {
          if (!phonemes.includes(p)) {
            phonemes.push(p);
          }
        });
      }
    });
  }
  
  return phonemes;
}

/* 从文本内容中提取语法点 */
function extractGrammar(text, hint) {
  const grammarPoints = [];
  
  // 常见语法点映射表
  const grammarPatterns = {
    "be动词": ["is", "are", "am", "was", "were"],
    "所有格": ["my", "your", "his", "her", "its", "our", "their"],
    "冠词": ["a", "an", "the"],
    "介词": ["in", "on", "at", "for", "with", "to"],
    "连词": ["and", "but", "or", "so"],
    "代词": ["I", "you", "he", "she", "it", "we", "they"],
    "动词时态": ["ing", "ed", "will", "have", "has"],
    "比较级": ["er", "est", "more", "most"],
  };
  
  const lowerText = text.toLowerCase();
  
  for (const [grammar, keywords] of Object.entries(grammarPatterns)) {
    for (const keyword of keywords) {
      if (lowerText.includes(keyword)) {
        if (!grammarPoints.includes(grammar)) {
          grammarPoints.push(grammar);
        }
        break;
      }
    }
  }
  
  return grammarPoints;
}

/* 根据练习内容记录薄弱音标和语法点 */
function recordWeakPhonemes(s) {
  const phonemes = extractPhonemes(s.text, s.hint);
  phonemes.forEach(phoneme => {
    addWeakPhoneme(phoneme);
  });
  
  // 同时记录语法点
  const grammarPoints = extractGrammar(s.text, s.hint);
  grammarPoints.forEach(grammar => {
    addWeakGrammar(grammar);
  });
}

/* 根据练习内容清除薄弱音标和语法点 */
function clearWeakPhonemesForText(s) {
  const phonemes = extractPhonemes(s.text, s.hint);
  phonemes.forEach(phoneme => {
    clearWeakPhoneme(phoneme);
  });
  
  // 同时清除语法点
  const grammarPoints = extractGrammar(s.text, s.hint);
  grammarPoints.forEach(grammar => {
    clearWeakGrammar(grammar);
  });
}

/* ══════════════════════════════════════════
   更新训练徽章数字（动态计算）
   ══════════════════════════════════════════ */

/* Data foundation: record pronunciation score by phoneme for weak-point recommendations. */
function normalizePhonemeScoreToken(token) {
  return String(token || "").replace(/[\/\s]/g, "").trim();
}

function phonemesFromWordItem(wordItem) {
  const phonics = Array.isArray(wordItem?.phonics) ? wordItem.phonics : [];
  return phonics
    .map(item => normalizePhonemeScoreToken(item.sound))
    .filter(Boolean);
}

function recordPronunciationScoreEvent({ phonemes = [], score, word = "", source = "phonetics" } = {}) {
  const unique = [...new Set(phonemes.map(normalizePhonemeScoreToken).filter(Boolean))];
  unique.forEach((phoneme) => {
    try {
      WeakPointStore.recordPhonemeScore({ phoneme, score, word, source });
    } catch {}
    if (Number(score) < 70) addWeakPhoneme(phoneme);
  });
  try { updateTrainingBadges(); } catch {}
  return unique;
}

function getPhonemeWeakRecommendation() {
  try {
    const [item] = WeakPointStore.getTopPhonemeWeakness(1);
    if (!item) return null;
    return {
      phonemes: [item.target],
      text: `先补 /${item.target}/ 发音：${item.reason}，比随机练习更有效。`,
    };
  } catch {
    return null;
  }
}

function buildReinforcementQueue() {
  if (typeof ReinforcementQueueStore === "undefined") return null;
  return ReinforcementQueueStore.build({ recommendedPhonemes, lessonLowScoreCount });
}

function renderReinforcementCard() {
  const hint = document.getElementById("aiBuddyHint");
  const btn = document.getElementById("aiBuddyBtn");
  const queue = buildReinforcementQueue();
  if (!queue || !hint) return queue;

  hint.textContent = queue.summary;
  if (btn) {
    btn.textContent = queue.done ? "已完成" : queue.empty ? "继续练习" : "去练";
    btn.disabled = Boolean(queue.done);
  }
  if (queue.current?.type === "phoneme") {
    recommendedPhonemes = queue.current.targets || [];
  }
  return queue;
}

function completeReinforcementTask(type) {
  if (!type || typeof ReinforcementQueueStore === "undefined") return null;
  const queue = ReinforcementQueueStore.complete(type);
  renderReinforcementCard();
  return queue;
}

function recordLessonLowScore() {
  lessonLowScoreCount++;
  if (typeof WeakPointStore !== "undefined" && WeakPointStore.incrementLowScore) {
    try {
      WeakPointStore.incrementLowScore();
      lessonLowScoreCount = WeakPointStore.lowScoreCount || lessonLowScoreCount;
    } catch {}
  }
  try { renderReinforcementCard(); } catch {}
  return lessonLowScoreCount;
}

function goCurrentReinforcementTask() {
  const queue = renderReinforcementCard();
  const task = queue?.current;
  if (!task) {
    switchPage("practice");
    return;
  }
  if (task.type === "phoneme") {
    recommendedPhonemes = task.targets || [];
    switchPage("phonetics");
    return;
  }
  if (task.type === "word") {
    setWordPracticeNormalEntryState("reinforcement_queue");
    switchPage("word-practice");
    return;
  }
  if (task.type === "grammar") {
    switchPage("errorbook");
    setTimeout(() => {
      const grammarTab = document.querySelector('[data-eb-cat="grammar"]');
      grammarTab?.click?.();
    }, 50);
    return;
  }
  switchPage(task.targetPage || "lesson");
}

/* ── 今日推荐强化区：复用 PracticeEngine.getRecommendations(learningState) ──
 * 五引擎闭环：learningState(weakChunks/pendingRescuePacks) → PracticeEngine 推荐 → 练习页展示
 * 仅展示 PracticeEngine 结果，不在 app.js 重新写推荐逻辑
 */
let todayRecCurrent = null;
let todayPracticeRecommendationViewModel = null;
let currentDailyRecommendationPlan = null;
const invalidAdaptiveRecommendationTaskIds = new Set();

function buildVocabularyMemoryConsumerProjection(nowIso = new Date().toISOString()) {
  try {
    const api = window.VocabularyMemoryConsumerProjection;
    if (!api || typeof api.buildVocabularyMemoryConsumerProjection !== "function") return null;
    const state = window.LearningState?.getLearningState?.() || {};
    const legacyWords = STORE.getJSON(STORE.KEYS.WORDS, {});
    return api.buildVocabularyMemoryConsumerProjection({
      memoryItems: state.memoryItems || {},
      legacyWords,
      now: nowIso
    });
  } catch {
    return null;
  }
}

function vocabularySignalsToAdaptiveWeaknesses(signals) {
  if (!signals || signals.hasVocabularyWork !== true) return [];
  const primaryReason = signals.primaryReason || "none";
  if (primaryReason !== "focus" && primaryReason !== "due" && primaryReason !== "new") return [];
  return (signals.recommendedItems || []).slice(0, 6).map((item) => {
    const itemKey = item.itemKey || `word:${item.text || item.targetId || "unknown"}`;
    return {
      id: `vocabulary-memory-${itemKey}`,
      type: "vocabulary",
      modality: "vocabulary",
      weaknessType: "vocabulary",
      weaknessKey: `vocabulary-memory:${itemKey}`,
      label: item.text || item.targetId || itemKey.replace(/^word:/, ""),
      status: "active",
      severity: primaryReason === "focus" ? "high" : "medium",
      source: "vocabulary_memory_consumer_projection",
      relatedLessonId: item.lessonId || null,
      relatedChunkId: `vocabulary-memory:${itemKey}`,
      taskId: `vocabulary-memory:${primaryReason}`,
      sourceTaskId: `vocabulary-memory:${primaryReason}`,
      targetId: item.text || item.targetId || itemKey.replace(/^word:/, ""),
      targetText: item.text || item.targetId || "",
      knowledgePointIds: [itemKey],
      nextReviewAt: item.nextReviewAt || null,
      memoryItemKey: itemKey,
      memoryCategory: item.category || item.status || primaryReason
    };
  });
}

function buildAdaptiveScheduleForDailyRecommendationPlan(nowIso, timezoneOffsetMinutes) {
  try {
    if (!window.AdaptiveReinforcementScheduler ||
        !window.ReinforcementReassessmentStateMachine ||
        !window.LearningState) return null;
    const state = window.LearningState.getLearningState?.() || {};
    const vocabularyMemoryProjection = buildVocabularyMemoryConsumerProjection(nowIso);
    const vocabularyWeaknesses = vocabularySignalsToAdaptiveWeaknesses(vocabularyMemoryProjection?.recommendationSignals);
    const nonVocabularyWeaknesses = (Array.isArray(state.weaknesses) ? state.weaknesses : [])
      .filter((weakness) => weakness && weakness.type !== "vocabulary" && weakness.weaknessType !== "vocabulary");
    const scheduler = window.AdaptiveReinforcementScheduler.createAdaptiveReinforcementScheduler({
      stateMachine: window.ReinforcementReassessmentStateMachine
    });
    const schedule = scheduler.createSchedule({
      weaknesses: nonVocabularyWeaknesses.concat(vocabularyWeaknesses),
      evidenceEvents: Array.isArray(state.learningEvidenceEvents) ? state.learningEvidenceEvents : [],
      resolutionHistory: Array.isArray(state.weaknessResolutionHistory) ? state.weaknessResolutionHistory : [],
      vocabularyRecommendationSignals: vocabularyMemoryProjection?.recommendationSignals || null,
      vocabularyMemoryProjection,
      now: nowIso,
      timezoneOffsetMinutes
    });
    if (schedule?.nextItem?.scheduleItemId && invalidAdaptiveRecommendationTaskIds.has(schedule.nextItem.scheduleItemId)) {
      return { ...schedule, nextItem: null };
    }
    return schedule;
  } catch (error) {
    return null;
  }
}

function buildDailyRecommendationPlan(learningPath) {
  try {
    if (!window.DailyRecommendationPlan ||
        typeof window.DailyRecommendationPlan.createDailyRecommendationPlan !== "function") return null;
    const now = new Date().toISOString();
    const timezoneOffsetMinutes = new Date().getTimezoneOffset();
    return window.DailyRecommendationPlan.createDailyRecommendationPlan({
      now,
      timezoneOffsetMinutes,
      learningPath: learningPath || (typeof LearningPathStore !== "undefined" ? LearningPathStore.current?.() : null),
      adaptiveSchedule: buildAdaptiveScheduleForDailyRecommendationPlan(now, timezoneOffsetMinutes),
      vocabularyRecommendationSignals: buildVocabularyMemoryConsumerProjection(now)?.recommendationSignals || null
    });
  } catch (error) {
    return null;
  }
}

function getAdaptiveRecommendationCopy(secondaryTask) {
  if (!secondaryTask) {
    return {
      kicker: "今日强化推荐",
      hint: "暂无需要强化的自适应练习",
      button: "暂无任务",
      disabled: true
    };
  }
  if (secondaryTask.purpose === "reassessment") {
    return {
      kicker: "今日复测",
      hint: "完成已经到位的弱点复测",
      button: "开始复测",
      disabled: false
    };
  }
  const labels = {
    listening: "今日听力强化",
    vocabulary: "今日词汇强化",
    grammar: "今日语法强化"
  };
  return {
    kicker: labels[secondaryTask.modality] || "今日强化推荐",
    hint: "根据当前最需要巩固的弱点安排",
    button: "开始强化",
    disabled: false
  };
}

function buildPracticeRecommendationsViewModel() {
  const dailyPlan = buildDailyRecommendationPlan();
  if (dailyPlan) {
    currentDailyRecommendationPlan = dailyPlan;
    const secondaryTask = dailyPlan.secondaryTask || null;
    const copy = getAdaptiveRecommendationCopy(secondaryTask);
    return {
      source: "daily_recommendation_plan_lite_v1",
      fallbackUsed: false,
      dailyRecommendationPlan: dailyPlan,
      recommendations: secondaryTask ? [secondaryTask] : [],
      topRecommendation: secondaryTask,
      continueTask: secondaryTask ? {
        taskId: secondaryTask.scheduleItemId,
        type: "adaptive_practice",
        actionLabel: copy.button,
        canStart: true
      } : null,
      pendingRescuePacks: [],
      weakChunks: [],
      reviewHistory: [],
      pendingTask: null,
      cleanupPolicy: {
        adaptive: "DailyRecommendationPlan reads AdaptiveReinforcementScheduler.nextItem only"
      }
    };
  }

  const runtimeViewModel = window.PracticeRuntimeWiring?.getPracticeRecommendationViewModel?.();
  if (runtimeViewModel && !runtimeViewModel.fallbackUsed) return runtimeViewModel;

  // Explicit display fallback for older cached runtimes; it is not a backend or AI recommendation.
  const learningState = window.LearningState?.getLearningState?.() || {
    pendingRescuePacks: [],
    weakChunks: [],
    completedRescuePacks: [],
    lightReviews: [],
  };

  // ── 阶段状态优先推荐（A1 Stage Progression v1）──
  // 优先级：1. 挑战失败弱点 → 2. 阻断级弱点 → 3. 到期强化 → 4. 最低能力维度 → 5. 普通弱点 → 6. 其他推荐
  const stageRecommendation = getStageAwareRecommendation(learningState);

  const recommendations = window.PracticeEngine?.getRecommendations?.(learningState) || [];

  // 如果有阶段优先推荐，插入到最前面
  let topRecommendation = stageRecommendation || recommendations[0] || null;
  let allRecommendations = stageRecommendation
    ? [stageRecommendation, ...recommendations]
    : recommendations;

  return {
    source: stageRecommendation ? "stage_aware" : "display_fallback",
    fallbackUsed: !stageRecommendation,
    recommendations: allRecommendations,
    topRecommendation,
    continueTask: topRecommendation ? {
      taskId: topRecommendation.taskId || topRecommendation.practiceId || "",
      type: topRecommendation.type || "default",
      actionLabel: topRecommendation.actionLabel || "",
      canStart: true,
    } : null,
    pendingRescuePacks: learningState.pendingRescuePacks || [],
    weakChunks: learningState.weakChunks || [],
    reviewHistory: learningState.reviewHistory?.length
      ? [...learningState.reviewHistory]
      : [...(learningState.completedRescuePacks || []), ...(learningState.lightReviews || [])],
    pendingTask: window.ReinforcementEngine?.getPendingTask?.() || null,
    stageRecommendation: stageRecommendation,
    cleanupPolicy: {
      rescuePack: "ReinforcementEngine.resolveTask + LearningState.completeRescuePack",
      lightReview: "ReinforcementEngine.resolveTask + LearningState.resolveWeakChunk",
    },
  };
}

/* ── 阶段感知推荐：根据阶段状态返回最高优先级强化任务 ── */
function getStageAwareRecommendation(learningState) {
  const ls = learningState || {};
  const stageEngine = window.StageEngine;
  if (!stageEngine) return null;

  const abilityGrowth = window.RuntimeProgressSummary?.getAbilityGrowth?.() || {};
  const stageStatus = stageEngine.deriveStageStatus?.(ls, abilityGrowth);

  // 优先级 1：挑战失败后的关键弱点
  const weakDimensions = Array.isArray(ls.challengeWeakDimensions) ? ls.challengeWeakDimensions : [];
  if (stageStatus === "challenge_failed" && weakDimensions.length > 0) {
    const dimLabels = {
      vocabulary: "词汇",
      grammar: "语法",
      comprehension: "理解与表达"
    };
    const dimLabel = weakDimensions.map(d => dimLabels[d] || d).join("、");
    return {
      taskId: "stage_challenge_reinforcement",
      practiceId: "stage_challenge_reinforcement",
      type: "stage_reinforcement",
      title: "强化挑战未通过内容",
      actionLabel: "开始强化",
      reason: `上次挑战未通过的维度：${dimLabel}`,
      priority: "high",
      source: "stage_challenge_failed",
      weakDimensions: weakDimensions
    };
  }

  // 优先级 2：阻断级弱点
  const blockingWeaknesses = stageEngine.getBlockingWeaknesses?.(ls) || [];
  if (blockingWeaknesses.length > 0) {
    const w = blockingWeaknesses[0];
    return {
      taskId: `blocking_${w.type}_${w.id}`,
      practiceId: `blocking_${w.type}_${w.id}`,
      type: "blocking_weakness",
      title: w.label || "关键弱点强化",
      actionLabel: "开始强化",
      reason: "基础能力仍影响阶段挑战",
      priority: "high",
      source: "blocking_weakness",
      weakness: w
    };
  }

  // 优先级 3：到期强化任务
  const dueReviews = stageEngine.getDueReviews?.(ls) || [];
  if (dueReviews.length > 0) {
    const review = dueReviews[0];
    return {
      taskId: review.id,
      practiceId: review.id,
      type: review.type === "rescue_pack" ? "rescue_pack" : "light_review",
      title: "到期复习",
      actionLabel: "开始复习",
      reason: "这个内容到了该复习的时候",
      priority: "medium",
      source: "due_review",
      review: review
    };
  }

  // 优先级 4：最低能力维度
  const dims = abilityGrowth.dimensions || {};
  const courseScore = dims.course?.score || 0;
  const vocabScore = dims.vocabulary?.score || 0;
  const grammarScore = dims.grammar?.score || 0;
  const reinforcementScore = dims.reinforcement?.score || 0;
  const dimRatios = [
    { key: "course", ratio: courseScore / 500, label: "课程掌握" },
    { key: "vocabulary", ratio: vocabScore / 180, label: "词汇掌握" },
    { key: "grammar", ratio: grammarScore / 150, label: "语法掌握" },
    { key: "reinforcement", ratio: reinforcementScore / 120, label: "强化稳定性" },
  ].filter(d => isFinite(d.ratio));
  dimRatios.sort((a, b) => a.ratio - b.ratio);
  if (dimRatios.length > 0 && dimRatios[0].ratio < 0.6) {
    const lowest = dimRatios[0];
    return {
      taskId: `dimension_${lowest.key}`,
      practiceId: `dimension_${lowest.key}`,
      type: "dimension_practice",
      title: `提升${lowest.label}`,
      actionLabel: "开始练习",
      reason: `${lowest.label}是当前最需要提升的能力`,
      priority: "medium",
      source: "lowest_dimension",
      dimension: lowest.key
    };
  }

  // 优先级 5/6：交给 PracticeEngine 处理普通弱点
  return null;
}

function renderTodayRecommendations() {
  const kicker = document.getElementById("aiBuddyKicker");
  const hint = document.getElementById("aiBuddyHint");
  const btn = document.getElementById("aiBuddyBtn");
  if (!hint || !btn) return;

  const viewModel = buildPracticeRecommendationsViewModel();
  const rec = viewModel.topRecommendation;
  todayPracticeRecommendationViewModel = viewModel;
  todayRecCurrent = rec || null;
  btn.disabled = false;

  const speakingCopy = hint.parentElement;
  speakingCopy?.querySelector(".practice-rec-meta")?.remove();
  if (viewModel.dailyRecommendationPlan) {
    const copy = getAdaptiveRecommendationCopy(viewModel.dailyRecommendationPlan.secondaryTask);
    if (kicker) kicker.textContent = copy.kicker;
    hint.textContent = copy.hint;
    hint.hidden = false;
    btn.textContent = copy.button;
    btn.disabled = !!copy.disabled;
    return;
  }
  if (!rec) return;

  if (isListeningRecommendation(rec)) {
    if (kicker) kicker.textContent = "\u542c\u8fa8\u5f3a\u5316";
    hint.textContent = rec.reason || rec.title || "\u521a\u624d\u7684\u542c\u8fa8\u9898\u9700\u8981\u518d\u5de9\u56fa\u4e00\u6b21";
    btn.textContent = rec.actionLabel || "\u53bb\u542c\u529b\u8bad\u7ec3";
  } else if (rec.type === "rescue_pack") {
    if (kicker) kicker.textContent = "继续强化";
    hint.textContent = rec.title || "强化任务";
    btn.textContent = "继续练习";
  } else if (rec.type === "light_review") {
    if (kicker) kicker.textContent = "轻复习";
    hint.textContent = rec.title || "轻复习";
    btn.textContent = "开始复习";
  } else if (rec.type === "listening" || rec.targetType === "listening") {
    if (kicker) kicker.textContent = "听辨强化";
    hint.textContent = rec.reason || rec.title || "刚才的听辨题需要再巩固一次";
    btn.textContent = rec.actionLabel || "去听力训练";
  } else {
    if (kicker) kicker.textContent = "今日发音小练习";
    hint.textContent = "练一个重点元音";
    btn.textContent = "开始练习";
  }
}

/* ── 阶段完成：接入 StageEngine.getStageAdvanceResult(learningState) ──
 * 当 Pre-A1 五课完成、mastery 足够、无弱点时，直接替换首页 hero-card 内容为阶段完成信息。
 * canAdvance === false 时恢复 hero-card 原始内容。
 */
function integratePracticeInformation() {
  const eyebrow = document.querySelector(".page-practice .speaking-eyebrow");
  if (eyebrow) eyebrow.textContent = "今日强化推荐";
  document.querySelector(".page-practice .practice-subtitle")?.remove();

  const kicker = document.getElementById("aiBuddyKicker");
  const hint = document.getElementById("aiBuddyHint");
  const speakingCopy = kicker?.closest(".speaking-copy");
  let focus = document.getElementById("practiceFocus");
  document.getElementById("practiceTodayState")?.remove();
  if (!focus && speakingCopy) {
    focus = document.createElement("p");
    focus.id = "practiceFocus";
    focus.className = "practice-focus";
    speakingCopy.appendChild(focus);
  }
  const rec = todayRecCurrent;
  const isListeningRec = isListeningRecommendation(rec);
  const recommendationTitle = rec?.title || "I'm... 自我介绍表达";
  const focusText = rec?.type === "rescue_pack" ? "表达 · 发音" : "发音 · 听力";

  if (kicker) kicker.textContent = "继续强化：" + recommendationTitle;
  if (hint) {
    hint.textContent = "";
    hint.hidden = true;
  }
  if (focus) focus.textContent = "重点强化：" + focusText;

  const button = document.getElementById("aiBuddyBtn");
  if (button) {
    button.textContent = "继续练习";
    button.disabled = false;
  }

  const dailyPlan = todayPracticeRecommendationViewModel?.dailyRecommendationPlan || currentDailyRecommendationPlan;
  if (dailyPlan) {
    const secondaryTask = dailyPlan.secondaryTask || null;
    const copy = getAdaptiveRecommendationCopy(secondaryTask);
    if (kicker) kicker.textContent = copy.kicker;
    if (hint) {
      hint.textContent = copy.hint;
      hint.hidden = false;
    }
    if (focus) focus.textContent = secondaryTask ? "今日只安排一项最需要的巩固练习" : "暂无自适应强化任务";
    if (button) {
      button.textContent = copy.button;
      button.disabled = !!copy.disabled;
    }
  }

  if (isListeningRec) {
    if (kicker) kicker.textContent = "\u542c\u8fa8\u5f3a\u5316";
    if (focus) focus.textContent = rec?.reason || "\u91cd\u70b9\u5f3a\u5316\uff1a\u542c\u529b";
    if (button) button.textContent = "\u53bb\u542c\u529b\u8bad\u7ec3";
  }

  const coreTrainingTitle = document.querySelector(".training-section .section-title span");
  const funTrainingTitle = document.querySelector(".practice-fun .section-title span");
  if (coreTrainingTitle) coreTrainingTitle.textContent = "核心训练";
  if (funTrainingTitle) funTrainingTitle.textContent = "趣味训练";

  document.querySelector(".page-practice .practice-rec-meta")?.remove();
  document.querySelector(".page-practice .practice-framework-container")?.remove();
}

let stageAdvanceView = null; // null | "complete" | "placeholder"
let stageAdvanceResult = null;
let heroBodyOriginalHTML = null;

function renderStageAdvanceCard() {
  const learningState = window.LearningState?.getLearningState?.() || {};
  const homeState = window.HomeLearningState?.getCurrentHomeLearningState?.() || {};
  const result = window.StageEngine?.getStageAdvanceResult?.(learningState);
  const heroBody = document.querySelector(".page-home .hero-card .hero-body");
  if (!heroBody) return;

  const shouldShowStageAdvance = Boolean(
    result &&
    result.canAdvance &&
    homeState.currentCourse?.status === "completed_today"
  );

  if (!shouldShowStageAdvance) {
    // 恢复原始 hero-card 内容
    if (heroBodyOriginalHTML !== null) {
      heroBody.innerHTML = heroBodyOriginalHTML;
      heroBodyOriginalHTML = null;
    }
    heroBody.classList.remove("hero-body--stage-advance");
    stageAdvanceView = null;
    stageAdvanceResult = null;
    return;
  }

  // 首次进入阶段完成：保存原始内容
  if (heroBodyOriginalHTML === null) {
    heroBodyOriginalHTML = heroBody.innerHTML;
  }

  stageAdvanceResult = result;
  stageAdvanceView = "complete";
  paintStageAdvanceCard();
}

function paintStageAdvanceCard() {
  const heroBody = document.querySelector(".page-home .hero-card .hero-body");
  if (!heroBody || !stageAdvanceResult) return;

  let label, title, desc, btnLabel, nextView;
  if (stageAdvanceView === "complete") {
    label = "阶段完成";
    title = stageAdvanceResult.title;
    desc = stageAdvanceResult.message;
    btnLabel = stageAdvanceResult.actionLabel || "查看下一阶段";
    nextView = "placeholder";
  } else if (stageAdvanceView === "placeholder" && stageAdvanceResult.nextStage) {
    const ns = stageAdvanceResult.nextStage;
    label = "下一阶段";
    title = ns.stageName;
    desc = ns.unitName + " · " + (ns.reason || "下一阶段内容即将开放");
    btnLabel = "知道了";
    nextView = "complete";
  } else {
    return;
  }

  heroBody.classList.toggle("hero-body--stage-advance", stageAdvanceView !== null);
  heroBody.innerHTML = "";
  const meta = document.createElement("div");
  meta.className = "hero-meta";
  const level = document.createElement("span");
  level.className = "hero-meta-level";
  level.textContent = label;
  meta.appendChild(level);
  const titleEl = document.createElement("h2");
  titleEl.className = "hero-title";
  titleEl.textContent = title;
  const descEl = document.createElement("p");
  descEl.className = "hero-desc";
  descEl.textContent = desc;
  const btn = document.createElement("button");
  btn.className = "hero-cta";
  btn.type = "button";
  btn.textContent = btnLabel;
  btn.addEventListener("click", () => {
    stageAdvanceView = nextView;
    paintStageAdvanceCard();
  });
  heroBody.append(meta, titleEl, descEl, btn);
}

function isControlledPracticeFallbackAllowed(rec, taskId) {
  if (!rec || !taskId) return false;
  return rec.type === "rescue_pack" || rec.type === "light_review";
}

function inferControlledPracticeTarget(rec) {
  const modality = String(rec?.modality || rec?.suggestedPracticeType || rec?.practiceType || "").toLowerCase();
  const copy = [rec?.title, rec?.reason, rec?.subtitle, rec?.targetId, rec?.relatedChunkId, rec?.taskId]
    .map((value) => String(value || "").toLowerCase())
    .join(" ");
  if (modality === "vocabulary" || /vocab|word|spelling|词|单词/.test(copy)) {
    return { targetFeature: "vocabulary_practice", targetPage: "word-practice" };
  }
  if (modality === "grammar" || /grammar|语法/.test(copy)) {
    return { targetFeature: "grammar_practice", targetPage: "grammar-training" };
  }
  return { targetFeature: "listening_practice", targetPage: "listening-daily" };
}

function launchControlledPracticeFallback(rec, taskId) {
  if (!isControlledPracticeFallbackAllowed(rec, taskId)) return false;
  const target = inferControlledPracticeTarget(rec);
  openLearningRuntimeTarget({
    from: "practice_recommendation_fallback",
    source: rec.source || rec.type,
    sourceLessonId: rec.relatedLessonId || rec.lessonId || null,
    lessonId: rec.relatedLessonId || rec.lessonId || null,
    recommendationType: rec.type,
    targetFeature: target.targetFeature,
    targetPage: target.targetPage,
    practiceTarget: target.targetPage,
    targetId: rec.relatedChunkId || rec.chunkId || rec.targetId || taskId,
    taskId: taskId
  });
  return true;
}

function goTodayRecommendation() {
  const dailyPlan = todayPracticeRecommendationViewModel?.dailyRecommendationPlan || currentDailyRecommendationPlan;
  const secondaryTask = dailyPlan?.secondaryTask || null;
  if (secondaryTask) {
    const wiring = window.PracticeRuntimeWiring;
    if (secondaryTask.modality === "listening") {
      wiring?.startAdaptiveListeningPractice?.();
      switchPage("listening-daily");
      return;
    }
    if (secondaryTask.modality === "vocabulary") {
      if (adaptiveVocabularyLaunchPending) return;
      adaptiveVocabularyLaunchPending = true;
      try {
        const launchResult = prepareAdaptiveVocabularyLaunch(secondaryTask);
        if (!launchResult.ok) {
          invalidateAdaptiveRecommendationTask(secondaryTask, launchResult.reason);
          return;
        }
        setWordPracticeAdaptiveLaunchContext(launchResult.context);
        switchPage("word-practice");
      } finally {
        adaptiveVocabularyLaunchPending = false;
      }
      return;
    }
    if (secondaryTask.modality === "grammar") {
      wiring?.startAdaptiveGrammarPractice?.();
      switchPage("grammar-training");
      return;
    }
    return;
  }
  if (dailyPlan && !secondaryTask) return;
  const rec = todayPracticeRecommendationViewModel?.topRecommendation || todayRecCurrent;
  const continueTask = todayPracticeRecommendationViewModel?.continueTask;
  const taskId = continueTask?.taskId || rec?.taskId || rec?.practiceId || "";
  if (!rec) { goCurrentReinforcementTask(); return; }
  if (isListeningRecommendation(rec)) {
    window.currentLearningTarget = {
      targetFeature: "listening_practice",
      targetId: rec.targetId || rec.relatedChunkId || taskId || "listening_review",
      source: rec.source || "weakness",
      sourceLessonId: rec.relatedLessonId || rec.lessonId || null,
      lessonId: rec.relatedLessonId || rec.lessonId || null
    };
    switchPage("listening-daily");
    return;
  }
  if ((rec.type === "rescue_pack" || rec.type === "light_review") && taskId && launchControlledPracticeFallback(rec, taskId)) {
    return;
  }
  // default 或明确的展示 fallback 继续使用现有训练入口
  goCurrentReinforcementTask();
}

let wordPracticeAdaptiveLaunchContext = null;
let wordPracticeEntryState = null;
let wordPracticeAdaptiveController = null;
let adaptiveVocabularyLaunchPending = false;

function getAdaptiveVocabularyRuntimeViewModel() {
  const wiring = window.PracticeRuntimeWiring;
  if (!wiring || typeof wiring.getAdaptiveVocabularyViewModel !== "function") {
    return { visible: false, status: "unavailable" };
  }
  try {
    return wiring.getAdaptiveVocabularyViewModel() || { visible: false, status: "unavailable" };
  } catch {
    return { visible: false, status: "unavailable" };
  }
}

function getAdaptiveVocabularyRuntimeState() {
  const wiring = window.PracticeRuntimeWiring;
  if (!wiring || typeof wiring.getAdaptiveVocabularyRuntimeState !== "function") {
    return { status: "unavailable", session: null };
  }
  try {
    return wiring.getAdaptiveVocabularyRuntimeState() || { status: "unavailable", session: null };
  } catch {
    return { status: "unavailable", session: null };
  }
}

function createAdaptiveVocabularyLaunchContext(runtimeState, secondaryTask, options = {}) {
  const session = runtimeState?.session;
  const task = Array.isArray(session?.tasks) ? session.tasks[0] : null;
  const targetText = typeof task?.targetText === "string" ? task.targetText.trim() : "";
  const opportunity = runtimeState?.opportunity;
  const expectedScheduleItemId = secondaryTask?.scheduleItemId || "";
  if (!session?.sessionId || !task?.taskId || !targetText || !opportunity?.available) {
    return null;
  }
  if (expectedScheduleItemId && opportunity.scheduleItemId !== expectedScheduleItemId) return null;
  if (task.modality !== "vocabulary") return null;
  return {
    mode: runtimeState.currentPurpose === "reinforcement" ? "adaptive_reinforcement" : "adaptive_reassessment",
    taskType: "vocabulary",
    taskId: task.taskId,
    sessionId: session.sessionId,
    scheduleItemId: opportunity.scheduleItemId,
    targetItemKeys: [task.targetId || secondaryTask?.targetId].filter(Boolean),
    targetWords: [targetText],
    reason: secondaryTask?.reason || "",
    source: "daily_recommendation",
    returnPage: "practice",
    reused: options.reused === true
  };
}

function prepareAdaptiveVocabularyLaunch(secondaryTask) {
  const wiring = window.PracticeRuntimeWiring;
  if (!wiring || !secondaryTask?.scheduleItemId) return { ok: false, reason: "missing_opportunity" };

  const currentState = getAdaptiveVocabularyRuntimeState();
  const reusableContext = createAdaptiveVocabularyLaunchContext(currentState, secondaryTask, { reused: true });
  if (reusableContext && ["awaiting_answer", "awaiting_retry", "active"].includes(currentState.status)) {
    return { ok: true, context: reusableContext, reused: true };
  }
  if (currentState?.session && ["awaiting_answer", "awaiting_retry", "active"].includes(currentState.status)) {
    return { ok: false, reason: "invalid_session" };
  }

  const opportunity = wiring.getAdaptiveVocabularyOpportunity?.();
  if (!opportunity?.available || opportunity.scheduleItemId !== secondaryTask.scheduleItemId) {
    return { ok: false, reason: opportunity?.reason || "missing_opportunity" };
  }

  const startResult = wiring.startAdaptiveVocabularyPractice?.();
  if (!startResult?.started) return { ok: false, reason: startResult?.reason || "missing_session" };
  const startedState = startResult.state || getAdaptiveVocabularyRuntimeState();
  const context = createAdaptiveVocabularyLaunchContext(startedState, secondaryTask);
  if (!context) {
    const task = Array.isArray(startedState?.session?.tasks) ? startedState.session.tasks[0] : null;
    return { ok: false, reason: task && !String(task.targetText || "").trim() ? "empty_targets" : "invalid_session" };
  }
  return { ok: true, context, reused: false };
}

function adaptiveVocabularyUnavailableMessage(reason) {
  return reason === "empty_targets" || reason === "missing_opportunity"
    ? "暂时没有需要复测的单词"
    : "当前复测任务已完成";
}

function invalidateAdaptiveRecommendationTask(secondaryTask, reason) {
  if (secondaryTask?.scheduleItemId) invalidAdaptiveRecommendationTaskIds.add(secondaryTask.scheduleItemId);
  clearWordPracticeAdaptiveLaunchContext();
  renderTodayRecommendations();
  integratePracticeInformation();
  if (typeof showToast === "function") showToast(adaptiveVocabularyUnavailableMessage(reason));
}

function handleInvalidAdaptiveVocabularyLaunch(context, reason) {
  const staleTask = context?.scheduleItemId ? { scheduleItemId: context.scheduleItemId } : null;
  invalidateAdaptiveRecommendationTask(staleTask, reason || "invalid_session");
  setTimeout(() => switchPage("practice"), 0);
}

function setWordPracticeAdaptiveLaunchContext(context) {
  if (!context || context.taskType !== "vocabulary") {
    clearWordPracticeAdaptiveLaunchContext();
    return;
  }
  wordPracticeAdaptiveLaunchContext = { ...context };
  wordPracticeEntryState = {
    mode: context.mode === "adaptive_reinforcement" ? "adaptive_reinforcement" : "adaptive_reassessment",
    source: context.source || "daily_recommendation",
    sessionId: context.sessionId,
    taskId: context.taskId,
    scheduleItemId: context.scheduleItemId || null,
    returnPage: context.returnPage || "practice",
    createdAt: new Date().toISOString()
  };
}

function setWordPracticeNormalEntryState(source = "core_training") {
  wordPracticeAdaptiveLaunchContext = null;
  wordPracticeEntryState = {
    mode: "normal",
    source,
    sessionId: null,
    taskId: null,
    scheduleItemId: null,
    returnPage: "vocab",
    createdAt: new Date().toISOString()
  };
  const host = document.getElementById("adaptiveVocabularyWordPracticeHost");
  if (host) {
    host.hidden = true;
    host.innerHTML = "";
  }
}

function clearWordPracticeAdaptiveLaunchContext() {
  wordPracticeAdaptiveLaunchContext = null;
  wordPracticeEntryState = null;
  const host = document.getElementById("adaptiveVocabularyWordPracticeHost");
  if (host) {
    host.hidden = true;
    host.innerHTML = "";
  }
}

function resolveWordPracticeEntryMode(entryState, runtimeState) {
  if (!entryState || entryState.mode === "normal") {
    return { mode: "normal", session: null, entryState: entryState || null, reason: null };
  }
  if (!String(entryState.mode || "").startsWith("adaptive_")) {
    return { mode: "invalid_adaptive", session: null, entryState, reason: "invalid_mode" };
  }
  const session = runtimeState?.session || null;
  const task = Array.isArray(session?.tasks) ? session.tasks[0] : null;
  if (!session || !task) {
    return { mode: "invalid_adaptive", session, entryState, reason: "missing_session" };
  }
  if (session.sessionId !== entryState.sessionId || task.taskId !== entryState.taskId) {
    return { mode: "invalid_adaptive", session, entryState, reason: "session_mismatch" };
  }
  if (task.modality !== "vocabulary" || !String(task.targetText || "").trim()) {
    return { mode: "invalid_adaptive", session, entryState, reason: "invalid_target" };
  }
  if (!["awaiting_answer", "awaiting_retry", "active"].includes(runtimeState?.status)) {
    return { mode: "invalid_adaptive", session, entryState, reason: "inactive_session" };
  }
  return { mode: entryState.mode, session, entryState, task, reason: null };
}

function restoreWordPracticeAdaptiveLaunchContext(resolution) {
  const entryState = resolution?.entryState;
  const task = resolution?.task;
  if (!entryState || !task) return null;
  wordPracticeAdaptiveLaunchContext = {
    mode: entryState.mode,
    taskType: "vocabulary",
    taskId: entryState.taskId,
    sessionId: entryState.sessionId,
    scheduleItemId: entryState.scheduleItemId,
    targetItemKeys: [task.targetId].filter(Boolean),
    targetWords: [String(task.targetText || "").trim()].filter(Boolean),
    reason: wordPracticeAdaptiveLaunchContext?.reason || "",
    source: entryState.source,
    returnPage: entryState.returnPage
  };
  return wordPracticeAdaptiveLaunchContext;
}

function getWordPracticePage() {
  return document.querySelector(".page-word-practice");
}

function getWordPracticeBackButton() {
  return getWordPracticePage()?.querySelector(".back-button");
}

function setWordPracticeBackTarget(target) {
  const backButton = getWordPracticeBackButton();
  if (!backButton) return;
  backButton.dataset.target = target || "vocab";
}

function setWordPracticePageTitle(title) {
  const heading = getWordPracticePage()?.querySelector(".sub-nav h1");
  if (heading) heading.textContent = title;
}

function setWordPracticeStandardContentHidden(hidden) {
  const page = getWordPracticePage();
  if (!page) return;
  page.querySelector(".wp-stats")?.toggleAttribute("hidden", hidden);
  page.querySelector(".wp-mode-strip")?.toggleAttribute("hidden", hidden);
  page.querySelectorAll("[data-wp-panel], [data-wp-actions]").forEach((el) => {
    const isCurrentPanel = el.dataset.wpPanel === wpCurrentMode;
    const isCurrentActions = el.dataset.wpActions === wpCurrentMode;
    el.toggleAttribute("hidden", hidden || (!isCurrentPanel && !isCurrentActions));
  });
  if (hidden) {
    wpBar?.setAttribute("hidden", "");
    speakBar?.setAttribute("hidden", "");
    document.querySelector(".phone-keyboard")?.setAttribute("hidden", "");
    screen?.classList.remove("spell-open");
  }
}

function ensureAdaptiveVocabularyWordPracticeHost() {
  const page = getWordPracticePage();
  if (!page) return null;
  let host = document.getElementById("adaptiveVocabularyWordPracticeHost");
  if (!host) {
    host = document.createElement("section");
    host.id = "adaptiveVocabularyWordPracticeHost";
    host.className = "adaptive-vocabulary-host";
    host.hidden = true;
    const stats = page.querySelector(".wp-stats");
    if (stats && stats.parentNode) stats.parentNode.insertBefore(host, stats);
    else page.appendChild(host);
  }
  if (host.dataset.adaptiveWordPracticeReturnBound !== "1") {
    host.dataset.adaptiveWordPracticeReturnBound = "1";
    host.addEventListener("click", () => {
      setTimeout(() => {
        const viewModel = getAdaptiveVocabularyRuntimeViewModel();
        if (viewModel && viewModel.completed) {
          clearWordPracticeAdaptiveLaunchContext();
          if (typeof renderTodayRecommendations === "function") renderTodayRecommendations();
          switchPage("practice");
        }
      }, 0);
    });
  }
  return host;
}

function renderAdaptiveWordPracticeSession() {
  const context = wordPracticeAdaptiveLaunchContext;
  const viewModel = getAdaptiveVocabularyRuntimeViewModel();
  const hasTarget = !!(viewModel && typeof viewModel.targetText === "string" && viewModel.targetText.trim());
  const sessionMismatch = !!(context && viewModel && (
    viewModel.sessionId !== context.sessionId ||
    viewModel.taskId !== context.taskId
  ));
  if (!context || context.taskType !== "vocabulary" || !viewModel.visible || !viewModel.sessionId || !viewModel.taskId || !hasTarget || sessionMismatch) {
    console.warn("adaptive_vocabulary_session_has_no_target");
    return false;
  }
  const host = ensureAdaptiveVocabularyWordPracticeHost();
  if (!host || !window.VocabularyPracticeVerticalSlice || typeof window.VocabularyPracticeVerticalSlice.createVocabularyPracticeVerticalSlice !== "function") {
    return false;
  }
  if (!wordPracticeAdaptiveController) {
    wordPracticeAdaptiveController = window.VocabularyPracticeVerticalSlice.createVocabularyPracticeVerticalSlice({
      root: window,
      document,
      host
    });
    wordPracticeAdaptiveController.mount?.();
  }
  const rendered = wordPracticeAdaptiveController.render?.();
  return !!(rendered && rendered.visible !== false);
}

function enterAdaptiveWordPractice() {
  if (!wordPracticeAdaptiveLaunchContext) return false;
  const rendered = renderAdaptiveWordPracticeSession();
  if (!rendered) return false;
  setWordPracticePageTitle("单词复测");
  setWordPracticeBackTarget(wordPracticeAdaptiveLaunchContext.returnPage || "practice");
  setWordPracticeStandardContentHidden(true);
  const host = ensureAdaptiveVocabularyWordPracticeHost();
  if (host) host.hidden = false;
  return true;
}

function enterNormalWordPractice() {
  if (wordPracticeEntryState?.mode !== "normal") setWordPracticeNormalEntryState("direct_navigation");
  setWordPracticePageTitle("单词练习");
  setWordPracticeBackTarget("vocab");
  setWordPracticeStandardContentHidden(false);
  wpBar?.removeAttribute("hidden");
  refreshVocabReviewDeck();
  syncWordPractice();
  renderWPPanel(wpCurrentMode);
  if (wpCurrentMode === "spell") {
    document.querySelector(".phone-keyboard")?.removeAttribute("hidden");
    screen?.classList.add("spell-open");
  }
}

function updateTrainingBadges() {
  const queue = renderReinforcementCard();
  if (queue && (!queue.empty || queue.done)) return;

  // 默认音标推荐（作为兜底）
  const todayIdx = Math.floor(Date.now() / 86400000) % 5;
  const defaultPhoneticTexts = [
    { phonemes: ["m", "n"], desc: "/m/ /n/" },
    { phonemes: ["iː", "ɪ"], desc: "/iː/ /ɪ/" },
    { phonemes: ["θ", "ð"], desc: "/θ/ /ð/" },
    { phonemes: ["æ"], desc: "/æ/" },
    { phonemes: ["ʃ", "ʒ"], desc: "/ʃ/ /ʒ/" },
  ];
  
  // 获取听力任务完成情况
  let listeningData = { tasks: [false, false, false] };
  try {
    const saved = STORE.getJSON(STORE.KEYS.LISTENING_DAILY, {});
    const todayKey = new Date().toISOString().slice(0, 10);
    listeningData = saved[todayKey] || { tasks: [false, false, false] };
  } catch {}
  const uncompletedCount = listeningData.tasks.filter(t => !t).length;

  // 更新练习推荐卡片（基于用户训练表现的智能推荐）
  const aiBuddyHint = document.getElementById("aiBuddyHint");
  if (aiBuddyHint) {
    const scoreRecommendation = getPhonemeWeakRecommendation();
    if (scoreRecommendation) {
      aiBuddyHint.textContent = scoreRecommendation.text;
      recommendedPhonemes = scoreRecommendation.phonemes;
      return;
    }
    let hintText;
    const parts = [];
    
    // 如果有薄弱音标，添加音标强化提示
    if (weakPhonemes.length > 0) {
      const phonemeDesc = weakPhonemes.map(p => `/${p}/`).join(" ");
      parts.push(`${phonemeDesc} 发音`);
    }
    
    const vocabularySignals = buildVocabularyMemoryConsumerProjection()?.recommendationSignals || {};
    const vocabularyWorkCount = Number(vocabularySignals.focusCount || 0) + Number(vocabularySignals.dueCount || 0);
    if (vocabularyWorkCount > 0) {
      parts.push(`${vocabularyWorkCount}个单词`);
    }
    
    // 如果有薄弱语法点，添加语法复习提示
    if (weakGrammar.length > 0) {
      const grammarDesc = weakGrammar.slice(0, 2).join("、"); // 最多显示2个
      parts.push(`${weakGrammar.length}个语法点`);
    }
    
    // 如果有需要复习的内容
    if (parts.length > 0) {
      hintText = `今日需强化：${parts.join(" · ")}`;
    } else {
      // 没有薄弱点时显示鼓励话语
      const encouragementTexts = [
        "今日表现很棒！继续保持！",
        "发音越来越标准了，加油！",
        "太棒了！继续挑战更高难度吧！",
        "今日任务完成，发音很标准！",
        "表现出色，继续保持这份热情！",
      ];
      const randomIdx = Math.floor(Math.random() * encouragementTexts.length);
      hintText = encouragementTexts[randomIdx];
    }
    
    // 添加听力任务提示
    if (uncompletedCount > 0) {
      if (parts.length > 0) {
        hintText += ` · ${uncompletedCount}个听力任务`;
      } else {
        hintText += ` · 还有${uncompletedCount}个听力任务待完成`;
      }
    }
    
    aiBuddyHint.textContent = hintText;
  }
}

/* ══════════════════════════════════════════
   页面注册：每页可选 onEnter / onLeave
   ══════════════════════════════════════════ */
let currentPage = "home";
let favoritesReturnPage = "practice";

function isReadingDiagnosticsEnabled() {
  const params = new URLSearchParams(window.location.search || "");
  return params.get("readingDebug") === "1" ||
    params.get("debugReading") === "1" ||
    params.get("engineLinkage") === "1" ||
    params.get("diagnostics") === "reading";
}

const pageHooks = {
  "word-practice": {
    onEnter() { wpBar?.removeAttribute("hidden"); },
    onLeave() { wpBar?.setAttribute("hidden", ""); speakBar?.setAttribute("hidden", ""); },
  },
  reader: {
    onEnter() { 
      applyGlobalFontSize(getSettingsFontSize());
      // 等CSS过渡动画完成（220ms）+ 内容渲染完成后再算进度
      setTimeout(() => {
        initReaderProgress();
        // 内容可能是异步写入的，再补一次保险
        setTimeout(() => {
          initReaderProgress();
        }, 300);
      }, 230);
    },
    onLeave() {
      // 停止朗读
      if (listenActive) stopListenRead();
      // 强制清除所有 reader 残留状态
      readerPage?.classList.remove("reader-ui-visible");
      document.getElementById("readerAaPanel")?.setAttribute("hidden", "");
      document.getElementById("readerTocOverlay")?.setAttribute("hidden", "");
      document.getElementById("longpress-menu")?.setAttribute("hidden", "");
      document.getElementById("word-popover")?.setAttribute("hidden", "");
      document.querySelectorAll(".highlight-menu").forEach(m => m.remove());
      // 确保 screen 上没有残留的浮层 class
      screen?.classList.remove("sheet-open", "search-open", "spell-open");
    },
  },
  coach: {
    onEnter() { coachControls?.removeAttribute("hidden"); },
    onLeave() { coachControls?.setAttribute("hidden", ""); coachEnd?.setAttribute("hidden", ""); },
  },
  phonetics: {
    onLeave() { closePhoneticsDetail({ clearSelection: true }); },
  },
  practice: {
    onEnter() {
      const weakRecommendation = getPhonemeWeakRecommendation();
      if (weakRecommendation) {
        recommendedPhonemes = weakRecommendation.phonemes;
      } else {
        const texts = [
          { phonemes: ["m", "n"] },
          { phonemes: ["iː", "ɪ"] },
          { phonemes: ["θ", "ð"] },
          { phonemes: ["æ"] },
          { phonemes: ["ʃ", "ʒ"] },
        ];
        const todayIdx = Math.floor(Date.now() / 86400000) % texts.length;
        recommendedPhonemes = texts[todayIdx].phonemes;
      }
      try { updateTrainingBadges(); } catch {}
      renderTodayRecommendations();
      integratePracticeInformation();
    },
  },
  reading: {
    onEnter() {
      try {
        const framework = window.ReadingModuleFramework;
        const viewModel = buildReadingViewModel();
        const readingPage = document.querySelector(".page-reading");
        readingPage?.querySelector(".reading-framework-container")?.remove();
        if (isReadingDiagnosticsEnabled() && framework && typeof framework.renderReadingModuleFramework === "function" && readingPage) {
          const container = document.createElement("div");
          container.className = "reading-framework-container";
          const articleListContainer = readingPage.querySelector("#articleListContainer");
          if (articleListContainer) articleListContainer.parentNode.insertBefore(container, articleListContainer);
          else readingPage.insertBefore(container, readingPage.firstChild.nextSibling);
          framework.renderReadingModuleFramework(container, viewModel.frameworkState || framework.getCurrentReadingModuleFrameworkState());
        }
        renderReadingViewModel(viewModel);
      } catch (e) {
        console.warn("Reading view model unavailable", e);
      }
    },
    onLeave() {
      closeReadingFilterDrawer({ discardDraft: true });
    },
  },
  lesson: {
    onEnter() {
      lessonStep = LESSON_STEP.LISTEN;
      lessonLowScoreCount = 0;
      speakIndex = 0;
      step2Complete = false;
      resetWriteInput();

      document.querySelector(".lesson-stage-strip")?.removeAttribute("hidden");
      document.querySelector(".lesson-extension")?.setAttribute("hidden", "");
      document.querySelector(".lesson-summary")?.setAttribute("hidden", "");
      /* Reset speak flow */
      resetSpeakFlow();
      const h1 = document.querySelector(".page-lesson-detail .sub-nav h1");
      if (h1) h1.textContent = "自我介绍";

      updateLessonStepStrip();
    },
  },
};

function isKnownPageTarget(target, availablePages = pages) {
  const normalizedTarget = String(target || "").replace(/^#/, "").trim() || "home";
  const pageList = Array.from(availablePages || []);
  return pageList.some((page) => page?.dataset?.page === normalizedTarget);
}

function resolvePageTarget(target, availablePages = pages) {
  const normalizedTarget = String(target || "").replace(/^#/, "").trim() || "home";
  return isKnownPageTarget(normalizedTarget, availablePages) ? normalizedTarget : "home";
}

function switchPage(target, options = {}) {
  /* warn when leaving mid-lesson (step 2-4) to a main tab */
  if (!options.silent && mainPages.has(target) && currentPage === "lesson" &&
      lessonStep >= LESSON_STEP.SPEAK && lessonStep <= LESSON_STEP.CHALLENGE) {
    showConfirm(
      "离开后本次学习进度不会保存，确定离开吗？",
      "离开",
      () => {
        lessonStep = LESSON_STEP.LISTEN;
        lessonLowScoreCount = 0;
        doSwitchPage(target, options);
      }
    );
    return;
  }
  doSwitchPage(target, options);
}

function doSwitchPage(target, options = {}) {
  try {
    /* 计时器：离开当前页面时停止 */
    if (typeof window.StudyTimer !== "undefined") window.StudyTimer.stop();

    /* onLeave for the page we're leaving */
    pageHooks[currentPage]?.onLeave?.({ from: currentPage, target, options });

    if (target === "favorites" && currentPage !== "favorites" && !options.silent) {
      favoritesReturnPage = currentPage || "practice";
    }

  tabs.forEach((item) => {
    item.classList.toggle("active", item.dataset.target === target);
  });

  pages.forEach((page) => {
    page.classList.toggle("active", page.dataset.page === target);
  });

  screen?.classList.remove("sheet-open", "search-open", "spell-open", "replay-open", "badge-open", "badge-detail-open", "coach-type-open", "edit-open");
  document.querySelector(".badge-modal")?.setAttribute("hidden", "");
  document.getElementById("badgeDetailSheet")?.setAttribute("hidden", "");
  document.querySelector(".dictionary-sheet")?.setAttribute("hidden", "");
  document.querySelector(".phone-keyboard")?.setAttribute("hidden", "");
  coachTypeInput?.setAttribute("hidden", "");
  document.querySelector(".ab-type-input")?.setAttribute("hidden", "");
  document.querySelector(".ab-input-bar")?.removeAttribute("hidden");
  wmComplete?.setAttribute("hidden", "");
  wmRoundEnd?.setAttribute("hidden", "");
  screen?.classList.toggle("subpage-open", !mainPages.has(target));
  if (mainPages.has(target)) {
    requestAnimationFrame(() => {
      restorePhoneticsViewport();
    });
  }

  /* clear search input when navigating */
  if (searchInput) {
    searchInput.value = "";
    searchInput.dispatchEvent(new Event("input"));
  }

  /* onEnter for the page we're entering */
  pageHooks[target]?.onEnter?.();

  currentPage = target;

  /* 计时器：进入学习页面时开始计时 */
  if (typeof window.StudyTimer !== "undefined") window.StudyTimer.startIfLearningPage(target);

  if (!options.silent) {
    try {
      /* 不进返回历史栈的场景：
         - tab 之间切换：避免 iOS 系统边缘返回手势在 tab 页面触发"返回上一个 tab"的反直觉效果
         - 调用方显式要求 replaceHistory（如试用激活后跳转，替换 member 购买页） */
      const shouldReplace = options.replaceHistory ||
                            (mainPages.has(target) && mainPages.has(currentPage));
      if (shouldReplace) {
        history.replaceState(null, "", "#" + target);
      } else {
        window.location.hash = target;
      }
    } catch(e) {
      // file:// protocol fallback, ignore hash error
    }
  }
  } catch (err) {
    console.error("switchPage error:", err);
  }
};

/* helper: create a chat bubble with safe textContent */
const createBubble = (className, text) => {
  const el = document.createElement("div");
  el.className = className;
  if (text) el.textContent = text;
  return el;
};

/* haptic feedback helpers */
const haptic = {
  correct()   { navigator.vibrate?.(50); },
  wrong()     { navigator.vibrate?.([80, 50, 80]); },
  stepDone()  { navigator.vibrate?.(100); },
  recordStart(){ navigator.vibrate?.(30); },
};

/* ══════════════════════════════════════════
   动态问候 + 真实日历
   ══════════════════════════════════════════ */
const updateGreeting = () => {
  const h = new Date().getHours();
  const g = h >= 5 && h < 12 ? "早上好" : h >= 12 && h < 18 ? "下午好" : "晚上好";
  const el = document.getElementById("greeting");
  if (el) el.textContent = g;
  const el2 = document.getElementById("greetingProfile");
  if (el2) el2.textContent = g;
};

const updateStatusBarTime = () => {
  const d = new Date();
  const hh = String(d.getHours()).padStart(2, "0");
  const mm = String(d.getMinutes()).padStart(2, "0");
  const el = document.getElementById("statusTime");
  if (el) el.textContent = `${hh}:${mm}`;
};

updateGreeting();
updateStatusBarTime();
setInterval(() => {
  updateGreeting();
  updateStatusBarTime();
}, 60_000);

/* ══════════════════════════════════════════
   首页数据同步 — 从词库追踪器读取真实数据
   ══════════════════════════════════════════ */

const STREAK_KEY = "yks_streak";

/* ── 统一的 Streak 计算（消除3处重复逻辑） ── */
function getStreak(persist = false) {
  let streak = 0;
  try {
    const data = JSON.parse(STORE.get(STORE.KEYS.STREAK)) || { days: 0, lastDate: "" };
    const today = new Date().toISOString().slice(0, 10);
    if (data.lastDate === today) {
      streak = data.days;
    } else {
      const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
      streak = data.lastDate === yesterday ? data.days + 1 : 1;
      if (persist) {
        try { STORE.setJSON(STORE.KEYS.STREAK, {days:streak,lastDate:today}); } catch {}
      }
    }
  } catch {}
  return streak;
}

/* ══════════════════════════════════════════
   Flutter 友好的数据模型层（纯数据，无 DOM 依赖）
   ─ UserState: 统一用户状态（streak/xp/level/theme/progress）
   ─ SpeechService: 语音合成服务（封装重复的 utter 模式）
   ══════════════════════════════════════════ */

/* 用户状态模型 —— 映射 Flutter: class UserState */
const UserState = {
  /** 从 STORE 读取并构建完整用户状态（纯数据，无副作用） */
  build() {
    const streak = getStreak();
    let theme = "";
    let themeIdx = 0;
    try {
      const td = STORE.getJSON(STORE.KEYS.CURRENT_THEME);
      if (td) { theme = td.theme || ""; themeIdx = td.idx || 0; }
    } catch {}
    let progress = 0;
    try {
      const pd = STORE.getJSON(STORE.KEYS.THEME_PROGRESS);
      if (pd && typeof pd.progress === "number") progress = pd.progress;
    } catch {}
    const xp = parseInt(STORE.get(STORE.KEYS.LESSON_XP)) || 0;
    const level = (typeof window.LearningState !== "undefined" && window.LearningState?.getCurrentCefrStage?.()) || STORE.get(STORE.KEYS.USER_LEVEL) || "Pre-A1";
    return { level, streak, theme, themeIdx, progress, xp };
  },

  /** @deprecated 旧 XP 累加，仅兼容保留。不影响能力成长值、阶段、推荐和页面进度。 */
  addXp(amount) {
    try {
      const current = parseInt(STORE.get(STORE.KEYS.LESSON_XP)) || 0;
      STORE.set(STORE.KEYS.LESSON_XP, current + amount);
      return current + amount;
    } catch { return 0; }
  },

  /** 获取能力成长值数据（替代旧 XP 条） */
  getXpBarData(levelConfig) {
    const abilityGrowth = window.RuntimeProgressSummary?.getAbilityGrowth?.() || null;
    if (abilityGrowth) {
      return {
        xpCurrent: abilityGrowth.score,
        xpMax: abilityGrowth.maxScore,
        xpPercent: abilityGrowth.progressPercent,
        gap: abilityGrowth.remainingScore,
        stage: abilityGrowth.stage,
        weakestDimension: abilityGrowth.weakestDimension,
        isAbilityGrowth: true,
        legacyXp: parseInt(STORE.get(STORE.KEYS.LESSON_XP)) || 0,
      };
    }
    const xp = parseInt(STORE.get(STORE.KEYS.LESSON_XP)) || 0;
    const xpMax = (levelConfig && levelConfig.profileXpMax) || 2000;
    const xpCurrent = xp;
    const xpPercent = Math.min(Math.round((xpCurrent / xpMax) * 100), 100);
    const gap = xpMax - xpCurrent;
    return { xpCurrent, xpMax, xpPercent, gap, isAbilityGrowth: false };
  },
};

/* 语音合成服务 —— 映射 Flutter: class SpeechService */
const SpeechService = {
  /** 创建带统一配置的 SpeechSynthesisUtterance */
  create(text, rate = 0.7) {
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = getSettingsAccent() === "us" ? "en-US" : "en-GB";
    utter.rate = rate;
    return utter;
  },

  /** 朗读并在发音开始时触发高亮回调 */
  speakWithHighlight(text, rate, onStart) {
    const utter = this.create(text, rate);
    if (onStart) utter.onstart = onStart;
    speechSynthesis.speak(utter);
    return utter;
  },

  /** 逐部分朗读并同步高亮（用于自然拼读/音节拼读） */
  speakSequenceWithHighlight(parts, opts) {
    const { rate = 0.5, delay = 1000, getHighlightEls, onComplete } = opts;
    parts.forEach((part, i) => {
      setTimeout(() => {
        const utter = this.create(part, rate);
        utter.onstart = () => {
          const els = getHighlightEls();
          els.forEach(el => el.classList.remove("highlight"));
          if (els[i]) els[i].classList.add("highlight");
        };
        /* 最后一个部分用 onend 触发完成回调，消除与 onstart 的竞态 */
        if (i === parts.length - 1 && onComplete) {
          utter.onend = () => setTimeout(onComplete, 200);
        }
        speechSynthesis.speak(utter);
      }, i * delay);
    });
  },
};


function renderHomeLearningPath(levelConfig, state) {
  if (typeof LearningPathStore === "undefined") return null;
  const plan = LearningPathStore.build({
    level: state?.level || getUserLevel(),
    levelConfig,
    state,
  });

  const heroTitle = document.getElementById("heroTitle");
  const heroDesc = document.getElementById("heroDesc");
  const heroDay = document.getElementById("heroDay");
  const heroBar = document.getElementById("heroProgressFill");
  const heroPct = document.getElementById("heroProgressText");
  const heroCta = document.querySelector(".hero-cta");

  if (heroTitle) heroTitle.textContent = plan.title;
  if (heroDesc) heroDesc.textContent = plan.desc;
  if (heroDay) heroDay.textContent = `第 ${plan.day} 天`;
  if (heroBar) heroBar.style.width = plan.progress + "%";
  if (heroPct) {
    heroPct.textContent = "学习进度 " + plan.progress + "%";
    heroPct.closest(".hero-progress")?.setAttribute("aria-label", "学习进度 " + plan.progress + "%");
  }
  if (heroCta) heroCta.dataset.target = plan.targetPage || "lesson";

  return plan;
}

function findCourseContentLessonContext(lessonId) {
  if (typeof lessonId !== "string" || !lessonId.trim()) return null;
  const domain = window.CourseContentDomain;
  if (!domain || typeof domain.getLesson !== "function") return null;
  const targetLessonId = lessonId.trim();
  const currentLesson = domain.getLesson(targetLessonId);
  if (!currentLesson) return null;
  const unit = currentLesson.unitId ? domain.getUnit(currentLesson.unitId) : null;
  if (!unit) return null;
  return { currentLesson, unit };
}

function getFormalHomeLessonId(lessonId) {
  if (typeof lessonId !== "string" || !lessonId.trim()) return "";
  const normalizedLessonId = lessonId.trim();
  return findCourseContentLessonContext(normalizedLessonId) ? normalizedLessonId : "";
}

function resolveHomeHeroCourseIdentity(input) {
  const nextSuggestion = input?.nextSuggestion || null;
  const summary = input?.summary || {};
  const course = input?.course || {};

  function buildFormalIdentity(lessonId, source) {
    const context = findCourseContentLessonContext(lessonId);
    const formalLesson = context?.currentLesson || null;
    const formalUnit = context?.unit || null;
    return {
      lessonId,
      unitId: formalLesson?.unitId || formalUnit?.unitId || "",
      lesson: formalLesson,
      scene: formalLesson?.scene || null,
      title: formalLesson?.scene?.title || formalLesson?.title || "",
      subtitle: formalLesson?.goal || formalLesson?.title || "",
      source
    };
  }

  if (nextSuggestion?.type === "next_lesson" && nextSuggestion?.title) {
    const lessonId = getFormalHomeLessonId(nextSuggestion.lessonId);
    if (lessonId) return buildFormalIdentity(lessonId, "stage_next_suggestion");
  }
  if (summary.currentLessonTitle) {
    const lessonId = getFormalHomeLessonId(summary.currentLessonId);
    if (lessonId) return buildFormalIdentity(lessonId, "runtime_progress_summary");
  }
  if (course.lessonTitle) {
    const lessonId = getFormalHomeLessonId(course.lessonId);
    if (lessonId) return buildFormalIdentity(lessonId, "home_learning_state");
  }
  return { lessonId: "", unitId: "", title: "", subtitle: "", source: "no_formal_hero_lesson_id" };
}

function getUnitLifeMapIconPath(iconKey) {
  const icons = {
    people: "M7 19c0-3 2-5 5-5s5 2 5 5M9 7a3 3 0 1 0 6 0 3 3 0 0 0-6 0M4 17c0-2 1.3-3.6 3.2-4.4M16.8 12.6C18.7 13.4 20 15 20 17M5 8c1.2-1.4 2.4-2.1 3.6-2.2M19 8c-1.2-1.4-2.4-2.1-3.6-2.2",
    person: "M8 19c0-2.7 1.8-4.5 4-4.5s4 1.8 4 4.5M9 8a3 3 0 1 0 6 0 3 3 0 0 0-6 0M6 12.5c-1.2.8-2 2.1-2 3.7M18 12.5c1.2.8 2 2.1 2 3.7",
    coffee: "M6 8h9v6a4 4 0 0 1-4 4H10a4 4 0 0 1-4-4V8ZM15 10h2a2 2 0 0 1 0 4h-2M8 5c0-.8.5-1.3 1-2M12 5c0-.8.5-1.3 1-2M6 20h10",
    handshake: "M7.5 12.8l2.4-2.4a2.1 2.1 0 0 1 3 0l1.2 1.2M5.8 14.5l2 2a2 2 0 0 0 2.8 0l.7-.7M12.6 15.9l1 1a2 2 0 0 0 2.8 0l1.8-1.8M3.8 10.4l3.5-3.5 3.2 3.2M20.2 10.4l-3.5-3.5-2.6 2.6M7.4 12.7l4.7 4.7M4.8 9.4l-2 2 4.4 4.4M19.2 9.4l2 2-4.4 4.4",
    heart: "M12 20s-7-4.2-7-9a4 4 0 0 1 7-2.6A4 4 0 0 1 19 11c0 4.8-7 9-7 9Z",
    message: "M5 6.5h14a2 2 0 0 1 2 2v6.5a2 2 0 0 1-2 2H10l-5 3v-3H5a2 2 0 0 1-2-2V8.5a2 2 0 0 1 2-2ZM7.5 11h9M7.5 14h5.5",
    shopping: "M7 8h10l-.8 11H7.8L7 8ZM9 8a3 3 0 0 1 6 0M10 12h4",
    goodbye: "M8 18c1.2.8 2.5 1.2 4 1.2 4 0 7-3 7-7s-3-7-7-7c-1.5 0-2.9.4-4 1.2M10 9l-4 3 4 3M6 12h9",
    help: "M8 11c0-2.2 1.8-4 4-4s4 1.6 4 3.7c0 2.8-4 3-4 5.3M12 20h.1M6 18a8 8 0 1 1 12 0",
    thanks: "M12 20s-7-4.2-7-9a4 4 0 0 1 7-2.6A4 4 0 0 1 19 11c0 4.8-7 9-7 9Z",
    challenge: "M12 1v22M4.93 4.93l14.14 14.14M19.07 4.93L4.93 19.07",
    check: "M6 12.5l3.4 3.4L18.5 7",
  };
  return icons[iconKey] || "M7 12h10M12 7v10";
}

function createUnitLifeMapIcon(iconKey, className = "unit-life-map__svg") {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("class", className);
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("focusable", "false");
  const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
  path.setAttribute("d", getUnitLifeMapIconPath(iconKey));
  svg.appendChild(path);
  return svg;
}

function renderHomeUnitLifeMap(unitLifeMap) {
  const card = document.getElementById("homeUnitLifeMapCard");
  const route = document.getElementById("homeUnitLifeMapRoute");
  if (!card || !route) return;

  const hasMap = !!(unitLifeMap && Array.isArray(unitLifeMap.nodes) && unitLifeMap.nodes.length === 4);
  card.hidden = !hasMap;
  route.textContent = "";
  if (!hasMap) return;

  unitLifeMap.nodes.forEach((node) => {
    const item = document.createElement("div");
    item.className = "unit-life-map__node";
    if (node.id && node.id === unitLifeMap.activeSceneId) {
      item.classList.add("unit-life-map__node--active");
    }

    const icon = document.createElement("span");
    icon.className = "unit-life-map__icon";
    icon.appendChild(createUnitLifeMapIcon(node.iconKey));

    const label = document.createElement("span");
    label.className = "unit-life-map__label";
    label.textContent = node.label;

    item.append(icon, label);
    route.appendChild(item);
  });
}

const HOME_LESSON_ICON_BY_ID = Object.freeze({
  "pre-a1-001": "coffee",
  "pre-a1-002": "handshake",
  "pre-a1-003": "heart",
  "pre-a1-004": "message",
  "pre-a1-005": "heart"
});

const HOME_SCENARIO_ICON_BY_ID = Object.freeze({
  "coffee-shop-order": "coffee",
  "first-meeting": "handshake",
  "preference": "heart",
  "want": "message",
  "thanks": "heart"
});

function getHomeLearningPathIconKey(node) {
  if (!node) return "person";
  if (node.type === "stage_challenge") return "challenge";
  if (node.type !== "lesson") return "person";
  return HOME_LESSON_ICON_BY_ID[node.lessonId] ||
    HOME_SCENARIO_ICON_BY_ID[node.scenarioId] ||
    "person";
}

function buildLearningPathPreview(currentLessonId, stageStatus) {
  if (!window.CourseContentDomain || typeof window.CourseContentDomain.getLearningPathWindow !== "function") {
    return null;
  }
  const rawPreview = window.CourseContentDomain.getLearningPathWindow(currentLessonId, stageStatus);
  if (!rawPreview || !Array.isArray(rawPreview.nodes)) return null;

  /* 统一路径节点标题解析：
   * - lesson：使用 lesson.pathTitle（四字标题）
   * - stage_challenge：使用领域层 getStageChallengePathTitle（唯一来源）
   * - 其他：保留 node.title（已由领域层产生） */
  const resolvePathTitle = (node) => {
    if (!node) return "";
    if (node.type === "lesson" && node.lessonId) {
      const lesson = typeof window.CourseContentDomain.getLesson === "function"
        ? window.CourseContentDomain.getLesson(node.lessonId)
        : null;
      return typeof lesson?.pathTitle === "string" ? lesson.pathTitle : "";
    }
    if (node.type === "stage_challenge") {
      const resolver = typeof window.CourseContentDomain.getStageChallengePathTitle === "function"
        ? window.CourseContentDomain.getStageChallengePathTitle
        : null;
      return resolver ? resolver(node.stageId) : (node.title || "");
    }
    return node.title || "";
  };

  const status = stageStatus?.status || "learning";
  if (["challenge_ready", "challenge_in_progress"].includes(status)) {
    return {
      ...rawPreview,
      nodes: [
        { title: "表达感谢", status: "completed", type: "lesson", lessonId: "pre-a1-005" },
        { title: resolvePathTitle({ type: "stage_challenge", stageId: "Pre-A1" }), status: "current", type: "stage_challenge", stageId: "Pre-A1" },
        { title: "A1 入门", status: "upcoming", type: "stage_placeholder", stageId: "A1", planned: true },
        { title: "A1 课程", status: "future", type: "stage_placeholder", stageId: "A1", planned: true }
      ],
      currentNodeIndex: 1
    };
  }

  const currentIndex = Number.isInteger(rawPreview.currentNodeIndex)
    ? rawPreview.currentNodeIndex
    : rawPreview.nodes.findIndex((node) => node?.isCurrent);
  const safeCurrentIndex = currentIndex >= 0 ? currentIndex : 0;
  return {
    ...rawPreview,
    nodes: rawPreview.nodes.slice(0, 4).map((node, index) => {
      const formalLesson = node && node.type === "lesson" && node.lessonId && typeof window.CourseContentDomain.getLesson === "function"
        ? window.CourseContentDomain.getLesson(node.lessonId)
        : null;
      const enrichedNode = {
        ...node,
        title: resolvePathTitle(node),
        scenarioId: formalLesson?.scenarioId || node?.scenarioId || "",
        status: index < safeCurrentIndex
          ? "completed"
          : index === safeCurrentIndex
            ? "current"
            : index === safeCurrentIndex + 1
              ? "upcoming"
              : "future"
      };
      return {
        ...enrichedNode,
        iconKey: getHomeLearningPathIconKey(enrichedNode)
      };
    }),
    currentNodeIndex: safeCurrentIndex
  };
}

function getHomeContinueLearningPathTitle(learningPathPreview) {
  if (!learningPathPreview || !Array.isArray(learningPathPreview.nodes)) return "";
  const rawIndex = Number.isInteger(learningPathPreview.currentNodeIndex)
    ? learningPathPreview.currentNodeIndex
    : learningPathPreview.nodes.findIndex((node) => node?.status === "current" || node?.isCurrent);
  const currentIndex = rawIndex >= 0 ? rawIndex : 0;
  const activeNode = learningPathPreview.nodes[currentIndex] || null;
  if (!activeNode || activeNode.type !== "lesson") return "";
  return String(activeNode.title || activeNode.label || "").trim();
}

function getHomeContinueLearningDescription(lesson, scene, fallback) {
  const lessonDescription = typeof lesson?.shortDescription === "string"
    ? lesson.shortDescription.trim()
    : "";
  if (lessonDescription) return lessonDescription;
  const sceneDescription = typeof scene?.shortDescription === "string"
    ? scene.shortDescription.trim()
    : "";
  if (sceneDescription) return sceneDescription;
  return typeof fallback === "string" ? fallback.trim() : "";
}

function renderLearningPathPreview(learningPathPreview) {
  const card = document.getElementById("homeLearningPathPreviewCard");
  const route = document.getElementById("homeLearningPathPreviewRoute");
  if (!card || !route) return;

  const hasPath = !!(learningPathPreview && Array.isArray(learningPathPreview.nodes) && learningPathPreview.nodes.length > 0);
  card.hidden = !hasPath;
  route.textContent = "";
  if (!hasPath) return;

  const nodes = learningPathPreview.nodes.slice(0, 4);
  const connectors = document.createElement("div");
  connectors.className = "learning-path-preview__connectors";
  for (let index = 0; index < Math.max(0, nodes.length - 1); index += 1) {
    const connector = document.createElement("span");
    const leftStatus = nodes[index]?.status || "";
    const rightStatus = nodes[index + 1]?.status || "";
    connector.className = "learning-path-preview__connector";
    if (leftStatus === "completed" && rightStatus === "current") {
      connector.classList.add("learning-path-preview__connector--completed");
    } else {
      connector.classList.add("learning-path-preview__connector--future");
    }
    connectors.appendChild(connector);
  }
  route.appendChild(connectors);

  nodes.forEach((node) => {
    const item = document.createElement("div");
    item.className = "learning-path-preview__node";
    const nodeStatus = ["completed", "current", "upcoming", "future"].includes(node.status)
      ? node.status
      : (node.isCurrent ? "current" : node.planned ? "future" : "upcoming");
    item.classList.add(`learning-path-preview__node--${nodeStatus}`);

    const icon = document.createElement("span");
    icon.className = "learning-path-preview__icon";
    icon.appendChild(createUnitLifeMapIcon(node.iconKey || getHomeLearningPathIconKey(node), "learning-path-preview__svg"));

    const label = document.createElement("span");
    label.className = "learning-path-preview__label";
    label.textContent = node.title;

    item.append(icon, label);
    route.appendChild(item);
  });
}

function syncHomeProgress() {
  /* ── 连续天数 ── */
  const summary = window.RuntimeProgressSummary?.buildProgressSummary?.() || {};
  const streak = Math.max(0, Number(summary.streakDays ?? 0));
  const mpStreak = document.getElementById("mpStreak");
  if (mpStreak) mpStreak.textContent = streak;

  /* ── 累计词汇 ── */
  let totalWords = 0;
  try {
    totalWords = Number(summary.vocabularyTotalCount ?? summary.vocabularyLearnedCount ?? 0);
  } catch {}
  const mpWords = document.getElementById("mpWords");
  if (mpWords) mpWords.textContent = totalWords;

  /* ── 今日分钟（估算：每词约0.5分钟） ── */
  let todayMins = 0;
  try {
    todayMins = Math.max(0, Math.round(Number(summary.todayMinutes || 0)));
  } catch {}
  const mpMins = document.getElementById("mpMins");
  if (mpMins) mpMins.textContent = todayMins;

  renderHomeLearningPath(levelContentMap[getUserLevel()] || levelContentMap["Pre-A1"], UserState.build());

  // 阶段完成卡片：如果 canAdvance，在 hero-card 下方插入阶段完成结果
  renderStageAdvanceCard();
}

function getHomeLessonEvidenceEvents(lessonId, learningState) {
  if (!lessonId) return [];
  try {
    if (window.LearningState && typeof window.LearningState.getLearningEvidenceEventsForLesson === "function") {
      return window.LearningState.getLearningEvidenceEventsForLesson(lessonId) || [];
    }
  } catch (e) {}
  const events = Array.isArray(learningState?.learningEvidenceEvents)
    ? learningState.learningEvidenceEvents
    : [];
  return events.filter((event) => event && event.lessonId === lessonId);
}

function isHomeLessonCompleted(lessonId, learningState, events) {
  if (!lessonId) return false;
  const lessonResult = learningState?.lessonResults?.[lessonId] || null;
  const status = lessonResult?.status || lessonResult?.completionStatus || "";
  const completedLessons = Array.isArray(learningState?.completedLessons)
    ? learningState.completedLessons
    : [];
  return events.some((event) => event?.type === "lesson_completed") ||
    completedLessons.some((item) => (typeof item === "string" ? item : item?.lessonId) === lessonId) ||
    ["passed", "mastered", "completed"].includes(status);
}

function deriveHomeLessonCtaState({ lessonId, learningState } = {}) {
  const state = learningState || window.LearningState?.getLearningState?.() || {};
  const events = getHomeLessonEvidenceEvents(lessonId, state);
  const completed = isHomeLessonCompleted(lessonId, state, events);
  const lessonResult = lessonId ? state?.lessonResults?.[lessonId] : null;
  const hasStartedEvidence = events.some((event) => [
    "lesson_started",
    "task_started",
    "task_completed",
    "listen_choice_correct",
    "listen_choice_wrong",
    "tap_understanding_completed",
    "politeness_choice_completed",
    "speech_completed",
    "substitution_completed",
    "scenario_completed"
  ].includes(event?.type));
  const hasRecoverableProgress = !!lessonResult && !completed;
  if (!completed && (hasStartedEvidence || hasRecoverableProgress)) {
    return { state: "in_progress", label: "继续学习" };
  }
  return { state: "not_started", label: "开始学习" };
}

/* 进入首页时刷新数据 */
function buildHomeViewModel() {
  const runtime = window.HomeRuntimeWiring;
  const homeStateApi = window.HomeLearningState;
  let base = {};
  try {
    base = runtime?.mapHomeRuntimeToViewModel?.() || runtime?.getHomeFallbackData?.() || {};
  } catch (e) {
    console.warn("HomeRuntimeWiring unavailable", e);
  }

  const homeState = homeStateApi?.getCurrentHomeLearningState?.() || {};
  const learningState = window.LearningState?.getLearningState?.() || {};
  const userState = UserState.build();
  const levelConfig = levelContentMap[userState.level] || levelContentMap["Pre-A1"];
  const plan = typeof LearningPathStore !== "undefined"
    ? LearningPathStore.build({ level: userState.level, levelConfig, state: userState })
    : null;
  const dailyRecommendationPlan = buildDailyRecommendationPlan(plan);
  if (dailyRecommendationPlan) currentDailyRecommendationPlan = dailyRecommendationPlan;
  const summary = window.RuntimeProgressSummary?.buildProgressSummary?.() || {};

  // ── 阶段状态摘要（A1 Stage Progression v1）──
  const stageStatus = summary.stageStatusSummary || null;
  const stageStatusType = stageStatus?.status || "learning";

  const course = homeState.currentCourse || {};
  const runtimeCourse = base.continueLearningCard || {};
  const learningResults = Object.values(learningState.lessonResults || {})
    .filter((result) => result && ["passed", "mastered"].includes(result.status || result.completionStatus))
    .sort((a, b) => String(b.completedAt || "").localeCompare(String(a.completedAt || "")));
  const recent = learningResults[0]
    || (Array.isArray(homeState.recentCompletedLessons) ? homeState.recentCompletedLessons[0] : null);
  const progress = Math.max(0, Math.min(100, Math.round(Number(summary.currentLessonProgressPercent || 0))));
  const todayMinutes = Number(homeState.today?.studyMinutes || summary.todayMinutes || 0);

  let nextSuggestion = null;
  try {
    nextSuggestion = window.StageEngine?.recommendFromLearningState?.(learningState)
      || window.StageEngine?.getNextRecommendation?.(learningState)
      || null;
  } catch (e) {}

  // ── 根据阶段状态决定首页主动作 ──
  let heroTitle = "";
  let heroSubtitle = "";
  let heroActionTarget = "lesson";
  const heroCourseIdentity = resolveHomeHeroCourseIdentity({ nextSuggestion, summary, course });
  let heroCourseId = heroCourseIdentity.lessonId;
  let heroActionLabel = "开始学习";

  if (stageStatus) {
    switch (stageStatusType) {
      case "learning":
        heroTitle = heroCourseIdentity.title
          || (nextSuggestion?.type === "next_lesson"
            ? (nextSuggestion.title || course.lessonTitle)
            : (summary.currentLessonTitle || course.lessonTitle || runtimeCourse.title || plan?.title || levelConfig.heroTitle));
        heroSubtitle = heroCourseIdentity.subtitle || plan?.desc || levelConfig.heroDesc || runtimeCourse.subtitle || stageStatus.statusMessage;
        heroActionTarget = "lesson";
        heroCourseId = heroCourseIdentity.lessonId;
        heroActionLabel = "开始学习";
        break;
      case "challenge_ready":
        if (stageStatus.challengeRecommended) {
          heroTitle = "Pre-A1 阶段挑战已准备好";
        } else {
          heroTitle = "Pre-A1 阶段挑战已开放";
        }
        heroSubtitle = stageStatus.statusMessage || "约 5–8 分钟";
        heroActionTarget = "stage_challenge";
        heroActionLabel = stageStatus.primaryActionLabel || "开始 Pre-A1 阶段挑战";
        break;
      case "challenge_in_progress":
        heroTitle = "继续 Pre-A1 阶段挑战";
        heroSubtitle = stageStatus.statusMessage || "继续挑战";
        heroActionTarget = "stage_challenge";
        heroActionLabel = stageStatus.primaryActionLabel || "继续阶段挑战";
        break;
      case "challenge_failed":
        heroTitle = "上次挑战未通过";
        heroSubtitle = stageStatus.statusMessage || "你可以重新挑战或先强化";
        heroActionTarget = "stage_challenge";
        heroActionLabel = stageStatus.primaryActionLabel || "重新挑战";
        break;
      case "challenge_passed":
        heroTitle = "挑战已通过";
        heroSubtitle = stageStatus.statusMessage || "准备进入 A1";
        heroActionTarget = "advance_stage";
        heroActionLabel = stageStatus.primaryActionLabel || "进入 A1";
        break;
      case "advanced":
        if (stageStatus.hasNextStageContent) {
          heroTitle = "A1 已解锁";
          heroSubtitle = "开始 A1 第一课";
          heroActionTarget = "lesson";
          heroActionLabel = "开始 A1 第一课";
        } else {
          heroTitle = "A1 已解锁";
          heroSubtitle = stageStatus.statusMessage || "A1 正式课程内容尚未接入当前原型";
          heroActionTarget = "a1_summary";
          heroActionLabel = stageStatus.primaryActionLabel || "查看 Pre-A1 成长总结";
        }
        break;
    }
  } else {
    // 降级：无阶段状态时使用原有逻辑
    heroTitle = heroCourseIdentity.title
      || (nextSuggestion?.type === "next_lesson"
        ? (nextSuggestion.title || course.lessonTitle)
        : (summary.currentLessonTitle || course.lessonTitle || runtimeCourse.title || plan?.title || levelConfig.heroTitle));
    heroSubtitle = heroCourseIdentity.subtitle || plan?.desc || levelConfig.heroDesc || runtimeCourse.subtitle;
    heroActionTarget = ["practice", "review_needed"].includes(nextSuggestion?.type) ? "practice" : "lesson";
    heroActionLabel = "开始学习";
  }

  const isLessonLearningState = !stageStatus || stageStatus.status === "learning";
  const heroLessonCtaState = deriveHomeLessonCtaState({ lessonId: heroCourseId, learningState });
  if (isLessonLearningState && heroActionTarget === "lesson") {
    heroActionLabel = heroLessonCtaState.label;
  }

  const learningPathPreview = buildLearningPathPreview(heroCourseId, stageStatus);
  const activePathTitle = getHomeContinueLearningPathTitle(learningPathPreview);
  const activePathDescription = getHomeContinueLearningDescription(
    heroCourseIdentity.lesson,
    heroCourseIdentity.scene,
    heroSubtitle
  );

  const unitLifeMap = null;

  return {
    ...base,
    greeting: (() => { const hour = new Date().getHours(); return hour >= 5 && hour < 12 ? "\u65e9\u4e0a\u597d" : hour >= 12 && hour < 18 ? "\u4e0b\u5348\u597d" : "\u665a\u4e0a\u597d"; })(),
    displayName: (STORE.getJSON("yks_user_profile", {}) || {}).nickname || "\u53ef\u53ef",
    subtitle: todayMinutes > 0 ? `今日 ${todayMinutes} 分钟 · 继续完成当前课程` : "今天又是进步的一天",
    today: {
      minutes: todayMinutes,
      streakDays: Math.max(0, Number(summary.streakDays ?? 0)),
      vocabularyCount: Number(summary.vocabularyTotalCount ?? summary.vocabularyLearnedCount ?? 0),
      xp: summary.xp || Number(homeState.today?.xp || userState.xp || 0),
    },
    continueLearningCard: {
      ...runtimeCourse,
      title: isLessonLearningState
        ? (activePathTitle || heroTitle)
        : heroTitle,
      subtitle: isLessonLearningState
        ? (activePathDescription || heroSubtitle)
        : heroSubtitle,
      courseId: heroCourseId,
      actionTarget: isLessonLearningState
        ? (dailyRecommendationPlan?.primaryTask?.targetPage || heroActionTarget)
        : heroActionTarget,
      actionLabel: heroActionLabel,
      canStart: true,
      progress,
      progressLabel: `本课进度 ${progress}%`,
      levelLabel: levelConfig.heroLevel,
      dayLabel: summary.streakDays > 0 ? `第 ${summary.streakDays} 天` : levelConfig.heroDay,
    },
    dailyRecommendationPlan,
    learningPathPreview,
    stageStatus: stageStatus,
    recentLearning: recent ? { title: recent.lessonTitle || recent.lessonId, lessonId: recent.lessonId || "" } : null,
    nextSuggestion,
    learningStateSummary: {
      completedLessons: summary.courseCompletedCount || (Array.isArray(learningState.completedLessons) ? learningState.completedLessons.length : 0),
      weakChunkCount: summary.weakChunks ? summary.weakChunks.length : (Array.isArray(learningState.weakChunks) ? learningState.weakChunks.length : 0),
      pendingRescuePackCount: summary.pendingRescuePacks ? summary.pendingRescuePacks.length : 0,
      reviewHistoryCount: summary.reviewHistoryCount || 0,
    },
  };
}

function renderHomeViewModel(viewModel) {
  if (!viewModel) return;
  const setText = (id, value) => {
    const node = document.getElementById(id);
    if (node) node.textContent = value;
  };

  setText("greeting", viewModel.greeting);
  setText("homeLearningSubtitle", viewModel.subtitle);
  setText("heroLevel", viewModel.continueLearningCard.levelLabel);
  setText("heroDay", viewModel.continueLearningCard.dayLabel);
  setText("heroTitle", viewModel.continueLearningCard.title);
  setText("heroDesc", viewModel.continueLearningCard.subtitle);
  setText("heroProgressText", viewModel.continueLearningCard.progressLabel);
  setText("mpStreak", viewModel.today.streakDays);
  setText("mpWords", viewModel.today.vocabularyCount);
  setText("mpMins", viewModel.today.minutes);

  const progress = document.getElementById("heroProgressFill");
  if (progress) progress.style.width = viewModel.continueLearningCard.progress + "%";
  progress?.closest(".hero-progress")?.setAttribute("aria-label", viewModel.continueLearningCard.progressLabel);

  const recentText = document.getElementById("heroRecentLesson");
  if (recentText) {
    recentText.textContent = viewModel.recentLearning ? "最近完成：" + viewModel.recentLearning.title : "";
    recentText.hidden = !viewModel.recentLearning;
  }

  const heroCta = document.querySelector(".hero-cta");
  if (heroCta) {
    heroCta.dataset.target = viewModel.continueLearningCard.actionTarget || "lesson";
    heroCta.dataset.lessonSession = viewModel.continueLearningCard.courseId || "pre-a1-001";
    // 更新 CTA 按钮文案
    if (viewModel.continueLearningCard.actionLabel) {
      const ctaLabel = heroCta.querySelector(".hero-cta-label, .cta-label, .btn-text");
      if (ctaLabel) {
        ctaLabel.textContent = viewModel.continueLearningCard.actionLabel;
      } else {
        heroCta.textContent = viewModel.continueLearningCard.actionLabel;
      }
    }
  }

  renderLearningPathPreview(viewModel.learningPathPreview);

  document.getElementById("homeLearningStatePanel")?.remove();
}

function integrateHomeLearningInformation() {
  renderHomeViewModel(buildHomeViewModel());
}

pageHooks.home = {
  onEnter() {
    syncHomeProgress();
    integrateHomeLearningInformation();
  },
  onLeave() {
    // 清理首页的状态
    document.querySelectorAll(".home-search-btn").forEach(btn => btn.classList.remove("active"));
    document.getElementById("searchInput")?.setAttribute("hidden", "");
  },
};

function getCurrentProfileDataViewModel() {
  const runtimeSummary = window.RuntimeProgressSummary?.buildProgressSummary?.() || {};
  const learningState = window.LearningState?.getLearningState?.() || {};
  const nowIso = new Date().toISOString();
  let vocabularyProjection = runtimeSummary.vocabularyMemoryProjection || null;
  if (!vocabularyProjection && window.VocabularyMemoryConsumerProjection?.buildVocabularyMemoryConsumerProjection) {
    vocabularyProjection = window.VocabularyMemoryConsumerProjection.buildVocabularyMemoryConsumerProjection({
      memoryItems: learningState.memoryItems || {},
      legacyWords: STORE.getJSON(STORE.KEYS.WORDS, {}) || {},
      now: nowIso
    });
  }

  let readingState = {
    summary: {
      completedCount: runtimeSummary.articlesRead || 0,
      readingMinutes: runtimeSummary.readingMinutes || 0,
      todayNewWords: runtimeSummary.todayNewWords || 0,
      savedArticleCount: 0
    }
  };
  try {
    if (window.ReadingUserState?.getReadingStateProjection && window.ReadingContentRegistry?.getAllReadingArticles) {
      const projection = window.ReadingUserState.getReadingStateProjection({
        state: window.ReadingUserState.loadReadingUserState?.() || {},
        articles: window.ReadingContentRegistry.getAllReadingArticles(),
        now: nowIso
      });
      readingState = {
        ...(projection || {}),
        summary: {
          ...(projection?.summary || {}),
          savedArticleCount: Array.isArray(projection?.readLaterIds) ? projection.readLaterIds.length : 0
        }
      };
    }
  } catch (e) {}

  let growthState = null;
  try {
    const growthSummary = window.ProfileGrowthSummary;
    growthState = growthSummary?.createProfileGrowthSnapshot?.({
      state: growthSummary.getCurrentProfileGrowthSummaryState?.(),
      homeState: window.HomeLearningState?.getCurrentHomeLearningState?.() || null,
      practiceSummary: window.PracticeModuleFramework?.getCurrentPracticeModuleFrameworkState?.() || null,
      readingSummary: window.ReadingModuleFramework?.getCurrentReadingModuleFrameworkState?.() || null,
      learningState
    }) || null;
    if (growthState && typeof runtimeSummary.streakDays === "number") {
      growthState.streak.currentDays = runtimeSummary.streakDays;
      growthState.streak.bestDays = Math.max(growthState.streak.bestDays, runtimeSummary.streakDays);
    }
    if (growthState) growthSummary.updateProfileGrowthSummaryState?.(growthState);
  } catch (e) {}

  const savedProfile = STORE.getJSON("yks_user_profile", {}) || {};
  let membershipState = { tier: "free", isMember: false, expiryAt: null, upgradeAvailable: true, shareRewardAvailable: false };
  try {
    if (typeof Membership !== "undefined" && Membership.isMember()) {
      const status = Membership.getStatus?.() || {};
      const source = Membership.getSource?.() || status.source || "";
      const remainingDays = Number(Membership.getRemainingDays?.() || 0);
      membershipState = {
        tier: source === "trial" ? "trial" : remainingDays > 365 ? "lifetime" : "yearly",
        isMember: true,
        expiryAt: status.expireDate || null,
        upgradeAvailable: true,
        shareRewardAvailable: false,
        remainingDays,
        source
      };
    } else if (typeof InviteService !== "undefined") {
      const records = InviteService.getRecords?.() || {};
      membershipState.shareRewardAvailable = Number(records.invitedCount || 0) > 0;
      membershipState.invitedCount = Number(records.invitedCount || 0);
    }
  } catch (e) {}

  const streakState = STORE.getJSON(STORE.KEYS.STREAK, {}) || {};
  const profileData = window.ProfileDataViewModel?.buildProfileDataViewModel?.({
    learningState,
    runtimeProgressSummary: {
      ...runtimeSummary,
      totalStudyMinutes: Number(runtimeSummary.totalStudyMinutes || runtimeSummary.weeklyMinutes || 0)
    },
    vocabularyProjection,
    readingState,
    growthState,
    streakState: {
      days: typeof runtimeSummary.streakDays === "number" ? runtimeSummary.streakDays : Number(streakState.days || 0),
      longestDays: Math.max(Number(streakState.longestDays || 0), Number(streakState.days || 0), Number(runtimeSummary.streakDays || 0))
    },
    achievementState: { badges: runtimeSummary.badgeProgressList || [] },
    membershipState,
    userProfile: {
      nickname: savedProfile.nickname || "",
      avatar: localStorage.getItem(AVATAR_KEY) || "",
      level: runtimeSummary.currentLevel || learningState.currentCefrStage || getUserLevel()
    },
    servicesState: {
      makeUpCheckInRemaining: typeof makeupRemaining === "number" ? makeupRemaining : 0,
      learningRecordShareAvailable: true,
      settingsAvailable: true
    },
    now: nowIso
  }) || null;

  if (profileData) {
    profileData.runtimeProgressSummary = runtimeSummary;
    profileData.growthState = growthState;
    profileData.membershipDisplay = buildMembershipDisplayFromProfileData(profileData);
  }
  return profileData;
}

function buildMembershipDisplayFromProfileData(profileData) {
  const membership = profileData?.membership || {};
  const invitedCount = Number(membership.invitedCount || 0);
  if (membership.isMember) {
    const remainingDays = Number(membership.remainingDays || 0);
    if (membership.tier === "trial" || remainingDays <= 30) {
      return { planClass: "trial", title: "👑 试用中", subtitle: `剩余 ${remainingDays} 天` };
    }
    if (membership.tier === "yearly") {
      const date = membership.expiryAt ? new Date(membership.expiryAt) : null;
      const formatted = date && !Number.isNaN(date.getTime()) ? `${date.getFullYear()}.${String(date.getMonth() + 1).padStart(2, "0")}.${String(date.getDate()).padStart(2, "0")}` : "";
      return { planClass: "yearly", title: "👑 年度会员", subtitle: formatted ? `有效期至 ${formatted}` : `剩余 ${remainingDays} 天` };
    }
    return { planClass: "lifetime", title: "👑 终身会员", subtitle: "已解锁全部学习权益" };
  }
  return {
    planClass: "free",
    title: "👑 免费版",
    subtitle: invitedCount > 0 ? `已邀请 ${invitedCount} 位好友` : "解锁全部课程与训练"
  };
}

/* ── 我的页数据同步 – 与首页 localStorage 联动 ── */
function syncProfileStats(profileData) {
  /* ── 累计天数（复用统一函数） ── */
  const streak = Number(profileData?.learning?.streakDays ?? getStreak());

  /* ── 连续打卡里程碑 ── */
  const streakBodyStrong = document.querySelector(".streak-body strong");
  if (streakBodyStrong) {
    streakBodyStrong.textContent = `已连续开口 ${streak} 天`;
  }

  /* ── 更新里程碑 dot 高亮状态 ── */
  const milestones = [3, 7, 14, 30];
  const streakDots = document.querySelectorAll(".streak-dots span");
  streakDots.forEach((dot, index) => {
    const milestone = milestones[index];
    dot.classList.remove("done", "next");
    if (streak >= milestone) {
      dot.classList.add("done");
    } else if (milestone === milestones.find(m => m > streak)) {
      dot.classList.add("next");
    }
  });

  /* ── 更新提示文字 ── */
  const streakBodySpan = document.querySelector(".streak-body span");
  if (streakBodySpan) {
    const nextMilestone = milestones.find(m => m > streak);
    if (nextMilestone) {
      streakBodySpan.textContent = `保持下去，再坚持 ${nextMilestone - streak} 天解锁 ${nextMilestone} 天徽章`;
    } else {
      streakBodySpan.textContent = "太棒了！你已完成所有连续打卡里程碑";
    }
  }
}

/* ══════════════════════════════════════════
   长期发音分析卡片数据同步
   ══════════════════════════════════════════ */
/* ══════════════════════════════════════════
   成长记录统一模块
   ══════════════════════════════════════════ */

/* 从真实数据获取成长曲线 */
function getGrowthChartData(metric, range) {
  const series = window.RuntimeProgressSummary?.buildProgressSummary?.()?.growthSeries?.[metric] || [];
  if (!series || !series.length) return [];

  var result = [];
  var today = new Date();
  var maxPoints = range === "week" ? 7 : (range === "month" ? 30 : 36);
  var startDay = maxPoints - 1;

  for (var i = startDay; i >= 0; i--) {
    var expectedDate = new Date(today.getFullYear(), today.getMonth(), today.getDate() - i);
    var dateStr = expectedDate.toISOString().slice(0, 10);
    var point = series.find(function (p) { return p.date === dateStr; });
    result.push(point ? point.value : 0);
  }

  return result;
}

const growthLabels = {
  week: ['一','二','三','四','五','六','日'],
  month: [],
  all: [],
};

/* 初始化 month 和 all 标签 */
(() => {
  for (let i = 1; i <= 30; i++) growthLabels.month.push(i);
  for (let i = 1; i <= 36; i++) growthLabels.all.push(i);
})();

function renderGrowthChart(metric, range, prefix) {
  const data = getGrowthChartData(metric, range);
  const labels = growthLabels[range] || [];
  const hasTrend = data.filter(function(v) { return Number.isFinite(v) && v > 0; }).length >= 2;
  const W = 320, H = 100, padX = 16, padY = 14;
  const maxV = (data && data.length) ? Math.max(...data.filter(function(v) { return v > 0; }), 1) : 1;
  const minV = Math.min(...data, maxV);
  const rangeV = maxV - minV || 1;
  
  const points = data.map((v, i) => {
    const x = padX + (i / (data.length - 1 || 1)) * (W - padX * 2);
    const y = H - padY - ((v - minV) / rangeV) * (H - padY * 2);
    return { x, y, v };
  });
  
  const lineD = points.length > 0 ? points.map((p, i) => (i === 0 ? 'M' : 'L') + p.x.toFixed(1) + ' ' + p.y.toFixed(1)).join(' ') : '';
  const areaD = points.length > 0 ? lineD + ' L' + points[points.length - 1].x.toFixed(1) + ' ' + (H - padY) + ' L' + points[0].x.toFixed(1) + ' ' + (H - padY) + ' Z' : '';
  
  const lineEl = document.getElementById(prefix + 'Line');
  const areaEl = document.getElementById(prefix + 'Area');
  const dotsEl = document.getElementById(prefix + 'Dots');
  const labelsEl = document.getElementById(prefix === 'gr' ? 'grChartLabels' : 'grDetailLabels');
  const chartEl = document.getElementById(prefix + 'Chart');
  const emptyEl = document.getElementById(prefix === 'gr' ? 'grChartEmpty' : 'grDetailChartEmpty');

  chartEl?.toggleAttribute('hidden', !hasTrend);
  labelsEl?.toggleAttribute('hidden', !hasTrend);
  emptyEl?.toggleAttribute('hidden', hasTrend);

  if (!hasTrend) {
    if (lineEl) lineEl.setAttribute('d', '');
    if (areaEl) areaEl.setAttribute('d', '');
    if (dotsEl) dotsEl.innerHTML = '';
    if (labelsEl) labelsEl.innerHTML = '';
    return;
  }

  if (lineEl) lineEl.setAttribute('d', lineD);
  if (areaEl) areaEl.setAttribute('d', areaD);
  
  if (dotsEl) {
    dotsEl.innerHTML = '';
    const step = Math.max(1, Math.floor(points.length / 7));
    points.forEach((p, i) => {
      if (i % step === 0 || i === points.length - 1) {
        const circle = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
        circle.setAttribute('cx', p.x.toFixed(1));
        circle.setAttribute('cy', p.y.toFixed(1));
        circle.setAttribute('r', '3');
        circle.classList.add('gr-dot');
        dotsEl.appendChild(circle);
      }
    });
  }
  
  if (labelsEl) {
    labelsEl.innerHTML = '';
    const step = Math.max(1, Math.floor(labels.length / 6));
    labels.forEach((l, i) => {
      if (i % step === 0 || i === labels.length - 1) {
        const span = document.createElement('span');
        span.textContent = l;
        labelsEl.appendChild(span);
      }
    });
  }
}

function getGrowthMetric() {
  return document.querySelector('#grDetailDataTabs .gr-dtab.active')?.dataset.metric || 'pronunciation';
}

function getGrowthRange() {
  return document.querySelector('#grDetailTimeTabs .gr-tab.active')?.dataset.range || 'month';
}

function getGrowthStreak() {
  return Math.max(0, Number(window.RuntimeProgressSummary?.buildProgressSummary?.()?.streakDays ?? 0));
}

function syncGrowthRecord(profileData) {
  const metric = getGrowthMetric();
  const range = getGrowthRange();
  /* 渲染折叠卡片图表 */
  renderGrowthChart(metric, range, 'gr');
  /* 渲染详情弹窗图表 */
  renderGrowthChart(metric, range, 'grDetail');
  
  const streak = Number(profileData?.learning?.streakDays ?? getGrowthStreak());
  const text = '已坚持 ' + streak + ' 天';
  const badge = document.getElementById('grStreakBadge');
  const detailBadge = document.getElementById('grDetailStreak');
  if (badge) badge.textContent = text;
  if (detailBadge) detailBadge.textContent = text;
}

/* ── 成长记录弹窗 ── */

/* 成长记录数据模型 — 对接真实学习数据 */
const GrowthRecord = {
  /** 获取成长记录数据 */
  getData() {
    return STORE.getJSON(STORE.KEYS.GROWTH_RECORD, {
      firstSpeakDate: null,
      firstSpeakScore: 0,
      scores: { pronunciation: [], fluency: [], duration: [], vocabulary: [] },
    });
  },

  /** 记录一次练习成绩 */
  recordScore(metric, score) {
    const data = this.getData();
    const today = new Date().toISOString().slice(0, 10);
    if (!data.firstSpeakDate) {
      data.firstSpeakDate = today;
      data.firstSpeakScore = score;
    }
    if (!data.scores[metric]) data.scores[metric] = [];
    data.scores[metric].push({ date: today, score });
    if (data.scores[metric].length > 36) data.scores[metric].shift();
    STORE.setJSON(STORE.KEYS.GROWTH_RECORD, data);
  },

  recordVocabularySnapshot(snapshot = {}) {
    const data = this.getData();
    const today = new Date().toISOString().slice(0, 10);
    const total = Number(snapshot.total || 0);
    const mastered = Number(snapshot.mastered || 0);
    const capabilityScore = Number(snapshot.capabilityScore || 0);
    if (!data.firstSpeakDate) {
      data.firstSpeakDate = today;
      data.firstSpeakScore = total;
    }
    if (!data.scores.vocabulary) data.scores.vocabulary = [];
    data.scores.vocabulary.push({
      date: today,
      score: total,
      total,
      mastered,
      capabilityScore
    });
    if (data.scores.vocabulary.length > 36) data.scores.vocabulary.shift();
    STORE.setJSON(STORE.KEYS.GROWTH_RECORD, data);
  },

  /** 获取指定指标的首次成绩 */
  getFirstScore(metric) {
    const data = this.getData();
    const scores = data.scores[metric] || [];
    return scores.length > 0 ? scores[0].score : 0;
  },

  /** 获取指定指标的最近成绩 */
  getLatestScore(metric) {
    const data = this.getData();
    const scores = data.scores[metric] || [];
    return scores.length > 0 ? scores[scores.length - 1].score : 0;
  },

  /** 计算指定指标的提升百分比 */
  getImprovement(metric) {
    const first = this.getFirstScore(metric);
    const latest = this.getLatestScore(metric);
    if (first === 0) return 0;
    return Math.round(((latest - first) / first) * 100);
  },

  /** 获取第一次开口日期 */
  getFirstSpeakDate() {
    const data = this.getData();
    return data.firstSpeakDate;
  },

  /** 获取指定指标的时间轴内容 */
  getTimeline(metric) {
    const data = this.getData();
    const metricLabels = {
      pronunciation: { first: '首次发音', latest: '发音稳定度', unit: '分' },
      fluency: { first: '首次流利度', latest: '流利度', unit: '分' },
      duration: { first: '首次开口时长', latest: '开口时长', unit: '秒' },
      vocabulary: { first: '首次词汇量', latest: '词汇量', unit: '词' },
    };
    const label = metricLabels[metric] || metricLabels.pronunciation;
    const firstScore = this.getFirstScore(metric);
    const latestScore = this.getLatestScore(metric);
    const improvement = this.getImprovement(metric);
    const streak = getStreak();

    return [
      {
        day: 1,
        date: data.firstSpeakDate || 'Day 1',
        title: label.first,
        hint: firstScore > 0 ? `${label.unit === '秒' ? firstScore + 's' : firstScore + label.unit}` : '暂无数据',
        showPlay: firstScore > 0,
      },
      {
        day: 7,
        date: '第 7 天',
        title: streak >= 7 ? '连续学习一周' : '坚持学习中',
        showPlay: false,
      },
      {
        day: 'today',
        date: '今天',
        title: `${label.latest}${improvement >= 0 ? '提升' : '变化'} ${Math.abs(improvement)}%`,
        hint: latestScore > 0 ? `${label.unit === '秒' ? latestScore + 's' : latestScore + label.unit}` : '',
        showPlay: latestScore > 0,
      },
    ];
  },
};

function openGrowthDetail() {
  const metric = getGrowthMetric();
  const range = getGrowthRange();
  /* 同步 detail tabs 状态到当前选项 */
  document.querySelectorAll('#grDetailTimeTabs .gr-tab').forEach(t => {
    t.classList.toggle('active', t.dataset.range === range);
  });
  document.querySelectorAll('#grDetailDataTabs .gr-dtab').forEach(t => {
    t.classList.toggle('active', t.dataset.metric === metric);
  });
  renderGrowthChart(metric, range, 'grDetail');
  
  const streak = getGrowthStreak();
  const detailBadge = document.getElementById('grDetailStreak');
  if (detailBadge) detailBadge.textContent = '已坚持 ' + streak + ' 天';

  /* 会员已开通则隐藏解锁提示 */
  const unlockBanner = document.getElementById('grDetailUnlock');
  if (unlockBanner) {
    if (typeof Membership !== "undefined" && Membership.isMember()) {
      unlockBanner.setAttribute('hidden', '');
    } else {
      unlockBanner.removeAttribute('hidden');
    }
  }

  /* 渲染指标对应的时间轴 */
  renderGrowthTimeline(metric);
  
  const sheet = document.getElementById('grDetailSheet');
  if (sheet) {
    sheet.removeAttribute('hidden');
    void sheet.offsetHeight;
    sheet.classList.add('open');
    document.querySelector('.screen')?.classList.add('sheet-open');
  }
}

/* 根据指标渲染时间轴 */
function renderGrowthTimeline(metric) {
  const timeline = document.getElementById('grDetailTimeline');
  if (!timeline) return;
  const items = GrowthRecord.getTimeline(metric);
  timeline.innerHTML = items.map(item => `
    <div class="gr-tl-item" data-day="${item.day}">
      <div class="gr-tl-dot${item.day === 'today' ? ' active' : ''}"></div>
      <div class="gr-tl-content">
        <span class="gr-tl-date">${item.date}</span>
        <strong>${item.title}</strong>
        ${item.hint ? `<span class="gr-tl-hint">${item.hint}</span>` : ''}
        ${item.showPlay ? `<button class="gr-tl-play" type="button" aria-label="播放录音">
          <svg viewBox="0 0 24 24"><polygon points="8,5 19,12 8,19"/></svg>
          ${item.day === 'today' ? '播放对比' : '听听当时的发音'}
        </button>` : ''}
      </div>
    </div>
  `).join('');
}

function closeGrowthDetail() {
  const sheet = document.getElementById('grDetailSheet');
  if (!sheet) return;
  sheet.classList.remove('open');
  document.querySelector('.screen')?.classList.remove('sheet-open');
  setTimeout(() => {
    sheet.setAttribute('hidden', '');
  }, 350);
  
  /* 同步弹窗内的选择回折叠卡片 */
  const metric = getGrowthMetric();
  const range = getGrowthRange();
  renderGrowthChart(metric, range, 'gr');
}

/* 进入我的页时刷新数据 */
function buildProfileViewModel() {
  const runtime = window.ProfileRuntimeWiring;
  const profileData = getCurrentProfileDataViewModel();
  const summary = profileData?.runtimeProgressSummary || {};
  let base = {};
  try {
    base = runtime?.mapProfileRuntimeToViewModel?.() || runtime?.getProfileFallbackData?.() || {};
  } catch (e) {
    console.warn("ProfileRuntimeWiring unavailable", e);
  }

  const growthState = profileData?.growthState || null;
  const level = profileData?.user?.cefrStage || summary.currentLevel || getUserLevel();
  const levelConfig = levelContentMap[level] || levelContentMap["Pre-A1"];
  const displayName = profileData?.user?.nickname || base.profileHeader?.displayName || "可可";
  const streakDays = Number(profileData?.learning?.streakDays || 0);
  const xp = UserState.getXpBarData(levelConfig);
  if (!xp.isAbilityGrowth) {
    const learningXp = summary.xp || Number(growthState?.growthStats?.totalMockXp || 0);
    if (learningXp > xp.xpCurrent) {
      xp.xpCurrent = learningXp;
      xp.xpPercent = Math.min(Math.round((learningXp / xp.xpMax) * 100), 100);
      xp.gap = Math.max(0, xp.xpMax - learningXp);
    }
  }

  const membershipDisplay = profileData?.membershipDisplay || { planClass: "free", title: "👑 免费版", subtitle: "解锁全部课程与训练" };

  const linkageActivityStats = window.LearningContextLinker?.getActivityStats?.() || {};

  if (growthState && Array.isArray(summary.badgeProgressList)) {
    const badgeMap = {};
    summary.badgeProgressList.forEach(function(b) { badgeMap[b.id] = b; });
    if (Array.isArray(growthState.badges)) {
      growthState.badges = growthState.badges.map(function(badge) {
        var realBadge = badgeMap[badge.id];
        if (realBadge) {
          badge.progress = realBadge.progress;
          badge.status = realBadge.status;
        }
        return badge;
      });
    }
  }

  return {
    ...base,
    profileHeader: { ...(base.profileHeader || {}), displayName, level },
    streakSummary: { ...(base.streakSummary || {}), streakDays },
    profileData,
    growthState,
    levelDisplay: { badge: levelConfig.profileBadge, label: "当前阶段：" + level, nextLevel: levelConfig.profileNextLevel, ...xp },
    membershipDisplay,
    linkageActivityStats,
    linkageBadgeProgress: summary.badgeProgressList || {},
    displayFallback: !base.runtimeAvailable,
    summary,
  };
}

function renderProfileAchievementPreview(achievements) {
  const badges = Array.isArray(achievements?.recentBadges) ? achievements.recentBadges : [];
  const previewItems = document.querySelectorAll('.page-profile .badge-grid article:not([data-action="open-badge"])');

  previewItems.forEach((item, index) => {
    const badge = badges[index];
    item.toggleAttribute("hidden", !badge);
    if (!badge) return;

    const unlocked = badge.status === "unlocked";
    item.classList.toggle("unlocked", unlocked);
    item.classList.toggle("locked", !unlocked);
    item.setAttribute("aria-label", `${badge.title}，${unlocked ? "已解锁" : "未解锁"}`);
    const label = item.querySelector(".badge-orb-label");
    if (label) label.textContent = badge.title;
  });
}

function renderProfileWeeklySummary(profileData) {
  const weekly = profileData?.growth?.weeklyActivity || {};
  const learning = profileData?.learning || {};
  const values = {
    profileWeeklyMinutes: Number(learning.weeklyStudyMinutes || weekly.totalMinutes || 0),
    profileWeeklyLessons: Number(weekly.completedLessonCount || 0),
    profileWeeklyPractice: Number(weekly.practiceCount || 0),
    profileWeeklyReading: Number(weekly.readingCount || 0),
  };

  Object.entries(values).forEach(([id, value]) => {
    const node = document.getElementById(id);
    if (node) node.textContent = String(Math.max(0, value));
  });
}

function renderProfileViewModel(viewModel) {
  if (!viewModel) return;
  const setText = (selector, value) => {
    const node = document.querySelector(selector);
    if (node) node.textContent = value;
  };
  setText("#profileUsername", viewModel.profileHeader.displayName);
  setText("#profileBadge", viewModel.levelDisplay.badge);
  const xpBar = document.getElementById("profileXpBar");
  const abilityValue = document.getElementById("profileAbilityValue");
  if (xpBar) xpBar.style.width = viewModel.levelDisplay.xpPercent + "%";
  if (abilityValue) abilityValue.textContent = `${viewModel.levelDisplay.xpCurrent} / ${viewModel.levelDisplay.xpMax}`;
  const memberCard = document.querySelector(".member-center-card");
  if (memberCard) {
    memberCard.classList.remove("free", "trial", "yearly", "lifetime");
    memberCard.classList.add(viewModel.membershipDisplay.planClass);
  }
  setText("#memberStatus", viewModel.membershipDisplay.title);
  setText("#memberSubtitle", viewModel.membershipDisplay.subtitle);
  const growthRecordCard = document.getElementById("growthRecordCard");
  const growthRecordHint = growthRecordCard?.querySelector(".gr-expand-hint span");
  const growthRecordLabel = viewModel.profileData?.membership?.isMember
    ? "查看完整成长记录"
    : "会员解锁完整记录";
  if (growthRecordHint) growthRecordHint.textContent = growthRecordLabel;
  if (growthRecordCard) growthRecordCard.setAttribute("aria-label", growthRecordLabel);
  renderProfileWeeklySummary(viewModel.profileData);
  renderProfileAchievementPreview(viewModel.profileData?.achievements);
}

pageHooks.profile = {
  onEnter() {
    const viewModel = buildProfileViewModel();
    syncProfileStats(viewModel.profileData);
    syncGrowthRecord(viewModel.profileData);
    loadUserAvatar();
    renderProfileViewModel(viewModel);
    document.getElementById("vocabularyReviewPanel")?.remove();
  },
};

/* ── 会员状态页：已是会员时进入，展示剩余天数/到期日/权益 ── */
pageHooks["member-status"] = {
  onEnter() {
    if (typeof Membership === "undefined") return;
    const isMember = Membership.isMember();
    const days = Membership.getRemainingDays();
    const source = Membership.getSource();
    const status = Membership.getStatus();
    const expireDate = status.expireDate || "";

    /* 会员类型文案 */
    let typeText = "会员";
    let titleText = "会员有效中";
    let badgeText = "👑";
    if (source === "trial") {
      typeText = "试用会员";
      titleText = "试用中";
      badgeText = "🎯";
    } else if (source === "purchase") {
      if (days > 365) {
        typeText = "终身会员";
        titleText = "终身会员";
        badgeText = "💎";
      } else {
        typeText = "年度会员";
        titleText = "会员有效中";
        badgeText = "👑";
      }
    } else if (source === "invite") {
      typeText = "邀请奖励会员";
      titleText = "邀请奖励中";
      badgeText = "🎁";
    }

    setTextSafe("#memberStatusBadge", badgeText);
    setTextSafe("#memberStatusTitle", titleText);
    setTextSafe("#memberStatusSubtitle", `剩余 ${days} 天`);
    setTextSafe("#memberStatusType", typeText);
    setTextSafe("#memberStatusExpire", expireDate || "—");
    /* 开通时间：当前未记录 startDate，显示 — */
    setTextSafe("#memberStatusStart", "—");

    /* 如果不是会员（理论上不应进入此页，但兜底处理），显示提示 */
    if (!isMember) {
      setTextSafe("#memberStatusTitle", "尚未开通会员");
      setTextSafe("#memberStatusSubtitle", "开通即可解锁全部功能");
    }
  },
};

function setTextSafe(selector, text) {
  const node = document.querySelector(selector);
  if (node) node.textContent = String(text);
}

/* 点击昵称跳转到个人主页 */
document.addEventListener('click', (e) => {
  const usernameEl = e.target.closest('.profile-username');
  if (usernameEl) {
    switchPage('profile-detail');
    return;
  }
});

/* ══════════════════════════════════════════
   头像上传与管理
   ══════════════════════════════════════════ */
const AVATAR_KEY = 'yks_user_avatar';

/* 加载并显示用户头像 */
function loadUserAvatar() {
  try {
    const avatarData = localStorage.getItem(AVATAR_KEY);
    const detailUserAvatar = document.getElementById('detailUserAvatar');
    const detailDefaultAvatar = document.getElementById('detailDefaultAvatar');
    const profileUserAvatar = document.getElementById('profileUserAvatar');
    const profileDefaultAvatar = document.getElementById('profileDefaultAvatar');

    if (avatarData) {
      /* 个人主页显示用户头像 */
      if (detailUserAvatar) {
        detailUserAvatar.src = avatarData;
        detailUserAvatar.hidden = false;
      }
      if (detailDefaultAvatar) {
        detailDefaultAvatar.hidden = true;
      }

      /* 我的页面显示用户头像 */
      if (profileUserAvatar) {
        profileUserAvatar.src = avatarData;
        profileUserAvatar.hidden = false;
      }
      if (profileDefaultAvatar) {
        profileDefaultAvatar.hidden = true;
      }
    } else {
      /* 没有头像，显示默认小鸟 */
      if (detailUserAvatar) detailUserAvatar.hidden = true;
      if (detailDefaultAvatar) detailDefaultAvatar.hidden = false;
      if (profileUserAvatar) profileUserAvatar.hidden = true;
      if (profileDefaultAvatar) profileDefaultAvatar.hidden = false;
    }
  } catch (e) {
    console.error('加载头像失败:', e);
  }
}

/* 保存头像到本地存储 */
function saveUserAvatar(base64Data) {
  try {
    localStorage.setItem(AVATAR_KEY, base64Data);
    loadUserAvatar();
  } catch (e) {
    console.error('保存头像失败:', e);
    alert('图片太大，请尝试选择更小的图片');
  }
}

/* 处理头像文件选择 */
function handleAvatarSelect(event) {
  const file = event.target.files[0];
  if (!file) return;

  /* 检查文件类型 */
  if (!file.type.startsWith('image/')) {
    alert('请选择图片文件');
    return;
  }

  /* 检查文件大小（最大5MB） */
  if (file.size > 5 * 1024 * 1024) {
    alert('图片大小不能超过5MB');
    return;
  }

  const reader = new FileReader();
  reader.onload = function(e) {
    const base64Data = e.target.result;
    saveUserAvatar(base64Data);
  };
  reader.onerror = function() {
    alert('读取图片失败，请重试');
  };
  reader.readAsDataURL(file);
}

/* 初始化头像上传功能 */
function initAvatarUpload() {
  const avatarInput = document.getElementById('avatarInput');
  const changeAvatarBtn = document.getElementById('changeAvatarBtn');

  if (changeAvatarBtn && avatarInput) {
    changeAvatarBtn.addEventListener('click', () => {
      avatarInput.click();
    });
  }

  if (avatarInput) {
    avatarInput.addEventListener('change', handleAvatarSelect);
  }

  /* 页面加载时显示头像 */
  loadUserAvatar();
}

/* 页面加载完成后初始化 */
document.addEventListener('DOMContentLoaded', initAvatarUpload);

/* 进入个人主页时刷新头像 */
const originalProfileDetailOnEnter = pageHooks['profile-detail']?.onEnter;
pageHooks['profile-detail'] = {
  onEnter() {
    loadUserAvatar();
    originalProfileDetailOnEnter?.();
  }
};

/* ══════════════════════════════════════════
   编辑弹窗功能
   ══════════════════════════════════════════ */
const EDIT_KEY = 'yks_user_profile';
let currentEditField = '';
let currentVerifyCode = ''; // 存储验证码（邮箱/手机号共用）
let verifyCodeExpireTime = 0; // 验证码过期时间
let isSubmittingProfile = false; // 防止连续 Enter 或连续点击重复提交

const editFieldConfig = {
  nickname: { label: '修改昵称', placeholder: '请输入昵称', type: 'text' },
  email: { label: '修改邮箱', placeholder: '请输入邮箱', type: 'email' },
  password: { label: '修改密码', placeholder: '请输入新密码', type: 'password' },
  phone: { label: '修改手机号', placeholder: '请输入手机号', type: 'tel' }
};

function openEditModal(field) {
  const config = editFieldConfig[field];
  if (!config) return;

  currentEditField = field;
  currentVerifyCode = '';
  verifyCodeExpireTime = 0;

  const overlay = document.getElementById('editModalOverlay');
  const title = document.getElementById('editModalTitle');
  const input = document.getElementById('editModalInput');
  const errorEl = document.getElementById('editModalError');
  const verifyEl = document.getElementById('editModalVerify');
  const verifyInput = document.getElementById('editModalVerifyInput');
  const verifyError = document.getElementById('editModalVerifyError');
  const verifyBtn = document.getElementById('editModalVerifyBtn');
  const oldPasswordEl = document.getElementById('editModalOldPassword');
  const oldPasswordInput = document.getElementById('editModalOldPasswordInput');
  const oldPasswordError = document.getElementById('editModalOldPasswordError');

  if (title) title.textContent = config.label;
  if (input) {
    input.type = config.type;
    input.placeholder = config.placeholder;
    input.value = '';
    input.removeAttribute('disabled');
    input.removeAttribute('readonly');
    input.autofocus = true;
    input.classList.remove('error');
  }
  if (errorEl) errorEl.hidden = true;
  
  /* 邮箱和手机号都需要验证码 */
  if (verifyEl) verifyEl.hidden = (field !== 'email' && field !== 'phone');
  if (verifyInput) {
    verifyInput.value = '';
    verifyInput.classList.remove('error');
  }
  if (verifyError) verifyError.hidden = true;
  if (verifyBtn) {
    verifyBtn.textContent = '发送验证码';
    verifyBtn.classList.remove('disabled');
  }
  
  /* 修改密码需要输入原密码 */
  if (oldPasswordEl) oldPasswordEl.hidden = field !== 'password';
  if (oldPasswordInput) {
    oldPasswordInput.value = '';
    oldPasswordInput.classList.remove('error');
  }
  if (oldPasswordError) oldPasswordError.hidden = true;
  
  if (overlay) overlay.hidden = false;
  
  /* 显示虚拟键盘 */
  document.querySelector(".phone-keyboard")?.removeAttribute("hidden");
  screen?.classList.add("edit-open");
  
  /* 修改密码时，焦点在原密码输入框 */
  if (field === 'password' && oldPasswordInput) {
    requestAnimationFrame(() => {
      oldPasswordInput.focus({ preventScroll: false });
    });
  } else {
    requestAnimationFrame(() => {
      if (input) {
        input.focus({ preventScroll: false });
        input.select();
      }
    });
  }
}

function closeEditModal() {
  const overlay = document.getElementById('editModalOverlay');
  if (overlay) overlay.hidden = true;
  currentEditField = null;
  
  /* 隐藏虚拟键盘 */
  document.querySelector(".phone-keyboard")?.setAttribute("hidden", "");
  screen?.classList.remove("edit-open");
}

function validateField(field, value) {
  const errorEl = document.getElementById('editModalError');
  const inputEl = document.getElementById('editModalInput');
  
  if (errorEl) errorEl.hidden = true;
  if (inputEl) inputEl.classList.remove('error');
  
  if (!value) {
    if (errorEl) {
      errorEl.textContent = '请输入内容';
      errorEl.hidden = false;
    }
    if (inputEl) inputEl.classList.add('error');
    return false;
  }
  
  if (field === 'email') {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(value)) {
      if (errorEl) {
        errorEl.textContent = '请输入有效的邮箱地址';
        errorEl.hidden = false;
      }
      if (inputEl) inputEl.classList.add('error');
      return false;
    }
  }
  
  if (field === 'phone') {
    const phoneRegex = /^1[3-9]\d{9}$/;
    if (!phoneRegex.test(value)) {
      if (errorEl) {
        errorEl.textContent = '请输入有效的11位手机号';
        errorEl.hidden = false;
      }
      if (inputEl) inputEl.classList.add('error');
      return false;
    }
  }
  
  if (field === 'password') {
    if (value.length < 6) {
      if (errorEl) {
        errorEl.textContent = '密码长度不能少于6位';
        errorEl.hidden = false;
      }
      if (inputEl) inputEl.classList.add('error');
      return false;
    }
  }
  
  return true;
}

function getFieldValue(field) {
  /* 密码字段从 localStorage 获取真实值 */
  if (field === 'password') {
    try {
      const data = JSON.parse(localStorage.getItem(EDIT_KEY) || '{}');
      return data.password || '';
    } catch (e) {
      return '';
    }
  }
  
  const map = {
    nickname: 'detailNickname',
    email: 'detailEmail',
    phone: 'detailPhone'
  };
  const el = document.getElementById(map[field]);
  return el ? el.textContent.trim() : '';
}

function saveEditField(value) {
  if (!currentEditField) return;

  try {
    const data = JSON.parse(localStorage.getItem(EDIT_KEY) || '{}');
    data[currentEditField] = value;
    localStorage.setItem(EDIT_KEY, JSON.stringify(data));

    /* 更新页面显示 */
    const map = {
      nickname: ['detailNickname', 'profileUsername'],
      email: ['detailEmail'],
      phone: ['detailPhone'],
      password: ['detailPassword']
    };
    const ids = map[currentEditField] || [];
    ids.forEach(id => {
      const el = document.getElementById(id);
      if (el) {
        if (currentEditField === 'password') {
          /* 密码显示为**** */
          el.textContent = '••••';
        } else {
          el.textContent = value;
        }
      }
    });
  } catch (e) {
    console.error('保存失败:', e);
  }
}

/* 统一提交入口：点击确认按钮和按 Enter 必须共用同一校验+保存链 */
function submitProfileChange() {
  if (isSubmittingProfile) return;
  if (!currentEditField) return;

  const input = document.getElementById('editModalInput');
  const value = input?.value.trim() || '';

  /* 场景 5：必填字段为空时不能修改 */
  if (!validateField(currentEditField, value)) {
    return;
  }

  /* 场景 1 & 2：修改密码需要验证原密码 */
  if (currentEditField === 'password') {
    const oldPasswordInput = document.getElementById('editModalOldPasswordInput');
    const oldPasswordError = document.getElementById('editModalOldPasswordError');
    const oldPassword = oldPasswordInput?.value.trim() || '';
    const currentPassword = getFieldValue('password');

    if (!oldPassword) {
      if (oldPasswordError) {
        oldPasswordError.textContent = '请输入原密码';
        oldPasswordError.hidden = false;
      }
      if (oldPasswordInput) oldPasswordInput.classList.add('error');
      return;
    }

    if (oldPassword !== currentPassword) {
      if (oldPasswordError) {
        oldPasswordError.textContent = '原密码错误';
        oldPasswordError.hidden = false;
      }
      if (oldPasswordInput) oldPasswordInput.classList.add('error');
      return;
    }

    if (oldPasswordError) oldPasswordError.hidden = true;
    if (oldPasswordInput) oldPasswordInput.classList.remove('error');
  }

  /* 场景 3 & 4：邮箱和手机号都需要验证验证码 */
  if (currentEditField === 'email' || currentEditField === 'phone') {
    const verifyInputEl = document.getElementById('editModalVerifyInput');
    const verifyError = document.getElementById('editModalVerifyError');
    const code = verifyInputEl?.value.trim() || '';

    if (!code) {
      if (verifyError) {
        verifyError.textContent = '请输入验证码';
        verifyError.hidden = false;
      }
      if (verifyInputEl) verifyInputEl.classList.add('error');
      return;
    }

    if (code !== currentVerifyCode) {
      if (verifyError) {
        verifyError.textContent = '验证码错误';
        verifyError.hidden = false;
      }
      if (verifyInputEl) verifyInputEl.classList.add('error');
      return;
    }

    if (Date.now() > verifyCodeExpireTime) {
      if (verifyError) {
        verifyError.textContent = '验证码已过期，请重新发送';
        verifyError.hidden = false;
      }
      if (verifyInputEl) verifyInputEl.classList.add('error');
      return;
    }

    if (verifyError) verifyError.hidden = true;
    if (verifyInputEl) verifyInputEl.classList.remove('error');
  }

  /* 场景 6 & 7：校验全部通过后才执行一次资料修改 */
  isSubmittingProfile = true;
  try {
    saveEditField(value);
    closeEditModal();
  } finally {
    /* 场景 9：提交结束后正确恢复提交状态 */
    isSubmittingProfile = false;
  }
}

function initEditModal() {
  const overlay = document.getElementById('editModalOverlay');
  const cancel = document.getElementById('editModalCancel');
  const confirm = document.getElementById('editModalConfirm');
  const input = document.getElementById('editModalInput');
  const verifyInput = document.getElementById('editModalVerifyInput');
  const verifyBtn = document.getElementById('editModalVerifyBtn');
  const oldPasswordInput = document.getElementById('editModalOldPasswordInput');

  /* 点击遮罩关闭 */
  if (overlay) {
    overlay.addEventListener('click', (e) => {
      if (e.target === overlay) closeEditModal();
    });
  }

  /* 点击弹窗内部自动聚焦输入框 */
  const modal = document.querySelector('.edit-modal');
  if (modal && input) {
    modal.addEventListener('click', (e) => {
      /* 排除验证码输入框、发送按钮、原密码输入框及其内部元素 */
      const target = e.target;
      if (target === input) return;
      if (verifyInput && verifyInput.contains(target)) return;
      if (verifyBtn && verifyBtn.contains(target)) return;
      if (oldPasswordInput && oldPasswordInput.contains(target)) return;
      
      /* 修改密码时点击弹窗自动聚焦原密码输入框 */
      if (currentEditField === 'password' && oldPasswordInput) {
        oldPasswordInput.focus({ preventScroll: false });
        return;
      }
      
      input.focus({ preventScroll: false });
      input.select();
    });
  }

  /* 取消按钮 */
  if (cancel) {
    cancel.addEventListener('click', closeEditModal);
  }

  /* 发送验证码按钮 */
  if (verifyBtn) {
    verifyBtn.addEventListener('click', () => {
      const emailInput = document.getElementById('editModalInput');
      const verifyError = document.getElementById('editModalVerifyError');
      const inputError = document.getElementById('editModalError');
      const value = emailInput?.value.trim() || '';
      
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
      const phoneRegex = /^1[3-9]\d{9}$/;
      
      /* 根据当前编辑字段进行验证 */
      let isValid = false;
      let errorMsg = '';
      
      if (currentEditField === 'email') {
        if (!value) {
          errorMsg = '请先输入邮箱地址';
        } else if (!emailRegex.test(value)) {
          errorMsg = '请输入正确的邮箱格式';
        } else {
          isValid = true;
        }
      } else if (currentEditField === 'phone') {
        if (!value) {
          errorMsg = '请先输入手机号';
        } else if (!phoneRegex.test(value)) {
          errorMsg = '请输入有效的11位手机号';
        } else {
          isValid = true;
        }
      } else {
        isValid = true;
      }
      
      if (!isValid) {
        if (inputError) {
          inputError.textContent = errorMsg || '请输入正确的内容';
          inputError.hidden = false;
          emailInput?.classList.add('error');
        }
        if (verifyError) verifyError.hidden = true;
        return;
      }
      
      /* 清除输入框的错误状态 */
      if (inputError) inputError.hidden = true;
      emailInput?.classList.remove('error');
      
      /* 模拟发送验证码 */
      currentVerifyCode = Math.random().toString(36).substring(2, 8).toUpperCase();
      verifyCodeExpireTime = Date.now() + 5 * 60 * 1000; // 5分钟过期
      
      if (verifyError) verifyError.hidden = true;
      
      /* 倒计时 */
      let count = 60;
      verifyBtn.classList.add('disabled');
      verifyBtn.textContent = `${count}秒后重发`;
      
      const timer = setInterval(() => {
        count--;
        if (count <= 0) {
          clearInterval(timer);
          verifyBtn.classList.remove('disabled');
          verifyBtn.textContent = '发送验证码';
        } else {
          verifyBtn.textContent = `${count}秒后重发`;
        }
      }, 1000);
    });
  }

  /* 确认按钮：调用统一提交函数，保持与 Enter 路径一致的校验链 */
  if (confirm) {
    confirm.addEventListener('click', () => {
      submitProfileChange();
    });
  }

  /* 输入时清除错误提示 */
  if (input) {
    input.addEventListener('input', () => {
      const errorEl = document.getElementById('editModalError');
      if (errorEl) errorEl.hidden = true;
      input.classList.remove('error');
    });
  }
  
  /* 原密码输入时清除错误提示 */
  if (oldPasswordInput) {
    oldPasswordInput.addEventListener('input', () => {
      const oldPasswordError = document.getElementById('editModalOldPasswordError');
      if (oldPasswordError) oldPasswordError.hidden = true;
      oldPasswordInput.classList.remove('error');
    });
  }
  
  /* 验证码输入时清除错误提示 */
  if (verifyInput) {
    verifyInput.addEventListener('input', () => {
      const verifyError = document.getElementById('editModalVerifyError');
      if (verifyError) verifyError.hidden = true;
      verifyInput.classList.remove('error');
    });
    
    /* 点击验证码输入框时显示提示 */
    verifyInput.addEventListener('focus', () => {
      const verifyError = document.getElementById('editModalVerifyError');
      if (verifyError && verifyError.textContent && !verifyInput.value) {
        verifyError.hidden = false;
      }
    });
  }

  /* 回车/Escape 统一处理：三个输入框共用同一键盘处理函数 */
  function handleEditModalKeydown(event) {
    if (event.key === 'Enter') {
      event.preventDefault();
      submitProfileChange();
      return;
    }
    if (event.key === 'Escape') {
      event.preventDefault();
      closeEditModal();
    }
  }

  [input, oldPasswordInput, verifyInput].forEach((element) => {
    element?.addEventListener('keydown', handleEditModalKeydown);
  });
}

document.addEventListener('DOMContentLoaded', initEditModal);

document.addEventListener('click', (e) => {
  /* 成就徽章全部按钮 */
  if (e.target.closest('[data-action="open-badge"]')) {
    openBadgeModal();
    return;
  }
  /* 编辑按钮点击 → 打开编辑弹窗 */
  const editBtn = e.target.closest('.edit-btn');
  if (editBtn) {
    const field = editBtn.dataset.field;
    if (field) {
      openEditModal(field);
      return;
    }
  }
  /* 折叠卡片点击 → 打开弹窗（免费用户触发升级弹窗） */
  if (e.target.closest('#growthRecordCard')) {
    if (typeof Membership !== "undefined" && !Membership.isMember()) {
      showUpgradeModal("记录每天进步，看见自己的成长轨迹", "growth");
      return;
    }
    openGrowthDetail();
    return;
  }
  /* 弹窗把手点击 → 关闭 */
  if (e.target.closest('#grDetailSheet .sheet-handle')) {
    closeGrowthDetail();
    return;
  }
  /* 点击背景关闭成长记录弹窗 */
  if (e.target.closest('.sheet-backdrop')) {
    closeGrowthDetail();
    closeCefr();
    return;
  }
  /* 详情弹窗内：时间维度切换 */
  const timeTab = e.target.closest('#grDetailTimeTabs .gr-tab');
  if (timeTab) {
    document.querySelectorAll('#grDetailTimeTabs .gr-tab').forEach(t => t.classList.remove('active'));
    timeTab.classList.add('active');
    const metric = getGrowthMetric();
    const range = timeTab.dataset.range;
    renderGrowthChart(metric, range, 'grDetail');
    renderGrowthChart(metric, range, 'gr');
    return;
  }
  /* 详情弹窗内：数据维度切换 */
  const dataTab = e.target.closest('#grDetailDataTabs .gr-dtab');
  if (dataTab) {
    document.querySelectorAll('#grDetailDataTabs .gr-dtab').forEach(t => t.classList.remove('active'));
    dataTab.classList.add('active');
    const metric = dataTab.dataset.metric;
    const range = getGrowthRange();
    renderGrowthChart(metric, range, 'grDetail');
    renderGrowthChart(metric, range, 'gr');
    renderGrowthTimeline(metric);
    return;
  }
  /* 时间轴播放按钮 */
  const playBtn = e.target.closest('.gr-tl-play');
  if (playBtn) {
    const item = playBtn.closest('.gr-tl-item');
    const day = item?.dataset.day;
    if (day) {
      const existing = document.querySelector('.gr-play-toast');
      if (existing) existing.remove();
      const toast = document.createElement('div');
      toast.className = 'gr-play-toast';
      toast.textContent = day === 'today' ? '播放今日录音' : '播放 Day ' + day + ' 录音';
      toast.style.cssText = 'position:fixed;bottom:120px;left:50%;transform:translateX(-50%);background:rgba(40,199,183,0.9);color:#fff;padding:8px 20px;border-radius:20px;font-size:13px;font-weight:600;z-index:9999;pointer-events:none;animation:grToastIn 0.3s ease';
      document.body.appendChild(toast);
      setTimeout(() => toast.remove(), 1800);
    }
  }
  /* 弹窗内会员按钮 */
  const memberBtn = e.target.closest('#grDetailUnlock button');
  if (memberBtn) {
    closeGrowthDetail();
  }
});

/* ══════════════════════════════════════════
   成长分享页数据同步
   ══════════════════════════════════════════ */
function syncShareStats() {
  const profileData = getCurrentProfileDataViewModel();
  /* ── 连续天数 ── */
  const streak = Number(profileData?.learning?.streakDays || 0);
  const shareStreak = document.getElementById("shareStreak");
  if (shareStreak) shareStreak.textContent = streak;

  /* ── 掌握词汇 ── */
  const totalWords = Number(profileData?.vocabulary?.total || 0);
  const shareWords = document.getElementById("shareWords");
  if (shareWords) shareWords.textContent = totalWords;

  /* ── 跟读次数 ── */
  const speakCount = Number(profileData?.learning?.practiceCompletedCount || 0);
  const shareSpeakCount = document.getElementById("shareSpeakCount");
  if (shareSpeakCount) shareSpeakCount.textContent = speakCount;

  /* ── 用户等级 ── */
  const userLevel = profileData?.learning?.currentStage || getUserLevel();
  const levelLabels = {
    "Pre-A1": "A1 破冰期",
    "A1": "A1 入门期",
    "A2": "A2 基础期",
    "B1": "B1 中级",
    "B2": "B2 中高级",
  };
  const shareFooter = document.getElementById("shareFooter");
  if (shareFooter) {
    shareFooter.textContent = `第 ${streak} 天 · ${levelLabels[userLevel] || "A1 破冰期"}`;
  }
}

/* 进入成长分享页时刷新数据 */
pageHooks.share = {
  onEnter() {
    syncShareStats();
  },
};

/* ══════════════════════════════════════════
   每日一听页数据同步
   ══════════════════════════════════════════ */
function syncListeningDaily() {
  /* 连续天数 */
  let streak = 0;
  try {
    const data = JSON.parse(STORE.get(STORE.KEYS.STREAK)) || { days: 0, lastDate: "" };
    const today = new Date().toISOString().slice(0, 10);
    if (data.lastDate === today) {
      streak = data.days;
    } else {
      const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
      streak = data.lastDate === yesterday ? data.days + 1 : 1;
    }
  } catch {}
  
  const streakEl = document.querySelector(".ld-streak strong");
  if (streakEl) streakEl.textContent = `连续 ${streak} 天`;
  
  /* 联动解锁奖励倒计时 */
  const unlockThreshold = 10; // 连续 10 天解锁奖励
  const remainingDays = Math.max(0, unlockThreshold - streak);
  const unlockEl = document.querySelector(".ld-streak em");
  if (unlockEl) {
    unlockEl.textContent = remainingDays > 0 
      ? `再坚持 ${remainingDays} 天解锁奖励` 
      : "🎉 已解锁奖励！";
  }
  
  /* 今日任务完成状态 */
  let listeningData = { tasks: [false, false, false] };
  try {
    const saved = STORE.getJSON(STORE.KEYS.LISTENING_DAILY, {});
    const todayKey = new Date().toISOString().slice(0, 10);
    listeningData = saved[todayKey] || { tasks: [false, false, false] };
  } catch {}
  
  const checks = document.querySelectorAll(".ld-checklist .ld-check");
  checks.forEach((check, i) => {
    check.classList.toggle("done", listeningData.tasks[i] || false);
  });
}

/* 每日一听任务点击事件 */
document.querySelector(".ld-checklist")?.addEventListener("click", (e) => {
  const article = e.target.closest("article");
  if (!article) return;
  
  const check = article.querySelector(".ld-check");
  if (!check) return;
  
  const isDone = check.classList.toggle("done");
  
  /* 保存任务状态 */
  try {
    const saved = STORE.getJSON(STORE.KEYS.LISTENING_DAILY, {});
    const todayKey = new Date().toISOString().slice(0, 10);
    if (!saved[todayKey]) saved[todayKey] = { tasks: [false, false, false] };
    
    const articles = document.querySelectorAll(".ld-checklist article");
    const index = Array.from(articles).indexOf(article);
    if (index >= 0 && index < 3) {
      saved[todayKey].tasks[index] = isDone;
      STORE.setJSON(STORE.KEYS.LISTENING_DAILY, saved);
    }
  } catch {}
});

/* 进入每日一听页时刷新数据 */
pageHooks["listening-daily"] = {
  onEnter() {
    syncListeningDaily();
  },
};

/* ══════════════════════════════════════════
   每日一听练习页 (listening-practice)
   ══════════════════════════════════════════ */

const LISTENING_SENTENCES = [
  "Excuse me, where is the nearest station?",
  "Go straight, then turn left at the traffic light.",
  "Is it far from here?",
  "No, it's about five minutes' walk."
];

function getLinkedListeningSentences() {
  const target = window.currentLearningTarget;
  const fromTarget = Array.isArray(target?.sentences)
    ? target.sentences.map((item) => item.text || item.sentence || item).filter(Boolean)
    : [];
  if (fromTarget.length) return fromTarget;
  const context = window.LearningContextLinker?.buildCurrentLearningContext?.();
  const fromCourse = Array.isArray(context?.currentCourseSentences)
    ? context.currentCourseSentences.map((item) => item.text || item.sentence || item).filter(Boolean)
    : [];
  return fromCourse.length ? fromCourse : LISTENING_SENTENCES;
}
let listeningPracticePlayToken = 0;
let listeningPracticeTimers = [];

function stopListeningPracticePlayback({ resetUi = true } = {}) {
  listeningPracticePlayToken++;
  listeningPracticeTimers.forEach(timer => clearTimeout(timer));
  listeningPracticeTimers = [];
  if (typeof speechSynthesis !== "undefined") speechSynthesis.cancel();
  if (!resetUi) return;
  const playBtn = document.querySelector(".lp-play-btn");
  const playHint = document.querySelector(".lp-play-hint");
  playBtn?.classList.remove("playing");
  if (playHint) playHint.textContent = "点击播放";
}

function scheduleListeningPracticeNext(fn, delay = 400) {
  const timer = setTimeout(() => {
    listeningPracticeTimers = listeningPracticeTimers.filter(item => item !== timer);
    fn();
  }, delay);
  listeningPracticeTimers.push(timer);
}
function lpShowStep(step) {
  /* 隐藏所有步骤 */
  document.querySelectorAll("[data-lp-stage]").forEach(el => {
    el.hidden = el.dataset.lpStage !== String(step);
  });

  /* 更新进度条 */
  document.querySelectorAll(".lp-step").forEach((el, i) => {
    el.classList.remove("active", "done");
    if (i + 1 < step) el.classList.add("done");
    if (i + 1 === step) el.classList.add("active");
  });
}

function lpShowDone() {
  document.querySelectorAll("[data-lp-stage]").forEach(el => el.hidden = true);
  const done = document.querySelector("[data-lp-stage='done']");
  if (done) done.hidden = false;

  /* 全部进度条变完成色 */
  document.querySelectorAll(".lp-step").forEach(el => {
    el.classList.remove("active");
    el.classList.add("done");
  });
}

/* 今日推荐强化卡片：由 PracticeEngine 驱动，点击进入对应 rescue_pack / light_review / 默认练习 */
document.getElementById("aiBuddyBtn")?.addEventListener("click", () => {
  goTodayRecommendation();
});

/* ══════════════════════════════════════════
   AI学伴页 (ai-buddy)
   ══════════════════════════════════════════ */

pageHooks["ai-buddy"] = {
  onEnter() {
    const chatArea = document.getElementById("abChatArea");
    const input = document.getElementById("abInput");
    const voiceBtn = document.getElementById("abVoiceBtn");

    /* ── 状态栏数据 ── */
    try {
      const streakData = STORE.getJSON(STORE.KEYS.STREAK) || {};
      const streakDays = streakData.days || 0;
      const summary = window.RuntimeProgressSummary?.buildProgressSummary?.() || {};
      const mastered = Number(summary.vocabularyMasteredCount || 0);
      const level = (typeof window.LearningState !== "undefined" && window.LearningState?.getCurrentCefrStage?.()) || STORE.get(STORE.KEYS.USER_LEVEL) || "Pre-A1";
      const levelMap = { "Pre-A1":"新手","A1":"学徒","A2":"口语者","B1":"交流者","B2":"精通者" };
      document.getElementById("abStatusStreak").textContent = `连续 ${streakDays} 天`;
      document.getElementById("abStatusLevel").textContent = levelMap[level] || level;
      document.getElementById("abStatusWords").textContent = `已掌握 ${mastered} 词`;
    } catch(e) {}

    /* ── 重置对话 ── */
    chatArea.innerHTML = "";

    /* ── AI 主动开场（含诊断 + 快捷建议） ── */
    let masteredCount = 0, reviewCount = 0, errorCount = 0, streakDays = 0;
    try {
      const summary = window.RuntimeProgressSummary?.buildProgressSummary?.() || {};
      masteredCount = Number(summary.vocabularyMasteredCount || 0);
      reviewCount = Number(summary.vocabularyDueCount || 0) + Number(summary.vocabularyFocusCount || 0);
      errorCount = (STORE.getJSON("eb_items") || []).length;
      streakDays = (STORE.getJSON(STORE.KEYS.STREAK) || {}).days || 0;
    } catch(e) {}

    let openingText = "";
    let quickBtns = [];

    if (errorCount > 5) {
      openingText = `你好！我看到你的错题本里有 ${errorCount} 道题还没复习，这些是你的薄弱点，今天建议先从这里突破。有什么想问我的吗？`;
      quickBtns = ["去复习错题", "怎么高效复习?", "帮我制定计划"];
    } else if (reviewCount > masteredCount) {
      openingText = `你好！你有 ${reviewCount} 个单词待复习，已掌握 ${masteredCount} 个。建议今天重点巩固词汇，效果会很好。`;
      quickBtns = ["去练单词", "怎么记单词?", "帮我制定计划"];
    } else if (streakDays === 0) {
      openingText = "你好！有段时间没练习了，不用担心，从轻松的听力开始，很快就能找回状态。";
      quickBtns = ["去听力训练", "怎么重新开始?", "帮我制定计划"];
    } else {
      openingText = `你好！已经连续练习 ${streakDays} 天了，很棒！今天可以试试音标专项，把发音再打磨一下。`;
      quickBtns = ["去音标练习", "今天练什么好?", "帮我制定计划"];
    }

    /* 打字机效果显示开场白 */
    const addAiBubble = (text, withBtns) => {
      const bubble = document.createElement("div");
      bubble.className = "ab-bubble-ai ab-bubble-typing";
      chatArea.appendChild(bubble);

      setTimeout(() => {
        bubble.classList.remove("ab-bubble-typing");
        bubble.textContent = text;
        if (withBtns && withBtns.length) {
          const btnRow = document.createElement("div");
          btnRow.className = "ab-quick-btns";
          withBtns.forEach(label => {
            const btn = document.createElement("button");
            btn.className = "ab-quick-btn";
            btn.type = "button";
            btn.textContent = label;
            btn.addEventListener("click", () => {
              input.value = label;
              sendMessage();
            });
            btnRow.appendChild(btn);
          });
          bubble.appendChild(btnRow);
        }
        /* 自动滚动逻辑：当内容超过容器一半高度时，自动上移 */
        const container = document.querySelector(".ab-chat-container");
        if (container && chatArea.scrollHeight > container.clientHeight * 1.5) {
          container.scrollTop = chatArea.scrollHeight - container.clientHeight * 0.7;
        }
      }, 900);
    };

    addAiBubble(openingText, quickBtns);

    /* ── 快捷回复逻辑 ── */
    const quickReplyMap = {
      "去复习错题": () => switchPage("errorbook"),
      "去练单词": () => switchPage("vocab"),
      "去听力训练": () => switchPage("listening-daily"),
      "去音标练习": () => switchPage("phonetics"),
    };

    /* ── 发送消息 ── */
    const sendMessage = () => {
      const text = input?.value?.trim();
      if (!text) return;

      const userBubble = document.createElement("div");
      userBubble.className = "ab-bubble-user";
      userBubble.textContent = text;
      chatArea.appendChild(userBubble);
      input.value = "";

      /* 自动滚动逻辑：当内容超过容器一半高度时，自动上移 */
      const container = document.querySelector(".ab-chat-container");
      if (container && chatArea.scrollHeight > container.clientHeight * 1.5) {
        container.scrollTop = chatArea.scrollHeight - container.clientHeight * 0.7;
      }

      /* 快捷跳转 */
      if (quickReplyMap[text]) {
        quickReplyMap[text]();
        return;
      }

      /* 预设回复 */
      const reply = AI_REPLIES[text] || AI_DEFAULT_REPLIES[Math.floor(Math.random() * AI_DEFAULT_REPLIES.length)];

      addAiBubble(reply, null);
    };

    /* ── 绑定事件（防重复） ── */
    const newInput = input.cloneNode(true);
    input.parentNode.replaceChild(newInput, input);
    newInput.addEventListener("keydown", e => { if (e.key === "Enter") sendMessage(); });
    
    /* ── 点击输入框弹出键盘（使用coach-type-open模式） ── */
    newInput.addEventListener("click", () => {
      /* 显示虚拟键盘 */
      document.querySelector(".phone-keyboard")?.removeAttribute("hidden");
      screen?.classList.add("coach-type-open");
      /* 隐藏原始输入栏，显示coach-type-input */
      document.querySelector(".ab-input-bar")?.setAttribute("hidden", "");
      const typeInput = document.querySelector(".ab-type-input");
      if (typeInput) {
        typeInput.removeAttribute("hidden");
        const textInput = typeInput.querySelector(".type-text-input");
        if (textInput) textInput.focus();
      }
    });

    /* ── 语音按钮（模拟录音） ── */
    let recording = false;
    let recordTimer = null;
    const sampleVoiceInputs = ["今天练什么好?", "怎么记单词?", "帮我制定计划"];

    voiceBtn?.addEventListener("click", () => {
      if (recording) {
        clearTimeout(recordTimer);
        recording = false;
        voiceBtn.classList.remove("recording");
        const fakeText = sampleVoiceInputs[Math.floor(Math.random() * sampleVoiceInputs.length)];
        newInput.value = fakeText;
        setTimeout(sendMessage, 200);
      } else {
        recording = true;
        voiceBtn.classList.add("recording");
        recordTimer = setTimeout(() => {
          recording = false;
          voiceBtn.classList.remove("recording");
          const fakeText = sampleVoiceInputs[Math.floor(Math.random() * sampleVoiceInputs.length)];
          newInput.value = fakeText;
          setTimeout(sendMessage, 200);
        }, 2500);
      }
    });
  }
};

pageHooks["listening-practice"] = {
  onEnter() {
    stopListeningPracticePlayback({ resetUi: true });
    lpShowStep(1);

    const playBtn = document.querySelector(".lp-play-btn");
    const playHint = document.querySelector(".lp-play-hint");
    const nextBtn1 = document.querySelector("[data-lp-next='1']");

    const playListeningPractice = ({ markComplete = false } = {}) => {
      stopListeningPracticePlayback({ resetUi: false });
      const playToken = ++listeningPracticePlayToken;
      let i = 0;

      const finish = () => {
        if (playToken !== listeningPracticePlayToken) return;
        playBtn?.classList.remove("playing");
        if (playHint && markComplete) playHint.textContent = "播放完成";
        if (markComplete && nextBtn1) nextBtn1.disabled = false;
      };

      const playNext = () => {
        if (playToken !== listeningPracticePlayToken) return;
        const linkedSentences = getLinkedListeningSentences();
        if (i >= linkedSentences.length) {
          finish();
          return;
        }
        const u = new SpeechSynthesisUtterance(linkedSentences[i]);
        u.lang = getSettingsAccent() === "us" ? "en-US" : "en-GB";
        u.rate = 0.8;
        u.onend = () => {
          if (playToken !== listeningPracticePlayToken) return;
          i++;
          scheduleListeningPracticeNext(playNext, 400);
        };
        u.onerror = () => {
          if (playToken !== listeningPracticePlayToken) return;
          i++;
          scheduleListeningPracticeNext(playNext, 400);
        };
        speechSynthesis.speak(u);
      };

      if (typeof speechSynthesis !== "undefined") {
        playNext();
      } else {
        scheduleListeningPracticeNext(finish, 3000);
      }
    };

    if (playBtn) {
      playBtn.classList.remove("playing");
      if (playHint) playHint.textContent = "点击播放";
      if (nextBtn1) nextBtn1.disabled = true;

      playBtn.onclick = () => {
        if (playBtn.classList.contains("playing")) {
          stopListeningPracticePlayback({ resetUi: true });
          return;
        }

        playBtn.classList.add("playing");
        if (playHint) playHint.textContent = "播放中...";
        playListeningPractice({ markComplete: true });
      };
    }

    const replayBtn = document.querySelector(".lp-replay-btn");
    if (replayBtn) {
      replayBtn.onclick = () => {
        playListeningPractice({ markComplete: false });
      };
    }

    const recordBtn = document.querySelector(".lp-record-btn");
    const recordHint = document.querySelector(".lp-record-hint");
    if (recordBtn) {
      recordBtn.onpointerdown = () => {
        recordBtn.classList.add("recording");
        if (recordHint) recordHint.textContent = "录音中...";
      };
      recordBtn.onpointerup = () => {
        recordBtn.classList.remove("recording");
        if (recordHint) recordHint.textContent = "按住开始说话";
        setTimeout(() => lpShowStep(4), 600);
      };
    }

    document.querySelectorAll("[data-lp-next]").forEach(btn => {
      btn.onclick = () => {
        const step = parseInt(btn.dataset.lpNext);
        stopListeningPracticePlayback({ resetUi: false });
        if (step < 4) {
          lpShowStep(step + 1);
        } else {
          lpShowDone();
        }
      };
    });

    const finishBtn = document.querySelector(".lp-finish-btn");
    if (finishBtn) {
      finishBtn.onclick = () => {
        stopListeningPracticePlayback({ resetUi: true });
        window.LearningContextLinker?.recordActivity?.("listening_practice", {
          targetFeature: "listening_practice",
          targetId: window.currentLearningTarget?.targetId || "current_listening",
          sourceLessonId: window.currentLearningTarget?.sourceLessonId || null,
        });
        window.LearningContextLinker?.recordActivity?.("practice_completed", {
          targetFeature: "listening_practice",
          targetId: window.currentLearningTarget?.targetId || "current_listening",
          sourceLessonId: window.currentLearningTarget?.sourceLessonId || null,
        });
        if (window.currentLearningTarget?.source === "weakness" && window.currentLearningTarget?.targetId) {
          window.LearningState?.resolveWeakChunk?.(window.currentLearningTarget.targetId);
        }
        switchPage("listening-daily");
      };
    }
  },

  onLeave() {
    stopListeningPracticePlayback({ resetUi: true });
  }
};
/* ══════════════════════════════════════════
   每日挑战页数据同步
   ══════════════════════════════════════════ */
function syncDailyChallenge() {
  const challengeContext = window.LearningContextLinker?.buildCurrentLearningContext?.();
  window.currentDailyChallengeContext = window.LearningContextLinker?.getFunTrainingPlan?.(challengeContext)?.dailyChallenge || null;
  /* 本周挑战记录 */
  let challengeData = { week: [false, false, false, false, false, false, false], history: [] };
  try {
    const saved = STORE.getJSON(STORE.KEYS.DAILY_CHALLENGE, {});
    const weekKey = getWeekKey();
    challengeData = saved[weekKey] || { week: [false, false, false, false, false, false, false], history: saved.history || [] };
  } catch {}
  
  /* 更新本周记录显示 */
  const days = document.querySelectorAll(".dc-streak-row .dc-day");
  const dayNames = ["日", "一", "二", "三", "四", "五", "六"];
  const today = new Date().getDay();
  
  days.forEach((day, i) => {
    /* 调整顺序：从周一开始 */
    const dayIndex = (i + 1) % 7;
    day.classList.toggle("done", challengeData.week[dayIndex] || false);
    day.classList.toggle("today", dayIndex === today);
    day.textContent = dayNames[dayIndex];
  });
  
  /* 计算本周完成天数 */
  const completedDays = challengeData.week.filter(d => d).length;
  const hint = document.querySelector(".dc-streak-hint");
  if (hint) {
    if (completedDays === 7) {
      hint.textContent = "本周已全部完成！太棒了！";
    } else {
      hint.textContent = `本周已完成 ${completedDays} 天，今天完成就能连 ${completedDays + 1} 天`;
    }
  }
  
  /* 更新历史挑战显示 */
  const historyList = document.querySelector(".dc-history");
  if (historyList && challengeData.history && challengeData.history.length > 0) {
    const items = historyList.querySelectorAll(".dc-history-item");
    challengeData.history.slice(0, 3).forEach((h, i) => {
      if (items[i]) {
        const title = items[i].querySelector("strong");
        const desc = items[i].querySelector("span");
        const result = items[i].querySelector(".dc-result");
        if (title) title.textContent = h.title || "挑战";
        if (desc) desc.textContent = h.desc || "";
        if (result) {
          result.classList.toggle("done", h.done);
          result.textContent = h.done ? "已完成" : "未完成";
        }
      }
    });
  }
}

function getWeekKey() {
  const now = new Date();
  const startOfWeek = new Date(now);
  startOfWeek.setDate(now.getDate() - now.getDay());
  return startOfWeek.toISOString().slice(0, 10);
}

/* 进入每日挑战页时刷新数据 */pageHooks["daily-challenge"] = {
  onEnter() {
    syncDailyChallenge();
  },
};

/* ══════════════════════════════════════════
   语法便签页数据同步
   ══════════════════════════════════════════ */
function syncGrammarNotes() {
  /* 同步收藏状态 */
  let favorites = [];
  try {
    favorites = STORE.getJSON(STORE.KEYS.FAVORITES, []);
  } catch {}
  
  /* 更新所有语法项的收藏按钮状态 */
  document.querySelectorAll(".gn-card, .gn-today-card").forEach(card => {
    const title = card.querySelector(".gn-card-head strong, h2")?.textContent || "";
    const saveBtn = card.querySelector("[data-grammar-save]");
    if (saveBtn && title) {
      const isFav = favorites.some(f => f.term === title && f.category === "grammar");
      saveBtn.classList.toggle("saved", isFav);
      const span = saveBtn.querySelector("span");
      if (span) span.textContent = isFav ? "已收藏" : "收藏";
      const svg = saveBtn.querySelector("svg");
      if (svg) {
        svg.style.fill = isFav ? "var(--moss-600)" : "none";
        svg.style.stroke = isFav ? "var(--moss-600)" : "currentColor";
      }
    }
  });
}

/* 进入语法便签页时刷新数据 */
pageHooks["grammar-notes"] = {
  onEnter() {
    syncGrammarNotes();
  },
};

/* ══════════════════════════════════════════
   语法训练页数据同步
   ══════════════════════════════════════════ */
function syncGrammarTraining() {
  /* 更新统计数据 */
  const stats = getGrammarStats();
  
  const todayCountEl = document.getElementById("gtTodayCount");
  const accuracyEl = document.getElementById("gtAccuracy");
  const weakCountEl = document.getElementById("gtWeakCount");
  
  if (todayCountEl) todayCountEl.textContent = stats.todayCount;
  if (accuracyEl) accuracyEl.textContent = stats.total > 0 ? Math.round(stats.correct / stats.total * 100) + "%" : "--%";
  if (weakCountEl) weakCountEl.textContent = stats.weakCount;
}

function getGrammarStats() {
  const today = new Date().toDateString();
  let data = { history: [], todayDate: "", todayCount: 0, total: 0, correct: 0, weakPoints: [] };
  try {
    data = STORE.getJSON(STORE.KEYS.GRAMMAR_TRAINING, data);
  } catch {}
  
  /* 重置今日计数 */
  if (data.todayDate !== today) {
    data.todayDate = today;
    data.todayCount = 0;
    STORE.setJSON(STORE.KEYS.GRAMMAR_TRAINING, data);
  }
  
  return {
    todayCount: data.todayCount,
    total: data.total,
    correct: data.correct,
    weakCount: data.weakPoints ? data.weakPoints.length : 0
  };
}

/* 进入语法训练页时刷新数据 */
pageHooks["grammar-training"] = {
  onEnter() {
    syncGrammarTraining();
    initGrammarTraining();
  },
};

/* 语法训练模拟数据 */
/* 语法分类映射表已在 schema.js 中统一定义，此处直接引用 */
/* GRAMMAR_TAG_TO_CAT / GRAMMAR_CAT_TO_TAG / WEAK_GRAMMAR_TO_CAT / GRAMMAR_TAG_TO_WEAK */

const grammarQuestions = {
  fill: [
    { tag: "时态", question: "She ___ (go) to school every day.", options: ["go", "goes", "went", "going"], answer: "goes", explain: "主语是第三人称单数she，一般现在时动词要加s/es。", example: "He goes to work by bus." },
    { tag: "时态", question: "They ___ (play) football yesterday.", options: ["play", "plays", "played", "playing"], answer: "played", explain: "yesterday表示过去时间，用一般过去时。", example: "We played games last night." },
    { tag: "主谓一致", question: "My mother ___ (cook) dinner now.", options: ["cook", "cooks", "is cooking", "cooked"], answer: "is cooking", explain: "now表示现在进行时，结构：be + doing。", example: "He is reading a book." },
    { tag: "语态", question: "The work ___ (finish) yesterday.", options: ["finish", "finished", "was finished", "is finished"], answer: "was finished", explain: "被动语态的过去时：was/were + 过去分词。", example: "The letter was sent yesterday." },
    { tag: "句型", question: "I ___ (not like) spicy food.", options: ["not like", "don't like", "doesn't like", "didn't like"], answer: "don't like", explain: "一般现在时否定句，主语是I，用don't + 动词原形。", example: "She doesn't like cold weather." }
  ],
  order: [
    { tag: "句型", words: ["morning", "I", "drink", "every", "coffee"], correctOrder: [1, 2, 4, 3, 0], hint: "提示：主谓宾结构", explain: "正确顺序是 I drink coffee every morning。主语 + 谓语 + 宾语 + 时间状语。", example: "She drinks tea every afternoon." },
    { tag: "句型", words: ["books", "He", "reads", "every", "evening"], correctOrder: [1, 2, 0, 3, 4], hint: "提示：主谓宾结构", explain: "正确顺序是 He reads books every evening。主语 + 谓语 + 宾语 + 时间状语。", example: "They watch TV every night." },
    { tag: "时态", words: ["yesterday", "to", "She", "went", "park", "the"], correctOrder: [2, 3, 1, 5, 4, 0], hint: "提示：主谓宾结构 + 地点", explain: "正确顺序是 She went to the park yesterday。动词短语 go to + 地点。", example: "He went to school yesterday." },
    { tag: "语态", words: ["by", "was", "letter", "written", "Tom", "the"], correctOrder: [5, 2, 1, 3, 0, 4], hint: "提示：被动语态", explain: "正确顺序是 The letter was written by Tom。被动语态结构：be + 过去分词 + by。", example: "The cake was made by my mom." },
    { tag: "主谓一致", words: ["is", "cat", "The", "sleeping", "now"], correctOrder: [2, 1, 0, 3, 4], hint: "提示：现在进行时", explain: "正确顺序是 The cat is sleeping now。主语单数 + is + doing。", example: "The dogs are running now." }
  ],
  correct: [
    { tag: "时态", question: "He don't like coffee.", wrongWord: "don't", answer: "doesn't", explain: "主语是第三人称单数he，否定形式用doesn't。", example: "He doesn't like tea either." },
    { tag: "时态", question: "She go to school by bus.", wrongWord: "go", answer: "goes", explain: "主语是第三人称单数she，动词要加es。", example: "He goes to work every day." },
    { tag: "主谓一致", question: "The books is on the desk.", wrongWord: "is", answer: "are", explain: "主语books是复数，谓语动词用are。", example: "The book is on the desk." },
    { tag: "语态", question: "The cake made by my mom.", wrongWord: "made", answer: "was made", explain: "被动语态缺少be动词，应加上was。", example: "The cake was made by my mom." },
    { tag: "句型", question: "Does you like music?", wrongWord: "Does", answer: "Do", explain: "主语是you，疑问句用助动词do。", example: "Do they like movies?" }
  ],
  imitate: [
    { tag: "句型", example: "I usually drink coffee in the morning.", hint: "仿照例句结构，用 \"tea\" 和 \"evening\" 写句子", answer: "I usually drink tea in the evening.", explain: "保持句子结构不变，替换关键词。", example: "She usually drinks juice in the afternoon." },
    { tag: "句型", example: "He reads books every night.", hint: "仿照例句结构，用 \"she\"、\"magazines\" 和 \"morning\" 写句子", answer: "She reads magazines every morning.", explain: "保持句子结构不变，替换主语、宾语和时间状语。", example: "They read newspapers every day." },
    { tag: "时态", example: "She is cooking dinner now.", hint: "仿照例句结构，用 \"he\"、\"lunch\" 和 \"now\" 写句子", answer: "He is cooking lunch now.", explain: "现在进行时结构：主语 + be + doing + 宾语。", example: "They are eating breakfast now." },
    { tag: "语态", example: "The letter was written by Tom.", hint: "仿照例句结构，用 \"cake\"、\"made\" 和 \"mom\" 写句子", answer: "The cake was made by mom.", explain: "被动语态结构：宾语 + be + 过去分词 + by + 主语。", example: "The homework was done by students." },
    { tag: "时态", example: "They went to the park yesterday.", hint: "仿照例句结构，用 \"he\"、\"school\" 和 \"yesterday\" 写句子", answer: "He went to school yesterday.", explain: "一般过去时：主语 + 动词过去式 + 宾语。", example: "She went to the store yesterday." }
  ]
};

/* 当前训练状态 */
let currentGrammarMode = "fill";
let currentGrammarIndex = 0;
let currentOrderResult = [];
let gtKbActiveMode = null; /* 当前激活的输入模式: correct / imitate */
let gtKbActiveInput = null; /* 当前聚焦的输入框元素 */
let gtAnswerSubmitted = false; /* 标记当前题目是否已提交答案 */

/* 隐藏反馈卡（统一函数） */
function hideGrammarFeedback() {
  const feedbackCard = document.getElementById("gtFeedbackCard");
  if (feedbackCard) {
    feedbackCard.hidden = true;
  }
  gtAnswerSubmitted = false;
}

/* 重置卡片状态（统一函数） */
function resetGtCardState() {
  /* 重置填空选项 */
  document.querySelectorAll("#gtFillOptions .gt-option").forEach(opt => {
    opt.classList.remove("correct", "wrong");
    opt.disabled = false;
  });
  /* 重置语序单词和槽位 */
  document.querySelectorAll(".gt-word").forEach(btn => btn.classList.remove("selected"));
  currentOrderResult = [];
  /* 直接重置排序槽位显示 */
  const slots = document.querySelectorAll(".gt-slot");
  slots.forEach((slot, idx) => {
    if (currentOrderResult[idx] !== undefined) {
      const word = getSortedGrammarQuestions("order")[currentGrammarIndex % getSortedGrammarQuestions("order").length]?.words[currentOrderResult[idx]];
      slot.textContent = word || "___";
      slot.classList.remove("empty");
    } else {
      slot.textContent = "___";
      slot.classList.add("empty");
    }
  });
}

/* 语法训练逻辑 */
function initGrammarTraining() {
  /* 分类切换 */
  document.querySelectorAll(".gt-chip[data-gt-cat]").forEach(btn => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".gt-chip[data-gt-cat]").forEach(b => b.classList.remove("active"));
      btn.classList.add("active");
      /* 切换分类时隐藏反馈并重置状态 */
      hideGrammarFeedback();
      resetGtCardState();
      /* 切换分类后重新加载题目（优先薄弱点） */
      currentGrammarIndex = 0;
      loadGrammarQuestion();
    });
  });
  
  /* 填空题选项点击 - 立即判定 */
  document.querySelectorAll("#gtFillOptions .gt-option").forEach(option => {
    option.addEventListener("click", () => {
      /* 如果已提交过答案，重新开始时隐藏反馈并重置状态 */
      if (gtAnswerSubmitted) {
        hideGrammarFeedback();
        /* 重置所有选项状态 */
        document.querySelectorAll("#gtFillOptions .gt-option").forEach(opt => {
          opt.classList.remove("correct", "wrong");
          opt.disabled = false;
        });
      }
      
      const value = option.dataset.gtOption;
      const input = document.getElementById("gtFillInput");
      input.value = value;
      
      /* 立即判定 */
      const questions = getSortedGrammarQuestions("fill");
      const currentQ = questions[currentGrammarIndex % questions.length];
      const answer = value.trim().toLowerCase();
      const correctAnswer = currentQ.answer.toLowerCase();
      
      /* 高亮选项 */
      option.classList.add(answer === correctAnswer ? "correct" : "wrong");
      if (answer !== correctAnswer) {
        /* 高亮正确答案 */
        document.querySelectorAll("#gtFillOptions .gt-option").forEach(opt => {
          if (opt.dataset.gtOption.toLowerCase() === correctAnswer) {
            opt.classList.add("correct");
          }
        });
      }
      
      /* 禁用所有选项 */
      document.querySelectorAll("#gtFillOptions .gt-option").forEach(opt => {
        opt.disabled = true;
      });
      
      /* 显示反馈 */
      setTimeout(() => {
        showGrammarFeedback(answer === correctAnswer, currentQ, value);
      }, 300);
    });
  });
  
  /* 填空输入框开始输入时隐藏反馈 */
  document.getElementById("gtFillInput")?.addEventListener("input", () => {
    if (gtAnswerSubmitted) {
      hideGrammarFeedback();
      /* 重置选项状态 */
      document.querySelectorAll("#gtFillOptions .gt-option").forEach(opt => {
        opt.classList.remove("correct", "wrong");
        opt.disabled = false;
      });
    }
  });
  
  /* 输入框回车提交 */
  document.getElementById("gtFillInput")?.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      const input = document.getElementById("gtFillInput");
      const questions = getSortedGrammarQuestions("fill");
      const currentQ = questions[currentGrammarIndex % questions.length];
      const answer = input.value.trim().toLowerCase();
      const correctAnswer = currentQ.answer.toLowerCase();
      
      if (answer) {
        /* 高亮正确答案 */
        document.querySelectorAll("#gtFillOptions .gt-option").forEach(opt => {
          if (opt.dataset.gtOption.toLowerCase() === correctAnswer) {
            opt.classList.add("correct");
          }
          if (opt.dataset.gtOption.toLowerCase() === answer && answer !== correctAnswer) {
            opt.classList.add("wrong");
          }
          opt.disabled = true;
        });
        
        setTimeout(() => {
          showGrammarFeedback(answer === correctAnswer, currentQ, input.value.trim());
        }, 300);
      }
    }
  });
  
  /* 句子排序单词点击 */
  document.addEventListener("click", (e) => {
    if (e.target.classList.contains("gt-word")) {
      /* 如果已提交过答案，重新开始时隐藏反馈 */
      if (gtAnswerSubmitted) {
        hideGrammarFeedback();
      }
      
      const wordBtn = e.target;
      const wordIndex = parseInt(wordBtn.dataset.wordIndex);
      const questions = getSortedGrammarQuestions("order");
      const currentQ = questions[currentGrammarIndex % questions.length];
      const word = currentQ.words[wordIndex];
      
      /* 添加到排序结果 */
      if (!wordBtn.classList.contains("selected")) {
        wordBtn.classList.add("selected");
        currentOrderResult.push(wordIndex);
        updateOrderSlots();
      }
    } else if (e.target.classList.contains("gt-slot") && !e.target.classList.contains("empty")) {
      /* 点击已排序的单词，从结果中移除 */
      /* 如果已提交过答案，重新开始时隐藏反馈 */
      if (gtAnswerSubmitted) {
        hideGrammarFeedback();
      }
      
      const slotIndex = Array.from(e.target.parentNode.children).indexOf(e.target);
      const wordIndex = currentOrderResult[slotIndex];
      
      /* 恢复单词按钮 */
      const wordBtn = document.querySelector(`.gt-word[data-word-index="${wordIndex}"]`);
      if (wordBtn) wordBtn.classList.remove("selected");
      
      /* 移除排序结果 */
      currentOrderResult.splice(slotIndex, 1);
      updateOrderSlots();
    }
  });
  
  /* 句子排序重置时隐藏反馈 */
  document.getElementById("gtOrderReset")?.addEventListener("click", () => {
    /* 隐藏反馈 */
    hideGrammarFeedback();
    /* 恢复所有单词按钮 */
    document.querySelectorAll(".gt-word").forEach(btn => btn.classList.remove("selected"));
    currentOrderResult = [];
    updateOrderSlots();
  });
  
  /* 句子排序提交 */
  document.getElementById("gtOrderSubmit")?.addEventListener("click", () => {
    const questions = getSortedGrammarQuestions("order");
    const currentQ = questions[currentGrammarIndex % questions.length];
    
    /* 检查排序是否正确 */
    const isCorrect = JSON.stringify(currentOrderResult) === JSON.stringify(currentQ.correctOrder);
    showGrammarFeedback(isCorrect, currentQ);
  });
  
  /* 语法训练输入：复用 phone-keyboard 自定义键盘 */
  /* gtKbActiveMode / gtKbActiveInput 已在全局声明 */

  /* 输入框聚焦时显示自定义键盘 */
  document.querySelectorAll("[data-gt-keyboard]").forEach(input => {
    /* 阻止系统键盘弹出 */
    input.setAttribute("readonly", "");
    input.addEventListener("click", () => {
      /* 如果已提交过答案，重新开始时隐藏反馈 */
      if (gtAnswerSubmitted) {
        hideGrammarFeedback();
      }
      
      /* 移除readonly允许聚焦，但不触发系统键盘（phone-keyboard接管） */
      gtKbActiveMode = input.dataset.gtKeyboard;
      gtKbActiveInput = input;
      screen?.classList.add("gt-input-open");
      document.querySelector(".phone-keyboard")?.removeAttribute("hidden");
      /* 高亮当前输入框 */
      document.querySelectorAll("[data-gt-keyboard]").forEach(el => el.classList.remove("kb-active"));
      input.classList.add("kb-active");
    });
    
    /* 输入内容时隐藏反馈（修正/模仿模式） */
    input.addEventListener("input", () => {
      if (gtAnswerSubmitted) {
        hideGrammarFeedback();
      }
    });
  });

  /* 点击键盘以外区域隐藏键盘 */
  document.addEventListener("click", (e) => {
    if (!screen?.classList.contains("gt-input-open")) return;
    if (e.target.closest("[data-gt-keyboard]") || e.target.closest(".phone-keyboard")) return;
    /* 延迟判断，避免与输入框点击冲突 */
    setTimeout(() => {
      const active = document.activeElement;
      if (!active || !active.dataset.gtKeyboard) {
        closeGtKeyboard();
      }
    }, 100);
  });

  function closeGtKeyboard() {
    screen?.classList.remove("gt-input-open");
    document.querySelector(".phone-keyboard")?.setAttribute("hidden", "");
    document.querySelectorAll("[data-gt-keyboard]").forEach(el => el.classList.remove("kb-active"));
    gtKbActiveMode = null;
    gtKbActiveInput = null;
  }

  /* 语法训练提交逻辑 */
  function submitGtInput() {
    if (!gtKbActiveMode || !gtKbActiveInput) return;
    const questions = getSortedGrammarQuestions(gtKbActiveMode);
    const currentQ = questions[currentGrammarIndex % questions.length];
    const answer = gtKbActiveInput.value.trim().toLowerCase();
    const correctAnswer = currentQ.answer.toLowerCase();
    closeGtKeyboard();
    showGrammarFeedback(answer === correctAnswer, currentQ, answer);
  }

  /* 暴露为全局，供 phone-keyboard 事件处理器调用 */
  window.submitGtInput = submitGtInput;
  window.closeGtKeyboard = closeGtKeyboard;
  
  /* 下一题按钮 */
  document.getElementById("gtNextBtn")?.addEventListener("click", () => {
    /* 隐藏反馈并重置状态 */
    hideGrammarFeedback();
    resetGtCardState();
    
    currentGrammarIndex++;
    currentOrderResult = [];
    
    /* 更新进度 */
    const progressFill = document.getElementById("gtProgressFill");
    if (progressFill) {
      const questions = getSortedGrammarQuestions(currentGrammarMode);
      const progress = ((currentGrammarIndex % questions.length) + 1) * 20;
      progressFill.style.width = Math.min(progress, 100) + "%";
    }
    
    /* 加载下一题 */
    loadGrammarQuestion();
  });
  
  /* 初始化加载题目 */
  loadGrammarQuestion();

  /* === 训练模式切换：轻量下拉菜单 === */
  /* 模式名称映射 */
  const modeNames = {
    fill: "填空",
    order: "语序",
    correct: "修正",
    imitate: "模仿"
  };

  /* 下拉菜单映射 */
  const dropdownMap = {
    fill: "gtModeDropdownFill",
    order: "gtModeDropdownOrder",
    correct: "gtModeDropdownCorrect",
    imitate: "gtModeDropdownImitate"
  };

  /* 当前打开的下拉菜单 */
  let currentOpenDropdown = null;

  /* 关闭所有下拉菜单 */
  function closeAllDropdowns() {
    document.querySelectorAll(".gt-mode-dropdown").forEach(dropdown => {
      dropdown.classList.remove("show");
    });
    currentOpenDropdown = null;
  }

  /* 切换下拉菜单 */
  function toggleDropdown(mode) {
    const dropdownId = dropdownMap[mode];
    if (!dropdownId) return;

    const dropdown = document.getElementById(dropdownId);
    if (!dropdown) return;

    /* 更新所有下拉菜单的选中状态 */
    document.querySelectorAll(".gt-mode-dropdown").forEach(d => {
      d.querySelectorAll(".gt-mode-option").forEach(opt => {
        opt.classList.toggle("active", opt.dataset.gtMode === currentGrammarMode);
        opt.querySelector(".gt-mode-option-check").textContent = opt.dataset.gtMode === currentGrammarMode ? "✓" : "";
      });
    });

    /* 如果点击的是已打开的下拉菜单，则关闭 */
    if (currentOpenDropdown === dropdown) {
      closeAllDropdowns();
      return;
    }

    /* 关闭其他下拉菜单，打开当前下拉菜单 */
    closeAllDropdowns();
    dropdown.classList.add("show");
    currentOpenDropdown = dropdown;
  }

  /* 模式触发按钮点击 */
  document.querySelectorAll(".gt-mode-trigger").forEach(trigger => {
    trigger.addEventListener("click", (e) => {
      e.stopPropagation();
      toggleDropdown(currentGrammarMode);
    });
  });

  /* 点击页面其他区域关闭下拉菜单 */
  document.addEventListener("click", (e) => {
    if (!e.target.closest(".gt-mode-dropdown") && !e.target.closest(".gt-mode-trigger")) {
      closeAllDropdowns();
    }
  });

  /* 模式选项点击切换 */
  document.querySelectorAll(".gt-mode-dropdown .gt-mode-option").forEach(opt => {
    opt.addEventListener("click", (e) => {
      e.stopPropagation();
      const mode = opt.dataset.gtMode;
      if (mode === currentGrammarMode) {
        closeAllDropdowns();
        return;
      }

      /* 更新模式 */
      currentGrammarMode = mode;
      currentGrammarIndex = 0;
      currentOrderResult = [];

      /* 切换模式时隐藏反馈并重置状态 */
      hideGrammarFeedback();
      resetGtCardState();

      /* 更新模式触发按钮文字 */
      document.querySelectorAll(".gt-mode-trigger").forEach(trigger => {
        trigger.innerHTML = `${modeNames[mode]} <span class="gt-arrow">▼</span>`;
      });

      /* 更新顶部按钮状态 */
      document.querySelectorAll(".gt-mode-chip").forEach(chip => {
        chip.classList.toggle("active", chip.dataset.gtMode === mode);
      });

      /* 隐藏所有卡片，显示对应模式的卡片 */
      document.getElementById("gtFillCard").hidden = mode !== "fill";
      document.getElementById("gtOrderCard").hidden = mode !== "order";
      document.getElementById("gtCorrectCard").hidden = mode !== "correct";
      document.getElementById("gtImitateCard").hidden = mode !== "imitate";

      /* 隐藏键盘 */
      if (typeof closeGtKeyboard === "function") {
        closeGtKeyboard();
      }

      /* 重置进度 */
      const progressFill = document.getElementById("gtProgressFill");
      if (progressFill) progressFill.style.width = "10%";

      /* 加载题目 */
      loadGrammarQuestion();

      /* 关闭下拉菜单 */
      closeAllDropdowns();
    });
  });
}

/* 更新排序槽位显示 */
function updateOrderSlots() {
  const questions = getSortedGrammarQuestions("order");
  const currentQ = questions[currentGrammarIndex % questions.length];
  const slots = document.querySelectorAll(".gt-slot");
  
  slots.forEach((slot, idx) => {
    if (currentOrderResult[idx] !== undefined) {
      slot.textContent = currentQ.words[currentOrderResult[idx]];
      slot.classList.remove("empty");
    } else {
      slot.textContent = "___";
      slot.classList.add("empty");
    }
  });
}

/* 获取当前选中的语法分类值 */
function getCurrentGrammarCat() {
  const activeChip = document.querySelector(".gt-chip[data-gt-cat].active");
  return activeChip ? activeChip.dataset.gtCat : null;
}

/* 根据分类和薄弱点筛选题目，返回排序后的题目列表（薄弱点优先） */
function getSortedGrammarQuestions(mode) {
  const all = grammarQuestions[mode] || [];
  const selectedCat = getCurrentGrammarCat();
  const runtimeTarget = window.currentLearningTarget;
  
  /* 将薄弱语法点名称转为分类值集合 */
  const weakCats = new Set();
  weakGrammar.forEach(name => {
    const cat = WEAK_GRAMMAR_TO_CAT[name];
    if (cat) weakCats.add(cat);
  });
  
  /* 筛选策略：
     1. 如果用户选了分类，只保留该分类的题目
     2. 在筛选结果中，薄弱点题目排前面 */
  let filtered = all;
  if (selectedCat) {
    const targetTag = GRAMMAR_CAT_TO_TAG[selectedCat];
    filtered = all.filter(q => q.tag === targetTag);
    /* 如果该分类题目不足，补充其他题目 */
    if (filtered.length === 0) filtered = all;
  }

  /* A typed error-book target must repair that pattern, not reopen an
     unrelated first question in the generic grammar page. */
  if (runtimeTarget?.targetFeature === "grammar_practice" && runtimeTarget.targetId === "simple_past") {
    const pastOnly = filtered.filter((q) => /yesterday|went|past|played/i.test([q.question, q.example, q.hint].filter(Boolean).join(" ")));
    if (pastOnly.length) filtered = pastOnly;
  }
  
  /* 薄弱点题目优先排序 */
  const weakQuestions = filtered.filter(q => {
    const cat = GRAMMAR_TAG_TO_CAT[q.tag];
    return weakCats.has(cat);
  });
  const normalQuestions = filtered.filter(q => {
    const cat = GRAMMAR_TAG_TO_CAT[q.tag];
    return !weakCats.has(cat);
  });
  
  return [...weakQuestions, ...normalQuestions];
}

/* 加载题目 */
function loadGrammarQuestion() {
  const questions = getSortedGrammarQuestions(currentGrammarMode);
  const currentQ = questions[currentGrammarIndex % questions.length];
  
  if (currentGrammarMode === "fill") {
    document.getElementById("gtFillProgress").textContent = `${currentGrammarIndex % questions.length + 1}/${questions.length}`;
    document.getElementById("gtFillText").textContent = currentQ.question;
    document.getElementById("gtFillInput").value = "";
    
    /* 更新选项按钮并重置状态 */
    const options = document.querySelectorAll("#gtFillOptions .gt-option");
    options.forEach((opt, idx) => {
      opt.querySelector(".gt-option-val").textContent = currentQ.options[idx];
      opt.classList.remove("correct", "wrong");
      opt.disabled = false;
    });
  } else if (currentGrammarMode === "order") {
    document.getElementById("gtOrderProgress").textContent = `${currentGrammarIndex % questions.length + 1}/${questions.length}`;
    document.getElementById("gtOrderHint").textContent = currentQ.hint;
    
    /* 更新单词按钮 */
    const wordBank = document.getElementById("gtWordsBank");
    wordBank.innerHTML = "";
    currentQ.words.forEach((word, idx) => {
      const btn = document.createElement("button");
      btn.className = "gt-word";
      btn.type = "button";
      btn.dataset.wordIndex = idx;
      btn.textContent = word;
      wordBank.appendChild(btn);
    });
    
    /* 更新排序槽位 */
    const slots = document.getElementById("gtOrderSlots");
    slots.innerHTML = "";
    currentQ.words.forEach(() => {
      const slot = document.createElement("span");
      slot.className = "gt-slot empty";
      slot.textContent = "___";
      slots.appendChild(slot);
    });
    
    currentOrderResult = [];
  } else if (currentGrammarMode === "correct") {
    document.getElementById("gtCorrectProgress").textContent = `${currentGrammarIndex % questions.length + 1}/${questions.length}`;
    document.getElementById("gtWrongSentence").textContent = currentQ.question;
    document.getElementById("gtCorrectInput").value = "";
  } else if (currentGrammarMode === "imitate") {
    document.getElementById("gtImitateProgress").textContent = `${currentGrammarIndex % questions.length + 1}/${questions.length}`;
    const imitateExample = document.getElementById("gtImitateExample");
    if (imitateExample) {
      const p = imitateExample.querySelector("p");
      if (p) p.textContent = currentQ.example;
    }
    document.getElementById("gtImitateHint").textContent = currentQ.hint;
    document.getElementById("gtImitateInput").value = "";
  }
}

/* 显示反馈 */
function showGrammarFeedback(isCorrect, question, selectedAnswer) {
  const feedbackCard = document.getElementById("gtFeedbackCard");
  const feedbackIcon = document.getElementById("gtFeedbackIcon");
  const feedbackTitle = document.getElementById("gtFeedbackTitle");
  const feedbackExplain = document.getElementById("gtFeedbackExplain");
  const feedbackExample = document.getElementById("gtFeedbackExample");
  
  if (!feedbackCard || !feedbackIcon || !feedbackTitle || !feedbackExplain) return;
  
  /* 标记已提交 */
  gtAnswerSubmitted = true;
  
  feedbackCard.hidden = false;
  feedbackIcon.textContent = isCorrect ? "✓" : "✗";
  feedbackIcon.className = "gt-feedback-badge " + (isCorrect ? "correct" : "wrong");
  feedbackTitle.textContent = isCorrect ? "回答正确！" : "回答错误";
  
  /* AI 讲解：答错时展示详细解析 */
  if (isCorrect) {
    feedbackExplain.textContent = question.explain;
  } else {
    /* 答错时显示更详细的 AI 讲解 */
    let aiExplain = question.explain;
    if (question.answer) {
      aiExplain += `\n\n正确答案：${question.answer}`;
    }
    if (question.wrongWord) {
      aiExplain += `\n你的答案中有错误：${question.wrongWord}`;
    }
    feedbackExplain.textContent = aiExplain;
  }
  
  if (feedbackExample && question.example) {
    feedbackExample.querySelector("p").textContent = question.example;
  }
  
  /* 保存结果 */
  saveGrammarResult(isCorrect, question.tag, question, selectedAnswer);
  
  /* 更新统计 */
  syncGrammarTraining();
}

/* 语法训练答题记录：委托给 GrammarStore */
function saveGrammarResult(isCorrect, category, question, selectedAnswer) {
  GrammarStore.recordResult(isCorrect, category);
  recordAdaptiveGrammarDiagnosticEvidence(isCorrect, question, selectedAnswer);
  if (isCorrect) {
    window.LearningContextLinker?.recordActivity?.("practice_completed", {
      targetFeature: "grammar_practice",
      targetId: window.currentLearningTarget?.targetId || category || "sentence_pattern_repair",
      sourceLessonId: window.currentLearningTarget?.sourceLessonId || null,
    });
  }
}

function recordAdaptiveGrammarDiagnosticEvidence(isCorrect, question, selectedAnswer) {
  if (!question ||
      question.question !== "She ___ (go) to school every day." ||
      question.answer !== "goes" ||
      !window.LearningState ||
      typeof window.LearningState.recordLearningEvidenceEvent !== "function") {
    return;
  }
  const selected = typeof selectedAnswer === "string" && selectedAnswer.trim()
    ? selectedAnswer.trim()
    : "";
  if (!selected) return;
  window.LearningState.recordLearningEvidenceEvent({
    type: isCorrect ? "grammar_choice_correct" : "grammar_choice_wrong",
    timestamp: new Date().toISOString(),
    source: "grammar_training_runtime_v1",
    lessonId: "practice-grammar-training",
    taskId: "grammar-diagnostic-present-simple-third-person-singular",
    taskType: "grammar_choice",
    modality: "grammar",
    targetText: question.question,
    knowledgePointIds: ["grammar-present-simple-third-person-singular"],
    suggestedPracticeType: "grammar",
    result: {
      selected: selected,
      correct: "goes",
      isCorrect: isCorrect === true,
      score: isCorrect ? 1 : 0,
      outcome: isCorrect ? "correct" : "wrong",
      completed: isCorrect === true
    },
    metadata: {
      purpose: "diagnostic",
      targetId: "grammar-present-simple-third-person-singular"
    }
  });
}

/* ══════════════════════════════════════════
   单词消消乐页数据同步
   ══════════════════════════════════════════ */
function syncWordMatch() {
  const wordMatchContext = window.LearningContextLinker?.buildCurrentLearningContext?.();
  window.currentWordMatchContext = window.LearningContextLinker?.getFunTrainingPlan?.(wordMatchContext)?.wordMatch || null;
  /* 单词主题选择 */
  let matchData = { theme: "course", mastered: 0 };
  try {
    matchData = STORE.getJSON(STORE.KEYS.WORD_MATCH, matchData);
  } catch {}
  
  /* 更新主题按钮状态 */
  document.querySelectorAll("[data-wm-theme]").forEach(btn => {
    btn.classList.toggle("active", btn.dataset.wmTheme === matchData.theme);
  });
  
  /* 更新已掌握单词数 */
  const masteredEl = document.querySelector(".wm-stats strong");
  if (masteredEl) masteredEl.textContent = matchData.mastered || 0;
}

/* 单词主题切换事件 */
document.querySelector(".wm-theme")?.addEventListener("click", (e) => {
  const btn = e.target.closest("[data-wm-theme]");
  if (!btn) return;
  
  const theme = btn.dataset.wmTheme;
  
  /* 更新按钮状态 */
  document.querySelectorAll("[data-wm-theme]").forEach(b => b.classList.remove("active"));
  btn.classList.add("active");
  
  /* 保存选择 */
  try {
    const data = STORE.getJSON(STORE.KEYS.WORD_MATCH, { theme: "course", mastered: 0 });
    data.theme = theme;
    STORE.setJSON(STORE.KEYS.WORD_MATCH, data);
  } catch {}
});

/* 进入单词消消乐页时刷新数据 */
pageHooks["word-match"] = {
  onEnter() {
    syncWordMatch();
    initWMGame();
  },
};

/* ══════════════════════════════════════════
   单词练习页数据同步
   ══════════════════════════════════════════ */
function syncWordPractice() {
  const now = Date.now();
  let summary = { coreWordCount: 0, practicedTodayCount: 0, reviewCount: 0 };
  try {
    const store = STORE.getJSON(STORE.KEYS.WORDS, {});
    summary = getWordPracticeSummary(Object.values(store), wpDeck, now);
  } catch {}

  wpRealTotal = summary.coreWordCount;
  const coreWordCount = document.querySelector("#wpCoreWordCount");
  const practicedTodayCount = document.querySelector("#wpPracticedTodayCount");
  const reviewDueCount = document.querySelector("#wpReviewDueCount");
  if (coreWordCount) coreWordCount.textContent = summary.coreWordCount;
  if (practicedTodayCount) practicedTodayCount.textContent = summary.practicedTodayCount;
  if (reviewDueCount) reviewDueCount.textContent = summary.reviewCount;
  
  /* 恢复上次进度（确保在有效范围内） */
  try {
    const progress = STORE.getJSON(STORE.KEYS.WP_PROGRESS, { index: 0 });
    const savedIndex = parseInt(progress.index, 10);
    if (!isNaN(savedIndex) && savedIndex >= 0 && savedIndex < wpTotal) {
      wpIndex = savedIndex;
    } else {
      wpIndex = 0;
    }
  } catch {
    wpIndex = 0;
  }
  
  /* 更新所有面板的计数器 */
  document.querySelectorAll(".wp-card-counter").forEach(counter => {
    counter.textContent = `${wpIndex + 1} / ${wpRealTotal}`;
  });
}

/* 进入单词练习页时刷新数据 */
pageHooks["word-practice"] = {
  onEnter() {
    const resolution = resolveWordPracticeEntryMode(wordPracticeEntryState, getAdaptiveVocabularyRuntimeState());
    if (String(resolution.mode).startsWith("adaptive_")) {
      restoreWordPracticeAdaptiveLaunchContext(resolution);
      if (enterAdaptiveWordPractice()) return;
      handleInvalidAdaptiveVocabularyLaunch(resolution.entryState, "invalid_session");
      return;
    }
    if (resolution.mode === "invalid_adaptive") {
      handleInvalidAdaptiveVocabularyLaunch(resolution.entryState, resolution.reason);
      return;
    }
    enterNormalWordPractice();
  },
  onLeave(navigation = {}) {
    if (navigation.target !== "word-practice") {
      clearWordPracticeAdaptiveLaunchContext();
      setWordPracticeBackTarget("vocab");
      setWordPracticePageTitle("单词练习");
    }
    wpBar?.setAttribute("hidden", "");
    speakBar?.setAttribute("hidden", "");
  },
};

/* ══════════════════════════════════════════
   通知列表页数据同步
   ══════════════════════════════════════════ */
function syncNotifications() {
  /* 读取通知数据 */
  let notifications = [];
  try {
    notifications = STORE.getJSON(STORE.KEYS.NOTIFICATIONS, []);
  } catch {}
  
  /* 如果没有通知数据，生成默认通知 */
  if (notifications.length === 0) {
    notifications = generateDefaultNotifications();
    try {
      STORE.setJSON(STORE.KEYS.NOTIFICATIONS, notifications);
    } catch {}
  }
  
  /* 更新通知列表显示 */
  const notifyList = document.querySelector(".notify-list");
  if (!notifyList) return;
  
  notifyList.innerHTML = "";
  
  notifications.forEach(n => {
    const item = document.createElement("article");
    item.className = `notify-item ${n.unread ? "unread" : ""}`;
    item.innerHTML = `
      <span class="notify-icon ${n.iconClass}" aria-hidden="true">${n.icon}</span>
      <div class="notify-body">
        <strong>${n.title}</strong>
        <p>${n.content}</p>
        <time>${n.time}</time>
      </div>
    `;
    notifyList.appendChild(item);
  });
}

function generateDefaultNotifications() {
  /* 基于学习数据生成通知 */
  let streak = 0;
  try {
    const data = JSON.parse(STORE.get(STORE.KEYS.STREAK)) || { days: 0, lastDate: "" };
    streak = data.days || 0;
  } catch {}
  
  const notifications = [
    {
      icon: "⭐",
      iconClass: "notify-icon-badge",
      title: "成就解锁：开口第一句",
      content: "你完成了第一次跟读练习，继续加油！",
      time: "2 小时前",
      unread: true
    },
    {
      icon: "🔔",
      iconClass: "notify-icon-remind",
      title: "学习提醒",
      content: "今天的课程还没完成，花 15 分钟拿下它。",
      time: "昨天 20:00",
      unread: true
    },
    {
      icon: "🔥",
      iconClass: "notify-icon-streak",
      title: `连续打卡 ${Math.max(streak, 3)} 天`,
      content: "保持学习习惯，每天进步一点点。",
      time: "昨天",
      unread: streak > 0
    }
  ];
  
  return notifications;
}

/* 点击通知标记为已读 */
document.querySelector(".notify-list")?.addEventListener("click", (e) => {
  const item = e.target.closest(".notify-item");
  if (!item) return;
  
  item.classList.remove("unread");
  
  /* 更新存储 */
  try {
    const notifications = STORE.getJSON(STORE.KEYS.NOTIFICATIONS, []);
    const index = Array.from(document.querySelectorAll(".notify-item")).indexOf(item);
    if (index >= 0 && notifications[index]) {
      notifications[index].unread = false;
      STORE.setJSON(STORE.KEYS.NOTIFICATIONS, notifications);
    }
  } catch {}
});

/* 进入通知列表页时刷新数据 */
pageHooks.notifications = {
  onEnter() {
    syncNotifications();
  },
};

const setOnboardingStep = (index) => {
  onboardingIndex = Math.max(0, Math.min(index, onboardingSteps.length - 1));
  if (typeof AppState !== "undefined") AppState.set("onboardingIndex", onboardingIndex);

  onboardingSteps.forEach((step, stepIndex) => {
    step.classList.toggle("active", stepIndex === onboardingIndex);
  });

  onboardingDots.forEach((dot, dotIndex) => {
    dot.classList.toggle("active", dotIndex === onboardingIndex);
  });

  if (onboardingNext) {
    onboardingNext.textContent =
      onboardingIndex === onboardingSteps.length - 1 ? "保存并开始学习" : "下一步";
  }
};

const finishOnboarding = () => {
  STORE.set(STORE.KEYS.ONBOARDING_COMPLETE, "true");
  STORE.set(STORE.KEYS.LOGIN_STATE, "true");
  STORE.set(STORE.KEYS.USER_LEVEL, quizResultLevel);
  /* 同步到 LearningState.currentCefrStage（阶段唯一事实来源） */
  try { window.LearningState?.setCurrentCefrStage?.(quizResultLevel); } catch (e) {}
  applyUserLevel(quizResultLevel);
  onboarding?.classList.add("hidden");
  screen?.classList.remove("onboarding-open");
  switchPage("home", { silent: true });
};

const showOnboardingIfNeeded = () => {
  const shouldReset = new URLSearchParams(window.location.search).has("resetOnboarding");
  if (shouldReset) {
    STORE.remove(STORE.KEYS.ONBOARDING_COMPLETE);
  }

  const completed = STORE.get(STORE.KEYS.ONBOARDING_COMPLETE) === "true";
  onboarding?.classList.toggle("hidden", completed);
  screen?.classList.toggle("onboarding-open", !completed);

  if (!completed) {
    setOnboardingStep(0);
    switchPage("home", { silent: true });
  }
};

tabs.forEach((tab) => {
  tab.addEventListener("click", () => {
    const target = tab.dataset.target || "home";

    switchPage(target);
  });
});

/* 记录用户从哪个入口进入会员购买页。startTrialBtn 据此决定试用激活后跳转到哪里。
   - type: "member-card"（免费数据卡片入口）→ 试用后进会员详情页 member-status
   - type: "feature"                    → 试用后回 returnTarget 功能页，可选执行 returnAction
   - type: "growth"                     → 试用后回成长记录页并打开成长记录详情弹窗
   需求：只有免费数据卡片入口试用后到会员详情页，其它入口都回到触发升级的功能页。 */
let memberEntrySource = null;

document.querySelectorAll("[data-target]").forEach((trigger) => {
  if (trigger.classList.contains("tab")) return;
  trigger.addEventListener("click", (e) => {
    let target = trigger.dataset.target || "home";
    if (!isKnownPageTarget(target, pages)) return;
    if (trigger.hasAttribute("data-confirm-exit")) {
      e.preventDefault();
      showConfirm("确认退出？进度已保存，下次继续。", "确认退出", () => {
        history.back();
      });
      return;
    }

    if (target === "phonetics") recommendedPhonemes = [];
    if (target === "word-practice") setWordPracticeNormalEntryState("explicit_navigation");
    /* 已是会员时，会员卡入口跳转到会员状态页而非购买页 */
    if (target === "member") {
      if (typeof Membership !== "undefined" && Membership.isMember()) {
        target = "member-status";
      } else {
        /* 非会员从会员中心卡片（免费数据卡片）进入 → 标记来源，试用后回到会员详情页 */
        memberEntrySource = { type: "member-card" };
      }
    }
    switchPage(target);
  });
});

document.querySelector(".page-member .back-button")?.addEventListener("click", () => {
  if (window.history.length > 1) {
    history.back();
  } else {
    switchPage("profile");
  }
});

/* ── 邀请好友页返回按钮 ── */
document.querySelector(".page-invite .back-button")?.addEventListener("click", () => {
  if (window.history.length > 1) {
    history.back();
  } else {
    switchPage("settings");
  }
});

document.querySelectorAll("[data-sheet='dictionary']").forEach((trigger) => {
  trigger.addEventListener("click", () => {
    screen?.classList.remove("search-open");
    document.querySelector(".dictionary-sheet")?.removeAttribute("hidden");
    screen?.classList.add("sheet-open");
  });
});

document.querySelectorAll("[data-sheet='dictionary-search']").forEach((trigger) => {
  trigger.addEventListener("click", () => {
    screen?.classList.remove("sheet-open");
    document.querySelector(".phone-keyboard")?.removeAttribute("hidden");
    screen?.classList.add("search-open");
    /* 延迟聚焦搜索输入框，确保DOM已更新 */
    setTimeout(() => {
      const searchInputEl = document.querySelector(".search-input");
      if (searchInputEl) {
        searchInputEl.removeAttribute("readonly");
        searchInputEl.removeAttribute("disabled");
        searchInputEl.focus();
        searchInputEl.select();
      }
    }, 100);
  });
});

document.querySelectorAll("[data-close-sheet]").forEach((trigger) => {
  trigger.addEventListener("click", () => {
    screen?.classList.remove("sheet-open");
    screen?.classList.remove("search-open");
    screen?.classList.remove("coach-type-open");
    document.querySelector(".dictionary-sheet")?.setAttribute("hidden", "");
    document.querySelector(".phone-keyboard")?.setAttribute("hidden", "");
    coachTypeInput?.setAttribute("hidden", "");
    /* 只在口语陪练页面才恢复 coachControls */
    if (currentPage === "coach") {
      coachControls?.removeAttribute("hidden");
    }
    /* also clear search input */
    const input = document.querySelector(".search-input");
    if (input) { input.value = ""; input.dispatchEvent(new Event("input")); }
    /* 关闭成长记录弹窗 */
    closeGrowthDetail();
  });
});

/* ── 手机键盘按键 ── */
document.querySelector(".phone-keyboard")?.addEventListener("click", (e) => {
  const key = e.target.closest("span");
  if (!key) return;
  const char = key.textContent.trim();

  /* search mode — type into search input */
  if (screen?.classList.contains("search-open")) {
    /* 直接获取搜索输入框 */
    const input = document.querySelector(".search-input");
    if (!input) return;

    if (char === "⌫") {
      input.value = input.value.slice(0, -1);
    } else if (char === "⇧" || char === "123") {
      /* ignore modifier keys */
    } else if (char === "space") {
      input.value += " ";
    } else if (char === "搜索" || char === "↵") {
      performDictionarySearch(input.value.trim());
    } else {
      input.value += char.toLowerCase();
    }
    
    /* 立即触发input事件更新UI */
    input.dispatchEvent(new Event("input"));
    return;
  }

  /* gt-input-open mode — 语法训练输入（修正/模仿） */
  if (screen?.classList.contains("gt-input-open")) {
    if (!gtKbActiveInput) return;
    if (char === "⌫") {
      gtKbActiveInput.value = gtKbActiveInput.value.slice(0, -1);
    } else if (char === "⇧" || char === "123") {
      /* 忽略修饰键 */
    } else if (char === "space") {
      gtKbActiveInput.value += " ";
    } else if (char === "↵") {
      /* 绿色回车键 = 确认提交 */
      submitGtInput();
    } else {
      gtKbActiveInput.value += char.toLowerCase();
    }
    gtKbActiveInput?.dispatchEvent(new Event("input"));
    return;
  }

  /* edit-open mode — type into edit modal input */
  if (screen?.classList.contains("edit-open")) {
    const editInput = document.getElementById('editModalInput');
    const verifyInput = document.getElementById('editModalVerifyInput');
    const oldPasswordInput = document.getElementById('editModalOldPasswordInput');
    if (!editInput) return;

    /* 判断当前应该输入到哪个输入框 */
    const verifyEl = document.getElementById('editModalVerify');
    const oldPasswordEl = document.getElementById('editModalOldPassword');
    const isVerifyVisible = verifyEl && !verifyEl.hidden;
    const isOldPasswordVisible = oldPasswordEl && !oldPasswordEl.hidden;
    const verifyHasFocus = verifyInput && document.activeElement === verifyInput;
    const oldPasswordHasFocus = oldPasswordInput && document.activeElement === oldPasswordInput;
    
    let targetInput = editInput;
    if (isVerifyVisible && verifyHasFocus) {
      targetInput = verifyInput;
    } else if (isOldPasswordVisible && oldPasswordHasFocus) {
      targetInput = oldPasswordInput;
    } else if (isOldPasswordVisible && !oldPasswordInput?.value && !editInput.value) {
      /* 修改密码时默认焦点在原密码输入框 */
      targetInput = oldPasswordInput;
    }

    if (char === "⌫") {
      targetInput.value = targetInput.value.slice(0, -1);
      /* 清除之前的错误状态 */
      let errorId = 'editModalError';
      if (targetInput === verifyInput) {
        errorId = 'editModalVerifyError';
      } else if (targetInput === oldPasswordInput) {
        errorId = 'editModalOldPasswordError';
      }
      const errorEl = document.getElementById(errorId);
      if (errorEl) errorEl.hidden = true;
      targetInput.classList.remove('error');
    } else if (char === "⇧" || char === "123" || char === "space") {
      /* ignore modifier keys */
    } else if (char === "↵") {
      /* 回车键确认 - 模拟点击确认按钮 */
      document.getElementById('editModalConfirm')?.click();
    } else {
      /* 验证码输入框只接受数字 */
      if (targetInput === verifyInput && !/^\d$/.test(char)) {
        return;
      }
      targetInput.value += char.toLowerCase();
      /* 输入时清除错误提示 */
      let errorId = 'editModalError';
      if (targetInput === verifyInput) {
        errorId = 'editModalVerifyError';
      } else if (targetInput === oldPasswordInput) {
        errorId = 'editModalOldPasswordError';
      }
      const errorEl = document.getElementById(errorId);
      if (errorEl) errorEl.hidden = true;
      targetInput.classList.remove('error');
    }
    targetInput.dispatchEvent(new Event("input"));
    return;
  }

  /* coach type-open mode — type into coach input */
  if (screen?.classList.contains("coach-type-open")) {
    /* 根据当前页面选择正确的输入框 */
    let typeInput;
    const abTypeInput = document.querySelector(".ab-type-input");
    if (abTypeInput && !abTypeInput.hasAttribute("hidden")) {
      /* AI学伴页面 */
      typeInput = abTypeInput.querySelector(".type-text-input");
    } else {
      /* 口语陪练页面 */
      typeInput = coachTypeInput?.querySelector(".type-text-input");
    }
    if (!typeInput) return;

    if (char === "⌫") {
      typeInput.value = typeInput.value.slice(0, -1);
    } else if (char === "⇧" || char === "123" || char === "space") {
      /* ignore modifier keys */
    } else if (char === "搜索" || char === "↵") {
      /* 直接执行发送逻辑 */
      const msg = typeInput.value.trim();
      if (!msg) return;
      typeInput.value = "";
      
      /* 隐藏输入框 + 手机键盘 */
      if (abTypeInput && !abTypeInput.hasAttribute("hidden")) {
        /* AI学伴页面 */
        abTypeInput.setAttribute("hidden", "");
        document.querySelector(".ab-input-bar")?.removeAttribute("hidden");
        document.querySelector(".phone-keyboard")?.setAttribute("hidden", "");
        screen?.classList.remove("coach-type-open");
        
        /* 直接执行发送消息逻辑 */
        const chatArea = document.getElementById("abChatArea");
        if (chatArea && msg) {
          const userBubble = document.createElement("div");
          userBubble.className = "ab-bubble-user";
          userBubble.textContent = msg;
          chatArea.appendChild(userBubble);

          /* 自动滚动逻辑：当内容超过容器一半高度时，自动上移 */
          const container = document.querySelector(".ab-chat-container");
          if (container && chatArea.scrollHeight > container.clientHeight * 1.5) {
            container.scrollTop = chatArea.scrollHeight - container.clientHeight * 0.7;
          }

          /* 预设回复 */
          const reply = AI_REPLIES[msg] || AI_DEFAULT_REPLIES[Math.floor(Math.random() * AI_DEFAULT_REPLIES.length)];

          const aiBubble = document.createElement("div");
          aiBubble.className = "ab-bubble-ai ab-bubble-typing";
          aiBubble.textContent = "▊▊▊";
          chatArea.appendChild(aiBubble);

          setTimeout(() => {
            aiBubble.classList.remove("ab-bubble-typing");
            aiBubble.textContent = reply;
            /* 自动滚动逻辑 */
            if (container && chatArea.scrollHeight > container.clientHeight * 1.5) {
              container.scrollTop = chatArea.scrollHeight - container.clientHeight * 0.7;
            }
          }, 900);
        }
      } else {
        /* 口语陪练页面 */
        coachTypeInput?.setAttribute("hidden", "");
        document.querySelector(".phone-keyboard")?.setAttribute("hidden", "");
        screen?.classList.remove("coach-type-open");
        coachControls?.removeAttribute("hidden");
        
        /* 添加用户消息 */
        if (chatPanel) {
          const loading = chatPanel.querySelector(".bubble.loading");
          if (loading) loading.remove();
          chatPanel.appendChild(createBubble("bubble user", msg));
          scrollChatToBottom();
          
          /* 模拟AI回复 */
          const data = getSceneData();
          const aiReply = data.aiReplies[Math.floor(Math.random() * data.aiReplies.length)];
          setTimeout(() => {
            chatPanel.appendChild(createBubble("bubble ai", aiReply));
            scrollChatToBottom();
          }, 1000 + Math.random() * 1000);
        }
      }
    } else {
      typeInput.value += char.toLowerCase();
    }
    typeInput.dispatchEvent(new Event("input"));
    return;
  }

  if (screen?.classList.contains("spell-open")) {
    const slots = document.querySelectorAll(".wp-spell-slots .spell-slot");
    const allSlots = Array.from(slots);
    const activeSlot = document.querySelector(".wp-spell-slots .spell-slot.active");
    const idx = activeSlot ? allSlots.indexOf(activeSlot) : -1;

    if (char === "⌫") {
      if (idx >= 0 && activeSlot.textContent) {
        activeSlot.textContent = "";
        activeSlot.classList.remove("correct", "wrong");
      } else if (idx > 0) {
        const prev = allSlots[idx - 1];
        prev.textContent = "";
        prev.classList.remove("correct", "wrong");
        activeSlot.classList.remove("active");
        prev.classList.add("active");
        prev.focus();
      }
      return;
    }

    if (char === "⇧" || char === "123" || char === "space" || char === "搜索" || char === "↵") return;

    /* type letter into active or first empty slot */
    const target = (idx >= 0 && !activeSlot.textContent) ? activeSlot : allSlots.find((s) => !s.textContent);
    if (!target) return;

    target.textContent = char;
    /* check correctness */
    const w = wpDeck[wpIndex];
    const targetIdx = allSlots.indexOf(target);
    if (target.textContent.toLowerCase() === w.word[targetIdx]) {
      target.classList.add("correct");
      target.classList.remove("wrong");
    } else {
      target.classList.add("wrong");
      target.classList.remove("correct");
      /* 错误提示 */
      showToast("拼写错误，请重试！", 1200);
    }

    /* move active to next slot */
    if (activeSlot) activeSlot.classList.remove("active");
    const next = allSlots[targetIdx + 1];
    if (next) {
      next.classList.add("active");
      next.focus();
    } else {
      target.classList.add("active");
    }

    /* check all filled */
    const allFilled = allSlots.every((s) => s.textContent);
    if (allFilled) {
      const allCorrect = allSlots.every((s) => s.classList.contains("correct"));
      if (allCorrect) {
        wpDone.add(wpIndex);
        wpReview.delete(wpIndex);
        /* 拼写正确：进入下一个单词并切换到"看"模式 */
        advanceWP();
        setTimeout(() => {
          switchWPMode("look");
        }, 300);
      } else {
        wpReview.add(wpIndex);
        /* 有错误：清空所有槽位重新输入 */
        setTimeout(() => {
          allSlots.forEach((s) => {
            s.textContent = "";
            s.classList.remove("correct", "wrong", "active");
          });
          allSlots[0]?.classList.add("active");
          allSlots[0]?.focus();
        }, 800);
      }
    }
  }
});

document.querySelectorAll("[data-onboarding-action]").forEach((trigger) => {
  trigger.addEventListener("click", () => {
    const action = trigger.dataset.onboardingAction;

    if (action === "finish" || onboardingIndex === onboardingSteps.length - 1) {
      finishOnboarding();
      return;
    }

    setOnboardingStep(onboardingIndex + 1);
  });
});

/* ── Onboarding step 3: 起点选择 & 登录 ── */
const levelTestCard = document.querySelector(".level-test-card");
levelTestCard?.addEventListener("click", (e) => {
  const btn = e.target.closest("button");
  if (!btn) return;
  const text = btn.textContent.trim();
  if (text === "直接开始") {
    quizResultLevel = "Pre-A1";
    finishOnboarding();
  } else if (text.includes("1 分钟测试")) {
    setOnboardingStep(1);
  }
});

/* 登录按钮（原型：直接完成引导） */
document.querySelector(".login-stack")?.addEventListener("click", (e) => {
  const btn = e.target.closest("button");
  if (!btn) return;
  quizResultLevel = "Pre-A1";
  finishOnboarding();
});

/* ════════════════════════════════════════════
   词典搜索 (dictionary-search)
   ════════════════════════════════════════════ */

const mockDictionary = {
  coffee: { phonetic: "/ˈkɒfi/", meaning: "n. 咖啡；一杯咖啡", zh: "咖啡", examples: [["Can I have a cup of coffee?", "我可以要一杯咖啡吗？"], ["I need my morning coffee.", "我需要我的晨间咖啡。"]] },
  station: { phonetic: "/ˈsteɪʃn/", meaning: "n. 车站；站台", zh: "车站", examples: [["I'll meet you at the station.", "我在车站等你。"], ["The train arrived at the station.", "火车到站了。"]] },
  please: { phonetic: "/pliːz/", meaning: "int. 请；拜托", zh: "请", examples: [["Please come in.", "请进。"], ["Could you please help me?", "你能帮我一下吗？"]] },
  travel: { phonetic: "/ˈtrævl/", meaning: "v. 旅行；行进 n. 旅行", zh: "旅行", examples: [["I love to travel.", "我喜欢旅行。"], ["They travel a lot for work.", "他们经常出差。"]] },
  morning: { phonetic: "/ˈmɔːrnɪŋ/", meaning: "n. 早晨；上午", zh: "早晨", examples: [["Good morning!", "早上好！"], ["I drink coffee every morning.", "我每天早上喝咖啡。"]] },
  apple: { phonetic: "/ˈæpl/", meaning: "n. 苹果", zh: "苹果", examples: [["I eat an apple every day.", "我每天吃一个苹果。"], ["The apple is red.", "苹果是红色的。"]] },
  garden: { phonetic: "/ˈɡɑːrdn/", meaning: "n. 花园；庭院", zh: "花园", examples: [["She has a beautiful garden.", "她有一个漂亮的花园。"], ["We walked in the garden.", "我们在花园里散步。"]] },
  window: { phonetic: "/ˈwɪndoʊ/", meaning: "n. 窗户；窗口", zh: "窗户", examples: [["Open the window, please.", "请打开窗户。"], ["The window is broken.", "窗户坏了。"]] },
  school: { phonetic: "/skuːl/", meaning: "n. 学校；学院", zh: "学校", examples: [["I go to school every day.", "我每天去上学。"], ["The school is near my home.", "学校在我家附近。"]] },
  family: { phonetic: "/ˈfæməli/", meaning: "n. 家庭；家人", zh: "家庭", examples: [["I love my family.", "我爱我的家人。"], ["We are a happy family.", "我们是一个幸福的家庭。"]] },
  music: { phonetic: "/ˈmjuːzɪk/", meaning: "n. 音乐；乐曲", zh: "音乐", examples: [["I love music.", "我喜欢音乐。"], ["She plays music every day.", "她每天都演奏音乐。"]] },
  hotel: { phonetic: "/hoʊˈtel/", meaning: "n. 酒店；旅馆", zh: "酒店", examples: [["We stayed at a nice hotel.", "我们住在一家不错的酒店。"], ["The hotel has a swimming pool.", "这家酒店有游泳池。"]] },
  ticket: { phonetic: "/ˈtɪkɪt/", meaning: "n. 票；入场券", zh: "票", examples: [["I bought a ticket for the movie.", "我买了一张电影票。"], ["Show me your ticket, please.", "请出示你的票。"]] },
  airport: { phonetic: "/ˈerpɔːrt/", meaning: "n. 机场；航空站", zh: "机场", examples: [["We arrived at the airport early.", "我们很早就到了机场。"], ["The airport is very busy.", "机场非常繁忙。"]] },
  bread: { phonetic: "/bred/", meaning: "n. 面包", zh: "面包", examples: [["I had bread for breakfast.", "我早餐吃了面包。"], ["She baked fresh bread.", "她烤了新鲜面包。"]] },
  anna: { phonetic: "/ˈænə/", meaning: "n. 安娜（人名）", zh: "安娜", examples: [["Anna is my friend.", "安娜是我的朋友。"], ["Anna likes to read.", "安娜喜欢阅读。"]] },
  barista: { phonetic: "/bəˈriːstə/", meaning: "n. 咖啡师；咖啡店员", zh: "咖啡师", examples: [["The barista made a great coffee.", "咖啡师做了一杯很棒的咖啡。"], ["I want to be a barista.", "我想成为一名咖啡师。"]] },
  several: { phonetic: "/ˈsevrəl/", meaning: "adj. 几个的；数个的", zh: "几个", examples: [["I have several books.", "我有几本书。"], ["There are several options.", "有几个选择。"]] },
  nervous: { phonetic: "/ˈnɜːrvəs/", meaning: "adj. 紧张的；焦虑的", zh: "紧张", examples: [["I feel nervous before exams.", "考试前我感到紧张。"], ["Don't be nervous.", "别紧张。"]] },
  pronounce: { phonetic: "/prəˈnaʊns/", meaning: "v. 发音；读", zh: "发音", examples: [["How do you pronounce this word?", "这个词怎么发音？"], ["She pronounces it correctly.", "她发音正确。"]] },
  croissant: { phonetic: "/ˈkwæsɒ̃/", meaning: "n. 可颂；羊角面包", zh: "可颂", examples: [["I had a croissant for breakfast.", "我早餐吃了一个可颂。"], ["The croissant is delicious.", "可颂很好吃。"]] },
  moment: { phonetic: "/ˈmoʊmənt/", meaning: "n. 片刻；瞬间", zh: "片刻", examples: [["Wait a moment.", "等一下。"], ["I'll be back in a moment.", "我马上回来。"]] },
  achievement: { phonetic: "/əˈtʃiːvmənt/", meaning: "n. 成就；成绩", zh: "成就", examples: [["This is a great achievement.", "这是一项伟大的成就。"], ["He is proud of his achievements.", "他为自己的成就感到骄傲。"]] },
  bitter: { phonetic: "/ˈbɪtər/", meaning: "adj. 苦的；苦涩的", zh: "苦", examples: [["The coffee is bitter.", "咖啡很苦。"], ["Life can be bitter sometimes.", "生活有时会很苦。"]] },
  conversation: { phonetic: "/ˌkɒnvərˈseɪʃn/", meaning: "n. 对话；交谈", zh: "对话", examples: [["We had a good conversation.", "我们进行了一次愉快的对话。"], ["She joined our conversation.", "她加入了我们的对话。"]] },
};

const performDictionarySearch = (query) => {
  const result = document.querySelector("[data-search-result]");
  const suggestions = document.querySelector("[data-search-suggestions]");
  const empty = document.querySelector("[data-search-empty]");
  if (!query) {
    result?.setAttribute("hidden", "");
    empty?.removeAttribute("hidden");
    suggestions?.removeAttribute("hidden");
    return;
  }
  if (!result) return;

  const entry = mockDictionary[query.toLowerCase()];
  if (entry) {
    result.querySelector("h2").textContent = query;
    result.querySelector(".search-result-phonetic").textContent = getDisplayPhonetic(entry.phonetic);
    result.querySelector(".search-result-definition").textContent = entry.meaning;
    
    const examplesContainer = result.querySelector(".search-result-examples");
    if (examplesContainer && entry.examples) {
      const label = examplesContainer.querySelector(".search-label");
      examplesContainer.innerHTML = label ? `<span class="search-label">${label.textContent}</span>` : '';
      examplesContainer.innerHTML += entry.examples.map(([en, zh], index) => 
        `<p><strong><span>${en}</span><button type="button" class="search-play-btn" aria-label="播放发音" data-text="${en.replace(/"/g, '&quot;')}" data-index="${index}"><svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg></button></strong><span>${zh}</span></p>`
      ).join("");
    }
    
    const button = result.querySelector("[data-add-to-vocab]");
    if (button) {
      const favorites = STORE.getJSON(STORE.KEYS.FAVORITES, []);
      const isFav = favorites.some(f => f.term === query);
      if (isFav) {
        button.textContent = "已收藏";
        button.classList.add("added");
      } else {
        button.textContent = "收藏";
        button.classList.remove("added");
      }
    }
    
    result.removeAttribute("hidden");
    empty?.setAttribute("hidden", "");
    suggestions?.setAttribute("hidden", "");
  } else {
    result?.setAttribute("hidden", "");
    empty?.removeAttribute("hidden");
    suggestions?.setAttribute("hidden", "");
    const emptyP = empty?.querySelector("p");
    if (emptyP) emptyP.textContent = `未找到 "${query}"`;
  }
};

/* search input — update UI as user types */
document.querySelector(".search-input")?.addEventListener("input", (e) => {
  const val = e.target.value.trim();
  const clearBtn = document.querySelector(".search-clear");
  const closeBtn = document.querySelector(".search-pill [data-close-sheet]");
  if (clearBtn) clearBtn.toggleAttribute("hidden", val === "");
  if (closeBtn) closeBtn.toggleAttribute("hidden", val !== "");
  if (val) {
    performDictionarySearch(val);
  } else {
    document.querySelector("[data-search-result]")?.setAttribute("hidden", "");
    document.querySelector("[data-search-empty]")?.removeAttribute("hidden");
    document.querySelector("[data-search-suggestions]")?.removeAttribute("hidden");
  }
});

/* clear button */
document.querySelector(".search-clear")?.addEventListener("click", () => {
  const input = document.querySelector(".search-input");
  if (!input) return;
  input.value = "";
  input.dispatchEvent(new Event("input"));
  input.focus();
});

/* suggestion chips — fill input and search */
document.querySelector("[data-search-suggestions]")?.addEventListener("click", (e) => {
  const btn = e.target.closest("button");
  if (!btn) return;
  const word = btn.textContent.trim();
  const input = document.querySelector(".search-input");
  if (!input) return;
  input.value = word;
  input.dispatchEvent(new Event("input"));
});

/* reset search when opening */
if (searchInput) {
  let wasSearchOpen = false;
  const searchObserver = new MutationObserver(() => {
    const isSearchOpen = screen?.classList.contains("search-open");
    /* 只在搜索面板刚打开时重置输入框，而不是每次 class 变化都重置 */
    if (isSearchOpen && !wasSearchOpen) {
      searchInput.value = "";
      searchInput.dispatchEvent(new Event("input"));
    }
    wasSearchOpen = isSearchOpen;
  });
  searchObserver.observe(screen, { attributes: true, attributeFilter: ["class"] });
}

document.querySelectorAll("[data-record-toggle]").forEach((trigger) => {
  trigger.addEventListener("click", () => {
    const isRecording = trigger.classList.toggle("recording");
    const label = trigger.querySelector("span");

    trigger.setAttribute("aria-label", isRecording ? "点击停止录音" : "点击开始录音");
    if (label) {
      label.textContent = isRecording ? "停止" : "开始";
    }
  });
});

document.querySelectorAll("[data-trial-record]").forEach((trigger) => {
  trigger.addEventListener("click", () => {
    const state = trigger.closest("[data-trial]");
    if (!state) return;

    if (state.dataset.trial === "idle") {
      trigger.classList.add("recording");
      const label = trigger.querySelector("span");
      if (label) label.textContent = "正在听...";
      trigger.setAttribute("aria-label", "正在录音");

      setTimeout(() => {
        trigger.classList.remove("recording");
        state.dataset.trial = "done";
        const label2 = trigger.querySelector("span");
        if (label2) label2.textContent = "重新录制";
        trigger.setAttribute("aria-label", "重新录制");
      }, 1800);
    } else {
      state.dataset.trial = "idle";
      const label = trigger.querySelector("span");
      if (label) label.textContent = "按住说一句";
      trigger.setAttribute("aria-label", "按住录一句");
    }
  });
});

document.querySelectorAll("[data-add-to-vocab]").forEach((button) => {
  button.addEventListener("click", () => {
    const result = button.closest("[data-search-result]");
    if (result) {
      const word = result.querySelector("h2")?.textContent?.trim();
      const phonetic = result.querySelector(".search-result-phonetic")?.textContent?.trim();
      
      if (button.classList.contains("added")) {
        // 取消收藏
        if (word && typeof removeFavorite === "function") {
          removeFavorite(word);
        }
        button.classList.remove("added");
        button.textContent = "收藏";
      } else {
        // 添加收藏
        if (word && typeof wordTrack === "function") {
          wordTrack(word, phonetic || "", "lookup", false);
        }
        if (word && typeof addFavorite === "function") {
          addFavorite(word, "word", "lookup");
        }
        button.classList.add("added");
        button.textContent = "已收藏";
      }
    }
  });
});

// 搜索结果发音按钮
document.addEventListener("click", (e) => {
  const btn = e.target.closest(".search-play-btn");
  if (!btn) return;
  
  const text = btn.dataset.text || btn.closest(".search-word-row")?.querySelector("h2")?.textContent;
  if (!text) return;
  
  // 使用Web Speech API播放发音
  if ('speechSynthesis' in window) {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = getSettingsAccent() === "us" ? "en-US" : "en-GB";
    utterance.rate = 0.9;
    window.speechSynthesis.speak(utterance);
  }
});

document
  .querySelectorAll(".vocab-tabs, .vocab-source-tabs, .coach-scenarios, .place-card")
  .forEach((group) => {
    group.addEventListener("click", (event) => {
      const button = event.target.closest("button");

      if (!button || !group.contains(button)) {
        return;
      }

      group.querySelectorAll("button").forEach((item) => {
        item.classList.toggle("active", item === button);
      });
    });
  });

/* ── 水平测试多题轮换 ── */
const quizQuestions = [
  {
    title: '"cat" 是什么意思？',
    level: "Pre-A1",
    options: ["猫", "狗", "鸟", "鱼"],
    correct: 0,
  },
  {
    title: 'I have ___ apple.',
    level: "A1",
    options: ["a", "an", "the", "（不填）"],
    correct: 1,
  },
  {
    title: '<span class="emoji emoji1f50a"></span> 你将听到一段对话：\nA: "Would you like some coffee?"\nB: "___"\n（请选择最合适的回答）',
    level: "A2",
    options: ["Yes, please.", "I'm fine, thanks.", "See you later.", "Nice to meet you."],
    correct: 0,
  },
  {
    title: "She ___ to school every day.",
    level: "A2",
    options: ["go", "goes", "going", "went"],
    correct: 1,
  },
  {
    title: "<span class=\"emoji emoji1f50a\"></span> 你将听到一段对话：两人讨论周末计划。\n问题：What will they do on Saturday?",
    level: "B1",
    options: ["看电影", "爬山", "在家休息", "购物"],
    correct: 1,
  },
  {
    title: "If it ___ tomorrow, we'll stay at home.",
    level: "B1",
    options: ["will rain", "rained", "rains", "raining"],
    correct: 2,
  },
  {
    title: "He's really ___ about his new job — he talks about it all the time.",
    level: "B1",
    options: ["boring", "bored", "excited", "tired"],
    correct: 2,
  },
  {
    title: "By the time we arrived, they ___ dinner.",
    level: "B2",
    options: ["have already had", "had already had", "already have had", "already had"],
    correct: 1,
  },
  {
    title: "Despite ___ tired, she finished the report on time.",
    level: "B2",
    options: ["being", "be", "been", "to be"],
    correct: 0,
  },
  {
    title: "<span class=\"emoji emoji1f50a\"></span> 你将听到一段较长对话。\n问题：What does the speaker imply?",
    level: "B2",
    options: ["他对结果很满意", "他认为还需要改进", "他打算放弃这个项目", "他不在乎结果"],
    correct: 1,
  },
];

const totalQuestions = quizQuestions.length;
let quizIndex = 0;
let quizCorrectCount = 0;

const evalData = {
  "Pre-A1": { level: "A1（零基础）", suggest: "", current: "Pre-A1" },
  "A1":     { level: "A1（入门）",       suggest: "", current: "A1" },
  "A2":     { level: "A2（基础）",       suggest: "", current: "A2" },
  "B1":     { level: "B1（中级）",       suggest: "", current: "B1" },
  "B2":     { level: "B2（中高级）",     suggest: "", current: "B2" },
};

const loadQuizQuestion = (index) => {
  const q = quizQuestions[index];
  if (!q) return;

  const counter = document.getElementById("quiz-counter");
  const levelBadge = document.getElementById("quiz-level");
  const title = document.getElementById("quiz-title");
  const optsContainer = document.getElementById("quiz-opts");
  const bar = document.getElementById("quiz-bar");

  if (counter) counter.innerHTML = `第${index + 1}题&nbsp;&bull;&nbsp;共${totalQuestions}题`;
  if (levelBadge) levelBadge.textContent = `当前级别：${q.level}`;
  if (title) title.textContent = q.title;

  /* 进度条 */
  if (bar) {
    bar.innerHTML = Array.from({ length: totalQuestions }, (_, i) =>
      i <= index ? '<span class="filled"></span>' : "<span></span>"
    ).join("");
  }

  /* 选项 */
  if (optsContainer) {
    const labels = ["A", "B", "C", "D"];
    optsContainer.innerHTML = q.options
      .map(
        (text, i) =>
          `<button class="quiz-opt" type="button"${i === q.correct ? " data-correct" : ""}><span class="quiz-abc">${labels[i]}</span><span class="quiz-text">${text}</span></button>`
      )
      .join("");

    /* 重新绑定点击 */
    optsContainer.querySelectorAll(".quiz-opt").forEach((opt) => {
      opt.addEventListener("click", () => {
        const isCorrect = opt.hasAttribute("data-correct");
        const allOpts = optsContainer.querySelectorAll(".quiz-opt");
        allOpts.forEach((o) => (o.disabled = true));

        if (isCorrect) {
          opt.classList.add("correct");
          quizCorrectCount++;
        } else {
          opt.classList.add("wrong");
          allOpts.forEach((o) => {
            if (o.hasAttribute("data-correct")) o.classList.add("correct");
          });
        }

        quizIndex++;
        if (typeof AppState !== "undefined") {
          AppState.set("quizIndex", quizIndex);
          AppState.set("quizCorrectCount", quizCorrectCount);
        }

        /* 第3题结束后判断：前3题全错 → 提前结束，判定Pre-A1 */
        if (quizIndex === 3 && quizCorrectCount === 0) {
          quizResultLevel = "Pre-A1";
          if (typeof AppState !== "undefined") AppState.set("quizResultLevel", "Pre-A1");
          delay.delay(800).then(() => { updateEvalPage(); setOnboardingStep(AppState.get("onboardingIndex") + 1); });
          return;
        }

        /* 全部题目完成 → 按正确率算等级 */
        if (quizIndex >= quizQuestions.length) {
          const rate = quizCorrectCount / quizQuestions.length;
          if (rate <= 0.2) quizResultLevel = "Pre-A1";
          else if (rate <= 0.4) quizResultLevel = "A1";
          else if (rate <= 0.6) quizResultLevel = "A2";
          else if (rate <= 0.8) quizResultLevel = "B1";
          else quizResultLevel = "B2";

          if (typeof AppState !== "undefined") AppState.set("quizResultLevel", quizResultLevel);
          delay.delay(800).then(() => { updateEvalPage(); setOnboardingStep(AppState.get("onboardingIndex") + 1); });
          return;
        }

        /* 继续下一题 */
        delay.delay(isCorrect ? 500 : 800).then(() => loadQuizQuestion(AppState.get("quizIndex")));
      });
    });
  }
};

/* 根据测试结果更新评价页 */
const updateEvalPage = () => {
  const data = evalData[quizResultLevel] || evalData["Pre-A1"];
  const levelEl = document.getElementById("eval-level");
  const suggestEl = document.getElementById("eval-suggest");
  const stagesEl = document.getElementById("eval-stages");

  if (levelEl) levelEl.textContent = data.level;
  if (suggestEl) suggestEl.textContent = data.suggest;

  if (stagesEl) {
    const stageOrder = ["Pre-A1", "A1", "A2", "B1", "B2"];
    const currentIdx = stageOrder.indexOf(data.current);
    stagesEl.querySelectorAll(".eval-stage").forEach((stage) => {
      const s = stage.dataset.evalStage;
      const idx = stageOrder.indexOf(s);
      stage.classList.remove("current", "done");
      if (idx === currentIdx) {
        stage.classList.add("current");
      } else if (idx < currentIdx) {
        stage.classList.add("done");
      }
    });
  }
};

/* ══════════════════════════════════════════
   级别内容映射 & 全站应用
   ══════════════════════════════════════════ */
const levelContentMap = {
  "Pre-A1": {
    heroLevel: "A1",
    heroDay: "第 1 天",
    heroTitle: "第一课：自我介绍",
    heroDesc: "先听一句，再自然地说出自己的名字",
    heroProgress: 18,
    mapLevel: "A1 破冰期",
    mapStatus: "你正在练习第一组开口句",
    todayTitle: "第一课：自我介绍",
    steps: [
      { title: "听", desc: "听一段初次见面的对话。" },
      { title: "说", desc: "从 my → name → my name → 整句，层层过关。" },
      { title: "写", desc: "把打乱的单词排成 My name is Li Ming." },
      { title: "挑战", desc: "有人问你的名字，自由开口回答。" },
    ],
    practiceRecommend: "先练 /m/ 和 /n/，你的自我介绍会更稳。",
    profileLevelLabel: "当前：新手",
    profileBadge: "新手",
    profileXpPercent: 32,
    profileXpCurrent: 320,
    profileXpMax: 1000,
    profileNextLevel: "学徒",
  },
  A1: {
    heroLevel: "A1",
    heroDay: "第 1 天",
    heroTitle: "日常问候",
    heroDesc: "用英语打招呼，回应 \"How are you?\"",
    heroProgress: 12,
    mapLevel: "A1 入门期",
    mapStatus: "你正在巩固日常基础表达",
    todayTitle: "日常问候",
    steps: [
      { title: "听对话", desc: "听听两个人怎么打招呼。" },
      { title: "跟读对话", desc: "把问候语说自然。" },
      { title: "自己回答", desc: "听到问题，自己说出来。" },
    ],
    practiceRecommend: "练好问候语调，日常交流更自然。",
    profileLevelLabel: "当前：学徒",
    profileBadge: "学徒",
    profileXpPercent: 68,
    profileXpCurrent: 680,
    profileXpMax: 1000,
    profileNextLevel: "口语者",
  },
  A2: {
    heroLevel: "A2",
    heroDay: "第 1 天",
    heroTitle: "咖啡店点单",
    heroDesc: "听懂常见问句，试着自然地回应",
    heroProgress: 10,
    mapLevel: "A2 基础期",
    mapStatus: "你正在搭建日常场景表达",
    todayTitle: "咖啡店点单",
    steps: [
      { title: "听场景", desc: "听一遍咖啡店点单的完整对话。" },
      { title: "跟读关键句", desc: '把 "A cup of coffee, please." 说顺。' },
      { title: "角色扮演", desc: "你来当顾客，完成一次点单。" },
    ],
    practiceRecommend: "咖啡店场景最实用，练熟可以马上用。",
    profileLevelLabel: "当前：口语者",
    profileBadge: "口语者",
    profileXpPercent: 56,
    profileXpCurrent: 450,
    profileXpMax: 800,
    profileNextLevel: "交流者",
  },
  B1: {
    heroLevel: "B1",
    heroDay: "第 1 天",
    heroTitle: "工作沟通",
    heroDesc: "在职场中用英语表达观点和建议",
    heroProgress: 8,
    mapLevel: "B1 中级",
    mapStatus: "你正在提升表达深度和逻辑",
    todayTitle: "工作沟通",
    steps: [
      { title: "听会议", desc: "听一段简短的工作讨论。" },
      { title: "跟读观点", desc: '练习 "I think we should..." 句型。' },
      { title: "表达看法", desc: "听完讨论，说出你的意见。" },
    ],
    practiceRecommend: "职场表达需要逻辑清晰，多练连接词。",
    profileLevelLabel: "当前：交流者",
    profileBadge: "交流者",
    profileXpPercent: 60,
    profileXpCurrent: 720,
    profileXpMax: 1200,
    profileNextLevel: "精通者",
  },
  B2: {
    heroLevel: "B2",
    heroDay: "第 1 天",
    heroTitle: "深度讨论",
    heroDesc: "用英语进行流畅的深度交流",
    heroProgress: 6,
    mapLevel: "B2 中高级",
    mapStatus: "你正在向流利交流迈进",
    todayTitle: "深度讨论",
    steps: [
      { title: "听分析", desc: "听一段观点分析，注意逻辑结构。" },
      { title: "跟读论证", desc: "练习用连接词组织一段论证。" },
      { title: "自由表达", desc: "围绕话题，用英语表达你的立场。" },
    ],
    practiceRecommend: "多练复杂句型和地道短语，提升表达精度。",
    profileLevelLabel: "当前：精通者",
    profileBadge: "精通者",
    profileXpPercent: 90,
    profileXpCurrent: 1800,
    profileXpMax: 2000,
    profileNextLevel: null,
  },
};

const getUserLevel = () => {
  return (typeof window.LearningState !== "undefined" && window.LearningState?.getCurrentCefrStage?.()) || STORE.get(STORE.KEYS.USER_LEVEL) || "Pre-A1";
};

const applyUserLevel = (level) => {
  const c = levelContentMap[level] || levelContentMap["Pre-A1"];
  if (!c) return;

  /* ── 数据层：从 UserState 获取统一状态（无 DOM 依赖） ── */
  const state = UserState.build();

  /* ── 渲染层：将状态应用到 DOM（映射 Flutter build 方法） ── */

  /* 首页 hero */
  const heroLevel = document.getElementById("heroLevel");
  const heroDay = document.getElementById("heroDay");
  const heroTitle = document.getElementById("heroTitle");
  const heroDesc = document.getElementById("heroDesc");
  const heroBar = document.getElementById("heroProgressFill");
  const heroPct = document.getElementById("heroProgressText");

  if (heroLevel) heroLevel.textContent = c.heroLevel;
  if (heroDay) heroDay.textContent = state.streak > 0 ? `第 ${state.streak} 天` : c.heroDay;
  if (heroTitle) heroTitle.textContent = state.theme || c.heroTitle;
  if (heroDesc) heroDesc.textContent = c.heroDesc;

  const progress = state.progress || c.heroProgress;
  if (heroBar) heroBar.style.width = progress + "%";
  if (heroPct) {
    heroPct.textContent = "今日进度 " + progress + "%";
    heroPct.closest(".hero-progress")?.setAttribute("aria-label", "今日进度 " + progress + "%");
  }

  /* ── 学习页 ── */
  const mapLevel = document.getElementById("mapLevel");
  const mapStatus = document.getElementById("mapStatus");
  const todayTitle = document.getElementById("todayTitle");

  if (mapLevel) mapLevel.textContent = c.mapLevel;
  if (mapStatus) mapStatus.textContent = c.mapStatus;
  if (todayTitle) todayTitle.textContent = c.todayTitle;

  /* 课程步骤 */
  c.steps.forEach((step, i) => {
    const el = document.getElementById("step" + (i + 1));
    if (!el) return;
    const h3 = el.querySelector("h3");
    const p = el.querySelector("p");
    if (h3) h3.textContent = step.title;
    if (p) p.textContent = step.desc;
  });

  /* ── 练习页弱项推荐 ── */
  const rec = document.getElementById("practiceRecommend") || document.getElementById("aiBuddyHint");
  const levelWeakRecommendation = getPhonemeWeakRecommendation();
  if (rec) rec.textContent = levelWeakRecommendation ? levelWeakRecommendation.text : c.practiceRecommend;
  if (levelWeakRecommendation) recommendedPhonemes = levelWeakRecommendation.phonemes;

  renderHomeLearningPath(c, state);

  /* ── 个人页 CEFR 阶梯样式（仅阶段视觉标记，不渲染能力成长值） ── */
  /* 个人页能力成长值、等级标签、徽章、进度条统一由 renderProfileViewModel() 渲染，
     此处不再写入，避免与 renderProfileViewModel 产生顺序覆盖依赖。 */
  const ladder = document.getElementById("levelLadder");
  const labels = document.getElementById("levelLabels");
  const cefrOrder = ["Pre-A1", "A1", "A2", "B1", "B2"];
  const currentIdx = cefrOrder.indexOf(level);

  if (ladder) {
    ladder.querySelectorAll(".level-rung").forEach((rung, i) => {
      rung.classList.remove("done", "current");
      if (i < currentIdx) rung.classList.add("done");
      else if (i === currentIdx) rung.classList.add("current");
    });
  }
  if (labels) {
    labels.querySelectorAll("span").forEach((span) => {
      span.classList.toggle("active", span.dataset.cefr === level);
    });
  }
};

/* 重置并加载第一题（仅首次激活时触发） */
const quizStep = document.querySelector('[data-onboarding-step="1"]');
let quizStepWasActive = quizStep?.classList.contains("active") || false;
if (quizStep) {
  const observer = new MutationObserver(() => {
    const nowActive = quizStep.classList.contains("active");
    if (nowActive && !quizStepWasActive) {
      quizIndex = 0;
      quizCorrectCount = 0;
      quizResultLevel = "Pre-A1";
      loadQuizQuestion(0);
    }
    quizStepWasActive = nowActive;
  });
  observer.observe(quizStep, { attributes: true, attributeFilter: ["class"] });
}

if (quizStep?.classList.contains("active")) loadQuizQuestion(0);

const initialPage = window.location.hash.replace("#", "");

showOnboardingIfNeeded();

/* Apply stored user level (after onboarding is complete) */
if (STORE.get(STORE.KEYS.ONBOARDING_COMPLETE) === "true") {
  applyUserLevel(getUserLevel());
}

let bootstrapCurrentRouteCalled = false;
function bootstrapCurrentRoute() {
  if (bootstrapCurrentRouteCalled) return;
  bootstrapCurrentRouteCalled = true;
  const validTarget = resolvePageTarget(window.location.hash, pages);
  switchPage(validTarget, { silent: true });
  if (!window.location.hash) {
    history.replaceState(null, "", "#home");
  }
}

/* ── 阅读器交互 ── */

/* 字号控制
   设置页 → 全局生效
   阅读器内 → 仅对当前文章生效 */
const readerContent = document.getElementById("reader-text");

const getSettingsFontSize = () => {
  const btn = document.querySelector('.small-switch[data-switch="fontsize"] button.active');
  return parseInt(btn?.dataset?.font || "0", 10);
};

/* global: apply settings font size to entire app + reader */
const applyGlobalFontSize = (val) => {
  /* save preference */
  STORE.set(STORE.KEYS.FONT_SIZE, val);

  /* apply to screen (global) */
  if (screen) {
    screen.removeAttribute("data-font-size");
    if (val === -1) screen.setAttribute("data-font-size", "small");
    else if (val === 1) screen.setAttribute("data-font-size", "large");
  }

  /* reader content */
  if (readerContent) {
    readerContent.removeAttribute("data-font-size");
    if (val === -1) readerContent.setAttribute("data-font-size", "small");
    else if (val === 1) readerContent.setAttribute("data-font-size", "large");
  }

  /* sync all fontsize button groups */
  document.querySelectorAll('.small-switch[data-switch="fontsize"] button').forEach((b) => {
    b.classList.toggle("active", parseInt(b.dataset.font, 10) === val);
  });
  /* sync reader page font controls */
  document.querySelectorAll(".font-controls .font-btn").forEach((b) => {
    b.classList.toggle("active", parseInt(b.dataset.font, 10) === val);
  });
};

/* init: restore saved font size on load */
const savedFontSize = parseInt(STORE.get(STORE.KEYS.FONT_SIZE) || "0", 10);
if (savedFontSize !== 0) {
  applyGlobalFontSize(savedFontSize);
} else {
  /* ensure button state matches default */
  document.querySelectorAll('.small-switch[data-switch="fontsize"] button').forEach((b) => {
    b.classList.toggle("active", parseInt(b.dataset.font, 10) === 0);
  });
}

/* ══════════════════════════════════════════
   设置页数据同步
   ══════════════════════════════════════════ */
const defaultSettings = {
  dailyGoal: 15,      /* 每日目标分钟数 */
  accent: "us",       /* 发音偏好 */
  studyReminder: true, /* 学习提醒 */
  reviewReminder: true /* 复习提醒 */
};

function getSettings() {
  try {
    const saved = STORE.getJSON(STORE.KEYS.SETTINGS, defaultSettings);
    return { ...defaultSettings, ...saved };
  } catch {
    return defaultSettings;
  }
}

function saveSettings(key, value) {
  try {
    const settings = getSettings();
    settings[key] = value;
    STORE.setJSON(STORE.KEYS.SETTINGS, settings);
    /* 同步每日目标到独立 key，供首页进度条读取 */
    if (key === "dailyGoal") {
      STORE.set(STORE.KEYS.DAILY_GOAL, String(value));
      updateHomeDailyStats();
    }
  } catch {}
}

function syncSettings() {
  const settings = getSettings();
  
  /* 每日目标 */
  const dailyGoalHints = {
    10: "适合碎片化学习",
    15: "适合轻量坚持",
    30: "适合深度学习"
  };
  document.querySelectorAll(".settings-row .segmented-control button").forEach(btn => {
    const val = parseInt(btn.textContent, 10);
    btn.classList.toggle("active", val === settings.dailyGoal);
  });
  /* 同步每日目标提示文字 */
  const goalHintSpan = document.querySelector(".settings-row .segmented-control")?.closest(".settings-row")?.querySelector("span");
  if (goalHintSpan) {
    goalHintSpan.textContent = dailyGoalHints[settings.dailyGoal] || "适合轻量坚持";
  }
  
  /* 发音偏好 */
  document.querySelectorAll('.small-switch[data-switch="accent"] button').forEach(btn => {
    btn.classList.toggle("active", btn.dataset.accent === settings.accent);
  });
  /* 同步发音偏好描述文字 */
  const accentDesc = document.querySelector('[data-switch="accent"]')?.closest(".settings-row")?.querySelector("span");
  if (accentDesc) {
    accentDesc.textContent = settings.accent === "us" ? "课程与朗读默认使用美音" : "课程与朗读默认使用英音";
  }

  /* 同步会员状态文字 */
  const memberStatusText = document.getElementById("memberStatusText");
  if (memberStatusText) {
    memberStatusText.textContent = getMemberStatusText();
  }
  
  /* 学习提醒 */
  const studyToggle = document.querySelector(".settings-row:nth-child(4) .toggle");
  if (studyToggle) studyToggle.classList.toggle("on", settings.studyReminder);
  
  /* 复习提醒 */
  const reviewToggle = document.querySelector(".settings-row:nth-child(5) .toggle");
  if (reviewToggle) reviewToggle.classList.toggle("on", settings.reviewReminder);
}

/* 设置页事件处理 */
document.querySelector(".page-settings")?.addEventListener("click", (e) => {
  /* 每日目标切换 */
  const goalBtn = e.target.closest(".segmented-control button");
  if (goalBtn) {
    const val = parseInt(goalBtn.textContent, 10);
    const dailyGoalHints = { 10: "适合碎片化学习", 15: "适合轻量坚持", 30: "适合深度学习" };
    saveSettings("dailyGoal", val);
    goalBtn.closest(".segmented-control").querySelectorAll("button").forEach(b => b.classList.remove("active"));
    goalBtn.classList.add("active");
    showToast(`每日目标已设置为 ${val} 分钟`);
    /* 更新提示文字 */
    const hintSpan = goalBtn.closest(".settings-row")?.querySelector("span");
    if (hintSpan) hintSpan.textContent = dailyGoalHints[val] || "适合轻量坚持";
  }
  
  /* 发音偏好切换 */
  const accentBtn = e.target.closest('.small-switch[data-switch="accent"] button');
  if (accentBtn) {
    saveSettings("accent", accentBtn.dataset.accent);
    /* 更新发音偏好描述 */
    const accentDesc = accentBtn.closest(".settings-row")?.querySelector("span");
    if (accentDesc) {
      accentDesc.textContent = accentBtn.dataset.accent === "us" ? "课程与朗读默认使用美音" : "课程与朗读默认使用英音";
    }
  }
  
  /* 学习提醒切换 */
  const studyToggle = e.target.closest(".settings-row:nth-child(4) .toggle");
  if (studyToggle) {
    const isOn = studyToggle.classList.toggle("on");
    saveSettings("studyReminder", isOn);
    showToast(isOn ? "已开启学习提醒" : "已关闭学习提醒");
  }
  
  /* 复习提醒切换 */
  const reviewToggle = e.target.closest(".settings-row:nth-child(5) .toggle");
  if (reviewToggle) {
    const isOn = reviewToggle.classList.toggle("on");
    saveSettings("reviewReminder", isOn);
    showToast(isOn ? "已开启复习提醒" : "已关闭复习提醒");
  }
});

/* 进入设置页时刷新数据 */
pageHooks.settings = {
  onEnter() {
    syncSettings();
  },
};

/* local: reader controls only affect reader content */
const applyReaderFontSize = (val) => {
  if (readerContent) {
    if (val === -1) readerContent.setAttribute("data-font-size", "small");
    else if (val === 1) readerContent.setAttribute("data-font-size", "large");
    else readerContent.removeAttribute("data-font-size");
  }
  document.querySelectorAll(".font-controls .font-btn").forEach((b) => {
    b.classList.toggle("active", parseInt(b.dataset.font, 10) === val);
  });
};

/* reader page font controls — local only */
document.querySelectorAll("[data-font]").forEach((btn) => {
  btn.addEventListener("click", () => {
    if (btn.closest(".small-switch")) return; /* handled by small-switch handler */
    const val = parseInt(btn.dataset.font, 10);
    applyReaderFontSize(val);
  });
});

/* ── 边听边读 ── */
let listenActive = false;
let listenSentences = [];
let listenIdx = 0;

const splitSentences = (text) => {
  const parts = text.match(/[^.!?]+[.!?]+[\s\n]*/g);
  return parts || [text];
};

const highlightSentence = (text) => {
  readerContent?.querySelectorAll(".reading-active").forEach((el) => el.classList.remove("reading-active"));
  if (!text.trim() || !readerContent) return;
  const paras = readerContent.querySelectorAll("p");
  const needle = text.trim().slice(0, 30);
  for (const p of paras) {
    if (p.textContent.includes(needle)) {
      p.classList.add("reading-active");
      p.scrollIntoView({ behavior: "smooth", block: "center" });
      break;
    }
  }
};

const clearReadingHighlight = () => {
  readerContent?.querySelectorAll(".reading-active").forEach((el) => el.classList.remove("reading-active"));
};

const readNextSentence = () => {
  if (!listenActive || listenIdx >= listenSentences.length) {
    listenActive = false;
    const btn = document.querySelector(".listen-toggle");
    if (btn) btn.dataset.listen = "";
    clearReadingHighlight();
    return;
  }
  const sentence = listenSentences[listenIdx];
  highlightSentence(sentence);

  const utter = new SpeechSynthesisUtterance(sentence);
  utter.lang = getSettingsAccent() === "us" ? "en-US" : "en-GB";
  utter.rate = 0.85;
  utter.onend = () => {
    listenIdx++;
    readNextSentence();
  };
  utter.onerror = () => {
    listenIdx++;
    readNextSentence();
  };
  if (typeof speechSynthesis !== "undefined") speechSynthesis.speak(utter);
};

const startListenRead = () => {
  if (!readerContent) return;
  /* collect text only from body paragraphs, skip h1 and byline */
  const paras = readerContent.querySelectorAll("p:not(.reader-byline)");
  const text = Array.from(paras).map((p) => p.textContent).join(" ");
  listenSentences = splitSentences(text);
  listenIdx = 0;
  listenActive = true;
  readNextSentence();
};

const stopListenRead = () => {
  listenActive = false;
  if (typeof speechSynthesis !== "undefined") speechSynthesis.cancel();
  clearReadingHighlight();
  const btn = document.querySelector(".listen-toggle");
  if (btn) btn.dataset.listen = "";
};

document.querySelector(".listen-toggle")?.addEventListener("click", () => {
  const btn = document.querySelector(".listen-toggle");
  if (listenActive) {
    stopListenRead();
  } else {
    if (btn) btn.dataset.listen = "active";
    startListenRead();
  }
});

/* 阅读页筛选面板 */
const readingFilterBtn = document.querySelector("[data-reading-filter]");
const readingFilterOverlay = document.querySelector(".reading-filter-overlay");

const readingFilterBody = document.querySelector("[data-reading-filter-body]");
const readingFilterApplyBtn = document.querySelector("[data-reading-filter-apply]");
const readingFilterBadge = document.querySelector("[data-reading-filter-badge]");
const readingFilterRelax = document.querySelector("[data-reading-filter-relax]");
const readingFilterMigration = document.querySelector("[data-reading-filter-migration]");
let readingFilterAppliedState = null;
let readingFilterDraftState = null;
let readingFilterSuggestionsVisible = false;
let lastReadingViewModel = null;

function getReadingFilterRuntime() {
  return window.ReadingFilterRuntime || null;
}

function getReadingFilterStorageOptions() {
  return { userId: "guest" };
}

function getReadingFilterAppliedState() {
  const runtime = getReadingFilterRuntime();
  if (!runtime) return null;
  if (!readingFilterAppliedState) {
    const loaded = runtime.loadReadingFilterState(getReadingFilterStorageOptions());
    readingFilterAppliedState = loaded.state;
    if (readingFilterMigration) readingFilterMigration.toggleAttribute("hidden", !loaded.migrated);
  }
  return readingFilterAppliedState;
}

function saveReadingFilterAppliedState(state) {
  const runtime = getReadingFilterRuntime();
  readingFilterAppliedState = runtime?.saveReadingFilterState?.(state, getReadingFilterStorageOptions()) || state;
  updateReadingFilterBadge();
}

function resolveReadingFilterUserLevelContext() {
  return getReadingFilterRuntime()?.resolveReadingUserLevelContext?.({}) || { known: false, level: null, source: "unverified_default" };
}

function getReadingFilterCapabilities() {
  return {
    speechSynthesisAvailable: typeof window !== "undefined" && typeof window.speechSynthesis !== "undefined",
    vocabularyHelpAvailable: true,
    comprehensionAvailable: false,
    speakingTaskAvailable: false
  };
}

function getCurrentReadingBaseItems(viewModel) {
  return getReadingSelectionItems(viewModel || lastReadingViewModel || buildReadingViewModel(), currentReadingTab, currentReadingSub);
}

function buildCurrentReadingFilterViewModel(state, viewModel) {
  const runtime = getReadingFilterRuntime();
  const baseItems = getCurrentReadingBaseItems(viewModel);
  if (!runtime) return { resultArticles: baseItems, resultCount: baseItems.length, activeFilterCount: 0, options: {}, appliedState: state };
  return runtime.buildReadingFilterViewModel({
    articles: baseItems,
    userState: window.ReadingUserState?.loadReadingUserState?.() || {},
    state: state || getReadingFilterAppliedState(),
    userLevelContext: resolveReadingFilterUserLevelContext(),
    capabilities: getReadingFilterCapabilities(),
  });
}

function updateReadingFilterBadge() {
  const runtime = getReadingFilterRuntime();
  const count = runtime?.countActiveReadingFilters?.(getReadingFilterAppliedState()) || 0;
  if (!readingFilterBadge) return;
  readingFilterBadge.textContent = String(count);
  readingFilterBadge.toggleAttribute("hidden", count === 0);
}

function renderReadingFilterDrawer() {
  const runtime = getReadingFilterRuntime();
  if (!runtime || !readingFilterBody || !readingFilterDraftState) return;
  const vm = buildCurrentReadingFilterViewModel(readingFilterDraftState, lastReadingViewModel);
  const filters = vm.appliedState.filters;
  readingFilterDraftState = vm.appliedState;
  const section = (key, title, options, multi) => `
    <div class="reading-filter-section" data-filter-group="${key}">
      <span class="reading-filter-label">${title}</span>
      <div class="reading-filter-options reading-filter-options--${key}">
        ${(options || []).map((option) => {
          const active = multi ? filters.supports.includes(option.value) : filters[key] === option.value;
          return `<button type="button" class="${active ? "active" : ""}" data-reading-filter-option="${key}" data-value="${option.value}" ${option.disabled ? "disabled aria-disabled=\"true\"" : ""}>${option.label}</button>`;
        }).join("")}
      </div>
    </div>`;
  readingFilterBody.innerHTML = [
    section("sort", "排序方式", vm.options.sort, false),
    section("fit", "难度等级", vm.options.fit, false),
    section("duration", "阅读时长", (vm.options.duration || []).filter((option) => option.value !== "all"), false),
    section("progress", "阅读进度", (vm.options.progress || []).filter((option) => option.value !== "all"), false),
    section("supports", "学习支持", vm.options.supports, true)
  ].join("");
  if (readingFilterApplyBtn) readingFilterApplyBtn.textContent = vm.resultCount > 0 ? "查看结果" : "查看建议";
  if (readingFilterRelax) {
    const showRelax = readingFilterSuggestionsVisible && vm.resultCount === 0;
    readingFilterRelax.toggleAttribute("hidden", !showRelax);
    readingFilterRelax.innerHTML = showRelax
      ? `<strong>没有找到匹配内容</strong>${vm.relaxationSuggestions.length ? vm.relaxationSuggestions.map((item, index) => `<button type="button" data-reading-relax-index="${index}">${item.label}可查看 ${item.resultCount} 篇</button>`).join("") : ""}<button type="button" data-reading-relax-reset>重置全部筛选</button>`
      : "";
  }
}

function openReadingFilterDrawer() {
  const runtime = getReadingFilterRuntime();
  if (!runtime) return;
  readingFilterDraftState = runtime.cloneReadingFilterDraftState(getReadingFilterAppliedState());
  readingFilterSuggestionsVisible = false;
  renderReadingFilterDrawer();
  readingFilterOverlay?.removeAttribute("hidden");
  readingFilterBtn?.setAttribute("aria-expanded", "true");
  readingFilterOverlay?.querySelector(".reading-filter-close")?.focus?.({ preventScroll: true });
}

function closeReadingFilterDrawer() {
  readingFilterDraftState = null;
  readingFilterSuggestionsVisible = false;
  readingFilterOverlay?.setAttribute("hidden", "");
  readingFilterBtn?.setAttribute("aria-expanded", "false");
  readingFilterBtn?.focus?.({ preventScroll: true });
}

readingFilterBtn?.addEventListener("click", openReadingFilterDrawer);

readingFilterOverlay?.addEventListener("click", (e) => {
  const runtime = getReadingFilterRuntime();
  if (!runtime) return;
  if (e.target === readingFilterOverlay || e.target.closest(".reading-filter-close")) {
    closeReadingFilterDrawer();
    return;
  }
  if (e.target.closest("[data-reading-filter-reset]")) {
    readingFilterDraftState = runtime.resetReadingFilterDraftState(getReadingFilterAppliedState());
    readingFilterSuggestionsVisible = false;
    renderReadingFilterDrawer();
    return;
  }
  if (e.target.closest("[data-reading-relax-reset]")) {
    readingFilterDraftState = runtime.createDefaultReadingFilterState();
    readingFilterSuggestionsVisible = false;
    renderReadingFilterDrawer();
    return;
  }
  const relaxBtn = e.target.closest("[data-reading-relax-index]");
  if (relaxBtn) {
    const vm = buildCurrentReadingFilterViewModel(readingFilterDraftState, lastReadingViewModel);
    readingFilterDraftState = runtime.applyReadingRelaxationSuggestionToDraft(readingFilterDraftState, vm.relaxationSuggestions[Number(relaxBtn.dataset.readingRelaxIndex)]);
    readingFilterSuggestionsVisible = false;
    renderReadingFilterDrawer();
    return;
  }
  if (e.target.closest("[data-reading-filter-apply]")) {
    const vm = buildCurrentReadingFilterViewModel(readingFilterDraftState, lastReadingViewModel);
    if (vm.resultCount === 0 && !readingFilterSuggestionsVisible) {
      readingFilterSuggestionsVisible = true;
      renderReadingFilterDrawer();
      return;
    }
    saveReadingFilterAppliedState(readingFilterDraftState);
    renderReadingSelection(lastReadingViewModel || buildReadingViewModel());
    closeReadingFilterDrawer();
    return;
  }
  const option = e.target.closest("[data-reading-filter-option]");
  if (!option || option.disabled || !readingFilterDraftState) return;
  const group = option.dataset.readingFilterOption;
  const value = option.dataset.value;
  readingFilterDraftState = runtime.applyReadingFilterDraftOption(readingFilterDraftState, group, value);
  readingFilterSuggestionsVisible = false;
  renderReadingFilterDrawer();
});

document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && readingFilterOverlay && !readingFilterOverlay.hasAttribute("hidden")) {
    closeReadingFilterDrawer();
  }
});

/* 阅读导航：下拉 + 二级胶囊 + 推荐引擎 */
const readingNavBar = document.querySelector(".reading-nav-bar");
const articleListContainer = document.getElementById("articleListContainer");
let articleList = null;

function getArticleList() {
  return document.getElementById("articleListContainer") || document.querySelector(".article-list");
}

let currentReadingTab = "recommend";
let currentReadingSub = "today";
let readingSelectionReady = false;

function getReadingSelectionItems(viewModel, channel, subcategory) {
  const sourceItems = Array.isArray(viewModel?.articleCards) ? viewModel.articleCards.slice() : [];
  if (channel === "recommend") {
    if (subcategory !== "today") return [];
    const context = window.LearningContextLinker?.buildCurrentLearningContext?.();
    const recommended = window.LearningContextLinker?.getReadingRecommendations?.(sourceItems, context);
    return Array.isArray(recommended) && recommended.length > 0
      ? recommended.slice()
      : sourceItems.filter((item) => item.level === "A1");
  }
  if (!subcategory || subcategory === "all") return sourceItems;
  return sourceItems.filter((item) => item.category === subcategory);
}

function renderReadingSelection(viewModel) {
  if (!readingSelectionReady) return;
  const currentViewModel = viewModel || buildReadingViewModel();
  lastReadingViewModel = currentViewModel;
  const container = getArticleList();
  if (!container) return;
  const filterViewModel = buildCurrentReadingFilterViewModel(getReadingFilterAppliedState(), currentViewModel);
  if (filterViewModel?.appliedState && JSON.stringify(filterViewModel.appliedState) !== JSON.stringify(getReadingFilterAppliedState())) {
    saveReadingFilterAppliedState(filterViewModel.appliedState);
  }
  const items = filterViewModel?.resultArticles || getReadingSelectionItems(currentViewModel, currentReadingTab, currentReadingSub);
  const isEmpty = items.length === 0;
  renderArticleCards(container, items);
  updateReadingFilterBadge();
  container.toggleAttribute("hidden", isEmpty);
  const emptyState = document.querySelector(".reading-empty");
  emptyState?.toggleAttribute("hidden", !isEmpty);
}

function switchReadingTab(tab) {
  currentReadingTab = tab;
  const toggleLabel = readingNavBar?.querySelector("[data-rn-label]");
  const menuItems = readingNavBar?.querySelectorAll(".rn-dropdown-item");
  menuItems?.forEach(item => item.classList.remove("active"));
  const activeItem = readingNavBar?.querySelector(`[data-rn="${tab}"]`);
  activeItem?.classList.add("active");
  if (toggleLabel) toggleLabel.textContent = activeItem?.textContent?.trim() || tab;
  readingNavBar?.querySelector(".rn-dropdown")?.classList.remove("open");
  readingNavBar?.querySelector("[data-rn-menu]")?.setAttribute("hidden", "");
  const subRow = readingNavBar?.querySelector(".rn-sub-scroll");
  if (!subRow) return;
  subRow.innerHTML = "";
  // 推荐、资讯次级选项等分居中
  subRow.classList.remove("center-two");
  if (tab === "recommend" || tab === "news") {
    subRow.classList.add("center-two");
  }
  const tpl = document.querySelector(`[data-rn-subs="${tab}"]`);
  if (tpl) {
    subRow.appendChild(tpl.content.cloneNode(true));
    const first = subRow.querySelector(".rn-sub:first-child");
    if (first) {
      first.classList.add("active");
      currentReadingSub = first.dataset.sub || "";
      renderReadingSelection();
    }
  } else {
    currentReadingSub = "";
    renderReadingSelection();
  }
}

readingNavBar?.querySelector(".rn-dropdown-toggle")?.addEventListener("click", () => {
  const dropdown = readingNavBar.querySelector(".rn-dropdown");
  const menu = readingNavBar.querySelector("[data-rn-menu]");
  if (!menu?.hasAttribute("hidden")) { dropdown?.classList.remove("open"); menu?.setAttribute("hidden", ""); }
  else { dropdown?.classList.add("open"); menu?.removeAttribute("hidden"); }
});

readingNavBar?.querySelector("[data-rn-menu]")?.addEventListener("click", (e) => {
  const btn = e.target.closest("button[data-rn]");
  if (!btn) return;
  switchReadingTab(btn.dataset.rn);
});

document.addEventListener("click", (e) => {
  if (!e.target.closest(".rn-dropdown")) {
    readingNavBar?.querySelector(".rn-dropdown")?.classList.remove("open");
    readingNavBar?.querySelector("[data-rn-menu]")?.setAttribute("hidden", "");
  }
});

readingNavBar?.querySelector(".rn-sub-scroll")?.addEventListener("click", (e) => {
  const btn = e.target.closest("button[data-sub]");
  if (!btn) return;
  const row = readingNavBar.querySelector(".rn-sub-scroll");
  row?.querySelectorAll(".rn-sub").forEach(b => b.classList.remove("active"));
  btn.classList.add("active");
  currentReadingSub = btn.dataset.sub || "";
  renderReadingSelection();
});

switchReadingTab("recommend");

/* 设置页 — 账号链接点击（底部面板） */
const settingsSheet = document.getElementById("settingsSheet");
const settingsSheetBody = document.getElementById("settingsSheetBody");

const settingsSheetContent = {
  abilityGrowth: {
    title: "能力成长值",
    get body() {
      const viewModel = buildProfileViewModel();
      const level = viewModel?.profileHeader?.level || "-";
      const current = Number(viewModel?.levelDisplay?.xpCurrent || 0);
      const maximum = Number(viewModel?.levelDisplay?.xpMax || 0);
      return `<p>能力成长值根据你完成的课程、练习、阅读和口语表现综合计算，用来反映近期英语能力的稳定提升。</p><p>该数值仅作为成长参考，不直接决定课程解锁或阶段挑战资格。</p><p><strong>当前成长值：</strong>${current} / ${maximum}</p><p><strong>当前阶段：</strong>${level}</p>`;
    },
  },
  membership: {
    title: "会员状态",
    get body() { return getMemberDetailBody(); },
  },
  feedback: {
    title: "意见反馈",
    body: `<p>我们很在乎你的建议。</p>
<p>你可以通过以下方式联系我们：</p>
<p>· 应用内：点击首页右上角客服入口<br>· 邮件：<strong>feedback@yikeshuo.app</strong><br>· 微信群：搜索「亦可说用户群」</p>
<p>每条反馈都会在 48 小时内由真人阅读并回复。</p>`,
  },
  terms: {
    title: "用户协议",
    body: `<p>更新日期：2025 年 3 月 1 日</p>
<p>使用亦可说即表示你同意以下条款：</p>
<p>· 内容仅供个人学习使用<br>· 录音数据仅用于发音分析，不上传至第三方<br>· 订阅服务可随时在 App Store 取消<br>· 7 天体验期内可申请全额退款</p>
<p>完整条款可在应用商店页面查看。</p>`,
  },
  privacy: {
    title: "隐私政策",
    body: `<p>你的隐私对我们很重要。</p>
<p><strong>我们收集什么：</strong><br>· 学习进度与跟读录音（仅存于本地）<br>· 账号信息（手机号或邮箱）</p>
<p><strong>我们不做什么：</strong><br>· 不会出售或分享你的数据<br>· 不会在未经授权下分析你的语音<br>· 不会向第三方透露你的学习记录</p>
<p>你可以在设置中随时删除所有数据。</p>`,
  },
};

const showSettingsSheet = (key) => {
  const content = settingsSheetContent[key];
  if (!content || !settingsSheet || !settingsSheetBody) return;
  settingsSheetBody.innerHTML = `<h2>${content.title}</h2>${content.body}`;
  settingsSheet.removeAttribute("hidden");
};

const hideSettingsSheet = () => {
  settingsSheet?.setAttribute("hidden", "");
};

settingsSheet?.addEventListener("click", (e) => {
  if (e.target === settingsSheet || e.target.classList.contains("settings-sheet-close")) {
    hideSettingsSheet();
  }
});

document.getElementById("profileAbilityInfoButton")?.addEventListener("click", () => {
  showSettingsSheet("abilityGrowth");
});

/* 点击 settings-link 条目（仅"查看/进入"按钮触发） */
document.querySelectorAll(".settings-link[data-link] em").forEach((em) => {
  em.addEventListener("click", (e) => {
    e.stopPropagation();
    const link = em.closest(".settings-link");
    const key = link?.dataset.link;
    if (!key || key === "version") return;
    showSettingsSheet(key);
  });
});

/* 趣味训练新卡片点击事件 */
document.querySelector("[data-target='situation-speak']")?.addEventListener("click", () => {
  doSwitchPage("situation-speak");
});
document.querySelector("[data-target='expression-pass']")?.addEventListener("click", () => {
  doSwitchPage("expression-pass");
});
document.querySelector("[data-target='accent-challenge']")?.addEventListener("click", () => {
  doSwitchPage("accent-challenge");
});

/* 场景训练 — 筛选 */
const scenarioFilterBtn = document.querySelector("[data-scenario-filter]");
const scenarioFilterChips = document.querySelector(".scenario-filter-chips");
const scenarioList = document.querySelector(".scenario-list");
const sceneChips = document.querySelector(".scene-chips");

/* chip → coach scene name mapping */
const chipSceneMap = {
  "今日推荐": "今日推荐",
  "咖啡店": "今日推荐",
  "机场": "机场问路",
  "购物": "购物结账",
};

/* helper: navigate to coach and switch to a specific scene */
const navigateToCoachScene = (sceneName, displayLabel) => {
  currentCoachScene = sceneName;
  const data = coachScenes[sceneName];
  /* set header and card immediately to avoid flash of old content */
  const headerH1 = document.querySelector(".page-coach .sub-nav h1");
  if (headerH1 && displayLabel) headerH1.textContent = displayLabel;
  if (data) {
    const sceneCard = document.querySelector(".coach-scene");
    if (sceneCard) {
      sceneCard.querySelector("h1").textContent = data.title;
      sceneCard.querySelector("span").textContent = data.duration;
      const p = sceneCard.querySelector("p");
      if (p) p.textContent = sceneName;
    }
    /* reset chat opener immediately to avoid flash of old text */
    if (chatPanel) {
      chatPanel.querySelectorAll(".bubble, .fluency, .coach-note").forEach((b) => b.remove());
      const loading = document.createElement("div");
      loading.className = "bubble ai";
      loading.textContent = data.opener || "Hi, what would you like today?";
      chatPanel.appendChild(loading);
      chatPanel.removeAttribute("hidden");
      scrollChatToBottom();
    }
    document.querySelector(".coach-summary")?.setAttribute("hidden", "");
    document.querySelector(".coach-end")?.setAttribute("hidden", "");
    document.querySelector(".coach-controls")?.removeAttribute("hidden");
  }
  switchPage("coach");
  setTimeout(() => applyCoachScene(displayLabel), 180);
};

const applyCoachScene = (displayLabel) => {
  const data = coachScenes[currentCoachScene];
  if (!data) return;
  /* update sub-nav header */
  const headerH1 = document.querySelector(".page-coach .sub-nav h1");
  if (headerH1) headerH1.textContent = displayLabel || data.label || currentCoachScene;
  /* update scene card */
  const sceneCard = document.querySelector(".coach-scene");
  if (sceneCard) {
    sceneCard.querySelector("h1").textContent = data.title;
    sceneCard.querySelector("span").textContent = data.duration;
    const p = sceneCard.querySelector("p");
    if (p) p.textContent = currentCoachScene;
  }
  /* reset chat */
  const chatPanel = document.querySelector(".chat-panel");
  if (chatPanel) {
    chatPanel.querySelectorAll(".bubble, .fluency, .coach-note").forEach((b) => b.remove());
    const loading = document.createElement("div");
    loading.className = "bubble ai";
    loading.textContent = data.opener || "Hi, what would you like today?";
    chatPanel.appendChild(loading);
    scrollChatToBottom();
  }
  /* reset UI state */
  document.querySelector(".coach-summary")?.setAttribute("hidden", "");
  document.querySelector(".coach-end")?.setAttribute("hidden", "");
  document.querySelector(".coach-controls")?.removeAttribute("hidden");
  chatPanel?.removeAttribute("hidden");
};

scenarioFilterBtn?.addEventListener("click", () => {
  const showing = scenarioFilterChips?.toggleAttribute("hidden");
  scenarioFilterBtn.textContent = showing ? "收起" : "筛选";
});

scenarioFilterChips?.addEventListener("click", (e) => {
  const btn = e.target.closest("button");
  if (!btn) return;
  scenarioFilterChips.querySelectorAll("button").forEach((b) => b.classList.remove("active"));
  btn.classList.add("active");

  const filter = btn.dataset.filter;
  scenarioList?.classList.remove("filtered-free", "filtered-member");
  if (filter === "free") scenarioList?.classList.add("filtered-free");
  if (filter === "member") scenarioList?.classList.add("filtered-member");
});

/* 场景快选 chips — 点击导航到 coach 并切换场景 */
sceneChips?.addEventListener("click", (e) => {
  const btn = e.target.closest("button");
  if (!btn) return;

  /* update active */
  sceneChips.querySelectorAll("button").forEach((b) => b.classList.remove("active"));
  btn.classList.add("active");

  const label = btn.textContent.trim();
  const sceneName = chipSceneMap[label];
  if (!sceneName) return;

  navigateToCoachScene(sceneName, label);
});

/* 场景训练 — 点击卡片导航到 coach 并切换场景 */
scenarioList?.addEventListener("click", (e) => {
  const article = e.target.closest("article");
  if (!article) return;

  /* locked scenario → shake + toast; prevent navigation */
  if (article.hasAttribute("data-locked")) {
    e.stopPropagation();
    e.preventDefault();
    article.classList.add("scenario-locked");
    const level = article.dataset.level || "A2";
    const em = article.querySelector("em");
    em.textContent = `${level} 会员解锁`;
    setTimeout(() => { em.textContent = "🔒 锁定"; }, 1500);
    /* show bottom toast (merged from duplicate handler) */
    showToast("升级会员解锁全部场景");
    return;
  }

  const scene = article.dataset.scene;
  if (!scene) return;

  /* global [data-target] handler navigates to coach.
     after navigation, switch to the matching scene */
  navigateToCoachScene(scene);
});

/* ── 继续阅读卡片：记住最近阅读的文章 ── */
const lastReadArticle = { title: "", progress: 0 };

function buildReadingViewModel() {
  const runtime = window.ReadingRuntimeWiring;
  let viewModel = runtime?.getReadingPageViewModel?.() || null;
  if (!viewModel) {
    viewModel = {
      pageName: "reading",
      source: "display_fallback",
      fallbackUsed: true,
      frameworkState: window.ReadingModuleFramework?.getCurrentReadingModuleFrameworkState?.() || null,
      categories: [],
      levels: [],
      articleCards: READER_ARTICLES.map((item, index) => ({
        ...item,
        description: item.desc,
        category: item.cat,
        categoryLabel: item.sub,
        vocabulary: item.vocab || [],
        isRead: !!item.read,
        isFavorite: false,
        progress: 0,
        detailTarget: "reader",
        source: "display_fallback",
        originalIndex: index,
      })),
      dictionaryBoundary: { longPressEnabled: true, source: "mock_dictionary_fallback", realDictionaryApiConnected: false },
    };
  }

  const wordStore = STORE.getJSON(STORE.KEYS.WORDS, {});
  const knownWords = new Set(Object.keys(wordStore).map((word) => word.toLowerCase()));
  const storedFavorites = STORE.getJSON(STORE.KEYS.FAVORITES, []);
  const favoriteKeys = new Set(storedFavorites.filter((item) => item.category === "article").flatMap((item) => [item.term, item.source, item.articleId]).filter(Boolean));

  viewModel.articleCards = (viewModel.articleCards || []).map((item, index) => {
    const vocabulary = item.vocabulary || item.vocab || [];
    const progress = Number(item.progressPercent ?? item.progress ?? 0);
    return {
      ...item,
      description: item.description || item.desc || "",
      category: item.category || item.cat || "all",
      categoryLabel: item.categoryLabel || item.sub || "",
      vocabulary,
      newWordCount: vocabulary.filter((word) => !knownWords.has(String(word).toLowerCase())).length,
      readMinutes: calcReadingTime(item.wordCount || 0),
      progress,
      isRead: !!item.isRead || !!item.read || progress >= 100,
      isFavorite: !!item.isFavorite || favoriteKeys.has(item.id) || favoriteKeys.has(item.title),
      detailTarget: "reader",
      originalIndex: Number(item.originalIndex ?? index),
    };
  });

  viewModel.continueReading = viewModel.continueReading || null;
  const readingRuntime = window.RuntimeProgressSummary?.buildProgressSummary?.() || {};
  viewModel.summary = {
    progressPercent: Number(readingRuntime.todayReadingProgressPercent || 0),
    newWordCount: Number(readingRuntime.todayNewWords || 0),
    readingMinutes: Number(readingRuntime.readingMinutes || 0),
    favoriteCount: viewModel.articleCards.filter((item) => item.isFavorite).length,
  };
  return viewModel;
}

function renderReadingViewModel(viewModel) {
  if (!viewModel) return;
  const container = getArticleList();
  if (container) {
    renderReadingSelection(viewModel);
    articleList = container;
  }
  const continueItem = viewModel.continueReading;
  const title = document.querySelector(".continue-reading .cr-body h2");
  const progress = document.querySelector(".continue-reading .cr-progress");
  if (title) title.textContent = continueItem ? continueItem.title : (viewModel.recommendedReading?.title || "推荐阅读");
  if (progress) progress.textContent = continueItem ? `读到 ${Number(continueItem.progress || 0)}%` : "推荐阅读";
  const crLabel = document.querySelector(".continue-reading .cr-label");
  if (crLabel) crLabel.textContent = continueItem ? "继续阅读" : "开始阅读";

  const progressStat = document.getElementById("readingStatProgress");
  const newWordsStat = document.getElementById("readingStatNewWords");
  const timeStat = document.getElementById("readingStatTime");
  if (progressStat) progressStat.textContent = viewModel.summary.progressPercent + "%";
  if (newWordsStat) newWordsStat.textContent = viewModel.summary.newWordCount;
  if (timeStat) timeStat.textContent = viewModel.summary.readingMinutes + "m";

  const readLaterSection = document.querySelector(".quiet-list[aria-label='稍后阅读']");
  const readLaterIds = window.ReadingUserState?.loadReadingUserState?.().readLaterIds || [];
  const readLaterItems = readLaterIds.map((id) => (viewModel.articleCards || []).find((item) => item.id === id)).filter(Boolean);
  if (readLaterSection) {
    readLaterSection.toggleAttribute("hidden", readLaterItems.length === 0);
    readLaterSection.querySelectorAll("article").forEach((item) => item.remove());
    readLaterItems.forEach((item) => {
      const row = document.createElement("article");
      row.innerHTML = `<strong>${item.title}</strong><span>${item.level} · ${item.categoryLabel} · ${item.readMinutes || calcReadingTime(item.wordCount)} 分钟</span>`;
      readLaterSection.appendChild(row);
    });
  }
}



const updateContinueReading = () => {
  const titleEl = document.querySelector(".continue-reading .cr-body h2");
  const progressEl = document.querySelector(".continue-reading .cr-progress");
  if (titleEl) titleEl.textContent = lastReadArticle.title;
  if (progressEl) progressEl.textContent = `读到 ${lastReadArticle.progress}%`;
  const labelEl = document.querySelector(".continue-reading .cr-label");
  if (labelEl) labelEl.textContent = "继续阅读";
};

/* 更新阅读统计面板（进度、新词、预计时长） */
function updateReadingStats() {
  const summary = window.RuntimeProgressSummary?.buildProgressSummary?.() || {};
  const progress = summary.todayReadingProgressPercent || 0;
  const totalNewWords = summary.todayNewWords || 0;
  const totalTime = summary.readingMinutes || 0;

  const progressEl = document.getElementById("readingStatProgress");
  const newWordsEl = document.getElementById("readingStatNewWords");
  const timeEl = document.getElementById("readingStatTime");
  if (progressEl) progressEl.textContent = progress + "%";
  if (newWordsEl) newWordsEl.textContent = totalNewWords;
  if (timeEl) timeEl.textContent = totalTime + "m";
}

/* 点击文章卡片 → 记住标题、进度、章节 */
document.querySelector(".page-reading")?.addEventListener("click", (e) => {
  const card = e.target.closest(".article-card");
  if (!card) return;
  const articleId = card.dataset.articleId || "";
  window.LearningContextLinker?.recordActivity?.("article_read", { articleId });
  const articleIdx = parseInt(card.dataset.articleIndex || "0", 10);
  const h2 = card.querySelector("h2");
  if (h2) {
    lastReadArticle.title = h2.textContent;
    const userState = window.ReadingUserState?.loadReadingUserState?.() || {};
    lastReadArticle.progress = Number(userState.articles?.[articleId]?.progressPercent || 0);
    // 按 articleId 匹配，fallback 到 index
    const chIdx = readerChapters.findIndex(c => c.id === articleId);
    const idx = chIdx >= 0 ? chIdx : articleIdx;
    if (idx >= 0 && idx < readerChapters.length) {
      currentChapter = idx;

      // 动态渲染的卡片没有绑定 data-target 导航，需手动跳转
      switchPage("reader");

      /* ── 加载文章内容 ──────────────────────────────
         TODO（接入真实数据时替换这里）：
         const article = await fetchArticle(readerChapters[chIdx].id);
         readerContent.innerHTML = renderArticleHTML(article);

         目前 prototype 阶段：从 readerChapters[].html 取静态内容
      ── */
      openReadingArticle(readerChapters[idx].id);
    }
  }
});

/* 阅读进度条 + 点击显隐顶部/底部栏 */
const readerPage = document.querySelector(".page-reader");
const readerProgressSpan = document.querySelector(".reader-progress span");
const aaBtn = document.getElementById("readerAaBtn");
const aaPanel = document.getElementById("readerAaPanel");
let readerUiHideTimer = null;
const getReaderScrollTarget = () => readerContent || readerPage;

/* 初始化阅读进度条 */
const initReaderProgress = () => {
  if (!readerPage || !readerProgressSpan) return;
  const scrollTarget = getReaderScrollTarget();
  const h = scrollTarget.scrollHeight - scrollTarget.clientHeight;
  if (h > 0) {
    readerProgressSpan.style.width = Math.min(100, (scrollTarget.scrollTop / h) * 100) + "%";
  }
};

const showReaderUI = () => {
  readerPage?.classList.add("reader-ui-visible");
  clearTimeout(readerUiHideTimer);
};

const hideReaderUI = () => {
  readerPage?.classList.remove("reader-ui-visible");
};
const positionReaderAaPanel = () => {
  if (!readerPage || !aaPanel) return;
  const topBar = readerPage.querySelector(".reader-top-bar");
  const pageRect = readerPage.getBoundingClientRect();
  const topBarRect = topBar?.getBoundingClientRect();
  const viewportOffset = topBarRect ? topBarRect.bottom - pageRect.top + 8 : 58;
  aaPanel.style.setProperty("--reader-aa-top", `${viewportOffset}px`);
};

if (readerPage) {
  const showReaderUiFromCenterTap = (e) => {
    if (e.target.closest("button, a, .word, #readerAaPanel, #longpress-menu, .highlight-menu, #readerTocOverlay")) return;
    const selectionText = window.getSelection?.().toString().trim();
    if (selectionText) return;

    const pageRect = readerPage.getBoundingClientRect();
    const y = e.clientY - pageRect.top;
    const middleTop = pageRect.height * 0.28;
    const middleBottom = pageRect.height * 0.72;
    if (y >= middleTop && y <= middleBottom) {
      if (readerPage.classList.contains("reader-ui-visible")) hideReaderUI();
      else showReaderUI();
    }
  };
  readerPage.addEventListener("click", showReaderUiFromCenterTap);

  getReaderScrollTarget()?.addEventListener("scroll", () => {
    hideReaderUI();
    aaPanel?.setAttribute("hidden", "");
    const scrollTarget = getReaderScrollTarget();
    const h = scrollTarget.scrollHeight - scrollTarget.clientHeight;
    if (h > 0 && readerProgressSpan) {
      readerProgressSpan.style.width = Math.min(100, (scrollTarget.scrollTop / h) * 100) + "%";
    }
  }, { passive: true });
}

/* ── Aa 面板交互 ── */
aaBtn?.addEventListener("click", () => {
  aaPanel?.toggleAttribute("hidden");
  if (!aaPanel?.hidden) positionReaderAaPanel();
  showReaderUI();
});
document.addEventListener("click", (e) => {
  if (aaPanel && !aaPanel.hidden && !e.target.closest("#readerAaBtn") && !e.target.closest("#readerAaPanel"))
    aaPanel.setAttribute("hidden", "");
  
  /* 书籍目录 - 全局监听，支持底部按钮和Aa面板 */
  const tocBtn = e.target.closest("button[data-action='toc']");
  if (tocBtn) {
    aaPanel?.setAttribute("hidden", "");
    showReaderTOC();
  }
});
aaPanel?.addEventListener("click", (e) => {
  const fb = e.target.closest("button[data-font]");
  if (fb) {
    aaPanel.querySelectorAll("[data-font]").forEach(b => b.classList.remove("active")); fb.classList.add("active");
    const sizes = { "-1": "small", "0": "normal", "1": "large", "2": "xlarge" };
    readerContent?.removeAttribute("data-font-size");
    if (fb.dataset.font !== "0") readerContent?.setAttribute("data-font-size", sizes[fb.dataset.font] || "normal");
    return;
  }
  const lb = e.target.closest("button[data-lh]");
  if (lb) {
    aaPanel.querySelectorAll("[data-lh]").forEach(b => b.classList.remove("active")); lb.classList.add("active");
    const heights = { compact: "22px", normal: "27px", relaxed: "34px" };
    readerContent?.querySelectorAll("p").forEach(p => p.style.lineHeight = heights[lb.dataset.lh] || "27px");
    return;
  }
  const tb = e.target.closest("button[data-reader-theme]");
  if (tb) {
    aaPanel.querySelectorAll("[data-reader-theme]").forEach(b => b.classList.remove("active")); tb.classList.add("active");
    readerPage?.removeAttribute("data-reader-theme");
    if (tb.dataset.readerTheme !== "light") readerPage?.setAttribute("data-reader-theme", tb.dataset.readerTheme);
    /* 同步切换 phone 外壳和 screen 容器背景，避免边缘留白透出浅色 */
    const phone = document.querySelector(".phone");
    const screen = document.querySelector(".screen");
    const darkBg = "#1a1a2e";
    const sepiaBg = "#f4ecd8";
    if (phone) {
      if (tb.dataset.readerTheme === "dark") phone.style.background = darkBg;
      else if (tb.dataset.readerTheme === "sepia") phone.style.background = sepiaBg;
      else phone.style.background = "";
    }
    if (screen) {
      if (tb.dataset.readerTheme === "dark") { screen.style.background = darkBg; }
      else if (tb.dataset.readerTheme === "sepia") { screen.style.background = sepiaBg; }
      else { screen.style.background = ""; }
    }
    return;
  }
  /* 翻书效果切换 */
  const effectBtn = e.target.closest("button[data-page-effect]");
  if (effectBtn) {
    aaPanel.querySelectorAll("[data-page-effect]").forEach(b => b.classList.remove("active"));
    effectBtn.classList.add("active");
    readerPage?.setAttribute("data-page-effect", effectBtn.dataset.pageEffect);
    return;
  }
});

/* ── 翻书效果交互 ── */
let touchStartX = 0;
let touchEndX = 0;

if (readerPage) {
  readerPage.addEventListener("touchstart", (e) => {
    touchStartX = e.touches[0].clientX;
  }, { passive: true });

  readerPage.addEventListener("touchend", (e) => {
    touchEndX = e.changedTouches[0].clientX;
    handleSwipe();
  }, { passive: true });
}

function handleSwipe() {
  const effect = readerPage?.getAttribute("data-page-effect") || "scroll";
  const swipeThreshold = 50;
  const diff = touchStartX - touchEndX;

  if (Math.abs(diff) < swipeThreshold) return;

  if (effect === "simulation") {
    const content = readerPage?.querySelector(".reader-content");
    if (!content) return;

    if (diff > 0) {
      // 左滑，翻到下一页
      content.classList.add("flip-right");
      setTimeout(() => {
        content.classList.remove("flip-right");
        if (currentChapter < readerChapters.length - 1) openReadingArticle(readerChapters[currentChapter + 1].id);
      }, 600);
    } else {
      // 右滑，翻到上一页
      content.classList.add("flip-left");
      setTimeout(() => {
        content.classList.remove("flip-left");
        if (currentChapter > 0) openReadingArticle(readerChapters[currentChapter - 1].id);
      }, 600);
    }
  } else if (effect === "slide") {
    if (diff > 0 && currentChapter < readerChapters.length - 1) openReadingArticle(readerChapters[currentChapter + 1].id);
    else if (diff < 0 && currentChapter > 0) openReadingArticle(readerChapters[currentChapter - 1].id);
  }
}

/* ── 书籍目录面板 ── */
function showReaderTOC() {
  let tocOverlay = document.getElementById("readerTocOverlay");
  if (!tocOverlay) {
    tocOverlay = document.createElement("div");
    tocOverlay.id = "readerTocOverlay";
    tocOverlay.innerHTML = `
      <div class="toc-panel">
        <header class="toc-header">
          <h2>书籍目录</h2>
          <button type="button" class="toc-close" aria-label="关闭目录">×</button>
        </header>
        <ul class="toc-list"></ul>
      </div>
    `;
    document.querySelector(".screen").appendChild(tocOverlay);

    tocOverlay.querySelector(".toc-close").addEventListener("click", hideReaderTOC);
    tocOverlay.addEventListener("click", (e) => {
      if (e.target === tocOverlay) hideReaderTOC();
    });
  }

  const tocList = tocOverlay.querySelector(".toc-list");
  tocList.innerHTML = readerChapters.map((ch, i) => `
    <li class="toc-item ${i === currentChapter ? 'active' : ''}" data-chapter="${i}">
      <span class="toc-num">${i + 1}</span>
      <span class="toc-title">${ch.title}</span>
    </li>
  `).join("");

  tocList.querySelectorAll(".toc-item").forEach(item => {
    item.addEventListener("click", () => {
      openReadingArticle(readerChapters[parseInt(item.dataset.chapter)].id);
      hideReaderTOC();
    });
  });

  tocOverlay.hidden = false;
}

function hideReaderTOC() {
  document.getElementById("readerTocOverlay")?.setAttribute("hidden", "");
}

/* ── Mock 文章数据（prototype 占位，接入 API 后删除） ── */
const MOCK_ARTICLES = {
  article_001: `<h1>A cup of coffee, please</h1><p class="reader-byline">A1 · 日常对话</p><p>It's a busy Monday morning. <span class="word">Anna</span> walks into a small coffee shop near her office. The shop is warm and smells of fresh coffee.</p><p>A <span class="word">barista</span> behind the counter smiles at her. <span class="word">Several</span> people are already waiting in line.</p><p>"Good morning! What can I get for you today?" the barista asks.</p><p>Anna looks at the menu above the counter. There are so many choices. She feels a little <span class="word">nervous</span> — she's still learning English and sometimes struggles to find the right words.</p><p>"I'd like a cup of coffee, please," she says slowly, trying to <span class="word">pronounce</span> each word clearly.</p><p>"Sure! What size — small, medium, or large?"</p><p>"Medium, please. With a little milk."</p><p>"Anything else? A <span class="word">croissant</span>, maybe? They're fresh out of the oven."</p><p>Anna smiles. "Yes, that sounds great. One croissant, please."</p><p>The barista writes her name on the cup and says, "That'll be $5.50. Your coffee will be ready in just a <span class="word">moment</span>."</p><p>Anna pays and steps aside to wait. She feels a small sense of <span class="word">achievement</span>. Ordering coffee in English wasn't as hard as she thought.</p><p>A few minutes later, the barista calls out, "<span class="word">Anna</span>, medium coffee with milk!" She takes her coffee and croissant, finds a quiet corner, and sits down.</p><p>She takes a sip. The coffee is perfect — not too strong, not too <span class="word">bitter</span>. She opens her notebook and writes down a few new words she learned today: barista, croissant, pronounce.</p><p>As she leaves, the barista waves. "Have a great day, Anna! See you tomorrow!" Anna waves back. She's already looking forward to her next visit — and her next English <span class="word">conversation</span>.</p>`,
  article_002: `<h1>Good morning, neighbor!</h1><p class="reader-byline">A1 · 邻里问候</p><p>It is eight o'clock in the morning. Tom opens his front door. His neighbor, Mrs. Green, is watering her flowers.</p><p>"Good morning, Mrs. Green!" says Tom.</p><p>"Oh, good morning, Tom! Beautiful day, isn't it?" says Mrs. Green.</p><p>"Yes, it is! Are you going to the market today?" asks Tom.</p><p>"Yes, I am. Do you need anything?" replies Mrs. Green.</p><p>"That would be great! Can you get me some apples?" says Tom.</p><p>"Sure! See you later, Tom!" waves Mrs. Green.</p>`,
  article_003: `<h1>Where is the station?</h1><p class="reader-byline">A2 · 问路对话</p><p>Tom is standing on the street. He looks confused. He needs to go to the train station. He sees a police officer.</p><p>"Excuse me, sir. Where is the train station?" asks Tom.</p><p>"Go straight ahead. Turn left at the traffic light. Then walk for five minutes. It's on your right," says the officer.</p><p>"Thank you very much!" says Tom.</p><p>"You're welcome. Have a nice day!" replies the officer.</p><p>Tom walks straight ahead. He turns left at the traffic light. After five minutes, he sees the train station. He is happy.</p>`,
  article_004: `<h1>At the airport</h1><p class="reader-byline">A2 · 旅行对话</p><p>Lisa arrives at the <span class="word">airport</span> early in the morning. She is going to New York for a business trip. She looks for the <span class="word">checkin</span> counter.</p><p>"Good morning. May I see your <span class="word">passport</span>, please?" asks the staff at the counter.</p><p>"Yes, here it is," says Lisa, handing over her passport.</p><p>"Do you have any <span class="word">luggage</span> to check in?"</p><p>"Just one suitcase," Lisa replies.</p><p>"Your <span class="word">boarding</span> pass is ready. Gate 23, <span class="word">departure</span> at 10:30. Please go through <span class="word">security</span> now."</p><p>Lisa walks to the security check. The <span class="word">terminal</span> is busy with travelers. She takes off her jacket and puts her bag on the belt. After passing through security, she finds her gate and waits for the <span class="word">announcement</span>.</p>`,
  article_005: `<h1>A small dinner</h1><p class="reader-byline">A1 · 美食对话</p><p>Emma <span class="word">invites</span> her friend Sarah for <span class="word">dinner</span> at her apartment. She wants to cook a special meal. She looks at the <span class="word">recipe</span> book her mother gave her.</p><p>"I need to buy some <span class="word">ingredients</span>," Emma says to herself. She goes to the supermarket and buys chicken, vegetables, and rice. The <span class="word">flavor</span> of fresh herbs fills her kitchen.</p><p>"This is <span class="word">delicious</span>!" says Sarah when she tastes the food. "What's the secret?" Emma smiles. "Just fresh ingredients and a little patience." They talk about the <span class="word">taste</span> of different dishes. Emma feels proud of her <span class="word">prepare</span> skills.</p>`,
  article_006: `<h1>Ordering at a restaurant</h1><p class="reader-byline">A2 · 美食对话</p><p>Jack and Mary go to a nice <span class="word">restaurant</span> for dinner. A <span class="word">waiter</span> greets them at the door and shows them to their table. He gives them the <span class="word">menu</span>.</p><p>"Good evening. Are you ready to <span class="word">order</span>?" asks the waiter.</p><p>"I'd like the salad as an <span class="word">appetizer</span>, and the grilled fish for the <span class="word">maincourse</span>," says Jack.</p><p>"I'll have the soup and the steak, please," says Mary.</p><p>"Excellent choices. Would you like any <span class="word">dessert</span>?"</p><p>"Maybe later. Can we have the <span class="word">bill</span> too?" asks Jack.</p><p>The waiter smiles. "I can <span class="word">recommend</span> the chocolate cake — it's our chef's specialty."</p>`,
  article_007: `<h1>Spring Festival morning</h1><p class="reader-byline">A2 · 文化故事</p><p>It's the morning of the Spring <span class="word">Festival</span>. Li Wei wakes up early. The <span class="word">spring</span> air is cold but the house is warm. His grandmother is already in the kitchen making <span class="word">dumpling</span>s.</p><p>"Come help me put up the <span class="word">couplet</span>s," says his father. Li Wei takes the red paper with golden characters. It's a <span class="word">tradition</span> that brings good luck.</p><p>Later, the whole family sits together to <span class="word">celebrate</span>. They eat dumplings, share stories, and give <span class="word">blessing</span>s to each other. "This is my favorite <span class="word">custom</span>," says Li Wei's little sister. "I love the red envelopes!"</p>`,
  article_008: `<h1>The old library</h1><p class="reader-byline">B1 · 文化故事</p><p>In the heart of the city stands an old <span class="word">library</span>. It was built over a <span class="word">century</span> ago. The <span class="word">ancient</span> wooden shelves hold thousands of books, each one a <span class="word">treasure</span> of <span class="word">knowledge</span>.</p><p>Sarah visits the library every Saturday. She loves the <span class="word">silence</span>. The smell of old paper and leather fills the air. The <span class="word">architecture</span> is beautiful — tall windows that let in golden light, marble floors that echo with footsteps.</p><p>She finds a book on <span class="word">literature</span>. A <span class="word">scholar</span> wrote it in 1920. The <span class="word">wisdom</span> in these pages has survived wars and time. "We must <span class="word">preserve</span> this place," she thinks. The old <span class="word">manuscript</span>s are fading, but the stories are eternal.</p>`,
  article_009: `<h1>My first day at work</h1><p class="reader-byline">A2 · 职场故事</p><p>Today is Michael's first day at his new <span class="word">office</span>. He feels nervous but excited. His <span class="word">manager</span> greets him at the front desk.</p><p>"Welcome to the team! Let me <span class="word">introduce</span> you to everyone," says the manager. They walk through the <span class="word">department</span>. Michael meets his <span class="word">colleague</span>s one by one.</p><p>"This is your desk. We have a team <span class="word">meeting</span> at 10 AM," says the manager. Michael checks his <span class="word">schedule</span>. The first <span class="word">task</span> is to read the project documents. He also has a <span class="word">training</span> session in the afternoon.</p><p>At the end of the day, Michael feels tired but happy. He is looking forward to tomorrow.</p>`,
  article_010: `<h1>Writing an email</h1><p class="reader-byline">B1 · 职场写作</p><p>Writing a professional <span class="word">email</span> in English can be tricky. Let's learn the basics. First, the <span class="word">subject</span> line should be clear and short. Then, start with a polite <span class="word">greeting</span>.</p><p>"Dear Mr. Smith," or "Hi Sarah," depending on how <span class="word">formal</span> the situation is. If you don't know the person well, use "Dear". For colleagues, "Hi" is more <span class="word">informal</span>.</p><p>After your message, close with "Best <span class="word">regards</span>," or "Sincerely,". If you <span class="word">attached</span> a file, mention it in the email. Don't forget to <span class="word">reply</span> to all emails within 24 hours. And never <span class="word">forward</span> private messages without permission.</p>`,
  article_011: `<h1>AI starts writing novels</h1><p class="reader-byline">A2 · 科技新闻</p><p><span class="word">Artificial</span> <span class="word">intelligence</span> is changing the world of literature. A new AI system can now write complete <span class="word">novel</span>s. The <span class="word">technology</span> uses deep learning to understand plot, character, and style.</p><p>Some people worry that AI will replace human <span class="word">author</span>s. Others say AI is just a tool that helps writers be more <span class="word">creative</span>. The AI doesn't have emotions or life experience — it can only <span class="word">generate</span> text based on patterns it learned.</p><p>One publisher said, "We see AI as a partner, not a replacement. <span class="word">Fiction</span> still needs the human heart."</p>`,
  article_012: `<h1>World's tallest garden opens</h1><p class="reader-byline">B1 · 新闻</p><p>The world's <span class="word">tallest</span> <span class="word">garden</span> has opened in <span class="word">dubai</span>, located on the 80th floor of a <span class="word">skyscraper</span>. The garden features over 200 species of plants from around the world, all thriving in a special <span class="word">environment</span> controlled by modern technology.</p><p>The <span class="word">architecture</span> of the garden is stunning. Glass walls offer panoramic views of the city. Solar panels provide energy, making it a <span class="word">sustainable</span> project. <span class="word">urban</span> planners from around the world are visiting to study this green miracle.</p><p>"This is the future of city living," said the lead architect. "Nature and buildings can coexist."</p>`,
  article_013: `<h1>The Little Prince (ch.1)</h1><p class="reader-byline">A1 · 文学</p><p>Once when I was six years old, I saw a picture in a book about the forest. It was a picture of a snake eating an animal. The book said, "Snakes eat the whole animal." So I drew a picture of a snake eating an elephant.</p><p>I showed my picture to the <span class="word">adult</span>s and asked if they were scared. They said, "Why would we be scared of a hat?" It was not a hat — it was a snake! The <span class="word">adult</span>s never understand anything by themselves. So I became a <span class="word">pilot</span> instead of an artist.</p><p>I flew planes all over the world. One day, my plane broke in the <span class="word">desert</span>. While I was fixing it, a little voice said, "Please, draw me a <span class="word">sheep</span>." It was the little <span class="word">prince</span>. He lived on a tiny <span class="word">planet</span> with a beautiful <span class="word">rose</span>. He had so much <span class="word">imagination</span>.</p>`,
  article_014: `<h1>Charlotte's Web (excerpt)</h1><p class="reader-byline">A2 · 文学</p><p>The <span class="word">barn</span> was very large. It smelled of hay and animals. Wilbur the <span class="word">piglet</span> lived in the lower part of the barn. He was a small, pink pig with a curly tail. He was very lonely.</p><p>One day, a voice came from above. "Do you want a <span class="word">friend</span>?" Wilbur looked up. There, in the corner, was a grey <span class="word">spider</span>. She was weaving a beautiful <span class="word">web</span>.</p><p>"My name is Charlotte," said the <span class="word">spider</span>. "I live on this <span class="word">farm</span> too." From that day, Wilbur and Charlotte became the best of friends. Their <span class="word">friendship</span> was a small <span class="word">miracle</span> in the busy <span class="word">barnyard</span>.</p>`,
  article_015: `<h1>Born a Crime (extract)</h1><p class="reader-byline">B1 · 传记</p><p>Trevor Noah was born in South Africa during <span class="word">apartheid</span>. His very existence was a <span class="word">crime</span> — his mother was black and his father was white. Mixed-race relationships were illegal at the time.</p><p>In his <span class="word">memoir</span>, Trevor writes about growing up with his mother's fierce love and sharp <span class="word">humor</span>. They lived in <span class="word">poverty</span>, but his mother always found a way to survive. She taught him to question <span class="word">race</span>, <span class="word">identity</span>, and the world around him.</p><p>"We don't choose our <span class="word">culture</span>," his mother said. "But we can choose how we live in it." Through laughter and <span class="word">struggle</span>, Trevor learned that his <span class="word">biography</span> was not just his own — it was a story of a nation changing.</p>`,
  article_016: `<h1>Sapiens (preview)</h1><p class="reader-byline">B2 · 科技</p><p>About 70,000 years ago, <span class="word">Sapiens</span> were just one of several human <span class="word">species</span> on Earth. Today, we are the only ones left. What happened? Yuval Noah Harari begins his exploration of human history with this question.</p><p>The first great <span class="word">revolution</span> was the <span class="word">cognitive</span> one — the moment when humans began to think in new ways, to create stories, myths, and shared beliefs. This ability to cooperate flexibly in large groups set us apart from other animals.</p><p>Then came the <span class="word">agriculture</span> <span class="word">revolution</span>. Humans settled down, grew crops, and built the first <span class="word">civilization</span>s. <span class="word">Empire</span>s rose and fell. <span class="word">Religion</span>s spread across continents. The <span class="word">scientific</span> revolution changed everything again.</p><p>Harari asks: "We have become <span class="word">global</span> masters of <span class="word">economics</span> and <span class="word">prehistory</span> — but are we any happier than our hunter-gatherer ancestors?" This book is a journey through <span class="word">anthropology</span> and human nature itself.</p>`,
};

/* ── 文章加载函数（接入真实 API 时替换函数体） ── */
function loadArticleContent(articleId) {
  return Promise.resolve(window.ReadingContentRegistry?.getReadingArticleById?.(articleId)?.body || "<p>文章加载失败</p>");
}

/* ── 文章数据源（方便 Flutter 生成代码时直接迁移） ── */
const READER_ARTICLES = [
  { id:"article_001", title:"A cup of coffee, please",  desc:"在咖啡店点单，听懂常见问句，并试着自然回应。", level:"A1", cat:"daily",    cover:"cafe",    sub:"日常",  vocab:["anna","barista","several","nervous","pronounce","croissant","moment","achievement","bitter","conversation"], wordCount:180, read:false },
  { id:"article_002", title:"Good morning, neighbor!",  desc:"早上遇到邻居，用英语打招呼、聊几句天气。",     level:"A1", cat:"daily",    cover:"home",    sub:"日常",  vocab:["neighbor","watering","market","beautiful","straight","reply"], wordCount:95, read:false },
  { id:"article_003", title:"Where is the station?",    desc:"用简单句问路，理解方向词和地点表达。",         level:"A1", cat:"travel",   cover:"street",  sub:"旅行",  vocab:["station","confused","traffic","officer","straight","ahead","direction"], wordCount:110, read:false },
  { id:"article_004", title:"At the airport",           desc:"在机场办理登机、托运行李，听懂广播通知。",     level:"A2", cat:"travel",   cover:"cafe",    sub:"旅行",  vocab:["airport","checkin","luggage","boarding","departure","passport","security","terminal","counter","announcement"], wordCount:200, read:false },
  { id:"article_005", title:"A small dinner",           desc:"邀请朋友来家里吃饭，聊食材、做法和口味。",     level:"A1", cat:"food",     cover:"home",    sub:"美食",  vocab:["dinner","invite","recipe","ingredient","taste","delicious","flavor","prepare"], wordCount:150, read:false },
  { id:"article_006", title:"Ordering at a restaurant", desc:"在西餐厅看菜单、点前菜主菜、礼貌地提需求。",   level:"A2", cat:"food",     cover:"street",  sub:"美食",  vocab:["restaurant","menu","appetizer","maincourse","waiter","order","dessert","bill","recommend"], wordCount:170, read:false },
  { id:"article_007", title:"Spring Festival morning",  desc:"用英语介绍中国新年习俗，贴春联、包饺子、拜年。", level:"A2", cat:"culture",  cover:"cafe",    sub:"文化",  vocab:["festival","spring","tradition","couplet","dumpling","celebrate","custom","blessing"], wordCount:160, read:false },
  { id:"article_008", title:"The old library",          desc:"一座百年图书馆的故事，感受文字与时光的交汇。",   level:"B1", cat:"culture",  cover:"home",    sub:"文化",  vocab:["library","century","ancient","knowledge","literature","treasure","silence","wisdom","manuscript","scholar","architecture","preserve"], wordCount:220, read:false },
  { id:"article_009", title:"My first day at work",     desc:"入职第一天，认识同事、听懂办公室日常用语。",     level:"A2", cat:"work",     cover:"street",  sub:"职场",  vocab:["colleague","manager","office","meeting","introduce","department","schedule","task","training"], wordCount:180, read:false },
  { id:"article_010", title:"Writing an email",         desc:"学习英文邮件的开头结尾、礼貌用语和常见格式。",   level:"B1", cat:"work",     cover:"cafe",    sub:"职场",  vocab:["email","subject","greeting","regards","attached","forward","formal","informal","reply"], wordCount:140, read:false },
  { id:"article_011", title:"AI starts writing novels", desc:"一篇关于人工智能写作的短篇新闻，了解科技英语表达。",level:"A2", cat:"today",    cover:"street",  sub:"资讯",  vocab:["artificial","intelligence","novel","technology","author","generate","creative","fiction"], wordCount:120, read:false },
  { id:"article_012", title:"World's tallest garden opens", desc:"一座空中花园在迪拜开放，适合积累环保与建筑词汇。",level:"B1", cat:"week",     cover:"cafe",    sub:"资讯",  vocab:["garden","tallest","dubai","environment","architecture","sustainable","skyscraper","urban"], wordCount:150, read:false },
  { id:"article_013", title:"The Little Prince (ch.1)", desc:"小王子第一章英文简写版，适合 A1 入门阅读。",     level:"A1", cat:"literature",cover:"home",    sub:"文学",  vocab:["prince","planet","sheep","rose","desert","pilot","adult","imagination"], wordCount:100, read:false },
  { id:"article_014", title:"Charlotte's Web (excerpt)",desc:"经典儿童文学英文节选，温暖治愈的农场故事。",     level:"A2", cat:"travelogue",cover:"street",  sub:"游记",  vocab:["spider","web","farm","barn","piglet","friendship","miracle","barnyard"], wordCount:160, read:false },
  { id:"article_015", title:"Born a Crime (extract)",   desc:"Trevor Noah 自传精选段落，幽默且充满文化碰撞。", level:"B1", cat:"biography",cover:"cafe",    sub:"传记",  vocab:["biography","crime","apartheid","identity","humor","culture","memoir","struggle","poverty","race"], wordCount:200, read:false },
  { id:"article_016", title:"Sapiens (preview)",        desc:"《人类简史》英文版预览，练习学术类英文阅读。",   level:"B2", cat:"tech",     cover:"home",    sub:"科技",  vocab:["sapiens","evolution","revolution","cognitive","agriculture","species","civilization","empire","religion","scientific","economics","prehistory","anthropology","global"], wordCount:260, read:false },
];

window.ReadingContentRegistry?.registerPrototypeReadingArticles?.(READER_ARTICLES, MOCK_ARTICLES);
const READING_ARTICLES = window.ReadingContentRegistry?.getAllReadingArticles?.() || READER_ARTICLES;

/* 章节导航（与 READER_ARTICLES 保持一致） */
const readerChapters = READING_ARTICLES.map(a => ({ id: a.id, title: a.title, level: a.level, tag: a.categoryLabel }));
let currentChapter = 0;

/* ── 动态渲染文章卡片 ── */
const WORDS_PER_MINUTE = 200; // 英语学习者阅读速度

function getArticleNewWordCount(article) {
  const wordStore = STORE.getJSON(STORE.KEYS.WORDS, {});
  const knownWords = new Set(Object.keys(wordStore).map(w => w.toLowerCase()));
  return article.vocab.filter(w => !knownWords.has(w.toLowerCase())).length;
}

function calcReadingTime(wordCount) {
  return Math.max(1, Math.round(wordCount / WORDS_PER_MINUTE));
}

function renderArticleCards(container, articles = READING_ARTICLES) {
  if (!container) return;
  const wordStore = STORE.getJSON(STORE.KEYS.WORDS, {});
  const knownWords = new Set(Object.keys(wordStore).map(w => w.toLowerCase()));

  container.innerHTML = articles.map((a, i) => {
    const vocabulary = a.vocabulary || a.vocab || [];
    const newWordCount = a.newWordCount ?? vocabulary.filter(w => !knownWords.has(String(w).toLowerCase())).length;
    const readTime = a.readMinutes ?? calcReadingTime(a.wordCount);
    const isRead = a.isRead ?? a.read;
    const categoryLabel = typeof a.categoryLabel === "string" ? a.categoryLabel.trim() : "";
    return `
      <article class="article-card${isRead ? ' read' : ''}" data-target="reader" data-cat="${a.category || a.cat || ""}" data-article-id="${a.id}" data-article-index="${i}">
        <div class="article-cover cover-${a.cover}" aria-hidden="true">
          <span class="cover-${a.cover === 'cafe' ? 'cup' : a.cover === 'home' ? 'lamp' : 'road'}"></span>
          <span class="cover-${a.cover === 'cafe' ? 'window' : a.cover === 'home' ? 'book' : 'sign'}"></span>
        </div>
        <div class="article-copy">
          <div class="article-tags">
            <span>${a.level}</span>
            ${categoryLabel ? `<span>${categoryLabel}</span>` : ""}
          </div>
          <h2>${a.title}</h2>
          <p>${a.description || a.desc}</p>
          <div class="article-meta">
            <span>${isRead ? '已读' : readTime + ' 分钟'}</span>
            <span>${newWordCount} 个生词</span>
          </div>
        </div>
        ${isRead ? '<span class="read-check">✓</span>' : ''}
      </article>`;
  }).join("");

  // 更新 articleList 引用到新生成的内容
  return container.querySelectorAll(".article-card");
}

// 刷新单篇文章卡片（某篇文章读完/词汇变化后调用）
function refreshArticleCard(articleId) {
  const article = READING_ARTICLES.find(a => a.id === articleId);
  if (!article) return;
  const card = document.querySelector(`.article-card[data-article-id="${articleId}"]`);
  if (!card) return;
  const wordStore = STORE.getJSON(STORE.KEYS.WORDS, {});
  const knownWords = new Set(Object.keys(wordStore).map(w => w.toLowerCase()));
  const newWordCount = article.vocab.filter(w => !knownWords.has(w.toLowerCase())).length;
  const readTime = calcReadingTime(article.wordCount);
  const meta = card.querySelector(".article-meta");
  if (meta) {
    meta.innerHTML = `<span>${article.read ? '已读' : readTime + ' 分钟'}</span><span>${newWordCount} 个生词</span></span>`;
  }
  if (article.read) {
    card.classList.add("read");
    if (!card.querySelector(".read-check")) {
      card.insertAdjacentHTML("beforeend", '<span class="read-check">✓</span>');
    }
  }
}

function updateChapterNav() {
  const label = document.getElementById("chapterLabel");
  const prev = document.getElementById("prevChapterBtn");
  const next = document.getElementById("nextChapterBtn");
  // label 现在是目录按钮，不再更新文本内容
  if (prev) prev.disabled = currentChapter === 0;
  if (next) next.disabled = currentChapter === readerChapters.length - 1;
}
function updateReaderHeaderTitle() {
  const hs = document.querySelector(".page-reader .sub-nav strong");
  if (hs) hs.textContent = readerChapters[currentChapter]?.title || "";
}

function getPersistedTodayReadingSeconds() {
  try {
    const ledger = window.LearningActivityLedger;
    if (!ledger || typeof ledger.getSummary !== "function") return 0;
    const summary = ledger.getSummary({ persistedOnly: true }) || {};
    return Math.max(0, Number(summary.todayReadingSeconds || 0));
  } catch (e) {
    return 0;
  }
}

function syncReadingSecondsToUserState(articleId, seconds) {
  const elapsedSeconds = Math.max(0, Math.round(Number(seconds || 0)));
  if (!articleId || elapsedSeconds <= 0) return 0;
  try {
    const stateApi = window.ReadingUserState;
    if (!stateApi || typeof stateApi.recordReadingSeconds !== "function" || typeof stateApi.saveReadingUserState !== "function") return 0;
    const nextState = stateApi.recordReadingSeconds({
      state: stateApi.loadReadingUserState?.() || {},
      articleId,
      seconds: elapsedSeconds,
      timestamp: new Date().toISOString()
    });
    stateApi.saveReadingUserState(nextState);
    return elapsedSeconds;
  } catch (e) {
    return 0;
  }
}

function stopReadingActivityAndSync(articleId, options = {}) {
  const before = getPersistedTodayReadingSeconds();
  let targetArticleId = articleId || "";
  try {
    const ledger = window.LearningActivityLedger;
    const current = ledger && typeof ledger.getCurrentSession === "function" ? ledger.getCurrentSession() : null;
    if (!targetArticleId && current && current.type === "reading") targetArticleId = current.targetId || "";
    if (ledger && typeof ledger.stopActivity === "function") {
      ledger.stopActivity({ completed: !!options.completed });
    }
  } catch (e) {}
  const after = getPersistedTodayReadingSeconds();
  const syncedSeconds = syncReadingSecondsToUserState(targetArticleId, Math.max(0, after - before));
  if (syncedSeconds > 0) {
    try { updateReadingStats(); } catch (e) {}
  }
  return syncedSeconds;
}

function openReadingArticle(articleId) {
  const index = readerChapters.findIndex((chapter) => chapter.id === articleId);
  if (index < 0) return;
  const previousId = readerChapters[currentChapter]?.id;
  /* 同文章重复打开：只 markInteraction，不停止也不启动新 session */
  var isSameArticle = previousId && previousId === articleId;
  if (isSameArticle) {
    try {
      var ledger0 = window.LearningActivityLedger;
      var current0 = ledger0 && typeof ledger0.getCurrentSession === "function" ? ledger0.getCurrentSession() : null;
      if (current0 && current0.type === "reading" && current0.targetId === articleId) {
        if (ledger0 && typeof ledger0.markInteraction === "function") {
          ledger0.markInteraction();
        }
        /* 仍执行必要的 UI 渲染，但 sessionId 保持不变 */
        const article0 = window.ReadingContentRegistry?.getReadingArticleById?.(articleId);
        if (article0 && readerContent) {
          readerContent.innerHTML = article0.body;
          readerContent.scrollTop = 0;
          updateChapterNav();
          updateReaderHeaderTitle();
          initReaderProgress();
        }
        return;
      }
    } catch (e) {}
  }
  if (previousId && readerContent) {
    const max = Math.max(1, readerContent.scrollHeight - readerContent.clientHeight);
    const currentProgress = Math.round(Math.min(100, (readerContent.scrollTop / max) * 100));
    const stateApi = window.ReadingUserState;
    if (stateApi) stateApi.saveReadingUserState(stateApi.recordReadingProgress({ state: stateApi.loadReadingUserState(), articleId: previousId, progressPercent: currentProgress, timestamp: new Date().toISOString() }));
  }
  /* 切换文章时停止上一个 Ledger session，保留累计时间 */
  if (previousId && previousId !== articleId) {
    stopReadingActivityAndSync(previousId, { completed: false });
  }
  currentChapter = index;
  const article = window.ReadingContentRegistry?.getReadingArticleById?.(articleId);
  if (!article || !readerContent) return;
  readerContent.innerHTML = article.body;
  readerContent.scrollTop = 0;
  updateChapterNav();
  updateReaderHeaderTitle();
  const state = window.ReadingUserState?.loadReadingUserState?.() || {};
  const progress = Number(state.articles?.[articleId]?.progressPercent || 0);
  setTimeout(() => {
    const max = Math.max(0, readerContent.scrollHeight - readerContent.clientHeight);
    readerContent.scrollTop = max * (progress / 100);
    initReaderProgress();
  }, 0);
  /* 进入新文章时启动 Ledger reading session，记录真实活跃时间 */
  try {
    var ledger2 = window.LearningActivityLedger;
    if (ledger2 && typeof ledger2.startActivity === "function") {
      ledger2.startActivity({
        type: "reading",
        targetId: articleId
      });
    }
  } catch (e) {}
}
document.getElementById("prevChapterBtn")?.addEventListener("click", () => {
  if (currentChapter > 0) openReadingArticle(readerChapters[currentChapter - 1].id);
});
document.getElementById("nextChapterBtn")?.addEventListener("click", () => {
  if (currentChapter < readerChapters.length - 1) openReadingArticle(readerChapters[currentChapter + 1].id);
});
updateChapterNav();

/* 单词长按 / 选中菜单 → 已迁移至 data/reader-enhance.js 的统一 highlight-menu */

/* ════════════════════════════════════════════
   阅读器阅读理解测验 (reader quiz)
   ════════════════════════════════════════════ */
const readerQuizData = [
  {
    q: "Anna 在咖啡店点了什么？",
    options: ["一杯茶加糖", "一杯咖啡加一点牛奶", "一杯橙汁", "一瓶水"],
    correct: 1,
  },
  {
    q: "Anna 付了多少钱？",
    options: ["$4.50", "$6.50", "$5.50", "$3.50"],
    correct: 2,
  },
  {
    q: "点完单后 Anna 感觉怎么样？",
    options: ["很困惑", "很失望", "有点累", "一种小小的成就感"],
    correct: 3,
  },
];

let readerQuizIndex = 0;
let readerQuizCorrect = 0;

const renderQuizQuestion = () => {
  const q = readerQuizData[readerQuizIndex];
  if (!q) return;

  const qEl = document.getElementById("quizQuestion");
  const optsEl = document.getElementById("quizOptions");
  const counter = document.getElementById("quizCounter");

  if (counter) counter.textContent = `第 ${readerQuizIndex + 1} / ${readerQuizData.length} 题`;
  if (qEl) qEl.textContent = q.q;

  if (optsEl) {
    const labels = ["A", "B", "C", "D"];
    optsEl.innerHTML = q.options
      .map((text, i) =>
        `<button class="quiz-option" type="button" data-qid="${i}"><span style="font-weight:700;margin-right:8px;color:var(--moss-500);">${labels[i]}</span>${text}</button>`
      )
      .join("");
  }
};

const startQuiz = () => {
  readerQuizIndex = 0;
  readerQuizCorrect = 0;
  document.getElementById("quizPrompt")?.setAttribute("hidden", "");
  document.getElementById("quizActive")?.removeAttribute("hidden");
  document.getElementById("quizResult")?.setAttribute("hidden", "");
  renderQuizQuestion();
};

const skipQuiz = () => {
  document.getElementById("quizPrompt")?.setAttribute("hidden", "");
  document.getElementById("quizActive")?.setAttribute("hidden", "");
  document.getElementById("quizResult")?.setAttribute("hidden", "");
};

const finishQuiz = () => {
  document.getElementById("quizActive")?.setAttribute("hidden", "");
  const res = document.getElementById("quizResult");
  if (!res) return;
  res.removeAttribute("hidden");

  const icon = document.getElementById("quizResultIcon");
  const score = document.getElementById("quizResultScore");
  const text = document.getElementById("quizResultText");

  const acc = Math.round((readerQuizCorrect / readerQuizData.length) * 100);
  if (icon) icon.textContent = acc === 100 ? "🌟" : acc >= 66 ? "👍" : "💪";
  if (score) score.textContent = `${readerQuizCorrect} / ${readerQuizData.length} 正确`;
  if (text) text.textContent = acc === 100 ? "全对！你读得很仔细。" : acc >= 66 ? "做得不错，继续加油！" : "再读一遍文章，下次一定能答对。";
};

document.getElementById("quizStartBtn")?.addEventListener("click", startQuiz);
document.getElementById("quizSkipBtn")?.addEventListener("click", skipQuiz);
document.getElementById("quizRetryBtn")?.addEventListener("click", startQuiz);

document.getElementById("quizOptions")?.addEventListener("click", (e) => {
  const btn = e.target.closest(".quiz-option");
  if (!btn || btn.disabled) return;

  const chosen = parseInt(btn.dataset.qid, 10);
  const q = readerQuizData[readerQuizIndex];
  const allBtns = document.querySelectorAll("#quizOptions .quiz-option");
  allBtns.forEach((b) => (b.disabled = true));

  if (chosen === q.correct) {
    btn.classList.add("correct");
    readerQuizCorrect++;
  } else {
    btn.classList.add("wrong");
    allBtns[q.correct].classList.add("correct");
  }

  setTimeout(() => {
    if (readerQuizIndex < readerQuizData.length - 1) {
      readerQuizIndex++;
      renderQuizQuestion();
    } else {
      finishQuiz();
    }
  }, 900);
});

/* ── 会员购买页 pricing 切换 ── */
document.querySelectorAll(".pricing-option").forEach((opt) => {
  opt.addEventListener("click", () => {
    document.querySelectorAll(".pricing-option").forEach((o) => o.classList.remove("active"));
    opt.classList.add("active");
  });
});

/* ── 成长记录会员解锁按钮 ── */
document.querySelector('.gr-unlock button')?.addEventListener('click', () => {
  /* 标记来源：成长数据卡片，试用后回到成长记录详情页 */
  memberEntrySource = "growth";
  switchPage('member');
});

/* ════════════════════════════════════════════
   单词练习页 — 5 模式 (word-practice)
   ════════════════════════════════════════════ */
const wpDeck = [
  {
    word: "suit", phonetic: "/suːt/", accent: "美",
    meaning: "n. 套装；西装；诉讼<br>v. 适合；相配",
    phonics: [{ letter: "S", sound: "/s/" }, { letter: "ui", sound: "/uː/" }, { letter: "t", sound: "/t/" }],
    example: "The blue suit looks good on you.", exampleCn: "这套蓝色西装你穿起来很好看。",
    syllables: ["suit"],
    listenOpts: ["suit", "sweet", "seat"],
    useContext: "The blue suit looks good on you.",
    useOpts: ["套装", "鞋子", "衬衫", "适合"],
    useCorrect: 0, /* "套装" is correct in context */
    wordLen: 4,
  },
  {
    word: "coffee", phonetic: "/ˈkɒfi/", accent: "美",
    meaning: "n. 咖啡；一杯咖啡",
    phonics: [{ letter: "c", sound: "/k/" }, { letter: "o", sound: "/ɒ/" }, { letter: "ff", sound: "/f/" }, { letter: "ee", sound: "/i/" }],
    example: "Can I have a cup of coffee?", exampleCn: "我可以要一杯咖啡吗？",
    syllables: ["cof", "fee"],
    listenOpts: ["coffee", "copy", "cough"],
    useContext: "Can I have a cup of coffee?",
    useOpts: ["咖啡", "茶水", "牛奶", "可乐"],
    useCorrect: 0,
    wordLen: 6,
  },
  {
    word: "please", phonetic: "/pliːz/", accent: "美",
    meaning: "int. 请；拜托",
    phonics: [{ letter: "p", sound: "/p/" }, { letter: "l", sound: "/l/" }, { letter: "ea", sound: "/iː/" }, { letter: "se", sound: "/z/" }],
    example: "Could you say that again, please?", exampleCn: "能请你再说一遍吗？",
    syllables: ["please"],
    listenOpts: ["please", "police", "place"],
    useContext: "Could you say that again, please?",
    useOpts: ["请", "警察", "地方", "愉快"],
    useCorrect: 0,
    wordLen: 6,
  },
  {
    word: "large", phonetic: "/lɑːrdʒ/", accent: "美",
    meaning: "adj. 大的；大量的",
    phonics: [{ letter: "l", sound: "/l/" }, { letter: "ar", sound: "/ɑːr/" }, { letter: "ge", sound: "/dʒ/" }],
    example: "I'd like a large coffee.", exampleCn: "我想要一杯大杯咖啡。",
    syllables: ["large"],
    listenOpts: ["large", "lodge", "laugh"],
    useContext: "I'd like a large coffee.",
    useOpts: ["大的", "小的", "热的", "冷的"],
    useCorrect: 0,
    wordLen: 5,
  },
  {
    word: "small", phonetic: "/smɔːl/", accent: "美",
    meaning: "adj. 小的；小号的",
    phonics: [{ letter: "s", sound: "/s/" }, { letter: "m", sound: "/m/" }, { letter: "all", sound: "/ɔːl/" }],
    example: "A small cup, please.", exampleCn: "请给我一个小杯。",
    syllables: ["small"],
    listenOpts: ["small", "smell", "smile"],
    useContext: "A small cup, please.",
    useOpts: ["小的", "大的", "新的", "旧的"],
    useCorrect: 0,
    wordLen: 5,
  },
  {
    word: "sugar", phonetic: "/ˈʃʊɡər/", accent: "美",
    meaning: "n. 糖；方糖",
    phonics: [{ letter: "s", sound: "/ʃ/" }, { letter: "u", sound: "/ʊ/" }, { letter: "g", sound: "/ɡ/" }, { letter: "ar", sound: "/ər/" }],
    example: "Do you take sugar?", exampleCn: "你要加糖吗？",
    syllables: ["sug", "ar"],
    listenOpts: ["sugar", "sure", "shoulder"],
    useContext: "Do you take sugar?",
    useOpts: ["糖", "盐", "牛奶", "蜂蜜"],
    useCorrect: 0,
    wordLen: 5,
  },
];
const wpCoreDeck = wpDeck.map((entry) => ({
  ...entry,
  phonics: Array.isArray(entry.phonics) ? entry.phonics.map((part) => ({ ...part })) : [],
  syllables: Array.isArray(entry.syllables) ? entry.syllables.slice() : [],
  listenOpts: Array.isArray(entry.listenOpts) ? entry.listenOpts.slice() : [],
  useOpts: Array.isArray(entry.useOpts) ? entry.useOpts.slice() : [],
}));

let wpIndex = 0;
const wpDone = new Set();
const wpReview = new Set();
let wpTotal = wpDeck.length;
let wpRealTotal = 6;
let wpCurrentMode = "look";

/* ── 模式切换 ── */
const switchWPMode = (mode) => {
  /* 切换模式时停止所有发音 */
  if (typeof speechSynthesis !== "undefined") speechSynthesis.cancel();
  wpCurrentMode = mode;

  /* update mode strip */
  document.querySelectorAll(".wp-mode-strip button").forEach((b) => {
    b.classList.toggle("active", b.dataset.wpMode === mode);
  });

  /* hide all panels & actions */
  document.querySelectorAll("[data-wp-panel]").forEach((p) => (p.hidden = true));
  document.querySelectorAll("[data-wp-actions]").forEach((a) => (a.hidden = true));

  /* show current panel & actions */
  const panel = document.querySelector(`[data-wp-panel="${mode}"]`);
  const actions = document.querySelector(`[data-wp-actions="${mode}"]`);
  if (panel) panel.hidden = false;
  if (actions) actions.hidden = false;

  /* ensure fixed bar is visible — only when wp page is active AND in look mode */
  const fixedBar = document.querySelector(".wp-fixed-bar");
  const wpPageActive = document.querySelector(".page-word-practice")?.classList.contains("active");
  if (fixedBar) {
    if (wpPageActive && mode === "look") fixedBar.removeAttribute("hidden");
    else fixedBar.setAttribute("hidden", "");
  }

  /* show/hide speak bar */
  if (speakBar) {
    if (mode === "speak") speakBar.removeAttribute("hidden");
    else speakBar.setAttribute("hidden", "");
  }

  /* toggle keyboard for spell mode */
  if (mode === "spell") {
    document.querySelector(".phone-keyboard")?.removeAttribute("hidden");
    screen?.classList.add("spell-open");
    /* auto-focus first slot after render */
    setTimeout(() => {
      const firstSlot = document.querySelector(".wp-spell-slots .spell-slot");
      if (firstSlot) firstSlot.focus();
    }, 100);
  } else {
    screen?.classList.remove("spell-open");
    document.querySelector(".phone-keyboard")?.setAttribute("hidden", "");
  }

  /* render panel content */
  renderWPPanel(mode);
};

/* ── 渲染各模式面板 ── */
const renderWPPanel = (mode) => {
  const w = wpDeck[wpIndex];
  if (!w) return;

  const counter = document.querySelector(`[data-wp-panel="${mode}"] .wp-card-counter`);
  if (counter) counter.textContent = `${wpIndex + 1} / ${wpRealTotal}`;

  if (mode === "look") {
    const panel = document.querySelector('[data-wp-panel="look"]');
    if (panel) {
      panel.querySelector(".wp-word").textContent = w.word;
      panel.querySelector(".wp-phonetic").innerHTML = `${getDisplayPhonetic(w.phonetic)} <em>${getSettingsAccent() === "us" ? "美" : "英"}</em>`;
      panel.querySelector(".wp-meaning").innerHTML = w.meaning;

      /* phonics */
      const phonicsEl = panel.querySelector(".wp-phonics");
      if (phonicsEl && w.phonics) {
        phonicsEl.innerHTML = w.phonics.map((p, i) =>
          (i > 0 ? '<span class="phonics-plus">+</span>' : '') +
          `<div class="phonics-letter" data-sound="${p.sound}"><strong>${p.letter}</strong><span>${getDisplayPhonetic(p.sound)}</span></div>`
        ).join("");
      }

      panel.querySelector(".wp-example strong").textContent = w.example;
      panel.querySelector(".wp-example span").textContent = w.exampleCn;
    }
  }

  if (mode === "look") return; /* look is fully rendered above */

  /* other modes: update word display */
  if (mode === "speak") {
    const panel = document.querySelector('[data-wp-panel="speak"]');
    if (panel) {
      panel.querySelector(".wp-word").textContent = w.word;
      panel.querySelector(".wp-phonetic").innerHTML = `${getDisplayPhonetic(w.phonetic)} <em>${getSettingsAccent() === "us" ? "美" : "英"}</em>`;
    }
  }

  if (mode === "listen") {
    const panel = document.querySelector('[data-wp-panel="listen"]');
    if (panel) {
      /* 显示单词 */
      const wordEl = panel.querySelector(".wp-word");
      if (wordEl) wordEl.textContent = w.word;
      
      /* 使用中文释义选项 */
      const opts = panel.querySelectorAll(".wp-listen-opts button");
      const shuffled = [...w.useOpts].sort(() => Math.random() - 0.5);
      opts.forEach((btn, i) => {
        btn.textContent = shuffled[i] || "";
        btn.classList.remove("correct", "wrong");
        btn.disabled = false;
      });
      
      /* 重置确认按钮 */
      const confirmBtn = panel.querySelector(".wp-listen-confirm");
      if (confirmBtn) {
        confirmBtn.disabled = true;
        confirmBtn.textContent = "确认";
      }
    }
  }

  if (mode === "spell") {
    const panel = document.querySelector('[data-wp-panel="spell"]');
    if (panel) {
      /* 显示单词 */
      const wordEl = panel.querySelector(".wp-word");
      if (wordEl) wordEl.textContent = w.word;
      
      panel.querySelector(".wp-spell-phonetic").textContent = getDisplayPhonetic(w.phonetic);
      panel.querySelector(".wp-spell-meaning").textContent = w.meaning.replace(/<br>/g, "; ");
      /* show exactly wordLen slots */
      const slotRow = panel.querySelector(".wp-spell-slots");
      if (slotRow) {
        const needed = w.wordLen;
        const current = slotRow.querySelectorAll(".spell-slot").length;
        if (needed !== current) {
          slotRow.innerHTML = Array.from({ length: needed }, (_, i) =>
            `<div class="spell-slot" tabindex="0" data-spell-index="${i}" aria-label="字母 ${i + 1}"></div>`
          ).join("");
        } else {
          /* reset existing slots */
          slotRow.querySelectorAll(".spell-slot").forEach((slot) => {
            slot.textContent = "";
            slot.classList.remove("correct", "wrong", "active");
          });
        }
        /* activate first slot */
        const first = slotRow.querySelector(".spell-slot");
        if (first) first.classList.add("active");
      }
    }
  }

  /* 同步收藏按钮状态 */
  const isFav = STORE.getJSON(STORE.KEYS.FAVORITES, []).some(f => f.term === w.word);
  const starBtns = document.querySelectorAll('button[data-wp-action="star"], .wp-action-btn[data-wp-action="star"]');
  starBtns.forEach(btn => {
    btn.classList.toggle("starred", isFav);
  });
};

/* ── 固定底栏：收藏 + 掌握 ── */
document.querySelector(".wp-fixed-bar")?.addEventListener("click", (e) => {
  const btn = e.target.closest("button");
  if (!btn) return;
  const action = btn.dataset.wpAction;
  const w = wpDeck[wpIndex];

  if (action === "phonics") {
    /* 自然拼读：逐个朗读发音部分并高亮，最后读整个单词 */
    if (!w) return;
    if (typeof speechSynthesis === "undefined") return;
    speechSynthesis.cancel();

    const phonicsEls = document.querySelectorAll('[data-wp-panel="look"] .phonics-letter');
    if (!w.phonics || w.phonics.length === 0) return;

    const delay = 1000; /* 每个部分间隔1秒 */
    const parts = w.phonics.map(p => phonemeToSpeakable(p.sound));

    /* 逐个朗读发音部分并高亮（通过 SpeechService 确保同步） */
    SpeechService.speakSequenceWithHighlight(parts, {
      rate: 0.5,
      delay,
      getHighlightEls: () => phonicsEls,
      onComplete: () => {
        phonicsEls.forEach(el => el.classList.remove("highlight"));
        SpeechService.speakWithHighlight(w.word, 0.7);
      },
    });
  } else if (action === "syllable") {
    /* 音节拼读：点击后按音节分块高亮并朗读，最后恢复整体显示 */
    if (!w) return;
    if (typeof speechSynthesis === "undefined") return;
    speechSynthesis.cancel();

    /* 从 look 面板获取单词元素 */
    const wordEl = document.querySelector('[data-wp-panel="look"] .wp-word');
    if (!wordEl) return;

    const delay = 1000; /* 每个音节间隔1秒 */

    /* 单音节单词或无音节数据：直接朗读整个单词 */
    if (!w.syllables || w.syllables.length <= 1) {
      speechSynthesis.speak(SpeechService.create(w.word, 0.7));
      return;
    }

    /* 多音节单词：先按音节分块显示 */
    wordEl.innerHTML = w.syllables.map(syl =>
      `<span class="wp-word-part">${syl}</span>`
    ).join("");

    const wordParts = wordEl.querySelectorAll(".wp-word-part");

    /* 逐个朗读音节并高亮（通过 SpeechService 确保同步） */
    SpeechService.speakSequenceWithHighlight(w.syllables, {
      rate: 0.5,
      delay,
      getHighlightEls: () => wordParts,
      onComplete: () => {
        wordParts.forEach(el => el.classList.remove("highlight"));
        wordEl.innerHTML = w.word;
        SpeechService.speakWithHighlight(w.word, 0.7);
      },
    });
  } else if (action === "star") {
    /* 收藏：切换收藏状态 */
    if (!w) return;
    const isStarred = btn.classList.contains("starred");
    if (isStarred) {
      /* 取消收藏 */
      removeFavorite(w.word);
      btn.classList.remove("starred");
    } else {
      /* 添加收藏 */
      addFavorite(w.word, "word", "word-practice");
      btn.classList.add("starred");
    }
    /* 同步更新 look 模式中的收藏按钮状态 */
    const lookStarBtn = document.querySelector('[data-wp-actions="look"] .wp-action-btn[data-wp-action="star"]');
    if (lookStarBtn) lookStarBtn.classList.toggle("starred", !isStarred);
  } else if (action === "mastered") {
    /* 掌握：标记为已掌握，进入下一词 */
    if (!w) return;
    recordWordPracticeResult(w, true, { evidenceType: "vocabulary_self_assessed_known", quality: "self_assessed" });
    btn.classList.add("mastered");
    wpDone.add(wpIndex);
    wpReview.delete(wpIndex);

    setTimeout(() => {
      btn.classList.remove("mastered");
      advanceWP();

      /* reset starred state for next word */
      const starBtn = document.querySelector('.wp-fixed-bar button[data-wp-action="star"]');
      if (starBtn) starBtn.classList.remove("starred");
      const lookStarBtn = document.querySelector('[data-wp-actions="look"] .wp-action-btn[data-wp-action="star"]');
      if (lookStarBtn) lookStarBtn.classList.remove("starred");
    }, 320);
  }
});

/* ── 音标点击发音（朗读整个单词，而非音标符号） ── */
document.querySelectorAll(".wp-phonetic")?.forEach(el => {
  el.addEventListener("click", function() {
    const w = wpDeck[wpIndex];
    if (!w || !w.word || typeof speechSynthesis === "undefined") return;

    speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(w.word);
    utter.lang = getSettingsAccent() === "us" ? "en-US" : "en-GB";
    utter.rate = 0.7;
    speechSynthesis.speak(utter);
  });
});

/* ── 自然拼读单个音标点击发音 ── */
document.querySelector(".wp-phonics")?.addEventListener("click", function(e) {
  const letterEl = e.target.closest(".phonics-letter");
  if (!letterEl) return;

  const sound = letterEl.dataset.sound;
  if (!sound || typeof speechSynthesis === "undefined") return;

  speechSynthesis.cancel();
  const speakText = phonemeToSpeakable(sound);
  const utter = new SpeechSynthesisUtterance(speakText);
  utter.lang = getSettingsAccent() === "us" ? "en-US" : "en-GB";
  utter.rate = 0.7;
  speechSynthesis.speak(utter);
});

/* ── 看模式：例句播放按钮 ── */
document.querySelector('[data-wp-panel="look"]')?.addEventListener("click", (e) => {
  const btn = e.target.closest(".wp-example-play");
  if (!btn) return;
  const w = wpDeck[wpIndex];
  if (!w || !w.example || typeof speechSynthesis === "undefined") return;

  btn.classList.add("playing");
  setTimeout(() => btn.classList.remove("playing"), 1600);

  speechSynthesis.cancel();
  const utter = new SpeechSynthesisUtterance(w.example);
  utter.lang = getSettingsAccent() === "us" ? "en-US" : "en-GB";
  utter.rate = 0.8;
  speechSynthesis.speak(utter);
});

/* ── 看模式：发音按钮 ── */
document.querySelector('[data-wp-panel="look"] .wp-pronounce-btn')?.addEventListener("click", function () {
  this.classList.add("playing");
  setTimeout(() => this.classList.remove("playing"), 1400);
  
  const word = this.closest(".wp-word-row").querySelector(".wp-word")?.textContent?.trim();
  if (!word || typeof speechSynthesis === "undefined") return;
  
  speechSynthesis.cancel();
  const utter = new SpeechSynthesisUtterance(word);
  utter.lang = getSettingsAccent() === "us" ? "en-US" : "en-GB";
  utter.rate = 0.85;
  speechSynthesis.speak(utter);
});

/* ── 看模式：收藏 + 掌握按钮 ── */
document.querySelector('[data-wp-actions="look"]')?.addEventListener("click", (e) => {
  const btn = e.target.closest(".wp-action-btn");
  if (!btn) return;
  const action = btn.dataset.wpAction;
  const w = wpDeck[wpIndex];
  if (!w) return;

  if (action === "star") {
    const isStarred = btn.classList.contains("starred");
    if (isStarred) {
      /* 取消收藏 */
      removeFavorite(w.word);
      btn.classList.remove("starred");
    } else {
      /* 添加收藏 */
      addFavorite(w.word, "word", "word-practice");
      btn.classList.add("starred");
    }
  } else if (action === "mastered") {
    recordWordPracticeResult(w, true, { evidenceType: "vocabulary_self_assessed_known", quality: "self_assessed" });
    btn.classList.add("mastered");
    wpDone.add(wpIndex);
    wpReview.delete(wpIndex);

    setTimeout(() => {
      btn.classList.remove("mastered");
      advanceWP();
      const starBtn = document.querySelector('.wp-action-btn[data-wp-action="star"]');
      if (starBtn) starBtn.classList.remove("starred");
    }, 320);
  }
});

/* ── 辨模式：选择中文释义 ── */
document.querySelector('[data-wp-panel="listen"]')?.addEventListener("click", (e) => {
  const btn = e.target.closest("button");
  if (!btn) return;
  const panel = document.querySelector('[data-wp-panel="listen"]');
  const w = wpDeck[wpIndex];
  
  /* 选项点击 */
  if (btn.parentElement?.classList.contains("wp-listen-opts")) {
    if (btn.disabled) return;
    
    const opts = panel.querySelectorAll(".wp-listen-opts button");
    const correctOpt = w.useOpts[w.useCorrect]; /* 正确答案 */
    const isCorrect = btn.textContent === correctOpt;
    
    /* 取消其他选中状态 */
    opts.forEach(o => o.classList.remove("selected", "wrong"));
    
    if (isCorrect) {
      /* 正确：绿色高亮，1秒后跳转到"拼" */
      btn.classList.add("selected");
      btn.classList.add("correct");
      recordWordPracticeResult(w, true, { evidenceType: "vocabulary_practice_correct" });
      wpDone.add(wpIndex);
      /* 禁用所有选项 */
      opts.forEach(o => o.disabled = true);
      /* 1秒后跳转到"拼" */
      setTimeout(() => {
        switchWPMode("spell");
      }, 1000);
    } else {
      /* 错误：红色高亮显示1秒后恢复原样 */
      btn.classList.add("selected");
      btn.classList.add("wrong");
      recordWordPracticeResult(w, false, { evidenceType: "vocabulary_practice_wrong" });
      wpReview.add(wpIndex);
      /* 1秒后恢复原样 */
      setTimeout(() => {
        btn.classList.remove("selected", "wrong");
      }, 1000);
    }
  }
});

/* ── 说模式：按住跟读 ── */
let wpSpeakTimer = null;
let wpSpeakActive = null;
let wpSpeakReady = false;

speakBar?.addEventListener("pointerdown", (e) => {
  const btn = e.target.closest(".wp-speak-btn");
  if (!btn || wpSpeakTimer) return;
  wpSpeakActive = btn;
  wpSpeakReady = false;
  btn.classList.add("recording");
  btn.querySelector("span").textContent = "正在听...";

  /* 最小按住 500ms 防止误触 */
  wpSpeakTimer = setTimeout(() => {
    wpSpeakReady = true;
    wpSpeakTimer = null;
  }, 500);
});

const wpSpeakRelease = () => {
  if (wpSpeakTimer) {
    clearTimeout(wpSpeakTimer);
    wpSpeakTimer = null;
  }
  if (wpSpeakActive) {
    wpSpeakActive.classList.remove("recording");
    wpSpeakActive.querySelector("span").textContent = "按住跟读";
    wpSpeakActive = null;
    /* 松开时立即显示评分（满足最小按住时间） */
    if (wpSpeakReady) {
      wpSpeakReady = false;
      showWPScoreCard();
    }
  }
};

speakBar?.addEventListener("pointerup", wpSpeakRelease);
speakBar?.addEventListener("pointerleave", wpSpeakRelease);

/* ── 拼模式：播放发音 ── */
document.querySelector('[data-wp-panel="spell"]')?.addEventListener("click", (e) => {
  const btn = e.target.closest(".wp-spell-play");
  if (!btn) return;
  btn.classList.add("playing");
  setTimeout(() => btn.classList.remove("playing"), 1400);
});

/* ── 拼模式：点击槽位激活 ── */
document.querySelector('[data-wp-panel="spell"]')?.addEventListener("click", (e) => {
  const slot = e.target.closest(".spell-slot");
  if (!slot) return;

  /* activate clicked slot */
  const allSlots = document.querySelectorAll(".wp-spell-slots .spell-slot");
  allSlots.forEach((s) => s.classList.remove("active"));
  slot.classList.add("active");
  slot.focus();
});

/* ── 显示评分卡片 ── */
const showWPScoreCard = () => {
  const scoreCard = document.querySelector(".wp-score-card");
  const scoreValue = scoreCard?.querySelector(".wp-score-value");
  const scoreArc = scoreCard?.querySelector(".wp-score-arc");
  const scoreLabel = scoreCard?.querySelector(".wp-score-label");
  
  if (!scoreCard || !scoreValue || !scoreArc || !scoreLabel) return;
  
  /* 生成随机评分 (75-96) */
  const score = Math.floor(75 + Math.random() * 21);
  const circumference = 2 * Math.PI * 28;
  const dash = (score / 100) * circumference;
  
  scoreValue.textContent = score;
  scoreArc.setAttribute("stroke-dasharray", `${dash} ${circumference}`);
  scoreArc.style.color = score >= 90 ? "#5F8B5F" : score >= 80 ? "#C49B3F" : "#c0392b";
  scoreLabel.textContent = score >= 90 ? "发音优秀！" : score >= 80 ? "发音良好" : "继续加油";
  
  scoreCard.removeAttribute("hidden");
  
  /* 记录发音成绩到成长记录 */
  GrowthRecord.recordScore('pronunciation', score);
  const currentWord = wpDeck[wpIndex];
  recordPronunciationScoreEvent({
    phonemes: phonemesFromWordItem(currentWord),
    score,
    word: currentWord?.word || "",
    source: "word-practice",
  });
};

/* ── 评分卡片继续按钮 ── */
document.querySelector(".wp-score-confirm")?.addEventListener("click", () => {
  const scoreCard = document.querySelector(".wp-score-card");
  scoreCard?.setAttribute("hidden", "");
  wpDone.add(wpIndex);
  /* 跳转到下一步"听"模式 */
  switchWPMode("listen");
});

/* ── 推进到下一个词 ── */
const advanceWP = () => {
  wpIndex++;
  
  /* 保存当前进度 */
  try {
    STORE.setJSON(STORE.KEYS.WP_PROGRESS, { index: wpIndex });
  } catch {}
  
  if (wpIndex >= wpTotal) {
    finishWPDeck();
  } else {
    renderWPPanel(wpCurrentMode);
  }
};

const finishWPDeck = () => {
  /* hide keyboard */
  screen?.classList.remove("spell-open");
  document.querySelector(".phone-keyboard")?.setAttribute("hidden", "");

  syncWordPractice();

  /* reset */
  wpIndex = 0;
  wpDone.clear();
  wpReview.clear();
  try {
    STORE.setJSON(STORE.KEYS.WP_PROGRESS, { index: 0 });
  } catch {}

  if (buildReinforcementQueue()?.current?.type === "word") {
    completeReinforcementTask("word");
    switchPage("practice");
  } else {
    window.LearningContextLinker?.recordActivity?.("vocabulary_review", {
      targetFeature: "vocabulary_practice",
      targetId: window.currentLearningTarget?.targetId || wpDeck[0]?.word || "vocabulary_deck",
      sourceLessonId: window.currentLearningTarget?.sourceLessonId || null,
    });
    window.LearningContextLinker?.recordActivity?.("practice_completed", {
      targetFeature: "vocabulary_practice",
      targetId: window.currentLearningTarget?.targetId || wpDeck[0]?.word || "vocabulary_deck",
      sourceLessonId: window.currentLearningTarget?.sourceLessonId || null,
    });
    switchPage("vocab");
  }
};

/* mode strip click */
document.querySelectorAll(".wp-mode-strip button[data-wp-mode]").forEach((btn) => {
  btn.addEventListener("click", () => {
    switchWPMode(btn.dataset.wpMode);
  });
});

/* ── 左右滑动切换模式 ── */
const wpPage = document.querySelector(".page-word-practice");
if (wpPage) {
  const wpModeOrder = ["look", "speak", "listen", "spell"];
  let swipeStartX = 0;
  let swipeStartY = 0;
  let swipeActive = false;

  wpPage.addEventListener("pointerdown", (e) => {
    swipeStartX = e.clientX;
    swipeStartY = e.clientY;
    swipeActive = true;
  });

  wpPage.addEventListener("pointermove", (e) => {
    if (!swipeActive) return;
    /* if vertical scroll dominates, cancel swipe */
    if (Math.abs(e.clientY - swipeStartY) > Math.abs(e.clientX - swipeStartX) * 1.4) {
      swipeActive = false;
    }
  });

  wpPage.addEventListener("pointerup", (e) => {
    if (!swipeActive) { swipeActive = false; return; }
    swipeActive = false;

    const dx = e.clientX - swipeStartX;
    const dy = e.clientY - swipeStartY;
    const absDx = Math.abs(dx);
    const absDy = Math.abs(dy);

    /* minimum 50px horizontal, and horizontal > vertical */
    if (absDx < 50 || absDx < absDy) return;

    const curIdx = wpModeOrder.indexOf(wpCurrentMode);
    if (dx < 0 && curIdx < wpModeOrder.length - 1) {
      /* swipe left → next mode */
      switchWPMode(wpModeOrder[curIdx + 1]);
    } else if (dx > 0 && curIdx > 0) {
      /* swipe right → previous mode */
      switchWPMode(wpModeOrder[curIdx - 1]);
    }
  });

  wpPage.addEventListener("pointercancel", () => { swipeActive = false; });
}

/* ════════════════════════════════════════════
   音标专项页 (phonetics) — 分类浏览
   ════════════════════════════════════════════ */

/* 音标到可读文字的全局映射（语音合成无法直接朗读音标符号） */
const PHONEME_TO_WORD = {
  "/s/": "ess", "/z/": "zee", "/ʃ/": "sh", "/ʒ/": "zh",
  "/t/": "tee", "/d/": "dee", "/k/": "kay", "/g/": "gee",
  "/p/": "pee", "/b/": "bee", "/f/": "eff", "/v/": "vee",
  "/θ/": "th", "/ð/": "th", "/h/": "h", "/m/": "em",
  "/n/": "en", "/ŋ/": "ng", "/l/": "el", "/r/": "ar",
  "/w/": "w", "/j/": "y", "/tʃ/": "ch", "/dʒ/": "j",
  "/tr/": "tr", "/dr/": "dr", "/ts/": "ts", "/dz/": "dz",
  "/iː/": "ee", "/ɪ/": "i", "/i/": "ee", "/e/": "eh", "/æ/": "ae",
  "/ɜː/": "ur", "/ə/": "uh", "/ʌ/": "u", "/uː/": "oo",
  "/ʊ/": "oo", "/ɔː/": "aw", "/ɒ/": "o", "/ɑː/": "ah",
  "/ɑːr/": "ar", "/ɔːl/": "all", "/ər/": "er",
  "/eɪ/": "ay", "/aɪ/": "eye", "/ɔɪ/": "oy", "/əʊ/": "oh",
  "/aʊ/": "ow", "/ɪə/": "ear", "/eə/": "air", "/ʊə/": "oor"
};

/* 将音标转换为语音合成可读的文字 */
const phonemeToSpeakable = (sound) => {
  if (!sound) return "";
  return PHONEME_TO_WORD[sound] || sound.replace(/\//g, "");
};

const phonemeData = {
  "iː": { hint: "前高长元音，嘴角向两边拉开，舌尖抵下齿。", word: "see", phonetic: "/siː/", meaning: "v. 看见" },
  "ɪ": { hint: "前高短元音，舌尖抵下齿，嘴唇放松微开。", word: "sit", phonetic: "/sɪt/", meaning: "v. 坐" },
  "e":  { hint: "前中元音，舌尖抵下齿，嘴张开约一指宽。", word: "bed", phonetic: "/bed/", meaning: "n. 床" },
  "æ": { hint: "前低元音，舌尖抵下齿，嘴张大，嘴角外拉。", word: "cat", phonetic: "/kæt/", meaning: "n. 猫" },
  "ɜː": { hint: "中元音，舌中部隆起，嘴唇自然微开。", word: "bird", phonetic: "/bɜːd/", meaning: "n. 鸟" },
  "ə":  { hint: "中央弱元音（schwa），舌位最自然，嘴唇完全放松。", word: "about", phonetic: "/əˈbaʊt/", meaning: "prep. 关于" },
  "ʌ":  { hint: "中低元音，舌中部稍抬起，嘴微张。", word: "cup", phonetic: "/kʌp/", meaning: "n. 杯子" },
  "uː": { hint: "后高长元音，舌后部高抬，双唇收圆突出。", word: "food", phonetic: "/fuːd/", meaning: "n. 食物" },
  "ʊ":  { hint: "后高短元音，舌后部抬起但比 /uː/ 略低，嘴唇略圆。", word: "book", phonetic: "/bʊk/", meaning: "n. 书" },
  "ɔː": { hint: "后中长元音，舌后部抬起，双唇收圆，嘴半开。", word: "door", phonetic: "/dɔː/", meaning: "n. 门" },
  "ɒ":  { hint: "后低短元音，舌后部压低，嘴张大，嘴唇略圆。", word: "hot", phonetic: "/hɒt/", meaning: "adj. 热的" },
  "ɑː": { hint: "后低长元音，舌后部压低，嘴张大。", word: "car", phonetic: "/kɑː/", meaning: "n. 汽车" },
  "eɪ": { hint: "从 /e/ 滑向 /ɪ/，嘴形从开到合。", word: "day", phonetic: "/deɪ/", meaning: "n. 天；日子" },
  "aɪ": { hint: "从 /a/ 滑向 /ɪ/，嘴形从大到小。", word: "like", phonetic: "/laɪk/", meaning: "v. 喜欢" },
  "ɔɪ": { hint: "从 /ɔ/ 滑向 /ɪ/，嘴唇从圆到扁。", word: "boy", phonetic: "/bɔɪ/", meaning: "n. 男孩" },
  "əʊ": { hint: "从 /ə/ 滑向 /ʊ/，嘴唇逐渐收圆。", word: "go", phonetic: "/ɡəʊ/", meaning: "v. 去" },
  "aʊ": { hint: "从 /a/ 滑向 /ʊ/，嘴形从大到圆。", word: "now", phonetic: "/naʊ/", meaning: "adv. 现在" },
  "ɪə": { hint: "从 /ɪ/ 滑向 /ə/，末尾带有轻微的儿化感。", word: "near", phonetic: "/nɪə/", meaning: "adj. 近的" },
  "eə": { hint: "从 /e/ 滑向 /ə/，末尾带有轻微的儿化感。", word: "hair", phonetic: "/heə/", meaning: "n. 头发" },
  "ʊə": { hint: "从 /ʊ/ 滑向 /ə/，末尾带有轻微的儿化感。", word: "tour", phonetic: "/tʊə/", meaning: "n. 旅行" },
  "p":  { hint: "双唇紧闭，突然分开，声带不振动。", word: "pen", phonetic: "/pen/", meaning: "n. 笔" },
  "b":  { hint: "双唇紧闭，突然分开，声带振动。", word: "big", phonetic: "/bɪɡ/", meaning: "adj. 大的" },
  "t":  { hint: "舌尖抵住上齿龈，突然离开，声带不振动。", word: "top", phonetic: "/tɒp/", meaning: "n. 顶部" },
  "d":  { hint: "舌尖抵住上齿龈，突然离开，声带振动。", word: "dog", phonetic: "/dɒɡ/", meaning: "n. 狗" },
  "k":  { hint: "舌后部抵住软腭，突然离开，声带不振动。", word: "cat", phonetic: "/kæt/", meaning: "n. 猫" },
  "g":  { hint: "舌后部抵住软腭，突然离开，声带振动。", word: "go", phonetic: "/ɡəʊ/", meaning: "v. 去" },
  "f":  { hint: "上齿轻触下唇，气流从齿缝挤出，声带不振动。", word: "five", phonetic: "/faɪv/", meaning: "num. 五" },
  "v":  { hint: "上齿轻触下唇，气流从齿缝挤出，声带振动。", word: "very", phonetic: "/ˈveri/", meaning: "adv. 非常" },
  "θ":  { hint: "舌尖轻触上齿，气流从齿缝挤出，声带不振动。", word: "think", phonetic: "/θɪŋk/", meaning: "v. 想" },
  "ð":  { hint: "舌尖轻触上齿，气流从齿缝挤出，声带振动。", word: "this", phonetic: "/ðɪs/", meaning: "pron. 这个" },
  "s":  { hint: "舌尖抵住上齿龈，气流从舌槽流出，声带不振动。", word: "see", phonetic: "/siː/", meaning: "v. 看见" },
  "z":  { hint: "舌尖抵住上齿龈，气流从舌槽流出，声带振动。", word: "zoo", phonetic: "/zuː/", meaning: "n. 动物园" },
  "ʃ":  { hint: "舌尖接近上齿龈后部，双唇稍圆，声带不振动。", word: "she", phonetic: "/ʃiː/", meaning: "pron. 她" },
  "ʒ":  { hint: "舌尖接近上齿龈后部，双唇稍圆，声带振动。", word: "vision", phonetic: "/ˈvɪʒən/", meaning: "n. 视野" },
  "h":  { hint: "声门摩擦，气流自由通过，声带不振动。", word: "hat", phonetic: "/hæt/", meaning: "n. 帽子" },
  "tʃ": { hint: "舌尖抵住上齿龈后部，突然离开，声带不振动。", word: "chair", phonetic: "/tʃeə/", meaning: "n. 椅子" },
  "dʒ": { hint: "舌尖抵住上齿龈后部，突然离开，声带振动。", word: "job", phonetic: "/dʒɒb/", meaning: "n. 工作" },
  "tr": { hint: "舌尖抵住上齿龈，卷舌后突然离开，声带不振动。", word: "tree", phonetic: "/triː/", meaning: "n. 树" },
  "dr": { hint: "舌尖抵住上齿龈，卷舌后突然离开，声带振动。", word: "dream", phonetic: "/driːm/", meaning: "n. 梦" },
  "ts": { hint: "舌尖抵住上齿龈，缓慢放开，声带不振动。", word: "cats", phonetic: "/kæts/", meaning: "n. 猫（复数）" },
  "dz": { hint: "舌尖抵住上齿龈，缓慢放开，声带振动。", word: "beds", phonetic: "/bedz/", meaning: "n. 床（复数）" },
  "m":  { hint: "双唇紧闭，气流从鼻腔出来，声带振动。", word: "moon", phonetic: "/muːn/", meaning: "n. 月亮" },
  "n":  { hint: "舌尖抵上齿龈，气流从鼻腔出来，声带振动。", word: "noon", phonetic: "/nuːn/", meaning: "n. 正午" },
  "ŋ":  { hint: "舌后部抵住软腭，气流从鼻腔出来，声带振动。", word: "sing", phonetic: "/sɪŋ/", meaning: "v. 唱歌" },
  "l":  { hint: "舌尖抵住上齿龈，气流从舌两侧通过，声带振动。", word: "love", phonetic: "/lʌv/", meaning: "n. 爱" },
  "r":  { hint: "舌尖卷起靠近上齿龈后部，声带振动。", word: "red", phonetic: "/red/", meaning: "adj. 红色的" },
  "w":  { hint: "双唇收圆，迅速滑向下一个元音，声带振动。", word: "we", phonetic: "/wiː/", meaning: "pron. 我们" },
  "j":  { hint: "舌前部抬高接近硬腭，迅速滑向下一个元音。", word: "yes", phonetic: "/jes/", meaning: "adv. 是的" },
};

/* UK → US phoneme mapping */
const ukToUs = {
  "iː": "i",   "uː": "u",   "ɑː": "ɑ",   "ɔː": "ɔ",
  "ɜː": "ɜr",  "ɒ": "ɑ",    "əʊ": "oʊ",
  "ɪə": "ɪr",  "eə": "er",  "ʊə": "ʊr",
};

/* US-specific phoneme data (only where the example differs from UK) */
const phonemeDataUS = {
  "i":   { hint: "前高元音，嘴角向两边拉开，舌尖抵下齿。", word: "see",   phonetic: "/si/",   meaning: "v. 看见" },
  "u":   { hint: "后高元音，舌后部高抬，双唇收圆突出。", word: "food",  phonetic: "/fud/",  meaning: "n. 食物" },
  "ɑ":   { hint: "后低元音，舌后部压低，嘴张大。", word: "hot",    phonetic: "/hɑt/",  meaning: "adj. 热的" },
  "ɔ":   { hint: "后中元音，舌后部抬起，双唇收圆，嘴半开。", word: "door", phonetic: "/dɔr/",  meaning: "n. 门" },
  "ɜr":  { hint: "中元音加卷舌，舌中部隆起，舌尖卷起。", word: "bird",  phonetic: "/bɜrd/", meaning: "n. 鸟" },
  "oʊ":  { hint: "从 /o/ 滑向 /ʊ/，嘴唇逐渐收圆。", word: "go",    phonetic: "/ɡoʊ/",  meaning: "v. 去" },
  "ɪr":  { hint: "从 /ɪ/ 滑向卷舌，末尾舌尖卷起。", word: "near",  phonetic: "/nɪr/",  meaning: "adj. 近的" },
  "er":  { hint: "从 /e/ 滑向卷舌，末尾舌尖卷起。", word: "hair",  phonetic: "/her/",  meaning: "n. 头发" },
  "ʊr":  { hint: "从 /ʊ/ 滑向卷舌，末尾舌尖卷起。", word: "tour",  phonetic: "/tʊr/",  meaning: "n. 旅行" },
};

let phoneticsAccent = "us"; /* default: US */

const getSettingsAccent = () => {
  const activeBtn = document.querySelector('.small-switch[data-switch="accent"] button.active');
  return activeBtn?.dataset?.accent || "us";
};

/* convert a UK phonetic string to US (longest-match-first to avoid partial replacements) */
const convertPhoneticToUS = (str) => {
  const sorted = Object.entries(ukToUs).sort((a, b) => b[0].length - a[0].length);
  let result = str;
  for (const [uk, us] of sorted) {
    result = result.replaceAll(uk, us);
  }
  return result;
};

/* return phonetic string in the current accent */
const getDisplayPhonetic = (phonetic) => {
  if (getSettingsAccent() === "us") return convertPhoneticToUS(phonetic);
  return phonetic;
};

const switchPhoneticsAccent = (accent) => {
  phoneticsAccent = accent;
  const isUS = accent === "us";
  document.querySelectorAll(".page-phonetics .phonetics-phonemes button").forEach((btn) => {
    const uk = btn.dataset.phoneme;
    if (isUS && ukToUs[uk]) {
      btn.textContent = ukToUs[uk];
    } else {
      btn.textContent = uk;
    }
  });

  /* update detail panel if open */
  const detail = document.querySelector(".phonetics-detail");
  if (detail && !detail.hasAttribute("hidden")) {
    const selectedBtn = document.querySelector(".page-phonetics .phonetics-phonemes button.selected");
    if (selectedBtn) {
      const ukPhoneme = selectedBtn.dataset.phoneme;
      const displayPhoneme = (isUS && ukToUs[ukPhoneme]) ? ukToUs[ukPhoneme] : ukPhoneme;
      const data = (isUS && phonemeDataUS[displayPhoneme]) ? phonemeDataUS[displayPhoneme] : phonemeData[ukPhoneme];
      if (data) {
        detail.querySelector(".phonetics-detail-phoneme").textContent = `/${displayPhoneme}/`;
        detail.querySelector(".phonetics-detail-hint").textContent = data.hint;
        detail.querySelector(".phonetics-detail-example strong").textContent = data.word;
        detail.querySelector(".phonetics-detail-example span").textContent = `${data.phonetic} · ${data.meaning}`;
      }
    }
  }
};

/* coach page cleanup on leave/enter */
pageHooks.coach = {
  ...pageHooks.coach,
  onLeave() {
    document.querySelector(".coach-controls")?.setAttribute("hidden", "");
    document.querySelector(".coach-end")?.setAttribute("hidden", "");
    document.querySelector(".coach-summary")?.setAttribute("hidden", "");
  },
};

/* sync phonetics on page enter */
pageHooks.phonetics = {
  ...pageHooks.phonetics,
  onEnter() {
    switchPhoneticsAccent(getSettingsAccent());
    /* auto-select first recommended phoneme */
    if (recommendedPhonemes.length > 0) {
      const first = recommendedPhonemes[0];
      const btn = document.querySelector(`.page-phonetics [data-phoneme="${CSS.escape(first)}"]`);
      if (btn) {
        /* Keep the recommendation inside the phonetics page only.
           Native scrollIntoView can scroll the outer browser viewport, which makes the phone/tab bar jump. */
        centerPhonemeInPage(btn);
        requestAnimationFrame(() => {
          btn.click();
          restorePhoneticsViewport();
        });
      }
    }
  },
};

/* initial WP render — must run after getDisplayPhonetic / getSettingsAccent are defined */
switchWPMode("look");

/* vowel sub-tabs: 全部 / 单元音 / 双元音 */
document.querySelectorAll("[data-phonetics-filter='vowel'] span").forEach((tab) => {
  tab.addEventListener("click", () => {
    const group = tab.closest(".phonetics-sub-tabs");
    group.querySelectorAll("span").forEach((s) => s.classList.remove("active"));
    tab.classList.add("active");

    const filter = tab.dataset.filterValue;
    const rows = tab.closest(".phonetics-card").querySelectorAll(".phonetics-row");
    rows.forEach((row) => {
      if (filter === "all" || row.dataset.vowel === filter) {
        row.removeAttribute("hidden");
      } else {
        row.setAttribute("hidden", "");
      }
    });
  });
});

/* consonant sub-tabs: 全部 / 清辅音 / 浊辅音 */
document.querySelectorAll("[data-phonetics-filter='consonant'] span").forEach((tab) => {
  tab.addEventListener("click", () => {
    const group = tab.closest(".phonetics-sub-tabs");
    group.querySelectorAll("span").forEach((s) => s.classList.remove("active"));
    tab.classList.add("active");

    const filter = tab.dataset.filterValue;
    const card = tab.closest(".phonetics-card");
    const rows = card.querySelectorAll(".phonetics-row");
    const buttons = card.querySelectorAll(".phonetics-phonemes button[data-voice]");

    if (filter === "all") {
      rows.forEach((row) => row.removeAttribute("hidden"));
      buttons.forEach((b) => b.classList.remove("dimmed"));
    } else {
      /* show all rows, dim unmatched buttons */
      rows.forEach((row) => row.removeAttribute("hidden"));
      buttons.forEach((b) => {
        if (b.dataset.voice === filter) {
          b.classList.remove("dimmed");
        } else {
          b.classList.add("dimmed");
        }
      });
    }
  });
});

/* phoneme button click → toggle selected + show detail sheet */
document.querySelectorAll(".phonetics-phonemes button").forEach((btn) => {
  btn.addEventListener("click", () => {
    /* deselect all other phoneme buttons */
    document.querySelectorAll(".phonetics-phonemes button").forEach((b) => b.classList.remove("selected"));
    btn.classList.add("selected");

    const ukPhoneme = btn.dataset.phoneme;
    const displayPhoneme = (phoneticsAccent === "us" && ukToUs[ukPhoneme]) ? ukToUs[ukPhoneme] : ukPhoneme;
    const data = (phoneticsAccent === "us" && phonemeDataUS[displayPhoneme]) ? phonemeDataUS[displayPhoneme] : phonemeData[ukPhoneme];
    if (!data) return;

    const detail = document.querySelector(".phonetics-detail");
    if (!detail) return;

    detail.querySelector(".phonetics-detail-phoneme").textContent = `/${displayPhoneme}/`;
    detail.querySelector(".phonetics-detail-hint").textContent = data.hint;
    detail.querySelector(".phonetics-detail-example strong").textContent = data.word;
    detail.querySelector(".phonetics-detail-example span").textContent = `${data.phonetic} · ${data.meaning}`;

    /* reset record state */
    const recBtn = detail.querySelector(".phonetics-record-btn");
    if (recBtn) {
      recBtn.classList.remove("recording", "scored");
      recBtn.querySelector("span").textContent = "录音对比";
    }
    const scoreDiv = detail.querySelector(".phonetics-score");
    if (scoreDiv) scoreDiv.setAttribute("hidden", "");

    /* 问题2 fix: freeze page scroll so background doesn't jump */
    const phonePage = document.querySelector(".page-phonetics");
    if (phonePage) {
      phonePage._scrollTop = phonePage.scrollTop;
      phonePage.style.overflow = "hidden";
    }

    detail.removeAttribute("hidden");
    restorePhoneticsViewport();
  });
});

const resetPhoneticsRecord = (detail) => {
  const recBtn = detail?.querySelector(".phonetics-record-btn");
  if (recBtn) {
    recBtn.classList.remove("recording", "scored");
    recBtn.querySelector("span").textContent = "录音对比";
  }
  const scoreDiv = detail?.querySelector(".phonetics-score");
  if (scoreDiv) scoreDiv.setAttribute("hidden", "");
};

const closePhoneticsDetail = ({ clearSelection = false } = {}) => {
  const detail = document.querySelector(".phonetics-detail");
  if (detail) {
    resetPhoneticsRecord(detail);
    detail.setAttribute("hidden", "");
  }

  const phonePage = document.querySelector(".page-phonetics");
  if (phonePage) {
    phonePage.style.overflow = "";
    if (phonePage._scrollTop !== undefined) {
      phonePage.scrollTop = phonePage._scrollTop;
      delete phonePage._scrollTop;
    }
  }
  restorePhoneticsViewport();

  if (clearSelection) {
    document.querySelectorAll(".phonetics-phonemes button.selected").forEach((b) => b.classList.remove("selected"));
  }
};

document.querySelector(".page-phonetics")?.addEventListener("click", (e) => {
  if (!e.target.closest(".phonetics-phonemes button") && !e.target.closest(".phonetics-detail")) {
    closePhoneticsDetail({ clearSelection: true });
  }
});

/* arrow-key navigation for phonetics grid (4 columns) */
document.querySelector(".phonetics-phonemes")?.addEventListener("keydown", (e) => {
  const btns = [...document.querySelectorAll(".phonetics-phonemes button")];
  const idx = btns.indexOf(document.activeElement);
  if (idx === -1) return;
  const cols = 4;
  const map = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: cols, ArrowUp: -cols };
  const delta = map[e.key];
  if (delta === undefined) return;
  e.preventDefault();
  const next = btns[idx + delta];
  if (next) next.focus();
});

/* detail listen button */
document.querySelector(".phonetics-detail-listen")?.addEventListener("click", function () {
  const orig = this.querySelector("span").textContent;
  this.querySelector("span").textContent = "正在播放...";
  this.disabled = true;

  const phoneme = document.querySelector(".phonetics-detail-phoneme")?.textContent?.trim();
  const speakText = phonemeToSpeakable(phoneme);
  if (speakText && typeof speechSynthesis !== "undefined") {
    speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(speakText);
    utter.lang = getSettingsAccent() === "us" ? "en-US" : "en-GB";
    utter.rate = 0.7;
    utter.onend = () => {
      this.querySelector("span").textContent = orig;
      this.disabled = false;
    };
    utter.onerror = () => {
      this.querySelector("span").textContent = orig;
      this.disabled = false;
    };
    speechSynthesis.speak(utter);
  } else {
    setTimeout(() => {
      this.querySelector("span").textContent = orig;
      this.disabled = false;
    }, 1500);
  }
});

/* click example word to pronounce */
document.querySelector(".phonetics-detail-example")?.addEventListener("click", function () {
  const word = this.querySelector("strong")?.textContent?.trim();
  if (!word || typeof speechSynthesis === "undefined") return;

  speechSynthesis.cancel();
  const utter = new SpeechSynthesisUtterance(word);
  utter.lang = getSettingsAccent() === "us" ? "en-US" : "en-GB";
  utter.rate = 0.85;
  speechSynthesis.speak(utter);

  /* brief visual feedback */
  this.style.background = "rgba(40,199,183,0.12)";
  setTimeout(() => { this.style.background = ""; }, 300);
});

/* detail record button → record + score */
document.querySelector(".phonetics-record-btn")?.addEventListener("click", function () {
  const detail = this.closest(".phonetics-detail");
  const scoreDiv = detail.querySelector(".phonetics-score");
  const scoreValue = scoreDiv.querySelector(".phonetics-score-value");
  const scoreArc = scoreDiv.querySelector(".score-arc");
  const scoreLabel = scoreDiv.querySelector(".phonetics-score-label");

  if (this.classList.contains("recording")) return; /* already recording */

  /* start recording */
  this.classList.add("recording");
  this.querySelector("span").textContent = "正在录音...";
  scoreDiv.setAttribute("hidden", "");

  /* stop after 2s → show score */
  setTimeout(() => {
    this.classList.remove("recording");
    this.classList.add("scored");
    this.querySelector("span").textContent = "重新录音";

    /* generate realistic score (75-96) */
    const score = Math.floor(75 + Math.random() * 21);
    const circumference = 2 * Math.PI * 28; /* r=28 */
    const dash = (score / 100) * circumference;

    scoreValue.textContent = score;
    scoreArc.setAttribute("stroke-dasharray", `${dash} ${circumference}`);
    scoreArc.style.color =
      score >= 90 ? "#5F8B5F" : score >= 80 ? "#C49B3F" : "#c0392b";

    scoreLabel.textContent =
      score >= 90 ? "发音优秀！" : score >= 80 ? "发音良好" : "继续加油";

    scoreDiv.removeAttribute("hidden");

    /* if from recommendation, check for next phoneme */
    const selectedBtn = document.querySelector(".page-phonetics .phonetics-phonemes button.selected");
    const currentPhoneme = selectedBtn ? selectedBtn.dataset.phoneme : null;
    const detailWord = detail.querySelector(".phonetics-detail-example strong")?.textContent?.trim() || "";
    recordPronunciationScoreEvent({
      phonemes: currentPhoneme ? [currentPhoneme] : [],
      score,
      word: detailWord,
      source: "phonetics-record",
    });
    if (score >= 85 && buildReinforcementQueue()?.current?.type === "phoneme") {
      completeReinforcementTask("phoneme");
      setTimeout(() => {
        if (currentPage === "phonetics") switchPage("practice");
      }, 2200);
      return;
    }
    if (score >= 90 && recommendedPhonemes.length > 0 && currentPhoneme === recommendedPhonemes[0]) {
      recommendedPhonemes.shift();
      if (recommendedPhonemes.length > 0) {
        setTimeout(() => {
          const toast = document.createElement("div");
          toast.className = "makeup-toast";
          toast.textContent = "发音优秀！试试练下一个 /" + recommendedPhonemes[0] + "/";
          toast.setAttribute("role", "status");
          document.querySelector(".screen")?.appendChild(toast);
          requestAnimationFrame(() => {
            toast.classList.add("show");
            setTimeout(() => {
              toast.classList.remove("show");
              setTimeout(() => toast.remove(), 400);
            }, 2200);
          });
        }, 600);
      } else {
        recommendedPhonemes = [];
      }
    }
  }, 2000);
});

/* close detail + clear selection when leaving phonetics page */
const phPage = document.querySelector(".page-phonetics");
if (phPage) {
  const observer = new MutationObserver(() => {
    if (!phPage.classList.contains("active")) {
      closePhoneticsDetail({ clearSelection: true });
      /* clear recommended phonemes */
      recommendedPhonemes = [];
    }
  });
  observer.observe(phPage, { attributes: true, attributeFilter: ["class"] });
}

/* ════════════════════════════════════════════
   单词消消乐 (word-match) — Duolingo 风格配对
   ════════════════════════════════════════════ */

const wordPairSets = {
  course: [
    { en: "coffee", zh: "咖啡" }, { en: "morning", zh: "早晨" }, { en: "hello", zh: "你好" },
    { en: "water", zh: "水" }, { en: "apple", zh: "苹果" }, { en: "family", zh: "家庭" },
    { en: "school", zh: "学校" }, { en: "music", zh: "音乐" }, { en: "book", zh: "书" },
    { en: "friend", zh: "朋友" },
  ],
  daily: [
    { en: "apple", zh: "苹果" }, { en: "music", zh: "音乐" }, { en: "window", zh: "窗户" },
    { en: "garden", zh: "花园" }, { en: "book", zh: "书" }, { en: "water", zh: "水" },
    { en: "morning", zh: "早晨" }, { en: "family", zh: "家庭" }, { en: "phone", zh: "电话" },
    { en: "school", zh: "学校" },
  ],
  food: [
    { en: "coffee", zh: "咖啡" }, { en: "bread", zh: "面包" }, { en: "rice", zh: "米饭" },
    { en: "chicken", zh: "鸡肉" }, { en: "salad", zh: "沙拉" }, { en: "soup", zh: "汤" },
    { en: "cake", zh: "蛋糕" }, { en: "juice", zh: "果汁" }, { en: "cheese", zh: "奶酪" },
    { en: "sugar", zh: "糖" },
  ],
  travel: [
    { en: "travel", zh: "旅行" }, { en: "hotel", zh: "酒店" }, { en: "ticket", zh: "票" },
    { en: "station", zh: "车站" }, { en: "airport", zh: "机场" }, { en: "beach", zh: "海滩" },
    { en: "bridge", zh: "桥" }, { en: "map", zh: "地图" }, { en: "passport", zh: "护照" },
    { en: "museum", zh: "博物馆" },
  ],
  work: [
    { en: "office", zh: "办公室" }, { en: "meeting", zh: "会议" }, { en: "report", zh: "报告" },
    { en: "email", zh: "邮件" }, { en: "project", zh: "项目" }, { en: "client", zh: "客户" },
    { en: "deadline", zh: "截止日期" }, { en: "salary", zh: "工资" }, { en: "interview", zh: "面试" },
    { en: "contract", zh: "合同" },
  ],
};

let wmTheme = "course";
let wmRound = 1;
const wmMaxRounds = 3;
let wmRoundScores = [];
let wmCurrentPairs = [];

let wmState = {
  selectedLeft: null,
  selectedRight: null,
  matched: new Set(),
  locked: false,
  attempts: 0,
  correct: 0,
  timerSec: 0,
  timerInterval: null,
  started: false,
  streakCount: 0,
  bestStreak: 0,
};

const wmPage = document.querySelector(".page-word-match");
const wmBoard = wmPage?.querySelector(".wm-board");
const wmColLeft = wmPage?.querySelector(".wm-col-left");
const wmColRight = wmPage?.querySelector(".wm-col-right");
const wmTimerEl = wmPage?.querySelector(".wm-timer span");
const wmMatchedEl = wmPage?.querySelector(".wm-matched");
const wmTotalEl = wmPage?.querySelector(".wm-total-pairs");
wmComplete = wmPage?.querySelector(".wm-complete");
wmRoundEnd = wmPage?.querySelector(".wm-round-end");
const wmRoundInfo = wmPage?.querySelector(".wm-round-info strong");

const shuffleArr = (arr) => arr.sort(() => Math.random() - 0.5);

const startWMTimer = () => {
  if (wmState.timerInterval) return;
  wmState.timerInterval = setInterval(() => {
    wmState.timerSec++;
    const m = Math.floor(wmState.timerSec / 60);
    const s = wmState.timerSec % 60;
    if (wmTimerEl) wmTimerEl.textContent = `${m}:${String(s).padStart(2, "0")}`;
  }, 1000);
};

const stopWMTimer = () => {
  clearInterval(wmState.timerInterval);
  wmState.timerInterval = null;
};

const resetWMState = () => {
  stopWMTimer();
  wmState = {
    selectedLeft: null,
    selectedRight: null,
    matched: new Set(),
    locked: false,
    attempts: 0,
    correct: 0,
    timerSec: 0,
    timerInterval: null,
    started: false,
    streakCount: 0,
    bestStreak: 0,
  };
  if (wmTimerEl) wmTimerEl.textContent = "0:00";
  if (wmMatchedEl) wmMatchedEl.textContent = "0";
  if (wmComplete) wmComplete.setAttribute("hidden", "");
  if (wmRoundEnd) wmRoundEnd.setAttribute("hidden", "");
};

const getWMWordPairs = () => {
  const pool = wordPairSets[wmTheme] || wordPairSets.daily;
  const count = 8;
  const shuffled = shuffleArr([...pool]);
  return shuffled.slice(0, Math.min(count, pool.length));
};

const initWMGame = () => {
  resetWMState();
  if (!wmBoard) return;

  wmCurrentPairs = getWMWordPairs();

  if (wmTotalEl) wmTotalEl.textContent = wmCurrentPairs.length;
  if (wmRoundInfo) wmRoundInfo.textContent = "1";
  wmRound = 1;
  wmRoundScores = [];

  const leftOrder = shuffleArr(wmCurrentPairs.map((p, i) => ({ ...p, key: i })));
  const rightOrder = shuffleArr(wmCurrentPairs.map((p, i) => ({ ...p, key: i })));

  wmColLeft.innerHTML = leftOrder.map((p) =>
    `<button class="wm-tile" type="button" data-key="${p.key}" data-side="left">${p.en}</button>`
  ).join("");

  wmColRight.innerHTML = rightOrder.map((p) =>
    `<button class="wm-tile" type="button" data-key="${p.key}" data-side="right">${p.zh}</button>`
  ).join("");
};

const startNewWMRound = () => {
  stopWMTimer();
  wmState = {
    selectedLeft: null,
    selectedRight: null,
    matched: new Set(),
    locked: false,
    attempts: 0,
    correct: 0,
    timerSec: 0,
    timerInterval: null,
    started: false,
    streakCount: 0,
    bestStreak: 0,
  };
  if (wmTimerEl) wmTimerEl.textContent = "0:00";
  if (wmMatchedEl) wmMatchedEl.textContent = "0";
  if (wmTotalEl) wmTotalEl.textContent = wmCurrentPairs.length;
  if (wmRoundInfo) wmRoundInfo.textContent = `${wmRound}`;

  const leftOrder = shuffleArr(wmCurrentPairs.map((p, i) => ({ ...p, key: i })));
  const rightOrder = shuffleArr(wmCurrentPairs.map((p, i) => ({ ...p, key: i })));

  wmColLeft.innerHTML = leftOrder.map((p) =>
    `<button class="wm-tile" type="button" data-key="${p.key}" data-side="left">${p.en}</button>`
  ).join("");

  wmColRight.innerHTML = rightOrder.map((p) =>
    `<button class="wm-tile" type="button" data-key="${p.key}" data-side="right">${p.zh}</button>`
  ).join("");
};

const checkWMMatch = () => {
  try {
    if (wmState.selectedLeft === null || wmState.selectedRight === null) return;

  const leftBtn = wmColLeft.querySelector(`[data-key="${wmState.selectedLeft}"]`);
  const rightBtn = wmColRight.querySelector(`[data-key="${wmState.selectedRight}"]`);

  wmState.attempts++;

  if (wmState.selectedLeft === wmState.selectedRight) {
    /* correct */
    haptic.correct();
    wmState.correct++;
    wmState.streakCount++;
    if (wmState.streakCount > wmState.bestStreak) wmState.bestStreak = wmState.streakCount;
    wmState.matched.add(wmState.selectedLeft);

    leftBtn.classList.add("correct");
    rightBtn.classList.add("correct");

    setTimeout(() => {
      leftBtn.classList.add("matched");
      rightBtn.classList.add("matched");
    }, 300);

    if (wmMatchedEl) wmMatchedEl.textContent = wmState.correct;

    /* check round complete */
    if (wmState.correct === wmCurrentPairs.length) {
      stopWMTimer();
      const acc = Math.round((wmState.correct / wmState.attempts) * 100);
      wmRoundScores.push({ acc, time: wmState.timerSec, streak: wmState.bestStreak });

      if (wmRound < wmMaxRounds) {
        /* show round end */
        const abortToken = { aborted: false };
        wmPage._abortToken = abortToken;
        setTimeout(() => {
          if (abortToken.aborted) return;
          const m = Math.floor(wmState.timerSec / 60);
          const s = String(wmState.timerSec % 60).padStart(2, "0");
          if (wmRoundEnd) {
            wmRoundEnd.querySelector(".wm-round-time").textContent = `${m}:${s}`;
            wmRoundEnd.querySelector(".wm-round-acc").textContent = `${acc}%`;
            wmRoundEnd.querySelector(".wm-round-streak").textContent = wmState.bestStreak;
            wmRoundEnd.removeAttribute("hidden");
          }
        }, 400);
      } else {
        /* final round complete */
        setTimeout(() => {
          const totalTime = wmRoundScores.reduce((s, r) => s + r.time, 0) + wmState.timerSec;
          const totalAcc = Math.round(wmRoundScores.reduce((s, r) => s + r.acc, 0) / wmRoundScores.length);
          const bestStreak = Math.max(...wmRoundScores.map((r) => r.streak), wmState.bestStreak);
          const m = Math.floor(totalTime / 60);
          const ss = String(totalTime % 60).padStart(2, "0");
          completeFunRuntime("word_match");
          if (wmComplete) {
            wmComplete.querySelector(".wm-final-time").textContent = `${m}:${ss}`;
            wmComplete.querySelector(".wm-final-acc").textContent = `${totalAcc}%`;
            wmComplete.querySelector(".wm-final-score").textContent = `✦ ${bestStreak}`;
            wmComplete.removeAttribute("hidden");
          }
        }, 500);
      }
    }
  } else {
    /* wrong */
    haptic.wrong();
    wmState.streakCount = 0;
    leftBtn.classList.add("wrong");
    rightBtn.classList.add("wrong");
  }

  /* reset selection after delay */
  wmState.locked = true;
  const capturedLeft = wmState.selectedLeft;
  const capturedRight = wmState.selectedRight;
  const wasMatch = wmState.matched.has(capturedLeft);
  setTimeout(() => {
    leftBtn?.classList.remove("selected", "correct", "wrong");
    rightBtn?.classList.remove("selected", "correct", "wrong");
    wmState.selectedLeft = null;
    wmState.selectedRight = null;
    wmState.locked = false;
  }, wasMatch ? 400 : 500);
  } catch (err) {
    console.error("checkWMMatch error:", err);
  }
};

/* theme selector */
wmPage?.querySelector(".wm-theme")?.addEventListener("click", (e) => {
  const btn = e.target.closest("[data-wm-theme]");
  if (!btn) return;
  wmPage.querySelectorAll("[data-wm-theme]").forEach((b) => b.classList.remove("active"));
  btn.classList.add("active");
  wmTheme = btn.dataset.wmTheme;
  initWMGame();
});

wmBoard?.addEventListener("click", (e) => {
  const tile = e.target.closest(".wm-tile");
  if (!tile || wmState.locked) return;
  if (tile.classList.contains("matched") || tile.classList.contains("correct")) return;

  /* speak English word when tapping left tile */
  if (tile.dataset.side === "left" && typeof speechSynthesis !== "undefined") {
    speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(tile.textContent.trim());
    utter.lang = getSettingsAccent() === "us" ? "en-US" : "en-GB";
    utter.rate = 0.85;
    speechSynthesis.speak(utter);
  }

  /* start timer on first tap */
  if (!wmState.started) {
    wmState.started = true;
    startWMTimer();
  }

  const side = tile.dataset.side;
  const key = parseInt(tile.dataset.key);

  if (side === "left") {
    /* deselect previous left */
    if (wmState.selectedLeft !== null) {
      const prev = wmColLeft.querySelector(`[data-key="${wmState.selectedLeft}"]`);
      prev?.classList.remove("selected");
    }
    if (wmState.selectedLeft === key && wmState.selectedRight !== null) {
      /* tapping same left tile re-selects */
      wmState.selectedLeft = key;
      tile.classList.add("selected");
      checkWMMatch();
      return;
    }
    wmState.selectedLeft = key;
    tile.classList.add("selected");
  } else {
    /* deselect previous right */
    if (wmState.selectedRight !== null) {
      const prev = wmColRight.querySelector(`[data-key="${wmState.selectedRight}"]`);
      prev?.classList.remove("selected");
    }
    if (wmState.selectedRight === key && wmState.selectedLeft !== null) {
      wmState.selectedRight = key;
      tile.classList.add("selected");
      checkWMMatch();
      return;
    }
    wmState.selectedRight = key;
    tile.classList.add("selected");
  }

  /* if both sides selected, check match */
  if (wmState.selectedLeft !== null && wmState.selectedRight !== null) {
    checkWMMatch();
  }
});

/* restart button */
wmPage?.querySelector(".wm-restart-btn")?.addEventListener("click", () => {
  initWMGame();
});

/* next round button */
wmPage?.querySelector(".wm-next-round-btn")?.addEventListener("click", () => {
  wmRound++;
  /* abort any pending round-end/complete popups */
  if (wmPage._abortToken) wmPage._abortToken.aborted = true;
  wmRoundEnd?.setAttribute("hidden", "");
  startNewWMRound();
});

/* back / done button handled by global data-target handler */

/* re-init game when entering the page */
if (wmPage) {
  const wmObserver = new MutationObserver(() => {
    if (wmPage.classList.contains("active") && wmBoard?.children[0]?.children.length === 0) {
      initWMGame();
    } else if (!wmPage.classList.contains("active")) {
      stopWMTimer();
    }
  });
  wmObserver.observe(wmPage, { attributes: true, attributeFilter: ["class"] });

  /* initial load */
  if (wmPage.classList.contains("active")) {
    initWMGame();
  }
}

/* ════════════════════════════════════════════
   错题本页 (errorbook)
   ════════════════════════════════════════════ */

const EB_KEY = "yks_errorbook";

function isLegacyDemoErrorbook(value) {
  const expectedIds = ["eb1", "eb2", "eb3", "eb4", "eb5", "eb6"];
  return value && Number(value.correctedCount) === 12 &&
    Array.isArray(value.errors) && value.errors.length === expectedIds.length &&
    value.errors.every((entry, index) => entry && entry.id === expectedIds[index] && entry.mastered !== true);
}

/* seed data for first load */
function seedErrorbook() {
  const stored = STORE.getJSON(STORE.KEYS.ERRORBOOK, null);
  if (stored && !isLegacyDemoErrorbook(stored)) return;
  const seed = {
    correctedCount: 0,
    errors: []
  };
  try { STORE.setJSON(STORE.KEYS.ERRORBOOK, seed); } catch {}
}

/* render errorbook cards from localStorage data */
function renderErrorbookCards(ebData, filterCat) {
  const list = document.querySelector(".eb-list");
  if (!list) return;

  const context = window.LearningContextLinker?.buildCurrentLearningContext?.({ mistakeItems: ebData.errors || [] });
  const errors = window.LearningContextLinker?.enrichMistakeItems?.(ebData.errors || [], context) || ebData.errors || [];
  const visible = errors.filter(e => !e.mastered && (filterCat === "all" || !filterCat || e.cat === filterCat));

  const catLabels = { grammar: "语法", pronounce: "发音", spell: "拼写", colloc: "搭配" };

  list.innerHTML = visible.map(e => {
    const phonemeMatch = e.cat === 'pronounce' ? e.mistake.match(/^([θðfvszʃʒhptkbdɡtʃdʒtrdrtstdzmnŋlrwj]|iː|ɪ|e|æ|ɜː|ə|ʌ|uː|ʊ|ɔː|ɒ|ɑː|eɪ|aɪ|ɔɪ|əʊ|aʊ|ɪə|eə|ʊə)/) : null;
    const phoneme = phonemeMatch ? phonemeMatch[1] : '';
    return `
    <article class="eb-card" data-eb-cat="${e.cat}" data-eb-id="${e.id}" data-target-feature="${e.targetFeature || ''}" data-target-id="${e.targetId || ''}" data-practice-target="${e.practiceTarget || ''}" ${phoneme ? `data-eb-phoneme="${phoneme}"` : ''}>
      <div class="eb-card-head">
        <span class="eb-type-tag">${catLabels[e.cat] || e.cat}</span>
        <span class="eb-date">${e.date}</span>
      </div>
      <div class="eb-mistake">
        <span class="eb-label">你的${e.cat === 'pronounce' ? '发音' : e.cat === 'spell' ? '拼写' : e.cat === 'colloc' ? '搭配' : '回答'}</span>
        <strong>${e.mistake}</strong>
      </div>
      <div class="eb-correct">
        <span class="eb-label">正确${e.cat === 'pronounce' ? '发音' : e.cat === 'spell' ? '拼写' : e.cat === 'colloc' ? '搭配' : '表达'}</span>
        <strong>${e.correct}</strong>
      </div>
      <p class="eb-note">💡 ${e.note}</p>
      <div class="eb-card-actions">
        <button type="button">已掌握</button>
        <button class="mode-button" type="button">重新练习</button>
      </div>
    </article>
    `;
  }).join("");

  /* update category active state */
  document.querySelectorAll("[data-eb-cat]").forEach(b => {
    b.classList.toggle("active", b.dataset.ebCat === (filterCat || "all"));
  });

  return visible.length;
}

/* sync errorbook stats from localStorage */
function syncErrorbook() {
  seedErrorbook();
  let ebData;
  try {
    ebData = JSON.parse(STORE.get(STORE.KEYS.ERRORBOOK)) || { errors: [], correctedCount: 0 };
  } catch { ebData = { errors: [], correctedCount: 0 }; }

  /* render with current filter */
  const activeCat = document.querySelector("[data-eb-cat].active")?.dataset?.ebCat || "all";
  const reviewCount = renderErrorbookCards(ebData, activeCat);

  /* update stats */
  const statEls = document.querySelectorAll(".eb-stats article");
  if (statEls.length >= 3) {
    statEls[0].querySelector("strong").textContent = reviewCount;
    statEls[1].querySelector("strong").textContent = ebData.correctedCount;

    /* 连续正确 — 联动 streak */
    let streak = 0;
    try {
      const data = JSON.parse(STORE.get(STORE.KEYS.STREAK));
      if (data && data.days) streak = data.days;
    } catch {}
    statEls[2].querySelector("strong").textContent = streak + " 天";
  }

  /* toggle empty state */
  const allVisible = (ebData.errors || []).filter(e => !e.mastered).length;
  document.querySelector(".eb-empty")?.toggleAttribute("hidden", allVisible > 0);
  document.querySelector(".eb-categories")?.toggleAttribute("hidden", allVisible === 0);
  document.querySelector(".eb-actions-bar")?.toggleAttribute("hidden", allVisible === 0);
}

/* category filter */
document.querySelector(".eb-categories")?.addEventListener("click", (e) => {
  const btn = e.target.closest("button");
  if (!btn) return;
  const cat = btn.dataset.ebCat || "all";
  try {
    const ebData = JSON.parse(STORE.get(STORE.KEYS.ERRORBOOK));
    if (ebData) renderErrorbookCards(ebData, cat);
  } catch {}
  document.querySelectorAll("[data-eb-cat]").forEach((b) => b.classList.remove("active"));
  btn.classList.add("active");
});

/* card actions */
document.querySelector(".eb-list")?.addEventListener("click", (e) => {
  const btn = e.target.closest("button");
  if (!btn) return;
  const card = btn.closest(".eb-card");
  const text = btn.textContent.trim();
  const ebId = card?.dataset?.ebId;

  if (text === "已掌握" && ebId) {
    card.style.transition = "opacity 0.35s ease, transform 0.35s ease";
    card.style.opacity = "0";
    card.style.transform = "translateX(24px)";
    setTimeout(() => {
      try {
        const ebData = JSON.parse(STORE.get(STORE.KEYS.ERRORBOOK));
        if (ebData) {
          const err = ebData.errors.find(e => e.id === ebId);
          if (err && !err.mastered) {
            err.mastered = true;
            ebData.correctedCount = (ebData.correctedCount || 0) + 1;
          }
          STORE.setJSON(STORE.KEYS.ERRORBOOK, ebData);
          if (err?.cat === "grammar") completeReinforcementTask("grammar");
          const repairedTarget = window.LearningContextLinker?.enrichMistakeItems?.([err || {}], window.LearningContextLinker?.buildCurrentLearningContext?.())?.[0];
          window.LearningContextLinker?.recordActivity?.("mistake_repaired", {
            targetFeature: repairedTarget?.targetFeature || "mistake_book",
            targetId: repairedTarget?.targetId || ebId,
            sourceLessonId: repairedTarget?.sourceLessonId || null,
          });
        }
      } catch {}
      syncErrorbook();
    }, 350);
  } else if (text === "重新练习") {
    const ebData = STORE.getJSON(STORE.KEYS.ERRORBOOK, { errors: [] });
    const raw = (ebData.errors || []).find((item) => item.id === ebId) || {};
    const context = window.LearningContextLinker?.buildCurrentLearningContext?.({ mistakeItems: [raw] });
    const target = window.LearningContextLinker?.enrichMistakeItems?.([raw], context)?.[0];
    if (target) {
      openLearningRuntimeTarget(target);
    }
  }
});

/* retry all — 根据错题本内容智能跳转 */
document.querySelector(".eb-retry-all")?.addEventListener("click", () => {
  let hasGrammar = false;
  let hasPronounce = false;
  try {
    const ebData = JSON.parse(STORE.get(STORE.KEYS.ERRORBOOK));
    const activeErrors = (ebData?.errors || []).filter(e => !e.mastered);
    hasGrammar = activeErrors.some(e => e.cat === "grammar");
    hasPronounce = activeErrors.some(e => e.cat === "pronounce");
  } catch {}

  /* 优先级：语法错误 → 语法训练；发音错误 → 音标练习；其他 → 单词练习 */
  if (hasGrammar) {
    switchPage("grammar-training");
  } else if (hasPronounce) {
    switchPage("phonetics");
  } else {
    switchPage("word-practice");
  }
});

/* enter hook */
pageHooks.errorbook = {
  onEnter() {
    syncErrorbook();
  },
};

/* ════════════════════════════════════════════
   设置页 (settings)
   ════════════════════════════════════════════ */
/* toggle switches */
document.querySelectorAll(".toggle").forEach((toggle) => {
  toggle.addEventListener("click", () => {
    toggle.classList.toggle("on");
  });
});

/* segmented controls (每日目标 10/15/30) */
document.querySelectorAll(".segmented-control button").forEach((btn) => {
  btn.addEventListener("click", () => {
    const group = btn.closest(".segmented-control");
    group.querySelectorAll("button").forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
  });
});

/* small switches (US/UK, 小/中/大) */
document.querySelectorAll(".small-switch button").forEach((btn) => {
  btn.addEventListener("click", () => {
    const group = btn.closest(".small-switch");
    group.querySelectorAll("button").forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    /* accent switch also updates phonetics page */
    if (group.dataset.switch === "accent") {
      switchPhoneticsAccent(btn.dataset.accent);
    }
    /* fontsize switch syncs reader (global) */
    if (group.dataset.switch === "fontsize") {
      applyGlobalFontSize(parseInt(btn.dataset.font, 10));
    }
  });
});

/* ════════════════════════════════════════════
   课程页 (lesson) — Falou 4-step flow
   ════════════════════════════════════════════ */
const lessonStepNames = ["听", "说", "写", "挑战"];

function updateLessonStepStrip() {
  const strip = document.querySelector(".lesson-stage-strip");

  if (!strip) return;
  const spans = strip.querySelectorAll("span");
  spans.forEach((s, i) => {
    s.classList.remove("done", "active");
    if (i + 1 < lessonStep) s.classList.add("done");
    else if (i + 1 === lessonStep) s.classList.add("active");
  });

  /* hide all step cards */
  document.querySelectorAll(".lesson-step-card[data-step]").forEach((c) => c.setAttribute("hidden", ""));

  /* show current step card (steps 1-4) */
  if (lessonStep >= LESSON_STEP.LISTEN && lessonStep <= LESSON_STEP.CHALLENGE) {
    const card = document.querySelector(`.lesson-step-card[data-step="${lessonStep}"]`);
    if (card) card.removeAttribute("hidden");
  }
  /* step 5 = summary, handled by revealLessonSummary */
}

/* 学习流程前进：直接推进 lessonStep 全局状态（原 LessonFlowEngine 已移除） */
const advanceLessonStep = () => {
  try {
    /* 边界守卫：不越过 CHALLENGE */
    if (lessonStep >= LESSON_STEP.CHALLENGE) return;
    lessonStep++;

    /* 执行步骤进入动作 */
    if (lessonStep === LESSON_STEP.SPEAK) {
      speakIndex = 0;
      resetSpeakFlow();
    }
    if (lessonStep === LESSON_STEP.WRITE) {
      const input = document.querySelector(".wi-input");
      input?.focus();
    }
    updateLessonStepStrip();
  } catch (err) {
    console.error("advanceLessonStep error:", err);
  }
};

updateLessonStepStrip();

const revealLessonSummary = () => {
  /* hide all step cards */
  document.querySelectorAll(".lesson-step-card[data-step]").forEach((c) => c.setAttribute("hidden", ""));
  const extension = document.querySelector(".lesson-extension");
  const summary = document.querySelector(".lesson-summary");

  if (extension) extension.removeAttribute("hidden");
  if (summary) summary.removeAttribute("hidden");

  updateLessonStepStrip();

  /* randomise summary score slightly */
  const scoreEl = summary?.querySelector(".summary-score strong");
  if (scoreEl) scoreEl.textContent = Math.min(99, Math.max(60, coachBaseScore + Math.floor((Math.random() - 0.4) * 8)));

  /* 课程完成：记录每日课程计数 + 触发邀请奖励 */
  try {
    if (typeof onLessonComplete === "function") onLessonComplete();
  } catch (e) {}
};

/* step strip click */
document.querySelector(".lesson-stage-strip")?.addEventListener("click", (e) => {
  const span = e.target.closest("span");
  if (!span) return;
  const spans = Array.from(e.currentTarget.querySelectorAll("span"));
  const idx = spans.indexOf(span);
  if (idx < 0) return;
  const targetStep = idx + 1;
  /* allow going to any already-unlocked or next step (max step 4) */
  if (targetStep <= lessonStep + 1 && targetStep <= LESSON_STEP.CHALLENGE) {
    lessonStep = targetStep;
    if (lessonStep === LESSON_STEP.SPEAK) {
      speakIndex = 0;
      resetSpeakFlow();
    }
    if (lessonStep === LESSON_STEP.WRITE) {
      const input = document.querySelector(".wi-input");
      input?.focus(); /* 同步聚焦，保持用户手势链 */
    }
    updateLessonStepStrip();
  }
});

/* ── Lesson step-card interactions (delegated on the lesson page) ── */
const lessonPage = document.querySelector(".page-lesson-detail");
lessonPage?.addEventListener("click", (e) => {
  const btn = e.target.closest("button");
  if (!btn) return;

  /* replay / play button (any step card) */
  if (btn.closest(".step-kicker") && btn.querySelector("svg") && !btn.classList.contains("step-play-btn")) {
    const icon = btn.querySelector("svg");
    if (icon) { icon.style.transform = "scale(0.9)"; setTimeout(() => icon.style.transform = "", 160); }
    return;
  }

  /* Step 1: continue button */
  if (btn.closest(".step-action") && lessonStep === LESSON_STEP.LISTEN) {
    advanceLessonStep();
    return;
  }

  /* Step 3: typing check */
  if (btn.classList.contains("wa-reset")) {
    resetWriteInput();
    return;
  }
  if (btn.classList.contains("wa-check")) {
    checkWriteInput();
    return;
  }

  /* Step 3: hint reveal */
  if (btn.classList.contains("ws-hint-btn")) {
    revealWriteHint(btn);
    return;
  }

  /* Step 2 complete → advance to Step 3 (user tap = keyboard trigger) */
  if (btn.classList.contains("step2-done")) {
    step2Complete = false;
    advanceLessonStep();
    return;
  }

  /* push-talk (Step 2 & Step 4) */
  if (btn.closest(".push-talk-area")) {
    handlePushTalk(btn);
    return;
  }
});

/* Step 3: enable check button as user types, toggle prompt */
lessonPage?.addEventListener("input", (e) => {
  if (!e.target.classList.contains("wi-input")) return;
  const val = e.target.value.trim();
  const checkBtn = document.querySelector(".wa-check");
  if (checkBtn) checkBtn.disabled = val === "";
  /* show/hide prompt */
  const bubble = e.target.closest(".ws-input-bubble");
  if (bubble) bubble.classList.toggle("has-value", val !== "");
});

/* ── Step 2 Falou flow ── */
function resetSpeakFlow() {
  speakIndex = 0;
  step2Complete = false;
  const hint = document.querySelector(".low-score-hint");
  if (hint) hint.setAttribute("hidden", "");
  const score = document.querySelector(".speak-score");
  if (score) score.setAttribute("hidden", "");
  /* reset push-talk button back to normal */
  const pushBtn = document.querySelector(".step-speak .push-talk-button");
  if (pushBtn) {
    pushBtn.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 15a4 4 0 0 0 4-4V7a4 4 0 0 0-8 0v4a4 4 0 0 0 4 4Z"/><path d="M5 21a7 7 0 0 1 14 0"/></svg>';
    pushBtn.classList.remove("step2-done");
  }
  updateSpeakDisplay();
}

function updateSpeakDisplay() {
  const item = speakSequence[speakIndex];
  if (!item) return;

  /* update focus area */
  const label = document.querySelector(".sf-label");
  const word = document.querySelector(".sf-word");
  const hintEl = document.querySelector(".sf-hint");
  if (label) label.textContent = item.label;
  if (word) word.textContent = item.text;
  if (hintEl) hintEl.textContent = item.hint;

  /* update progress dots */
  const progress = document.querySelector(".speak-progress");
  if (progress) {
    progress.innerHTML = "";
    speakSequence.forEach((_, i) => {
      const dot = document.createElement("span");
      dot.className = "sp-dot";
      if (i < speakIndex) dot.classList.add("done");
      if (i === speakIndex) dot.classList.add("active");
      progress.appendChild(dot);
    });
  }
}

/* step2Complete declared at top of file (BUG-02 fix) */

function advanceSpeakItem() {
  speakIndex++;
  if (speakIndex < speakSequence.length) {
    /* show score briefly then transition */
    const score = document.querySelector(".speak-score");
    if (score) score.removeAttribute("hidden");
    setTimeout(() => {
      if (score) score.setAttribute("hidden", "");
      updateSpeakDisplay();
    }, 600);
  } else {
    /* Step 2 done — show "继续" button, wait for user tap */
    step2Complete = true;
    const pushBtn = document.querySelector(".step-speak .push-talk-button");
    if (pushBtn) {
      pushBtn.textContent = "继续写作";
      pushBtn.classList.add("step2-done");
    }
  }
}

/* ── Write input (Step 3) ── */
const TARGET_SENTENCE = "My name is Li Ming.";

function resetWriteInput() {
  const input = document.querySelector(".wi-input");
  const checkBtn = document.querySelector(".wa-check");
  const bubble = document.querySelector(".ws-you .ws-content");
  if (input) {
    input.value = "";
    input.focus();
  }
  if (bubble) bubble.classList.remove("correct-bubble", "wrong-bubble");
  if (checkBtn) {
    checkBtn.disabled = true;
    checkBtn.textContent = "检查";
    checkBtn.style.background = "";
    checkBtn.style.color = "";
  }
}

function checkWriteInput() {
  const input = document.querySelector(".wi-input");
  const checkBtn = document.querySelector(".wa-check");
  const bubble = document.querySelector(".ws-you .ws-content");
  if (!input) return;

  const userAnswer = input.value.trim();
  /* Normalize: collapse spaces, trim trailing period issues */
  const normalized = userAnswer.replace(/\s+/g, " ");
  const targetNorm = TARGET_SENTENCE.replace(/\s+/g, " ");

  if (normalized === targetNorm || normalized.replace(/\.$/, "") === targetNorm.replace(/\.$/, "")) {
    /* correct */
    haptic.correct();
    if (bubble) { bubble.classList.add("correct-bubble"); bubble.classList.remove("wrong-bubble"); }
    if (checkBtn) {
      checkBtn.textContent = "✓ 正确！";
      checkBtn.disabled = true;
      checkBtn.style.background = "var(--moss-500)";
      checkBtn.style.color = "#fff";
    }
    setTimeout(() => advanceLessonStep(), 700);
  } else {
    /* wrong */
    haptic.wrong();
    if (bubble) { bubble.classList.add("wrong-bubble"); bubble.classList.remove("correct-bubble"); }
    if (checkBtn) {
      checkBtn.textContent = "不对，再试试";
      checkBtn.style.background = "rgba(200,100,80,0.2)";
      checkBtn.style.color = "#a04030";
    }
    /* encouragement after wrong answer */
    const encEl = document.getElementById("wsHint");
    const encourageTexts = ["没关系，记住这个句子就好。", "别着急，多看一遍。", "已经很接近了，再试试。"];
    const encourage = encourageTexts[Math.floor(Math.random() * encourageTexts.length)];
    if (encEl) {
      encEl.textContent = encourage;
      encEl.removeAttribute("hidden");
    }
    setTimeout(() => {
      if (bubble) bubble.classList.remove("wrong-bubble");
      if (checkBtn) {
        checkBtn.textContent = "检查";
        checkBtn.style.background = "";
        checkBtn.style.color = "";
      }
      if (encEl) {
        encEl.textContent = "";
        encEl.setAttribute("hidden", "");
      }
    }, 1500);
  }
}

let hintTimer = null;

function revealWriteHint(btn) {
  const input = document.querySelector(".wi-input");
  if (!input) return;

  /* already revealing, ignore */
  if (hintTimer) return;

  /* save current user input */
  const previous = input.value;

  /* show answer in the bubble */
  input.value = TARGET_SENTENCE;
  input.style.color = "var(--moss-600)";

  hintTimer = setTimeout(() => {
    input.value = previous;
    input.style.color = "";
    hintTimer = null;
    input.focus();
  }, 1000);
}

function handlePushTalk(btn) {
  if (!btn.classList.contains("push-talk-button")) return;
  btn.style.transform = "scale(0.92)";
  btn.style.background = "var(--moss-200)";
  setTimeout(() => {
    btn.style.transform = "";
    btn.style.background = "";
    const score = Math.min(94, Math.max(50, coachBaseScore - 15 + Math.floor((Math.random() - 0.4) * 12)));
    coachBaseScore = Math.round(coachBaseScore * 0.9 + score * 0.1);

    if (lessonStep === LESSON_STEP.SPEAK) {
      /* Step 2: AI graded speaking — must pass ≥60 to advance */
      if (score >= 60) {
        lessonLowScoreCount = 0;
        const hint = document.querySelector(".low-score-hint");
        if (hint) hint.setAttribute("hidden", "");
        const scoreEl = document.querySelector(".speak-score strong");
        if (scoreEl) scoreEl.textContent = score;
        advanceSpeakItem();
      } else {
        recordLessonLowScore();
        persistWeakPoints();
        if (lessonLowScoreCount >= 3) {
          const hint = document.querySelector(".low-score-hint");
          if (hint) {
            hint.innerHTML = `<p>这句话有点长，先把这几个词读准？</p>
            <span class="ls-syllables"><em>my</em><em>name</em><em>is</em></span>
            <button type="button" class="small-ghost">逐个练习</button>`;
            hint.removeAttribute("hidden");
          }
        }
      }
    } else if (lessonStep === LESSON_STEP.CHALLENGE) {
      /* Step 4: free response, no gate */
      setTimeout(() => advanceLessonStep(), 400);
    }
  }, 800);
}

/* push-to-talk — delegated on lesson page for multiple buttons */
let pushTimer = null;
let activePushBtn = null;

lessonPage?.addEventListener("pointerdown", (e) => {
  const btn = e.target.closest(".push-talk-button");
  if (!btn) return;
  haptic.recordStart();
  activePushBtn = btn;
  btn.classList.add("recording");
  btn.querySelector("span").textContent = "正在听...";
  btn.setAttribute("aria-label", "正在录音");

  pushTimer = setTimeout(() => {
    if (!activePushBtn) return;
    activePushBtn.classList.remove("recording");
    const score = Math.min(95, Math.max(45, coachBaseScore - 20 + Math.floor((Math.random() - 0.4) * 10)));
    activePushBtn.querySelector("span").textContent = `得分 ${score}`;
    activePushBtn.setAttribute("aria-label", `得分 ${score}`);

    if (lessonStep === LESSON_STEP.SPEAK) {
      if (score < 60) {
        recordLessonLowScore();
        persistWeakPoints();
        if (lessonLowScoreCount >= 3) {
          const hint = document.querySelector(".low-score-hint");
          if (hint) {
            hint.innerHTML = `<p>这句话有点长，先把这几个词读准？</p>
            <span class="ls-syllables"><em>my</em><em>name</em><em>is</em></span>
            <button type="button" class="small-ghost">逐个练习</button>`;
            hint.removeAttribute("hidden");
          }
        }
      } else {
        lessonLowScoreCount = 0;
        const hint = document.querySelector(".low-score-hint");
        if (hint) hint.setAttribute("hidden", "");
        const scoreEl = document.querySelector(".speak-score strong");
        if (scoreEl) scoreEl.textContent = score;
        advanceSpeakItem();
      }
    } else if (lessonStep === LESSON_STEP.CHALLENGE) {
      setTimeout(() => advanceLessonStep(), 400);
    }

    /* reset label after a moment */
    setTimeout(() => {
      if (activePushBtn) {
        activePushBtn.querySelector("span").textContent = "按住说话";
        activePushBtn.setAttribute("aria-label", "按住说话");
        activePushBtn = null;
      }
    }, 1500);
  }, 1600);
});

lessonPage?.addEventListener("pointerup", () => {
  if (pushTimer) { clearTimeout(pushTimer); pushTimer = null; }
  if (activePushBtn?.classList.contains("recording")) {
    activePushBtn.classList.remove("recording");
    activePushBtn.querySelector("span").textContent = "按住说话";
    activePushBtn = null;
  }
});

lessonPage?.addEventListener("pointerleave", (e) => {
  /* fire when pointer leaves the lesson page entirely — cancel any active push-talk */
  if (pushTimer) { clearTimeout(pushTimer); pushTimer = null; }
  if (activePushBtn?.classList.contains("recording")) {
    activePushBtn.classList.remove("recording");
    activePushBtn.querySelector("span").textContent = "按住说话";
    activePushBtn = null;
  }
});

/* summary → navigate */
document.querySelector(".lesson-summary")?.addEventListener("click", (e) => {
  const btn = e.target.closest("button");
  if (!btn) return;
  const target = btn.dataset.target;
  if (target) {
    /* reset lesson state for next visit */
    lessonStep = LESSON_STEP.LISTEN;
    lessonLowScoreCount = 0;
    persistWeakPoints();
    speakIndex = 0;
    updateLessonStepStrip();
    /* restore normal layout */
    document.querySelector(".lesson-stage-strip")?.removeAttribute("hidden");
    document.querySelector(".lesson-extension")?.setAttribute("hidden", "");
    document.querySelector(".lesson-summary")?.setAttribute("hidden", "");
    resetSpeakFlow();
    resetWriteInput();
    const h1 = document.querySelector(".page-lesson-detail .sub-nav h1");
    if (h1) h1.textContent = "自我介绍";
    switchPage(target);
  }
});

/* lesson extension buttons */
document.querySelector(".lesson-extension")?.addEventListener("click", (e) => {
  const btn = e.target.closest("button");
  if (!btn) return;
  const target = btn.dataset.target;
  if (target) switchPage(target);
});

/* ════════════════════════════════════════════
   词库页 (vocab)
   ════════════════════════════════════════════ */

function syncVocabularyTrainingAvailability(words) {
  const action = document.querySelector(".page-vocab [data-target='word-practice']")
    || document.querySelector("[data-target='word-practice']");
  if (!action) return;
  const available = Array.isArray(words) && words.length > 0;
  action.disabled = !available;
  action.setAttribute("aria-disabled", String(!available));
  action.textContent = available ? "开始训练" : "暂无可训练单词";
}

function syncVocab() {
  let store;
  try { store = STORE.getJSON(STORE.KEYS.WORDS, {}); }
  catch { store = {}; }

  const vocabularyState = getVocabularyTrainingState(Object.values(store));
  const words = vocabularyState.tracked;
  syncVocabularyTrainingAvailability(words);
  const dueWords = vocabularyState.review;
  const focusWords = vocabularyState.focus;
  const masteredWords = vocabularyState.mastered;
  const newWords = getNewVocabularyItems(vocabularyState);
  const setVocabCount = (id, value) => {
    const el = document.getElementById(id);
    if (el) el.textContent = String(value);
  };
  setVocabCount("vocabReviewCount", dueWords.length);
  setVocabCount("vocabFocusCount", focusWords.length);
  setVocabCount("vocabMasteredCount", masteredWords.length);

  /* render word list */
  const list = document.querySelector(".word-list");
  if (list) {
    const sourceLabels = { course: "课程", reading: "阅读", lookup: "查词" };
    list.innerHTML = words.length === 0 ? "" : words.map(w => {
      const rawStatus = vocabularyState.byText[w.text]?.status || "";
      const status = rawStatus === "due" ? "review" : rawStatus;
      let tagClass = "";
      let tagText = "";
      if (status === "review") { tagClass = "review"; tagText = "待复习"; }
      else if (status === "focus") { tagClass = "warn"; tagText = "需加强"; }
      else if (status === "mastered") { tagClass = ""; tagText = "已掌握"; }
      else { tagClass = ""; tagText = sourceLabels[w.type] || (w.type || ""); }
      return `
        <article data-vocab-status="${status || "none"}">
          <div><strong>${w.text}</strong><span>${w.trans || ""} · ${w.type || ""}</span></div>
          <em class="${tagClass}">${tagText}</em>
        </article>`;
    }).join("");
    /* show/hide empty state */
    document.querySelector(".vocab-empty")?.toggleAttribute("hidden", words.length > 0);
    document.querySelector(".vocab-no-results")?.setAttribute("hidden", "");
  }

  renderVocabNewSection(newWords.length);
  vocabReviewDeck = buildVocabDeckFromItems(newWords).slice(0, 20);
  /* update review deck from real data */
  const candidates = [];
  if (candidates.length > 0) {
    vocabReviewDeck.length = 0;
    candidates.forEach(w => {
      const nextLabel = srNextReviewLabel(w);
      vocabReviewDeck.push({
        word: w.text,
        phonetic: w.trans || "",
        meaning: w.trans || "",
        source: (w.type === "course" ? "课程" : w.type === "reading" ? "阅读" : "查词") + (w.count ? " · 出现" + w.count + "次" : ""),
        nextReview: nextLabel
      });
    });
  }
  vocabReviewIndex = 0;
  vocabKnown = 0;
  vocabUnknown = 0;
  updateFlashCard();
  updateVocabFlashCardMeta();
  document.querySelector(".vocab-review-done")?.setAttribute("hidden", "");
  if (vocabReviewDeck.length > 0) {
    document.querySelector(".flash-card")?.removeAttribute("hidden");
  } else {
    document.querySelector(".flash-card")?.setAttribute("hidden", "");
  }

  document.querySelector(".vocab-tabs button.active")?.click();
}

/* ═══ 间隔重复引擎（莱特纳盒子）═══ */
const SR_INTERVALS = [0, 1, 2, 4, 7, 15, 30]; // 档位对应天数，档0=当天
const SR_MAX_BOX = SR_INTERVALS.length - 1;

function getVocabularyTrainingState(words, now = Date.now()) {
  const readModel = window.VocabularyMemoryReadModel;
  const learningState = window.LearningState?.getLearningState?.();
  const projection = readModel?.buildVocabularyMemoryReadModel?.({
    memoryItems: learningState?.memoryItems || {},
    legacyWords: Array.isArray(words) ? words : [],
    now
  });
  const empty = { tracked: [], review: [], focus: [], new: [], learning: [], mastered: [], suspended: [], byText: {} };
  if (!projection) return empty;

  const state = {
    tracked: projection.items,
    review: projection.dueItems,
    focus: projection.focusItems,
    new: projection.newItems,
    learning: projection.learningItems,
    mastered: projection.masteredItems,
    suspended: projection.suspendedItems,
    byText: {}
  };
  projection.allItems.forEach((word) => {
    const textKey = String(word.text || "").trim().toLowerCase();
    if (textKey) state.byText[textKey] = { word, status: word.category, nextReviewAt: word.nextReviewAt };
  });
  return state;
}

function getNewVocabularyItems(vocabularyState = {}) {
  const seen = new Set();
  return (Array.isArray(vocabularyState.new) ? vocabularyState.new : [])
    .filter((item) => {
      const key = item?.itemKey || `word:${String(item?.text || "").trim().toLowerCase()}`;
      if (!key || seen.has(key)) return false;
      seen.add(key);
      return true;
    });
}

function renderVocabNewSection(count) {
  const section = document.querySelector(".vocab-new-section");
  const countEl = document.getElementById("vocabNewCount");
  const hasNew = Number(count) > 0;
  if (countEl) countEl.textContent = String(Math.max(0, Number(count) || 0));
  if (section) section.toggleAttribute("hidden", !hasNew);
}

function getWordPracticeSummary(words, trainingWords, now = Date.now()) {
  const records = Array.isArray(words) ? words : [];
  const trainingState = getVocabularyTrainingState(records, now);
  const currentDate = new Date(now);
  const practicedTodayCount = trainingState.tracked.filter((word) => {
    const completedAt = typeof word.lastCompletedAt === "string"
      ? Date.parse(word.lastCompletedAt)
      : Number(word.lastCompletedAt);
    if (!Number.isFinite(completedAt)) return false;
    const completedDate = new Date(completedAt);
    return completedDate.getFullYear() === currentDate.getFullYear()
      && completedDate.getMonth() === currentDate.getMonth()
      && completedDate.getDate() === currentDate.getDate();
  }).length;
  const coreWordCount = Array.isArray(trainingWords)
    ? trainingWords.filter((word) => word && typeof word.word === "string" && word.word.trim()).length
    : 0;

  return {
    coreWordCount,
    practicedTodayCount,
    reviewCount: trainingState.review.length
  };
}

/* 计算某个词的下次到期时间 */
function srNextDue(word) {
  const days = SR_INTERVALS[word.box || 0];
  if (days === 0) return (word.lastSeen || Date.now()) + 4 * 3600000; // 4小时后
  return (word.lastSeen || Date.now()) + days * 86400000;
}

/* 获取今天需要复习的单词列表 */
function upsertLegacyVocabularyMetadata(input = {}) {
  const adapter = window.VocabularyLegacyMetadataAdapter;
  if (!adapter || typeof adapter.upsertVocabularyLegacyMetadata !== "function") return null;
  const store = STORE.getJSON(STORE.KEYS.WORDS, {});
  const result = adapter.upsertVocabularyLegacyMetadata(store, input);
  if (result?.changed) {
    STORE.setJSON(STORE.KEYS.WORDS, result.records);
    window.LearningState?.syncLegacyWordMemory?.(result.records);
  }
  return result;
}

function srGetDueWords() {
  const store = STORE.getJSON(STORE.KEYS.WORDS, {});
  const now = Date.now();
  const vocabularyState = getVocabularyTrainingState(Object.values(store), now);
  return [...vocabularyState.focus, ...vocabularyState.review];
}

/* 复习后更新单词状态：knew=true表示"认识" */
function srReviewWord(text, knew, context = {}) {
  const key = String(text || "").toLowerCase().trim();
  if (!key) return;
  recordVocabularyEvidence({
    type: context.evidenceType || (knew ? "vocabulary_recall_correct" : "vocabulary_recall_wrong"),
    word: text,
    source: context.source || "word_training_runtime_v1",
    lessonId: context.lessonId || null,
    courseId: context.courseId || null,
    hintUsed: context.hintUsed === true,
    score: knew ? 1 : 0,
    quality: context.quality || null
  });
  upsertLegacyVocabularyMetadata({
    text: String(text || "").trim(),
    trans: context.trans || "",
    type: context.type || "word-practice",
    source: context.source || "word_training_runtime_v1",
    lessonId: context.lessonId || null,
    courseId: context.courseId || null
  });
}

function recordVocabularyEvidence(input = {}) {
  const word = String(input.word || "").trim();
  const type = String(input.type || "").trim();
  if (!word || !type) return null;
  try {
    return window.LearningState?.recordVocabularyMemoryEvidence?.({
      type,
      word,
      lemma: input.lemma || null,
      source: input.source || "word_training_runtime_v1",
      articleId: input.articleId || null,
      lessonId: input.lessonId || null,
      courseId: input.courseId || null,
      hintUsed: input.hintUsed === true,
      attemptCount: Number.isFinite(input.attemptCount) ? input.attemptCount : null,
      score: Number.isFinite(input.score) ? input.score : null,
      quality: input.quality || null,
      timestamp: input.timestamp || new Date().toISOString(),
      eventId: input.eventId || null
    }) || null;
  } catch (error) {
    console.warn("[memory] vocabulary evidence skipped", error);
    return null;
  }
}

function recordWordPracticeResult(word, knew, options = {}) {
  if (!word?.word) return;
  srReviewWord(word.word, knew, {
    trans: word.meaning || "",
    type: "word-practice",
    evidenceType: options.evidenceType || (knew ? "vocabulary_recall_correct" : "vocabulary_recall_wrong"),
    hintUsed: options.hintUsed === true,
    quality: options.quality || null,
    source: options.source || "word_training_runtime_v1"
  });
  syncWordPractice();
}

/* 生成"下次复习"的展示文字 */
function srNextReviewLabel(word) {
  const days = SR_INTERVALS[word.box || 0];
  if (days === 0) return "今天";
  if (days === 1) return "明天";
  return days + "天后";
}

/* ── 从实际数据动态生成复习卡片（替代硬编码） ── */
function buildVocabDeckFromItems(items = []) {
  const sourceLabels = { course: "课程", reading: "阅读", lookup: "查词" };
  const seen = new Set();
  return items
    .filter((item) => {
      const key = item?.itemKey || `word:${String(item?.text || "").trim().toLowerCase()}`;
      if (!key || seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .map((w) => ({
      itemKey: w.itemKey,
      word: w.text,
      phonetic: w.phonetic || "",
      meaning: w.meaning || w.trans || "",
      category: w.category,
      isNew: w.category === "new",
      source: sourceLabels[w.source] || sourceLabels[w.type] || w.source || w.type || "课程",
      nextReview: w.category === "new" ? "新词" : srNextReviewLabel(w),
    }));
}

function buildVocabReviewDeck() {
  const store = STORE.getJSON(STORE.KEYS.WORDS, {});
  const vocabularyState = getVocabularyTrainingState(Object.values(store), Date.now());
  const candidates = [...vocabularyState.focus, ...vocabularyState.review, ...vocabularyState.new]
    .filter((word, index, items) => items.findIndex((item) => item.itemKey === word.itemKey) === index)
    .slice(0, 20);
  const sourceLabels = { course: "课程", reading: "阅读", lookup: "查词" };
  return candidates.map(w => ({
    itemKey: w.itemKey,
    word: w.text,
    phonetic: w.phonetic || "",
    meaning: w.meaning || "",
    category: w.category,
    isNew: w.category === "new",
    source: sourceLabels[w.source] || sourceLabels[w.type] || "课程",
    nextReview: w.category === "new" ? "新词" : srNextReviewLabel(w),
  }));
}

let vocabReviewDeck = buildVocabReviewDeck();
let vocabReviewIndex = 0;
let vocabKnown = 0;
let vocabUnknown = 0;

function stripHtmlText(value) {
  return String(value || "").replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
}

function cloneWordPracticeEntry(entry) {
  return {
    ...entry,
    phonics: Array.isArray(entry.phonics) ? entry.phonics.map((part) => ({ ...part })) : [],
    syllables: Array.isArray(entry.syllables) ? entry.syllables.slice() : [],
    listenOpts: Array.isArray(entry.listenOpts) ? entry.listenOpts.slice() : [],
    useOpts: Array.isArray(entry.useOpts) ? entry.useOpts.slice() : [],
  };
}

function buildWordPracticeEntryFromReview(item, index) {
  const fallback = wpCoreDeck[index % Math.max(wpCoreDeck.length, 1)] || {};
  const word = String(item?.word || "").trim();
  const meaning = stripHtmlText(item?.meaning) || word;
  const distractors = wpCoreDeck
    .map((entry) => stripHtmlText(entry.meaning).split(/[;；,，]/)[0])
    .filter((text) => text && text !== meaning)
    .slice(0, 3);
  const useOpts = [meaning, ...distractors].slice(0, 4);
  while (useOpts.length < 4) useOpts.push(word);
  return {
    ...cloneWordPracticeEntry(fallback),
    itemKey: item.itemKey || `word:${word.toLowerCase()}`,
    word,
    phonetic: String(item?.phonetic || ""),
    meaning,
    example: fallback.example || word,
    exampleCn: fallback.exampleCn || meaning,
    syllables: Array.isArray(fallback.syllables) && fallback.syllables.length ? fallback.syllables.slice() : [word],
    listenOpts: [word, ...wpCoreDeck.map((entry) => entry.word).filter((text) => text && text !== word)].slice(0, 3),
    useContext: fallback.useContext || word,
    useOpts,
    useCorrect: 0,
    wordLen: Array.from(word).length,
    source: item.source,
    nextReview: item.nextReview,
    isNew: item.isNew === true || item.category === "new",
  };
}

function buildWordPracticeDeck(reviewItems = buildVocabReviewDeck()) {
  const seen = new Set();
  const dynamic = reviewItems
    .filter((item) => item?.itemKey && !seen.has(item.itemKey) && seen.add(item.itemKey))
    .map((item, index) => buildWordPracticeEntryFromReview(item, index));
  const core = wpCoreDeck
    .filter((entry) => {
      const key = `word:${String(entry.word || "").trim().toLowerCase()}`;
      if (!key || seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .map(cloneWordPracticeEntry);
  return [...dynamic, ...core];
}

function refreshVocabReviewDeck() {
  vocabReviewDeck = buildVocabReviewDeck();
  const nextDeck = buildWordPracticeDeck(vocabReviewDeck);
  wpDeck.length = 0;
  nextDeck.forEach((entry) => wpDeck.push(entry));
  wpTotal = wpDeck.length;
  wpRealTotal = wpDeck.length;
  if (wpIndex >= wpTotal) wpIndex = 0;
  return wpDeck;
}

function updateVocabDetailCard() {
  const detail = document.querySelector(".word-detail-card");
  if (!detail) return;
  const current = vocabReviewDeck[vocabReviewIndex] || vocabReviewDeck[0];
  if (!current) return;
  const title = detail.querySelector(".detail-head strong");
  const sub = detail.querySelector(".detail-head small");
  const sources = detail.querySelectorAll(".detail-sources span");
  if (title) title.textContent = current.word || "coffee";
  if (sub) sub.textContent = `${getDisplayPhonetic(current.phonetic || "")} · ${current.meaning || ""}`.trim();
  if (sources[0]) sources[0].textContent = current.source || "课程";
  if (sources[1]) sources[1].textContent = "下次复习：" + (current.nextReview || "今晚");
}
const updateFlashCard = () => {
  const card = document.querySelector(".flash-card");
  if (!card) return;

  if (vocabReviewIndex >= vocabReviewDeck.length) {
    /* all cards done */
    card.setAttribute("hidden", "");
    const summary = document.querySelector(".vocab-review-summary");
    if (summary) summary.setAttribute("hidden", "");
    const done = document.querySelector(".vocab-review-done");
    if (done) {
      done.removeAttribute("hidden");
      done.querySelector("span").textContent = `认识 ${vocabKnown} 张 · 不认识 ${vocabUnknown} 张`;
      done.querySelector("p").textContent = `${vocabUnknown} 张不认识的卡已安排到明天复习。`;
    }
    return;
  }

  const w = vocabReviewDeck[vocabReviewIndex];
  card.querySelector("h2").textContent = w.word;
  card.querySelector("span").textContent = `${getDisplayPhonetic(w.phonetic)} · ${w.meaning}`;
  card.querySelector("small").textContent = `来自 ${w.source} · 下次复习：${w.nextReview}`;
};

/* flash card 不认识 / 认识 */
function updateVocabFlashCardMeta() {
  const card = document.querySelector(".flash-card");
  const w = vocabReviewDeck[vocabReviewIndex];
  const meta = card?.querySelector("small");
  if (!card || !w || !meta || card.hasAttribute("hidden")) return;
  const sourceLabel = w.source ? `来自${w.source}` : "来自课程";
  meta.textContent = w.isNew
    ? `${sourceLabel} · 新词`
    : `${sourceLabel} · 下次复习：${w.nextReview}`;
}

document.querySelector(".flash-card")?.addEventListener("click", (e) => {
  const btn = e.target.closest("button");
  if (!btn) return;

  const text = btn.textContent.trim();
  const w = vocabReviewDeck[vocabReviewIndex];
  if (!w) return;

  const knew = (text === "认识");
  srReviewWord(w.word, knew);

  // 如果用户不认识这个单词，记录为薄弱单词
  if (!knew) {
    addWeakWord(w.word);
  } else {
    // 如果用户认识，清除该单词的薄弱标记
    clearWeakWord(w.word);
  }

  if (w.isNew) {
    syncVocab();
    return;
  }

  if (knew) vocabKnown++; else vocabUnknown++;
  vocabReviewIndex++;
  updateFlashCard();
  updateVocabFlashCardMeta();
});

/* word list item click → detail card */
document.querySelector(".word-list")?.addEventListener("click", (e) => {
  const article = e.target.closest("article");
  if (!article) return;

  const strong = article.querySelector("strong");
  const span = article.querySelector("div > span");
  if (!strong) return;

  const detail = document.querySelector(".word-detail-card");
  if (!detail) return;

  detail.querySelector(".detail-head strong").textContent = strong.textContent;
  const phoneticMeaning = span?.textContent || "";
  detail.querySelector(".detail-head small").textContent = phoneticMeaning;
  /* keep the training card anchored while updating the selected word */
  document.querySelector(".word-list")?.removeAttribute("hidden");
  document.querySelector(".vocab-tabs")?.removeAttribute("hidden");
  document.querySelector(".vocab-source-tabs")?.removeAttribute("hidden");
  detail.removeAttribute("hidden");
});

/* word detail card actions */
document.querySelector(".word-detail-card")?.addEventListener("click", (e) => {
  const btn = e.target.closest("button");
  if (!btn) return;
  const text = btn.textContent.trim();

  if (text === "打开查词") {
    screen?.classList.remove("search-open");
    
    /* 填充 dictionary-sheet 内容 */
    const detail = document.querySelector(".word-detail-card");
    const word = detail?.querySelector(".detail-head strong")?.textContent?.trim() || "coffee";
    const dictSheet = document.querySelector(".dictionary-sheet");
    
    if (dictSheet) {
      /* 从 mockDictionary 获取单词数据 */
      const entry = mockDictionary[word.toLowerCase()];
      
      if (entry) {
        /* 填充单词和音标 */
        const wordRow = dictSheet.querySelector(".dict-word-row");
        if (wordRow) {
          const wordMain = wordRow.querySelector(".dict-word-main");
          const h2 = wordMain?.querySelector("h2");
          const phoneticP = wordRow.querySelector("p");
          const playBtn = wordMain?.querySelector(".dict-word-play-btn");
          if (h2) h2.textContent = word;
          if (phoneticP) phoneticP.textContent = getDisplayPhonetic(entry.phonetic);
          if (playBtn) playBtn.dataset.text = word;
        }
        
        /* 填充释义 */
        const definitionList = dictSheet.querySelector(".definition-list");
        if (definitionList && entry.meaning) {
          definitionList.innerHTML = `
            <p><span>n.</span> ${entry.meaning}</p>
            <p><span>场景</span> 点单、寒暄、休息时间常用</p>
            <p><span>记忆</span> 常和 cup of / hot / iced 一起出现</p>
          `;
        }
        
        /* 只保留一个例句并带播放按钮 */
        const exampleContainer = dictSheet.querySelector(".dict-meta");
        if (exampleContainer) {
          /* 删除所有 example-box */
          dictSheet.querySelectorAll(".example-box").forEach(el => el.remove());
          
          /* 添加一个新的 example-box */
          if (entry.examples && entry.examples.length > 0) {
            const [en, zh] = entry.examples[0];
            const exampleBox = document.createElement("div");
            exampleBox.className = "example-box";
            exampleBox.innerHTML = `
              <strong>${en}<button type="button" class="dict-example-play-btn" aria-label="播放例句发音" data-text="${en.replace(/"/g, '&quot;')}"><svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg></button></strong>
              <span>${zh}</span>
            `;
            /* 插入到 dict-meta 之后 */
            exampleContainer.after(exampleBox);
          }
        }
      }
    }
    
    document.querySelector(".dictionary-sheet")?.removeAttribute("hidden");
    screen?.classList.add("sheet-open");
  } else if (text === "开始训练") {
    /* hide detail, go to word-practice */
    document.querySelector(".word-detail-card")?.removeAttribute("hidden");
    document.querySelector(".word-list")?.removeAttribute("hidden");
    document.querySelector(".vocab-tabs")?.removeAttribute("hidden");
    document.querySelector(".vocab-source-tabs")?.removeAttribute("hidden");

    const detail = document.querySelector(".word-detail-card");
    const selectedWord = detail?.querySelector(".detail-head strong")?.textContent?.trim() || "";
    if (selectedWord) {
      const targetIndex = wpDeck.findIndex(w => w.word === selectedWord);
      if (targetIndex >= 0) {
        wpIndex = targetIndex;
      }
    }

    switchPage("word-practice");
  }
});

/* 查词弹窗的播放按钮功能 - 使用事件委托 */
document.addEventListener("click", function(e) {
  const dictSheet = document.querySelector(".dictionary-sheet");
  if (!dictSheet || dictSheet.hasAttribute("hidden")) return;
  
  /* 单词播放按钮 */
  const wordPlayBtn = e.target.closest(".dict-word-play-btn");
  if (wordPlayBtn) {
    /* 切换播放状态 */
    if (wordPlayBtn.classList.contains("playing")) {
      wordPlayBtn.classList.remove("playing");
      if ('speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
      return;
    }
    
    /* 停止其他播放 */
    dictSheet.querySelectorAll(".dict-word-play-btn, .dict-example-play-btn").forEach(btn => {
      btn.classList.remove("playing");
    });
    
    const word = wordPlayBtn.dataset.text || dictSheet.querySelector(".dict-word-row h2")?.textContent;
    if (word && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      wordPlayBtn.classList.add("playing");
      const utterance = new SpeechSynthesisUtterance(word);
      utterance.lang = getSettingsAccent() === "us" ? "en-US" : "en-GB";
      utterance.rate = 0.85;
      utterance.onend = () => wordPlayBtn.classList.remove("playing");
      utterance.onerror = () => wordPlayBtn.classList.remove("playing");
      window.speechSynthesis.speak(utterance);
    }
    return;
  }
  
  /* 例句播放按钮 */
  const examplePlayBtn = e.target.closest(".dict-example-play-btn");
  if (examplePlayBtn) {
    /* 切换播放状态 */
    if (examplePlayBtn.classList.contains("playing")) {
      examplePlayBtn.classList.remove("playing");
      if ('speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
      return;
    }
    
    /* 停止其他播放 */
    dictSheet.querySelectorAll(".dict-word-play-btn, .dict-example-play-btn").forEach(btn => {
      btn.classList.remove("playing");
    });
    
    const text = examplePlayBtn.dataset.text;
    if (text && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      examplePlayBtn.classList.add("playing");
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = getSettingsAccent() === "us" ? "en-US" : "en-GB";
      utterance.rate = 0.8;
      utterance.onend = () => examplePlayBtn.classList.remove("playing");
      utterance.onerror = () => examplePlayBtn.classList.remove("playing");
      window.speechSynthesis.speak(utterance);
    }
  }
});

/* vocab back button uses the normal navigation handler; keep the training card persistent. */

/* vocab tab filtering — toggle visibility of word list items based on tab */
const vocabEmptyCopy = {
  review: "暂无待复习单词",
  focus: "暂无需要加强的单词",
  mastered: "暂无已掌握单词",
};

function updateVocabNoResultsCopy(filter) {
  const box = document.querySelector(".vocab-no-results");
  const title = box?.querySelector("p");
  const desc = box?.querySelector("span");
  if (title) title.textContent = vocabEmptyCopy[filter] || vocabEmptyCopy.review;
  if (desc) desc.textContent = "";
}

function isVocabNewSectionVisible() {
  const section = document.querySelector(".vocab-new-section");
  return !!section && !section.hasAttribute("hidden") && vocabReviewIndex < vocabReviewDeck.length;
}

document.querySelector(".vocab-tabs")?.addEventListener("click", (e) => {
  const btn = e.target.closest("button");
  if (!btn) return;

  const filter = btn.dataset.vocabFilter;
  if (!filter) return;
  updateVocabNoResultsCopy(filter);

  /* update active state */
  e.currentTarget.querySelectorAll("button").forEach((b) => b.classList.remove("active"));
  btn.classList.add("active");

  const items = document.querySelectorAll(".word-list article");
  const empty = document.querySelector(".vocab-empty");
  const noResults = document.querySelector(".vocab-no-results");
  const flashCard = document.querySelector(".flash-card");
  const reviewSummary = document.querySelector(".vocab-review-summary");
  const reviewDone = document.querySelector(".vocab-review-done");
  const wordList = document.querySelector(".word-list");
  const hasNewCard = isVocabNewSectionVisible();

  let visibleCount = 0;

  items.forEach((item) => {
    const status = item.dataset.vocabStatus || "";
    let show = false;

    switch (filter) {
      case "review": show = status === "review"; break;
      case "mastered": show = status === "mastered"; break;
      case "focus": show = status === "focus"; break;
    }

    if (show) {
      item.removeAttribute("hidden");
      visibleCount++;
    } else {
      item.setAttribute("hidden", "");
    }
  });

  /* toggle empty states */
  if (visibleCount === 0) {
    wordList?.setAttribute("hidden", "");
    noResults?.removeAttribute("hidden");
    if (!hasNewCard && flashCard) flashCard.setAttribute("hidden", "");
    if (reviewSummary) reviewSummary.setAttribute("hidden", "");
  } else {
    wordList?.removeAttribute("hidden");
    noResults?.setAttribute("hidden", "");
  }
  /* hide review sections when filtering */
  if (filter !== "review") {
    if (!hasNewCard && flashCard) flashCard.setAttribute("hidden", "");
    if (reviewSummary) reviewSummary.setAttribute("hidden", "");
    if (reviewDone) reviewDone.setAttribute("hidden", "");
  } else {
    if (flashCard && (hasNewCard || vocabReviewIndex < vocabReviewDeck.length)) flashCard.removeAttribute("hidden");
    if (reviewSummary && vocabReviewIndex < vocabReviewDeck.length) reviewSummary.removeAttribute("hidden");
  }
});

/* vocab source tabs — also activate parent handler */
document.querySelector(".vocab-source-tabs")?.addEventListener("click", (e) => {
  const btn = e.target.closest("button");
  if (!btn) return;
  e.currentTarget.querySelectorAll("button").forEach((b) => b.classList.remove("active"));
  btn.classList.add("active");
});

/* review done → reset */
document.querySelector(".vocab-review-done")?.addEventListener("click", (e) => {
  const btn = e.target.closest("button");
  if (!btn) return;
  /* reset review */
  vocabReviewIndex = 0;
  vocabKnown = 0;
  vocabUnknown = 0;
  document.querySelector(".vocab-review-done")?.setAttribute("hidden", "");
  document.querySelector(".flash-card")?.removeAttribute("hidden");
  document.querySelector(".vocab-review-summary")?.removeAttribute("hidden");
  updateFlashCard();
});

/* initialize flash card */
updateFlashCard();
updateVocabFlashCardMeta();

function resetVocabTrainingView() {
  const tabs = document.querySelectorAll(".vocab-tabs button");
  tabs.forEach((button, index) => button.classList.toggle("active", index === 0));

  const sourceTabs = document.querySelectorAll(".vocab-source-tabs button");
  sourceTabs.forEach((button, index) => button.classList.toggle("active", index === 0));

  document.querySelector(".word-detail-card")?.removeAttribute("hidden");
  document.querySelector(".vocab-tabs")?.removeAttribute("hidden");
  document.querySelector(".vocab-source-tabs")?.removeAttribute("hidden");
  document.querySelector(".word-list")?.removeAttribute("hidden");
  document.querySelector(".vocab-empty")?.setAttribute("hidden", "");
  document.querySelector(".vocab-no-results")?.setAttribute("hidden", "");
  document.querySelector(".vocab-review-done")?.setAttribute("hidden", "");
}
/* enter hook — sync with localStorage on page show */
pageHooks.vocab = {
  onEnter() {
    resetVocabTrainingView();
    syncVocab();
  },
};

/* enter hook — refresh reading stats on page show */
pageHooks.reading = {
  onEnter() {
    buildReadingViewModel();
    updateReadingStats();
  },
};

/* ════════════════════════════════════════════
   口语陪练页 (coach)
   ════════════════════════════════════════════ */
const coachScenes = {
  "今日推荐": {
    label: "今日推荐",
    title: "用一句话完成点单",
    duration: "自由对话",
    opener: "Hi, what would you like today?",
    hint: "💡 提示：可以说 \"I'd like...\" 点单，问价格用 \"How much...\"，要小杯说 \"Small, please.\"",
    userSamples: [
      "A cup of coffee, please.",
      "Small, please.",
      "I'd like a latte.",
      "How much is it?",
      "Thank you, that's all.",
    ],
    aiReplies: [
      "Sure! Would you like it small or large?",
      "That'll be $3.50. Anything else?",
      "Hot or iced?",
      "Here you go. Have a nice day!",
      "Would you like a pastry with that?",
    ],
    fluencyNotes: [
      "流利度 {score} · 这句说得很自然。",
      "流利度 {score} · 发音清晰，继续保持。",
      "流利度 {score} · 语调不错，像母语者。",
    ],
  },
  "机场问路": {
    label: "机场",
    title: "在机场问路和指路",
    duration: "情景对话",
    opener: "Excuse me, how do I get to Terminal 3?",
    hint: "💡 提示：问路用 \"Where is...\" 或 \"How do I get to...\"，指路用 \"Go straight\" \"Turn left\" \"It's on your right.\"",
    userSamples: [
      "Go straight, then turn left at the sign.",
      "It's on your right, near Gate 12.",
      "Where is the baggage claim?",
      "You'll see it after security.",
      "Follow the signs for Terminal 3.",
    ],
    aiReplies: [
      "Thanks! Is it far from here?",
      "Got it. And where can I find a restroom?",
      "Thank you so much!",
      "Oh, I see the sign now. Appreciate it!",
      "One more question — where's the nearest café?",
    ],
    fluencyNotes: [
      "流利度 {score} · 指路很清晰，方向词用得好。",
      "流利度 {score} · 发音标准，机场场景很实用。",
      "流利度 {score} · 节奏自然，继续保持。",
    ],
  },
  "购物结账": {
    label: "购物",
    title: "购物时沟通价格和尺码",
    duration: "情景对话",
    opener: "How much is this shirt?",
    hint: "💡 提示：问尺码 \"Do you have this in medium?\"，砍价 \"Is there any discount?\"，试穿 \"Can I try this on?\"",
    userSamples: [
      "Do you have this in blue?",
      "Can I try it on?",
      "I'll take it. Where do I pay?",
      "Is there any discount?",
      "Do you have a larger size?",
    ],
    aiReplies: [
      "This one is $29.99. We have it in blue and black.",
      "Sure! The fitting room is over there.",
      "That'll be $29.99. Cash or card?",
      "We have a 20% discount today.",
      "Let me check in the back. What size do you need?",
    ],
    fluencyNotes: [
      "流利度 {score} · 购物用语很地道。",
      "流利度 {score} · 发音清楚，表达自然。",
      "流利度 {score} · 和店员沟通很顺畅。",
    ],
  },
};

let currentCoachScene = "今日推荐";

const getActiveScene = () => currentCoachScene;

const getSceneData = () => {
  return coachScenes[currentCoachScene] || coachScenes["今日推荐"];
};

/* 换场景按钮 */
document.querySelector("#coachSwitchScene")?.addEventListener("click", () => {
  const scenes = [
    { name: "咖啡店点单", desc: "今日推荐", opening: "Hi, what would you like today?" },
    { name: "机场问路", desc: "A1 · 免费", opening: "Excuse me, can I help you?" },
    { name: "购物结账", desc: "A1 · 免费", opening: "Hi, are you ready to pay?" },
  ];

  /* 生成场景选择浮层 */
  let sceneOverlay = document.getElementById("coachSceneOverlay");
  if (!sceneOverlay) {
    sceneOverlay = document.createElement("div");
    sceneOverlay.id = "coachSceneOverlay";
    sceneOverlay.style.cssText = `
      position: absolute; inset: 0;
      background: rgba(0,0,0,0.4);
      z-index: 9999;
      display: flex;
      align-items: flex-end;
    `;
    sceneOverlay.innerHTML = `
      <div style="
        width: 100%;
        background: var(--paper);
        border-radius: 20px 20px 0 0;
        padding: 16px;
        display: flex;
        flex-direction: column;
        gap: 8px;
      ">
        <div style="font-size:13px;font-weight:600;color:var(--clay);margin-bottom:4px;">选择场景</div>
        ${scenes.map((s, i) => `
          <button data-scene-index="${i}" style="
            text-align:left;
            padding: 12px 16px;
            border-radius: 16px;
            border: 1px solid rgba(var(--border-rgb),0.52);
            background: var(--paper);
            cursor: pointer;
            display: flex;
            flex-direction: column;
            gap: 4px;
          ">
            <strong style="font-size:14px;font-weight:600;color:var(--ink)">${s.name}</strong>
            <span style="font-size:12px;color:var(--clay)">${s.desc}</span>
          </button>
        `).join("")}
      </div>
    `;
    document.querySelector(".screen").appendChild(sceneOverlay);

    sceneOverlay.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-scene-index]");
      if (!btn && e.target === sceneOverlay) {
        sceneOverlay.style.display = "none";
        return;
      }
      if (!btn) return;
      const scene = scenes[parseInt(btn.dataset.sceneIndex)];

      /* 切换场景内容 */
      const title = document.querySelector(".page-coach .sub-nav h1");
      if (title) title.textContent = scene.name;

      const chatPanel = document.querySelector(".chat-panel");
      if (chatPanel) {
        chatPanel.innerHTML = `
          <div class="bubble ai">${scene.opening}</div>
        `;
      }

      const summary = document.querySelector(".coach-summary");
      if (summary) summary.setAttribute("hidden", "");

      const coachEnd = document.querySelector(".coach-end");
      if (coachEnd) coachEnd.setAttribute("hidden", "");

      const controls = document.querySelector(".coach-controls");
      if (controls) controls.removeAttribute("hidden");

      sceneOverlay.style.display = "none";
    });
  }

  sceneOverlay.style.display = "flex";
});

/* 返回按钮触发结束逻辑 */
document.querySelector("#coachBackBtn")?.addEventListener("click", (e) => {
  e.preventDefault();
  e.stopPropagation();
  const summary = document.querySelector(".coach-summary");
  const controls = document.querySelector(".coach-controls");
  const coachEnd = document.querySelector(".coach-end");
  const typeInput = document.querySelector(".coach-type-input");

  /* 隐藏输入区 */
  if (controls) controls.setAttribute("hidden", "");
  if (typeInput) typeInput.setAttribute("hidden", "");

  /* 显示总结 */
  if (summary) summary.removeAttribute("hidden");

  /* 填充总结数据 */
  const stats = document.querySelectorAll(".coach-summary .summary-stats article strong");
  if (stats.length >= 3) {
    stats[0].textContent = Math.floor(Math.random() * 3) + 2;
    stats[1].textContent = Math.floor(Math.random() * 20) + 70;
    stats[2].textContent = Math.floor(Math.random() * 2) + 1;
  }

  /* 显示结束栏，返回按钮改为跳回练习页 */
  if (coachEnd) {
    coachEnd.removeAttribute("hidden");
    const backToPractice = coachEnd.querySelector(".switch-scene");
    if (backToPractice) {
      backToPractice.textContent = "返回练习页";
      backToPractice.dataset.target = "practice";
    }
  }
  if (window.pendingDailyChallengeCompletion) {
    completeFunRuntime("daily_challenge");
    window.pendingDailyChallengeCompletion = false;
  }
});

/* coach controls: hint + type */
document.querySelector(".coach-controls")?.addEventListener("click", (e) => {
  const btn = e.target.closest("button");
  if (!btn) return;
  const text = btn.textContent.trim();

  if (text === "提示") {
    if (!chatPanel) return;
    const loading = chatPanel.querySelector(".bubble.loading");
    if (loading) loading.remove();
    /* remove any existing hint first */
    const existingHint = chatPanel.querySelector(".coach-note");
    if (existingHint) existingHint.remove();
    const data = getSceneData();
    const hint = createBubble("coach-note", data.hint);
    chatPanel.appendChild(hint);
    scrollChatToBottom();
    /* auto-hide after 1.5 seconds */
    setTimeout(() => {
      if (hint.parentNode) hint.remove();
    }, 1500);
  }

  if (text === "键入") {
    if (!chatPanel) return;
    /* 隐藏录音控制栏，显示键入输入框 + 手机键盘 */
    coachControls?.setAttribute("hidden", "");
    coachTypeInput?.removeAttribute("hidden");
    document.querySelector(".phone-keyboard")?.removeAttribute("hidden");
    screen?.classList.add("coach-type-open");
  }
});

/* 键入输入框的关闭按钮 — 回到录音模式 */
document.querySelectorAll(".coach-type-input .type-close-btn").forEach(btn => {
  btn.addEventListener("click", () => {
    const abTypeInput = document.querySelector(".ab-type-input");
    if (abTypeInput) {
      /* AI学伴页面 */
      abTypeInput.setAttribute("hidden", "");
      document.querySelector(".ab-input-bar")?.removeAttribute("hidden");
    } else {
      /* 口语陪练页面 */
      coachTypeInput?.setAttribute("hidden", "");
      coachControls?.removeAttribute("hidden");
    }
    document.querySelector(".phone-keyboard")?.setAttribute("hidden", "");
    screen?.classList.remove("coach-type-open");
  });
});

/* 键入输入框的发送按钮 */
document.querySelector(".coach-type-input .type-submit-btn")?.addEventListener("click", () => {
  const typeInput = document.querySelector(".type-text-input");
  if (!typeInput || !typeInput.value.trim()) return;
  
  const msg = typeInput.value.trim();
  typeInput.value = "";
  
  /* 隐藏输入框 + 手机键盘，显示录音控制栏 */
  coachTypeInput?.setAttribute("hidden", "");
  document.querySelector(".phone-keyboard")?.setAttribute("hidden", "");
  screen?.classList.remove("coach-type-open");
  coachControls?.removeAttribute("hidden");
  
  /* 添加用户消息 */
  if (chatPanel) {
    const loading = chatPanel.querySelector(".bubble.loading");
    if (loading) loading.remove();
    chatPanel.appendChild(createBubble("bubble user", msg));
    scrollChatToBottom();
    
    /* 模拟AI回复 */
    const data = getSceneData();
    const aiReply = data.aiReplies[Math.floor(Math.random() * data.aiReplies.length)];
    setTimeout(() => {
      chatPanel.appendChild(createBubble("bubble ai", aiReply));
      scrollChatToBottom();
      /* update summary stats */
      const stats = document.querySelectorAll(".coach-summary .summary-stats article strong");
      if (stats.length >= 2) {
        stats[0].textContent = parseInt(stats[0].textContent) + 1;
      }
    }, 1200);
  }
});

/* 输入框回车发送 */
document.querySelector(".type-text-input")?.addEventListener("keydown", (e) => {
  if (e.key === "Enter") {
    document.querySelector(".coach-type-input .type-submit-btn")?.click();
  }
});

/* coach end actions */
document.querySelector(".coach-end")?.addEventListener("click", (e) => {
  const btn = e.target.closest("button");
  if (!btn) return;
  const text = btn.textContent.trim();

  if (text === "再来一次") {
    /* reset chat with current scene's opener */
    document.querySelector(".coach-end")?.setAttribute("hidden", "");
    document.querySelector(".coach-controls")?.removeAttribute("hidden");
    if (chatPanel) {
      chatPanel.removeAttribute("hidden");
      chatPanel.querySelectorAll(".bubble, .fluency, .coach-note").forEach((b) => b.remove());
      chatPanel.appendChild(createBubble("bubble ai", getSceneData().opener));
      scrollChatToBottom();
    }
    /* reset summary stats */
    const stats = document.querySelectorAll(".coach-summary .summary-stats article strong");
    if (stats.length >= 3) { stats[0].textContent = "0"; stats[2].textContent = "0"; }
  }

  if (text === "换个场景") {
    /* reset and navigate back to practice */
    document.querySelector(".coach-end")?.setAttribute("hidden", "");
    document.querySelector(".coach-controls")?.removeAttribute("hidden");
    if (chatPanel) {
      chatPanel.removeAttribute("hidden");
      chatPanel.querySelectorAll(".bubble, .fluency, .coach-note").forEach((b) => b.remove());
      chatPanel.appendChild(createBubble("bubble ai", getSceneData().opener));
      scrollChatToBottom();
    }
    switchPage("practice");
  }
});

/* record button in coach (handled by [data-record-toggle]) but also inject user bubble on stop */
document.querySelector(".coach-controls [data-record-toggle]")?.addEventListener("click", function () {
  const isRecording = this.classList.contains("recording");
  if (!isRecording) {
    /* stopped recording → inject user bubble */
    if (!chatPanel) return;
    const loading = chatPanel.querySelector(".bubble.loading");
    if (loading) loading.remove();

    const data = getSceneData();
    const responses = data.userSamples;
    const msg = responses[Math.floor(Math.random() * responses.length)];
    chatPanel.appendChild(createBubble("bubble user", msg));
    scrollChatToBottom();

    /* add fluency note — sliding-average scoring for realism */
    const score = Math.min(99, Math.max(60, coachBaseScore + Math.floor((Math.random() - 0.4) * 8)));
    coachBaseScore = Math.round(coachBaseScore * 0.9 + score * 0.1);
    setTimeout(() => {
      const note = data.fluencyNotes[Math.floor(Math.random() * data.fluencyNotes.length)].replace("{score}", score);
      chatPanel.appendChild(createBubble("fluency", note));
      scrollChatToBottom();
      /* update summary stats */
      const stats = document.querySelectorAll(".coach-summary .summary-stats article strong");
      if (stats.length >= 1) stats[0].textContent = parseInt(stats[0].textContent) + 1;
      if (stats.length >= 2) {
        const prev = parseInt(stats[1].textContent) || 84;
        stats[1].textContent = Math.round((prev + score) / 2);
      }

      /* simulate AI response */
      setTimeout(() => {
        const replies = data.aiReplies;
        chatPanel.appendChild(createBubble("bubble ai", replies[Math.floor(Math.random() * replies.length)]));
        scrollChatToBottom();
      }, 1000);
    }, 400);
  }
});

/* ════════════════════════════════════════════
   每日一听 (listening-daily)
   ════════════════════════════════════════════ */

// 场景字幕数据
const ldScenes = {
  "咖啡店点单": {
    type: "dialog",
    lines: [
      { speaker: "left", text: "Can I have a coffee, please?" },
      { speaker: "right", text: "Sure, what kind would you like?" },
      { speaker: "left", text: "A latte, please." },
      { speaker: "right", text: "Would you like any sugar?" }
    ]
  },
  "自我介绍": {
    type: "dialog",
    lines: [
      { speaker: "left", text: "Hi, my name is John." },
      { speaker: "right", text: "Nice to meet you, John. I'm Sarah." },
      { speaker: "left", text: "Where are you from?" },
      { speaker: "right", text: "I'm from New York." }
    ]
  },
  "天气对话": {
    type: "dialog",
    lines: [
      { speaker: "left", text: "What's the weather like today?" },
      { speaker: "right", text: "It's sunny and warm." },
      { speaker: "left", text: "Perfect for a walk!" },
      { speaker: "right", text: "Yes, let's go outside." }
    ]
  },
  "机场登机": {
    type: "dialog",
    lines: [
      { speaker: "left", text: "Which gate is for flight 123?" },
      { speaker: "right", text: "Gate 15, please go straight." },
      { speaker: "left", text: "Thank you very much." },
      { speaker: "right", text: "You're welcome, have a good flight." }
    ]
  },
  "餐厅点菜": {
    type: "dialog",
    lines: [
      { speaker: "left", text: "May I see the menu?" },
      { speaker: "right", text: "Sure, here you are." },
      { speaker: "left", text: "I'll have the steak, please." },
      { speaker: "right", text: "Would you like fries with that?" }
    ]
  },
  "问路指路": {
    type: "dialog",
    lines: [
      { speaker: "left", text: "Excuse me, where is the nearest station?" },
      { speaker: "right", text: "Go straight, then turn left at the traffic light." },
      { speaker: "left", text: "Is it far from here?" },
      { speaker: "right", text: "No, it's about five minutes' walk." }
    ]
  }
};

/* play button - 使用事件委托，只播放声音，不控制字幕 */
document.addEventListener("click", function(e) {
  const btn = e.target.closest(".ld-play-btn");
  if (!btn) return;
  
  if (btn.classList.contains("playing")) {
    btn.classList.remove("playing");
    // 停止语音播放
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    return;
  }
  btn.classList.add("playing");
  
  // 逐句播放功能
  if ('speechSynthesis' in window) {
    window.speechSynthesis.cancel();
    
    const transcriptLines = document.querySelector(".ld-transcript-lines");
    const sentences = [];
    
    if (transcriptLines) {
      const paragraphs = transcriptLines.querySelectorAll("p");
      paragraphs.forEach(p => {
        const text = p.textContent || p.innerText;
        if (text.trim()) {
          sentences.push(text.trim());
        }
      });
    }
    
    if (sentences.length === 0) {
      sentences.push("每日一听内容");
    }
    
    let currentIndex = 0;
    
    const playNext = () => {
      if (currentIndex >= sentences.length || !btn.classList.contains("playing")) {
        btn.classList.remove("playing");
        return;
      }
      
      const utterance = new SpeechSynthesisUtterance(sentences[currentIndex]);
      utterance.lang = getSettingsAccent() === "us" ? "en-US" : "en-GB";
      utterance.rate = 0.8;
      
      utterance.onend = () => {
        currentIndex++;
        setTimeout(playNext, 500);
      };
      
      utterance.onerror = () => {
        currentIndex++;
        setTimeout(playNext, 500);
      };
      
      window.speechSynthesis.speak(utterance);
    };
    
    playNext();
  }
});

/* ld-practice-btn 跳转练习页 */
document.addEventListener("click", function(e) {
  const btn = e.target.closest(".ld-practice-btn");
  if (!btn) return;
  switchPage("listening-practice");
});

/* subtitle toggle - 使用事件委托 */
document.addEventListener("click", function(e) {
  const btn = e.target.closest(".ld-subtitle-btn");
  if (!btn) return;
  
  const transcript = document.querySelector(".ld-transcript");
  if (!transcript) return;
  
  // 检查字幕当前是否隐藏
  const isHidden = transcript.hasAttribute("hidden");
  
  if (isHidden) {
    // 字幕隐藏中，点击后显示
    transcript.removeAttribute("hidden");
    btn.classList.add("active");
  } else {
    // 字幕显示中，点击后隐藏
    transcript.setAttribute("hidden", "");
    btn.classList.remove("active");
  }
});

/* close transcript */
document.querySelector(".ld-close-transcript")?.addEventListener("click", () => {
  document.querySelector(".ld-transcript")?.setAttribute("hidden", "");
  document.querySelector(".ld-subtitle-btn")?.classList.remove("active");
});

/* checklist tap */
document.querySelector(".ld-checklist")?.addEventListener("click", (e) => {
  const article = e.target.closest("article");
  if (!article) return;
  const check = article.querySelector(".ld-check");
  if (!check) return;
  check.classList.toggle("done");
  check.textContent = check.classList.contains("done") ? "✓" : "";
});

/* more items click — switch to today card */
document.querySelector(".ld-more")?.addEventListener("click", (e) => {
  const playBtn = e.target.closest(".ld-more-play-btn");
  const item = e.target.closest("[data-ld-play]");
  if (!item) return;
  
  const title = item.querySelector("strong")?.textContent || "每日一听";
  const meta = item.querySelector("span")?.textContent || "";
  /* update today card */
  const card = document.querySelector(".ld-today-card");
  if (card) {
    card.querySelector("h2").textContent = title;
    card.querySelector(".ld-today-meta").textContent = meta;
  }
  
  // 更新字幕内容
  const transcriptLines = document.querySelector(".ld-transcript-lines");
  if (transcriptLines && ldScenes[title]) {
    const scene = ldScenes[title];
    transcriptLines.dataset.type = scene.type || "dialog";
    
    if (scene.type === "dialog") {
      // 对话场景 - 微信聊天框样式
      transcriptLines.innerHTML = scene.lines.map(line => 
        `<p class="dialog-${line.speaker}">${line.text}</p>`
      ).join("");
    } else {
      // 文章场景 - 阅读排版样式
      transcriptLines.innerHTML = scene.lines.map(line => 
        `<p>${line.text}</p>`
      ).join("");
    }
  }
  
  // 停止当前播放，但不影响字幕状态
  const mainPlayBtn = document.querySelector(".ld-play-btn");
  if (mainPlayBtn) {
    mainPlayBtn.classList.remove("playing");
  }
  
  if ('speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }
  
  // 如果点击的是播放按钮，则自动播放
  if (playBtn) {
    setTimeout(() => {
      if (mainPlayBtn) {
        mainPlayBtn.click();
      }
    }, 100);
  }
  
  // 安全滚动到顶部区域
  if (card) {
    const currentScrollY = window.scrollY || window.pageYOffset;
    const cardOffsetTop = card.offsetTop;
    const targetScrollY = Math.max(0, cardOffsetTop - 80);
    
    if (Math.abs(currentScrollY - targetScrollY) > 50) {
      window.scrollTo({
        top: targetScrollY,
        behavior: "smooth"
      });
    }
  }
});

/* ════════════════════════════════════════════
   语法便签 (grammar-notes)
   ════════════════════════════════════════════ */

/* view tabs */
document.querySelector(".gn-tabs")?.addEventListener("click", (e) => {
  const btn = e.target.closest("button");
  if (!btn) return;
  document.querySelector(".gn-tabs").querySelectorAll("button").forEach((b) => b.classList.remove("active"));
  btn.classList.add("active");

  const isToday = btn.textContent.trim() === "今日推荐";
  /* show/hide cards based on view */
  document.querySelectorAll("[data-gn-cat]").forEach((card) => {
    if (isToday) {
      card.toggleAttribute("hidden", !card.classList.contains("gn-today-card"));
    } else {
      const cat = card.dataset.gnCat;
      const activeFilter = document.querySelector(".gn-cat-grid button.active")?.dataset.gnFilter || "时态";
      card.toggleAttribute("hidden", cat !== activeFilter);
    }
  });
  /* toggle categories section visibility */
  document.querySelector(".gn-categories")?.toggleAttribute("hidden", isToday);
  document.querySelector(".gn-saved")?.toggleAttribute("hidden", isToday);
});

/* 收藏按钮 — use delegation for all save buttons */
document.querySelector(".page-grammar-notes")?.addEventListener("click", (e) => {
  const saveBtn = e.target.closest("[data-grammar-save]");
  if (!saveBtn) return;
  
  /* 获取语法项的标题 */
  const grammarCard = saveBtn.closest(".gn-card");
  const term = grammarCard?.querySelector(".gn-title")?.textContent || "语法项";
  const source = "来自：语法便签";
  
  saveBtn.classList.toggle("saved");
  const span = saveBtn.querySelector("span");
  const isSaved = saveBtn.classList.contains("saved");
  span.textContent = isSaved ? "已收藏" : "收藏";
  if (isSaved) {
    saveBtn.querySelector("svg").style.fill = "var(--moss-600)";
    saveBtn.querySelector("svg").style.stroke = "var(--moss-600)";
    addFavorite(term, "grammar", source);
  } else {
    saveBtn.querySelector("svg").style.fill = "none";
    saveBtn.querySelector("svg").style.stroke = "currentColor";
    removeFavorite(term);
  }
});

/* 分类按钮 — filter grammar cards */
document.querySelector(".gn-cat-grid")?.addEventListener("click", (e) => {
  const btn = e.target.closest("button");
  if (!btn) return;
  /* update active */
  document.querySelector(".gn-cat-grid").querySelectorAll("button").forEach((b) => b.classList.remove("active"));
  btn.classList.add("active");

  const filter = btn.dataset.gnFilter;

  /* switch view tabs to "全部语法" so filtered cards are visible */
  const gnTabs = document.querySelector(".gn-tabs");
  if (gnTabs) {
    gnTabs.querySelectorAll("button").forEach((b) => b.classList.remove("active"));
    const allTab = Array.from(gnTabs.querySelectorAll("button")).find((b) => b.textContent.trim() === "全部语法");
    if (allTab) allTab.classList.add("active");
  }

  /* show matching cards, hide non-matching */
  document.querySelectorAll("[data-gn-cat]").forEach((card) => {
    card.toggleAttribute("hidden", card.dataset.gnCat !== filter);
  });

  /* show categories & saved sections for browsing */
  document.querySelector(".gn-categories")?.removeAttribute("hidden");
  document.querySelector(".gn-saved")?.removeAttribute("hidden");

  /* visual feedback */
  btn.style.transform = "scale(0.94)";
  setTimeout(() => { btn.style.transform = ""; }, 150);
});

/* 关闭浮层（backdrop点击） */
document.querySelector(".sheet-backdrop")?.addEventListener("click", () => {
  if (screen?.classList.contains("replay-open")) closeReplay();
});

/* ══════════════════════════════════════════
   补签机制 (Makeup Check-in) — v3.5 §17
   ══════════════════════════════════════════ */
const makeupCard = document.querySelector(".makeup-card");
const makeupBtn = makeupCard?.querySelector("button");
let makeupRemaining = 1; /* 本月剩余 */

const updateMakeupUI = () => {
  if (!makeupCard) return;
  const h2 = makeupCard.querySelector("h2");
  const span = makeupCard.querySelector("span");
  if (makeupRemaining > 0) {
    h2.textContent = `本月还有 ${makeupRemaining} 次免费补签`;
    span.textContent = "历史最长连续天数会一直保留。";
    if (makeupBtn) {
      makeupBtn.disabled = false;
      makeupBtn.textContent = "使用";
      makeupBtn.style.opacity = "1";
    }
  } else {
    h2.textContent = "本月补签次数已用完";
    span.textContent = "下月 1 日自动补充 1 次。";
    if (makeupBtn) {
      makeupBtn.disabled = true;
      makeupBtn.textContent = "已用";
      makeupBtn.style.opacity = "0.5";
    }
  }
};

makeupBtn?.addEventListener("click", () => {
  if (makeupRemaining <= 0) return;

  showConfirm("使用 1 次补签机会，恢复连续打卡记录？", "补签", () => {
    makeupRemaining--;
    updateMakeupUI();

    /* 庆祝提示 */
    const toast = document.createElement("div");
    toast.className = "makeup-toast";
    toast.textContent = "欢迎回来，补签成功 ✦ 连续打卡已恢复";
    toast.setAttribute("role", "status");
    document.querySelector(".screen")?.appendChild(toast);
    requestAnimationFrame(() => {
      toast.classList.add("show");
      setTimeout(() => {
        toast.classList.remove("show");
        setTimeout(() => toast.remove(), 400);
      }, 2200);
    });
  });
});

/* 补签按钮（漏签栏）：复用补签逻辑，无次数时跳会员页 */
const streakMakeupBtn = document.getElementById("streakMakeupBtn");
streakMakeupBtn?.addEventListener("click", () => {
  if (makeupRemaining <= 0) {
    switchPage("member");
    return;
  }
  makeupBtn?.click();
});

/* ══════════════════════════════════════════
   成长回放 (Growth Replay) — v3.5 付费功能
   ══════════════════════════════════════════ */
const replayModal = document.querySelector(".replay-modal");
const replayCompare = document.querySelector(".replay-compare");
const replayEmpty = document.querySelector(".replay-empty");
const replayLocked = document.querySelector(".replay-locked");

/* 模拟：当前是否为会员 + 是否有足够录音数据 */
const isReplayUnlocked = () => {
  /* 原型中通过 localStorage 模拟会员状态 */
  return STORE.get(STORE.KEYS.REPLAY_UNLOCKED) === "true";
};

const hasReplayData = () => {
  /* 原型：假设已有足够数据 */
  return true;
};

const openReplay = () => {
  if (!replayModal) return;

  replayCompare?.setAttribute("hidden", "");
  replayEmpty?.setAttribute("hidden", "");
  replayLocked?.setAttribute("hidden", "");

  if (!hasReplayData()) {
    replayEmpty?.removeAttribute("hidden");
  } else if (!isReplayUnlocked()) {
    replayLocked?.removeAttribute("hidden");
  } else {
    replayCompare?.removeAttribute("hidden");
  }

  replayModal?.removeAttribute("hidden");
  screen?.classList.add("replay-open");
};

const closeReplay = () => {
  screen?.classList.remove("replay-open");
  setTimeout(() => replayModal?.setAttribute("hidden", ""), 360);
};

/* 我的页入口 */
document.querySelector(".growth-replay")?.addEventListener("click", openReplay);

/* 学习页入口 */
document.querySelector(".growth-link")?.addEventListener("click", openReplay);

/* 播放按钮 */
document.querySelector(".replay-compare")?.addEventListener("click", (e) => {
  const playBtn = e.target.closest(".replay-play-btn");
  if (!playBtn) return;
  const wasPlaying = playBtn.classList.contains("playing");
  /* reset all */
  document.querySelectorAll(".replay-play-btn").forEach((b) => {
    b.classList.remove("playing");
    b.querySelector("svg").innerHTML = '<path d="M8 5v14l11-7z"/>';
  });
  if (!wasPlaying) {
    playBtn.classList.add("playing");
    playBtn.querySelector("svg").innerHTML = '<rect x="6" y="4" width="4" height="16"/><rect x="14" y="4" width="4" height="16"/>';
  }
});

/* 模拟解锁（开发用：双击锁图标） */
document.querySelector(".replay-locked")?.addEventListener("dblclick", () => {
  STORE.set(STORE.KEYS.REPLAY_UNLOCKED, "true");
  closeReplay();
  setTimeout(openReplay, 400);
});

/* 关闭回放 */
document.querySelector(".replay-modal .sheet-handle")?.addEventListener("click", closeReplay);

/* ══════════════════════════════════════════
   1. 每日小建议轮换 — v3.5 §23.1
   ══════════════════════════════════════════ */
const dailyTips = [
  "先把 \"Hello\" 说顺，比背 10 个单词更有用",
  "今天只需要比昨天多说一句",
  "不用追求完美，开口就是进步",
  "把每个音读清楚，比读快更重要",
  "学语言就像种花，每天都浇一点水",
  "你上次已经把 \"Good morning\" 说得很自然了",
  "累了就少学一点，休息也是学习的一部分",
  "试试今天跟读时录下来，听听自己的变化",
  "语气比语法更重要，先让人听懂你",
  "主动开口 > 被动听课，开口效果翻倍",
  "模仿母语者的节奏，比记单词更有效",
  "今天遇到的生词，明天可能就变成老朋友了",
  "不急着学新东西，把昨天的巩固好",
  "大声说出来，小声没用",
  "连续打卡的你，已经赢了昨天的自己",
  "英语不是学出来的，是说出来的",
  "别怕说错，母语者也天天说错",
  "把英语当成你的声音玩具，别当任务",
  "哪怕只说对一个单词，也是进步",
  "一天一个句子，三个月就能聊日常"
];

const updateDailyTip = () => {
  const tipTarget = document.querySelector(".bird-note p");
  if (!tipTarget) return;
  const dayOfYear = Math.floor((new Date() - new Date(new Date().getFullYear(), 0, 0)) / 86400000);
  const tip = dailyTips[dayOfYear % dailyTips.length];
  tipTarget.textContent = tip;
};

updateDailyTip();

/* ══════════════════════════════════════════
   2. Streak 颜色动态 — v3.5 §17
   ══════════════════════════════════════════ */
const streakColors = {
  orange: "#C8914A", /* 3 days */
  red:    "#A0522D", /* 7 days */
  gold:   "#C8914A"  /* 30 days */
};

const updateStreakColors = (days) => {
  const color = days >= 30 ? streakColors.gold : days >= 7 ? streakColors.red : days >= 3 ? streakColors.orange : null;
  if (!color) return;

  /* 首页学习数据卡 — 连续天数 strong */
  const homeStreak = document.querySelector(".home-stats article:first-child strong");
  if (homeStreak) homeStreak.style.color = color;

  /* 我的页 — streak 卡片 strong */
  const streakStrong = document.querySelector(".streak-card strong");
  if (streakStrong) streakStrong.style.color = color;

  /* 我的页 — profile badge "连续 X 天" */
  /* 课程完成页 — ld-streak */
  const ldStreak = document.querySelector(".ld-streak strong");
  if (ldStreak) ldStreak.style.color = color;
};

/* current streak = 3 (from HTML "连续 3 天"), simulate 3-day orange */
updateStreakColors(3);

/* ══════════════════════════════════════════
   4. 阅读页排序/筛选 — v3.5 §10
   ══════════════════════════════════════════ */
/* ══════════════════════════════════════════
   5. 成就徽章系统 — v3.6
   ══════════════════════════════════════════ */

/* ── 徽章数据定义 ── */
const badgeDefs = [
  {
    id: "streak",
    name: "连续开口",
    icon: "🔥",
    desc: "每天坚持开口说英语",
    tiers: [
      { label: "3 天", value: 3 },
      { label: "7 天", value: 7 },
      { label: "14 天", value: 14 },
      { label: "30 天", value: 30 },
      { label: "100 天", value: 100 },
    ],
  },
  {
    id: "words",
    name: "新词收集",
    icon: "📖",
    desc: "在课程和阅读中收集新词",
    tiers: [
      { label: "10 词", value: 10 },
      { label: "50 词", value: 50 },
      { label: "100 词", value: 100 },
      { label: "500 词", value: 500 },
      { label: "1000 词", value: 1000 },
    ],
  },
  {
    id: "habit",
    name: "习惯养成",
    icon: "⭐",
    desc: "培养每日学习的良好习惯",
    tiers: [
      { label: "7 天", value: 7 },
      { label: "21 天", value: 21 },
      { label: "66 天", value: 66 },
    ],
  },
  {
    id: "speaking",
    name: "口语达人",
    icon: "🎙️",
    desc: "在口语陪练中勇敢开口",
    tiers: [
      { label: "10 次", value: 10 },
      { label: "50 次", value: 50 },
      { label: "100 次", value: 100 },
      { label: "500 次", value: 500 },
    ],
  },
  {
    id: "perfect",
    name: "满分高手",
    icon: "🎯",
    desc: "课程练习获得满分评价",
    tiers: [
      { label: "5 次", value: 5 },
      { label: "20 次", value: 20 },
      { label: "50 次", value: 50 },
    ],
  },
  {
    id: "course",
    name: "课程达人",
    icon: "📚",
    desc: "完成课程单元学习",
    tiers: [
      { label: "5 课", value: 5 },
      { label: "20 课", value: 20 },
      { label: "50 课", value: 50 },
      { label: "100 课", value: 100 },
    ],
  },
  {
    id: "early",
    name: "早起鸟",
    icon: "🌅",
    desc: "早上 8 点前完成学习",
    tiers: [
      { label: "1 次", value: 1 },
      { label: "5 次", value: 5 },
      { label: "20 次", value: 20 },
    ],
  },
  {
    id: "night",
    name: "夜猫子",
    icon: "🌙",
    desc: "晚上 10 点后坚持练习",
    tiers: [
      { label: "1 次", value: 1 },
      { label: "5 次", value: 5 },
      { label: "20 次", value: 20 },
    ],
  },
  {
    id: "social",
    name: "分享达人",
    icon: "📤",
    desc: "分享学习记录给朋友",
    tiers: [
      { label: "1 次", value: 1 },
      { label: "5 次", value: 5 },
      { label: "10 次", value: 10 },
    ],
  },
  {
    id: "xp",
    name: "经验达人",
    icon: "⚡",
    desc: "积累学习经验值",
    tiers: [
      { label: "500 XP", value: 500 },
      { label: "2000 XP", value: 2000 },
      { label: "5000 XP", value: 5000 },
      { label: "10000 XP", value: 10000 },
    ],
  },
  {
    id: "comeback",
    name: "卷土重来",
    icon: "🔄",
    desc: "中断后重新开始学习",
    tiers: [
      { label: "1 次", value: 1 },
      { label: "3 次", value: 3 },
      { label: "5 次", value: 5 },
    ],
  },
  {
    id: "challenge",
    name: "挑战达人",
    icon: "🏆",
    desc: "完成限时挑战活动",
    tiers: [
      { label: "1 次", value: 1 },
      { label: "5 次", value: 5 },
      { label: "10 次", value: 10 },
    ],
  },
  {
    id: "review",
    name: "复习先锋",
    icon: "🔁",
    desc: "主动复习已学内容",
    tiers: [
      { label: "5 次", value: 5 },
      { label: "20 次", value: 20 },
      { label: "50 次", value: 50 },
    ],
  },
  {
    id: "pronounce",
    name: "发音之星",
    icon: "💬",
    desc: "发音评分达到优秀",
    tiers: [
      { label: "80 分", value: 80 },
      { label: "90 分", value: 90 },
      { label: "95 分", value: 95 },
    ],
  },
  {
    id: "combo",
    name: "连击高手",
    icon: "✨",
    desc: "连续答对课程题目",
    tiers: [
      { label: "10 连", value: 10 },
      { label: "25 连", value: 25 },
      { label: "50 连", value: 50 },
    ],
  },
];

/* ── 获取真实学习数据 ── */
const getLearningStats = () => {
  let streak = 0;
  const today = new Date().toISOString().slice(0, 10);
  try {
    const data = JSON.parse(STORE.get(STORE.KEYS.STREAK)) || { days: 0, lastDate: "" };
    if (data.lastDate === today) {
      streak = data.days;
    } else {
      const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
      streak = data.lastDate === yesterday ? data.days + 1 : 1;
    }
  } catch {}

  let wordCount = 0;
  try {
    const store = STORE.getJSON(STORE.KEYS.WORDS, {});
    wordCount = Object.keys(store).length;
  } catch {}

  let speakCount = 0;
  try {
    const store = STORE.getJSON(STORE.KEYS.WORDS, {});
    Object.values(store).forEach(w => {
      speakCount += (w.practiceCount || 0);
    });
    speakCount = Math.max(speakCount, wordCount * 2);
  } catch {}

  let xp = Math.round(wordCount * 20 + speakCount * 5 + streak * 10);
  let courseCount = Math.min(Math.floor(wordCount / 5), 100);
  
  const now = new Date();
  const hour = now.getHours();
  const earlyCount = parseInt(STORE.get("yks_early_count") || "0");
  const nightCount = parseInt(STORE.get("yks_night_count") || "0");
  if (hour < 8 && STORE.get("yks_today_early") !== today) {
    STORE.set("yks_today_early", today);
    STORE.set("yks_early_count", (earlyCount + 1).toString());
  }
  if (hour >= 22 && STORE.get("yks_today_night") !== today) {
    STORE.set("yks_today_night", today);
    STORE.set("yks_night_count", (nightCount + 1).toString());
  }

  return {
    streak,
    wordCount,
    speakCount,
    xp,
    courseCount,
    earlyCount: parseInt(STORE.get("yks_early_count") || "0"),
    nightCount: parseInt(STORE.get("yks_night_count") || "0"),
    perfectCount: parseInt(STORE.get("yks_perfect_count") || "0"),
    comebackCount: parseInt(STORE.get("yks_comeback_count") || "0"),
    challengeCount: parseInt(STORE.get("yks_challenge_count") || "0"),
    reviewCount: parseInt(STORE.get("yks_review_count") || "0"),
    maxPronounceScore: parseInt(STORE.get("yks_max_pronounce") || "0"),
    maxCombo: parseInt(STORE.get("yks_max_combo") || "0"),
    shareCount: parseInt(STORE.get("yks_share_count") || "0"),
  };
};

/* ── 同步徽章状态 ── */
const syncBadgeStatus = () => {
  const stats = getLearningStats();
  
  badgeDefs.forEach(badge => {
    badge.tiers.forEach(tier => {
      let achieved = false;
      switch (badge.id) {
        case "streak":
          achieved = stats.streak >= tier.value;
          break;
        case "words":
          achieved = stats.wordCount >= tier.value;
          break;
        case "habit":
          achieved = stats.streak >= tier.value;
          break;
        case "speaking":
          achieved = stats.speakCount >= tier.value;
          break;
        case "perfect":
          achieved = stats.perfectCount >= tier.value;
          break;
        case "course":
          achieved = stats.courseCount >= tier.value;
          break;
        case "early":
          achieved = stats.earlyCount >= tier.value;
          break;
        case "night":
          achieved = stats.nightCount >= tier.value;
          break;
        case "social":
          achieved = stats.shareCount >= tier.value;
          break;
        case "xp":
          achieved = stats.xp >= tier.value;
          break;
        case "comeback":
          achieved = stats.comebackCount >= tier.value;
          break;
        case "challenge":
          achieved = stats.challengeCount >= tier.value;
          break;
        case "review":
          achieved = stats.reviewCount >= tier.value;
          break;
        case "pronounce":
          achieved = stats.maxPronounceScore >= tier.value;
          break;
        case "combo":
          achieved = stats.maxCombo >= tier.value;
          break;
        default:
          achieved = false;
      }
      tier.achieved = achieved;
    });
  });
};

/* ── 辅助函数 ── */
const getBadgeHighestTier = (badge) => {
  const tiers = badge.tiers;
  for (let i = tiers.length - 1; i >= 0; i--) {
    if (tiers[i].achieved) return i;
  }
  return -1;
};

const countUnlockedBadges = () => {
  let count = 0;
  badgeDefs.forEach((b) => { if (getBadgeHighestTier(b) >= 0) count++; });
  return count;
};

const countTotalTiers = () => badgeDefs.reduce((sum, b) => sum + b.tiers.length, 0);

/* ── 渲染徽章总览网格 ── */
const badgeModal = document.querySelector(".badge-modal");
const badgeGrid = document.getElementById("badgeModalGrid");
const badgeDetail = document.getElementById("badgeDetail");
const badgeModalSub = document.getElementById("badgeModalSub");

const formalBadgeIcons = {
  "streak": "🔥",
  "words": "📖",
  "habit": "⭐",
  "speaking": "🎙️",
  "perfect": "🎯",
  "course": "📚",
  "early": "🌅",
  "night": "🌙",
  "social": "📤",
  "xp": "⚡",
  "comeback": "🔄",
  "challenge": "🏆",
  "review": "🔁",
  "pronounce": "💬",
  "combo": "✨"
};

function getFormalBadgeGallery() {
  const badges = window.RuntimeProgressSummary?.buildProgressSummary?.()?.badgeProgressList || [];
  return window.ProfileDataViewModel?.buildProfileBadgeGallery?.({ badges }) || {
    items: [],
    unlockedCount: 0,
    totalCount: 0
  };
}

function renderBadgeGrid() {
  if (!badgeGrid) return;
  const gallery = getFormalBadgeGallery();
  if (badgeModalSub) badgeModalSub.textContent = `已解锁 ${gallery.unlockedCount} / ${gallery.totalCount}`;

  badgeGrid.innerHTML = gallery.items.map((badge) => {
    const unlocked = badge.status === "unlocked";
    const progressLabel = unlocked ? "已解锁" : `${badge.progress} / ${badge.target}`;
    return `<article class="badge-card${unlocked ? " unlocked" : ""}" data-badge="${badge.id}">
      <span class="badge-icon">${formalBadgeIcons[badge.id] || "◇"}</span>
      <span class="badge-name">${badge.title}</span>
      <span class="badge-tier">${progressLabel}</span>
    </article>`;
  }).join("");

  /* 点击徽章卡片 → 显示详情 */
  badgeGrid.querySelectorAll(".badge-card").forEach((card) => {
    card.addEventListener("click", () => {
      const badge = gallery.items.find((item) => item.id === card.dataset.badge);
      if (badge) showFormalBadgeDetail(badge);
    });
  });
};

/* ── 显示徽章详情（次级底部弹窗）── */
const badgeDetailSheet = document.getElementById("badgeDetailSheet");

function showFormalBadgeDetail(badge) {
  if (!badgeDetailSheet || !screen || !badge) return;
  const unlocked = badge.status === "unlocked";
  const iconEl = document.getElementById("badgeDetailIcon");
  if (iconEl) {
    iconEl.textContent = formalBadgeIcons[badge.id] || "◇";
    iconEl.className = "badge-detail-icon" + (unlocked ? "" : " locked");
  }
  const nameEl = document.getElementById("badgeDetailName");
  if (nameEl) nameEl.textContent = badge.title;
  const descEl = document.getElementById("badgeDetailDesc");
  if (descEl) descEl.textContent = badge.description;
  const tiersEl = document.getElementById("badgeDetailTiers");
  if (tiersEl) {
    tiersEl.innerHTML = `<div class="badge-tier-row${unlocked ? " achieved" : " current"}">
      <span class="tier-dot"></span>
      <span>${badge.progress} / ${badge.target}</span>
      ${unlocked ? '<span style="margin-left:auto;font-size:11px;color:#28C7B7">✓</span>' : ""}
    </div>`;
  }
  badgeDetailSheet.removeAttribute("hidden");
  screen.classList.add("badge-detail-open");
}

const showBadgeDetail = (badge) => {
  if (!badgeDetailSheet || !screen) return;

  const topTier = getBadgeHighestTier(badge);
  const unlocked = topTier >= 0;

  const iconEl = document.getElementById("badgeDetailIcon");
  if (iconEl) {
    iconEl.textContent = badge.icon;
    iconEl.className = "badge-detail-icon" + (unlocked ? "" : " locked");
  }

  const nameEl = document.getElementById("badgeDetailName");
  if (nameEl) nameEl.textContent = badge.name;

  const descEl = document.getElementById("badgeDetailDesc");
  if (descEl) descEl.textContent = unlocked
    ? `${badge.desc} · 当前 ${badge.tiers[topTier].label}`
    : badge.desc;

  const tiersEl = document.getElementById("badgeDetailTiers");
  if (tiersEl) {
    tiersEl.innerHTML = badge.tiers.map((t, i) => {
      let cls = "";
      if (t.achieved) cls = "achieved";
      else if (i === topTier + 1) cls = "current";
      return `<div class="badge-tier-row${cls ? " " + cls : ""}">
        <span class="tier-dot"></span>
        <span>Lv.${i + 1} · ${t.label}</span>
        ${t.achieved ? '<span style="margin-left:auto;font-size:11px;color:#28C7B7">✓</span>' : ""}
      </div>`;
    }).join("");
  }

  badgeDetailSheet.removeAttribute("hidden");
  screen.classList.add("badge-detail-open");
};

/* ── 关闭详情次级弹窗 ── */
const closeBadgeDetail = () => {
  screen?.classList.remove("badge-detail-open");
  setTimeout(() => badgeDetailSheet?.setAttribute("hidden", ""), 360);
};

/* 详情返回按钮 */
document.querySelector(".badge-detail-back")?.addEventListener("click", closeBadgeDetail);

/* ── 打开/关闭总览弹窗 ── */
function openBadgeModal() {
  if (!badgeModal || !screen) return;
  renderBadgeGrid();
  screen.classList.remove("badge-detail-open");
  badgeDetailSheet?.setAttribute("hidden", "");
  badgeModal.removeAttribute("hidden");
  /* 使用 requestAnimationFrame 确保 display:flex 生效后再触发 transform 过渡 */
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      screen.classList.add("badge-open");
    });
  });
}
window.openBadgeModal = openBadgeModal;

function closeBadgeModal() {
  screen?.classList.remove("badge-open", "badge-detail-open");
  setTimeout(() => {
    badgeModal?.setAttribute("hidden", "");
    badgeDetailSheet?.setAttribute("hidden", "");
  }, 360);
}

/* "全部" 按钮 — 通过 document 级事件委托处理（见 [data-action="open-badge"]），此处无需重复绑定 */

/* 已解锁徽章点击 → 打开总览弹窗 */
document.querySelector(".badge-grid")?.addEventListener("click", (e) => {
  const article = e.target.closest("article");
  if (!article) return;
  if (article.classList.contains("unlocked")) {
    openBadgeModal();
  } else {
    const days = article.querySelector("strong")?.textContent.trim() || "30";
    showInlineTip(article, `连续打卡 ${days} 天可解锁`);
  }
});

const showInlineTip = (el, msg) => {
  document.querySelector(".inline-tip")?.remove();
  const tip = document.createElement("span");
  tip.className = "inline-tip";
  tip.textContent = msg;
  tip.setAttribute("role", "tooltip");
  el.style.position = "relative";
  el.appendChild(tip);
  requestAnimationFrame(() => tip.classList.add("show"));
  setTimeout(() => {
    tip.classList.remove("show");
    setTimeout(() => tip.remove(), 300);
  }, 2200);
};

/* 点击遮罩关闭 */
document.querySelector(".sheet-backdrop")?.addEventListener("click", () => {
  if (screen?.classList.contains("badge-detail-open")) closeBadgeDetail();
  else if (screen?.classList.contains("badge-open")) closeBadgeModal();
});

/* 下拉手柄关闭 */
badgeModal?.querySelector(".sheet-handle")?.addEventListener("click", closeBadgeModal);
badgeDetailSheet?.querySelector(".sheet-handle")?.addEventListener("click", closeBadgeDetail);

/* ══════════════════════════════════════════
   6. 低分拆分音节 — v3.5 §9（连续3次<60分）
   注：阈值已从 ≥2 改为 ≥3，内容在展示时动态注入
   ══════════════════════════════════════════ */

/* ══════════════════════════════════════════
   7. 退出登录确认框 — v3.5 §16
   ══════════════════════════════════════════ */
/* ── 通用自定义确认弹窗 ── */
let confirmCallback = null;

function showConfirm(message, okLabel, onOk) {
  const overlay = document.getElementById("appConfirm");
  const msg = document.getElementById("appConfirmMsg");
  const okBtn = overlay?.querySelector(".confirm-ok");
  if (!overlay || !msg || !okBtn) return;
  msg.textContent = message;
  okBtn.textContent = okLabel || "确认";
  confirmCallback = onOk;
  overlay.removeAttribute("hidden");
}

document.getElementById("appConfirm")?.addEventListener("click", (e) => {
  const btn = e.target.closest("button");
  if (btn?.classList.contains("confirm-ok")) {
    if (confirmCallback) confirmCallback();
    confirmCallback = null;
    e.currentTarget.setAttribute("hidden", "");
    return;
  }
  if (btn?.classList.contains("confirm-cancel") || !e.target.closest(".confirm-card")) {
    confirmCallback = null;
    e.currentTarget.setAttribute("hidden", "");
  }
});

/* ══════════════════════════════════════════
   退出登录
   Flutter 对应逻辑：
   1. 清除本地 Session/Token（如 SharedPreferences）
   2. 导航回登录页（Navigator.pushAndRemoveUntil）
   3. 注意：保留学习进度等非敏感数据
   ══════════════════════════════════════════ */
document.querySelector(".logout-button")?.addEventListener("click", () => {
  showConfirm("退出后本设备学习记录仍保留，下次登录自动同步。", "确认退出", () => {
    /* 清除登录状态标识 */
    STORE.remove(STORE.KEYS.ONBOARDING_COMPLETE);
    STORE.remove(STORE.KEYS.LOGIN_STATE);
    /* 返回首页并刷新 */
    window.location.hash = "";
    location.reload();
  });
});

/* ══════════════════════════════════════════
   注销账号
   Flutter 对应逻辑：
   1. 调用后端 API 注销账号（DELETE /api/user）
   2. 清除本地所有数据（SharedPreferences.clear()）
   3. 导航回登录页
   4. 注意：需二次确认 + 可能的冷静期提示
   ══════════════════════════════════════════ */
document.querySelector('[data-action="deleteAccount"]')?.addEventListener("click", () => {
  showConfirm("注销后所有学习数据将被清除，且无法恢复。确定要注销账号吗？", "确认注销", () => {
    /* 清除所有 yks_ 前缀的本地存储数据 */
    STORE.clear();
    /* 清除 LearningState 使用的非 yks_ 前缀 key（yikeshuo_learning_state_v1），
       否则注销后 syncLegacyWordMemory 会从镜像数据恢复出单词记录 */
    try { window.LearningState?.resetLearningState?.(); } catch (e) { /* ignore */ }
    /* 清除 legacy key（resetLearningState 不清 legacy key，只迁移不删是设计约束；
       但注销场景必须彻底清空，否则 legacy 数据会再次迁移回新 key） */
    try {
      localStorage.removeItem("yikeshuo_learning_state_v1");
      localStorage.removeItem("yikeshow_learning_state_v1");
    } catch (e) { /* ignore */ }
    /* 返回首页 */
    window.location.hash = "";
    location.reload();
  });
});

/* ── 右滑返回手势 ── */
let swipeBackStartX = 0;
let swipeBackStartY = 0;
let swipeBackActive = false;
let swipeBackPage = null;
let swipeBackTranslating = false;

screen?.addEventListener("pointerdown", (e) => {
  const active = document.querySelector(".page.active");
  if (!active || mainPages.has(active.dataset.page)) return;
  if (e.clientX > 24) return;

  swipeBackStartX = e.clientX;
  swipeBackStartY = e.clientY;
  swipeBackActive = true;
  swipeBackPage = active;
});

screen?.addEventListener("pointermove", (e) => {
  if (!swipeBackActive || !swipeBackPage) return;

  const dx = e.clientX - swipeBackStartX;
  const dy = e.clientY - swipeBackStartY;

  if (Math.abs(dy) > Math.abs(dx) * 1.3) {
    swipeBackActive = false;
    if (swipeBackTranslating) {
      swipeBackPage.style.transition = "transform 0.2s ease";
      swipeBackPage.style.transform = "";
      swipeBackTranslating = false;
    }
    swipeBackPage = null;
    return;
  }

  if (dx > 8) {
    swipeBackTranslating = true;
    swipeBackPage.style.transition = "none";
    swipeBackPage.style.transform = `translateX(${Math.min(dx * 0.5, 120)}px)`;
  }
});

screen?.addEventListener("pointerup", (e) => {
  if (!swipeBackActive) { swipeBackActive = false; swipeBackPage = null; return; }
  swipeBackActive = false;

  const dx = e.clientX - swipeBackStartX;

  if (swipeBackTranslating && swipeBackPage) {
    swipeBackPage.style.transition = "transform 0.2s ease";
    swipeBackPage.style.transform = dx >= 80 ? "translateX(100%)" : "";
    swipeBackTranslating = false;
  }

  if (dx >= 80 && swipeBackPage) {
    const backBtn = swipeBackPage.querySelector(".back-button");
    if (backBtn) {
      setTimeout(() => {
        backBtn.click();
        if (swipeBackPage) {
          swipeBackPage.style.transition = "";
          swipeBackPage.style.transform = "";
        }
      }, 200);
    } else {
      swipeBackPage.style.transition = "";
      swipeBackPage.style.transform = "";
    }
  }

  swipeBackPage = null;
});

screen?.addEventListener("pointercancel", () => {
  swipeBackActive = false;
  if (swipeBackTranslating && swipeBackPage) {
    swipeBackPage.style.transition = "transform 0.2s ease";
    swipeBackPage.style.transform = "";
    swipeBackTranslating = false;
  }
  swipeBackPage = null;
});

/* ── Browser back/forward: sync page to hash ── */
window.addEventListener("hashchange", () => {
  const target = resolvePageTarget(window.location.hash, pages);
  /* 拦截 tab 页面的"返回"：在 tab 页面右滑 / 浏览器 back 导致离开当前 tab 时，
     立即 pushState 恢复，保持 tab 页面不变（四个 tab 之间不应有返回关系，
     从子页面进 tab 后 tab 也不应右滑回到子页面/前一个 tab）。
     - tab → 子页面（主动点击进入）：switchPage 已先把 currentPage 更新为子页面，此处不拦截
     - 子页面 → tab（正常返回）：currentPage 是子页面（非 tab），不拦截
     - tab 右滑 back：currentPage 还是 tab（back 没经过 switchPage），拦截 */
  if (mainPages.has(currentPage) && target !== currentPage) {
    history.pushState(null, "", "#" + currentPage);
    return;
  }
  switchPage(target, { silent: true });
});

/* ── 练习页个性化推荐 → 跳转音标专项并聚焦弱项 ── */
document.getElementById("practice-recommend-btn")?.addEventListener("click", () => {
  rememberPhoneticsViewport();
  closePhoneticsDetail({ clearSelection: true });
  /* clean up any lingering panels from other pages */
  screen?.classList.remove("sheet-open", "search-open");
  document.querySelector(".word-detail-card")?.removeAttribute("hidden");
  document.querySelector(".dictionary-sheet")?.setAttribute("hidden", "");
  document.querySelector(".phone-keyboard")?.setAttribute("hidden", "");
  document.querySelector(".coach-controls")?.setAttribute("hidden", "");
  document.querySelector(".coach-end")?.setAttribute("hidden", "");
  document.querySelector(".coach-summary")?.setAttribute("hidden", "");

  const recEl = document.getElementById("practiceRecommend") || document.getElementById("aiBuddyHint");
  const text = recEl ? recEl.textContent : "";
  const matches = text.match(/\/([^/]+)\//g);
  if (matches) {
    recommendedPhonemes = matches.map((m) => m.replace(/\//g, ""));
    switchPage("phonetics");
  } else {
    /* no specific phonemes → go to coach for tone/scene tips */
    switchPage("coach");
  }
});

/* ══════════════════════════════════════════
   通知页：点击标记已读
   ══════════════════════════════════════════ */
document.querySelector(".notify-list")?.addEventListener("click", (e) => {
  const item = e.target.closest(".notify-item");
  if (item) item.classList.remove("unread");
});

/* ══════════════════════════════════════════
   收藏页数据同步
   ══════════════════════════════════════════ */
function syncFavorites() {
  const favList = document.querySelector(".fav-list");
  if (!favList) return;

  /* 读取收藏数据 */
  let favorites = [];
  try {
    favorites = STORE.getJSON(STORE.KEYS.FAVORITES, []);
  } catch {}

  /* 更新筛选标签计数 */
  const counts = { all: favorites.length, word: 0, grammar: 0, article: 0 };
  favorites.forEach(f => {
    if (counts[f.category] !== undefined) counts[f.category]++;
  });

  document.querySelectorAll(".fav-tabs button").forEach(btn => {
    const filter = btn.dataset.favFilter;
    const em = btn.querySelector("em");
    if (em && counts[filter] !== undefined) {
      em.textContent = counts[filter];
    }
  });

  /* 清空现有列表并重新渲染 */
  favList.innerHTML = "";

  if (favorites.length === 0) {
    favList.innerHTML = `
      <div class="fav-empty">
        <p>暂无收藏内容</p>
        <p>在学习过程中点击收藏，即可在这里查看</p>
      </div>
    `;
    return;
  }

  /* 渲染收藏项 */
  favorites.forEach(f => {
    const item = document.createElement("article");
    item.className = "fav-item";
    item.dataset.favCat = f.category;
    item.innerHTML = `
      <div class="fav-item-left">
        <span class="fav-term">${f.term}</span>
        <span class="fav-meta">${f.source || "来自：学习"}</span>
      </div>
      <span class="fav-cat-tag">${f.category === "word" ? "单词" : f.category === "grammar" ? "语法" : "文章"}</span>
    `;
    favList.appendChild(item);
  });
}

/* 进入收藏页时刷新数据 */
pageHooks.favorites = {
  onEnter() {
    syncFavorites();
  },
};

document.querySelector("[data-favorites-back]")?.addEventListener("click", () => {
  switchPage(favoritesReturnPage || "practice");
});

/* 添加收藏的通用函数 */
function addFavorite(term, category, source, metadata) {
  try {
    let favorites = STORE.getJSON(STORE.KEYS.FAVORITES, []);
    /* 避免重复收藏 */
    const exists = favorites.some(f => f.term === term);
    if (exists) {
      return;
    }
    const favorite = {
      term,
      category: category || "word",
      source: source || "",
      addedAt: Date.now()
    };
    if (metadata?.articleId) favorite.articleId = metadata.articleId;
    favorites.push(favorite);
    STORE.setJSON(STORE.KEYS.FAVORITES, favorites);
  } catch {}
}

function toggleReadingArticleFavorite(articleId) {
  const article = window.ReadingContentRegistry?.getReadingArticleById?.(articleId);
  if (!article) return false;
  const favorites = STORE.getJSON(STORE.KEYS.FAVORITES, []);
  const exists = favorites.some((item) => item.category === "article" && item.articleId === article.id);
  if (exists) removeFavorite(article.title);
  else addFavorite(article.title, "article", "reading", { articleId: article.id });
  return !exists;
}

/* 移除收藏的通用函数 */
function removeFavorite(term) {
  try {
    let favorites = STORE.getJSON(STORE.KEYS.FAVORITES, []);
    favorites = favorites.filter(f => f.term !== term);
    STORE.setJSON(STORE.KEYS.FAVORITES, favorites);
  } catch {}
}

/* ══════════════════════════════════════════
   收藏页：筛选标签
   ══════════════════════════════════════════ */
function wordStore() {
  return STORE.getJSON(STORE.KEYS.WORDS, {});
}

function wordSave(store) {
  STORE.setJSON(STORE.KEYS.WORDS, store);
}

function getCurrentReadingArticleContext() {
  const fromReader = (
    typeof readerChapters !== "undefined" &&
    typeof currentChapter !== "undefined" &&
    readerChapters[currentChapter]?.id
  ) ? readerChapters[currentChapter] : null;
  if (fromReader) {
    return {
      articleId: fromReader.id,
      title: fromReader.title || "",
      chapterIndex: currentChapter,
      source: "reader_state"
    };
  }
  const currentTitle = document.querySelector(".page-reader .sub-nav strong")?.textContent || "";
  const fallback = window.ReadingContentRegistry?.getAllReadingArticles?.().find((item) => item.title === currentTitle);
  return {
    articleId: fallback?.id || "",
    title: currentTitle,
    chapterIndex: -1,
    source: fallback?.id ? "dom_fallback" : "none"
  };
}

function getCurrentReadingArticleId() {
  return getCurrentReadingArticleContext().articleId;
}

function recordReadingNewWord({ word, translation = "", timestamp = "" } = {}) {
  const normalizedWord = typeof word === "string" ? word.trim() : "";
  if (!normalizedWord) return { added: false, duplicate: false, reason: "missing_word", articleId: "", wordId: "" };

  const ctx = getCurrentReadingArticleContext();
  const articleId = ctx.articleId;
  if (!articleId) return { added: false, duplicate: false, reason: "missing_article_id", articleId: "", wordId: "" };

  const wordId = normalizedWord.toLowerCase();
  const store = wordStore();
  if (store[wordId]) return { added: false, duplicate: true, reason: "already_exists", articleId, wordId };

  const recordedAt = typeof timestamp === "string" && Number.isFinite(Date.parse(timestamp))
    ? new Date(timestamp).toISOString()
    : new Date().toISOString();
  wordTrack(normalizedWord, translation, "reading", false, { articleId, source: "reading", timestamp: recordedAt });
  updateReadingStats();
  return { added: true, duplicate: false, reason: "", articleId, wordId };
}

window.recordReadingNewWord = recordReadingNewWord;

function wordTrack(text, trans, type, struggled, metadata = {}) {
  const key = String(text || "").toLowerCase().trim();
  if (!key) return;
  const store = wordStore();
  const existed = !!store[key];
  const articleId = metadata.articleId || (type === "reading" ? getCurrentReadingArticleId() : null);
  const recordedAt = typeof metadata.timestamp === "string" && Number.isFinite(Date.parse(metadata.timestamp))
    ? new Date(metadata.timestamp).toISOString()
    : new Date().toISOString();
  recordVocabularyEvidence({
    type: type === "reading" ? "reading_word_added" : (existed ? "vocabulary_word_seen" : "vocabulary_word_added"),
    word: text,
    source: metadata.source || (type === "reading" ? "reader_runtime_v1" : "word_training_runtime_v1"),
    articleId,
    quality: "tracked",
    timestamp: recordedAt
  });
  upsertLegacyVocabularyMetadata({
    text,
    trans,
    type,
    source: metadata.source || (type === "reading" ? "reading" : type),
    articleId,
    lessonId: metadata.lessonId || null,
    courseId: metadata.courseId || null
  });
  if (type === "reading" && articleId) {
    const stateApi = window.ReadingUserState;
    if (stateApi) {
      const nextState = stateApi.recordNewWord({
        state: stateApi.loadReadingUserState(),
        articleId,
        wordId: key,
        timestamp: recordedAt
      });
      stateApi.saveReadingUserState(nextState);
    }
    window.LearningContextLinker?.recordActivity?.("reading_word_added", { articleId, targetId: key, source: "reader_runtime_v1" });
  }
  const projection = buildVocabularyMemoryConsumerProjection();
  GrowthRecord.recordVocabularySnapshot({
    total: projection?.counts?.total || 0,
    mastered: projection?.counts?.mastered || 0,
    capabilityScore: projection?.capability?.score || 0
  });
  try {
    const today = new Date().toISOString().slice(0, 10);
    const sk = STORE.getJSON(STORE.KEYS.STREAK, { days: 0, lastDate: "" });
    if (sk.lastDate !== today) {
      const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
      sk.days = sk.lastDate === yesterday ? sk.days + 1 : 1;
      sk.lastDate = today;
      STORE.setJSON(STORE.KEYS.STREAK, sk);
    }
  } catch {}
}

function wordGetReviewCandidates() {
  const store = wordStore();
  return getVocabularyTrainingState(Object.values(store)).review.slice();
}

document.querySelectorAll(".fav-tabs button").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".fav-tabs button").forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");

    const filter = btn.dataset.favFilter;
    document.querySelectorAll(".fav-item").forEach((item) => {
      if (filter === "all" || item.dataset.favCat === filter) {
        item.removeAttribute("hidden");
      } else {
        item.setAttribute("hidden", "");
      }
    });
  });
});

/* ══════════════════════════════════════════
   分享页按钮
   ══════════════════════════════════════════ */
document.querySelector(".share-actions .primary-action")?.addEventListener("click", () => {
  showToast("图片已保存到相册");
});
document.querySelector(".share-actions button:not(.primary-action)")?.addEventListener("click", () => {
  showToast("链接已复制");
});

/* ══════════════════════════════════════════
   会员页按钮
   ══════════════════════════════════════════ */
document.getElementById("startTrialBtn")?.addEventListener("click", () => {
  showConfirm("确认开始 7 天免费试用？试用期结束后 ¥38/月，可随时取消。", "开始试用", () => {
    Membership.startTrial();
    Membership.setSource("trial");
    /* 按入口来源决定试用激活后的去向：
       - "member-card"（免费数据卡片入口）→ 进入会员详情页 member-status
       - "growth"（成长数据卡片入口）→ 回成长记录页并打开成长记录详情弹窗
       - { type: "feature", returnTarget, returnAction? }→ 回触发升级的功能页，可选执行附加动作 */
    const entry = memberEntrySource;
    memberEntrySource = null;
    const navigateAfterTrial = () => {
      /* 试用激活后用 replaceHistory 跳转，把 member 购买页从历史栈中替换掉：
         返回时（含 iOS 边缘右滑手势）直接回到申请会员前的页面，不经过 member 购买页 */
      if (entry && typeof entry === "object" && entry.type === "feature") {
        switchPage(entry.returnTarget, { replaceHistory: true });
        if (typeof entry.returnAction === "function") {
          setTimeout(() => { try { entry.returnAction(); } catch (e) { /* ignore */ } }, 300);
        }
      } else if (entry === "growth") {
        switchPage("profile", { replaceHistory: true });
        try {
          const viewModel = buildProfileViewModel();
          syncProfileStats(viewModel.profileData);
          syncGrowthRecord(viewModel.profileData);
          renderProfileViewModel(viewModel);
        } catch (e) { /* 视图刷新失败不影响试用激活 */ }
        setTimeout(() => {
          try { openGrowthDetail(); } catch (e) { /* 弹窗打开失败不影响试用 */ }
        }, 300);
      } else {
        switchPage("member-status", { replaceHistory: true });
      }
      showToast("七天会员试用已开始");
    };
    navigateAfterTrial();
  });
});
document.querySelector(".member-restore")?.addEventListener("click", () => {
  showToast("正在检查已有购买记录...");
});

/* ── 会员状态页：续费按钮 → 跳转到会员购买页 ── */
document.getElementById("memberStatusRenewBtn")?.addEventListener("click", () => {
  switchPage("member");
});
/* 会员状态页的"恢复购买"复用会员页的提示 */
document.querySelector(".page-member-status .member-restore")?.addEventListener("click", () => {
  showToast("正在检查已有购买记录...");
});
/* 会员状态页的"邀请好友"按钮 → 跳转到邀请页 */
document.querySelector(".page-member-status .member-share-btn")?.addEventListener("click", () => {
  switchPage("invite");
});

/* 会员页隐私/条款链接 */
(function() {
  var links = document.querySelectorAll(".member-fine-print a");
  if (links[0]) {
    links[0].addEventListener("click", function(e) { e.preventDefault(); showSettingsSheet("privacy"); });
  }
  if (links[1]) {
    links[1].addEventListener("click", function(e) { e.preventDefault(); showSettingsSheet("terms"); });
  }
})();

/* ══════════════════════════════════════════
   词典卡片：语速切换 + 跟读
   ══════════════════════════════════════════ */
document.querySelector(".dict-audio")?.addEventListener("click", function(e) {
  var btn = e.target.closest("button");
  if (!btn) return;
  document.querySelectorAll(".dict-audio button").forEach(function(b) { b.classList.remove("active"); });
  btn.classList.add("active");
  showToast("已切换为" + btn.textContent.trim() + "播放");
});

document.querySelector(".speak-muted")?.addEventListener("click", function() {
  this.classList.toggle("speak-active");
  if (this.classList.contains("speak-active")) {
    this.textContent = "正在跟读...";
    this.setAttribute("aria-label", "正在录音");
    showToast("请对着麦克风朗读上方例句");
  } else {
    this.textContent = "跟读";
    this.setAttribute("aria-label", "跟读（需麦克风权限）");
  }
});

/* ══════════════════════════════════════════
   showToast 轻提示
   ══════════════════════════════════════════ */
function showToast(msg, duration) {
  var toast = document.createElement("div");
  toast.className = "makeup-toast";
  toast.innerHTML = msg;
  toast.setAttribute("role", "status");
  document.querySelector(".screen")?.appendChild(toast);
  requestAnimationFrame(function() {
    toast.classList.add("show");
    setTimeout(function() {
      toast.classList.remove("show");
      setTimeout(function() { toast.remove(); }, 400);
    }, duration || 2000);
  });
}

/* ══════════════════════════════════════════
   课程页 — Falou式微课程（Micro Lesson）
   每课 ≈ 8 步 · 1-3 分钟 · 高频完成感
   ══════════════════════════════════════════ */
(function() {
  const micBtn    = document.querySelector(".ls-mic");
  const wordEl    = document.querySelector(".ls-card-sentence");
  const transEl   = document.querySelector(".ls-card-trans");
  const card      = document.querySelector(".ls-card");
  const bird      = document.querySelector(".ls-bird span");
  const titleEl   = document.getElementById("lessonTitle");
  const subtitleEl= document.querySelector(".lesson-copy p");
  const progressFill = document.getElementById("lessonProgressFill");
  const energyEl    = document.getElementById("lessonEnergy");

  if (!micBtn || !wordEl) return;

  /* Level-based speaking course engines */
  const lessonThemes = [
    {
      theme: "在咖啡店点单",
      _level: "A1",
      goal: "在咖啡店点一杯咖啡，并回答冷热选择",
      stages: [
        { type: "word", text: "coffee", trans: "咖啡", hint: "先听发音，再慢慢跟读这个词" },
        { type: "phrase", text: "a coffee", trans: "一杯咖啡", hint: "两个词连起来，自然一点" },
        { type: "phrase", text: "hot coffee", trans: "热咖啡", hint: "后面点单可能会用到" },
        { type: "phrase", text: "iced coffee", trans: "冰咖啡", hint: "记住 iced 是「冰的」" },
        { type: "sentence", text: "I want a coffee.", trans: "我想要一杯咖啡。", hint: "先听，再跟着说整句" },
        { type: "sentence", text: "I'd like a coffee.", trans: "我想要一杯咖啡。", hint: "在店里更常用这种说法" },
        { type: "scene", text: "Can I get a coffee?", trans: "我可以要一杯咖啡吗？", hint: "📍 咖啡店柜台" },
        { type: "scene", text: "I'd like a coffee, please.", trans: "请给我一杯咖啡。", hint: "加上 please 更礼貌" },
        { type: "scene", text: "Can I have an iced coffee?", trans: "我可以要一杯冰咖啡吗？", hint: "把刚才的词放进真实场景" },
        { type: "dialogue", role: "clerk", listenOnly: true, text: "What would you like?", trans: "你想点什么？" },
        { type: "dialogue", role: "user", text: "I'd like a coffee.", trans: "我想要一杯咖啡。", hint: "coffee · I'd like a coffee" },
        { type: "dialogue", role: "clerk", listenOnly: true, text: "Hot or iced?", trans: "热的还是冰的？" },
        { type: "dialogue", role: "user", text: "Iced, please.", trans: "冰的，谢谢。", hint: "iced · Iced, please." },
        { type: "dialogue", role: "clerk", listenOnly: true, text: "Anything else?", trans: "还要别的吗？" },
        { type: "dialogue", role: "user", text: "No, thanks.", trans: "不用了，谢谢。", hint: "No thanks · That's all" },
        { type: "dialogue", role: "clerk", listenOnly: true, text: "Alright. One iced coffee.", trans: "好的，一杯冰咖啡。" },
        {
          type: "complete",
          text: "完成！",
          trans: "我会做什么\n\n✓ 在咖啡店点一杯咖啡\n✓ 回答热咖啡还是冰咖啡\n✓ 礼貌地完成一次点单",
          hint: "今天不需要学很多，你已经能在店里点咖啡了",
        },
      ],
    },
    {
      theme: "第一次见面",
      _level: "A1",
      goal: "完成一次基础自我介绍",
      stages: [
        { type: "word", text: "name", trans: "名字", hint: "先把这个词读顺" },
        { type: "word", text: "nice", trans: "好的；令人愉快的", hint: "见面问候里常常用到" },
        { type: "phrase", text: "my name", trans: "我的名字", hint: "两个词连起来读" },
        { type: "phrase", text: "Nice to meet you", trans: "很高兴认识你", hint: "问候常用语，语调轻一点" },
        { type: "sentence", text: "My name is Li Ming.", trans: "我叫李明。", hint: "用刚才的词组成一句" },
        { type: "sentence", text: "Nice to meet you.", trans: "很高兴认识你。", hint: "说一整句，中间自然停顿" },
        { type: "scene", text: "What's your name?", trans: "你叫什么名字？", hint: "别人问你名字时可以这样听" },
        { type: "scene", text: "Nice to meet you too.", trans: "我也很高兴认识你。", hint: "回应别人的问候" },
        { type: "dialogue", role: "other", listenOnly: true, text: "Hi, what's your name?", trans: "嗨，你叫什么名字？" },
        { type: "dialogue", role: "user", text: "My name is Li Ming.", trans: "我叫李明。", hint: "my name · Li Ming" },
        { type: "dialogue", role: "other", listenOnly: true, text: "Nice to meet you.", trans: "很高兴认识你。" },
        { type: "dialogue", role: "user", text: "Nice to meet you too.", trans: "我也很高兴认识你。", hint: "Nice to meet you too" },
        {
          type: "complete",
          text: "完成！",
          trans: "我会做什么\n\n✓ 向别人介绍自己的名字\n✓ 回应初次见面问候\n✓ 完成一次自我介绍",
          hint: "重点是敢开口，不追求完美",
        },
      ],
    },
    {
      theme: "聊周末",
      _level: "A2",
      goal: "完成一次持续性日常聊天",
      stages: [
        { text: "I usually...", trans: "我通常……", type: "core", hint: "A2 开始练持续聊天的开头" },
        { text: "I usually stay home.\nI usually watch movies.\nI usually meet friends.", trans: "我通常待在家 / 看电影 / 见朋友", type: "phrase", hint: "先跟着提示说，不急着自由发挥" },
        { text: "I usually stay home on weekends.", trans: "我周末通常待在家。", type: "sentence", hint: "on weekends 放在句末更自然" },
        { text: "What do you usually do on weekends?\nstay home · watch movies · meet friends", trans: "你周末通常做什么？", type: "guided", hint: "提示会逐渐减少，先用给出的词回答" },
        { text: "A: What do you usually do on weekends?\nUser: I usually watch movies.\nA: Sounds nice. Who do you watch with?\nUser: With my friends.", trans: "周末闲聊对话", type: "dialogue", hint: "A2 重点是接住第二个问题" },
        { text: "Talk about your weekend.", trans: "完成：聊一聊你的周末", type: "complete", hint: "你可以连续回答两轮了" },
      ],
    },
    {
      theme: "健康预约",
      _level: "A2",
      goal: "完成一个常见服务场景",
      stages: [
        { text: "I need to...", trans: "我需要……", type: "core", hint: "服务场景里 need to 很常用" },
        { text: "I need to see a doctor.\nI need to make an appointment.\nI need to change the time.", trans: "看医生 / 预约 / 改时间", type: "phrase", hint: "每句都从 I need to 开始" },
        { text: "I need to make an appointment for tomorrow.", trans: "我需要预约明天。", type: "sentence", hint: "for tomorrow 放在最后" },
        { text: "How can I help you?\nsee a doctor · make an appointment · change the time", trans: "我能帮你什么？", type: "guided", hint: "用 I need to... 回答" },
        { text: "Staff: How can I help you?\nUser: I need to make an appointment.\nStaff: For today or tomorrow?\nUser: Tomorrow, please.", trans: "预约服务对话", type: "dialogue", hint: "听懂选择题并回答" },
        { text: "Book a simple appointment.", trans: "完成：预约一个服务", type: "complete", hint: "你完成了一个真实服务微任务" },
      ],
    },
    {
      theme: "讲一次旅行",
      _level: "B1",
      goal: "讲述经历并补充原因",
      stages: [
        { text: "I went to...", trans: "我去了……", type: "core", hint: "B1 开始讲经历，先给出事件" },
        { text: "I went to Shanghai last year. It was exciting.", trans: "我去年去了上海，很让人兴奋。", type: "example", hint: "真实例句 = 事件 + 感受" },
        { text: "I went to Beijing / Chengdu / Hangzhou.", trans: "替换地点表达经历", type: "swap", hint: "先替换地点，再补充感受" },
        { text: "Where did you go?\nWhen did you go?\nHow was it?", trans: "提示表达：去哪、何时、感受", type: "prompted", hint: "按照三个提示说一小段" },
        { text: "I went to Chengdu last year. The food was great, and people were friendly.", trans: "半自由表达示例", type: "semi_free", hint: "加 and 连接两个细节" },
        { text: "A: Tell me about a trip.\nUser: I went to Chengdu last year.\nA: Why did you like it?\nUser: Because the food was great.", trans: "经历交流", type: "exchange", hint: "B1 要能回答 why" },
        { text: "Tell one travel experience.", trans: "完成：讲一次旅行经历", type: "complete", hint: "你能讲一段经历了" },
      ],
    },
    {
      theme: "推荐一部电影",
      _level: "B1",
      goal: "表达观点并给出原因",
      stages: [
        { text: "I recommend...", trans: "我推荐……", type: "core", hint: "先直接给观点" },
        { text: "I recommend this movie because it is funny.", trans: "我推荐这部电影，因为它很有趣。", type: "example", hint: "because 后面给原因" },
        { text: "funny / moving / exciting", trans: "有趣 / 感人 / 刺激", type: "swap", hint: "替换评价词" },
        { text: "What movie do you recommend?\nWhy?", trans: "提示表达：推荐什么，为什么", type: "prompted", hint: "先一句观点，再一句原因" },
        { text: "I recommend Coco because it is moving and easy to understand.", trans: "半自由表达示例", type: "semi_free", hint: "加入 and 扩展理由" },
        { text: "A: What movie do you recommend?\nUser: I recommend Coco.\nA: Why?\nUser: Because it is moving.", trans: "观点交流", type: "exchange", hint: "重点是观点清楚" },
        { text: "Recommend one movie.", trans: "完成：推荐一部电影", type: "complete", hint: "你完成了观点表达微任务" },
      ],
    },
    {
      theme: "远程办公好不好",
      _level: "B2",
      goal: "参与一个较复杂讨论",
      stages: [
        { text: "Remote work can be helpful, but it also has problems.", trans: "远程办公有帮助，但也有问题。", type: "topic", hint: "B2 先接收话题和两面性" },
        { text: "on the one hand / on the other hand / in my view", trans: "一方面 / 另一方面 / 在我看来", type: "key_expression", hint: "这些是讨论型表达的骨架" },
        { text: "Some people like remote work because it saves time.", trans: "理解观点：支持远程办公", type: "understand", hint: "先理解别人的观点" },
        { text: "I agree. / I partly agree. / I disagree.", trans: "选择立场", type: "choose_view", hint: "先选立场，再扩展" },
        { text: "I partly agree because remote work saves time, but communication can be harder.", trans: "扩展观点", type: "expand_view", hint: "用 because + but 做平衡表达" },
        { text: "What do you think about remote work?", trans: "自由表达", type: "free", hint: "说出你的立场和一个理由" },
        { text: "A: Do you prefer remote work?\nUser: I partly agree with it.\nA: Why?\nUser: It saves time, but teamwork is harder.", trans: "讨论模拟", type: "discuss", hint: "B2 要能处理追问" },
        { text: "Discuss remote work.", trans: "完成：参与远程办公讨论", type: "complete", hint: "你已经能表达平衡观点" },
      ],
    },
    {
      theme: "AI 会不会改变教育",
      _level: "B2",
      goal: "表达并扩展抽象观点",
      stages: [
        { text: "AI may change education in many ways.", trans: "AI 可能会在很多方面改变教育。", type: "topic", hint: "先进入抽象话题" },
        { text: "personalized learning / replace teachers / improve access", trans: "个性化学习 / 取代老师 / 提高可及性", type: "key_expression", hint: "抓住关键词再开口" },
        { text: "AI can help students learn at their own pace.", trans: "理解观点：AI 能帮助学生按自己的节奏学习", type: "understand", hint: "听懂一个支持观点" },
        { text: "I think AI will support teachers, not replace them.", trans: "选择立场", type: "choose_view", hint: "立场要明确" },
        { text: "It can save time, but students still need human guidance.", trans: "扩展观点", type: "expand_view", hint: "用 but 加限制条件" },
        { text: "How will AI change learning?", trans: "自由表达", type: "free", hint: "说一个变化和一个原因" },
        { text: "A: Will AI replace teachers?\nUser: I don't think so.\nA: Why not?\nUser: Students still need human guidance.", trans: "讨论模拟", type: "discuss", hint: "回答 why not" },
        { text: "Discuss AI and education.", trans: "完成：讨论 AI 与教育", type: "complete", hint: "你完成了抽象话题表达" },
      ],
    },
    {
      theme: "项目汇报",
      _level: "C1",
      goal: "完成结构化职场表达",
      stages: [
        { text: "The project is on track, but we need to manage one risk.", trans: "真实材料输入：项目正常推进，但有一个风险。", type: "input", hint: "C1 先处理真实职场信息" },
        { text: "progress / risk / next step", trans: "提炼观点：进展、风险、下一步", type: "extract", hint: "先提炼三点" },
        { text: "First, we finished the prototype. Second, the timeline is tight. Next, we need user feedback.", trans: "结构化表达", type: "structure", hint: "用 First / Second / Next 组织" },
        { text: "I understand the concern, but we can reduce the risk by testing earlier.", trans: "反驳训练", type: "rebuttal", hint: "先承认，再提出方案" },
        { text: "Give a 30-second project update.", trans: "长篇回答", type: "long_answer", hint: "目标是清楚，不是背稿" },
        { text: "Manager: What's the main risk?\nUser: The timeline is tight.\nManager: How will you handle it?\nUser: We will test earlier and adjust the scope.", trans: "会议模拟", type: "meeting", hint: "职场重点是回应追问" },
        { text: "Deliver a project update.", trans: "完成：项目汇报", type: "complete", hint: "你完成了一次职场汇报" },
      ],
    },
    {
      theme: "给出建议",
      _level: "C1",
      goal: "在会议里提出可执行建议",
      stages: [
        { text: "The team is spending too much time on manual work.", trans: "真实材料输入：团队手工工作太多。", type: "input", hint: "先抓住问题" },
        { text: "problem / impact / proposal", trans: "观点提炼：问题、影响、建议", type: "extract", hint: "职场建议要有结构" },
        { text: "The problem is manual work. It slows us down. I suggest we automate the report.", trans: "结构化表达", type: "structure", hint: "问题 + 影响 + 建议" },
        { text: "That may take time, but it will save time every week.", trans: "反驳训练", type: "rebuttal", hint: "回应成本担忧" },
        { text: "Give one practical suggestion to your team.", trans: "长篇回答", type: "long_answer", hint: "说出建议和收益" },
        { text: "Lead: Why should we do this now?\nUser: It saves time every week.\nLead: What is the first step?\nUser: We can automate one report first.", trans: "会议模拟", type: "meeting", hint: "回答要可执行" },
        { text: "Make a meeting suggestion.", trans: "完成：会议建议", type: "complete", hint: "你能在会议里推进事情了" },
      ],
    },
    {
      theme: "自由与责任",
      _level: "C2",
      goal: "完成深度抽象表达和追问",
      stages: [
        { text: "Freedom without responsibility can become harmful.", trans: "真实话题：没有责任的自由可能有害。", type: "topic_input", hint: "C2 处理抽象观点" },
        { text: "One view values personal choice. Another view emphasizes social responsibility.", trans: "多观点输入", type: "multi_view", hint: "先看到两种立场" },
        { text: "I believe freedom and responsibility should balance each other.", trans: "立场选择", type: "stance", hint: "立场要有张力" },
        { text: "Speak for 45 seconds: where should society draw the line?", trans: "即兴表达", type: "impromptu", hint: "围绕边界展开" },
        { text: "If freedom causes harm, who should be responsible?", trans: "深度追问", type: "deep_followup", hint: "回答追问时先定义条件" },
        { text: "Opponent: Individual freedom should come first.\nUser: I agree partly, but freedom needs limits when it harms others.", trans: "辩论模拟", type: "debate", hint: "承认一部分，再推进自己的立场" },
        { text: "Debate freedom and responsibility.", trans: "完成：深度表达", type: "complete", hint: "你完成了一次抽象辩论" },
      ],
    },
    {
      theme: "全球化",
      _level: "C2",
      goal: "进行跨文化深度讨论",
      stages: [
        { text: "Globalization connects people, but it can also weaken local cultures.", trans: "真实话题：全球化连接人，也可能削弱本土文化。", type: "topic_input", hint: "先处理复杂命题" },
        { text: "economic opportunity / cultural identity / inequality", trans: "多观点输入：经济机会、文化身份、不平等", type: "multi_view", hint: "抽象话题先抓维度" },
        { text: "I think globalization is valuable, but it must protect cultural diversity.", trans: "立场选择", type: "stance", hint: "给出有条件的立场" },
        { text: "Speak for 45 seconds: what should countries protect?", trans: "即兴表达", type: "impromptu", hint: "说一个观点，两个理由" },
        { text: "Can local identity survive in a global market?", trans: "深度追问", type: "deep_followup", hint: "先回答 yes/no，再解释" },
        { text: "Opponent: Globalization makes cultures the same.\nUser: It can, but people can also share culture more widely.", trans: "辩论模拟", type: "debate", hint: "处理反方观点" },
        { text: "Debate globalization.", trans: "完成：跨文化讨论", type: "complete", hint: "你完成了一次 C2 深度表达" },
      ],
    },
  ];

  const lessonEngineMap = {
    "Pre-A1": "A1",
    A1: "A1",
    A2: "A2",
    B1: "B1",
    B2: "B2",
    C1: "C1",
    C2: "C2",
  };

  const getLessonEngineLevel = () => lessonEngineMap[getUserLevel()] || "A1";

  const getLessonDeck = () => {
    const engineLevel = getLessonEngineLevel();
    const deck = lessonThemes.filter((theme) => theme._level === engineLevel);
    return deck.length ? deck : lessonThemes.filter((theme) => theme._level === "A1");
  };

  window._lessonThemes = lessonThemes;

  /* Level-aware encouragement pool */
  const feedbackPool = {
    core: {
      high: ["核心表达很清楚", "已经开口了，很好", "先说顺这一句就够了"],
      medium: ["核心表达不错", "继续保持这个节奏", "表达越来越稳了"],
      low: ["这句可以再顺一点", "多练习几次会更好", "试着放慢语速"]
    },
    phrase: {
      high: ["替换得不错", "结构开始稳定了", "这个表达很常用"],
      medium: ["替换表达可以更自然", "继续尝试不同搭配", "结构还可以优化"],
      low: ["再试试其他搭配", "多听几遍原音", "注意重音位置"]
    },
    sentence: {
      high: ["句子自然多了", "节奏不错", "已经能说完整句了"],
      medium: ["句子基本通顺", "继续练习会更好", "注意句尾语调"],
      low: ["可以再流畅一点", "多跟读几遍", "试着分句练习"]
    },
    guided: {
      high: ["按提示回答得很好", "反应更快了", "继续保持这个节奏"],
      medium: ["提示回答完成", "反应还可以", "试着减少提示"],
      low: ["可以再试一次", "看看提示再回答", "不要着急"]
    },
    dialogue: {
      high: ["对话接得住", "很像真实场景", "已经能完成这个小任务了"],
      medium: ["对话进行中", "继续保持", "试着更自然一点"],
      low: ["对话可以更流畅", "多听几遍示范", "注意对话节奏"]
    },
    complete: {
      high: ["完成一课，很棒", "这就是开口能力", "今天这个微任务拿下了"],
      medium: ["完成本课", "继续加油", "下一课会更好"],
      low: ["完成了基础要求", "还需要多加练习", "复习一下再继续"]
    },
    example: {
      high: ["例句读得很稳", "表达更完整了", "这句可以直接用"],
      medium: ["例句基本掌握", "继续练习", "注意发音细节"],
      low: ["可以再跟读几遍", "注意语音语调", "慢慢来不着急"]
    },
    swap: {
      high: ["替换表达很灵活", "开始会举一反三了", "这个变化很自然"],
      medium: ["替换表达不错", "继续尝试更多变化", "可以更灵活一点"],
      low: ["试试其他替换方式", "看看例子再试", "多练习就会了"]
    },
    prompted: {
      high: ["提示表达完成得不错", "内容组织更清楚了", "已经能回答关键问题了"],
      medium: ["提示回答完成", "组织还可以", "试着更简洁一点"],
      low: ["可以再整理一下", "看看提示再组织", "不要遗漏要点"]
    },
    semi_free: {
      high: ["半自由表达不错", "开始有自己的内容了", "表达更像真实聊天了"],
      medium: ["半自由表达完成", "继续扩展内容", "试着更自然一点"],
      low: ["可以再展开说说", "多想想其他角度", "不要紧张"]
    },
    exchange: {
      high: ["追问也接住了", "交流感出来了", "回答有原因了"],
      medium: ["追问回答完成", "继续保持交流", "可以更深入一点"],
      low: ["试着回答更完整", "多想想再回答", "注意听清楚问题"]
    },
    topic: {
      high: ["话题理解到位", "观点入口很清楚", "讨论感开始了"],
      medium: ["话题理解不错", "继续展开", "可以更深入一点"],
      low: ["再理解一下话题", "看看例子再表达", "不要着急"]
    },
    key_expression: {
      high: ["关键表达抓住了", "这些短语很有用", "表达骨架搭起来了"],
      medium: ["关键表达掌握", "继续巩固", "多使用这些短语"],
      low: ["再找找关键表达", "看看提示", "多练习几次"]
    },
    understand: {
      high: ["观点理解清楚", "听懂核心意思了", "可以开始选择立场了"],
      medium: ["观点理解基本到位", "继续分析", "注意细节"],
      low: ["再仔细听一遍", "看看解释再理解", "不要着急"]
    },
    choose_view: {
      high: ["立场很明确", "观点开头不错", "先表态很重要"],
      medium: ["立场清楚", "继续展开", "可以更明确一点"],
      low: ["再想想你的立场", "看看选项再决定", "不要犹豫"]
    },
    expand_view: {
      high: ["观点扩展得更完整", "理由和转折都有了", "表达更成熟了"],
      medium: ["观点扩展完成", "继续丰富内容", "可以更有逻辑一点"],
      low: ["试着多说一点", "想想其他理由", "组织一下语言"]
    },
    free: {
      high: ["自由表达不错", "你的观点出来了", "继续说下去"],
      medium: ["自由表达完成", "继续练习", "可以更流畅一点"],
      low: ["试着多说一点", "不要紧张", "慢慢来"]
    },
    discuss: {
      high: ["讨论模拟完成", "追问处理得不错", "很有交流感"],
      medium: ["讨论进行中", "继续保持", "可以更主动一点"],
      low: ["试着多参与讨论", "听听别人的观点", "不要害羞"]
    },
    input: {
      high: ["材料重点抓住了", "信息输入完成", "职场语境进入了"],
      medium: ["材料理解不错", "继续深入", "注意细节"],
      low: ["再看看材料", "重点再梳理一下", "不要着急"]
    },
    extract: {
      high: ["提炼很清楚", "结构意识很好", "重点抓得准"],
      medium: ["提炼完成", "继续练习", "可以更精炼一点"],
      low: ["再提炼一下", "看看要点", "不要遗漏关键信息"]
    },
    structure: {
      high: ["结构化表达不错", "层次清楚", "这很像会议表达"],
      medium: ["结构基本清晰", "继续优化", "层次可以更分明"],
      low: ["再组织一下结构", "看看例子", "不要着急"]
    },
    rebuttal: {
      high: ["回应反对意见很稳", "先承认再推进，很好", "表达更有说服力了"],
      medium: ["回应完成", "继续练习", "可以更有力一点"],
      low: ["试着更有力地回应", "想想再回答", "不要紧张"]
    },
    long_answer: {
      high: ["长回答开始成型", "逻辑保持住了", "表达有完整度"],
      medium: ["长回答完成", "继续练习", "逻辑可以更清晰"],
      low: ["试着分段回答", "组织一下思路", "不要着急"]
    },
    meeting: {
      high: ["会议追问接住了", "职场沟通感很强", "回答很可执行"],
      medium: ["会议模拟完成", "继续练习", "可以更专业一点"],
      low: ["再练习一下", "看看例子", "不要紧张"]
    },
    topic_input: {
      high: ["抽象话题进入了", "命题理解不错", "可以展开深层表达了"],
      medium: ["话题理解不错", "继续展开", "可以更深入"],
      low: ["再理解一下话题", "看看解释", "不要着急"]
    },
    multi_view: {
      high: ["多观点抓得清楚", "思考更立体了", "讨论维度建立了"],
      medium: ["多观点理解", "继续分析", "可以更全面"],
      low: ["再看看其他观点", "多想想", "不要着急"]
    },
    stance: {
      high: ["立场有深度", "表达有判断力", "观点站稳了"],
      medium: ["立场明确", "继续深化", "可以更有力"],
      low: ["再想想立场", "看看理由", "不要犹豫"]
    },
    impromptu: {
      high: ["即兴表达不错", "继续把观点展开", "表达很有张力"],
      medium: ["即兴表达完成", "继续练习", "可以更流畅"],
      low: ["试着多说一点", "不要紧张", "慢慢来"]
    },
    deep_followup: {
      high: ["深度追问接住了", "回答更细了", "抽象表达更稳"],
      medium: ["追问回答完成", "继续深入", "可以更细致"],
      low: ["再想想回答", "看看提示", "不要着急"]
    },
    debate: {
      high: ["辩论回应有力量", "反方观点处理得好", "高级表达感出来了"],
      medium: ["辩论回应完成", "继续练习", "可以更有力"],
      low: ["试着更有力地回应", "想想再回答", "不要紧张"]
    },
    word: {
      high: ["发音很标准", "这个词读得很准", "完美！"],
      medium: ["发音不错", "很好的开始", "这个词读顺了"],
      low: ["这个词可以再练", "多听几遍原音", "注意发音细节"]
    },
    scene: {
      high: ["场景句很自然", "像真实生活里会说", "这句可以直接用"],
      medium: ["场景句完成", "继续练习", "可以更自然"],
      low: ["试着更自然一点", "多跟读几遍", "注意语境"]
    },
    full: {
      high: ["越来越自然了", "节奏很好", "这就是语感"],
      medium: ["表达完成", "继续练习", "可以更流畅"],
      low: ["试着多说一点", "不要紧张", "慢慢来"]
    },
    natural: {
      high: ["听起来很地道", "你已经可以自由表达了", "这句话记住了"],
      medium: ["表达很自然", "继续练习", "越来越好了"],
      low: ["可以更自然一点", "多听多说", "不要着急"]
    },
  };

  const stageLabels = {
    word: "认识单词",
    phrase: "扩展词组",
    sentence: "短句",
    scene: "场景句",
    core: "核心表达",
    guided: "提示式回答",
    dialogue: "情景对话",
    complete: "完成",
    example: "真实例句",
    swap: "观点替换",
    prompted: "提示表达",
    semi_free: "半自由表达",
    exchange: "情景交流",
    topic: "话题输入",
    key_expression: "关键表达",
    understand: "观点理解",
    choose_view: "观点选择",
    expand_view: "观点扩展",
    free: "自由表达",
    discuss: "讨论模拟",
    input: "真实材料输入",
    extract: "观点提炼",
    structure: "结构化表达",
    rebuttal: "反驳训练",
    long_answer: "长篇回答",
    meeting: "会议模拟",
    topic_input: "真实话题",
    multi_view: "多观点输入",
    stance: "立场选择",
    impromptu: "即兴表达",
    deep_followup: "深度追问",
    debate: "辩论模拟",
    full: "真实场景",
    natural: "情景确认",
  };
/* ══════════════════════════════════════════
     隐藏系统 1：词库追踪（localStorage）
     ══════════════════════════════════════════ */
  let themeIndex   = 0;
  let stageIndex   = 0;
  let recording    = false;
  let timer        = null;
  let evaluated    = false;
  let needsHelp    = false;  /* 用户在当前阶段是否用了重听/听原音 */
  let energy       = 1;      /* 能量值，完成阶段后增加 */

  function ct()  { const deck = getLessonDeck(); return deck[themeIndex % deck.length]; }
  function cs()  { return ct().stages[stageIndex]; }
  function total(){ return ct().stages.length; }

  const roleLabels = { clerk: "店员", other: "对方", user: "轮到你" };

  function formatStageText(s) {
    if (s.type === "complete") return s.text || "完成！";
    if (s.type === "dialogue" && s.role === "clerk") return "Clerk: " + s.text;
    if (s.type === "dialogue" && s.role === "other") return "A: " + s.text;
    return s.text;
  }

  function formatStageTrans(s) {
    if (s.type === "dialogue" && s.role && s.role !== "user") {
      return (roleLabels[s.role] || "对方") + " · " + s.trans;
    }
    if (s.type === "dialogue" && s.role === "user") {
      return "轮到你 · " + s.trans;
    }
    return s.trans;
  }

  function getMicLabel(s, isEvaluated) {
    if (isEvaluated) return s.type === "complete" ? "完成本课" : "继续下一步";
    if (s.listenOnly) return "听完了，继续";
    if (s.type === "complete") return "完成本课";
    return "按住说话";
  }

  function isListenStage(s) {
    return Boolean(s.listenOnly || (s.type === "dialogue" && s.role && s.role !== "user"));
  }

  /* 课程页通用收藏入口已移除：checkFavoriteStatus 函数已删除，
     单词级收藏（data-add-to-vocab）仍保留，收藏页和 STORE.KEYS.FAVORITES 不变。 */

  function loadStage() {
    const s = cs();
    const displayText = formatStageText(s);
    wordEl.textContent = displayText;
    transEl.textContent = formatStageTrans(s);
    wordEl.classList.toggle("is-long", displayText.length > 28 || displayText.includes("\n"));
    card.classList.remove("passed");
    evaluated = false;
    needsHelp  = false;
    if (timer) { clearTimeout(timer); timer = null; }
    recording = false;
    micBtn.classList.remove("recording");
    const micLabel = micBtn.querySelector("span");
    if (micLabel) micLabel.textContent = getMicLabel(s, false);
    if (progressFill) progressFill.style.width = (stageIndex / Math.max(total() - 1, 1) * 100) + "%";
    if (titleEl) titleEl.textContent = ct().theme;
    if (subtitleEl) {
      subtitleEl.textContent = (stageLabels[s.type] || "练习") + " · " + (stageIndex + 1) + "/" + total();
    }
    if (bird) bird.textContent = isListenStage(s) ? "👂" : "🙂";
    if (isListenStage(s)) {
      setTimeout(() => speakLessonText(1), 420);
    }
    /* 重置慢速和提示按钮状态 */
    document.querySelector(".ls-listen")?.classList.remove("active");
    document.querySelector(".ls-follow")?.classList.remove("active");
    /* 更新能量显示 */
    if (energyEl) {
      energyEl.textContent = energy;
    }
    /* 计算并保存当前学习进度 */
    const progressPercent = Math.round((stageIndex / Math.max(total() - 1, 1)) * 100);
    
    /* 同步当前阶段、主题和进度到首页 */
    try {
      STORE.set(STORE.KEYS.PHASE, s.type);
      STORE.setJSON(STORE.KEYS.CURRENT_THEME, { theme: ct().theme, idx: themeIndex });
      STORE.set(STORE.KEYS.THEME_PROGRESS, JSON.stringify({ themeIndex, stageIndex, progress: progressPercent }));
    } catch {}
  }

  function randomFeedback(type, score) {
    const pool = feedbackPool[type] || feedbackPool.word;
    
    /* 根据评分选择不同语气的反馈 */
    let level;
    if (score >= 85) {
      level = "high";
    } else if (score >= 60) {
      level = "medium";
    } else {
      level = "low";
    }
    
    const feedbacks = pool[level] || pool.medium;
    return feedbacks[Math.floor(Math.random() * feedbacks.length)];
  }

  function showToast(msg, duration) {
    const toast = document.createElement("div");
    toast.className = "makeup-toast";
    toast.textContent = msg;
    toast.setAttribute("role", "status");
    document.querySelector(".screen")?.appendChild(toast);
    requestAnimationFrame(() => {
      toast.classList.add("show");
      setTimeout(() => {
        toast.classList.remove("show");
        setTimeout(() => toast.remove(), 400);
      }, duration || 1400);
    });
  }

  /* ── 完成一课 ── */
  function finishTheme() {
    const doneGoal = ct().goal;
    if (progressFill) progressFill.style.width = "100%";
    if (bird) bird.textContent = "🎉";
    card.classList.add("passed");
    card.style.transform = "scale(1.04)";
    setTimeout(() => { card.style.transform = ""; }, 300);
    showToast(doneGoal ? "完成：" + doneGoal + " 🎉" : "太棒了！完成一课 🎉", 2200);
    navigator.vibrate?.([10, 60, 10, 60, 10]);

    /* @deprecated 旧 XP 写入已冻结。保留历史数据，不再产生新 legacy XP。不影响能力成长值。 */
    // UserState.addXp(energy); // frozen: legacy XP write stopped

    /* 停顿后进入下一课 */
    setTimeout(() => {
      stageIndex = 0;
      themeIndex++;

      /* 保存进度 */
      try {
        STORE.setJSON(STORE.KEYS.THEME_PROGRESS, { themeIndex: themeIndex % lessonThemes.length, stageIndex: 0 });
      } catch {}

      loadStage();
    }, 2500);
  }

  function advance() {
    const s = cs();
    /* 隐藏系统1：追踪每个练习过的词 */
    if (s.type !== "complete") {
      wordTrack(s.text, s.trans, s.type, needsHelp);
    }
    /* 跟读反馈已在录音完成时显示，此处不再重复显示 */
    navigator.vibrate?.([10, 80, 10]);

    /* 更新能量值 - 完成阶段后增加 */
    energy++;
    if (energyEl) {
      energyEl.textContent = energy;
    }

    stageIndex++;
    if (stageIndex >= total()) {
      finishTheme();
    } else {
      setTimeout(() => loadStage(), 500);
    }
  }

  /* 听原音 */
  function speakLessonText(rate = 1) {
    const s = cs();
    const t = s?.text;
    if (!t) return;
    if (typeof speechSynthesis === "undefined") {
      showToast("当前浏览器不支持语音播放");
      return;
    }
    speechSynthesis.cancel();
    const spoken = t.replace(/^(Clerk|User|A|Role play):\s*/i, "");
    const u = new SpeechSynthesisUtterance(spoken);
    u.lang = getSettingsAccent() === "us" ? "en-US" : "en-GB";
    u.rate = rate;
    speechSynthesis.speak(u);
  }

  micBtn.addEventListener("click", function() {
    const s = cs();
    const micLabel = micBtn.querySelector("span");

    if (recording) return;

    if (evaluated) {
      advance();
      return;
    }

    if (isListenStage(s)) {
      evaluated = true;
      card.classList.add("passed");
      if (micLabel) micLabel.textContent = getMicLabel(s, true);
      if (bird) bird.textContent = "😊";
      navigator.vibrate?.([10, 40, 10]);
      return;
    }

    if (s.type === "complete") {
      evaluated = true;
      card.classList.add("passed");
      if (micLabel) micLabel.textContent = "完成本课";
      if (bird) bird.textContent = "🎉";
      navigator.vibrate?.([10, 60, 10]);
      return;
    }

    recording = true;
    micBtn.classList.add("recording");
    if (micLabel) micLabel.textContent = "正在聆听…";
    if (bird) bird.textContent = "🎤";
    navigator.vibrate?.([10]);

    timer = setTimeout(function() {
      micBtn.classList.remove("recording");
      recording = false;
      evaluated = true;
      
      /* 后台计算评分（用于薄弱点跟踪和反馈）- 增加随机性让高分和低分更容易出现 */
      const randomFactor = Math.floor((Math.random() - 0.3) * 25); // -8 到 16
      const score = Math.min(95, Math.max(45, coachBaseScore - 15 + randomFactor));
      
      /* 显示与评分联动的跟读反馈 */
      showToast(randomFeedback(s.type, score));
      
      if (score < 60) {
        recordLessonLowScore();
        // 记录薄弱音标
        recordWeakPhonemes(s);
        persistWeakPoints();
        if (lessonLowScoreCount >= 3) {
          const hint = document.querySelector(".low-score-hint");
          if (hint) {
            hint.innerHTML = `<p>这句话有点长，先把这几个词读准？</p>
            <span class="ls-syllables"><em>my</em><em>name</em><em>is</em></span>
            <button type="button" class="small-ghost">逐个练习</button>`;
            hint.removeAttribute("hidden");
          }
        }
      } else {
        lessonLowScoreCount = 0;
        // 清除该内容相关的薄弱音标（假设发音已经改善）
        clearWeakPhonemesForText(s);
        const hint = document.querySelector(".low-score-hint");
        if (hint) hint.setAttribute("hidden", "");
      }
      
      /* 直接切换为继续按钮（不显示评分） */
      if (micLabel) micLabel.textContent = getMicLabel(s, true);
      
      card.classList.add("passed");
      if (bird) bird.textContent = "😊";
      navigator.vibrate?.([10, 40, 10]);
    }, 1500);
  });

  const showLessonHint = () => {
    needsHelp = true;
    const s = cs();
    const hint = s.hint || s.trans || "\u5148\u542c\u6e05\u91cd\u97f3\uff0c\u518d\u81ea\u7136\u8ddf\u8bfb\u4e00\u904d";
    showToast(hint, 2200);
  };

  /* 历史回顾态显示"解析"：与首次学习的"提示"区分，查看解析不消耗首次提示次数 */
  const showLessonAnalysis = () => {
    const s = cs();
    const analysis = s.hint || s.trans || s.text || "";
    showToast(analysis, 2400);
  };

  /* 课程页通用收藏 handler（toggleLessonFavorite）已移除，
     原因：语义不明确且与单词级收藏混淆。单词收藏 data-add-to-vocab、收藏页、
     STORE.KEYS.FAVORITES 均保持不变。 */

  const cardSound = document.querySelector(".ls-card-sound");
  cardSound?.setAttribute("role", "button");
  cardSound?.setAttribute("tabindex", "0");
  cardSound?.setAttribute("aria-label", "\u64ad\u653e\u5f53\u524d\u5185\u5bb9");
  cardSound?.addEventListener("click", () => speakLessonText(1));
  cardSound?.addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      speakLessonText(1);
    }
  });

  document.querySelector(".ls-listen")?.addEventListener("click", (e) => {
    e.currentTarget.classList.add("active");
    needsHelp = true;
    speakLessonText(0.72);
  });

  document.querySelector(".ls-follow")?.addEventListener("click", (e) => {
    e.currentTarget.classList.add("active");
    showLessonHint();
  });

pageHooks.lesson = {
    ...pageHooks.lesson,
    onEnter() {
      try {
        const saved = STORE.getJSON(STORE.KEYS.THEME_PROGRESS);
        themeIndex = (saved && typeof saved.themeIndex === "number") ? saved.themeIndex % lessonThemes.length : 0;
        stageIndex = (saved && typeof saved.stageIndex === "number") ? saved.stageIndex : 0;
      } catch {
        themeIndex = 0;
        stageIndex = 0;
      }
      loadStage();
    },
  };

  loadStage();
})();

/* ══════════════════════════════════════════
   暗色模式切换
   ══════════════════════════════════════════ */
(function() {
  var THEME_KEY = "yikeshuo-theme";
  var themeToggle = document.getElementById("themeToggle");

  var setTheme = function(dark) {
    if (dark) {
      document.documentElement.setAttribute("data-theme", "dark");
      if (themeToggle) themeToggle.classList.add("on");
    } else {
      document.documentElement.removeAttribute("data-theme");
      if (themeToggle) themeToggle.classList.remove("on");
    }
    try { STORE.set(STORE.KEYS.DARK_THEME, dark ? "dark" : "light"); } catch(e) {}
  };

  /* init from localStorage */
  var saved = null;
  try { saved = STORE.get(STORE.KEYS.DARK_THEME); } catch(e) {}
  setTheme(saved === "dark");

  themeToggle?.addEventListener("click", function() {
    var isDark = document.documentElement.hasAttribute("data-theme");
    setTheme(!isDark);
  });
})();

/* ═══ 情境急说 ═══ */
(function () {
  const scenes = [
    { text: "你在咖啡店，不小心撞到了陌生人的咖啡", answer: "Oh, I'm so sorry! Let me get that cleaned up." },
    { text: "电梯门要关了，有人正在跑来", answer: "Hold on! I'll hold the door for you." },
    { text: "朋友突然问你这个周末有什么安排", answer: "I haven't made any plans yet. Want to hang out?" },
    { text: "结账时发现钱包没带", answer: "I'm so embarrassed, I forgot my wallet." },
    { text: "路人问你怎么去最近的地铁站", answer: "Sure! Go straight and turn left at the corner." }
  ];

  let currentIndex = 0;
  let timerInterval = null;
  let timeLeft = 10;
  let recording = false;

  const speakBtn = document.getElementById("ssSpeakBtn");
  const timerCount = document.getElementById("ssTimerCount");
  const timerCircle = document.getElementById("ssTimerCircle");
  const answerWrap = document.getElementById("ssAnswerWrap");
  const answerText = document.getElementById("ssAnswerText");
  const resultWrap = document.getElementById("ssResultWrap");
  const sceneText = document.getElementById("ssSceneText");
  const progressFill = document.getElementById("ssProgressFill");
  const currentRound = document.getElementById("ssCurrentRound");
  const restartBtn = document.getElementById("ssRestartBtn");
  const timerWrap = document.getElementById("ssTimerWrap");

  const totalDash = 276.46;

  function loadScene(index) {
    currentIndex = index;
    timeLeft = 10;
    recording = false;
    clearInterval(timerInterval);

    sceneText.textContent = scenes[index].text;
    answerText.textContent = `"${scenes[index].answer}"`;
    answerWrap.hidden = true;
    resultWrap.hidden = true;
    timerWrap.style.display = "flex";
    speakBtn.style.display = "flex";
    speakBtn.classList.remove("recording");
    speakBtn.innerHTML = `<svg viewBox="0 0 24 24" width="24" height="24"><path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2M12 19v4M8 23h8"/></svg>`;
    timerCount.textContent = "10";
    timerCircle.style.strokeDashoffset = "0";
    currentRound.textContent = index + 1;
    progressFill.style.width = ((index + 1) / scenes.length * 100) + "%";

    const evalBtns = document.querySelectorAll(".ss-eval-btn");
    evalBtns.forEach(b => b.classList.remove("selected"));
  }

  function startTimer() {
    clearInterval(timerInterval);
    timerInterval = setInterval(() => {
      timeLeft--;
      timerCount.textContent = timeLeft;
      timerCircle.style.strokeDashoffset = totalDash * (1 - timeLeft / 10);
      if (timeLeft <= 0) {
        clearInterval(timerInterval);
        showAnswer();
      }
    }, 1000);
  }

  function showAnswer() {
    recording = false;
    speakBtn.classList.remove("recording");
    speakBtn.innerHTML = `<svg viewBox="0 0 24 24" width="24" height="24"><path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2M12 19v4M8 23h8"/></svg>`;
    answerWrap.hidden = false;
    clearInterval(timerInterval);
  }

  function handleEvalClick() {
    const evalBtns = document.querySelectorAll(".ss-eval-btn");
    evalBtns.forEach(b => b.classList.remove("selected"));
    this.classList.add("selected");
    
    /* 记录流利度和开口时长到成长记录 */
    const evalMap = { good: 85, ok: 65, bad: 40 };
    const fluencyScore = evalMap[this.dataset.eval] || 65;
    const speakDuration = 10 - timeLeft; /* 实际开口秒数 */
    try {
      GrowthRecord.recordScore('fluency', fluencyScore);
      GrowthRecord.recordScore('duration', Math.max(1, speakDuration));
    } catch (e) {}
    
    setTimeout(() => {
        if (currentIndex + 1 < scenes.length) {
          loadScene(currentIndex + 1);
        } else {
          completeFunRuntime("scenario_speaking");
          answerWrap.hidden = true;
        timerWrap.style.display = "none";
        speakBtn.style.display = "none";
        resultWrap.hidden = false;
      }
    }, 600);
  }

  speakBtn?.addEventListener("click", () => {
    if (!recording) {
      recording = true;
      speakBtn.classList.add("recording");
      speakBtn.innerHTML = `<svg viewBox="0 0 24 24" width="24" height="24"><path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2M12 19v4M8 23h8"/></svg>`;
      startTimer();
    } else {
      recording = false;
      clearInterval(timerInterval);
      speakBtn.classList.remove("recording");
      speakBtn.innerHTML = `<svg viewBox="0 0 24 24" width="24" height="24"><path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2M12 19v4M8 23h8"/></svg>`;
      showAnswer();
    }
  });

  document.querySelectorAll(".ss-eval-btn").forEach(btn => {
    btn.addEventListener("click", handleEvalClick);
  });

  restartBtn?.addEventListener("click", () => {
    timerWrap.style.display = "flex";
    speakBtn.style.display = "flex";
    loadScene(0);
  });

  const origHook = pageHooks["situation-speak"] || {};
  pageHooks["situation-speak"] = {
    onEnter() {
      loadScene(0);
      if (origHook.onEnter) origHook.onEnter();
    },
    onLeave() {
      clearInterval(timerInterval);
      recording = false;
      if (origHook.onLeave) origHook.onLeave();
    }
  };
})();

/* ═══ 表达闯关 ═══ */
(function () {
  const rounds = [
    {
      icon: "<span class=\"emoji emoji1f60a\"></span>",
      word: "开心",
      main: "I'm over the moon!",
      scene: "朋友告诉你好消息时，这句比 \"I'm happy\" 自然100倍，语气更有感染力。",
      more: ["That made my day!", "I'm so stoked!", "I'm thrilled!"]
    },
    {
      icon: "<span class=\"emoji emoji1f64d\"></span>",
      word: "失落",
      main: "I'm feeling a bit down.",
      scene: "想表达心情不好但不想显得太夸张时用，语气温和，对方更容易接话。",
      more: ["I'm bummed out.", "I'm not really feeling it today.", "I've been better."]
    },
    {
      icon: "<span class=\"emoji emoji1f633\"></span>",
      word: "尴尬",
      main: "This is so awkward.",
      scene: "真实对话里老外遇到尴尬时脱口而出的就是这句，比 \"I feel embarrassed\" 自然得多。",
      more: ["I could die right now.", "How embarrassing!", "That was so cringe."]
    }
  ];

  let currentIndex = 0;
  let recording = false;

  const currentRound = document.getElementById("epCurrentRound");
  const progressFill = document.getElementById("epProgressFill");
  const emotionIcon = document.getElementById("epEmotionIcon");
  const emotionWord = document.getElementById("epEmotionWord");
  const speakBtn = document.getElementById("epSpeakBtn");
  const answerWrap = document.getElementById("epAnswerWrap");
  const answerMain = document.getElementById("epAnswerMain");
  const moreList = document.getElementById("epMoreList");
  const resultWrap = document.getElementById("epResultWrap");
  const restartBtn = document.getElementById("epRestartBtn");
  const evalBtns = document.querySelectorAll(".ep-eval-btn");

  function loadRound(index) {
    currentIndex = index;
    recording = false;
    const round = rounds[index];
    currentRound.textContent = index + 1;
    progressFill.style.width = ((index + 1) / rounds.length * 100) + "%";
    emotionIcon.innerHTML = round.icon;
    emotionWord.textContent = round.word;
    answerWrap.hidden = true;
    resultWrap.hidden = true;
    speakBtn.classList.remove("recording");
    speakBtn.innerHTML = `<svg viewBox="0 0 24 24" width="24" height="24"><path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2M12 19v4M8 23h8"/></svg>`;
    evalBtns.forEach(b => b.classList.remove("selected"));
  }

  function showAnswer() {
    const round = rounds[currentIndex];
    answerMain.textContent = `"${round.main}"`;
    const sceneTip = document.getElementById("epSceneTip");
    if (sceneTip) sceneTip.textContent = round.scene;
    moreList.innerHTML = round.more.map(t => `<li>${t}</li>`).join("");
    answerWrap.hidden = false;
    recording = false;
    speakBtn.classList.remove("recording");
    speakBtn.innerHTML = `<svg viewBox="0 0 24 24" width="24" height="24"><path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2M12 19v4M8 23h8"/></svg>`;
  }

  let recordTimeout;
  
  speakBtn?.addEventListener("click", () => {
    if (!recording) {
      recording = true;
      speakBtn.classList.add("recording");
      speakBtn.innerHTML = `<svg viewBox="0 0 24 24" width="24" height="24"><path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2M12 19v4M8 23h8"/></svg>`;
      recordTimeout = setTimeout(() => {
        showAnswer();
      }, 2500);
    } else {
      recording = false;
      clearTimeout(recordTimeout);
      speakBtn.classList.remove("recording");
      speakBtn.innerHTML = `<svg viewBox="0 0 24 24" width="24" height="24"><path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2M12 19v4M8 23h8"/></svg>`;
      showAnswer();
    }
  });

  evalBtns.forEach(btn => {
    btn.addEventListener("click", () => {
      evalBtns.forEach(b => b.classList.remove("selected"));
      btn.classList.add("selected");
      /* 记录流利度和开口时长到成长记录 */
      const evalMap = { good: 85, ok: 65, bad: 40 };
      const fluencyScore = evalMap[btn.dataset.eval] || 65;
      try {
        GrowthRecord.recordScore('fluency', fluencyScore);
        GrowthRecord.recordScore('duration', 3); /* 表达闯关每轮约3秒 */
      } catch (e) {}
      setTimeout(() => {
        if (currentIndex + 1 < rounds.length) {
          loadRound(currentIndex + 1);
        } else {
          completeFunRuntime("expression_challenge");
          answerWrap.hidden = true;
          speakBtn.style.display = "none";
          resultWrap.hidden = false;
        }
      }, 600);
    });
  });

  restartBtn?.addEventListener("click", () => {
    speakBtn.style.display = "flex";
    loadRound(0);
  });

  document.getElementById("epListenBtn")?.addEventListener("click", function() {
    const round = rounds[currentIndex];
    if ("speechSynthesis" in window) {
      speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(round.main);
      utter.lang = "en-US";
      utter.rate = 0.85;
      speechSynthesis.speak(utter);
    }
    this.classList.add("playing");
    this.innerHTML = "<span class=\"emoji emoji25b6\"></span> 播放中...";
    setTimeout(() => {
      this.classList.remove("playing");
      this.innerHTML = "<span class=\"emoji emoji25b6\"></span> 听一听";
    }, 2500);
  });

  const origHook = pageHooks["expression-pass"] || {};
  pageHooks["expression-pass"] = {
    onEnter() {
      speakBtn.style.display = "flex";
      loadRound(0);
      if (origHook.onEnter) origHook.onEnter();
    },
    onLeave() {
      if (origHook.onLeave) origHook.onLeave();
    }
  };
})();

/* ═══ 口音挑战 ═══ */
(function () {
  const sentences = [
    "I'd like a cup of tea, please.",
    "Can't you just leave it alone?",
    "It's a beautiful day outside."
  ];

  const accents = ["en-GB", "en-US", "en-AU"];
  let currentSentence = 0;
  let completedAccents = new Set();

  const sentenceText = document.getElementById("acSentenceText");
  const sentenceTip = document.getElementById("acSentenceTip");
  const nextWrap = document.getElementById("acNextWrap");
  const nextBtn = document.getElementById("acNextBtn");
  const resultWrap = document.getElementById("acResultWrap");
  const restartBtn = document.getElementById("acRestartBtn");
  const listenBtns = document.querySelectorAll(".ac-listen-btn");
  const speakBtns = document.querySelectorAll(".ac-speak-btn");

  function loadSentence(index) {
    currentSentence = index;
    completedAccents = new Set();
    sentenceText.textContent = `"${sentences[index]}"`;
    sentenceTip.textContent = "选择一种口音开始挑战";
    nextWrap.hidden = true;
    resultWrap.hidden = true;
    accents.forEach(a => {
      const done = document.getElementById(`acDone-${a}`);
      if (done) done.hidden = true;
      const row = done?.closest(".ac-accent-row");
      if (row) row.classList.remove("completed");
    });
    listenBtns.forEach(b => b.classList.remove("playing"));
    speakBtns.forEach(b => {
      b.classList.remove("recording");
      b.innerHTML = "<span class=\"emoji emoji1f3a4\"></span> 跟读";
    });
  }

  function checkAllDone() {
    if (completedAccents.size === accents.length) {
      sentenceTip.innerHTML = "<span class=\"emoji emoji1f389\"></span> 三种口音全部完成！";
      nextWrap.hidden = false;
    }
  }

  listenBtns.forEach(btn => {
    btn.addEventListener("click", () => {
      const accent = btn.dataset.accent;
      const text = sentences[currentSentence];
      TTSService.speak(text, accent, 0.9);
      btn.classList.add("playing");
      btn.innerHTML = "<span class=\"emoji emoji25b6\"></span> 播放中...";
      setTimeout(() => {
        btn.classList.remove("playing");
        btn.innerHTML = "<span class=\"emoji emoji25b6\"></span> 听示范";
      }, 2500);
    });
  });

  speakBtns.forEach(btn => {
    btn.addEventListener("click", () => {
      const accent = btn.dataset.accent;
      btn.classList.add("recording");
      btn.innerHTML = "<span class=\"emoji emoji1f3a4\"></span> 说话中...";
      setTimeout(() => {
        btn.classList.remove("recording");
        btn.innerHTML = "<span class=\"emoji emoji1f3a4\"></span> 再试";
        completedAccents.add(accent);
        const done = document.getElementById(`acDone-${accent}`);
        if (done) done.hidden = false;
        const row = done?.closest(".ac-accent-row");
        if (row) row.classList.add("completed");
        checkAllDone();
      }, 2000);
    });
  });

  nextBtn?.addEventListener("click", () => {
    if (currentSentence + 1 < sentences.length) {
      loadSentence(currentSentence + 1);
    } else {
      completeFunRuntime("accent_challenge");
      nextWrap.hidden = true;
      resultWrap.hidden = false;
    }
  });

  restartBtn?.addEventListener("click", () => {
    loadSentence(0);
  });

  const origHook = pageHooks["accent-challenge"] || {};
  pageHooks["accent-challenge"] = {
    onEnter() {
      loadSentence(0);
      if (origHook.onEnter) origHook.onEnter();
    },
    onLeave() {
      speechSynthesis.cancel();
      if (origHook.onLeave) origHook.onLeave();
    }
  };
})();

/* ── CEFR 浮层 ── */
(function () {
  const sheet = document.getElementById('cefrSheet');
  const handle = document.getElementById('cefrSheetHandle');

  function openCefr() {
    if (!sheet) return;
    sheet.removeAttribute('hidden');
    void sheet.offsetHeight;
    sheet.classList.add('open');
    document.querySelector('.screen')?.classList.add('sheet-open');
    
    const level = getUserLevel();
    sheet.querySelectorAll('.cefr-desc-item').forEach(el => {
      el.classList.toggle('current-level', el.dataset.cefrDesc === level);
    });
    const label = document.getElementById('cefrCurrentLabel');
    if (label) {
      label.textContent = '当前阶段：' + level;
    }
  }

  function closeCefr() {
    if (!sheet) return;
    sheet.classList.remove('open');
    document.querySelector('.screen')?.classList.remove('sheet-open');
    setTimeout(() => sheet.setAttribute('hidden', ''), 350);
  }

  // 暴露到全局以便其他地方调用
  window.closeCefr = closeCefr;

  handle?.addEventListener('click', closeCefr);
})();

/* 修复三个新页面返回按钮 */
["situation-speak", "expression-pass", "accent-challenge"].forEach(pageName => {
  const page = document.querySelector(`[data-page="${pageName}"]`);
  const backBtn = page?.querySelector("[data-back]");
  backBtn?.addEventListener("click", () => {
    doSwitchPage("practice");
  });
});

// 词根教学页返回词根列表
const rootDetailPage = document.querySelector('[data-page="root-detail"]');
const rootDetailBackBtn = rootDetailPage?.querySelector("[data-back]");
rootDetailBackBtn?.addEventListener("click", () => {
  doSwitchPage("root-learn");
});

/* ── 修复：reader-enhance 重复注册保护 ── */
(function() {
  var _poll = setInterval(function() {
    if (typeof pageHooks !== "undefined" && pageHooks.reader) {
      clearInterval(_poll);
      var orig = pageHooks.reader.onLeave;
      var guarded = false;
      pageHooks.reader.onLeave = function() {
        if (!guarded) {
          guarded = true;
          setTimeout(function() { guarded = false; }, 100);
          if (orig) orig();
        }
      };
    }
  }, 50);
})();

/* ═══ 词根速记交互逻辑 ═══ */
(function() {
  let currentRootId = null;
  let sortMode = "progress"; // "progress" | "alpha"

  // 渲染词根列表
  function renderRootList() {
    const list = document.getElementById("rootList");
    if (!list) return;

    const roots = [...ROOT_DATA];
    const learned = getLearnedRoots();

    if (sortMode === "progress") {
      // 按学习进度：未学的在前，已学的在后
      roots.sort((a, b) => {
        const aLearned = learned.includes(a.id);
        const bLearned = learned.includes(b.id);
        if (aLearned && !bLearned) return 1;
        if (!aLearned && bLearned) return -1;
        return 0; // 同类保持原顺序
      });
    } else {
      // 按首字母排序
      roots.sort((a, b) => a.root.localeCompare(b.root, "en"));
    }

    const learnedCount = learned.length;
    const totalCount = roots.length;

    // 更新进度文字
    const progressEl = document.getElementById("rootProgress");
    if (progressEl) {
      progressEl.textContent = `已学 ${learnedCount} / 共 ${totalCount} 个词根`;
    }

    // 更新排序按钮文字
    const sortBtn = document.getElementById("rootSortBtn");
    if (sortBtn) {
      const span = sortBtn.querySelector("span");
      if (span) span.textContent = sortMode === "progress" ? "按首字母" : "按进度";
    }

    list.innerHTML = roots.map((root, i) => {
      const isLearned = learned.includes(root.id);
      const lockedClass = (!Membership.isMember() && i >= 10) ? " root-locked" : "";
      const preview = root.preview || root.words.slice(0, 4).map(w => w.w).join(" · ");
      return `
        <article class="root-item${lockedClass}" data-root-id="${root.id}" data-index="${i}" role="button" tabindex="0">
          <span class="root-emoji">${root.emoji}</span>
          <div class="root-info">
            <strong class="root-text">${root.root}</strong>
            <span class="root-meaning">${root.mean}</span>
            <span class="root-preview">${preview}</span>
          </div>
          <span class="root-status${isLearned ? " learned" : ""}">${isLearned ? "已学" : "未学"}</span>
          ${(!Membership.isMember() && i >= 10) ? '<span class="root-lock-icon"><span class="emoji emoji1f510"></span></span>' : ""}
        </article>
      `;
    }).join("");
  }

  // 排序按钮切换
  document.getElementById("rootSortBtn")?.addEventListener("click", () => {
    sortMode = sortMode === "progress" ? "alpha" : "progress";
    renderRootList();
  });

  // 词根列表页点击事件（事件委托）
  document.getElementById("rootList")?.addEventListener("click", (e) => {
    const item = e.target.closest(".root-item");
    if (!item) return;
    const rootId = item.dataset.rootId;
    if (rootId) {
      currentRootId = rootId;
      loadRootDetail(rootId);
      switchPage("root-detail");
    }
  });

  // 加载词根详情
  function loadRootDetail(rootId) {
    const root = getRootById(rootId);
    if (!root) return;

    // 更新标题
    const titleEl = document.getElementById("rootDetailTitle");
    if (titleEl) titleEl.textContent = root.root;

    // 更新内容区
    const contentEl = document.getElementById("rootDetailContent");
    if (contentEl) {
      contentEl.innerHTML = `
        <article class="root-hero-block">
          <span class="root-hero-emoji">${root.emoji}</span>
          <div class="root-hero-main">
            <strong class="root-hero-text">${root.root}</strong>
            <span class="root-hero-meaning">${root.mean}</span>
          </div>
        </article>
        ${root.blocks.map(block => `
          <article class="root-block">
            <h2 class="root-block-title">${block.title}</h2>
            <p class="root-block-text">${block.text}</p>
          </article>
        `).join('')}
        <section class="root-words-section">
          <h3 class="root-words-title">系列词汇</h3>
          <div class="root-words-scroll" id="rootWordsScroll">
            ${root.words.map(word => `
              <article class="root-word-card" data-word="${word.w}" data-meaning="${word.m}">
                <strong>${word.w}</strong>
                <span>${word.m}</span>
              </article>
            `).join('')}
          </div>
        </section>
      `;

      // 绑定关键词点击事件
      bindWordHighlightEvents();
    }

    // 重置进度条
    const progressFill = document.getElementById("rootProgressFill");
    if (progressFill) progressFill.style.width = "0%";
  }

  // 绑定关键词高亮点击事件
  function bindWordHighlightEvents() {
    document.querySelectorAll(".word-highlight").forEach(el => {
      el.addEventListener("click", (e) => {
        e.stopPropagation();
        const word = el.dataset.word;
        const root = getRootById(currentRootId);
        if (root) {
          const wordData = root.words.find(w => w.w === word);
          if (wordData) {
            showWordBubble(wordData.w, wordData.m);
          }
        }
      });
    });

    // 绑定系列词汇点击事件
    document.querySelectorAll(".root-word-card").forEach(card => {
      card.addEventListener("click", () => {
        const word = card.dataset.word;
        const meaning = card.dataset.meaning;
        if (word && meaning) {
          showWordBubble(word, meaning);
        }
      });
    });
  }

  // 显示单词气泡
  function showWordBubble(word, meaning) {
    const backdrop = document.getElementById("wordBubbleBackdrop");
    const bubble = document.getElementById("wordBubble");
    const wordEl = document.getElementById("bubbleWord");
    const meaningEl = document.getElementById("bubbleMeaning");

    if (!backdrop || !bubble || !wordEl || !meaningEl) return;

    wordEl.textContent = word;
    meaningEl.textContent = meaning;

    backdrop.removeAttribute("hidden");
    bubble.removeAttribute("hidden");
  }

  // 关闭单词气泡
  function closeWordBubble() {
    const backdrop = document.getElementById("wordBubbleBackdrop");
    const bubble = document.getElementById("wordBubble");

    if (backdrop) backdrop.setAttribute("hidden", "");
    if (bubble) bubble.setAttribute("hidden", "");
  }

  // 绑定关闭气泡事件
  document.getElementById("closeBubbleBtn")?.addEventListener("click", closeWordBubble);
  document.getElementById("wordBubbleBackdrop")?.addEventListener("click", closeWordBubble);

  // 发音按钮
  document.getElementById("speakBtn")?.addEventListener("click", () => {
    const word = document.getElementById("bubbleWord")?.textContent;
    if (word && speechSynthesis) {
      speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(word);
      utterance.lang = getSettingsAccent() === "us" ? "en-US" : "en-GB";
      speechSynthesis.speak(utterance);
    }
  });

  // 加入生词本按钮 — 复用统一收藏逻辑
  document.getElementById("addToFavBtn")?.addEventListener("click", () => {
    const word = document.getElementById("bubbleWord")?.textContent;
    const meaning = document.getElementById("bubbleMeaning")?.textContent;
    if (word && meaning) {
      addFavorite(word, "word", "root-learning");
      closeWordBubble();
    }
  });

  // 词根教学页滚动进度条
  const rootDetailContent = document.getElementById("rootDetailContent");
  rootDetailContent?.addEventListener("scroll", () => {
    const scrollTop = rootDetailContent.scrollTop;
    const scrollHeight = rootDetailContent.scrollHeight - rootDetailContent.clientHeight;
    const progress = scrollHeight > 0 ? (scrollTop / scrollHeight) * 100 : 0;
    const progressFill = document.getElementById("rootProgressFill");
    if (progressFill) {
      progressFill.style.width = `${Math.min(100, progress)}%`;
    }
  });

  // "上一个词根"按钮
  document.getElementById("prevRootBtn")?.addEventListener("click", () => {
    const prevRootId = getPrevRootId(currentRootId);
    if (prevRootId) {
      currentRootId = prevRootId;
      loadRootDetail(prevRootId);
      rootDetailContent?.scrollTo(0, 0);
    }
  });

  // "下一个词根"按钮
  document.getElementById("nextRootBtn")?.addEventListener("click", () => {
    // 标记当前词根为已学
    if (currentRootId) {
      const wasLearned = getLearnedRoots().includes(currentRootId);
      markRootAsLearned(currentRootId);
      if (!wasLearned) completeFunRuntime("word_root_practice", { targetId: currentRootId, targetFeature: "root_practice" });
      // 更新列表页的已学状态
      updateRootListStatus();
    }

    const nextRootId = getNextRootId(currentRootId);
    if (nextRootId) {
      currentRootId = nextRootId;
      loadRootDetail(nextRootId);
      // 滚动到顶部
      rootDetailContent?.scrollTo(0, 0);
    } else {
      // 已经是最后一个词根，返回列表页
      switchPage("root-learn");
    }
  });

  // 更新词根列表状态
  function updateRootListStatus() {
    renderRootList();
  }

  // 页面进入时更新状态
  const origRootLearnHook = pageHooks["root-learn"] || {};
  pageHooks["root-learn"] = {
    onEnter() {
      renderRootList();
      if (origRootLearnHook.onEnter) origRootLearnHook.onEnter();
    },
    onLeave() {
      if (origRootLearnHook.onLeave) origRootLearnHook.onLeave();
    }
  };

  // 页面进入时重置滚动位置
  const origRootDetailHook = pageHooks["root-detail"] || {};
  pageHooks["root-detail"] = {
    onEnter() {
      rootDetailContent?.scrollTo(0, 0);
      if (origRootDetailHook.onEnter) origRootDetailHook.onEnter();
    },
    onLeave() {
      closeWordBubble();
      if (origRootDetailHook.onLeave) origRootDetailHook.onLeave();
    }
  };
})();

/* ══════════════════════════════════════════
   会员 & 邀请 & 限制系统
   ══════════════════════════════════════════ */

/* ── 会员状态管理 ── */
const Membership = {
  /** 获取会员状态 */
  getStatus() {
    return STORE.getJSON(STORE.KEYS.MEMBERSHIP, { isMember: false, expireDate: "" });
  },
  /** 判断当前是否为会员 */
  isMember() {
    const status = this.getStatus();
    if (!status.isMember) return false;
    if (!status.expireDate) return false;
    const now = new Date();
    const expire = new Date(status.expireDate);
    if (isNaN(expire.getTime())) return false;
    if (now > expire) {
      /* 已过期，更新状态 */
      STORE.setJSON(STORE.KEYS.MEMBERSHIP, { isMember: false, expireDate: "" });
      return false;
    }
    return true;
  },
  /** 增加会员天数 */
  addDays(days) {
    const status = this.getStatus();
    const base = (status.isMember && status.expireDate) ? new Date(status.expireDate) : new Date();
    base.setDate(base.getDate() + days);
    const newStatus = { isMember: true, expireDate: base.toISOString().slice(0, 10) };
    STORE.setJSON(STORE.KEYS.MEMBERSHIP, newStatus);
    return newStatus;
  },
  /** 开启试用（7天）- 从今天开始计算，不累加 */
  startTrial() {
    const base = new Date();
    base.setDate(base.getDate() + 7);
    const newStatus = { isMember: true, expireDate: base.toISOString().slice(0, 10) };
    STORE.setJSON(STORE.KEYS.MEMBERSHIP, newStatus);
    return newStatus;
  },
  /** 获取剩余天数 */
  getRemainingDays() {
    const status = this.getStatus();
    if (!status.isMember || !status.expireDate) return 0;
    const now = new Date();
    const expire = new Date(status.expireDate);
    if (isNaN(expire.getTime())) return 0;
    const diff = Math.ceil((expire - now) / (1000 * 60 * 60 * 24));
    return Math.max(0, diff);
  },
  /** 获取会员来源 */
  getSource() {
    return STORE.get(STORE.KEYS.MEMBERSHIP_SOURCE) || "trial";
  },
  /** 设置会员来源 */
  setSource(source) {
    STORE.set(STORE.KEYS.MEMBERSHIP_SOURCE, source);
  },
};

/** 获取会员状态显示文字 */
const getMemberStatusText = () => {
  if (!Membership.isMember()) return "免费模式";
  const days = Membership.getRemainingDays();
  const source = Membership.getSource();
  if (source === "purchase") {
    return days > 30 ? "会员有效中" : `${days} 天会员体验中`;
  }
  return `${days} 天完整体验中`;
};

/** 获取会员详情面板内容 */
const getMemberDetailBody = () => {
  if (!Membership.isMember()) {
    return `<p>你当前为 <strong>免费模式</strong>，部分功能受限。</p>
<p>开通会员可解锁：</p>
<p>· 全部课程与文章<br>· 发音分析报告<br>· 无限口语陪练<br>· 学习数据导出</p>
<p>邀请好友完成第一课，双方各得 7 天会员体验。</p>`;
  }
  const days = Membership.getRemainingDays();
  const expireDate = Membership.getStatus().expireDate;
  const source = Membership.getSource();
  const sourceText = source === "purchase" ? "已开通会员" : "正在体验会员";
  return `<p>你${sourceText}，剩余 <strong>${days} 天</strong>（至 ${expireDate}），到期后将自动切换为免费模式。</p>
<p>完整会员可解锁：</p>
<p>· 全部课程与文章<br>· 发音分析报告<br>· 无限口语陪练<br>· 学习数据导出</p>
<p>体验到期前我们会提醒你，无需担心自动扣费。</p>`;
};

/* ── 用户ID & 邀请码管理 ── */
const InviteService = {
  /** 获取或生成用户ID */
  getUserId() {
    let id = STORE.get(STORE.KEYS.USER_ID);
    if (!id) {
      id = "YK" + Date.now().toString(36).toUpperCase() + Math.random().toString(36).slice(2, 6).toUpperCase();
      STORE.set(STORE.KEYS.USER_ID, id);
    }
    return id;
  },
  /** 生成邀请码：取 yks_user_id 后6位 + 随机2位字母 */
  getInviteCode() {
    let records = this.getRecords();
    if (records.inviteCode) return records.inviteCode;
    const userId = this.getUserId();
    /* 取后6位（数字字母混合），不足则补随机字母 */
    const tail = userId.slice(-6).toUpperCase().padEnd(6, "X");
    const rand = String.fromCharCode(65 + Math.floor(Math.random() * 26)) +
                 String.fromCharCode(65 + Math.floor(Math.random() * 26));
    const code = (tail + rand).slice(0, 8);
    records.inviteCode = code;
    STORE.setJSON(STORE.KEYS.INVITE_RECORDS, records);
    return code;
  },
  /** 获取邀请记录 */
  getRecords() {
    return STORE.getJSON(STORE.KEYS.INVITE_RECORDS, {
      inviteCode: "",
      invitedCount: 0,
      earnedDays: 0,
      invitedBy: "", /* 被谁的邀请码邀请 */
    });
  },
  /** 验证邀请码格式（8位字母数字，不区分大小写） */
  isValidCode(code) {
    return /^[A-Za-z0-9]{8}$/.test(code);
  },
  /** 注册时输入邀请码（被邀请人） */
  applyInviteCode(code) {
    if (!this.isValidCode(code)) return false;
    const records = this.getRecords();
    if (records.invitedBy) return false; /* 已使用过邀请码 */
    records.invitedBy = code.toUpperCase();
    STORE.setJSON(STORE.KEYS.INVITE_RECORDS, records);
    /* 被邀请人立即获得3天会员 */
    Membership.addDays(3);
    Membership.setSource("trial");
    return true;
  },
  /** 好友完成第一课（邀请人获得7天会员） */
  onFriendCompleteLesson(inviteCode) {
    /* 原型中：模拟邀请人获得7天会员 */
    /* 实际场景下这应由服务端处理，这里仅做本地模拟 */
    const records = this.getRecords();
    records.invitedCount = (records.invitedCount || 0) + 1;
    records.earnedDays = (records.earnedDays || 0) + 7;
    STORE.setJSON(STORE.KEYS.INVITE_RECORDS, records);
    Membership.addDays(7);
    Membership.setSource("trial");
    return records;
  },
};

/* ── 每日课程限制 ── */
const DailyLessonLimit = {
  /** 获取今日已完成课程数 */
  getTodayCount() {
    const data = STORE.getJSON(STORE.KEYS.DAILY_LESSONS, { date: "", count: 0 });
    const today = new Date().toISOString().slice(0, 10);
    if (data.date !== today) {
      /* 日期变更，重置 */
      return 0;
    }
    return data.count || 0;
  },
  /** 增加一次完成记录 */
  increment() {
    const today = new Date().toISOString().slice(0, 10);
    const data = STORE.getJSON(STORE.KEYS.DAILY_LESSONS, { date: "", count: 0 });
    if (data.date !== today) {
      STORE.setJSON(STORE.KEYS.DAILY_LESSONS, { date: today, count: 1 });
    } else {
      STORE.setJSON(STORE.KEYS.DAILY_LESSONS, { date: today, count: (data.count || 0) + 1 });
    }
  },
  /** 判断免费用户是否还能继续学习 */
  canLearn() {
    if (Membership.isMember()) return true;
    return this.getTodayCount() < 2;
  },
};

/* ── 升级弹窗：复用现有会员页 ── */
/* entry: 进入会员购买页的来源描述，决定试用激活后跳到哪里：
   - "member-card"：免费数据卡片入口（默认）→ 试用后进会员详情页 member-status
   - "growth"：成长记录入口 → 试用后回成长记录页并打开成长记录详情弹窗
   - { type: "feature", returnTarget, returnAction? }：功能页入口 → 试用后回 returnTarget，可选执行 returnAction */
function showUpgradeModal(subtitle, entry) {
  /* 沿用现有会员介绍页面，通过副标题提示 */
  const hero = document.querySelector(".page-member .member-hero p");
  if (hero && subtitle) {
    hero.dataset.originalText = hero.dataset.originalText || hero.textContent;
    hero.textContent = subtitle;
    /* 5秒后恢复 */
    setTimeout(() => {
      if (hero.dataset.originalText) {
        hero.textContent = hero.dataset.originalText;
      }
    }, 5000);
  }
  memberEntrySource = entry || "member-card";
  /* switchPage 对 target==="member" 自动用 replaceState，不进返回历史栈：
     试用激活后跳走，返回时直接回到申请会员前的页面，不经过 member 购买页 */
  switchPage("member");
}

/* ── 邀请卡片渲染 ── */
function renderInviteCard() {
  const container = document.getElementById("inviteCardContainer");
  if (!container) return;

  const records = InviteService.getRecords();
  const isMember = Membership.isMember();
  const inviteCode = InviteService.getInviteCode();
  const invitedCount = records.invitedCount || 0;

  let html = "";
  if (invitedCount === 0) {
    /* 状态一：未邀请过，显示完整卡片 */
    html = `
      <div class="invite-card" data-state="1">
        <div class="invite-card-head">
          <h2>邀请好友学英语</h2>
          <p>好友完成第一课，你得7天会员</p>
        </div>
        <div class="invite-code-box">
          <span class="label">你的专属邀请码</span>
          <span class="code">${inviteCode}</span>
        </div>
        <button class="invite-copy-btn" type="button" id="inviteCopyBtn">
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2">
            <rect x="9" y="9" width="13" height="13" rx="2"/>
            <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>
          </svg>
          复制邀请文案
        </button>
      </div>
    `;
  } else if (!isMember) {
    /* 状态二：已邀请 + 非会员 */
    html = `
      <div class="invite-card compact" data-state="2">
        <span class="invite-compact-text">已邀请 ${invitedCount} 人 · 已获得 ${records.earnedDays || 0} 天会员</span>
        <button class="invite-compact-btn" type="button" id="inviteCopyBtn">继续邀请</button>
      </div>
    `;
  } else {
    /* 状态三：已邀请 + 已开通会员 */
    html = `
      <div class="invite-card compact" data-state="3">
        <span class="invite-compact-text">已邀请 ${invitedCount} 人 · 帮助了 ${invitedCount} 位朋友免费体验</span>
        <button class="invite-compact-btn" type="button" id="inviteCopyBtn">继续邀请</button>
      </div>
    `;
  }

  container.innerHTML = html;

  /* 绑定复制按钮 */
  const copyBtn = document.getElementById("inviteCopyBtn");
  copyBtn?.addEventListener("click", () => {
    const text = `我在用亦可说学英语，用我的邀请码 ${inviteCode} 注册，你得3天会员！`;
    copyToClipboard(text);
    const original = copyBtn.innerHTML;
    copyBtn.innerHTML = "已复制 ✓";
    copyBtn.classList.add("copied");
    setTimeout(() => {
      copyBtn.innerHTML = original;
      copyBtn.classList.remove("copied");
    }, 2000);
  });
}

/* 复制到剪贴板（兼容方案） */
function copyToClipboard(text) {
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(text).catch(() => fallbackCopy(text));
  } else {
    fallbackCopy(text);
  }
}

function fallbackCopy(text) {
  const ta = document.createElement("textarea");
  ta.value = text;
  ta.style.position = "fixed";
  ta.style.opacity = "0";
  document.body.appendChild(ta);
  ta.select();
  try { document.execCommand("copy"); } catch (e) {}
  document.body.removeChild(ta);
}

/* ── 邀请页进入钩子 ── */
const origInviteHook = pageHooks["invite"] || {};
pageHooks["invite"] = {
  onEnter() {
    renderInviteCard();
    if (origInviteHook.onEnter) origInviteHook.onEnter();
  },
  onLeave() {
    if (origInviteHook.onLeave) origInviteHook.onLeave();
  },
};

/* ── 会员详情页「分享得会员」按钮点击 ── */
document.querySelector(".member-share-btn")?.addEventListener("click", () => {
  switchPage("invite");
});

/* ── Onboarding 邀请码输入 ── */
document.getElementById("onboardingInviteSkip")?.addEventListener("click", () => {
  finishOnboarding();
});

/* 邀请码输入实时验证 + 回车提交 */
document.getElementById("onboardingInviteCode")?.addEventListener("input", (e) => {
  e.target.value = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "");
});

document.getElementById("onboardingInviteCode")?.addEventListener("keydown", (e) => {
  if (e.key === "Enter") {
    const code = e.target.value.trim();
    const hint = document.getElementById("onboardingInviteHint");
    if (!InviteService.isValidCode(code)) {
      if (hint) {
        hint.textContent = "邀请码格式不对，请检查后重新输入";
        hint.classList.remove("valid");
        hint.hidden = false;
      }
      return;
    }
    InviteService.applyInviteCode(code);
    if (hint) {
      hint.textContent = "邀请码已使用，获得3天会员！";
      hint.classList.add("valid");
      hint.hidden = false;
    }
    setTimeout(() => finishOnboarding(), 800);
  }
});

/* ── 课程入口限制：免费用户每天2节 ── */
/* 监听课程入口点击，检查限制 */
document.addEventListener("click", (e) => {
  const lessonEntry = e.target.closest("[data-target='lesson'], [data-lesson-entry]");
  if (!lessonEntry) return;
  if (Membership.isMember()) return;
  if (!DailyLessonLimit.canLearn()) {
    e.preventDefault();
    e.stopPropagation();
    showUpgradeModal("每天无限学习不受限制", { type: "feature", returnTarget: "lesson" });
    return;
  }
}, true);

/* ── 课程完成时增加计数 ── */
/* 包装 finishOnboarding 后第一课完成逻辑，由课程完成处调用 */
function onLessonComplete() {
  if (buildReinforcementQueue()?.current?.type === "lesson") {
    completeReinforcementTask("lesson");
  }
  DailyLessonLimit.increment();
  /* 模拟：如果是被邀请用户，第一课完成后通知邀请人获得7天会员 */
  const records = InviteService.getRecords();
  if (records.invitedBy && records.invitedCount === 0) {
    /* 原型中：模拟邀请人获得7天会员（实际应由服务端处理） */
    InviteService.onFriendCompleteLesson(records.invitedBy);
  }
}

/* ── 音标学习限制：免费用户前4个 ── */
document.addEventListener("click", (e) => {
  const phoneticBtn = e.target.closest("[data-phoneme]");
  if (!phoneticBtn) return;
  if (Membership.isMember()) return;
  /* 获取音标在所有音标中的索引 */
  const allPhonemes = document.querySelectorAll("[data-phoneme]");
  const index = Array.from(allPhonemes).indexOf(phoneticBtn);
  if (index >= 4) {
    e.preventDefault();
    e.stopPropagation();
    /* 记住被点的音标，试用激活后回到音标页并自动打开该音标 */
    const phoneme = phoneticBtn.dataset.phoneme;
    showUpgradeModal("解锁全部44个音标", {
      type: "feature",
      returnTarget: "phonetics",
      returnAction: () => {
        if (!phoneme) return;
        const btn = document.querySelector(`.page-phonetics [data-phoneme="${CSS.escape(phoneme)}"]`);
        if (btn) btn.click();
      }
    });
    return;
  }
}, true);

/* ── 成长记录限制：免费用户触发升级弹窗 ── */
document.addEventListener("click", (e) => {
  const growthEntry = e.target.closest("[data-target='growth'], .growth-link, .growth-replay");
  if (!growthEntry) return;
  if (Membership.isMember()) return;
  e.preventDefault();
  e.stopPropagation();
  showUpgradeModal("记录每天进步，看见自己的成长轨迹", "growth");
}, true);

/* ── 音标列表锁定样式 ── */
function applyPhoneticLockStyle() {
  const allPhonemes = document.querySelectorAll("[data-phoneme]");
  if (Membership.isMember()) {
    allPhonemes.forEach(el => {
      el.classList.remove("phonetic-locked");
      const lock = el.querySelector(".phonetic-lock-icon");
      if (lock) lock.remove();
    });
    return;
  }
  allPhonemes.forEach((el, i) => {
    if (i >= 4) {
      el.classList.add("phonetic-locked");
      if (!el.querySelector(".phonetic-lock-icon")) {
        const lock = document.createElement("span");
        lock.className = "phonetic-lock-icon";
        lock.innerHTML = '<span class="emoji emoji1f510"></span>';
        el.appendChild(lock);
      }
    } else {
      el.classList.remove("phonetic-locked");
      const lock = el.querySelector(".phonetic-lock-icon");
      if (lock) lock.remove();
    }
  });
}

/* 进入音标页时应用锁定样式 */
const origPhoneticsHook = pageHooks["phonetics"] || {};
pageHooks["phonetics"] = {
  onEnter() {
    setTimeout(applyPhoneticLockStyle, 100);
    if (origPhoneticsHook.onEnter) origPhoneticsHook.onEnter();
  },
  onLeave() {
    if (origPhoneticsHook.onLeave) origPhoneticsHook.onLeave();
  },
};

/* ── AI 对话每日限制：免费用户每天3次 ── */
const DailyAILimit = {
  getTodayCount() {
    const data = STORE.getJSON(STORE.KEYS.DAILY_AI_CONVERSATIONS, { date: "", count: 0 });
    const today = new Date().toISOString().slice(0, 10);
    if (data.date !== today) return 0;
    return data.count || 0;
  },
  increment() {
    const today = new Date().toISOString().slice(0, 10);
    const data = STORE.getJSON(STORE.KEYS.DAILY_AI_CONVERSATIONS, { date: "", count: 0 });
    if (data.date !== today) {
      STORE.setJSON(STORE.KEYS.DAILY_AI_CONVERSATIONS, { date: today, count: 1 });
    } else {
      STORE.setJSON(STORE.KEYS.DAILY_AI_CONVERSATIONS, { date: today, count: (data.count || 0) + 1 });
    }
  },
  canUse() {
    if (Membership.isMember()) return true;
    return this.getTodayCount() < 3;
  },
};

/* AI 陪练对话入口限制 */
document.addEventListener("click", (e) => {
  const aiEntry = e.target.closest("[data-target='coach'], [data-target='ai-buddy']");
  if (!aiEntry) return;
  if (Membership.isMember()) return;
  if (!DailyAILimit.canUse()) {
    e.preventDefault();
    e.stopPropagation();
    showUpgradeModal("AI 对话无限使用", { type: "feature", returnTarget: "coach" });
    return;
  }
  /* 进入后计数一次 */
  DailyAILimit.increment();
}, true);

/* ── 词根速记限制：免费用户前10个 ── */
document.addEventListener("click", (e) => {
  const rootItem = e.target.closest(".root-item");
  if (!rootItem) return;
  if (Membership.isMember()) return;
  const allRoots = document.querySelectorAll(".root-item");
  const index = Array.from(allRoots).indexOf(rootItem);
  if (index >= 10) {
    e.preventDefault();
    e.stopPropagation();
    showUpgradeModal("解锁全部词根，一次记一串单词", { type: "feature", returnTarget: "root-learn" });
    return;
  }
}, true);

/* 词根列表锁定样式 */
function applyRootLockStyle() {
  const allRoots = document.querySelectorAll(".root-item");
  if (Membership.isMember()) {
    allRoots.forEach(el => {
      el.classList.remove("root-locked");
      const lock = el.querySelector(".root-lock-icon");
      if (lock) lock.remove();
    });
    return;
  }
  allRoots.forEach((el, i) => {
    if (i >= 10) {
      el.classList.add("root-locked");
      if (!el.querySelector(".root-lock-icon")) {
        const lock = document.createElement("span");
        lock.className = "root-lock-icon";
        lock.innerHTML = '<span class="emoji emoji1f510"></span>';
        el.appendChild(lock);
      }
    } else {
      el.classList.remove("root-locked");
      const lock = el.querySelector(".root-lock-icon");
      if (lock) lock.remove();
    }
  });
}

const origRootLearnHook = pageHooks["root-learn"] || {};
pageHooks["root-learn"] = {
  onEnter() {
    setTimeout(applyRootLockStyle, 100);
    if (origRootLearnHook.onEnter) origRootLearnHook.onEnter();
  },
  onLeave() {
    if (origRootLearnHook.onLeave) origRootLearnHook.onLeave();
  },
};

/* ── 错题本限制：免费用户最近10条 ── */
function applyErrorBookLimit() {
  if (Membership.isMember()) return;
  const items = document.querySelectorAll(".eb-item");
  if (items.length <= 10) return;
  /* 免费用户只能看到前10条，第11条起触发升级 */
  items.forEach((el, i) => {
    if (i >= 10) {
      el.classList.add("eb-item-locked");
      if (!el.querySelector(".eb-lock-icon")) {
        const lock = document.createElement("span");
        lock.className = "eb-lock-icon";
        lock.innerHTML = '<span class="emoji emoji1f510"></span>';
        el.appendChild(lock);
      }
    }
  });
}

/* 错题本入口限制 */
document.addEventListener("click", (e) => {
  const ebEntry = e.target.closest("[data-target='errorbook']");
  if (!ebEntry) return;
  if (Membership.isMember()) return;
  /* 如果有超过10条错题，触发升级弹窗 */
  const ebItems = document.querySelectorAll(".eb-item");
  if (ebItems.length > 10) {
    e.preventDefault();
    e.stopPropagation();
    showUpgradeModal("无限错题记录，精准查漏补缺", { type: "feature", returnTarget: "errorbook" });
    return;
  }
}, true);

const origErrorbookHook = pageHooks["errorbook"] || {};
pageHooks["errorbook"] = {
  onEnter() {
    setTimeout(applyErrorBookLimit, 100);
    if (origErrorbookHook.onEnter) origErrorbookHook.onEnter();
  },
  onLeave() {
    if (origErrorbookHook.onLeave) origErrorbookHook.onLeave();
  },
};

/* 暴露到全局供其他脚本调用 */
window.DailyAILimit = DailyAILimit;
window.Membership = Membership;
window.InviteService = InviteService;
window.DailyLessonLimit = DailyLessonLimit;
window.READER_ARTICLES = READER_ARTICLES;
window.renderArticleCards = renderArticleCards;
window.refreshArticleCard = refreshArticleCard;

/* 初始渲染文章卡片 */
(function initArticleCards() {
  const container = getArticleList();
  readingSelectionReady = true;
  if (container) renderReadingViewModel(buildReadingViewModel());
})();
window.showUpgradeModal = showUpgradeModal;
window.onLessonComplete = onLessonComplete;

/* ══════════════════════════════════════════
   全局暴露（供增强脚本访问）
   ══════════════════════════════════════════ */
window.speakSequence = speakSequence;
window.weakPhonemes = weakPhonemes;
window.weakWords = weakWords;
window.weakGrammar = weakGrammar;
window.pageHooks = pageHooks;
window.advanceLessonStep = advanceLessonStep;
window.resetSpeakFlow = resetSpeakFlow;

/* ══════════════════════════════════════════
   学习时间计时系统 StudyTimer（兼容适配器）
   ══════════════════════════════════════════
   v2 起 StudyTimer 不再作为独立计时系统：
   - 移除每秒 tick interval
   - 移除 addSeconds / saveDailyTime 对 yks_daily_time 的写入
   - 移除独立 30 秒 idleTimer
   - 移除独立 isRunning 时间累计
   - 移除独立 visibility 计时判断
   只负责：
   - 根据页面名判断是否是实际学习页面
   - 调用 LearningActivityLedger.startActivity / stopActivity / markInteraction
   - 提供兼容 getDailyTime（委托 Ledger）
   旧 yks_daily_time key 保留历史数据，不再写入，也不再作为首页统计来源。
   ══════════════════════════════════════════ */
const StudyTimer = (function () {
  /* 需要计时的学习页面 */
  const LEARNING_PAGES = new Set([
    "lesson",              /* 课程页 */
    "phonetics",           /* 音标练习页 */
    "vocab",               /* 单词训练页 */
    "word-practice",       /* 单词练习页（看/说/辨/拼） */
    "listening-daily",     /* 听力训练页 */
    "listening-practice",  /* 听力练习页 */
    "grammar-training",    /* 语法训练页 */
    "grammar-notes",       /* 语法便签 */
    "errorbook",           /* 错题本练习页 */
    "word-match",          /* 单词消消乐 */
    "daily-challenge",     /* 每日挑战 */
    "expression-pass",     /* 表达闯关 */
    "root-learn",          /* 词根速记 */
    "root-detail",         /* 词根详情 */
    "situation-speak",     /* 情境急说 */
    "accent-challenge",    /* 口音挑战 */
  ]);

  let currentPage = null;

  /* ── LearningActivityLedger 桥接 ──
   * 将页面名映射为 Ledger activity type，避免每个 pageHook 重复写计时逻辑。
   * 课程(lesson)由 showLessonSessionShell 单独管理，这里只处理 practice 类页面。 */
  function mapPageToLedgerType(pageName) {
    if (!pageName) return null;
    /* 课程 overlay 由 showLessonSessionShell 显式调用 Ledger，不走 StudyTimer */
    if (pageName === "lesson") return null;
    /* 阅读由 openReadingArticle 显式调用 Ledger，避免文章切换时丢时间 */
    if (pageName === "reader" || pageName === "reading") return null;
    /* 其余 LEARNING_PAGES 全部视为 practice */
    if (LEARNING_PAGES.has(pageName)) return "practice";
    return null;
  }

  function bridgeStartToLedger(pageName) {
    try {
      var ledger = window.LearningActivityLedger;
      if (!ledger || typeof ledger.startActivity !== "function") return;
      var type = mapPageToLedgerType(pageName);
      if (!type) return;
      ledger.startActivity({
        type: type,
        targetId: pageName,
        sourceLessonId: (window.currentLearningTarget && window.currentLearningTarget.sourceLessonId) || ""
      });
    } catch (e) {}
  }

  function bridgeStopToLedger() {
    try {
      var ledger = window.LearningActivityLedger;
      if (!ledger || typeof ledger.stopActivity !== "function") return;
      ledger.stopActivity({ completed: false });
    } catch (e) {}
  }

  function bridgeMarkInteraction() {
    try {
      var ledger = window.LearningActivityLedger;
      if (!ledger || typeof ledger.markInteraction !== "function") return;
      ledger.markInteraction();
    } catch (e) {}
  }

  /* ── 今日数据读取（委托 Ledger）──
   * 不再读取旧 yks_daily_time 作为真实来源。 */
  function getTodayStr() {
    const d = new Date();
    return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  }

  function getDailyTime() {
    try {
      const ledger = window.LearningActivityLedger;
      if (ledger && typeof ledger.getSummary === "function") {
        const summary = ledger.getSummary({ persistedOnly: true });
        return {
          date: summary.localDate || getTodayStr(),
          seconds: Number(summary.todaySeconds || 0)
        };
      }
    } catch (e) {}
    return { date: getTodayStr(), seconds: 0 };
  }

  /* ── 启动/停止适配 ── */
  function start(pageName) {
    if (!pageName || !LEARNING_PAGES.has(pageName)) return;
    var expectedType = mapPageToLedgerType(pageName);
    /* 同一练习页面重复导航：只 markInteraction，不停止也不启动新 session */
    if (currentPage === pageName && expectedType) {
      try {
        var ledger = window.LearningActivityLedger;
        var current = ledger && typeof ledger.getCurrentSession === "function" ? ledger.getCurrentSession() : null;
        if (current && current.type === expectedType && current.targetId === pageName) {
          if (ledger && typeof ledger.markInteraction === "function") {
            ledger.markInteraction();
          }
          return;
        }
      } catch (e) {}
    }
    /* 切换不同学习页面时，先停止上一个 Ledger session */
    if (currentPage && currentPage !== pageName) {
      bridgeStopToLedger();
    }
    currentPage = pageName;
    /* 桥接到 LearningActivityLedger，由 Ledger 统一管理活跃时间 */
    bridgeStartToLedger(pageName);
  }

  function stop() {
    /* 离开页面时必须停止 Ledger session，即使旧 isRunning 为 false 也尝试停止
     *（stopActivity 本身幂等，currentSession 为 null 时直接返回） */
    bridgeStopToLedger();
    currentPage = null;
  }

  function startIfLearningPage(pageName) {
    if (pageName && LEARNING_PAGES.has(pageName)) {
      start(pageName);
    } else {
      stop();
    }
  }

  /* ── 全局用户活动监听（只转发交互给 Ledger，不做独立计时）── */
  function init() {
    document.addEventListener("click", bridgeMarkInteraction, { passive: true });
    document.addEventListener("touchstart", bridgeMarkInteraction, { passive: true });
    document.addEventListener("mousemove", bridgeMarkInteraction, { passive: true });
    document.addEventListener("keydown", bridgeMarkInteraction, { passive: true });
    /* 页面关闭时停止 Ledger session */
    window.addEventListener("beforeunload", stop);
    /* 可见性变化由 Ledger 内部处理，这里不再做独立计时判断 */
  }

  init();

  return { start, stop, startIfLearningPage, getDailyTime, markInteraction: bridgeMarkInteraction, LEARNING_PAGES };
})();

/* ══════════════════════════════════════════
   首页统计：今日分钟 + 每日目标进度条
   今日分钟统一从 LearningActivityLedger 读取（persistedOnly），
   旧 yks_daily_time 不再作为首页统计来源。
   ══════════════════════════════════════════ */
function updateHomeDailyStats() {
  const mpMins = document.getElementById("mpMins");
  if (!mpMins) return;

  /* 从 LearningActivityLedger 读取已成功持久化的真实活跃分钟 */
  let minutes = 0;
  try {
    const ledger = window.LearningActivityLedger;
    if (ledger && typeof ledger.getSummary === "function") {
      const summary = ledger.getSummary({ persistedOnly: true });
      minutes = Math.floor(Number(summary.todayMinutes || 0));
    }
  } catch (e) {}
  mpMins.textContent = minutes;

  /* 读取每日目标 */
  let goal = parseInt(STORE.get(STORE.KEYS.DAILY_GOAL) || "", 10);
  if (isNaN(goal)) {
    goal = getSettings().dailyGoal || 15;
  }

  /* 更新进度条 */
  const track = document.getElementById("dailyGoalTrack");
  const fill = document.getElementById("dailyGoalFill");
  const goalText = document.getElementById("dailyGoalAchieved");

  if (track && fill) {
    const pct = goal > 0 ? Math.min(100, (minutes / goal) * 100) : 0;
    fill.style.width = pct + "%";
    if (minutes >= goal) {
      /* 达成目标：金色 */
      fill.style.background = "var(--wheat)";
      if (goalText) goalText.hidden = false;
    } else {
      /* 未达成：moss-600 */
      fill.style.background = "var(--moss-600)";
      if (goalText) goalText.hidden = true;
    }
  }
}

/* 页面加载完成后初始化首页统计 */
document.addEventListener("DOMContentLoaded", () => {
  /* 同步每日目标到独立 key */
  const settings = getSettings();
  if (!STORE.get(STORE.KEYS.DAILY_GOAL)) {
    STORE.set(STORE.KEYS.DAILY_GOAL, String(settings.dailyGoal));
  }
  updateHomeDailyStats();
  /* 每秒刷新首页分钟数（即使计时器暂停也显示已累计值） */
  setInterval(updateHomeDailyStats, 5000);
});

window.StudyTimer = StudyTimer;
window.updateHomeDailyStats = updateHomeDailyStats;

/* ── 阅读器页面离开时停止 Ledger session ──
 * openReadingArticle 负责文章切换时重启 session；
 * 离开 reader 页面（返回阅读首页或切换到其他主 Tab）时统一停止。 */
const originalReaderOnLeave = pageHooks["reader"]?.onLeave;
pageHooks["reader"] = {
  onLeave(payload) {
    stopReadingActivityAndSync(readerChapters[currentChapter]?.id, { completed: false });
    if (typeof originalReaderOnLeave === "function") {
      try { originalReaderOnLeave(payload); } catch (e) {}
    }
  }
};

/* ── 统一 progress-updated 监听器 ──
 * Ledger flush / stop / completion 时派发 yikeshuo:progress-updated，
 * 此处统一接收并在首页可见时刷新首页数据链：
 *   buildProgressSummary → buildHomeViewModel → renderHomeViewModel
 * 只注册一个监听器，避免重复绑定。 */
window.addEventListener("yikeshuo:progress-updated", function (event) {
  try {
    /* 只在首页可见时重绘，避免后台页面不必要渲染 */
    var homePage = document.querySelector('.page[data-page="home"]');
    if (!homePage || !homePage.classList.contains("active")) return;
    /* 重建首页数据链 */
    integrateHomeLearningInformation();
    /* 同步顶部分钟显示 */
    if (typeof updateHomeDailyStats === "function") {
      updateHomeDailyStats();
    }
  } catch (e) {
    console.warn("progress-updated home refresh failed", e);
  }
});

/* ── 会员中心卡片更新逻辑 ── */
const updateMemberCenterCard = () => {
  renderProfileViewModel(buildProfileViewModel());
};

/* ── Profile页面进入时更新会员中心卡片 ── */
const originalProfileOnEnter = pageHooks['profile']?.onEnter;
pageHooks['profile'] = {
  onEnter() {
    if (originalProfileOnEnter) originalProfileOnEnter();
    updateMemberCenterCard();
  }
};

/* ── 页面加载时初始化会员中心卡片 ── */
document.addEventListener("DOMContentLoaded", updateMemberCenterCard);

window.updateMemberCenterCard = updateMemberCenterCard;

/* MVP learning loop: five-engine side path for pre-a1-001 only. */
(function () {
  let mvpMode = null;
  let hintPending = false;
  let practiceHintTimer = null;
  let practiceResultPending = null;
  let courseResultPending = null;

  const lessonPage = () => document.querySelector(".page-lesson-detail");
  const lessonCard = () => document.querySelector(".page-lesson-detail .ls-card");
  const micButton = () => document.querySelector(".page-lesson-detail .ls-mic");
  const micHint = () => document.querySelector(".page-lesson-detail .ls-mic-hint");
  const progressFill = () => document.getElementById("lessonProgressFill");
  const lessonEnergy = () => document.getElementById("lessonEnergy");

  function setText(selector, value) {
    const el = document.querySelector(selector);
    if (el) el.textContent = value;
  }

  function readableWeakChunks(weakChunks = []) {
    const labels = { chunk_hello: "Hello / \u6253\u62db\u547c", chunk_im: "I'm... / \u4ecb\u7ecd\u81ea\u5df1", chunk_nice_to_meet_you: "Nice to meet you. / \u5f88\u9ad8\u5174\u8ba4\u8bc6\u4f60", chunk_i_like: "I like... / \u6211\u559c\u6b22", chunk_i_want: "I want... / \u6211\u60f3\u8981", chunk_coffee: "coffee / \u5496\u5561", chunk_thank_you: "Thank you / \u8c22\u8c22\u4f60" };
    return weakChunks.map((chunk) => labels[chunk]).filter(Boolean);
  }

  function getSettlementMode(step) {
    const assessment = step.assessment;
    if (assessment?.recallPassed) return "success";
    if (assessment?.coreChunkCoverage > 0) return "partial";
    return "failed";
  }

  function names() { return window.MvpLearningData?.names || ["Zhang", "Li", "Wang"]; }

  function renderNameChips(activeName) {
    return `<div class="mvp-shell-options">${names().map((name) => `<button class="mvp-shell-chip${name === activeName ? " active" : ""}" type="button" data-mvp-name="${name}">${name}</button>`).join("")}</div>`;
  }

  const meaningChoices = ["\u5f88\u9ad8\u5174\u8ba4\u8bc6\u4f60", "\u6211\u8981\u4e00\u676f\u5496\u5561"];
  const fillLikeChoices = ["like", "want", "am"];
  const fillWantChoices = ["want", "like", "am"];
  const fillThankChoices = ["Thank", "Hello", "Sorry"];

  function renderOutputInput(placeholder) {
    return `<textarea class="mvp-shell-input" id="mvpTextInput" rows="2" placeholder="${placeholder || "\u8f93\u5165\u4f60\u7684\u56de\u7b54\uff0c\u4f8b\u5982\uff1aHello, I'm Zhang."}"></textarea>`;
  }

  function setShell({ title, subtitle, progress, energy, cardClass = "", cardBody, primary, hint }) {
    if (practiceHintTimer) {
      clearTimeout(practiceHintTimer);
      practiceHintTimer = null;
    }
    lessonPage()?.setAttribute("data-mvp-active", mvpMode || "course");
    setText(".page-lesson-detail #lessonTitle", title || "Hello, I'm...");
    setText(".page-lesson-detail .lesson-copy p", subtitle || "Pre-A1 MVP");
    const fill = progressFill();
    if (fill) fill.style.width = `${Math.max(0, Math.min(100, progress || 0))}%`;
    const energyEl = lessonEnergy();
    if (energyEl) energyEl.textContent = String(energy ?? 3);
    const card = lessonCard();
    if (card) {
      card.className = `ls-card mvp-shell-card ${cardClass}`.trim();
      card.innerHTML = cardBody;
    }
    const mic = micButton();
    if (mic) {
      mic.classList.remove("recording");
      mic.setAttribute("data-mvp-primary", "true");
      mic.innerHTML = `<span>${primary || "\u7ee7\u7eed"}</span>`;
    }
    const hintEl = micHint();
    if (hintEl) hintEl.textContent = hint || "";
    document.querySelectorAll(".page-lesson-detail .ls-act-btn").forEach((btn) => btn.classList.remove("active"));
  }

  const LESSON_UI = {
    "pre-a1-001": {
      title: "\u6253\u62db\u547c\u5e76\u4ecb\u7ecd\u81ea\u5df1",
      failChunks: ["chunk_hello"],
      steps: {
        warmup: { label: "\u70ed\u8eab\u5f15\u5165", primary: "\u7ee7\u7eed", hint: "\u8f7b\u9009\u62e9\u4efb\u52a1", sentence: "\u542c\u5230 Hello\uff0c\u4f60\u89c9\u5f97\u5bf9\u65b9\u5728\u505a\u4ec0\u4e48\uff1f", trans: "\u9009\u4e00\u4e2a\u4f60\u89c9\u5f97\u6700\u5408\u9002\u7684\u7528\u6cd5\u3002", options: ["\u6253\u62db\u547c", "\u9053\u522b"] },
        goal_scene: { label: "\u76ee\u6807 + \u573a\u666f\u8f93\u5165", primary: "\u5f00\u59cb\u5b66", hint: "\u6162\u901f\u53ef\u6a21\u62df\u542c\u5bf9\u8bdd", dialogue: ["A: Hello.", "B: Hello, I'm Zhang."], trans: "\u76ee\u6807\uff1a\u7528\u82f1\u8bed\u6253\u62db\u547c\uff0c\u5e76\u4ecb\u7ecd\u81ea\u5df1\u662f\u8c01\u3002" },
        chunk_breakdown: { label: "\u6838\u5fc3\u8868\u8fbe + \u62c6\u89e3", primary: "\u660e\u767d\u4e86", hint: "\u63d0\u793a\u4f1a\u9ad8\u4eae\u8868\u8fbe\u5757", chunks: [["Hello", "\u6253\u62db\u547c"], ["I'm...", "\u4ecb\u7ecd\u81ea\u5df1"]], sentence: "Hello, I'm Zhang." },
        shadowing: { label: "\u8ddf\u8bfb\u6210\u53e5", primary: "\u5b8c\u6210\u8ddf\u8bfb", hint: "\u6309\u94ae\u6a21\u62df\u5b8c\u6210\u8ddf\u8bfb", repeat: ["1. Hello", "2. I'm Zhang.", "3. Hello, I'm Zhang."], trans: "\u5148\u5206\u5f00\u8ddf\u8bfb\uff0c\u518d\u5408\u6210\u4e00\u53e5\u3002" },
        substitution: { label: "\u66ff\u6362\u7ec3\u4e60", primary: "\u5b8c\u6210\u66ff\u6362", hint: "\u9009\u4e00\u4e2a\u540d\u5b57\u66ff\u6362\u7ec3\u4e60", nameSubstitution: true, trans: "\u6362\u4e00\u4e2a\u540d\u5b57\u8bd5\u8bd5\u3002" },
        scene_output: { label: "\u4e3b\u52a8\u56de\u5fc6 + \u573a\u666f\u8f93\u51fa", primary: "\u5b8c\u6210\u8f93\u51fa", hint: "\u9700\u8981\u65f6\u53ef\u70b9\u63d0\u793a", dialogue: ["A: Hello.", "B: ________"], placeholder: "\u8f93\u5165\u4f60\u7684\u56de\u7b54\uff0c\u4f8b\u5982\uff1aHello, I'm Zhang." }
      },
      result: {
        success: { title: "\u5b8c\u6210\u5f97\u5f88\u597d", body: "<p>\u4f60\u5df2\u7ecf\u53ef\u4ee5\u7528\u82f1\u8bed\u5b8c\u6210\u7b2c\u4e00\u6b21\u81ea\u6211\u4ecb\u7ecd\u3002</p>", action: "\u67e5\u770b\u4e0b\u4e00\u6b65" },
        partial: { title: "\u8fd8\u5dee\u4e00\u70b9", body: "<p>\u4f60\u5df2\u7ecf\u8bf4\u51fa\u4e86 Hello\uff0c\u63a5\u4e0b\u6765\u518d\u7ec3\u4e00\u4e0b I'm...\u3002</p>", action: "\u53bb\u5f3a\u5316\u4e00\u4e0b" },
        failed: { title: "\u5148\u4ece Hello \u5f00\u59cb", body: "<p>\u6ca1\u5173\u7cfb\uff0c\u5148\u628a\u6253\u62db\u547c\u7ec3\u7a33\u3002</p>", action: "\u91cd\u65b0\u7ec3\u4e60" }
      }
    },
    "pre-a1-002": {
      title: "\u56de\u5e94\u4ecb\u7ecd",
      failChunks: ["chunk_nice_to_meet_you"],
      steps: {
        warmup: { label: "Warm up", primary: "\u7ee7\u7eed", hint: "\u9009\u4e00\u4e2a\u4f60\u89c9\u5f97\u6700\u5408\u9002\u7684\u56de\u5e94", sentence: "\u542c\u5230\u522b\u4eba\u8bf4 \u201cI'm Zhang\u201d\uff0c\u4f60\u53ef\u4ee5\u600e\u4e48\u56de\u5e94\uff1f", trans: "\u9009\u4e00\u4e2a\u4f60\u89c9\u5f97\u6700\u5408\u9002\u7684\u56de\u5e94\u3002", options: ["Nice to meet you", "Goodbye"] },
        goal_scene: { label: "Goal", primary: "\u5f00\u59cb\u5b66", hint: "\u6162\u901f\u53ef\u6a21\u62df\u542c\u5bf9\u8bdd", dialogue: ["A: Hello, I'm Zhang.", "B: Nice to meet you."], trans: "\u76ee\u6807\uff1a\u542c\u5230\u522b\u4eba\u4ecb\u7ecd\u81ea\u5df1\u540e\uff0c\u7528\u82f1\u8bed\u793c\u8c8c\u56de\u5e94\u3002" },
        chunk_breakdown: { label: "Chunks", primary: "\u660e\u767d\u4e86", hint: "\u63d0\u793a\u4f1a\u9ad8\u4eae\u8868\u8fbe\u5757", chunks: [["Nice", "\u53cb\u597d\u3001\u793c\u8c8c"], ["meet you", "\u8ba4\u8bc6\u4f60"]], sentence: "Nice to meet you.", trans: "\u5f88\u9ad8\u5174\u8ba4\u8bc6\u4f60" },
        shadowing: { label: "Repeat", primary: "\u5b8c\u6210\u8ddf\u8bfb", hint: "\u6309\u94ae\u6a21\u62df\u5b8c\u6210\u8ddf\u8bfb", repeat: ["1. Nice", "2. meet you", "3. Nice to meet you."], trans: "\u5148\u5206\u5f00\u8ddf\u8bfb\uff0c\u518d\u5408\u6210\u4e00\u53e5\u3002" },
        substitution: { label: "Practice", primary: "\u5b8c\u6210\u7ec3\u4e60", hint: "\u542c\u5230\u522b\u4eba\u4ecb\u7ecd\u81ea\u5df1\u540e\uff0c\u53ef\u4ee5\u8fd9\u6837\u793c\u8c8c\u56de\u5e94", dialogue: ["A: Hello, I'm Zhang.", "B: Nice to meet you."], trans: "\u542c\u5230\u522b\u4eba\u4ecb\u7ecd\u81ea\u5df1\u540e\uff0c\u53ef\u4ee5\u8fd9\u6837\u793c\u8c8c\u56de\u5e94\u3002" },
        scene_output: { label: "Output", primary: "\u5b8c\u6210\u8f93\u51fa", hint: "\u9700\u8981\u65f6\u53ef\u70b9\u63d0\u793a", dialogue: ["A: Hello, I'm Zhang.", "B: ________"], placeholder: "\u8f93\u5165\u4f60\u7684\u56de\u7b54\uff0c\u4f8b\u5982\uff1aNice to meet you." }
      },
      result: {
        success: { title: "\u56de\u5e94\u5f97\u5f88\u597d", body: "<p>\u4f60\u5df2\u7ecf\u53ef\u4ee5\u5728\u522b\u4eba\u4ecb\u7ecd\u81ea\u5df1\u540e\uff0c\u7528\u82f1\u8bed\u793c\u8c8c\u56de\u5e94\u3002</p>", action: "\u67e5\u770b\u4e0b\u4e00\u6b65" },
        partial: { title: "\u8fd8\u5dee\u4e00\u70b9", body: "<p>\u4f60\u5df2\u7ecf\u8bb0\u4f4f\u4e86\u4e00\u90e8\u5206\uff0c\u63a5\u4e0b\u6765\u518d\u628a\u5b8c\u6574\u8868\u8fbe Nice to meet you \u7ec3\u7a33\u3002</p>", action: "\u53bb\u5f3a\u5316\u4e00\u4e0b" },
        failed: { title: "\u5148\u628a\u56de\u5e94\u7ec3\u7a33", body: "<p>\u6ca1\u5173\u7cfb\uff0c\u5148\u4ece Nice to meet you \u8fd9\u53e5\u8bdd\u5f00\u59cb\u3002</p>", action: "\u91cd\u65b0\u7ec3\u4e60" }
      }
    },
    "pre-a1-003": {
      title: "\u8868\u8fbe\u559c\u6b22",
      failChunks: ["chunk_i_like"],
      steps: {
        warmup: { label: "Warm up", primary: "\u7ee7\u7eed", hint: "\u9009\u4e00\u4e2a\u4f60\u89c9\u5f97\u6700\u5408\u9002\u7684\u8868\u8fbe", sentence: "\u4f60\u60f3\u8bf4\u201c\u6211\u559c\u6b22\u5496\u5561\u201d\uff0c\u5e94\u8be5\u600e\u4e48\u8bf4\uff1f", trans: "\u9009\u4e00\u4e2a\u4f60\u89c9\u5f97\u6700\u5408\u9002\u7684\u8868\u8fbe\u3002", options: ["I like coffee", "I want coffee"] },
        goal_scene: { label: "Goal", primary: "\u5f00\u59cb\u5b66", hint: "\u6162\u901f\u53ef\u6a21\u62df\u542c\u5bf9\u8bdd", dialogue: ["A: What do you like?", "B: I like coffee."], trans: "\u76ee\u6807\uff1a\u5b66\u4f1a\u7528 I like... \u8868\u8fbe\u81ea\u5df1\u559c\u6b22\u7684\u4e1c\u897f\u3002" },
        chunk_breakdown: { label: "Chunks", primary: "\u660e\u767d\u4e86", hint: "\u63d0\u793a\u4f1a\u9ad8\u4eae\u8868\u8fbe\u5757", chunks: [["I", "\u6211"], ["like", "\u559c\u6b22"], ["coffee", "\u5496\u5561"]], sentence: "I like coffee.", trans: "\u6211\u559c\u6b22\u5496\u5561" },
        shadowing: { label: "Repeat", primary: "\u5b8c\u6210\u8ddf\u8bfb", hint: "\u6309\u94ae\u6a21\u62df\u5b8c\u6210\u8ddf\u8bfb", repeat: ["1. I", "2. like", "3. coffee", "4. I like coffee."], trans: "\u5148\u5206\u5f00\u8ddf\u8bfb\uff0c\u518d\u5408\u6210\u4e00\u53e5\u3002" },
        substitution: { label: "Practice", primary: "\u5b8c\u6210\u7ec3\u4e60", hint: "\u7528 I like... \u8bf4\u8bf4\u4f60\u559c\u6b22\u7684\u4e1c\u897f", repeat: ["I like tea.", "I like music.", "I like English."], trans: "\u7528 I like... \u8bf4\u8bf4\u4f60\u559c\u6b22\u7684\u4e1c\u897f\u3002" },
        scene_output: { label: "Output", primary: "\u5b8c\u6210\u8f93\u51fa", hint: "\u9700\u8981\u65f6\u53ef\u70b9\u63d0\u793a", dialogue: ["A: What do you like?", "B: ________"], placeholder: "\u8f93\u5165\u4f60\u7684\u56de\u7b54\uff0c\u4f8b\u5982\uff1aI like coffee." }
      },
      result: {
        success: { title: "\u8868\u8fbe\u5f97\u5f88\u597d", body: "<p>\u4f60\u5df2\u7ecf\u53ef\u4ee5\u7528 I like... \u8868\u8fbe\u81ea\u5df1\u559c\u6b22\u7684\u4e1c\u897f\u3002</p>", action: "\u67e5\u770b\u4e0b\u4e00\u6b65" },
        partial: { title: "\u8fd8\u5dee\u4e00\u70b9", body: "<p>\u4f60\u5df2\u7ecf\u8bf4\u51fa\u4e86 like\uff0c\u518d\u52a0\u4e0a I \u5c31\u5b8c\u6574\u4e86\u3002</p>", action: "\u53bb\u5f3a\u5316\u4e00\u4e0b" },
        failed: { title: "\u5148\u628a I like \u7ec3\u7a33", body: "<p>\u6ca1\u5173\u7cfb\uff0c\u5148\u4ece I like... \u8fd9\u53e5\u8bdd\u5f00\u59cb\u3002</p>", action: "\u91cd\u65b0\u7ec3\u4e60" }
      }
    },
    "pre-a1-004": {
      title: "\u8868\u8fbe\u60f3\u8981",
      failChunks: ["chunk_i_want"],
      steps: {
        warmup: { label: "Warm up", primary: "\u7ee7\u7eed", hint: "\u9009\u4e00\u4e2a\u4f60\u89c9\u5f97\u6700\u5408\u9002\u7684\u8868\u8fbe", sentence: "\u4f60\u60f3\u8bf4\u201c\u6211\u60f3\u8981\u5496\u5561\u201d\uff0c\u5e94\u8be5\u600e\u4e48\u8bf4\uff1f", trans: "\u9009\u4e00\u4e2a\u4f60\u89c9\u5f97\u6700\u5408\u9002\u7684\u8868\u8fbe\u3002", options: ["I want coffee", "I like coffee"] },
        goal_scene: { label: "Goal", primary: "\u5f00\u59cb\u5b66", hint: "\u6162\u901f\u53ef\u6a21\u62df\u542c\u5bf9\u8bdd", dialogue: ["A: What do you want?", "B: I want coffee."], trans: "\u76ee\u6807\uff1a\u5b66\u4f1a\u8868\u8fbe\u81ea\u5df1\u60f3\u8981\u7684\u4e1c\u897f\u3002" },
        chunk_breakdown: { label: "Chunks", primary: "\u660e\u767d\u4e86", hint: "\u63d0\u793a\u4f1a\u9ad8\u4eae\u8868\u8fbe\u5757", chunks: [["I", "\u6211"], ["want", "\u60f3\u8981"], ["coffee", "\u5496\u5561"]], sentence: "I want coffee.", trans: "\u6211\u60f3\u8981\u5496\u5561" },
        shadowing: { label: "Repeat", primary: "\u5b8c\u6210\u8ddf\u8bfb", hint: "\u6309\u94ae\u6a21\u62df\u5b8c\u6210\u8ddf\u8bfb", repeat: ["1. I", "2. want", "3. coffee", "4. I want coffee."], trans: "\u5148\u5206\u5f00\u8ddf\u8bfb\uff0c\u518d\u5408\u6210\u4e00\u53e5\u3002" },
        substitution: { label: "Practice", primary: "\u5b8c\u6210\u7ec3\u4e60", hint: "\u7528 I want... \u8bf4\u8bf4\u4f60\u60f3\u8981\u7684\u4e1c\u897f", repeat: ["I want tea.", "I want water.", "I want milk."], trans: "\u7528 I want... \u8bf4\u8bf4\u4f60\u60f3\u8981\u7684\u4e1c\u897f\u3002" },
        scene_output: { label: "Output", primary: "\u5b8c\u6210\u8f93\u51fa", hint: "\u9700\u8981\u65f6\u53ef\u70b9\u63d0\u793a", dialogue: ["A: What do you want?", "B: ________"], placeholder: "\u8f93\u5165\u4f60\u7684\u56de\u7b54\uff0c\u4f8b\u5982\uff1aI want coffee." }
      },
      result: {
        success: { title: "\u8868\u8fbe\u5f97\u5f88\u597d", body: "<p>\u4f60\u5df2\u7ecf\u53ef\u4ee5\u7528 I want... \u8868\u8fbe\u81ea\u5df1\u60f3\u8981\u7684\u4e1c\u897f\u3002</p>", action: "\u67e5\u770b\u4e0b\u4e00\u6b65" },
        partial: { title: "\u8fd8\u5dee\u4e00\u70b9", body: "<p>\u4f60\u5df2\u7ecf\u8bf4\u51fa\u4e86 want\uff0c\u518d\u52a0\u4e0a I \u5c31\u5b8c\u6574\u4e86\u3002</p>", action: "\u53bb\u5f3a\u5316\u4e00\u4e0b" },
        failed: { title: "\u5148\u628a I want \u7ec3\u7a33", body: "<p>\u6ca1\u5173\u7cfb\uff0c\u5148\u4ece I want... \u8fd9\u53e5\u8bdd\u5f00\u59cb\u3002</p>", action: "\u91cd\u65b0\u7ec3\u4e60" }
      }
    },
    "pre-a1-005": {
      title: "\u611f\u8c22\u4e0e\u56de\u5e94",
      failChunks: ["chunk_thank_you"],
      steps: {
        warmup: { label: "Warm up", primary: "\u7ee7\u7eed", hint: "\u9009\u4e00\u4e2a\u4f60\u89c9\u5f97\u6700\u5408\u9002\u7684\u8868\u8fbe", sentence: "\u522b\u4eba\u628a\u4e1c\u897f\u9012\u7ed9\u4f60\uff0c\u4f60\u60f3\u8bf4\u201c\u8c22\u8c22\u4f60\u201d\uff0c\u5e94\u8be5\u600e\u4e48\u8bf4\uff1f", trans: "\u9009\u4e00\u4e2a\u4f60\u89c9\u5f97\u6700\u5408\u9002\u7684\u8868\u8fbe\u3002", options: ["Thank you", "I want coffee"] },
        goal_scene: { label: "Goal", primary: "\u5f00\u59cb\u5b66", hint: "\u6162\u901f\u53ef\u6a21\u62df\u542c\u5bf9\u8bdd", dialogue: ["A: Here you are.", "B: Thank you."], trans: "\u76ee\u6807\uff1a\u5b66\u4f1a\u8868\u8fbe\u611f\u8c22\u3002" },
        chunk_breakdown: { label: "Chunks", primary: "\u660e\u767d\u4e86", hint: "\u63d0\u793a\u4f1a\u9ad8\u4eae\u8868\u8fbe\u5757", chunks: [["Thank", "\u611f\u8c22"], ["you", "\u4f60"]], sentence: "Thank you.", trans: "\u8c22\u8c22\u4f60" },
        shadowing: { label: "Repeat", primary: "\u5b8c\u6210\u8ddf\u8bfb", hint: "\u6309\u94ae\u6a21\u62df\u5b8c\u6210\u8ddf\u8bfb", repeat: ["1. Thank", "2. you", "3. Thank you."], trans: "\u5148\u5206\u5f00\u8ddf\u8bfb\uff0c\u518d\u5408\u6210\u4e00\u53e5\u3002" },
        substitution: { label: "Practice", primary: "\u5b8c\u6210\u7ec3\u4e60", hint: "\u7528\u4e0d\u540c\u65b9\u5f0f\u8868\u8fbe\u611f\u8c22", repeat: ["Thank you.", "Thanks.", "Thank you very much."], trans: "\u7528\u4e0d\u540c\u65b9\u5f0f\u8868\u8fbe\u611f\u8c22\u3002" },
        scene_output: { label: "Output", primary: "\u5b8c\u6210\u8f93\u51fa", hint: "\u9700\u8981\u65f6\u53ef\u70b9\u63d0\u793a", dialogue: ["A: Here you are.", "B: ________"], placeholder: "\u8f93\u5165\u4f60\u7684\u56de\u7b54\uff0c\u4f8b\u5982\uff1aThank you." }
      },
      result: {
        success: { title: "\u8868\u8fbe\u5f97\u5f88\u597d", body: "<p>\u4f60\u5df2\u7ecf\u53ef\u4ee5\u7528 Thank you. \u8868\u8fbe\u611f\u8c22\u3002</p>", action: "\u67e5\u770b\u4e0b\u4e00\u6b65" },
        partial: { title: "\u8fd8\u5dee\u4e00\u70b9", body: "<p>\u4f60\u5df2\u7ecf\u8bf4\u51fa\u4e86 Thank\uff0c\u518d\u52a0\u4e0a you \u5c31\u5b8c\u6574\u4e86\u3002</p>", action: "\u53bb\u5f3a\u5316\u4e00\u4e0b" },
        failed: { title: "\u5148\u628a Thank you \u7ec3\u7a33", body: "<p>\u6ca1\u5173\u7cfb\uff0c\u5148\u4ece Thank you. \u8fd9\u53e5\u8bdd\u5f00\u59cb\u3002</p>", action: "\u91cd\u65b0\u7ec3\u4e60" }
      }
    }
  };

  const RESCUE_UI = {
    rescue_pack_pre_a1_001_im: {
      title: "\u518d\u7ec3\u4e00\u6b21 I'm...",
      steps: {
        fill_im: { label: "\u8865\u5168 I'm ___", primary: "\u5b8c\u6210\u586b\u7a7a", hint: "\u9009\u62e9\u4e00\u4e2a\u540d\u5b57", kicker: "", sentence: "I'm ___", trans: "\u8865\u4e0a\u540d\u5b57\u3002", nameChoices: true },
        repeat_im: { label: "\u8ddf\u8bfb I'm Zhang", primary: "\u5b8c\u6210\u8ddf\u8bfb", hint: "\u6309\u94ae\u6a21\u62df\u5b8c\u6210\u8ddf\u8bfb", kicker: "", sentence: "I'm Zhang.", trans: "I'm... / \u4ecb\u7ecd\u81ea\u5df1" },
        combined_output: { label: "合成输出", primary: "按住回答", hint: "", kicker: "", spokenOutput: true, sentence: "Hello, I'm Zhang.", smallSentence: true, hintExample: "可以说：Hello, I'm Zhang.", spokenAnswer: "Hello, I'm Zhang." }
      }
    },
    rescue_pack_pre_a1_002_nice_to_meet_you: {
      steps: {
        select_meaning: { label: "\u9009\u62e9\u542b\u4e49", primary: "\u5b8c\u6210\u9009\u62e9", hint: "Nice to meet you. \u662f\u4ec0\u4e48\u610f\u601d\uff1f", kicker: "", sentence: "Nice to meet you.", trans: "Nice to meet you. \u662f\u4ec0\u4e48\u610f\u601d\uff1f", choices: meaningChoices },
        repeat_phrase: { label: "\u8ddf\u8bfb", primary: "\u5b8c\u6210\u8ddf\u8bfb", hint: "\u8ddf\u8bfb\u8fd9\u53e5\u8bdd", kicker: "", sentence: "Nice to meet you.", trans: "\u8ddf\u8bfb\u8fd9\u53e5\u8bdd\u3002" },
        combined_output: { label: "合成输出", primary: "按住回答", hint: "", kicker: "", spokenOutput: true, dialogue: ["A: Hello, I'm Zhang.", "B: ________"], hintExample: "可以说：Nice to meet you.", spokenAnswer: "Nice to meet you." }
      }
    },
    rescue_pack_pre_a1_003_i_like: {
      steps: {
        fill_like: { label: "\u8865\u5168 I like...", primary: "\u5b8c\u6210\u586b\u7a7a", hint: "\u9009\u51fa\u6b63\u786e\u7684\u8bcd", kicker: "", sentence: "I ___ coffee.", trans: "\u8865\u4e0a\u6b63\u786e\u7684\u8bcd\u3002", choices: fillLikeChoices },
        repeat_phrase: { label: "\u8ddf\u8bfb", primary: "\u5b8c\u6210\u8ddf\u8bfb", hint: "\u8ddf\u8bfb\u8fd9\u53e5\u8bdd", kicker: "", sentence: "I like coffee.", trans: "\u8ddf\u8bfb\u8fd9\u53e5\u8bdd\u3002" },
        combined_output: { label: "合成输出", primary: "按住回答", hint: "", kicker: "", spokenOutput: true, dialogue: ["A: What do you like?", "B: ________"], hintExample: "可以说：I like coffee.", spokenAnswer: "I like coffee." }
      }
    },
    rescue_pack_pre_a1_004_i_want: {
      steps: {
        fill_want: { label: "\u8865\u5168 I want...", primary: "\u5b8c\u6210\u586b\u7a7a", hint: "\u9009\u51fa\u6b63\u786e\u7684\u8bcd", kicker: "", sentence: "I ___ coffee.", trans: "\u8865\u4e0a\u6b63\u786e\u7684\u8bcd\u3002", choices: fillWantChoices },
        repeat_phrase: { label: "\u8ddf\u8bfb", primary: "\u5b8c\u6210\u8ddf\u8bfb", hint: "\u8ddf\u8bfb\u8fd9\u53e5\u8bdd", kicker: "", sentence: "I want coffee.", trans: "\u8ddf\u8bfb\u8fd9\u53e5\u8bdd\u3002" },
        combined_output: { label: "合成输出", primary: "按住回答", hint: "", kicker: "", spokenOutput: true, dialogue: ["A: What do you want?", "B: ________"], hintExample: "可以说：I want coffee.", spokenAnswer: "I want coffee." }
      }
    },
    rescue_pack_pre_a1_005_thank_you: {
      steps: {
        fill_thank: { label: "\u8865\u5168 Thank you", primary: "\u5b8c\u6210\u586b\u7a7a", hint: "\u9009\u51fa\u6b63\u786e\u7684\u8bcd", kicker: "", sentence: "____ you.", trans: "\u8865\u4e0a\u6b63\u786e\u7684\u8bcd\u3002", choices: fillThankChoices },
        repeat_phrase: { label: "\u8ddf\u8bfb", primary: "\u5b8c\u6210\u8ddf\u8bfb", hint: "\u8ddf\u8bfb\u8fd9\u53e5\u8bdd", kicker: "", sentence: "Thank you.", trans: "\u8ddf\u8bfb\u8fd9\u53e5\u8bdd\u3002" },
        combined_output: { label: "合成输出", primary: "按住回答", hint: "", kicker: "", spokenOutput: true, dialogue: ["A: Here you are.", "B: ________"], hintExample: "可以说：Thank you.", spokenAnswer: "Thank you." }
      }
    }
  };

  // ── light_review MVP UI 配置（与 rescue_pack 区分：2 步，文案统一为“轻复习”）──
  // step1 lr_recall：看中文选英文表达（choice）
  // step2 lr_output：主动输出核心表达（口语回答优先）
  const LIGHT_REVIEW_UI = {
    "light_review_chunk_im": {
      title: "Hello, I'm... 轻复习",
      steps: {
        lr_recall: { label: "快速识别", primary: "完成选择", hint: "选择对应的英文表达", kicker: "", sentence: "你好，我是张。", trans: "选择对应的英文表达。", choices: ["Hello, I'm Zhang.", "Nice to meet you.", "Thank you."] },
        lr_output: { label: "主动输出", primary: "按住回答", hint: "", kicker: "", spokenOutput: true, dialogue: ["A: Hi!", "B: ________"], hintExample: "可以说：Hello, I'm Zhang.", spokenAnswer: "Hello, I'm Zhang." }
      }
    },
    "light_review_chunk_nice_to_meet_you": {
      title: "Nice to meet you 轻复习",
      steps: {
        lr_recall: { label: "快速识别", primary: "完成选择", hint: "选择对应的英文表达", kicker: "", sentence: "很高兴认识你。", trans: "选择对应的英文表达。", choices: ["Nice to meet you.", "Hello.", "See you."] },
        lr_output: { label: "主动输出", primary: "按住回答", hint: "", kicker: "", spokenOutput: true, dialogue: ["A: Hello, I'm Zhang.", "B: ________"], hintExample: "可以说：Nice to meet you.", spokenAnswer: "Nice to meet you." }
      }
    },
    "light_review_chunk_i_like": {
      title: "I like... 轻复习",
      steps: {
        lr_recall: { label: "快速识别", primary: "完成选择", hint: "选择对应的英文表达", kicker: "", sentence: "我喜欢咖啡。", trans: "选择对应的英文表达。", choices: ["I like coffee.", "I want coffee.", "I have coffee."] },
        lr_output: { label: "主动输出", primary: "按住回答", hint: "", kicker: "", spokenOutput: true, dialogue: ["A: What do you like?", "B: ________"], hintExample: "可以说：I like coffee.", spokenAnswer: "I like coffee." }
      }
    },
    "light_review_chunk_i_want": {
      title: "I want... 轻复习",
      steps: {
        lr_recall: { label: "快速识别", primary: "完成选择", hint: "选择对应的英文表达", kicker: "", sentence: "我想要咖啡。", trans: "选择对应的英文表达。", choices: ["I want coffee.", "I like coffee.", "I have coffee."] },
        lr_output: { label: "主动输出", primary: "按住回答", hint: "", kicker: "", spokenOutput: true, dialogue: ["A: What do you want?", "B: ________"], hintExample: "可以说：I want coffee.", spokenAnswer: "I want coffee." }
      }
    },
    "light_review_chunk_thank_you": {
      title: "Thank you 轻复习",
      steps: {
        lr_recall: { label: "快速识别", primary: "完成选择", hint: "选择对应的英文表达", kicker: "", sentence: "谢谢你。", trans: "选择对应的英文表达。", choices: ["Thank you.", "Sorry.", "Hello."] },
        lr_output: { label: "主动输出", primary: "按住回答", hint: "", kicker: "", spokenOutput: true, dialogue: ["A: Here you are.", "B: ________"], hintExample: "可以说：Thank you.", spokenAnswer: "Thank you." }
      }
    }
  };

  function lessonUi(lessonId) {
    return LESSON_UI[lessonId] || LESSON_UI["pre-a1-001"];
  }

  function rescueUi(taskId) {
    // 同时支持 rescue_pack 与 light_review 任务 ID
    return RESCUE_UI[taskId] || LIGHT_REVIEW_UI[taskId] || RESCUE_UI.rescue_pack_pre_a1_001_im;
  }

  function stepBase(step, ui) {
    return {
      title: ui.title || step.lesson?.displayTitle || step.lesson?.title || "Hello, I'm...",
      progress: Math.round(((step.index + 1) / step.total) * 100),
      energy: 3
    };
  }

  function stepSubtitle(step, label) {
    return `${step.index + 1} / ${step.total} \u00b7 ${label}`;
  }

  function renderChipOptions(choices = [], activeValue = choices[0], attr = "", className = "") {
    return `<div class="mvp-shell-options${className ? ` ${className}` : ""}">${choices.map((choice) => `<button class="mvp-shell-chip${choice === activeValue ? " active" : ""}" type="button"${attr ? ` ${attr}="${choice}"` : ""}>${choice}</button>`).join("")}</div>`;
  }

  function renderDialogue(lines = []) {
    return `<div class="mvp-dialogue">${lines.map((line) => `<p>${line}</p>`).join("")}</div>`;
  }

  function renderRepeatList(lines = []) {
    return `<div class="mvp-repeat-list">${lines.map((line) => `<p>${line}</p>`).join("")}</div>`;
  }

  function renderChunkList(chunks = []) {
    return `<div class="mvp-chunk-list">${chunks.map(([text, meaning]) => `<div><strong>${text}</strong><span>${meaning}</span></div>`).join("")}</div>`;
  }

  function renderCommonCard(config, extra = "") {
    const main = config.dialogue ? renderDialogue(config.dialogue) : config.repeat ? renderRepeatList(config.repeat) : config.chunks ? renderChunkList(config.chunks) : `<div class="ls-card-sentence${config.smallSentence ? " small" : ""}">${config.sentence || ""}</div>`;
    const needsDivider = config.kicker === "Goal" || (config.kicker === "Practice" && (config.dialogue || config.repeat));
    const divider = needsDivider ? `<div class="ls-card-divider"></div>` : "";
    const trans = config.trans ? `<div class="ls-card-trans">${config.trans}</div>` : "";
    const kicker = config.kicker ? '<div class="mvp-shell-kicker">' + config.kicker + '</div>' : "";
    return kicker + main + divider + trans + extra;
  }

  function renderWarmupStep(step, ui, base) {
    const config = ui.steps.warmup;
    return { ...base, subtitle: stepSubtitle(step, config.label), primary: config.primary, hint: config.hint, cardBody: renderCommonCard({ ...config, kicker: "Warm up" }, renderChipOptions(config.options)) };
  }

  function renderGoalStep(step, ui, base) {
    const config = ui.steps.goal_scene;
    return { ...base, subtitle: stepSubtitle(step, config.label), primary: config.primary, hint: config.hint, cardBody: renderCommonCard({ ...config, kicker: "Goal" }) };
  }

  function renderChunksStep(step, ui, base) {
    const config = ui.steps.chunk_breakdown;
    const sentence = config.sentence ? `<div class="ls-card-sentence small">${config.sentence}</div>` : "";
    const trans = config.trans ? `<div class="ls-card-trans">${config.trans}</div>` : "";
    return { ...base, subtitle: stepSubtitle(step, config.label), primary: config.primary, hint: config.hint, cardBody: `<div class="mvp-shell-kicker">Chunks</div>${renderChunkList(config.chunks)}<div class="ls-card-divider"></div>${sentence}${trans}` };
  }

  function renderRepeatStep(step, ui, base) {
    const config = ui.steps.shadowing;
    return { ...base, subtitle: stepSubtitle(step, config.label), primary: config.primary, hint: config.hint, cardBody: renderCommonCard({ ...config, kicker: "Repeat" }) };
  }

  function renderPracticeLessonStep(step, ui, base) {
    const config = ui.steps.substitution;
    if (config.nameSubstitution) {
      const substitutionName = step.selectedName && step.selectedName !== "Zhang" ? step.selectedName : "Li";
      return { ...base, subtitle: stepSubtitle(step, config.label), primary: config.primary, hint: config.hint, cardBody: `<div class="mvp-shell-kicker">Substitution</div><div class="ls-card-sentence" data-mvp-substitution-sentence>Hello, I'm ${substitutionName}.</div><div class="ls-card-trans">${config.trans}</div>${renderNameChips(substitutionName)}` };
    }
    return { ...base, subtitle: stepSubtitle(step, config.label), primary: config.primary, hint: config.hint, cardBody: renderCommonCard({ ...config, kicker: "Practice" }) };
  }

  function renderOutputStep(step, ui, base) {
    const config = ui.steps.scene_output;
    const feedback = step.assessment ? `<div class="mvp-shell-feedback">${step.assessment.feedbackText}</div>` : "";
    return { ...base, subtitle: stepSubtitle(step, config.label), primary: config.primary, hint: config.hint, cardBody: `<div class="mvp-shell-kicker">Output</div>${renderDialogue(config.dialogue)}${renderOutputInput(config.placeholder)}${feedback}` };
  }

  function renderLessonResult(step, ui) {
    const mode = getSettlementMode(step);
    const weakLabels = mode === "failed" ? readableWeakChunks(ui.failChunks) : readableWeakChunks(step.assessment?.weakChunks);
    const weakHtml = weakLabels.length ? `<div class="mvp-weak-list"><span>\u9700\u8981\u5f3a\u5316\uff1a</span>${weakLabels.map((label) => `<strong>${label}</strong>`).join("")}</div>` : "";
    const tpl = ui.result[mode];
    return { title: ui.title, subtitle: `7 / ${step.total} \u00b7 \u53cd\u9988\u7ed3\u7b97`, progress: 100, energy: mode === "failed" ? 1 : 3, primary: tpl.action, hint: "\u53cd\u9988\u7ed3\u7b97", cardClass: mode, cardBody: `<div class="ls-card-sentence">${tpl.title}</div><div class="ls-card-divider"></div><div class="ls-card-trans">${tpl.body}</div>${weakHtml}` };
  }

  function renderLessonStep(step) {
    const ui = lessonUi(step.lesson?.id);
    const base = stepBase(step, ui);
    if (step.id === "warmup") return renderWarmupStep(step, ui, base);
    if (step.id === "goal_scene") return renderGoalStep(step, ui, base);
    if (step.id === "chunk_breakdown") return renderChunksStep(step, ui, base);
    if (step.id === "shadowing") return renderRepeatStep(step, ui, base);
    if (step.id === "substitution") return renderPracticeLessonStep(step, ui, base);
    if (step.id === "scene_output") return renderOutputStep(step, ui, base);
    return renderLessonResult(step, ui);
  }

  function renderPlaceholderLesson(step) {
    return { title: step.title, subtitle: "\u4e0b\u4e00\u8bfe", progress: 100, energy: 3, primary: "\u56de\u5230\u9996\u9875", hint: "\u4e0b\u4e00\u8bfe\u4ec5\u5360\u4f4d\uff0c\u4e0d\u5c55\u5f00\u8bfe\u7a0b", cardBody: `<div class="mvp-shell-kicker">Next</div><div class="ls-card-sentence">\u4e0b\u4e00\u8bfe\uff1a${step.title}</div><div class="ls-card-trans">\u8fd9\u8282\u8bfe\u6682\u65f6\u4ec5\u4f5c\u4e3a\u4e0b\u4e00\u6b65\u5360\u4f4d\u3002</div>` };
  }

  function renderCourseStep() {
    const step = window.CourseEngine.getCurrentStep();
    setShell(step.placeholder ? renderPlaceholderLesson(step) : renderLessonStep(step));
  }

  function renderRescueStep(step) {
    const taskId = step.task?.id || step.task?.taskId;
    const ui = rescueUi(taskId);
    const config = ui.steps[step.id] || ui.steps.combined_output;
    const base = { title: step.task?.title || ui.title || "\u518d\u7ec3\u4e00\u6b21 I'm...", progress: Math.round(((step.index + 1) / step.total) * 100), energy: 3 };
    let extra = "";
    if (config.nameChoices) extra = renderNameChips(step.selectedName || "Zhang");
    if (config.choices) extra = renderChipOptions(config.choices, step.selectedChoice, "data-mvp-choice", "meaning");
    if (config.dialogue && !config.spokenOutput) extra += renderOutputInput(config.placeholder);
    if (!config.dialogue && step.id === "combined_output" && !config.spokenOutput) extra += renderOutputInput(config.placeholder);
    if (config.spokenOutput && config.hintExample) {
      extra += '<div class="mvp-spoken-hint" data-mvp-spoken-hint hidden>' + config.hintExample + '</div>';
    }
    const cardBody = renderCommonCard(config, extra);
    return { ...base, subtitle: stepSubtitle(step, config.label), primary: config.primary, hint: config.hint, cardClass: config.spokenOutput ? "spoken-output" : "", cardBody };
  }

  function renderPracticeStep() { setShell(renderRescueStep(window.PracticeEngine.getCurrentStep())); }

  function renderRescueResult(result) {
    const resolved = readableWeakChunks(result.resolvedWeakChunks);
    // light_review 与 rescue_pack 区分：文案统一为“轻复习”，不显示“强化”
    const isLightReview = result.type === "light_review" || (result.practiceId && String(result.practiceId).startsWith("light_review_"));
    if (isLightReview) {
      return { title: "\u8f7b\u590d\u4e60\u7ed3\u679c", subtitle: "\u8f7b\u590d\u4e60\u7ec3\u4e60 \u00b7 \u53cd\u9988\u7ed3\u7b97", progress: 100, energy: 3, primary: "\u56de\u5230\u7ec3\u4e60", hint: "\u8f7b\u590d\u4e60\u5b8c\u6210\u540e\u56de\u5230\u7ec3\u4e60\u9875", cardClass: result.status === "passed" ? "passed" : "failed", cardBody: `<div class="ls-card-sentence">${result.status === "passed" ? "\u4eca\u65e5\u8f7b\u590d\u4e60\u5b8c\u6210" : "\u8fd8\u9700\u8981\u518d\u7ec3\u4e00\u6b21"}</div><div class="ls-card-trans">\u5df2\u590d\u4e60\uff1a${resolved.join("\u3001") || "\u6682\u65e0"}</div>` };
    }
    return { title: "\u5f3a\u5316\u7ed3\u679c", subtitle: "\u5f3a\u5316\u7ec3\u4e60 \u00b7 \u53cd\u9988\u7ed3\u7b97", progress: 100, energy: 3, primary: "\u67e5\u770b\u4e0b\u4e00\u6b65", hint: "\u5f3a\u5316\u5b8c\u6210\u540e\u56de\u5230\u9636\u6bb5\u5f15\u64ce", cardClass: "passed", cardBody: `<div class="ls-card-sentence">${["passed", "reinforced"].includes(result.status) ? "\u4eca\u65e5\u5f3a\u5316\u5b8c\u6210" : "\u8fd8\u9700\u8981\u518d\u7ec3\u4e00\u6b21"}</div><div class="ls-card-trans">\u5df2\u5f3a\u5316\uff1a${resolved.join("\u3001") || "\u6682\u65e0"}</div>` };
  }

  function renderPracticeResult(result) {
    setShell(renderRescueResult(result));
  }

  function openMvpCourse(lessonId) { mvpMode = "course"; practiceResultPending = null; courseResultPending = null; hintPending = false; window.CourseEngine.startLesson(lessonId || "pre-a1-001"); switchPage("lesson"); renderCourseStep(); }
  function openMvpPractice(task) { mvpMode = "practice"; practiceResultPending = null; courseResultPending = null; hintPending = false; window.PracticeEngine.startPractice(task || "rescue_pack_pre_a1_001_im"); switchPage("lesson"); renderPracticeStep(); }
  function enterMvpRecommendation() {
    const learningState = window.LearningState?.getLearningState?.() || {};
    const recommendation = window.StageEngine?.recommendFromLearningState?.(learningState)
      || window.StageEngine?.getNextRecommendation?.(learningState)
      || window.StageEngine?.recommendNext?.();
    if (recommendation.type === "practice") { openMvpPractice(recommendation.task || recommendation.taskId || recommendation.practiceId); return; }
    openMvpCourse(recommendation.lessonId || "pre-a1-001");
  }
  function activeName() { return document.querySelector(".page-lesson-detail .mvp-shell-chip.active")?.dataset.mvpName; }
  function activeChoice() { return document.querySelector(".page-lesson-detail .mvp-shell-chip.active[data-mvp-choice]")?.dataset.mvpChoice; }
  function textInputValue() { return document.getElementById("mvpTextInput")?.value || ""; }

  function submitCourseStep() {
    const step = window.CourseEngine.getCurrentStep();
    if (step.placeholder) { mvpMode = null; lessonPage()?.removeAttribute("data-mvp-active"); switchPage("home"); return; }
    if (step.id === "settlement") {
      // Result 页面已在 scene_output 提交时生成并写入状态；这里只做导航
      const result = courseResultPending;
      courseResultPending = null;
      if (result && result.completionStatus === "failed") { openMvpCourse("pre-a1-001"); return; }
      enterMvpRecommendation();
      return;
    }
    window.CourseEngine.submitStep(step.id, { name: activeName(), userInputText: textInputValue(), usedHint: hintPending });
    hintPending = false;
    // scene_output 是最后一个输入步：提交后立即 complete() 并写入状态，
    // 这样 Result 页面出现时 weakChunks / pendingRescuePacks / completedLessons 已就绪
    if (step.id === "scene_output") {
      const result = window.CourseEngine.complete();
      const ls = window.LearningState;
      if (ls && typeof ls.applyCourseResult === "function" && result && result.statePatch) {
        ls.applyCourseResult(result);
      } else {
        ls?.recordLessonResult?.(result);
      }
      window.ReinforcementEngine.handleCourseResult(result);
      window.StageEngine.handleCourseResult(result);
      courseResultPending = result;
    }
    window.CourseEngine.advance();
    renderCourseStep();
  }

  function submitPracticeStep() {
    if (practiceResultPending) {
      // light_review 完成后回到练习页（推荐会在 onEnter 中刷新），rescue_pack 走原 enterMvpRecommendation
      const wasLightReview = practiceResultPending.type === "light_review" || (practiceResultPending.practiceId && String(practiceResultPending.practiceId).startsWith("light_review_"));
      practiceResultPending = null;
      if (wasLightReview) {
        mvpMode = null;
        lessonPage()?.removeAttribute("data-mvp-active");
        switchPage("practice");
        return;
      }
      enterMvpRecommendation();
      return;
    }
    const step = window.PracticeEngine.getCurrentStep();
    const isChoiceStep = step.id === "select_meaning" || step.id === "fill_like" || step.id === "fill_want" || step.id === "fill_thank" || step.id === "lr_recall";
    const taskId = step.task?.id || step.task?.taskId;
    const practiceUi = rescueUi(taskId);
    const practiceConfig = practiceUi.steps[step.id] || practiceUi.steps.combined_output;
    const payload = isChoiceStep
      ? { choice: activeChoice() }
      : { name: activeName(), userInputText: practiceConfig.spokenOutput ? practiceConfig.spokenAnswer : textInputValue() };
    window.PracticeEngine.submitStep(step.id, payload);
    // lr_output 是 light_review 的最后一步；combined_output 是 rescue_pack 的最后一步
    if (step.id === "combined_output" || step.id === "lr_output") {
      const result = window.PracticeEngine.complete();
      const isLightReview = result.type === "light_review" || (result.practiceId && String(result.practiceId).startsWith("light_review_"));
      if (isLightReview) {
        // light_review：调用 resolveWeakChunk 清理 weakChunk（不走 completeRescuePack）
        window.ReinforcementEngine.resolveTask(result.practiceId, result);
        window.StageEngine.handlePracticeResult?.(result);
        window.LearningState?.resolveWeakChunk?.(result.chunkId || (result.targetChunkIds && result.targetChunkIds[0]));
        practiceResultPending = result;
        renderPracticeResult(result);
        return;
      }
      // rescue_pack 原路径
      window.ReinforcementEngine.resolveTask(result.practiceId, result);
      window.StageEngine.handlePracticeResult(result);
      window.LearningState?.completeRescuePack?.(result.practiceId);
      practiceResultPending = result;
      renderPracticeResult(result);
      return;
    }
    window.PracticeEngine.advance();
    renderPracticeStep();
  }

  document.addEventListener("click", (event) => { const entry = event.target.closest("[data-mvp-entry]"); if (!entry) return; event.preventDefault(); event.stopPropagation(); enterMvpRecommendation(); }, true);
  document.addEventListener("click", (event) => {
    if (!mvpMode || !event.target.closest(".page-lesson-detail")) return;
    const close = event.target.closest(".ls-close");
    if (close) { event.preventDefault(); event.stopPropagation(); mvpMode = null; lessonPage()?.removeAttribute("data-mvp-active"); switchPage("home"); return; }
    const fill = event.target.closest("[data-mvp-fill]");
    if (fill) { event.preventDefault(); event.stopPropagation(); const input = document.getElementById("mvpTextInput"); if (input) input.value = fill.dataset.mvpFill || ""; return; }
    const nameButton = event.target.closest("[data-mvp-name]");
    if (nameButton) { event.preventDefault(); event.stopPropagation(); nameButton.parentElement?.querySelectorAll(".mvp-shell-chip").forEach((button) => button.classList.remove("active")); nameButton.classList.add("active"); const substitutionSentence = document.querySelector("[data-mvp-substitution-sentence]"); if (substitutionSentence) substitutionSentence.textContent = `Hello, I'm ${nameButton.dataset.mvpName}.`; return; }
    const choiceButton = event.target.closest("[data-mvp-choice]");
    if (choiceButton) { event.preventDefault(); event.stopPropagation(); choiceButton.parentElement?.querySelectorAll(".mvp-shell-chip").forEach((button) => button.classList.remove("active")); choiceButton.classList.add("active"); return; }
    const actionButton = event.target.closest(".ls-act-btn");
    if (actionButton) {
      event.preventDefault();
      event.stopPropagation();
      actionButton.classList.add("active");
      setTimeout(() => actionButton.classList.remove("active"), 260);
      if (actionButton.classList.contains("ls-follow")) {
        hintPending = true;
        const spokenHint = document.querySelector(".page-lesson-detail [data-mvp-spoken-hint]");
        if (spokenHint) {
          const shouldShow = spokenHint.hidden;
          spokenHint.hidden = !shouldShow;
          if (practiceHintTimer) clearTimeout(practiceHintTimer);
          if (shouldShow) {
            practiceHintTimer = setTimeout(() => {
              spokenHint.hidden = true;
              practiceHintTimer = null;
            }, 1800);
          }
          return;
        }
        const input = document.getElementById("mvpTextInput");
        if (input && !input.value) input.value = "Hello, I'm Zhang";
      }
      return;
    }
    const primary = event.target.closest(".ls-mic[data-mvp-primary]");
    if (primary) { event.preventDefault(); event.stopPropagation(); if (mvpMode === "course") submitCourseStep(); if (mvpMode === "practice") submitPracticeStep(); }
  }, true);


  const legacyLessonHook = pageHooks.lesson || {};
  pageHooks.lesson = {
    ...legacyLessonHook,
    onEnter() {
      if (mvpMode === "course") {
        renderCourseStep();
        return;
      }
      if (mvpMode === "practice") {
        renderPracticeStep();
        return;
      }
      legacyLessonHook.onEnter?.();
    }
  };

  window.MvpLearningLoop = { enterMvpRecommendation, openMvpCourse, openMvpPractice };
})();

/* ══════════════════════════════════════════
   Lesson Session Shell v1
   课程会话外壳：使用 Seven-Step Lesson Runner 展示 7 步流程
   只做 shell，不写入 LearningState / UserData / Growth
   ══════════════════════════════════════════ */
var lessonCompletionObserver = null;
function disconnectLessonCompletionObserver() {
  if (lessonCompletionObserver) {
    try { lessonCompletionObserver.disconnect(); } catch (e) {}
    lessonCompletionObserver = null;
  }
}
function showLessonSessionShell(lessonId) {
  var shell = window.LessonSessionShell;
  if (!shell) {
    console.warn("LessonSessionShell not loaded");
    return;
  }
  var effectiveLessonId = lessonId || "pre-a1-001";
  /* 同一课程 overlay 仍存在且 Ledger session 匹配：只 markInteraction，不新建 session */
  var existingOverlay = document.querySelector(".lesson-session-overlay");
  if (existingOverlay) {
    try {
      var ledger0 = window.LearningActivityLedger;
      var current0 = ledger0 && typeof ledger0.getCurrentSession === "function" ? ledger0.getCurrentSession() : null;
      if (current0 && current0.type === "lesson" && current0.targetId === effectiveLessonId) {
        if (ledger0 && typeof ledger0.markInteraction === "function") {
          ledger0.markInteraction();
        }
        return;
      }
    } catch (e) {}
  }
  /* 销毁已有外壳 */
  try { shell.destroyLessonSessionShell(); } catch (e) {}
  /* 清理旧 Observer，确保同一时间只有一个有效 Observer */
  disconnectLessonCompletionObserver();

  /* 创建全屏覆盖容器 */
  var overlay = document.createElement("div");
  overlay.className = "lesson-session-overlay";
  overlay.setAttribute("aria-label", "课程会话");
  var screen = document.querySelector(".screen");
  if (screen) {
    screen.appendChild(overlay);
  } else {
    document.body.appendChild(overlay);
  }

  /* 进入课程 shell 时启动 Ledger session，记录真实学习时间 */
  try {
    var ledger = window.LearningActivityLedger;
    if (ledger && typeof ledger.startActivity === "function") {
      ledger.startActivity({
        type: "lesson",
        targetId: lessonId || "pre-a1-001",
        sourceLessonId: lessonId || "pre-a1-001"
      });
    }
  } catch (e) {}

  shell.renderLessonSessionShell(overlay, {
    lessonId: lessonId || "pre-a1-001",
    onExit: function () {
      disconnectLessonCompletionObserver();
      /* 退出课程 shell 时停止 Ledger session（未完成） */
      try {
        var ledger = window.LearningActivityLedger;
        if (ledger && typeof ledger.stopActivity === "function") {
          ledger.stopActivity({ completed: false });
        }
      } catch (e) {}
      try { shell.destroyLessonSessionShell(); } catch (e) {}
      if (overlay.parentNode) overlay.parentNode.removeChild(overlay);
      try { switchPage("home"); } catch (e) {}
    },
    onComplete: function () {
      disconnectLessonCompletionObserver();
      /* 课程完成：停止 Ledger session 时标记 completed: true
       * 完成事件由 handleLessonCompletedForHome 统一调用 recordCompletion，此处只标记 session 完成 */
      try {
        var ledger = window.LearningActivityLedger;
        if (ledger && typeof ledger.stopActivity === "function") {
          ledger.stopActivity({ completed: true });
        }
      } catch (e) {}
      /* 第 7 步完成：显示占位反馈后返回首页 */
      try { shell.destroyLessonSessionShell(); } catch (e) {}
      if (overlay.parentNode) overlay.parentNode.removeChild(overlay);
      try { switchPage("home"); } catch (e) {}
    },
  });

  /* 返回按钮（顶部 topbar 的返回）由 shell 内部处理步骤回退；
   * 这里提供长按 / 键盘 ESC 退出整个会话的兜底 */
  overlay.addEventListener("keydown", function (e) {
    if (e.key === "Escape") {
      disconnectLessonCompletionObserver();
      try { shell.destroyLessonSessionShell(); } catch (err) {}
      if (overlay.parentNode) overlay.parentNode.removeChild(overlay);
    }
  });

  /* ── 课程完成页统一增强 ──
   * 监听完成视图出现，保持课程推进为主线。
   * 薄弱点只作为后台学习证据记录，由练习页承接后续巩固。 */
  try {
    disconnectLessonCompletionObserver();
    lessonCompletionObserver = new MutationObserver(function (mutations) {
      for (var i = 0; i < mutations.length; i++) {
        var added = mutations[i].addedNodes;
        for (var j = 0; j < added.length; j++) {
          var node = added[j];
          if (node && node.nodeType === 1) {
            var completedEl = node.classList && node.classList.contains("lesson-session--completed")
              ? node
              : node.querySelector && node.querySelector(".lesson-session--completed");
            if (completedEl) {
              /* 增强完成后立即 disconnect，Observer 任务结束 */
              setTimeout(function () {
                if (augmentLessonCompletionView(completedEl, lessonId)) {
                  disconnectLessonCompletionObserver();
                }
              }, 50);
              return;
            }
          }
        }
      }
    });
    lessonCompletionObserver.observe(overlay, { childList: true, subtree: true });
  } catch (e) {}
}

/* ── 课程完成页统一增强 ── */
function augmentLessonCompletionView(completedEl, lessonId) {
  try {
    if (completedEl && completedEl.getAttribute("data-finalization-v1") === "1") return true;
    var ls = window.LearningState?.getLearningState?.() || {};

    /* 完成页不承接强化入口，只轻提示已记录待巩固内容 */
    var pendingRescuePacks = Array.isArray(ls.pendingRescuePacks) ? ls.pendingRescuePacks : [];
    var lessonRescuePacks = pendingRescuePacks.filter(function (rp) {
      return rp && rp.sourceLessonId === lessonId;
    });
    var weakChunks = Array.isArray(ls.weakChunks) ? ls.weakChunks : [];
    var hasPracticeFollowup = lessonRescuePacks.length > 0 || weakChunks.length > 0;

    /* 查找已存在的按钮容器 */
    var actionsEl = completedEl.querySelector(".lesson-session__actions");
    if (!actionsEl) return false;

    /* 避免重复增强 */
    if (actionsEl.getAttribute("data-stage-augmented") === "1" || completedEl.getAttribute("data-stage-augmented") === "1") return true;
    actionsEl.setAttribute("data-stage-augmented", "1");
    completedEl.setAttribute("data-stage-augmented", "1");

    var primaryBtn = actionsEl.querySelector(".lesson-session__primary-button");
    if (!primaryBtn) return false;

    /* 注入内联样式（styles.css 不允许修改） */
    if (!document.getElementById("stage-completion-augment-style")) {
      var styleEl = document.createElement("style");
      styleEl.id = "stage-completion-augment-style";
      styleEl.textContent = [
        ".lesson-session__secondary-button {",
        "  width: 100%; min-height: 48px; margin-top: 10px; padding: 0 20px;",
        "  border: 1px solid rgba(var(--border-rgb, 200,200,200), 0.6);",
        "  border-radius: var(--rounded-md, 12px);",
        "  background: transparent; color: var(--clay, #6b6357);",
        "  font-size: 15px; font-weight: 550; cursor: pointer;",
        "  transition: background 0.15s ease;",
        "}",
        ".lesson-session__secondary-button:hover { background: rgba(var(--paper-rgb, 250,247,242), 0.5); }",
        ".lesson-session--completed .lesson-session__actions {",
        "  padding-bottom: calc(28px + env(safe-area-inset-bottom, 0px)) !important;",
        "  gap: 12px !important;",
        "}",
        ".lesson-session--completed .lesson-session__completed {",
        "  padding-bottom: 28px !important;",
        "}",
        ".lesson-session--completed .lesson-session__completion-summary {",
        "  margin-top: 16px !important;",
        "}",
        ".lesson-session__reinforce-reason {",
        "  margin-top: 12px; padding: 10px 14px;",
        "  border-radius: var(--rounded-sm, 8px);",
        "  background: rgba(var(--wheat-rgb, 233,200,150), 0.18);",
        "  color: var(--clay, #6b6357); font-size: 13px; line-height: 20px;",
        "  text-align: center;",
        "}",
      ].join("\n");
      document.head.appendChild(styleEl);
    }

    primaryBtn.textContent = "完成今天学习";
    primaryBtn.setAttribute("aria-label", "完成今天学习");

    var secondaryA = document.createElement("button");
    secondaryA.type = "button";
    secondaryA.className = "lesson-session__secondary-button";
    secondaryA.textContent = "继续下一课";
    secondaryA.addEventListener("click", function () {
      try {
        var shell = window.LessonSessionShell;
        if (shell) shell.destroyLessonSessionShell();
        var overlay = document.querySelector(".lesson-session-overlay");
        if (overlay && overlay.parentNode) overlay.parentNode.removeChild(overlay);
        var nextLessonId = findNextLessonId(lessonId);
        if (nextLessonId) {
          showLessonSessionShell(nextLessonId);
        } else {
          switchPage("home");
        }
      } catch (e) {}
    });
    actionsEl.appendChild(secondaryA);

    if (hasPracticeFollowup) {
      var reasonEl = document.createElement("div");
      reasonEl.className = "lesson-session__reinforce-reason";
      reasonEl.textContent = "已记录需要巩固的内容，将在练习中为你安排。";
      var cardEl = completedEl.querySelector(".lesson-session__card");
      if (cardEl) cardEl.appendChild(reasonEl);
    }
    return true;
  } catch (e) {
    return false;
  }
}

function isListeningRecommendation(rec) {
  if (!rec) return false;
  const ids = [
    rec.type,
    rec.targetType,
    rec.suggestedPracticeType,
    rec.targetId,
    rec.relatedChunkId,
    rec.chunkId,
    rec.taskId
  ].map((value) => String(value || ""));
  const copy = [rec.title, rec.reason, rec.subtitle].map((value) => String(value || "")).join(" ");
  return ids.some((value) => value === "listening" || value.startsWith("listening:"))
    || /listening|\u542c\u8fa8|\u542c\u529b/.test(copy);
}

/* ── 查找下一课 ID ── */
function findNextLessonId(currentLessonId) {
  try {
    var shellNext = window.LessonSessionShell?.resolveNextLesson?.(currentLessonId);
    if (shellNext && shellNext.lessonId && shellNext.lessonId !== currentLessonId) return shellNext.lessonId;
    var ls = window.LearningState?.getLearningState?.() || {};
    var lessonResults = ls.lessonResults || {};
    var result = lessonResults[currentLessonId];
    if (result && result.nextLessonId && result.nextLessonId !== currentLessonId) return result.nextLessonId;
    /* 回退：从 MvpLearningData 查找 */
    var lesson = window.MvpLearningData?.getLesson?.(currentLessonId);
    if (lesson && lesson.nextLessonId && lesson.nextLessonId !== currentLessonId) return lesson.nextLessonId;
    return null;
  } catch (e) {
    return null;
  }
}

/* Lesson Session Shell 入口：首页"继续学习"按钮 */
document.addEventListener("click", function (event) {
  var entry = event.target.closest("[data-lesson-session]");
  if (!entry) return;
  event.preventDefault();
  event.stopPropagation();
  showLessonSessionShell(entry.getAttribute("data-lesson-session") || "pre-a1-001");
}, true);

/* ════════════════════════════════════════════════════════════
   ── Pre-A1 阶段挑战入口（Stage Challenge Entry）──
   处理首页 CTA 的阶段挑战相关动作
   ════════════════════════════════════════════════════════════ */
document.addEventListener("click", function (event) {
  var cta = event.target.closest(".hero-cta");
  if (!cta) return;
  var target = cta.dataset.target || "";
  // 只处理阶段挑战相关的新动作
  if (!["stage_challenge", "advance_stage", "a1_summary", "stage_progress"].includes(target)) return;
  event.preventDefault();
  event.stopPropagation();

  if (target === "stage_challenge") {
    openStageChallenge();
  } else if (target === "advance_stage") {
    executeStageAdvancement();
  } else if (target === "a1_summary") {
    switchPage("profile");
  } else if (target === "stage_progress") {
    switchPage("practice");
  }
}, true);

/* ── 打开阶段挑战 ── */
function openStageChallenge() {
  var challengeApi = window.StageChallengeContent;
  if (!challengeApi) {
    console.warn("StageChallengeContent not available");
    return;
  }

  // 检查是否有进行中的挑战
  var learningState = window.LearningState?.getLearningState?.() || {};
  if (learningState.challengeInProgress) {
    // 恢复进行中挑战
    renderStageChallengeUI(learningState.challengeInProgress);
    return;
  }

  // 检查挑战准备条件
  var abilityGrowth = window.RuntimeProgressSummary?.getAbilityGrowth?.() || {};
  var readiness = window.StageEngine?.canEnterStageChallenge?.(learningState, abilityGrowth);
  if (readiness && !readiness.canEnter) {
    showStageChallengeBlocked(readiness);
    return;
  }

  // 显示挑战开始页
  showStageChallengeIntro();
}

/* ── 显示挑战开始页 ── */
function showStageChallengeIntro() {
  var intro = window.StageChallengeContent?.getChallengeIntro?.();
  if (!intro) return;

  var overlay = document.createElement("div");
  overlay.id = "stageChallengeOverlay";
  overlay.style.cssText = "position:fixed;top:0;left:0;right:0;bottom:0;background:rgba(0,0,0,0.6);z-index:9999;display:flex;align-items:center;justify-content:center;padding:20px;";

  var card = document.createElement("div");
  card.style.cssText = "background:#fff;border-radius:16px;padding:28px;max-width:420px;width:100%;max-height:80vh;overflow-y:auto;box-shadow:0 8px 32px rgba(0,0,0,0.2);";

  card.innerHTML = `
    <h2 style="margin:0 0 12px;font-size:20px;color:#1a1a1a;">${intro.title}</h2>
    <p style="margin:0 0 16px;color:#666;font-size:14px;">${intro.purpose}</p>
    <div style="background:#f5f7fa;border-radius:12px;padding:16px;margin-bottom:16px;">
      <div style="display:flex;justify-content:space-between;margin-bottom:8px;font-size:13px;color:#666;"><span>预计时间</span><span>${intro.estimatedMinutes}</span></div>
      <div style="display:flex;justify-content:space-between;margin-bottom:8px;font-size:13px;color:#666;"><span>题量</span><span>${intro.totalQuestions} 题</span></div>
      <div style="display:flex;justify-content:space-between;margin-bottom:8px;font-size:13px;color:#666;"><span>总分</span><span>${intro.totalScore} 分</span></div>
      <div style="display:flex;justify-content:space-between;font-size:13px;color:#666;"><span>通过线</span><span>${intro.passScore} 分</span></div>
    </div>
    <div style="margin-bottom:16px;">
      <p style="margin:0 0 8px;font-size:13px;color:#999;">通过条件：</p>
      <ul style="margin:0;padding-left:20px;font-size:13px;color:#666;">
        ${intro.scoringRules.map(r => `<li style="margin-bottom:4px;">${r}</li>`).join("")}
      </ul>
    </div>
    <p style="margin:0 0 16px;font-size:12px;color:#999;">${intro.pronunciationNote}</p>
    <div style="margin-bottom:16px;padding:12px;background:#fff8e1;border-radius:8px;font-size:12px;color:#795548;">
      ✓ 可以中途退出<br>✓ 失败不会清空进度<br>✓ 可以再次挑战
    </div>
    <div style="display:flex;gap:12px;">
      <button id="startChallengeBtn" style="flex:1;padding:12px;background:#4f46e5;color:#fff;border:none;border-radius:8px;font-size:15px;cursor:pointer;">开始挑战</button>
      <button id="cancelChallengeBtn" style="padding:12px 20px;background:#f5f5f5;color:#666;border:none;border-radius:8px;font-size:15px;cursor:pointer;">取消</button>
    </div>
  `;

  overlay.appendChild(card);
  document.body.appendChild(overlay);

  document.getElementById("startChallengeBtn")?.addEventListener("click", function () {
    overlay.remove();
    startStageChallenge();
  });
  document.getElementById("cancelChallengeBtn")?.addEventListener("click", function () {
    overlay.remove();
  });
}

/* ── 显示挑战被阻止 ── */
function showStageChallengeBlocked(readiness) {
  var overlay = document.createElement("div");
  overlay.style.cssText = "position:fixed;top:0;left:0;right:0;bottom:0;background:rgba(0,0,0,0.6);z-index:9999;display:flex;align-items:center;justify-content:center;padding:20px;";
  var card = document.createElement("div");
  card.style.cssText = "background:#fff;border-radius:16px;padding:28px;max-width:380px;width:100%;";
  card.innerHTML = `
    <h3 style="margin:0 0 12px;font-size:18px;">暂不能开始挑战</h3>
    <ul style="margin:0 0 16px;padding-left:20px;font-size:14px;color:#666;">
      ${readiness.blockingReasons.map(r => `<li style="margin-bottom:6px;">${r.message}</li>`).join("")}
    </ul>
    <button id="closeBlockedBtn" style="width:100%;padding:12px;background:#4f46e5;color:#fff;border:none;border-radius:8px;font-size:15px;cursor:pointer;">知道了</button>
  `;
  overlay.appendChild(card);
  document.body.appendChild(overlay);
  document.getElementById("closeBlockedBtn")?.addEventListener("click", function () { overlay.remove(); });
}

/* ── 开始阶段挑战：初始化挑战状态 ── */
function startStageChallenge() {
  var challengeData = window.StageChallengeContent?.getChallengeQuestions?.();
  if (!challengeData) return;

  var attemptId = "challenge-" + Date.now() + "-" + Math.floor(Math.random() * 100000);
  var challengeState = {
    attemptId: attemptId,
    stage: "Pre-A1",
    startedAt: new Date().toISOString(),
    questions: challengeData.questions,
    pronunciationDemo: challengeData.pronunciationDemo,
    totalQuestions: challengeData.totalQuestions,
    totalScore: challengeData.totalScore,
    passScore: challengeData.passScore,
    currentQuestionIndex: 0,
    answers: {},
    completedQuestions: 0
  };

  // 保存进行中快照
  window.LearningState?.setChallengeInProgress?.(challengeState);
  renderStageChallengeUI(challengeState);
}

/* ── 渲染阶段挑战 UI ── */
function renderStageChallengeUI(challengeState) {
  // 移除已有 overlay
  document.getElementById("stageChallengeQuizOverlay")?.remove();

  var overlay = document.createElement("div");
  overlay.id = "stageChallengeQuizOverlay";
  overlay.style.cssText = "position:fixed;top:0;left:0;right:0;bottom:0;background:rgba(0,0,0,0.7);z-index:9999;display:flex;align-items:center;justify-content:center;padding:16px;";

  var card = document.createElement("div");
  card.style.cssText = "background:#fff;border-radius:16px;padding:24px;max-width:480px;width:100%;max-height:85vh;overflow-y:auto;";

  var idx = challengeState.currentQuestionIndex || 0;
  var total = challengeState.totalQuestions || challengeState.questions.length;
  var q = challengeState.questions[idx];

  if (!q) {
    // 所有题目完成，提交评分
    overlay.remove();
    submitStageChallenge(challengeState);
    return;
  }

  var progressPercent = Math.round((idx / total) * 100);

  card.innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:16px;">
      <span style="font-size:13px;color:#999;">Pre-A1 阶段挑战</span>
      <span style="font-size:13px;color:#666;">${idx + 1} / ${total}</span>
    </div>
    <div style="background:#f0f0f0;border-radius:4px;height:4px;margin-bottom:20px;">
      <div style="background:#4f46e5;height:4px;border-radius:4px;width:${progressPercent}%;"></div>
    </div>
    <div style="margin-bottom:8px;">
      <span style="font-size:12px;color:#999;padding:2px 8px;background:#f5f7fa;border-radius:4px;">${getDimensionLabel(q.dimension)}</span>
    </div>
    <h3 style="margin:0 0 20px;font-size:17px;color:#1a1a1a;line-height:1.5;">${q.question}</h3>
    <div id="challengeOptions" style="display:flex;flex-direction:column;gap:10px;margin-bottom:20px;">
      ${q.options.map((opt, i) => `
        <button class="challenge-option" data-index="${i}" style="padding:14px 16px;text-align:left;background:#f9fafb;border:2px solid #e5e7eb;border-radius:10px;font-size:15px;color:#374151;cursor:pointer;transition:all 0.2s;">
          ${opt}
        </button>
      `).join("")}
    </div>
    <div style="display:flex;gap:12px;">
      <button id="challengeExitBtn" style="padding:10px 16px;background:#f5f5f5;color:#666;border:none;border-radius:8px;font-size:14px;cursor:pointer;">退出</button>
      <button id="challengeNextBtn" style="flex:1;padding:10px;background:#4f46e5;color:#fff;border:none;border-radius:8px;font-size:14px;cursor:pointer;" disabled>下一题</button>
    </div>
  `;

  overlay.appendChild(card);
  document.body.appendChild(overlay);

  var selectedIndex = null;
  var options = card.querySelectorAll(".challenge-option");
  options.forEach(function (btn) {
    btn.addEventListener("click", function () {
      options.forEach(function (b) { b.style.background = "#f9fafb"; b.style.borderColor = "#e5e7eb"; });
      btn.style.background = "#eef2ff";
      btn.style.borderColor = "#4f46e5";
      selectedIndex = parseInt(btn.dataset.index, 10);
      var nextBtn = document.getElementById("challengeNextBtn");
      if (nextBtn) nextBtn.disabled = false;
    });
  });

  document.getElementById("challengeNextBtn")?.addEventListener("click", function () {
    if (selectedIndex === null) return;
    challengeState.answers[q.id] = selectedIndex;
    challengeState.currentQuestionIndex = idx + 1;
    challengeState.completedQuestions = idx + 1;
    // 保存进度
    window.LearningState?.setChallengeInProgress?.(challengeState);
    overlay.remove();
    renderStageChallengeUI(challengeState);
  });

  document.getElementById("challengeExitBtn")?.addEventListener("click", function () {
    // 退出但保留进行中快照，下次可继续
    overlay.remove();
  });
}

/* ── 维度标签 ── */
function getDimensionLabel(dimension) {
  var labels = {
    vocabulary: "词汇理解",
    grammar: "基础语法",
    comprehension: "理解与表达"
  };
  return labels[dimension] || dimension;
}

/* ── 提交挑战评分 ── */
function submitStageChallenge(challengeState) {
  var result = window.StageChallengeContent?.scoreChallenge?.(challengeState.answers);
  if (!result) return;

  // 持久化挑战结果
  var attempt = {
    attemptId: challengeState.attemptId,
    stage: challengeState.stage,
    startedAt: challengeState.startedAt,
    completedAt: new Date().toISOString(),
    score: result.score,
    passed: result.passed,
    dimensionScores: result.dimensionScores,
    weakDimensions: result.weakDimensions,
    weakItems: result.weakItems,
    totalQuestions: result.totalQuestions,
    correctCount: result.correctCount
  };

  window.LearningState?.recordChallengeAttempt?.(attempt);

  // 如果通过，自动执行阶段切换准备
  if (result.passed) {
    // 不自动切换，让用户点击"进入 A1"按钮
  }

  // 清理进行中快照
  window.LearningState?.clearChallengeInProgress?.();

  // 显示结果页
  showStageChallengeResult(result, challengeState);
}

/* ── 显示挑战结果页 ── */
function showStageChallengeResult(result, challengeState) {
  var overlay = document.createElement("div");
  overlay.id = "stageChallengeResultOverlay";
  overlay.style.cssText = "position:fixed;top:0;left:0;right:0;bottom:0;background:rgba(0,0,0,0.7);z-index:9999;display:flex;align-items:center;justify-content:center;padding:20px;";

  var card = document.createElement("div");
  card.style.cssText = "background:#fff;border-radius:16px;padding:28px;max-width:440px;width:100%;max-height:85vh;overflow-y:auto;";

  var passColor = result.passed ? "#10b981" : "#ef4444";
  var passText = result.passed ? "挑战通过" : "挑战未通过";
  var passIcon = result.passed ? "✓" : "✗";

  var dimensionHtml = Object.keys(result.dimensionScores).map(function (key) {
    var d = result.dimensionScores[key];
    var dimLabel = getDimensionLabel(key);
    var ratio = Math.round(d.ratio * 100);
    var statusColor = d.passed ? "#10b981" : "#ef4444";
    return `
      <div style="display:flex;justify-content:space-between;align-items:center;padding:8px 0;border-bottom:1px solid #f0f0f0;">
        <span style="font-size:14px;color:#666;">${dimLabel}</span>
        <span style="font-size:14px;color:${statusColor};font-weight:500;">${d.score}/${d.max}（${ratio}%）</span>
      </div>
    `;
  }).join("");

  var weakItemsHtml = result.weakItems.length > 0
    ? `
      <div style="margin-top:16px;">
        <p style="margin:0 0 8px;font-size:13px;color:#999;">需要巩固的内容：</p>
        <ul style="margin:0;padding-left:20px;font-size:13px;color:#666;">
          ${result.weakItems.map(w => `<li style="margin-bottom:4px;">${w.explanation}</li>`).join("")}
        </ul>
      </div>
    `
    : "";

  var primaryBtn = result.passed
    ? `<button id="advanceStageBtn" style="flex:1;padding:14px;background:#10b981;color:#fff;border:none;border-radius:8px;font-size:15px;cursor:pointer;">进入 A1</button>`
    : `<button id="restartChallengeBtn" style="flex:1;padding:14px;background:#10b981;color:#fff;border:none;border-radius:8px;font-size:15px;cursor:pointer;">重新挑战</button>`;

  var secondaryBtn = result.passed
    ? ""
    : `<button id="viewPracticeAdviceBtn" style="padding:14px 20px;background:#f5f5f5;color:#666;border:none;border-radius:8px;font-size:15px;cursor:pointer;">查看练习建议</button>`;

  card.innerHTML = `
    <div style="text-align:center;margin-bottom:20px;">
      <div style="width:64px;height:64px;border-radius:50%;background:${passColor};color:#fff;display:flex;align-items:center;justify-content:center;font-size:32px;margin:0 auto 12px;">${passIcon}</div>
      <h2 style="margin:0 0 4px;font-size:20px;color:#1a1a1a;">${passText}</h2>
      <p style="margin:0;font-size:14px;color:#999;">总分 ${result.score} / ${result.maxScore} · 正确 ${result.correctCount} / ${result.totalQuestions}</p>
    </div>
    <div style="margin-bottom:16px;">
      ${dimensionHtml}
    </div>
    ${weakItemsHtml}
    <p style="margin:16px 0;font-size:12px;color:#999;text-align:center;">发音部分为体验项，不计入评分</p>
    <div style="display:flex;gap:12px;">
      ${primaryBtn}
      ${secondaryBtn}
      <button id="backHomeBtn" style="padding:14px 20px;background:#f5f5f5;color:#666;border:none;border-radius:8px;font-size:15px;cursor:pointer;">返回首页</button>
    </div>
  `;

  overlay.appendChild(card);
  document.body.appendChild(overlay);

  if (result.passed) {
    document.getElementById("advanceStageBtn")?.addEventListener("click", function () {
      overlay.remove();
      executeStageAdvancement();
    });
  } else {
    document.getElementById("restartChallengeBtn")?.addEventListener("click", function () {
      overlay.remove();
      startStageChallenge();
    });
    document.getElementById("viewPracticeAdviceBtn")?.addEventListener("click", function () {
      overlay.remove();
      switchPage("practice");
    });
  }
  document.getElementById("backHomeBtn")?.addEventListener("click", function () {
    overlay.remove();
    switchPage("home");
  });
}

/* ── 执行阶段切换：Pre-A1 → A1 ── */
function executeStageAdvancement() {
  var learningState = window.LearningState?.getLearningState?.() || {};

  // 检查是否已切换
  if (learningState.stageAdvancedAt) {
    showStageAdvancedPage(learningState);
    return;
  }

  // 检查是否通过挑战
  if (!learningState.challengePassedAt) {
    return;
  }

  // 执行切换
  var nextStage = window.StageEngine?.NEXT_STAGE_ID || "A1";
  var result = window.LearningState?.advanceStage?.(nextStage);
  showStageAdvancedPage(window.LearningState?.getLearningState?.() || {});
}

/* ── 显示阶段切换成功页 ── */
function showStageAdvancedPage(learningState) {
  var hasA2Content = window.StageEngine?.hasNextStageContent?.() || false;
  var abilityGrowth = window.RuntimeProgressSummary?.getAbilityGrowth?.() || {};
  var stageProgress = window.StageEngine?.getStageProgress?.(learningState) || {};

  var overlay = document.createElement("div");
  overlay.style.cssText = "position:fixed;top:0;left:0;right:0;bottom:0;background:rgba(0,0,0,0.7);z-index:9999;display:flex;align-items:center;justify-content:center;padding:20px;";

  var card = document.createElement("div");
  card.style.cssText = "background:#fff;border-radius:16px;padding:28px;max-width:420px;width:100%;max-height:85vh;overflow-y:auto;text-align:center;";

  var primaryBtn = hasA2Content
    ? `<button id="startA2Btn" style="width:100%;padding:14px;background:#10b981;color:#fff;border:none;border-radius:8px;font-size:15px;cursor:pointer;margin-bottom:12px;">开始 A1 第一课</button>`
    : `<button id="viewSummaryBtn" style="width:100%;padding:14px;background:#4f46e5;color:#fff;border:none;border-radius:8px;font-size:15px;cursor:pointer;margin-bottom:12px;">查看 Pre-A1 成长总结</button>`;

  var boundaryNote = hasA2Content
    ? ""
    : `<div style="margin-top:16px;padding:16px;background:#fff8e1;border-radius:8px;font-size:13px;color:#795548;line-height:1.6;">A1 已解锁<br>A1 正式课程内容尚未接入当前原型</div>`;

  card.innerHTML = `
    <div style="width:72px;height:72px;border-radius:50%;background:#10b981;color:#fff;display:flex;align-items:center;justify-content:center;font-size:36px;margin:0 auto 16px;">✓</div>
    <h2 style="margin:0 0 8px;font-size:22px;color:#1a1a1a;">Pre-A1 阶段完成</h2>
    <p style="margin:0 0 20px;font-size:14px;color:#666;">你已经具备进入 A1 的基础</p>
    <div style="background:#f5f7fa;border-radius:12px;padding:16px;margin-bottom:20px;text-align:left;">
      <div style="display:flex;justify-content:space-between;margin-bottom:8px;font-size:14px;"><span style="color:#999;">完成课程</span><span style="color:#374151;">${stageProgress.completedLessonCount || 0} 节</span></div>
      <div style="display:flex;justify-content:space-between;margin-bottom:8px;font-size:14px;"><span style="color:#999;">能力成长值</span><span style="color:#374151;">${abilityGrowth.score || 0} / 1000</span></div>
      <div style="display:flex;justify-content:space-between;font-size:14px;"><span style="color:#999;">阶段挑战</span><span style="color:#10b981;">已通过</span></div>
    </div>
    ${boundaryNote}
    ${primaryBtn}
    <button id="advancedHomeBtn" style="width:100%;padding:12px;background:#f5f5f5;color:#666;border:none;border-radius:8px;font-size:14px;cursor:pointer;">返回首页</button>
  `;

  overlay.appendChild(card);
  document.body.appendChild(overlay);

  if (hasA2Content) {
    document.getElementById("startA2Btn")?.addEventListener("click", function () { overlay.remove(); switchPage("lesson"); });
  } else {
    document.getElementById("viewSummaryBtn")?.addEventListener("click", function () { overlay.remove(); switchPage("profile"); });
  }
  document.getElementById("advancedHomeBtn")?.addEventListener("click", function () {
    overlay.remove();
    integrateHomeLearningInformation();
    switchPage("home");
  });
}

/* Home Learning State v1：监听课程完成事件，更新首页 memory state
   修复：事件在 window 上派发，监听器也必须注册在 window 上。
   严格状态白名单（completed/success）、稳定幂等键优先级、延迟消费、
   隔离次要操作（recordActivity/integrateHome 独立 try/catch）。 */
var __processedLessonCompletions = new Set();

function handleLessonCompletedForHome(event) {
  try {
    /* 1. 校验事件 */
    var detail = (event && event.detail) || null;
    if (!detail) return;

    var completionResult = detail.completionResult;
    if (!completionResult || typeof completionResult !== "object") return;

    var finalization = completionResult.completionFinalization || {};
    var completionEvent = completionResult.event || {};

    /* 2. 严格校验完成状态：只接受 completed 或 success */
    var status = finalization.status || completionResult.status;
    if (status !== "completed" && status !== "success") return;

    /* 3. 解析 lessonId，缺失时不使用默认课程冒充完成 */
    var lessonId = completionEvent.lessonId || finalization.lessonId || completionResult.lessonId;
    if (!lessonId) return;

    /* 4. 解析稳定幂等键（按优先级查找），缺失稳定 token 时不处理 */
    var stableCompletionToken =
      detail.idempotencyKey
      || completionResult.idempotencyKey
      || completionEvent.idempotencyKey
      || finalization.idempotencyKey
      || finalization.finalizedAt
      || completionEvent.completedAt;
    if (!stableCompletionToken) return;
    var idempotencyKey = lessonId + "|" + stableCompletionToken;

    /* 5. 检查是否已经成功处理 */
    if (__processedLessonCompletions.has(idempotencyKey)) return;

    /* 6. 检查 HomeLearningState 是否可用 */
    var HomeLearningState = window.HomeLearningState;
    if (!HomeLearningState
        || typeof HomeLearningState.applyLessonCompletionToHomeState !== "function"
        || typeof HomeLearningState.getCurrentHomeLearningState !== "function") return;

    /* 7. 获取首页状态 */
    var state = HomeLearningState.getCurrentHomeLearningState();
    if (!state) return;

    /* 构造规范化 completionResult，保证 HomeLearningState 读到一致 lessonId 与 completedAt */
    var finalizedAt = finalization.finalizedAt || completionEvent.completedAt || "";
    var normalizedEvent = Object.assign({}, completionEvent, {
      lessonId: lessonId,
      completedAt: completionEvent.completedAt || finalizedAt,
    });
    var normalizedCompletionResult = Object.assign({}, completionResult, {
      event: normalizedEvent,
    });

    /* 8. 调用 applyLessonCompletionToHomeState */
    HomeLearningState.applyLessonCompletionToHomeState({
      state: state,
      completionResult: normalizedCompletionResult,
      speechSummary: detail.speechSummary || null,
    });

    /* 9-10. apply 成功后才将幂等键加入已处理集合 */
    __processedLessonCompletions.add(idempotencyKey);

    /* 11. 记录学习活动 - 独立 try/catch
     * LearningContextLinker.recordActivity 内部会桥接到 LearningActivityLedger.recordCompletion，
     * 传入 idempotencyKey 保证同一完成事件只计数一次。 */
    try {
      window.LearningContextLinker?.recordActivity?.("course_completed", {
        targetFeature: "lesson",
        targetId: lessonId,
        sourceLessonId: lessonId,
        idempotencyKey: idempotencyKey,
      });
    } catch (error) {
      console.warn("Lesson completion activity recording failed", error);
    }

    /* 12. 刷新首页 - 独立 try/catch */
    try {
      integrateHomeLearningInformation();
    } catch (error) {
      console.warn("Lesson completion home rendering failed", error);
    }
  } catch (error) {
    console.warn("Lesson completion home sync failed", error);
  }
}

window.addEventListener("yikeshuo:lesson-completed", handleLessonCompletedForHome);

/* Typed runtime targets bridge cards, error-book items and actual training
   pages. The existing page shells remain unchanged; only their content source
   becomes traceable to the current lesson, weakness or mistake. */
function applyLearningRuntimeTarget(target) {
  const resolved = window.LearningContextLinker?.resolveFeatureTarget?.(target) || target;
  if (!resolved) return null;
  window.currentLearningTarget = resolved;
  if (resolved.targetFeature === "pronunciation_practice") {
    recommendedPhonemes = [resolved.phonemeId || resolved.targetId].filter(Boolean);
  }
  if (["vocabulary_practice", "spelling_practice"].includes(resolved.targetFeature)) {
    const wanted = String(resolved.correctWord || resolved.targetId || "").toLowerCase();
    const index = wpDeck.findIndex((word) => String(word.word).toLowerCase() === wanted);
    if (index >= 0) wpIndex = index;
  }
  return resolved;
}

function openLearningRuntimeTarget(target) {
  const resolved = applyLearningRuntimeTarget(target);
  if (!resolved) return;
  window.LearningContextLinker?.setActiveLearningTarget?.(resolved);
  switchPage(resolved.targetPage || "practice");
}

function completeFunRuntime(kind, overrideTarget) {
  const context = window.LearningContextLinker?.buildCurrentLearningContext?.();
  const fun = window.LearningContextLinker?.getFunTrainingPlan?.(context) || {};
  const targets = {
    daily_challenge: fun.dailyChallenge,
    word_match: fun.wordMatch,
    expression_challenge: fun.expressionPass,
    word_root_practice: fun.rootLearn,
    scenario_speaking: fun.situationSpeak,
    accent_challenge: fun.accentChallenge,
  };
  const target = Object.assign({}, targets[kind] || {}, overrideTarget || {});
  window.LearningContextLinker?.completeFunTraining?.(kind, target);
  /* @deprecated 旧 XP 写入已冻结。保留历史数据，不再产生新 legacy XP。不影响能力成长值。 */
  // window.UserState?.addXp?.(10); // frozen: legacy XP write stopped
  return target;
}

/* Memory Scheduling Phase 1 is a shadow projection: existing WORDS remains
   the UI source, while tracked snapshots are incrementally mirrored as
   synthetic evidence for the future scheduler. */
try {
  window.LearningState?.syncLegacyWordMemory?.(STORE.getJSON(STORE.KEYS.WORDS, {}));
} catch (e) {}

document.addEventListener("click", function (event) {
  const entry = event.target.closest("[data-target]");
  if (!entry || entry.classList.contains("tab")) return;
  const context = window.LearningContextLinker?.buildCurrentLearningContext?.();
  const core = window.LearningContextLinker?.getCoreTrainingPlan?.(context) || {};
  const fun = window.LearningContextLinker?.getFunTrainingPlan?.(context) || {};
  const targetMap = {
    phonetics: core.pronunciation,
    vocab: core.vocabulary,
    "word-practice": core.vocabulary,
    "grammar-training": core.grammar,
    "listening-daily": core.listening,
    "daily-challenge": fun.dailyChallenge,
    "word-match": fun.wordMatch,
    "expression-pass": fun.expressionPass,
    "root-learn": fun.rootLearn,
    "situation-speak": fun.situationSpeak,
    "accent-challenge": fun.accentChallenge,
  };
  const plannedTarget = targetMap[entry.dataset.target];
  if (plannedTarget) applyLearningRuntimeTarget(plannedTarget);
}, true);

document.querySelector('.page-daily-challenge [data-target="coach"]')?.addEventListener("click", function () {
  window.pendingDailyChallengeCompletion = true;
});

bootstrapCurrentRoute();
