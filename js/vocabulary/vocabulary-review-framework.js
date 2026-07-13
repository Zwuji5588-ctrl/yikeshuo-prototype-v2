(function () {
  "use strict";

  var VERSION = "1.0.0";
  var STATE_TYPE = "vocabulary_review_framework";
  var SOURCE = "vocabulary_review_framework_v1";
  var DEFAULT_USER_ID = "mock-user";

  function isPlainObject(value) {
    return value !== null && typeof value === "object" && !Array.isArray(value);
  }

  function safeString(value, fallback) {
    return typeof value === "string" && value ? value : (fallback || "");
  }

  function safeNumber(value, fallback) {
    return typeof value === "number" && isFinite(value) ? value : (fallback || 0);
  }

  function safeArray(value) {
    return Array.isArray(value) ? value.slice() : [];
  }

  function clone(value) {
    return JSON.parse(JSON.stringify(value));
  }

  function nowISO() {
    try { return new Date().toISOString(); } catch (e) { return ""; }
  }

  function makeId(prefix) {
    return prefix + "-" + Date.now() + "-" + Math.floor(Math.random() * 1000);
  }

  function createSavedWordRecord(input) {
    var value = isPlainObject(input) ? input : {};
    return {
      id: safeString(value.id, makeId("word")),
      word: safeString(value.word, "word"),
      meaning: safeString(value.meaning, "待补充释义"),
      source: safeString(value.source, "mock"),
      sourceType: safeString(value.sourceType, "reading"),
      level: safeString(value.level, "A1"),
      status: safeString(value.status, "saved"),
      reviewStatus: safeString(value.reviewStatus, "pending"),
      createdAt: safeString(value.createdAt, nowISO()),
    };
  }

  function createReviewRecord(input) {
    var value = isPlainObject(input) ? input : {};
    return {
      id: safeString(value.id, makeId("review")),
      targetId: safeString(value.targetId, "unknown"),
      targetType: safeString(value.targetType, "vocabulary"),
      title: safeString(value.title, "复习任务"),
      reason: safeString(value.reason, "需要巩固"),
      dueStatus: safeString(value.dueStatus, "due"),
      priority: safeString(value.priority, "normal"),
      source: safeString(value.source, "mock"),
      status: safeString(value.status, "pending"),
    };
  }

  function createMistakeRecord(input) {
    var value = isPlainObject(input) ? input : {};
    return {
      id: safeString(value.id, makeId("mistake")),
      title: safeString(value.title, "待复盘错题"),
      mistakeType: safeString(value.mistakeType, "vocabulary"),
      source: safeString(value.source, "practice"),
      status: safeString(value.status, "active"),
      reviewStatus: safeString(value.reviewStatus, "pending"),
      createdAt: safeString(value.createdAt, nowISO()),
    };
  }

  function createWeaknessRecord(input) {
    var value = isPlainObject(input) ? input : {};
    return {
      id: safeString(value.id, makeId("weakness")),
      weaknessType: safeString(value.weaknessType, "expression"),
      title: safeString(value.title, "待强化表达"),
      source: safeString(value.source, "lesson"),
      priority: safeString(value.priority, "normal"),
      status: safeString(value.status, "active"),
      linkedReviewItemId: safeString(value.linkedReviewItemId, ""),
    };
  }

  function getDefaultVocabularyItems() {
    return [
      ["coffee", "咖啡", "reading"], ["barista", "咖啡师", "reading"],
      ["croissant", "羊角面包", "reading"], ["pronounce", "发音", "reading"],
      ["hello", "你好", "lesson"], ["meet", "见面", "lesson"],
      ["want", "想要", "practice"], ["thank", "感谢", "practice"],
    ].map(function (item, index) {
      return createSavedWordRecord({
        id: "saved-word-" + (index + 1), word: item[0], meaning: item[1],
        source: item[2] + "-mock", sourceType: item[2], level: "A1",
        createdAt: "2026-06-" + String(10 + index).padStart(2, "0") + "T08:00:00.000Z",
      });
    });
  }

  function getDefaultReviewItems() {
    return [
      ["coffee", "复习 coffee", "reading", "high", "due"],
      ["barista", "复习 barista", "reading", "normal", "due"],
      ["hello", "复习 Hello", "lesson", "high", "overdue"],
      ["meet", "复习 Nice to meet you", "lesson", "normal", "upcoming"],
      ["want", "复习 I want...", "practice", "high", "due"],
      ["thank", "复习 Thank you", "practice", "normal", "upcoming"],
    ].map(function (item, index) {
      return createReviewRecord({
        id: "review-item-" + (index + 1), targetId: "saved-word-" + (index + 1),
        title: item[1], reason: "近期学习内容需要巩固", source: item[2],
        priority: item[3], dueStatus: item[4], status: "pending",
      });
    });
  }

  function getDefaultMistakeItems() {
    return [
      ["mistake-1", "I want coffee 语序", "grammar", "practice"],
      ["mistake-2", "Thank you 发音", "pronunciation", "practice"],
      ["mistake-3", "Nice to meet you 拼写", "vocabulary", "lesson"],
      ["mistake-4", "coffee 词义选择", "vocabulary", "reading"],
    ].map(function (item, index) {
      return createMistakeRecord({ id: item[0], title: item[1], mistakeType: item[2], source: item[3], createdAt: "2026-06-2" + index + "T09:00:00.000Z" });
    });
  }

  function getDefaultWeaknessItems() {
    return [
      createWeaknessRecord({ id: "weakness-1", weaknessType: "pronunciation", title: "Thank you 连读", priority: "high", linkedReviewItemId: "review-item-6" }),
      createWeaknessRecord({ id: "weakness-2", weaknessType: "expression", title: "I want... 表达", priority: "high", linkedReviewItemId: "review-item-5" }),
      createWeaknessRecord({ id: "weakness-3", weaknessType: "vocabulary", title: "coffee 场景词汇", priority: "normal", linkedReviewItemId: "review-item-1" }),
      createWeaknessRecord({ id: "weakness-4", weaknessType: "grammar", title: "自我介绍句序", priority: "normal", linkedReviewItemId: "review-item-3" }),
    ];
  }

  function createVocabularyRegistry(items) {
    var registry = {};
    safeArray(items).forEach(function (item) { if (item && item.id) registry[item.id] = clone(item); });
    return registry;
  }

  function createReviewQueue(items) {
    var rank = { high: 0, normal: 1, low: 2 };
    return safeArray(items).map(createReviewRecord).sort(function (a, b) {
      return (rank[a.priority] || 1) - (rank[b.priority] || 1);
    });
  }

  function buildSummary(state) {
    var reviews = safeArray(state.reviewQueue);
    return {
      totalSavedWords: safeArray(state.savedWords).length,
      totalReviewItems: reviews.length,
      totalMistakes: safeArray(state.mistakes).length,
      totalWeaknesses: safeArray(state.weaknesses).length,
      dueReviewCount: reviews.filter(function (item) { return item.status !== "completed" && (item.dueStatus === "due" || item.dueStatus === "overdue"); }).length,
    };
  }

  function getDefaultState() {
    var state = {
      stateType: STATE_TYPE,
      version: VERSION,
      userId: DEFAULT_USER_ID,
      savedWords: getDefaultVocabularyItems(),
      reviewQueue: getDefaultReviewItems(),
      mistakes: getDefaultMistakeItems(),
      weaknesses: getDefaultWeaknessItems(),
      today: { savedWordCount: 0, reviewCompletedCount: 0, mistakeCount: 0, weaknessCount: 0 },
      summary: {},
      profileLink: { status: "mock", totalMockXp: 0 },
      linkedSystems: ["reading", "practice", "lesson", "profile", "home"],
      source: SOURCE,
      lastUpdatedAt: nowISO(),
    };
    state.summary = buildSummary(state);
    return state;
  }

  function createVocabularyReviewState(initialData) {
    var base = getDefaultState();
    var value = isPlainObject(initialData) ? initialData : {};
    base.userId = safeString(value.userId, base.userId);
    if (Array.isArray(value.savedWords)) base.savedWords = value.savedWords.map(createSavedWordRecord);
    if (Array.isArray(value.reviewQueue)) base.reviewQueue = createReviewQueue(value.reviewQueue);
    if (Array.isArray(value.mistakes)) base.mistakes = value.mistakes.map(createMistakeRecord);
    if (Array.isArray(value.weaknesses)) base.weaknesses = value.weaknesses.map(createWeaknessRecord);
    if (isPlainObject(value.today)) {
      base.today = {
        savedWordCount: safeNumber(value.today.savedWordCount, 0),
        reviewCompletedCount: safeNumber(value.today.reviewCompletedCount, 0),
        mistakeCount: safeNumber(value.today.mistakeCount, 0),
        weaknessCount: safeNumber(value.today.weaknessCount, 0),
      };
    }
    if (Array.isArray(value.linkedSystems)) base.linkedSystems = safeArray(value.linkedSystems);
    if (isPlainObject(value.profileLink)) {
      base.profileLink = {
        status: safeString(value.profileLink.status, "mock"),
        totalMockXp: safeNumber(value.profileLink.totalMockXp, 0),
      };
    }
    base.summary = buildSummary(base);
    base.lastUpdatedAt = nowISO();
    return base;
  }

  function addUnique(state, key, item, countKey) {
    var next = createVocabularyReviewState(state);
    if (!item || !item.id) return next;
    if (!next[key].some(function (existing) { return existing.id === item.id; })) {
      next[key].push(clone(item));
      if (countKey) next.today[countKey] += 1;
    }
    next.summary = buildSummary(next);
    next.lastUpdatedAt = nowISO();
    return next;
  }

  function addSavedWordToState(options) {
    var value = isPlainObject(options) ? options : {};
    return addUnique(value.state, "savedWords", createSavedWordRecord(value.savedWord), "savedWordCount");
  }

  function addMistakeToState(options) {
    var value = isPlainObject(options) ? options : {};
    return addUnique(value.state, "mistakes", createMistakeRecord(value.mistake), "mistakeCount");
  }

  function addReviewItemToState(options) {
    var value = isPlainObject(options) ? options : {};
    return addUnique(value.state, "reviewQueue", createReviewRecord(value.reviewItem), "");
  }

  function addWeaknessToState(options) {
    var value = isPlainObject(options) ? options : {};
    return addUnique(value.state, "weaknesses", createWeaknessRecord(value.weakness), "weaknessCount");
  }

  function markReviewItemCompleted(options) {
    var value = isPlainObject(options) ? options : {};
    var next = createVocabularyReviewState(value.state);
    var changed = false;
    next.reviewQueue = next.reviewQueue.map(function (item) {
      if (item.id !== value.reviewItemId || item.status === "completed") return item;
      var completed = clone(item);
      completed.status = "completed";
      completed.dueStatus = "completed";
      changed = true;
      return completed;
    });
    if (changed) next.today.reviewCompletedCount += 1;
    next.summary = buildSummary(next);
    next.lastUpdatedAt = nowISO();
    return next;
  }

  function getVocabularySummary(state) {
    var value = createVocabularyReviewState(state);
    return { totalSavedWords: value.savedWords.length, pendingReviewWords: value.savedWords.filter(function (item) { return item.reviewStatus !== "completed"; }).length };
  }

  function getReviewSummary(state) {
    var value = createVocabularyReviewState(state);
    return { totalReviewItems: value.reviewQueue.length, dueReviewCount: buildSummary(value).dueReviewCount, completedReviewCount: value.reviewQueue.filter(function (item) { return item.status === "completed"; }).length };
  }

  function getMistakeSummary(state) {
    var value = createVocabularyReviewState(state);
    return { totalMistakes: value.mistakes.length, pendingMistakes: value.mistakes.filter(function (item) { return item.reviewStatus !== "completed"; }).length };
  }

  function getWeaknessSummary(state) {
    var value = createVocabularyReviewState(state);
    return { totalWeaknesses: value.weaknesses.length, highPriorityWeaknesses: value.weaknesses.filter(function (item) { return item.priority === "high" && item.status === "active"; }).length };
  }

  function getDueReviewItems(state) {
    return createVocabularyReviewState(state).reviewQueue.filter(function (item) {
      return item.status !== "completed" && (item.dueStatus === "due" || item.dueStatus === "overdue");
    });
  }

  function getSavedWordsBySource(state, source) {
    return createVocabularyReviewState(state).savedWords.filter(function (item) { return item.sourceType === source || item.source === source; });
  }

  function getMistakesBySource(state, source) {
    return createVocabularyReviewState(state).mistakes.filter(function (item) { return item.source === source; });
  }

  function mergeReadingVocabularyLinks(state, readingState) {
    var next = createVocabularyReviewState(state);
    if (!isPlainObject(readingState)) return next;
    var pending = isPlainObject(readingState.dictionaryPlaceholder)
      ? safeArray(readingState.dictionaryPlaceholder.pendingWords)
      : [];
    pending.forEach(function (word, index) {
      next = addSavedWordToState({ state: next, savedWord: { id: "reading-link-" + index + "-" + safeString(word, "word"), word: safeString(word, "word"), source: "reading-link", sourceType: "reading" } });
    });
    return next;
  }

  function mergePracticeReviewLinks(state, practiceState) {
    var next = createVocabularyReviewState(state);
    if (!isPlainObject(practiceState)) return next;
    var links = isPlainObject(practiceState.reviewLinks) ? practiceState.reviewLinks : {};
    safeArray(links.reviewQueue).forEach(function (item, index) {
      next = addReviewItemToState({ state: next, reviewItem: isPlainObject(item) ? item : { id: "practice-link-" + index, title: safeString(item, "练习复习"), source: "practice" } });
    });
    return next;
  }

  function mergeLessonWeaknessLinks(state, lessonState) {
    var next = createVocabularyReviewState(state);
    if (!isPlainObject(lessonState)) return next;
    safeArray(lessonState.weaknesses || lessonState.weakChunks).forEach(function (item, index) {
      next = addWeaknessToState({ state: next, weakness: isPlainObject(item) ? item : { id: "lesson-link-" + index, title: safeString(item, "课程弱点"), source: "lesson" } });
    });
    return next;
  }

  function mergeProfileGrowthLinks(state, profileState) {
    var next = createVocabularyReviewState(state);
    if (!isPlainObject(profileState)) return next;
    var growthStats = isPlainObject(profileState.growthStats) ? profileState.growthStats : {};
    next.profileLink = {
      status: "mock",
      totalMockXp: safeNumber(growthStats.totalMockXp, 0),
    };
    next.lastUpdatedAt = nowISO();
    return next;
  }

  function validateVocabularyItem(item) {
    var fields = ["id", "word", "meaning", "source", "sourceType", "level", "status", "reviewStatus", "createdAt"];
    return isPlainObject(item) && fields.every(function (field) { return typeof item[field] === "string"; });
  }

  function validateReviewItem(item) {
    var fields = ["id", "targetId", "targetType", "title", "reason", "dueStatus", "priority", "source", "status"];
    return isPlainObject(item) && fields.every(function (field) { return typeof item[field] === "string"; });
  }

  function validateMistakeItem(item) {
    var fields = ["id", "title", "mistakeType", "source", "status", "reviewStatus", "createdAt"];
    return isPlainObject(item) && fields.every(function (field) { return typeof item[field] === "string"; });
  }

  function validateVocabularyReviewState(state) {
    if (!isPlainObject(state) || state.stateType !== STATE_TYPE) return false;
    if (!Array.isArray(state.savedWords) || !state.savedWords.every(validateVocabularyItem)) return false;
    if (!Array.isArray(state.reviewQueue) || !state.reviewQueue.every(validateReviewItem)) return false;
    if (!Array.isArray(state.mistakes) || !state.mistakes.every(validateMistakeItem)) return false;
    if (!Array.isArray(state.weaknesses) || !isPlainObject(state.today) || !isPlainObject(state.summary)) return false;
    return state.weaknesses.every(function (item) {
      return item && ["id", "weaknessType", "title", "source", "priority", "status", "linkedReviewItemId"].every(function (field) { return typeof item[field] === "string"; });
    });
  }

  function textElement(tag, className, text) {
    var node = document.createElement(tag);
    node.className = className;
    node.textContent = text;
    return node;
  }

  function renderVocabularyReviewFramework(container, state) {
    if (!container || typeof document === "undefined") return null;
    var value = createVocabularyReviewState(state);
    var due = getDueReviewItems(value);
    container.innerHTML = "";
    var root = document.createElement("section");
    root.className = "vocabulary-review";
    root.setAttribute("aria-label", "词汇与复习摘要");
    var heading = document.createElement("div");
    heading.className = "vocabulary-review__summary";
    var copy = document.createElement("div");
    copy.appendChild(textElement("h2", "vocabulary-review__title", "词汇与复习"));
    copy.appendChild(textElement("p", "vocabulary-review__hint", "待复习 " + due.length + " 项 · 弱点 " + value.weaknesses.length + " 项"));
    heading.appendChild(copy);
    root.appendChild(heading);
    var stats = document.createElement("div");
    stats.className = "vocabulary-review__stats";
    [[value.savedWords.length, "收藏词"], [due.length, "待复习"], [value.mistakes.length, "错题"], [value.weaknesses.length, "弱点"]].forEach(function (item) {
      var stat = document.createElement("div");
      stat.className = "vocabulary-review__stat";
      stat.appendChild(textElement("strong", "", String(item[0])));
      stat.appendChild(textElement("span", "", item[1]));
      stats.appendChild(stat);
    });
    root.appendChild(stats);
    var words = document.createElement("div");
    words.className = "vocabulary-review__words";
    value.savedWords.slice(0, 4).forEach(function (word) {
      var item = document.createElement("span");
      item.className = "vocabulary-review__word";
      item.textContent = word.word;
      words.appendChild(item);
    });
    root.appendChild(words);
    container.appendChild(root);
    return root;
  }

  var currentState = getDefaultState();

  function updateVocabularyReviewState(partial) {
    currentState = createVocabularyReviewState(isPlainObject(partial) ? partial : currentState);
    return clone(currentState);
  }

  function getCurrentVocabularyReviewState() { return clone(currentState); }
  function resetVocabularyReviewState() { currentState = getDefaultState(); return clone(currentState); }

  var api = {
    VERSION: VERSION,
    getDefaultVocabularyItems: getDefaultVocabularyItems,
    getDefaultReviewItems: getDefaultReviewItems,
    getDefaultMistakeItems: getDefaultMistakeItems,
    createVocabularyReviewState: createVocabularyReviewState,
    createVocabularyRegistry: createVocabularyRegistry,
    createReviewQueue: createReviewQueue,
    createSavedWordRecord: createSavedWordRecord,
    createMistakeRecord: createMistakeRecord,
    createReviewRecord: createReviewRecord,
    createWeaknessRecord: createWeaknessRecord,
    addSavedWordToState: addSavedWordToState,
    addMistakeToState: addMistakeToState,
    addReviewItemToState: addReviewItemToState,
    addWeaknessToState: addWeaknessToState,
    markReviewItemCompleted: markReviewItemCompleted,
    getVocabularySummary: getVocabularySummary,
    getReviewSummary: getReviewSummary,
    getMistakeSummary: getMistakeSummary,
    getWeaknessSummary: getWeaknessSummary,
    getDueReviewItems: getDueReviewItems,
    getSavedWordsBySource: getSavedWordsBySource,
    getMistakesBySource: getMistakesBySource,
    mergeReadingVocabularyLinks: mergeReadingVocabularyLinks,
    mergePracticeReviewLinks: mergePracticeReviewLinks,
    mergeLessonWeaknessLinks: mergeLessonWeaknessLinks,
    mergeProfileGrowthLinks: mergeProfileGrowthLinks,
    validateVocabularyItem: validateVocabularyItem,
    validateReviewItem: validateReviewItem,
    validateMistakeItem: validateMistakeItem,
    validateVocabularyReviewState: validateVocabularyReviewState,
    renderVocabularyReviewFramework: renderVocabularyReviewFramework,
    updateVocabularyReviewState: updateVocabularyReviewState,
    getCurrentVocabularyReviewState: getCurrentVocabularyReviewState,
    resetVocabularyReviewState: resetVocabularyReviewState,
  };

  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (typeof window !== "undefined") window.VocabularyReviewFramework = api;
})();
