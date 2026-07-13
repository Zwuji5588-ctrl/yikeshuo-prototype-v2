(function () {
  "use strict";

  /* ── Vocabulary Runtime Wiring v1 ──
   * Vocabulary runtime wiring layer that reads PageRuntimeDataBinding
   * and exposes vocabulary page / review vocabulary / Flutter vocabulary module
   * ViewModel for vocabularyCards / reviewVocabularyCards / levelSummary / topicSummary.
   * This is NOT Content Expansion v1.
   * This does NOT generate new content.
   * This does NOT add new words.
   * This does NOT modify UI / DOM / layout.
   * This does NOT approve content.
   * canEnterContentExpansion stays false.
   * Mounted at window.VocabularyRuntimeWiring.
   */

  var RUNTIME_NAME = "vocabulary_runtime_wiring_v1";
  var VERSION = "1.0.0";
  var STATUS = "vocabulary_wired_to_runtime";
  var SOURCE = "page_runtime_data_binding_v1";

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
  function getVocabularyApprovalState() {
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
   *  Vocabulary Runtime Data APIs
   * ═══════════════════════════════════════════════ */

  function getRuntimeVocabularyData() {
    var available = hasSource();
    var approvalState = getVocabularyApprovalState();

    if (!available) {
      return {
        pageName: "vocabulary",
        runtimeAvailable: false,
        allVocabulary: [],
        reviewVocabulary: [],
        vocabularyCount: 0,
        expressionCount: 0,
        levelSummary: {},
        approvalState: approvalState,
        fallbackUsed: true
      };
    }

    var vocab = callSource("getVocabularyPageData");
    if (!vocab || !isPlainObject(vocab)) {
      return {
        pageName: "vocabulary",
        runtimeAvailable: false,
        allVocabulary: [],
        reviewVocabulary: [],
        vocabularyCount: 0,
        expressionCount: 0,
        levelSummary: {},
        approvalState: approvalState,
        fallbackUsed: true
      };
    }

    return {
      pageName: "vocabulary",
      runtimeAvailable: !!vocab.runtimeAvailable,
      allVocabulary: safeArray(vocab.allVocabulary).map(shallowClone),
      reviewVocabulary: safeArray(vocab.reviewVocabulary).map(shallowClone),
      vocabularyCount: safeNumber(vocab.vocabularyCount, 0),
      expressionCount: safeNumber(vocab.expressionCount, 0),
      levelSummary: vocab.levelSummary ? shallowClone(vocab.levelSummary) : {},
      approvalState: approvalState,
      fallbackUsed: !!vocab.fallbackUsed
    };
  }

  /* ── vocabulary card mapping ── */

  function deriveTopic(raw) {
    var tags = safeArray(raw.reviewTags);
    if (tags.length > 0 && typeof tags[0] === "string" && tags[0]) {
      return tags[0];
    }
    return safeString(raw.sourceType, "");
  }

  function deriveLinkedContent(raw) {
    var courseIds = safeArray(raw.linkedCourseIds);
    var readingIds = safeArray(raw.linkedReadingIds);
    if (courseIds.length > 0) {
      return { linkedContentType: "course", linkedContentId: safeString(courseIds[0], "") };
    }
    if (readingIds.length > 0) {
      return { linkedContentType: "reading", linkedContentId: safeString(readingIds[0], "") };
    }
    return { linkedContentType: "", linkedContentId: "" };
  }

  function mapVocabularyCard(raw) {
    if (!raw || !isPlainObject(raw)) return null;
    var linked = deriveLinkedContent(raw);
    var reviewStatus = safeString(raw.reviewStatus, "");
    return {
      id: safeString(raw.id, ""),
      word: safeString(raw.word, ""),
      meaning: safeString(raw.meaningZh, ""),
      phonetic: safeString(raw.pronunciationHint, ""),
      level: safeString(raw.level, ""),
      topic: deriveTopic(raw),
      example: safeString(raw.example, ""),
      linkedContentType: linked.linkedContentType,
      linkedContentId: linked.linkedContentId,
      needsReview: reviewStatus === "draft_for_user_review" || reviewStatus === "",
      canReview: !!raw.id,
      source: SOURCE
    };
  }

  function getAllVocabularyCards() {
    var data = getRuntimeVocabularyData();
    return safeArray(data.allVocabulary).map(mapVocabularyCard).filter(function (c) { return c !== null; });
  }

  function getReviewVocabularyCards() {
    var data = getRuntimeVocabularyData();
    var reviewRaw = safeArray(data.reviewVocabulary);
    if (reviewRaw.length > 0) {
      return reviewRaw.map(mapVocabularyCard).filter(function (c) { return c !== null; });
    }
    var all = getAllVocabularyCards();
    return all.slice(0, 3);
  }

  function getVocabularyCardById(vocabularyId) {
    if (!vocabularyId) return null;
    var all = getAllVocabularyCards();
    for (var i = 0; i < all.length; i++) {
      if (all[i].id === vocabularyId) return all[i];
    }
    return null;
  }

  function getVocabularyCardByWord(word) {
    if (!word) return null;
    var all = getAllVocabularyCards();
    var target = String(word);
    for (var i = 0; i < all.length; i++) {
      if (String(all[i].word) === target) return all[i];
    }
    return null;
  }

  function getVocabularyLevelSummary() {
    var data = getRuntimeVocabularyData();
    if (data.levelSummary && isPlainObject(data.levelSummary)) {
      return shallowClone(data.levelSummary);
    }
    return {};
  }

  function getVocabularyTopicSummary() {
    var all = getAllVocabularyCards();
    var summary = {};
    all.forEach(function (c) {
      var topic = c.topic || "unknown";
      summary[topic] = (summary[topic] || 0) + 1;
    });
    return summary;
  }

  function getVocabularyStats() {
    var data = getRuntimeVocabularyData();
    var all = getAllVocabularyCards();
    var review = getReviewVocabularyCards();
    var levelSummary = getVocabularyLevelSummary();
    var topicSummary = getVocabularyTopicSummary();
    return {
      totalVocabulary: all.length,
      runtimeVocabularyCount: safeNumber(data.vocabularyCount, all.length),
      reviewVocabularyCount: review.length,
      expressionCount: safeNumber(data.expressionCount, 0),
      levelSummary: levelSummary,
      topicSummary: topicSummary
    };
  }

  /* ── fallback ── */

  function getVocabularyFallbackData() {
    var approvalState = getVocabularyApprovalState();
    return {
      pageName: "vocabulary",
      runtimeAvailable: false,
      allVocabulary: [],
      reviewVocabulary: [],
      vocabularyCount: 0,
      expressionCount: 0,
      levelSummary: {},
      approvalState: approvalState,
      fallbackUsed: true
    };
  }

  /* ── ViewModel mapping ── */

  function mapVocabularyRuntimeToViewModel() {
    var data = getRuntimeVocabularyData();
    var approvalState = getVocabularyApprovalState();

    var vocabularyCards = getAllVocabularyCards();
    var reviewVocabularyCards = getReviewVocabularyCards();
    var stats = getVocabularyStats();

    return {
      pageName: "vocabulary",
      runtimeAvailable: !!data.runtimeAvailable,
      fallbackUsed: !!data.fallbackUsed,
      vocabularyCards: vocabularyCards,
      reviewVocabularyCards: reviewVocabularyCards,
      stats: {
        totalVocabulary: stats.totalVocabulary,
        reviewVocabularyCount: stats.reviewVocabularyCount,
        levelSummary: stats.levelSummary,
        topicSummary: stats.topicSummary
      },
      approvalState: approvalState
    };
  }

  /* ── runtime state ── */

  function getVocabularyRuntimeWiringState() {
    var available = hasSource();
    var approvalState = getVocabularyApprovalState();
    var vm = mapVocabularyRuntimeToViewModel();
    return {
      runtimeName: RUNTIME_NAME,
      version: VERSION,
      status: STATUS,
      source: SOURCE,
      runtimeAvailable: available,
      totalVocabulary: vm.stats.totalVocabulary,
      reviewVocabularyCount: vm.stats.reviewVocabularyCount,
      levelSummary: vm.stats.levelSummary,
      topicSummary: vm.stats.topicSummary,
      approvalState: approvalState,
      requiresUserReview: true,
      approvedForExpansion: false,
      contentExpansionEnabled: false,
      bulkGenerationEnabled: false,
      canEnterContentExpansion: false
    };
  }

  /* ── validation ── */

  function validateVocabularyRuntimeWiring() {
    var errors = [];

    var mounted = (typeof window !== "undefined" && window.VocabularyRuntimeWiring) ||
                  (typeof module !== "undefined" && module.exports);
    if (!mounted) {
      errors.push("VocabularyRuntimeWiring not mounted");
    }

    if (!hasSource()) {
      errors.push("PageRuntimeDataBinding not found");
    } else {
      var vocabData = callSource("getVocabularyPageData");
      if (!vocabData) {
        errors.push("PageRuntimeDataBinding not readable");
      }
    }

    var data = getRuntimeVocabularyData();
    if (!data || data.pageName !== "vocabulary") {
      errors.push("vocabulary runtime data not generatable");
    }

    var vm = mapVocabularyRuntimeToViewModel();
    if (!vm || vm.pageName !== "vocabulary") {
      errors.push("vocabulary view model not generatable");
    }

    if (!vm || !Array.isArray(vm.vocabularyCards)) {
      errors.push("vocabularyCards missing or invalid");
    }
    if (vm && vm.vocabularyCards.length !== 12) {
      errors.push("vocabularyCards count is not 12");
    }

    if (!vm || !Array.isArray(vm.reviewVocabularyCards)) {
      errors.push("reviewVocabularyCards missing or invalid");
    }
    if (vm && vm.reviewVocabularyCards.length !== 3) {
      errors.push("reviewVocabularyCards count is not 3");
    }

    if (!vm || !vm.stats) {
      errors.push("stats missing");
    }
    if (vm && vm.stats && vm.stats.totalVocabulary !== 12) {
      errors.push("stats.totalVocabulary is not 12");
    }
    if (vm && vm.stats && vm.stats.reviewVocabularyCount !== 3) {
      errors.push("stats.reviewVocabularyCount is not 3");
    }
    if (vm && vm.stats && (!vm.stats.levelSummary || typeof vm.stats.levelSummary !== "object")) {
      errors.push("stats.levelSummary missing");
    }
    if (vm && vm.stats && (!vm.stats.topicSummary || typeof vm.stats.topicSummary !== "object")) {
      errors.push("stats.topicSummary missing");
    }

    var all = getAllVocabularyCards();
    if (all.length !== 12) {
      errors.push("getAllVocabularyCards count is not 12");
    }
    var fieldsOk = all.every(function (c) {
      return c.hasOwnProperty("id") && c.hasOwnProperty("word") && c.hasOwnProperty("meaning") &&
             c.hasOwnProperty("level") && c.hasOwnProperty("canReview") && c.hasOwnProperty("source");
    });
    if (!fieldsOk) {
      errors.push("vocabulary card fields missing");
    }

    if (all.length > 0) {
      var first = all[0];
      if (getVocabularyCardById(first.id) === null) {
        errors.push("getVocabularyCardById returns null for existing id");
      }
      if (getVocabularyCardByWord(first.word) === null) {
        errors.push("getVocabularyCardByWord returns null for existing word");
      }
    }

    if (getVocabularyCardById("non-existent-id-test") !== null) {
      errors.push("getVocabularyCardById should return null for unknown id");
    }
    if (getVocabularyCardByWord("non-existent-word-test") !== null) {
      errors.push("getVocabularyCardByWord should return null for unknown word");
    }

    var approval = getVocabularyApprovalState();
    if (!approval || approval.requiresUserReview !== true) {
      errors.push("requiresUserReview is not true");
    }
    if (!approval || approval.approvedForExpansion !== false) {
      errors.push("approvedForExpansion is not false");
    }
    if (!approval || approval.canEnterContentExpansion !== false) {
      errors.push("canEnterContentExpansion is not false");
    }

    var fb = getVocabularyFallbackData();
    if (!fb || fb.fallbackUsed !== true) {
      errors.push("vocabulary fallback not generatable");
    }
    if (fb && fb.approvalState && fb.approvalState.canEnterContentExpansion !== false) {
      errors.push("fallback approves content expansion");
    }

    return {
      passed: errors.length === 0,
      errors: errors
    };
  }

  function resetVocabularyRuntimeWiring() {
    return getVocabularyRuntimeWiringState();
  }

  /* ── export ── */
  var api = {
    getVocabularyRuntimeWiringState: getVocabularyRuntimeWiringState,
    getRuntimeVocabularyData: getRuntimeVocabularyData,
    getAllVocabularyCards: getAllVocabularyCards,
    getReviewVocabularyCards: getReviewVocabularyCards,
    getVocabularyCardById: getVocabularyCardById,
    getVocabularyCardByWord: getVocabularyCardByWord,
    getVocabularyLevelSummary: getVocabularyLevelSummary,
    getVocabularyTopicSummary: getVocabularyTopicSummary,
    getVocabularyStats: getVocabularyStats,
    getVocabularyApprovalState: getVocabularyApprovalState,
    getVocabularyFallbackData: getVocabularyFallbackData,
    mapVocabularyRuntimeToViewModel: mapVocabularyRuntimeToViewModel,
    validateVocabularyRuntimeWiring: validateVocabularyRuntimeWiring,
    resetVocabularyRuntimeWiring: resetVocabularyRuntimeWiring
  };

  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (typeof window !== "undefined") window.VocabularyRuntimeWiring = api;
})();
