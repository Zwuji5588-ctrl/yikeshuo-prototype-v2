(function () {
  "use strict";

  /* ── Home Runtime Wiring v1 ──
   * Home runtime wiring layer that reads PageRuntimeDataBinding
   * and exposes home page ViewModel for continue learning / today practice / today reading / review vocabulary.
   * This is NOT Content Expansion v1.
   * This does NOT generate new content.
   * This does NOT modify UI / DOM / layout.
   * This does NOT approve content.
   * canEnterContentExpansion stays false.
   * Mounted at window.HomeRuntimeWiring.
   */

  var RUNTIME_NAME = "home_runtime_wiring_v1";
  var VERSION = "1.0.0";
  var STATUS = "home_wired_to_runtime";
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
  function getHomeApprovalState() {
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
   *  Home Runtime Data APIs
   * ═══════════════════════════════════════════════ */

  function getRuntimeHomeData() {
    var available = hasSource();
    var approvalState = getHomeApprovalState();

    if (!available) {
      return {
        pageName: "home",
        runtimeAvailable: false,
        continueLearning: null,
        todayPractice: null,
        todayReading: null,
        reviewVocabulary: [],
        progressSnapshot: { totalCourses: 0, totalVocabulary: 0, completedCourses: 0, learnedVocabulary: 0, streakDays: 0 },
        approvalState: approvalState,
        fallbackUsed: true
      };
    }

    var home = callSource("getHomePageData");
    if (!home || !isPlainObject(home)) {
      return {
        pageName: "home",
        runtimeAvailable: false,
        continueLearning: null,
        todayPractice: null,
        todayReading: null,
        reviewVocabulary: [],
        progressSnapshot: { totalCourses: 0, totalVocabulary: 0, completedCourses: 0, learnedVocabulary: 0, streakDays: 0 },
        approvalState: approvalState,
        fallbackUsed: true
      };
    }

    return {
      pageName: "home",
      runtimeAvailable: !!home.runtimeAvailable,
      continueLearning: home.continueLearning ? shallowClone(home.continueLearning) : null,
      todayPractice: home.todayPractice ? shallowClone(home.todayPractice) : null,
      todayReading: home.todayReading ? shallowClone(home.todayReading) : null,
      reviewVocabulary: safeArray(home.reviewVocabulary).map(shallowClone),
      progressSnapshot: home.progressSnapshot ? shallowClone(home.progressSnapshot) : { totalCourses: 0, totalVocabulary: 0, completedCourses: 0, learnedVocabulary: 0, streakDays: 0 },
      approvalState: approvalState,
      fallbackUsed: !!home.fallbackUsed
    };
  }

  function getContinueLearningCardData() {
    var home = getRuntimeHomeData();
    var course = home.continueLearning;
    if (!course) {
      return {
        title: "",
        subtitle: "",
        level: "",
        estimatedMinutes: 0,
        courseId: "",
        canStart: false
      };
    }
    return {
      title: safeString(course.title, ""),
      subtitle: safeString(course.objective, safeString(course.scenario, "")),
      level: safeString(course.level, ""),
      estimatedMinutes: safeNumber(course.estimatedMinutes, 0),
      courseId: safeString(course.id, ""),
      canStart: true
    };
  }

  function getTodayPracticeCardData() {
    var home = getRuntimeHomeData();
    var practice = home.todayPractice;
    if (!practice) {
      return {
        title: "",
        type: "",
        skill: "",
        practiceId: ""
      };
    }
    return {
      title: safeString(practice.prompt, safeString(practice.type, "")),
      type: safeString(practice.type, ""),
      skill: safeString(practice.skill, ""),
      practiceId: safeString(practice.id, "")
    };
  }

  function getTodayReadingCardData() {
    var home = getRuntimeHomeData();
    var reading = home.todayReading;
    if (!reading) {
      return {
        title: "",
        level: "",
        wordCount: 0,
        readingId: ""
      };
    }
    return {
      title: safeString(reading.title, ""),
      level: safeString(reading.level, ""),
      wordCount: safeNumber(reading.wordCount, 0),
      readingId: safeString(reading.id, "")
    };
  }

  function getReviewVocabularyCardData() {
    var home = getRuntimeHomeData();
    var vocab = safeArray(home.reviewVocabulary);
    var words = vocab.map(function (v) {
      return {
        word: safeString(v.word, ""),
        meaningZh: safeString(v.meaningZh, ""),
        vocabularyId: safeString(v.id, "")
      };
    });
    return {
      count: words.length,
      words: words
    };
  }

  function getHomeProgressSnapshot() {
    var home = getRuntimeHomeData();
    return home.progressSnapshot ? shallowClone(home.progressSnapshot) : { totalCourses: 0, totalVocabulary: 0, completedCourses: 0, learnedVocabulary: 0, streakDays: 0 };
  }

  /* ── fallback ── */

  function getHomeFallbackData() {
    var approvalState = getHomeApprovalState();
    return {
      pageName: "home",
      runtimeAvailable: false,
      continueLearning: null,
      todayPractice: null,
      todayReading: null,
      reviewVocabulary: [],
      progressSnapshot: { totalCourses: 0, totalVocabulary: 0, completedCourses: 0, learnedVocabulary: 0, streakDays: 0 },
      approvalState: approvalState,
      fallbackUsed: true
    };
  }

  /* ── ViewModel mapping ── */

  function mapHomeRuntimeToViewModel() {
    var home = getRuntimeHomeData();
    var approvalState = getHomeApprovalState();

    var continueLearningCard = getContinueLearningCardData();
    var todayPracticeCard = getTodayPracticeCardData();
    var todayReadingCard = getTodayReadingCardData();
    var reviewVocabularyCard = getReviewVocabularyCardData();
    var progressSnapshot = getHomeProgressSnapshot();

    return {
      pageName: "home",
      runtimeAvailable: !!home.runtimeAvailable,
      fallbackUsed: !!home.fallbackUsed,
      continueLearningCard: continueLearningCard,
      todayPracticeCard: todayPracticeCard,
      todayReadingCard: todayReadingCard,
      reviewVocabularyCard: reviewVocabularyCard,
      progressSnapshot: progressSnapshot,
      approvalState: approvalState
    };
  }

  /* ── runtime state ── */

  function getHomeRuntimeWiringState() {
    var available = hasSource();
    var approvalState = getHomeApprovalState();
    var vm = mapHomeRuntimeToViewModel();
    return {
      runtimeName: RUNTIME_NAME,
      version: VERSION,
      status: STATUS,
      source: SOURCE,
      runtimeAvailable: available,
      hasContinueLearning: vm.continueLearningCard.canStart,
      hasTodayPractice: !!vm.todayPracticeCard.practiceId,
      hasTodayReading: !!vm.todayReadingCard.readingId,
      reviewVocabularyCount: vm.reviewVocabularyCard.count,
      approvalState: approvalState,
      requiresUserReview: true,
      approvedForExpansion: false,
      contentExpansionEnabled: false,
      bulkGenerationEnabled: false,
      canEnterContentExpansion: false
    };
  }

  /* ── validation ── */

  function validateHomeRuntimeWiring() {
    var errors = [];

    var mounted = (typeof window !== "undefined" && window.HomeRuntimeWiring) ||
                  (typeof module !== "undefined" && module.exports);
    if (!mounted) {
      errors.push("HomeRuntimeWiring not mounted");
    }

    if (!hasSource()) {
      errors.push("PageRuntimeDataBinding not found");
    } else {
      var homeData = callSource("getHomePageData");
      if (!homeData) {
        errors.push("PageRuntimeDataBinding not readable");
      }
    }

    var home = getRuntimeHomeData();
    if (!home || home.pageName !== "home") {
      errors.push("home runtime data not generatable");
    }

    var vm = mapHomeRuntimeToViewModel();
    if (!vm || vm.pageName !== "home") {
      errors.push("home view model not generatable");
    }

    if (!vm || !vm.continueLearningCard || !vm.continueLearningCard.hasOwnProperty("title")) {
      errors.push("continueLearningCard missing or invalid");
    }
    if (!vm || !vm.continueLearningCard || !vm.continueLearningCard.hasOwnProperty("courseId")) {
      errors.push("continueLearningCard courseId missing");
    }

    if (!vm || !vm.todayPracticeCard || !vm.todayPracticeCard.hasOwnProperty("practiceId")) {
      errors.push("todayPracticeCard practiceId missing");
    }

    if (!vm || !vm.todayReadingCard || !vm.todayReadingCard.hasOwnProperty("readingId")) {
      errors.push("todayReadingCard readingId missing");
    }

    if (!vm || !vm.reviewVocabularyCard || !vm.reviewVocabularyCard.hasOwnProperty("count")) {
      errors.push("reviewVocabularyCard count missing");
    }
    if (vm && vm.reviewVocabularyCard && vm.reviewVocabularyCard.count !== 3) {
      errors.push("reviewVocabularyCard count is not 3");
    }

    if (!vm || !vm.progressSnapshot) {
      errors.push("progressSnapshot missing");
    }

    var approval = getHomeApprovalState();
    if (!approval || approval.requiresUserReview !== true) {
      errors.push("requiresUserReview is not true");
    }
    if (!approval || approval.approvedForExpansion !== false) {
      errors.push("approvedForExpansion is not false");
    }
    if (!approval || approval.canEnterContentExpansion !== false) {
      errors.push("canEnterContentExpansion is not false");
    }

    var fb = getHomeFallbackData();
    if (!fb || fb.fallbackUsed !== true) {
      errors.push("home fallback not generatable");
    }
    if (fb && fb.approvalState && fb.approvalState.canEnterContentExpansion !== false) {
      errors.push("fallback approves content expansion");
    }

    return {
      passed: errors.length === 0,
      errors: errors
    };
  }

  function resetHomeRuntimeWiring() {
    return getHomeRuntimeWiringState();
  }

  /* ── export ── */
  var api = {
    getHomeRuntimeWiringState: getHomeRuntimeWiringState,
    getRuntimeHomeData: getRuntimeHomeData,
    getContinueLearningCardData: getContinueLearningCardData,
    getTodayPracticeCardData: getTodayPracticeCardData,
    getTodayReadingCardData: getTodayReadingCardData,
    getReviewVocabularyCardData: getReviewVocabularyCardData,
    getHomeProgressSnapshot: getHomeProgressSnapshot,
    getHomeApprovalState: getHomeApprovalState,
    getHomeFallbackData: getHomeFallbackData,
    mapHomeRuntimeToViewModel: mapHomeRuntimeToViewModel,
    validateHomeRuntimeWiring: validateHomeRuntimeWiring,
    resetHomeRuntimeWiring: resetHomeRuntimeWiring
  };

  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (typeof window !== "undefined") window.HomeRuntimeWiring = api;
})();
