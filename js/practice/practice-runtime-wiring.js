(function () {
  "use strict";

  /* ── Practice Runtime Wiring v1 ──
   * Practice runtime wiring layer that reads PageRuntimeDataBinding
   * and exposes practice page ViewModel for speaking / pronunciation / listening / review / optionsBased.
   * This is NOT Content Expansion v1.
   * This does NOT generate new content.
   * This does NOT modify UI / DOM / layout.
   * This does NOT approve content.
   * canEnterContentExpansion stays false.
   * Mounted at window.PracticeRuntimeWiring.
   */

  var RUNTIME_NAME = "practice_runtime_wiring_v1";
  var VERSION = "1.0.0";
  var STATUS = "practice_wired_to_runtime";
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
  function getPracticeApprovalState() {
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
   *  Practice Runtime Data APIs
   * ═══════════════════════════════════════════════ */

  function getRuntimePracticeData() {
    var available = hasSource();
    var approvalState = getPracticeApprovalState();

    if (!available) {
      return {
        pageName: "practice",
        runtimeAvailable: false,
        allPractice: [],
        speakingPractice: [],
        pronunciationPractice: [],
        listeningPractice: [],
        reviewPractice: [],
        optionsBasedPracticeCount: 0,
        activePracticeCount: 0,
        approvalState: approvalState,
        fallbackUsed: true
      };
    }

    var practice = callSource("getPracticePageData");
    if (!practice || !isPlainObject(practice)) {
      return {
        pageName: "practice",
        runtimeAvailable: false,
        allPractice: [],
        speakingPractice: [],
        pronunciationPractice: [],
        listeningPractice: [],
        reviewPractice: [],
        optionsBasedPracticeCount: 0,
        activePracticeCount: 0,
        approvalState: approvalState,
        fallbackUsed: true
      };
    }

    return {
      pageName: "practice",
      runtimeAvailable: !!practice.runtimeAvailable,
      allPractice: safeArray(practice.allPractice).map(shallowClone),
      speakingPractice: safeArray(practice.speakingPractice).map(shallowClone),
      pronunciationPractice: safeArray(practice.pronunciationPractice).map(shallowClone),
      listeningPractice: safeArray(practice.listeningPractice).map(shallowClone),
      reviewPractice: safeArray(practice.reviewPractice).map(shallowClone),
      optionsBasedPracticeCount: safeNumber(practice.optionsBasedPracticeCount, 0),
      activePracticeCount: safeNumber(practice.activePracticeCount, 0),
      approvalState: approvalState,
      fallbackUsed: !!practice.fallbackUsed
    };
  }

  /* ── practice card mapping ── */

  function mapPracticeCard(raw) {
    if (!raw || !isPlainObject(raw)) return null;
    var options = safeArray(raw.options);
    return {
      id: safeString(raw.id, ""),
      title: safeString(raw.prompt, safeString(raw.type, "")),
      type: safeString(raw.type, ""),
      skill: safeString(raw.skill, ""),
      level: safeString(raw.level, ""),
      linkedContentType: safeString(raw.linkedContentType, ""),
      linkedContentId: safeString(raw.linkedContentId, ""),
      optionsBased: options.length > 0,
      canStart: !!raw.id,
      source: SOURCE
    };
  }

  function getAllPracticeCards() {
    var data = getRuntimePracticeData();
    return safeArray(data.allPractice).map(mapPracticeCard).filter(function (c) { return c !== null; });
  }

  function getSpeakingPracticeCards() {
    var data = getRuntimePracticeData();
    return safeArray(data.speakingPractice).map(mapPracticeCard).filter(function (c) { return c !== null; });
  }

  function getPronunciationPracticeCards() {
    var data = getRuntimePracticeData();
    return safeArray(data.pronunciationPractice).map(mapPracticeCard).filter(function (c) { return c !== null; });
  }

  function getListeningPracticeCards() {
    var data = getRuntimePracticeData();
    return safeArray(data.listeningPractice).map(mapPracticeCard).filter(function (c) { return c !== null; });
  }

  function getReviewPracticeCards() {
    var data = getRuntimePracticeData();
    var review = safeArray(data.reviewPractice);
    if (review.length === 0) {
      var all = safeArray(data.allPractice);
      review = all.filter(function (p) {
        if (p.type === "review") return true;
        if (typeof p.prompt === "string" && p.prompt.indexOf("复习") !== -1) return true;
        return false;
      });
    }
    return review.map(mapPracticeCard).filter(function (c) { return c !== null; });
  }

  function getOptionsBasedPracticeCards() {
    var all = getAllPracticeCards();
    return all.filter(function (c) { return c.optionsBased === true; });
  }

  function getRecommendedPracticeCard() {
    var speaking = getSpeakingPracticeCards();
    if (speaking.length > 0) return speaking[0];
    var all = getAllPracticeCards();
    if (all.length > 0) return all[0];
    return null;
  }

  function getPracticeCardById(practiceId) {
    if (!practiceId) return null;
    var all = getAllPracticeCards();
    for (var i = 0; i < all.length; i++) {
      if (all[i].id === practiceId) return all[i];
    }
    return null;
  }

  function getPracticeStats() {
    var data = getRuntimePracticeData();
    var all = getAllPracticeCards();
    var speaking = getSpeakingPracticeCards();
    var pronunciation = getPronunciationPracticeCards();
    var listening = getListeningPracticeCards();
    var review = getReviewPracticeCards();
    var optionsBased = getOptionsBasedPracticeCards();
    return {
      totalPractice: all.length,
      activePracticeCount: safeNumber(data.activePracticeCount, all.length),
      optionsBasedPracticeCount: optionsBased.length,
      speakingCount: speaking.length,
      pronunciationCount: pronunciation.length,
      listeningCount: listening.length,
      reviewCount: review.length
    };
  }

  /* ── fallback ── */

  function buildVocabularyMemoryProjection(state) {
    try {
      var api = typeof window !== "undefined" ? window.VocabularyMemoryConsumerProjection : null;
      if (!api || typeof api.buildVocabularyMemoryConsumerProjection !== "function") return null;
      return api.buildVocabularyMemoryConsumerProjection({
        memoryItems: state && state.memoryItems || {},
        legacyWords: window.STORE?.getJSON?.(window.STORE.KEYS.WORDS, {}) || {},
        now: new Date().toISOString()
      });
    } catch (e) {
      return null;
    }
  }

  function getPracticeRecommendationViewModel() {
    var learningStateApi = typeof window !== "undefined" ? window.LearningState : null;
    var practiceEngine = typeof window !== "undefined" ? window.PracticeEngine : null;
    var reinforcementEngine = typeof window !== "undefined" ? window.ReinforcementEngine : null;
    var state = learningStateApi && typeof learningStateApi.getLearningState === "function"
      ? learningStateApi.getLearningState()
      : null;
    var fallbackState = state || {
      pendingRescuePacks: [],
      weakChunks: [],
      completedRescuePacks: [],
      lightReviews: []
    };
    var vocabularyMemoryProjection = buildVocabularyMemoryProjection(fallbackState);
    fallbackState = Object.assign({}, fallbackState, {
      vocabularyMemoryProjection: vocabularyMemoryProjection,
      vocabularyRecommendationSignals: vocabularyMemoryProjection && vocabularyMemoryProjection.recommendationSignals || null
    });
    var recommendations = practiceEngine && typeof practiceEngine.getRecommendations === "function"
      ? practiceEngine.getRecommendations(fallbackState)
      : [];
    var topRecommendation = recommendations[0] || null;
    var reviewHistory = safeArray(fallbackState.reviewHistory).length
      ? safeArray(fallbackState.reviewHistory).map(shallowClone)
      : safeArray(fallbackState.completedRescuePacks)
        .concat(safeArray(fallbackState.lightReviews))
        .map(shallowClone);

    return {
      source: state && practiceEngine ? "learning_state_practice_engine" : "display_fallback",
      fallbackUsed: !(state && practiceEngine),
      recommendations: recommendations.map(shallowClone),
      topRecommendation: topRecommendation ? shallowClone(topRecommendation) : null,
      continueTask: topRecommendation ? {
        taskId: safeString(topRecommendation.taskId, safeString(topRecommendation.practiceId, "")),
        type: safeString(topRecommendation.type, "default"),
        actionLabel: safeString(topRecommendation.actionLabel, ""),
        canStart: !!(topRecommendation.taskId || topRecommendation.practiceId || topRecommendation.type)
      } : null,
      pendingRescuePacks: safeArray(fallbackState.pendingRescuePacks).map(shallowClone),
      weakChunks: safeArray(fallbackState.weakChunks).slice(),
      reviewHistory: reviewHistory,
      pendingTask: reinforcementEngine && typeof reinforcementEngine.getPendingTask === "function"
        ? reinforcementEngine.getPendingTask()
        : null,
      cleanupPolicy: {
        rescuePack: "ReinforcementEngine.resolveTask + LearningState.completeRescuePack",
        lightReview: "ReinforcementEngine.resolveTask + LearningState.resolveWeakChunk"
      }
    };
  }

  function getPracticeFallbackData() {
    var approvalState = getPracticeApprovalState();
    return {
      pageName: "practice",
      runtimeAvailable: false,
      allPractice: [],
      speakingPractice: [],
      pronunciationPractice: [],
      listeningPractice: [],
      reviewPractice: [],
      optionsBasedPracticeCount: 0,
      activePracticeCount: 0,
      approvalState: approvalState,
      fallbackUsed: true
    };
  }

  /* ── ViewModel mapping ── */

  function mapPracticeRuntimeToViewModel() {
    var data = getRuntimePracticeData();
    var approvalState = getPracticeApprovalState();

    var practiceCards = getAllPracticeCards();
    var speaking = getSpeakingPracticeCards();
    var pronunciation = getPronunciationPracticeCards();
    var listening = getListeningPracticeCards();
    var review = getReviewPracticeCards();
    var optionsBased = getOptionsBasedPracticeCards();
    var recommended = getRecommendedPracticeCard();
    var stats = getPracticeStats();

    return {
      pageName: "practice",
      runtimeAvailable: !!data.runtimeAvailable,
      fallbackUsed: !!data.fallbackUsed,
      practiceCards: practiceCards,
      sections: {
        speaking: speaking,
        pronunciation: pronunciation,
        listening: listening,
        review: review,
        optionsBased: optionsBased
      },
      recommendedPracticeCard: recommended,
      stats: stats,
      approvalState: approvalState
    };
  }

  /* ── runtime state ── */

  function getPracticeRuntimeWiringState() {
    var available = hasSource();
    var approvalState = getPracticeApprovalState();
    var vm = mapPracticeRuntimeToViewModel();
    return {
      runtimeName: RUNTIME_NAME,
      version: VERSION,
      status: STATUS,
      source: SOURCE,
      runtimeAvailable: available,
      totalPractice: vm.stats.totalPractice,
      speakingCount: vm.stats.speakingCount,
      pronunciationCount: vm.stats.pronunciationCount,
      listeningCount: vm.stats.listeningCount,
      reviewCount: vm.stats.reviewCount,
      optionsBasedPracticeCount: vm.stats.optionsBasedPracticeCount,
      approvalState: approvalState,
      requiresUserReview: true,
      approvedForExpansion: false,
      contentExpansionEnabled: false,
      bulkGenerationEnabled: false,
      canEnterContentExpansion: false
    };
  }

  /* ── validation ── */

  function validatePracticeRuntimeWiring() {
    var errors = [];

    var mounted = (typeof window !== "undefined" && window.PracticeRuntimeWiring) ||
                  (typeof module !== "undefined" && module.exports);
    if (!mounted) {
      errors.push("PracticeRuntimeWiring not mounted");
    }

    if (!hasSource()) {
      errors.push("PageRuntimeDataBinding not found");
    } else {
      var practiceData = callSource("getPracticePageData");
      if (!practiceData) {
        errors.push("PageRuntimeDataBinding not readable");
      }
    }

    var data = getRuntimePracticeData();
    if (!data || data.pageName !== "practice") {
      errors.push("practice runtime data not generatable");
    }

    var vm = mapPracticeRuntimeToViewModel();
    if (!vm || vm.pageName !== "practice") {
      errors.push("practice view model not generatable");
    }

    if (!vm || !Array.isArray(vm.practiceCards)) {
      errors.push("practiceCards missing or invalid");
    }
    if (vm && vm.practiceCards.length !== 10) {
      errors.push("practiceCards count is not 10");
    }

    if (!vm || !vm.sections || !Array.isArray(vm.sections.speaking)) {
      errors.push("speaking section missing");
    }
    if (!vm || !vm.sections || !Array.isArray(vm.sections.pronunciation)) {
      errors.push("pronunciation section missing");
    }
    if (!vm || !vm.sections || !Array.isArray(vm.sections.listening)) {
      errors.push("listening section missing");
    }
    if (!vm || !vm.sections || !Array.isArray(vm.sections.review)) {
      errors.push("review section missing");
    }
    if (!vm || !vm.sections || !Array.isArray(vm.sections.optionsBased)) {
      errors.push("optionsBased section missing");
    }
    if (vm && vm.sections && vm.sections.optionsBased.length !== 3) {
      errors.push("optionsBased count is not 3");
    }

    if (!vm || !vm.recommendedPracticeCard) {
      errors.push("recommendedPracticeCard missing");
    }

    if (!vm || !vm.stats) {
      errors.push("stats missing");
    }
    if (vm && vm.stats && vm.stats.totalPractice !== 10) {
      errors.push("stats.totalPractice is not 10");
    }
    if (vm && vm.stats && vm.stats.speakingCount < 1) {
      errors.push("speakingCount is less than 1");
    }
    if (vm && vm.stats && vm.stats.pronunciationCount < 1) {
      errors.push("pronunciationCount is less than 1");
    }
    if (vm && vm.stats && vm.stats.listeningCount < 1) {
      errors.push("listeningCount is less than 1");
    }
    if (vm && vm.stats && vm.stats.reviewCount < 1) {
      errors.push("reviewCount is less than 1");
    }

    var approval = getPracticeApprovalState();
    if (!approval || approval.requiresUserReview !== true) {
      errors.push("requiresUserReview is not true");
    }
    if (!approval || approval.approvedForExpansion !== false) {
      errors.push("approvedForExpansion is not false");
    }
    if (!approval || approval.canEnterContentExpansion !== false) {
      errors.push("canEnterContentExpansion is not false");
    }

    var fb = getPracticeFallbackData();
    if (!fb || fb.fallbackUsed !== true) {
      errors.push("practice fallback not generatable");
    }
    if (fb && fb.approvalState && fb.approvalState.canEnterContentExpansion !== false) {
      errors.push("fallback approves content expansion");
    }

    return {
      passed: errors.length === 0,
      errors: errors
    };
  }

  function resetPracticeRuntimeWiring() {
    return getPracticeRuntimeWiringState();
  }

  /* ── export ── */
  function getAdaptiveListeningAdapter() {
    if (typeof window === "undefined") return null;
    if (window.__adaptiveListeningPracticeAdapter) return window.__adaptiveListeningPracticeAdapter;
    if (window.__adaptiveListeningPracticeVerticalSlice &&
        typeof window.__adaptiveListeningPracticeVerticalSlice.getAdapter === "function") {
      return window.__adaptiveListeningPracticeVerticalSlice.getAdapter();
    }
    if (window.PracticeRuntimeAdapter &&
        typeof window.PracticeRuntimeAdapter.createBrowserPracticeRuntimeAdapter === "function") {
      try {
        window.__adaptiveListeningPracticeAdapter =
          window.PracticeRuntimeAdapter.createBrowserPracticeRuntimeAdapter(window);
        return window.__adaptiveListeningPracticeAdapter;
      } catch (error) {
        return null;
      }
    }
    return null;
  }

  function getAdaptiveListeningOpportunity() {
    var adapter = getAdaptiveListeningAdapter();
    if (!adapter || typeof adapter.inspectListeningOpportunity !== "function") {
      return { available: false, reason: "adaptive_listening_unavailable" };
    }
    return adapter.inspectListeningOpportunity();
  }

  function getAdaptiveListeningViewModel() {
    var adapter = getAdaptiveListeningAdapter();
    if (!adapter || typeof adapter.getListeningViewModel !== "function") {
      return { visible: false, status: "unavailable" };
    }
    return adapter.getListeningViewModel();
  }

  function startAdaptiveListeningPractice(options) {
    var adapter = getAdaptiveListeningAdapter();
    if (!adapter || typeof adapter.startListeningPractice !== "function") {
      return { started: false, reason: "adaptive_listening_unavailable" };
    }
    return adapter.startListeningPractice(options || {});
  }

  function markAdaptiveListeningPlaybackCompleted(payload) {
    var adapter = getAdaptiveListeningAdapter();
    if (!adapter || typeof adapter.markPlaybackCompleted !== "function") {
      return { played: false, reason: "adaptive_listening_unavailable" };
    }
    return adapter.markPlaybackCompleted(payload || {});
  }

  function submitAdaptiveListeningAnswer(payload) {
    var adapter = getAdaptiveListeningAdapter();
    if (!adapter || typeof adapter.submitListeningAnswer !== "function") {
      return { submitted: false, reason: "adaptive_listening_unavailable" };
    }
    return adapter.submitListeningAnswer(payload || {});
  }

  function resetAdaptiveListeningPractice() {
    var adapter = getAdaptiveListeningAdapter();
    if (!adapter || typeof adapter.resetListeningPractice !== "function") {
      return { status: "unavailable" };
    }
    return adapter.resetListeningPractice();
  }

  function getAdaptiveVocabularyOpportunity() {
    var adapter = getAdaptiveListeningAdapter();
    if (!adapter || typeof adapter.inspectVocabularyOpportunity !== "function") {
      return { available: false, reason: "adaptive_vocabulary_unavailable" };
    }
    return adapter.inspectVocabularyOpportunity();
  }

  function getAdaptiveVocabularyViewModel() {
    var adapter = getAdaptiveListeningAdapter();
    if (!adapter || typeof adapter.getVocabularyViewModel !== "function") {
      return { visible: false, status: "unavailable" };
    }
    return adapter.getVocabularyViewModel();
  }

  function getAdaptiveVocabularyRuntimeState() {
    var adapter = getAdaptiveListeningAdapter();
    if (!adapter || typeof adapter.getRuntimeState !== "function") {
      return { status: "unavailable", session: null };
    }
    return adapter.getRuntimeState();
  }

  function startAdaptiveVocabularyPractice(options) {
    var adapter = getAdaptiveListeningAdapter();
    if (!adapter || typeof adapter.startVocabularyPractice !== "function") {
      return { started: false, reason: "adaptive_vocabulary_unavailable" };
    }
    return adapter.startVocabularyPractice(options || {});
  }

  function submitAdaptiveVocabularyAnswer(payload) {
    var adapter = getAdaptiveListeningAdapter();
    if (!adapter || typeof adapter.submitVocabularyAnswer !== "function") {
      return { submitted: false, reason: "adaptive_vocabulary_unavailable" };
    }
    return adapter.submitVocabularyAnswer(payload || {});
  }

  function getAdaptiveGrammarOpportunity() {
    var adapter = getAdaptiveListeningAdapter();
    if (!adapter || typeof adapter.inspectGrammarOpportunity !== "function") {
      return { available: false, reason: "adaptive_grammar_unavailable" };
    }
    return adapter.inspectGrammarOpportunity();
  }

  function getAdaptiveGrammarViewModel() {
    var adapter = getAdaptiveListeningAdapter();
    if (!adapter || typeof adapter.getGrammarViewModel !== "function") {
      return { visible: false, status: "unavailable" };
    }
    return adapter.getGrammarViewModel();
  }

  function startAdaptiveGrammarPractice(options) {
    var adapter = getAdaptiveListeningAdapter();
    if (!adapter || typeof adapter.startGrammarPractice !== "function") {
      return { started: false, reason: "adaptive_grammar_unavailable" };
    }
    return adapter.startGrammarPractice(options || {});
  }

  function submitAdaptiveGrammarAnswer(payload) {
    var adapter = getAdaptiveListeningAdapter();
    if (!adapter || typeof adapter.submitGrammarAnswer !== "function") {
      return { submitted: false, reason: "adaptive_grammar_unavailable" };
    }
    return adapter.submitGrammarAnswer(payload || {});
  }

  var api = {
    getPracticeRuntimeWiringState: getPracticeRuntimeWiringState,
    getRuntimePracticeData: getRuntimePracticeData,
    getAllPracticeCards: getAllPracticeCards,
    getSpeakingPracticeCards: getSpeakingPracticeCards,
    getPronunciationPracticeCards: getPronunciationPracticeCards,
    getListeningPracticeCards: getListeningPracticeCards,
    getReviewPracticeCards: getReviewPracticeCards,
    getOptionsBasedPracticeCards: getOptionsBasedPracticeCards,
    getRecommendedPracticeCard: getRecommendedPracticeCard,
    getPracticeCardById: getPracticeCardById,
    getPracticeStats: getPracticeStats,
    getPracticeRecommendationViewModel: getPracticeRecommendationViewModel,
    getPracticeApprovalState: getPracticeApprovalState,
    getPracticeFallbackData: getPracticeFallbackData,
    mapPracticeRuntimeToViewModel: mapPracticeRuntimeToViewModel,
    getAdaptiveListeningOpportunity: getAdaptiveListeningOpportunity,
    getAdaptiveListeningViewModel: getAdaptiveListeningViewModel,
    startAdaptiveListeningPractice: startAdaptiveListeningPractice,
    markAdaptiveListeningPlaybackCompleted: markAdaptiveListeningPlaybackCompleted,
    submitAdaptiveListeningAnswer: submitAdaptiveListeningAnswer,
    resetAdaptiveListeningPractice: resetAdaptiveListeningPractice,
    getAdaptiveVocabularyOpportunity: getAdaptiveVocabularyOpportunity,
    getAdaptiveVocabularyViewModel: getAdaptiveVocabularyViewModel,
    getAdaptiveVocabularyRuntimeState: getAdaptiveVocabularyRuntimeState,
    startAdaptiveVocabularyPractice: startAdaptiveVocabularyPractice,
    submitAdaptiveVocabularyAnswer: submitAdaptiveVocabularyAnswer,
    getAdaptiveGrammarOpportunity: getAdaptiveGrammarOpportunity,
    getAdaptiveGrammarViewModel: getAdaptiveGrammarViewModel,
    startAdaptiveGrammarPractice: startAdaptiveGrammarPractice,
    submitAdaptiveGrammarAnswer: submitAdaptiveGrammarAnswer,
    validatePracticeRuntimeWiring: validatePracticeRuntimeWiring,
    resetPracticeRuntimeWiring: resetPracticeRuntimeWiring
  };

  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (typeof window !== "undefined") window.PracticeRuntimeWiring = api;
})();
