(function () {
  "use strict";

  var READING_FRAMEWORK_VERSION = "1.0.0";
  var STATE_TYPE = "reading_module_framework";
  var DEFAULT_USER_ID = "mock-user";
  var SOURCE = "reading_module_framework_v1";

  function isPlainObject(value) {
    return value !== null && typeof value === "object" && !Array.isArray(value);
  }

  function nowISO() {
    try {
      return new Date().toISOString();
    } catch (e) {
      return "";
    }
  }

  function safeString(value, fallback) {
    if (typeof value === "string") return value;
    if (value === undefined || value === null) return fallback || "";
    return String(value);
  }

  function safeNumber(value, fallback) {
    if (typeof value === "number" && isFinite(value)) return value;
    if (typeof value === "string" && value.trim() !== "" && isFinite(Number(value))) return Number(value);
    return typeof fallback === "number" ? fallback : 0;
  }

  function safeArray(value) {
    return Array.isArray(value) ? value.slice() : [];
  }

  function getDefaultReadingCategories() {
    return [
      { id: "daily", title: "日常", icon: "coffee", color: "moss" },
      { id: "travel", title: "旅行", icon: "plane", color: "sky" },
      { id: "culture", title: "文化", icon: "globe", color: "lavender" },
      { id: "food", title: "美食", icon: "utensils", color: "coral" },
      { id: "work", title: "职场", icon: "briefcase", color: "wheat" },
      { id: "tech", title: "科技", icon: "cpu", color: "purple" },
    ];
  }

  function getDefaultReadingLevels() {
    return [
      { id: "A1", title: "入门", description: "基础词汇，简单句子", minMinutes: 3, maxMinutes: 8 },
      { id: "A2", title: "初级", description: "常用词汇，日常对话", minMinutes: 5, maxMinutes: 12 },
      { id: "B1", title: "中级", description: "丰富词汇，复杂句型", minMinutes: 8, maxMinutes: 18 },
    ];
  }

  function getDefaultReadingItems() {
    return [
      {
        id: "r1",
        title: "A cup of coffee, please",
        category: "daily",
        level: "A1",
        estimatedMinutes: 5,
        description: "Anna 在咖啡店点咖啡的日常对话",
        coverImage: "",
        wordCount: 180,
        newWords: ["barista", "croissant", "pronounce", "nervous"],
        linkedSystems: ["vocabulary", "speech", "review"],
        isCompleted: false,
        progress: 0,
        lastReadAt: "",
        source: SOURCE,
      },
      {
        id: "r2",
        title: "At the airport",
        category: "travel",
        level: "A1",
        estimatedMinutes: 4,
        description: "机场安检和登机的实用表达",
        coverImage: "",
        wordCount: 150,
        newWords: ["boarding", "passport", "security", "gate"],
        linkedSystems: ["vocabulary", "speech", "review"],
        isCompleted: false,
        progress: 0,
        lastReadAt: "",
        source: SOURCE,
      },
      {
        id: "r3",
        title: "A small dinner",
        category: "food",
        level: "A1",
        estimatedMinutes: 4,
        description: "在餐厅点餐的简单对话",
        coverImage: "",
        wordCount: 160,
        newWords: ["menu", "order", "delicious", "bill"],
        linkedSystems: ["vocabulary", "speech", "review"],
        isCompleted: false,
        progress: 0,
        lastReadAt: "",
        source: SOURCE,
      },
      {
        id: "r4",
        title: "Weekend in London",
        category: "travel",
        level: "A2",
        estimatedMinutes: 8,
        description: "伦敦周末旅行日记",
        coverImage: "",
        wordCount: 320,
        newWords: ["attraction", "museum", "tube", "tourist"],
        linkedSystems: ["vocabulary", "speech", "review"],
        isCompleted: false,
        progress: 25,
        lastReadAt: "2024-01-14T14:00:00Z",
        source: SOURCE,
      },
      {
        id: "r5",
        title: "American breakfast",
        category: "food",
        level: "A2",
        estimatedMinutes: 6,
        description: "美式早餐文化介绍",
        coverImage: "",
        wordCount: 240,
        newWords: ["pancake", "syrup", "bacon", "griddle"],
        linkedSystems: ["vocabulary", "speech", "review"],
        isCompleted: false,
        progress: 0,
        lastReadAt: "",
        source: SOURCE,
      },
      {
        id: "r6",
        title: "First day at work",
        category: "work",
        level: "A2",
        estimatedMinutes: 10,
        description: "职场新人第一天上班",
        coverImage: "",
        wordCount: 380,
        newWords: ["colleague", "meeting", "deadline", "presentation"],
        linkedSystems: ["vocabulary", "speech", "review"],
        isCompleted: false,
        progress: 0,
        lastReadAt: "",
        source: SOURCE,
      },
      {
        id: "r7",
        title: "Tech trends 2024",
        category: "tech",
        level: "B1",
        estimatedMinutes: 15,
        description: "2024年科技趋势展望",
        coverImage: "",
        wordCount: 520,
        newWords: ["innovation", "artificial", "intelligence", "digital"],
        linkedSystems: ["vocabulary", "speech", "review"],
        isCompleted: false,
        progress: 0,
        lastReadAt: "",
        source: SOURCE,
      },
      {
        id: "r8",
        title: "British tea culture",
        category: "culture",
        level: "B1",
        estimatedMinutes: 12,
        description: "英国下午茶文化的历史与礼仪",
        coverImage: "",
        wordCount: 450,
        newWords: ["ceremony", "etiquette", "afternoon", "tradition"],
        linkedSystems: ["vocabulary", "speech", "review"],
        isCompleted: false,
        progress: 0,
        lastReadAt: "",
        source: SOURCE,
      },
    ];
  }

  function createReadingItemRegistry(items) {
    var list = safeArray(items).filter(isPlainObject);
    var registry = {};
    for (var i = 0; i < list.length; i++) {
      var item = list[i];
      var id = safeString(item.id, "");
      if (!id) continue;
      registry[id] = item;
    }
    return registry;
  }

  function getReadingItemById(registry, itemId) {
    if (!isPlainObject(registry) || typeof itemId !== "string") return null;
    return registry[itemId] || null;
  }

  function getReadingItemsByCategory(registry, category) {
    if (!isPlainObject(registry) || typeof category !== "string") return [];
    var result = [];
    var keys = Object.keys(registry);
    for (var i = 0; i < keys.length; i++) {
      var item = registry[keys[i]];
      if (item && item.category === category) result.push(item);
    }
    return result;
  }

  function getReadingItemsByLevel(registry, level) {
    if (!isPlainObject(registry) || typeof level !== "string") return [];
    var result = [];
    var keys = Object.keys(registry);
    for (var i = 0; i < keys.length; i++) {
      var item = registry[keys[i]];
      if (item && item.level === level) result.push(item);
    }
    return result;
  }

  function getDefaultReadingRecommendations() {
    return {
      status: "placeholder",
      source: "mock_recommendation",
      title: "推荐阅读",
      reason: "根据你的学习进度推荐以下文章",
      itemIds: ["r1", "r4", "r8"],
    };
  }

  function getDefaultReadingStats() {
    return {
      totalDays: 0,
      totalMinutes: 0,
      totalWords: 0,
      totalArticles: 0,
      streak: 0,
      todayProgress: 0,
      todayNewWords: 0,
      todayMinutes: 0,
    };
  }

  function getDefaultReadingProgress() {
    return [];
  }

  function getDefaultReadingFavorites() {
    try {
      var favorites = window.STORE?.getJSON?.(window.STORE.KEYS.FAVORITES, []) || [];
      return favorites.filter(function (item) { return item && item.category === "article"; }).map(function (item) { return item.articleId || item.term; }).filter(Boolean);
    } catch (e) {
      return [];
    }
  }

  function getDefaultReadingHistory() {
    return [];
  }

  function getDefaultDictionaryPlaceholder() {
    return {
      status: "placeholder",
      lastLookedUp: null,
      pendingWords: [],
    };
  }

  function getDefaultReviewPlaceholder() {
    return {
      status: "placeholder",
      pendingReviewCount: 0,
    };
  }

  function getDefaultReadingModuleFrameworkState() {
    var items = getDefaultReadingItems();
    return {
      stateType: STATE_TYPE,
      version: READING_FRAMEWORK_VERSION,
      userId: DEFAULT_USER_ID,
      items: items,
      categories: getDefaultReadingCategories(),
      levels: getDefaultReadingLevels(),
      registry: createReadingItemRegistry(items),
      stats: getDefaultReadingStats(),
      recommendations: getDefaultReadingRecommendations(),
      progress: getDefaultReadingProgress(),
      favorites: getDefaultReadingFavorites(),
      history: getDefaultReadingHistory(),
      dictionaryPlaceholder: getDefaultDictionaryPlaceholder(),
      reviewPlaceholder: getDefaultReviewPlaceholder(),
      lastUpdatedAt: nowISO(),
    };
  }

  function createReadingModuleFrameworkState(initialData) {
    var base = getDefaultReadingModuleFrameworkState();
    if (!isPlainObject(initialData)) return base;
    if (Array.isArray(initialData.items) && initialData.items.length > 0) {
      base.items = initialData.items.slice();
      base.registry = createReadingItemRegistry(base.items);
    }
    if (Array.isArray(initialData.categories) && initialData.categories.length > 0) {
      base.categories = initialData.categories.slice();
    }
    if (Array.isArray(initialData.levels) && initialData.levels.length > 0) {
      base.levels = initialData.levels.slice();
    }
    if (isPlainObject(initialData.stats)) {
      base.stats = {
        totalDays: safeNumber(initialData.stats.totalDays, 0),
        totalMinutes: safeNumber(initialData.stats.totalMinutes, 0),
        totalWords: safeNumber(initialData.stats.totalWords, 0),
        totalArticles: safeNumber(initialData.stats.totalArticles, 0),
        streak: safeNumber(initialData.stats.streak, 0),
        todayProgress: safeNumber(initialData.stats.todayProgress, 0),
        todayNewWords: safeNumber(initialData.stats.todayNewWords, 0),
        todayMinutes: safeNumber(initialData.stats.todayMinutes, 0),
      };
    }
    if (isPlainObject(initialData.recommendations)) {
      base.recommendations = {
        status: safeString(initialData.recommendations.status, "placeholder"),
        source: safeString(initialData.recommendations.source, "mock_recommendation"),
        title: safeString(initialData.recommendations.title, "推荐阅读"),
        reason: safeString(initialData.recommendations.reason, ""),
        itemIds: safeArray(initialData.recommendations.itemIds),
      };
    }
    if (Array.isArray(initialData.progress)) {
      base.progress = initialData.progress.slice();
    }
    if (Array.isArray(initialData.favorites)) {
      base.favorites = initialData.favorites.slice();
    }
    if (Array.isArray(initialData.history)) {
      base.history = initialData.history.slice();
    }
    base.lastUpdatedAt = nowISO();
    return base;
  }

  function validateReadingItem(item) {
    if (!isPlainObject(item)) return false;
    if (typeof item.id !== "string" || item.id === "") return false;
    if (typeof item.title !== "string" || item.title === "") return false;
    if (typeof item.category !== "string" || item.category === "") return false;
    if (typeof item.level !== "string" || item.level === "") return false;
    if (typeof item.estimatedMinutes !== "number" || item.estimatedMinutes <= 0) return false;
    if (!Array.isArray(item.linkedSystems) || item.linkedSystems.length === 0) return false;
    return true;
  }

  function validateReadingCategory(category) {
    if (!isPlainObject(category)) return false;
    if (typeof category.id !== "string" || category.id === "") return false;
    if (typeof category.title !== "string" || category.title === "") return false;
    return true;
  }

  function validateReadingLevel(level) {
    if (!isPlainObject(level)) return false;
    if (typeof level.id !== "string" || level.id === "") return false;
    if (typeof level.title !== "string" || level.title === "") return false;
    return true;
  }

  function validateReadingItemRegistry(registry) {
    if (!isPlainObject(registry)) return false;
    var keys = Object.keys(registry);
    if (keys.length === 0) return false;
    for (var i = 0; i < keys.length; i++) {
      if (!validateReadingItem(registry[keys[i]])) return false;
    }
    return true;
  }

  function validateReadingFrameworkState(state) {
    if (!isPlainObject(state)) return false;
    if (state.stateType !== STATE_TYPE) return false;
    if (!Array.isArray(state.items) || state.items.length === 0) return false;
    if (!Array.isArray(state.categories) || state.categories.length === 0) return false;
    if (!Array.isArray(state.levels) || state.levels.length === 0) return false;
    if (!isPlainObject(state.registry)) return false;
    if (!isPlainObject(state.stats)) return false;
    if (!isPlainObject(state.recommendations)) return false;
    if (!isPlainObject(state.dictionaryPlaceholder)) return false;
    if (!isPlainObject(state.reviewPlaceholder)) return false;
    return validateReadingItemRegistry(state.registry);
  }

  function getReadingFrameworkSummary(state) {
    if (!isPlainObject(state)) return { totalItems: 0, totalCategories: 0, totalLevels: 0, completedItems: 0, favoriteCount: 0 };
    var items = Array.isArray(state.items) ? state.items : [];
    var categories = Array.isArray(state.categories) ? state.categories : [];
    var levels = Array.isArray(state.levels) ? state.levels : [];
    var favorites = Array.isArray(state.favorites) ? state.favorites : [];
    var completedItems = 0;
    for (var i = 0; i < items.length; i++) {
      if (items[i] && items[i].isCompleted) completedItems++;
    }
    return {
      totalItems: items.length,
      totalCategories: categories.length,
      totalLevels: levels.length,
      completedItems: completedItems,
      favoriteCount: favorites.length,
    };
  }

  function getRecommendedReadingItems(state, context) {
    if (!isPlainObject(state)) return [];
    var recommendations = isPlainObject(state.recommendations) ? state.recommendations : getDefaultReadingRecommendations();
    var itemIds = safeArray(recommendations.itemIds);
    var registry = isPlainObject(state.registry) ? state.registry : {};
    var result = [];
    for (var i = 0; i < itemIds.length; i++) {
      var item = registry[itemIds[i]];
      if (item) result.push(item);
    }
    return result;
  }

  function createReadingRecommendationPlaceholder(context) {
    var base = getDefaultReadingRecommendations();
    if (isPlainObject(context)) {
      if (typeof context.currentLevel === "string" && context.currentLevel) {
        base.reason = "根据你的 " + context.currentLevel + " 等级，推荐适合的阅读内容。";
      }
    }
    return base;
  }

  function createReadingProgressRecord(input) {
    if (!isPlainObject(input)) input = {};
    return {
      recordType: "reading_progress_record",
      progressId: "progress-" + Date.now() + "-" + Math.floor(Math.random() * 1000),
      itemId: safeString(input.itemId, "unknown"),
      itemTitle: safeString(input.itemTitle, ""),
      category: safeString(input.category, ""),
      level: safeString(input.level, ""),
      progress: safeNumber(input.progress, 0),
      readMinutes: safeNumber(input.readMinutes, 0),
      newWordsCount: safeNumber(input.newWordsCount, 0),
      isCompleted: !!input.isCompleted,
      readDate: nowISO(),
      source: SOURCE,
    };
  }

  function createReadingCompletionRecord(input) {
    if (!isPlainObject(input)) input = {};
    return {
      recordType: "reading_completion_record",
      completionId: "completion-" + Date.now() + "-" + Math.floor(Math.random() * 1000),
      itemId: safeString(input.itemId, "unknown"),
      itemTitle: safeString(input.itemTitle, ""),
      category: safeString(input.category, ""),
      level: safeString(input.level, ""),
      xp: safeNumber(input.xp, 10),
      completedDate: nowISO(),
      source: SOURCE,
    };
  }

  function applyReadingCompletionToState(options) {
    if (!isPlainObject(options)) return null;
    var state = options.state;
    var completionRecord = options.completionRecord;
    if (!isPlainObject(state) || !isPlainObject(completionRecord)) return state;
    if (!isPlainObject(state.stats)) state.stats = {};
    state.stats.totalArticles = safeNumber(state.stats.totalArticles, 0) + 1;
    state.stats.totalMinutes = safeNumber(state.stats.totalMinutes, 0) + safeNumber(state.estimatedMinutes || 5, 5);
    var item = state.registry[completionRecord.itemId];
    if (item) {
      item.isCompleted = true;
      item.progress = 100;
      item.lastReadAt = completionRecord.completedDate;
    }
    state.lastUpdatedAt = nowISO();
    return state;
  }

  function applyReadingProgressToState(options) {
    if (!isPlainObject(options)) return null;
    var state = options.state;
    var progressRecord = options.progressRecord;
    if (!isPlainObject(state) || !isPlainObject(progressRecord)) return state;
    if (!isPlainObject(state.stats)) state.stats = {};
    state.stats.todayMinutes = safeNumber(state.stats.todayMinutes, 0) + safeNumber(progressRecord.readMinutes, 0);
    state.stats.todayNewWords = safeNumber(state.stats.todayNewWords, 0) + safeNumber(progressRecord.newWordsCount, 0);
    if (progressRecord.isCompleted) {
      state.stats.totalArticles = safeNumber(state.stats.totalArticles, 0) + 1;
    }
    if (!Array.isArray(state.progress)) state.progress = [];
    state.progress.unshift(progressRecord);
    if (state.progress.length > 50) state.progress = state.progress.slice(0, 50);
    var item = state.registry[progressRecord.itemId];
    if (item) {
      item.progress = safeNumber(progressRecord.progress, 0);
      item.isCompleted = !!progressRecord.isCompleted;
      item.lastReadAt = progressRecord.readDate;
    }
    state.lastUpdatedAt = nowISO();
    return state;
  }

  function getReadingItemProgress(state, itemId) {
    if (!isPlainObject(state) || typeof itemId !== "string") return null;
    var item = getReadingItemById(state.registry, itemId);
    if (!item) return null;
    return {
      itemId: item.id,
      itemTitle: item.title,
      progress: item.progress,
      isCompleted: item.isCompleted,
      lastReadAt: item.lastReadAt,
    };
  }

  function toggleReadingFavorite(options) {
    if (!isPlainObject(options)) return null;
    var state = options.state;
    var itemId = safeString(options.itemId, "");
    if (!isPlainObject(state) || !itemId) return state;
    var item = getReadingItemById(state.registry || {}, itemId);
    try {
      var store = window.STORE;
      var favorites = store.getJSON(store.KEYS.FAVORITES, []);
      var idx = favorites.findIndex(function (favorite) { return favorite && favorite.category === "article" && (favorite.articleId === itemId || favorite.term === itemId); });
      if (idx >= 0) favorites.splice(idx, 1);
      else favorites.push({ term: item ? item.title : itemId, category: "article", source: "reading", articleId: itemId, addedAt: Date.now() });
      store.setJSON(store.KEYS.FAVORITES, favorites);
      state.favorites = getDefaultReadingFavorites();
    } catch (e) {
      if (!Array.isArray(state.favorites)) state.favorites = [];
      var localIndex = state.favorites.indexOf(itemId);
      if (localIndex >= 0) state.favorites.splice(localIndex, 1);
      else state.favorites.push(itemId);
    }
    state.lastUpdatedAt = nowISO();
    return state;
  }

  function isReadingItemFavorite(state, itemId) {
    if (!isPlainObject(state) || typeof itemId !== "string") return false;
    var favorites = Array.isArray(state.favorites) ? state.favorites : [];
    return favorites.indexOf(itemId) >= 0;
  }

  function getFavoriteReadingItems(state) {
    if (!isPlainObject(state)) return [];
    var favorites = Array.isArray(state.favorites) ? state.favorites : [];
    var registry = isPlainObject(state.registry) ? state.registry : {};
    var result = [];
    for (var i = 0; i < favorites.length; i++) {
      var item = registry[favorites[i]];
      if (item) result.push(item);
    }
    return result;
  }

  function createReadingHistoryRecord(input) {
    if (!isPlainObject(input)) input = {};
    return {
      recordType: "reading_history_record",
      historyId: "history-" + Date.now() + "-" + Math.floor(Math.random() * 1000),
      itemId: safeString(input.itemId, "unknown"),
      itemTitle: safeString(input.itemTitle, ""),
      category: safeString(input.category, ""),
      level: safeString(input.level, ""),
      action: safeString(input.action, "view"),
      timestamp: nowISO(),
      source: SOURCE,
    };
  }

  function applyReadingHistoryToState(options) {
    if (!isPlainObject(options)) return null;
    var state = options.state;
    var historyRecord = options.historyRecord;
    if (!isPlainObject(state) || !isPlainObject(historyRecord)) return state;
    if (!Array.isArray(state.history)) state.history = [];
    state.history.unshift(historyRecord);
    if (state.history.length > 100) state.history = state.history.slice(0, 100);
    state.lastUpdatedAt = nowISO();
    return state;
  }

  function getReadingHistory(state) {
    if (!isPlainObject(state)) return [];
    return Array.isArray(state.history) ? state.history.slice() : [];
  }

  function getDictionaryPlaceholder(state) {
    if (!isPlainObject(state) || !isPlainObject(state.dictionaryPlaceholder)) {
      return getDefaultDictionaryPlaceholder();
    }
    return state.dictionaryPlaceholder;
  }

  function createDictionaryLookupPlaceholder(input) {
    if (!isPlainObject(input)) input = {};
    return {
      status: "placeholder",
      word: safeString(input.word, ""),
      definition: safeString(input.definition, ""),
      phonetic: safeString(input.phonetic, ""),
      examples: safeArray(input.examples),
      source: "mock_dictionary",
    };
  }

  function getReadingVocabularyLinks(state) {
    return {
      vocabulary: "/vocabulary",
      savedWords: "/vocabulary/saved",
      recentWords: "/vocabulary/recent",
    };
  }

  function getReadingReviewLinks(state) {
    return {
      reviewQueue: "/review",
      readingReview: "/review/reading",
      wordReview: "/review/words",
    };
  }

  function getReviewPlaceholder(state) {
    if (!isPlainObject(state) || !isPlainObject(state.reviewPlaceholder)) {
      return getDefaultReviewPlaceholder();
    }
    return state.reviewPlaceholder;
  }

  function updateReadingStats(state, partial) {
    if (!isPlainObject(state) || !isPlainObject(partial)) return state;
    if (!isPlainObject(state.stats)) state.stats = {};
    if (typeof partial.totalDays === "number") state.stats.totalDays = partial.totalDays;
    if (typeof partial.totalMinutes === "number") state.stats.totalMinutes = partial.totalMinutes;
    if (typeof partial.totalWords === "number") state.stats.totalWords = partial.totalWords;
    if (typeof partial.totalArticles === "number") state.stats.totalArticles = partial.totalArticles;
    if (typeof partial.streak === "number") state.stats.streak = partial.streak;
    if (typeof partial.todayProgress === "number") state.stats.todayProgress = partial.todayProgress;
    if (typeof partial.todayNewWords === "number") state.stats.todayNewWords = partial.todayNewWords;
    if (typeof partial.todayMinutes === "number") state.stats.todayMinutes = partial.todayMinutes;
    state.lastUpdatedAt = nowISO();
    return state;
  }

  var _currentFrameworkState = null;

  function getCurrentReadingModuleFrameworkState() {
    if (_currentFrameworkState === null) {
      _currentFrameworkState = getDefaultReadingModuleFrameworkState();
    }
    return _currentFrameworkState;
  }

  function updateReadingModuleFrameworkState(partial) {
    var current = getCurrentReadingModuleFrameworkState();
    if (!isPlainObject(partial)) return current;
    if (Array.isArray(partial.items) && partial.items.length > 0) {
      current.items = partial.items.slice();
      current.registry = createReadingItemRegistry(current.items);
    }
    if (Array.isArray(partial.categories) && partial.categories.length > 0) {
      current.categories = partial.categories.slice();
    }
    if (Array.isArray(partial.levels) && partial.levels.length > 0) {
      current.levels = partial.levels.slice();
    }
    if (isPlainObject(partial.stats)) {
      current.stats = {
        totalDays: safeNumber(partial.stats.totalDays, current.stats.totalDays),
        totalMinutes: safeNumber(partial.stats.totalMinutes, current.stats.totalMinutes),
        totalWords: safeNumber(partial.stats.totalWords, current.stats.totalWords),
        totalArticles: safeNumber(partial.stats.totalArticles, current.stats.totalArticles),
        streak: safeNumber(partial.stats.streak, current.stats.streak),
        todayProgress: safeNumber(partial.stats.todayProgress, current.stats.todayProgress),
        todayNewWords: safeNumber(partial.stats.todayNewWords, current.stats.todayNewWords),
        todayMinutes: safeNumber(partial.stats.todayMinutes, current.stats.todayMinutes),
      };
    }
    if (isPlainObject(partial.recommendations)) {
      current.recommendations = {
        status: safeString(partial.recommendations.status, current.recommendations.status),
        source: safeString(partial.recommendations.source, current.recommendations.source),
        title: safeString(partial.recommendations.title, current.recommendations.title),
        reason: safeString(partial.recommendations.reason, current.recommendations.reason),
        itemIds: safeArray(partial.recommendations.itemIds),
      };
    }
    if (Array.isArray(partial.progress)) {
      current.progress = partial.progress.slice();
    }
    if (Array.isArray(partial.favorites)) {
      current.favorites = partial.favorites.slice();
    }
    if (Array.isArray(partial.history)) {
      current.history = partial.history.slice();
    }
    if (isPlainObject(partial.dictionaryPlaceholder)) {
      current.dictionaryPlaceholder = {
        status: safeString(partial.dictionaryPlaceholder.status, "placeholder"),
        lastLookedUp: partial.dictionaryPlaceholder.lastLookedUp || null,
        pendingWords: safeArray(partial.dictionaryPlaceholder.pendingWords),
      };
    }
    if (isPlainObject(partial.reviewPlaceholder)) {
      current.reviewPlaceholder = {
        status: safeString(partial.reviewPlaceholder.status, "placeholder"),
        pendingReviewCount: safeNumber(partial.reviewPlaceholder.pendingReviewCount, 0),
      };
    }
    current.lastUpdatedAt = nowISO();
    return current;
  }

  function resetReadingModuleFrameworkState() {
    _currentFrameworkState = getDefaultReadingModuleFrameworkState();
    return _currentFrameworkState;
  }

  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text != null) node.textContent = text;
    return node;
  }

  function renderReadingModuleFramework(container, state) {
    if (!container) return null;
    var s = isPlainObject(state) ? state : getCurrentReadingModuleFrameworkState();
    var summary = getReadingFrameworkSummary(s);
    var recommendations = isPlainObject(s.recommendations) ? s.recommendations : getDefaultReadingRecommendations();
    var dictionary = getDictionaryPlaceholder(s);
    var review = getReviewPlaceholder(s);
    var stats = isPlainObject(s.stats) ? s.stats : {};

    var root = el("div", "reading-framework");

    var recDiv = el("div", "reading-framework__recommendation");
    recDiv.appendChild(el("div", "reading-framework__title", recommendations.title || "推荐阅读"));
    recDiv.appendChild(el("div", "reading-framework__hint", recommendations.reason || ""));
    var recBadge = el("span", "reading-framework__badge", "mock");
    recDiv.appendChild(recBadge);
    root.appendChild(recDiv);

    var statsDiv = el("div", "reading-framework__card");
    statsDiv.appendChild(el("div", "reading-framework__title", "阅读统计"));
    statsDiv.appendChild(el("div", "reading-framework__meta",
      "总天数：" + safeNumber(stats.totalDays, 0) + " | " +
      "总时长：" + safeNumber(stats.totalMinutes, 0) + " 分钟 | " +
      "总文章：" + safeNumber(stats.totalArticles, 0)));
    root.appendChild(statsDiv);

    var todayDiv = el("div", "reading-framework__card");
    todayDiv.appendChild(el("div", "reading-framework__title", "今日阅读"));
    todayDiv.appendChild(el("div", "reading-framework__meta",
      "今日进度：" + safeNumber(stats.todayProgress, 0) + "% | " +
      "新词：" + safeNumber(stats.todayNewWords, 0) + " | " +
      "时长：" + safeNumber(stats.todayMinutes, 0) + " 分钟"));
    root.appendChild(todayDiv);

    var itemsDiv = el("div", "reading-framework__card");
    itemsDiv.appendChild(el("div", "reading-framework__title", "阅读内容"));
    itemsDiv.appendChild(el("div", "reading-framework__meta",
      "共 " + safeNumber(summary.totalItems, 0) + " 篇 | " +
      "已完成 " + safeNumber(summary.completedItems, 0) + " | " +
      "收藏 " + safeNumber(summary.favoriteCount, 0)));
    root.appendChild(itemsDiv);

    var dictDiv = el("div", "reading-framework__card");
    dictDiv.appendChild(el("div", "reading-framework__title", "查词占位"));
    dictDiv.appendChild(el("div", "reading-framework__hint",
      "状态：" + safeString(dictionary.status, "placeholder") + " | " +
      "待查词数：" + (Array.isArray(dictionary.pendingWords) ? dictionary.pendingWords.length : 0)));
    root.appendChild(dictDiv);

    var reviewDiv = el("div", "reading-framework__card");
    reviewDiv.appendChild(el("div", "reading-framework__title", "复习联动占位"));
    reviewDiv.appendChild(el("div", "reading-framework__hint",
      "状态：" + safeString(review.status, "placeholder") + " | " +
      "待复习数：" + safeNumber(review.pendingReviewCount, 0)));
    root.appendChild(reviewDiv);

    root.appendChild(el("div", "reading-framework__meta",
      "更新时间：" + safeString(s.lastUpdatedAt, "")));

    container.appendChild(root);
    return root;
  }

  var api = {
    READING_FRAMEWORK_VERSION: READING_FRAMEWORK_VERSION,
    STATE_TYPE: STATE_TYPE,
    DEFAULT_USER_ID: DEFAULT_USER_ID,
    SOURCE: SOURCE,

    getDefaultReadingItems: getDefaultReadingItems,
    getDefaultReadingCategories: getDefaultReadingCategories,
    getDefaultReadingLevels: getDefaultReadingLevels,

    createReadingModuleFrameworkState: createReadingModuleFrameworkState,
    getDefaultReadingModuleFrameworkState: getDefaultReadingModuleFrameworkState,

    createReadingItemRegistry: createReadingItemRegistry,
    getReadingItemById: getReadingItemById,
    getReadingItemsByCategory: getReadingItemsByCategory,
    getReadingItemsByLevel: getReadingItemsByLevel,

    getReadingFrameworkSummary: getReadingFrameworkSummary,
    getRecommendedReadingItems: getRecommendedReadingItems,
    createReadingRecommendationPlaceholder: createReadingRecommendationPlaceholder,

    createReadingProgressRecord: createReadingProgressRecord,
    applyReadingProgressToState: applyReadingProgressToState,
    createReadingCompletionRecord: createReadingCompletionRecord,
    applyReadingCompletionToState: applyReadingCompletionToState,
    getReadingItemProgress: getReadingItemProgress,

    toggleReadingFavorite: toggleReadingFavorite,
    isReadingItemFavorite: isReadingItemFavorite,
    getFavoriteReadingItems: getFavoriteReadingItems,

    createReadingHistoryRecord: createReadingHistoryRecord,
    applyReadingHistoryToState: applyReadingHistoryToState,
    getReadingHistory: getReadingHistory,

    getDictionaryPlaceholder: getDictionaryPlaceholder,
    createDictionaryLookupPlaceholder: createDictionaryLookupPlaceholder,
    getReadingVocabularyLinks: getReadingVocabularyLinks,
    getReadingReviewLinks: getReadingReviewLinks,
    getReviewPlaceholder: getReviewPlaceholder,
    updateReadingStats: updateReadingStats,

    validateReadingItem: validateReadingItem,
    validateReadingCategory: validateReadingCategory,
    validateReadingLevel: validateReadingLevel,
    validateReadingItemRegistry: validateReadingItemRegistry,
    validateReadingFrameworkState: validateReadingFrameworkState,

    renderReadingModuleFramework: renderReadingModuleFramework,
    updateReadingModuleFrameworkState: updateReadingModuleFrameworkState,
    getCurrentReadingModuleFrameworkState: getCurrentReadingModuleFrameworkState,
    resetReadingModuleFrameworkState: resetReadingModuleFrameworkState,
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }

  if (typeof window !== "undefined") {
    window.ReadingModuleFramework = api;
  }
})();
