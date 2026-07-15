(function () {
  "use strict";

  /* ── Reading Runtime Wiring v1 ──
   * Reading runtime wiring layer that reads PageRuntimeDataBinding
   * and exposes reading page ViewModel for readingCards / recommendedReading /
   * levelSummary / comprehensionChecks / speakingPrompt.
   * This is NOT Content Expansion v1.
   * This does NOT generate new content.
   * This does NOT modify UI / DOM / layout.
   * This does NOT approve content.
   * canEnterContentExpansion stays false.
   * Mounted at window.ReadingRuntimeWiring.
   */

  var RUNTIME_NAME = "reading_runtime_wiring_v1";
  var VERSION = "1.0.0";
  var STATUS = "reading_wired_to_runtime";
  var SOURCE = "page_runtime_data_binding_v1";

  var TEXT_PREVIEW_MAX = 80;

  /* ── helpers ── */
  function isPlainObject(value) {
    return value !== null && typeof value === "object" && !Array.isArray(value);
  }
  function safeArray(value) {
    return Array.isArray(value) ? value : [];
  }
  function safeString(value, fallback) {
    return typeof value === "string" && value ? value : fallback;
  }
  function safeNumber(value, fallback) {
    return typeof value === "number" && !isNaN(value) ? value : fallback;
  }
  function shallowClone(value) {
    if (Array.isArray(value)) return value.slice();
    if (isPlainObject(value)) {
      var out = {};
      Object.keys(value).forEach(function (k) { out[k] = value[k]; });
      return out;
    }
    return value;
  }
  function findById(items, id) {
    if (!Array.isArray(items)) return null;
    for (var i = 0; i < items.length; i++) {
      if (items[i] && items[i].id === id) return items[i];
    }
    return null;
  }

  /* ── source access ── */
  function getSource() {
    if (typeof window !== "undefined" && window.PageRuntimeDataBinding) {
      return window.PageRuntimeDataBinding;
    }
    if (typeof module !== "undefined" && module.exports) {
      try {
        var mod = require("../content/page-runtime-data-binding.js");
        if (mod) return mod;
      } catch (e) { /* fall through */ }
    }
    return null;
  }

  function hasSource() {
    return getSource() !== null;
  }

  function callSource(name, args) {
    var src = getSource();
    if (!src || typeof src[name] !== "function") return null;
    try {
      return src[name].apply(src, args || []);
    } catch (e) {
      return null;
    }
  }

  /* ── approval state ── */
  function getReadingApprovalState() {
    var state = callSource("getPageApprovalState");
    if (state && isPlainObject(state)) {
      return {
        requiresUserReview: state.requiresUserReview !== false,
        approvedForExpansion: false,
        contentExpansionEnabled: false,
        bulkGenerationEnabled: false,
        canEnterContentExpansion: false
      };
    }
    return {
      requiresUserReview: true,
      approvedForExpansion: false,
      contentExpansionEnabled: false,
      bulkGenerationEnabled: false,
      canEnterContentExpansion: false
    };
  }

  /* ═══════════════════════════════════════════════
   *  Reading Runtime Data APIs
   * ═══════════════════════════════════════════════ */

  function getRuntimeReadingData() {
    var available = hasSource();
    var approvalState = getReadingApprovalState();

    if (!available) {
      return {
        pageName: "reading",
        runtimeAvailable: false,
        allReadings: [],
        recommendedReading: null,
        readingCount: 0,
        levelSummary: {},
        approvalState: approvalState,
        fallbackUsed: true
      };
    }

    var reading = callSource("getReadingPageData");
    if (!reading || !isPlainObject(reading)) {
      return {
        pageName: "reading",
        runtimeAvailable: false,
        allReadings: [],
        recommendedReading: null,
        readingCount: 0,
        levelSummary: {},
        approvalState: approvalState,
        fallbackUsed: true
      };
    }

    return {
      pageName: "reading",
      runtimeAvailable: !!reading.runtimeAvailable,
      allReadings: safeArray(reading.allReadings).map(shallowClone),
      recommendedReading: reading.recommendedReading ? shallowClone(reading.recommendedReading) : null,
      readingCount: safeNumber(reading.readingCount, 0),
      levelSummary: reading.levelSummary ? shallowClone(reading.levelSummary) : {},
      approvalState: approvalState,
      fallbackUsed: !!reading.fallbackUsed
    };
  }

  /* ── reading card mapping ── */

  function buildTextPreview(text) {
    var t = safeString(text, "");
    if (t.length <= TEXT_PREVIEW_MAX) return t;
    return t.slice(0, TEXT_PREVIEW_MAX) + "...";
  }

  function mapReadingCard(raw) {
    if (!raw || !isPlainObject(raw)) return null;
    var checks = safeArray(raw.comprehensionChecks);
    var keyVocab = safeArray(raw.keyVocabulary);
    var speakingPrompt = raw.speakingPrompt;
    return {
      id: safeString(raw.id, ""),
      title: safeString(raw.title, ""),
      level: safeString(raw.level, ""),
      topic: safeString(raw.topic, ""),
      wordCount: safeNumber(raw.wordCount, 0),
      textPreview: buildTextPreview(raw.text),
      keyVocabulary: keyVocab.slice(),
      comprehensionCheckCount: checks.length,
      hasSpeakingPrompt: typeof speakingPrompt === "string" && speakingPrompt.length > 0,
      canStart: !!raw.id,
      source: SOURCE
    };
  }

  function getAllReadingCards() {
    var data = getRuntimeReadingData();
    return safeArray(data.allReadings).map(mapReadingCard).filter(function (c) { return c !== null; });
  }

  function getRecommendedReadingCard() {
    var data = getRuntimeReadingData();
    if (data.recommendedReading) {
      var card = mapReadingCard(data.recommendedReading);
      if (card) return card;
    }
    var all = getAllReadingCards();
    if (all.length > 0) return all[0];
    return null;
  }

  function getReadingCardById(readingId) {
    if (!readingId) return null;
    var all = getAllReadingCards();
    for (var i = 0; i < all.length; i++) {
      if (all[i].id === readingId) return all[i];
    }
    return null;
  }

  function getRawReadingById(readingId) {
    if (!readingId) return null;
    var data = getRuntimeReadingData();
    return findById(data.allReadings, readingId);
  }

  function getReadingTextById(readingId) {
    var raw = getRawReadingById(readingId);
    if (!raw) return "";
    return safeString(raw.text, "");
  }

  function getReadingComprehensionChecks(readingId) {
    var raw = getRawReadingById(readingId);
    if (!raw) return [];
    return safeArray(raw.comprehensionChecks).map(shallowClone);
  }

  function getReadingSpeakingPrompt(readingId) {
    var raw = getRawReadingById(readingId);
    if (!raw) return "";
    return safeString(raw.speakingPrompt, "");
  }

  function getReadingLevelSummary() {
    var data = getRuntimeReadingData();
    if (data.levelSummary && isPlainObject(data.levelSummary)) {
      return shallowClone(data.levelSummary);
    }
    return {};
  }

  function getReadingStats() {
    var data = getRuntimeReadingData();
    var all = getAllReadingCards();
    var levelSummary = getReadingLevelSummary();
    return {
      readingCount: all.length,
      runtimeReadingCount: safeNumber(data.readingCount, all.length),
      levelSummary: levelSummary,
      hasRecommended: getRecommendedReadingCard() !== null
    };
  }

  /* ── fallback ── */

  function getReadingPageViewModel(displayFallbackArticles) {
    var runtimeViewModel = mapReadingRuntimeToViewModel();
    var framework = typeof window !== "undefined" ? window.ReadingModuleFramework : null;
    var frameworkState = framework && typeof framework.getCurrentReadingModuleFrameworkState === "function"
      ? framework.getCurrentReadingModuleFrameworkState()
      : null;
    var contentRegistry = typeof window !== "undefined" ? window.ReadingContentRegistry : null;
    var userStateApi = typeof window !== "undefined" ? window.ReadingUserState : null;
    var registryArticles = contentRegistry && typeof contentRegistry.getAllReadingArticles === "function"
      ? safeArray(contentRegistry.getAllReadingArticles())
      : [];
    var fallbackArticles = safeArray(displayFallbackArticles);
    var frameworkItems = frameworkState && isPlainObject(frameworkState.registry)
      ? Object.keys(frameworkState.registry).map(function (id) { return frameworkState.registry[id]; })
      : [];
    var sourceItems = registryArticles.length > 0
      ? registryArticles
      : (fallbackArticles.length > 0
        ? fallbackArticles
        : (frameworkItems.length > 0 ? frameworkItems : runtimeViewModel.readingCards));

    var userProjection = userStateApi && typeof userStateApi.getReadingStateProjection === "function"
      ? userStateApi.getReadingStateProjection({ state: userStateApi.loadReadingUserState(), articles: sourceItems, now: new Date().toISOString() })
      : null;

    var progressRecords = frameworkState ? safeArray(frameworkState.progress) : [];
    var favorites = frameworkState ? safeArray(frameworkState.favorites) : [];
    var articleCards = sourceItems.map(function (item, index) {
      var id = safeString(item.id, "");
      var progressRecord = progressRecords.find(function (record) { return record && record.itemId === id; });
      var userItem = userProjection && safeArray(userProjection.articles).find(function (entry) { return entry.id === id; });
      var progress = safeNumber(userItem && userItem.progressPercent, safeNumber(item.progress, safeNumber(progressRecord && progressRecord.progress, 0)));
      return {
        id: id,
        title: safeString(item.title, ""),
        description: safeString(item.desc, safeString(item.description, safeString(item.textPreview, ""))),
        level: safeString(item.level, ""),
        category: safeString(item.cat, safeString(item.category, "all")),
        categoryLabel: safeString(item.categoryLabel, safeString(item.sub, safeString(item.topic, ""))),
        cover: safeString(item.cover, "cafe"),
        vocabulary: safeArray(item.vocab).slice(),
        wordCount: safeNumber(item.wordCount, 0),
        progress: progress,
        isRead: !!item.read || !!item.isCompleted || progress >= 100,
        isFavorite: favorites.indexOf(id) >= 0,
        detailTarget: "reader",
        source: registryArticles.length > 0 ? "reading_content_registry" : (fallbackArticles.length > 0 ? "display_fallback" : "reading_framework"),
        originalIndex: index
      };
    });

    var continueReading = userProjection && userProjection.continueReading
      ? articleCards.find(function (item) { return item.id === userProjection.continueReading.id; }) || null
      : null;
    var recommendedReading = userProjection && userProjection.recommendedReading
      ? articleCards.find(function (item) { return item.id === userProjection.recommendedReading.id; }) || null
      : articleCards[0] || null;
    return {
      pageName: "reading",
      source: registryArticles.length > 0 ? "reading_content_registry" : (fallbackArticles.length > 0 ? "display_fallback" : "reading_runtime"),
      fallbackUsed: !registryArticles.length && (fallbackArticles.length > 0 || !!runtimeViewModel.fallbackUsed),
      runtimeViewModel: runtimeViewModel,
      frameworkState: frameworkState,
      categories: frameworkState ? safeArray(frameworkState.categories).map(shallowClone) : [],
      levels: frameworkState ? safeArray(frameworkState.levels).map(shallowClone) : [],
      articleCards: articleCards,
      continueReading: continueReading,
      recommendedReading: recommendedReading,
      progressRecords: progressRecords.map(shallowClone),
      favorites: favorites.slice(),
      stats: frameworkState && isPlainObject(frameworkState.stats) ? shallowClone(frameworkState.stats) : runtimeViewModel.stats,
      detailEntry: { target: "reader", enabled: articleCards.length > 0 },
      dictionaryBoundary: {
        longPressEnabled: true,
        source: "mock_dictionary_fallback",
        realDictionaryApiConnected: false
      }
    };
  }

  function getReadingFallbackData() {
    var approvalState = getReadingApprovalState();
    return {
      pageName: "reading",
      runtimeAvailable: false,
      allReadings: [],
      recommendedReading: null,
      readingCount: 0,
      levelSummary: {},
      approvalState: approvalState,
      fallbackUsed: true
    };
  }

  /* ── ViewModel mapping ── */

  function mapReadingRuntimeToViewModel() {
    var data = getRuntimeReadingData();
    var approvalState = getReadingApprovalState();

    var readingCards = getAllReadingCards();
    var recommendedReadingCard = getRecommendedReadingCard();
    var stats = getReadingStats();

    return {
      pageName: "reading",
      runtimeAvailable: !!data.runtimeAvailable,
      fallbackUsed: !!data.fallbackUsed,
      readingCards: readingCards,
      recommendedReadingCard: recommendedReadingCard,
      stats: {
        readingCount: stats.readingCount,
        levelSummary: stats.levelSummary
      },
      approvalState: approvalState
    };
  }

  /* ── runtime state ── */

  function getReadingRuntimeWiringState() {
    var available = hasSource();
    var approvalState = getReadingApprovalState();
    var vm = mapReadingRuntimeToViewModel();
    return {
      runtimeName: RUNTIME_NAME,
      version: VERSION,
      status: STATUS,
      source: SOURCE,
      runtimeAvailable: available,
      readingCount: vm.stats.readingCount,
      hasRecommended: vm.recommendedReadingCard !== null,
      levelSummary: vm.stats.levelSummary,
      approvalState: approvalState,
      requiresUserReview: true,
      approvedForExpansion: false,
      contentExpansionEnabled: false,
      bulkGenerationEnabled: false,
      canEnterContentExpansion: false
    };
  }

  /* ── validation ── */

  function validateReadingRuntimeWiring() {
    var errors = [];

    var mounted = (typeof window !== "undefined" && window.ReadingRuntimeWiring) ||
                  (typeof module !== "undefined" && module.exports);
    if (!mounted) {
      errors.push("ReadingRuntimeWiring not mounted");
    }

    if (!hasSource()) {
      errors.push("PageRuntimeDataBinding not found");
    } else {
      var readingData = callSource("getReadingPageData");
      if (!readingData) {
        errors.push("PageRuntimeDataBinding not readable");
      }
    }

    var data = getRuntimeReadingData();
    if (!data || data.pageName !== "reading") {
      errors.push("reading runtime data not generatable");
    }

    var vm = mapReadingRuntimeToViewModel();
    if (!vm || vm.pageName !== "reading") {
      errors.push("reading view model not generatable");
    }

    if (!vm || !Array.isArray(vm.readingCards)) {
      errors.push("readingCards missing or invalid");
    }
    if (vm && vm.readingCards.length !== 2) {
      errors.push("readingCards count is not 2");
    }

    if (!vm || !vm.recommendedReadingCard) {
      errors.push("recommendedReadingCard missing");
    }

    if (!vm || !vm.stats) {
      errors.push("stats missing");
    }
    if (vm && vm.stats && vm.stats.readingCount !== 2) {
      errors.push("stats.readingCount is not 2");
    }
    if (vm && vm.stats && (!vm.stats.levelSummary || typeof vm.stats.levelSummary !== "object")) {
      errors.push("stats.levelSummary missing");
    }

    var all = getAllReadingCards();
    if (all.length !== 2) {
      errors.push("getAllReadingCards count is not 2");
    }
    var fieldsOk = all.every(function (c) {
      return c.hasOwnProperty("id") && c.hasOwnProperty("title") && c.hasOwnProperty("level") &&
             c.hasOwnProperty("topic") && c.hasOwnProperty("wordCount") && c.hasOwnProperty("textPreview") &&
             c.hasOwnProperty("comprehensionCheckCount") && c.hasOwnProperty("canStart");
    });
    if (!fieldsOk) {
      errors.push("reading card fields missing");
    }

    if (all.length > 0) {
      var first = all[0];
      var text = getReadingTextById(first.id);
      if (typeof text !== "string" || text.length === 0) {
        errors.push("getReadingTextById returns empty for existing id");
      }
      var checks = getReadingComprehensionChecks(first.id);
      if (!Array.isArray(checks) || checks.length === 0) {
        errors.push("getReadingComprehensionChecks returns empty for existing id");
      }
      var prompt = getReadingSpeakingPrompt(first.id);
      if (typeof prompt !== "string" || prompt.length === 0) {
        errors.push("getReadingSpeakingPrompt returns empty for existing id");
      }
    }

    if (getReadingCardById("non-existent-id-test") !== null) {
      errors.push("getReadingCardById should return null for unknown id");
    }
    if (getReadingTextById("non-existent-id-test") !== "") {
      errors.push("getReadingTextById should return empty string for unknown id");
    }

    var approval = getReadingApprovalState();
    if (!approval || approval.requiresUserReview !== true) {
      errors.push("requiresUserReview is not true");
    }
    if (!approval || approval.approvedForExpansion !== false) {
      errors.push("approvedForExpansion is not false");
    }
    if (!approval || approval.canEnterContentExpansion !== false) {
      errors.push("canEnterContentExpansion is not false");
    }

    var fb = getReadingFallbackData();
    if (!fb || fb.fallbackUsed !== true) {
      errors.push("reading fallback not generatable");
    }
    if (fb && fb.approvalState && fb.approvalState.canEnterContentExpansion !== false) {
      errors.push("fallback approves content expansion");
    }

    return {
      passed: errors.length === 0,
      errors: errors
    };
  }

  function resetReadingRuntimeWiring() {
    return getReadingRuntimeWiringState();
  }

  /* ── export ── */
  var api = {
    getReadingRuntimeWiringState: getReadingRuntimeWiringState,
    getRuntimeReadingData: getRuntimeReadingData,
    getAllReadingCards: getAllReadingCards,
    getRecommendedReadingCard: getRecommendedReadingCard,
    getReadingCardById: getReadingCardById,
    getReadingTextById: getReadingTextById,
    getReadingComprehensionChecks: getReadingComprehensionChecks,
    getReadingSpeakingPrompt: getReadingSpeakingPrompt,
    getReadingLevelSummary: getReadingLevelSummary,
    getReadingStats: getReadingStats,
    getReadingPageViewModel: getReadingPageViewModel,
    getReadingApprovalState: getReadingApprovalState,
    getReadingFallbackData: getReadingFallbackData,
    mapReadingRuntimeToViewModel: mapReadingRuntimeToViewModel,
    validateReadingRuntimeWiring: validateReadingRuntimeWiring,
    resetReadingRuntimeWiring: resetReadingRuntimeWiring
  };

  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (typeof window !== "undefined") window.ReadingRuntimeWiring = api;
})();
