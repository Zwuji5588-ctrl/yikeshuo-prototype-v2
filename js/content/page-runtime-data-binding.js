(function () {
  "use strict";

  /* ── Page Runtime Data Binding v1 ──
   * Page data binding layer that reads ContentRuntimeBinding
   * and exposes page-consumable data for home / practice / reading / vocabulary / lesson.
   * This is NOT Content Expansion v1.
   * This does NOT generate new content.
   * This does NOT modify seed content.
   * This does NOT approve content.
   * canEnterContentExpansion stays false.
   * Mounted at window.PageRuntimeDataBinding.
   */

  var RUNTIME_NAME = "page_runtime_data_binding_v1";
  var VERSION = "1.0.0";
  var STATUS = "page_data_bound_to_runtime";
  var SOURCE = "content_runtime_binding_v1";

  var PAGE_NAMES = ["home", "practice", "reading", "vocabulary", "lesson"];

  /* ── helpers ── */
  function isPlainObject(value) {
    return value !== null && typeof value === "object" && !Array.isArray(value);
  }
  function safeArray(value) {
    return Array.isArray(value) ? value : [];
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
    if (typeof window !== "undefined" && window.ContentRuntimeBinding) {
      return window.ContentRuntimeBinding;
    }
    if (typeof module !== "undefined" && module.exports) {
      try {
        var mod = require("./content-runtime-binding.js");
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

  /* ── approval state (passthrough with safe fallback) ── */
  function getPageApprovalState() {
    var state = callSource("getContentApprovalState");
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
   *  Page Data APIs
   * ═══════════════════════════════════════════════ */

  function getHomePageData() {
    var available = hasSource();
    var approvalState = getPageApprovalState();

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
        source: SOURCE,
        fallbackUsed: true
      };
    }

    var home = callSource("getHomeRuntimeContent");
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
        source: SOURCE,
        fallbackUsed: true
      };
    }

    return {
      pageName: "home",
      runtimeAvailable: true,
      continueLearning: home.continueCourse ? shallowClone(home.continueCourse) : null,
      todayPractice: home.todayPractice ? shallowClone(home.todayPractice) : null,
      todayReading: home.todayReading ? shallowClone(home.todayReading) : null,
      reviewVocabulary: safeArray(home.reviewVocabulary).map(shallowClone),
      progressSnapshot: home.progressSnapshot ? shallowClone(home.progressSnapshot) : { totalCourses: 0, totalVocabulary: 0, completedCourses: 0, learnedVocabulary: 0, streakDays: 0 },
      approvalState: approvalState,
      source: SOURCE,
      fallbackUsed: false
    };
  }

  function getPracticePageData() {
    var available = hasSource();
    var approvalState = getPageApprovalState();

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

    var practice = callSource("getPracticeRuntimeContent");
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
      runtimeAvailable: true,
      allPractice: safeArray(practice.allPractice).map(shallowClone),
      speakingPractice: safeArray(practice.speakingPractice).map(shallowClone),
      pronunciationPractice: safeArray(practice.pronunciationPractice).map(shallowClone),
      listeningPractice: safeArray(practice.listeningPractice).map(shallowClone),
      reviewPractice: safeArray(practice.reviewPractice).map(shallowClone),
      optionsBasedPracticeCount: typeof practice.optionsBasedPracticeCount === "number" ? practice.optionsBasedPracticeCount : 0,
      activePracticeCount: typeof practice.activePracticeCount === "number" ? practice.activePracticeCount : 0,
      approvalState: approvalState,
      fallbackUsed: false
    };
  }

  function getReadingPageData() {
    var available = hasSource();
    var approvalState = getPageApprovalState();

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

    var reading = callSource("getReadingRuntimeContent");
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
      runtimeAvailable: true,
      allReadings: safeArray(reading.allReadings).map(shallowClone),
      recommendedReading: reading.recommendedReading ? shallowClone(reading.recommendedReading) : null,
      readingCount: typeof reading.readingCount === "number" ? reading.readingCount : 0,
      levelSummary: reading.levelSummary ? shallowClone(reading.levelSummary) : {},
      approvalState: approvalState,
      fallbackUsed: false
    };
  }

  function getVocabularyPageData() {
    var available = hasSource();
    var approvalState = getPageApprovalState();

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

    var vocab = callSource("getVocabularyRuntimeContent");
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
      runtimeAvailable: true,
      allVocabulary: safeArray(vocab.allVocabulary).map(shallowClone),
      reviewVocabulary: safeArray(vocab.reviewVocabulary).map(shallowClone),
      vocabularyCount: typeof vocab.vocabularyCount === "number" ? vocab.vocabularyCount : 0,
      expressionCount: typeof vocab.expressionCount === "number" ? vocab.expressionCount : 0,
      levelSummary: vocab.levelSummary ? shallowClone(vocab.levelSummary) : {},
      approvalState: approvalState,
      fallbackUsed: false
    };
  }

  function getLessonPageData(courseId) {
    var available = hasSource();
    var approvalState = getPageApprovalState();

    if (!available) {
      return {
        pageName: "lesson",
        runtimeAvailable: false,
        course: null,
        linkedVocabulary: [],
        linkedPractice: [],
        linkedFeedback: [],
        canStartLesson: false,
        requiresUserReview: true,
        approvalState: approvalState,
        fallbackUsed: true
      };
    }

    var lesson = callSource("getLessonRuntimeContent", [courseId]);
    if (!lesson || !isPlainObject(lesson)) {
      return {
        pageName: "lesson",
        runtimeAvailable: false,
        course: null,
        linkedVocabulary: [],
        linkedPractice: [],
        linkedFeedback: [],
        canStartLesson: false,
        requiresUserReview: true,
        approvalState: approvalState,
        fallbackUsed: true
      };
    }

    return {
      pageName: "lesson",
      runtimeAvailable: true,
      course: lesson.course ? shallowClone(lesson.course) : null,
      linkedVocabulary: safeArray(lesson.linkedVocabulary).map(shallowClone),
      linkedPractice: safeArray(lesson.linkedPractice).map(shallowClone),
      linkedFeedback: safeArray(lesson.linkedFeedback).map(shallowClone),
      canStartLesson: lesson.canStartLesson === true,
      requiresUserReview: lesson.requiresUserReview !== false,
      approvalState: approvalState,
      fallbackUsed: false
    };
  }

  /* ── entry / continue / card helpers ── */

  function getTodayEntryData() {
    var home = getHomePageData();
    var practice = getPracticePageData();
    var reading = getReadingPageData();
    return {
      course: home.continueLearning,
      practice: home.todayPractice || (practice.allPractice.length > 0 ? practice.allPractice[0] : null),
      reading: home.todayReading
    };
  }

  function getContinueLearningData() {
    var home = getHomePageData();
    return home.continueLearning;
  }

  function getRuntimeCardData() {
    return {
      home: getHomePageData(),
      practice: getPracticePageData(),
      reading: getReadingPageData(),
      vocabulary: getVocabularyPageData()
    };
  }

  /* ── fallback ── */

  function getPageFallbackData(pageName) {
    var approvalState = getPageApprovalState();
    if (pageName === "home") {
      return {
        pageName: "home",
        runtimeAvailable: false,
        continueLearning: null,
        todayPractice: null,
        todayReading: null,
        reviewVocabulary: [],
        progressSnapshot: { totalCourses: 0, totalVocabulary: 0, completedCourses: 0, learnedVocabulary: 0, streakDays: 0 },
        approvalState: approvalState,
        source: SOURCE,
        fallbackUsed: true
      };
    }
    if (pageName === "practice") {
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
    if (pageName === "reading") {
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
    if (pageName === "vocabulary") {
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
    if (pageName === "lesson") {
      return {
        pageName: "lesson",
        runtimeAvailable: false,
        course: null,
        linkedVocabulary: [],
        linkedPractice: [],
        linkedFeedback: [],
        canStartLesson: false,
        requiresUserReview: true,
        approvalState: approvalState,
        fallbackUsed: true
      };
    }
    return null;
  }

  /* ── runtime state ── */

  function getPageRuntimeState() {
    var available = hasSource();
    var approvalState = getPageApprovalState();
    var counts = { home: 0, practice: 0, reading: 0, vocabulary: 0, lesson: 0 };

    if (available) {
      var home = getHomePageData();
      var practice = getPracticePageData();
      var reading = getReadingPageData();
      var vocab = getVocabularyPageData();
      counts.home = home.continueLearning ? 1 : 0;
      counts.practice = practice.activePracticeCount;
      counts.reading = reading.readingCount;
      counts.vocabulary = vocab.vocabularyCount;
      counts.lesson = home.continueLearning ? 1 : 0;
    }

    return {
      runtimeName: RUNTIME_NAME,
      version: VERSION,
      status: STATUS,
      source: SOURCE,
      runtimeAvailable: available,
      pageNames: PAGE_NAMES.slice(),
      counts: counts,
      approvalState: approvalState,
      requiresUserReview: true,
      approvedForExpansion: false,
      contentExpansionEnabled: false,
      bulkGenerationEnabled: false,
      canEnterContentExpansion: false
    };
  }

  /* ── validation ── */

  function validatePageRuntimeDataBinding() {
    var errors = [];

    var mounted = (typeof window !== "undefined" && window.PageRuntimeDataBinding) ||
                  (typeof module !== "undefined" && module.exports);
    if (!mounted) {
      errors.push("PageRuntimeDataBinding not mounted");
    }

    if (!hasSource()) {
      errors.push("ContentRuntimeBinding not found");
    } else {
      var state = callSource("getContentRuntimeState");
      if (!state) {
        errors.push("ContentRuntimeBinding not readable");
      }
    }

    var home = getHomePageData();
    if (!home || home.pageName !== "home") {
      errors.push("home page data not generatable");
    }
    if (!home || !home.hasOwnProperty("continueLearning")) {
      errors.push("home continueLearning missing");
    }
    if (!home || !home.hasOwnProperty("todayPractice")) {
      errors.push("home todayPractice missing");
    }
    if (!home || !home.hasOwnProperty("todayReading")) {
      errors.push("home todayReading missing");
    }
    if (!home || !home.hasOwnProperty("reviewVocabulary")) {
      errors.push("home reviewVocabulary missing");
    }

    var practice = getPracticePageData();
    if (!practice || practice.pageName !== "practice") {
      errors.push("practice page data not generatable");
    }
    if (practice && practice.activePracticeCount !== 10) {
      errors.push("practice count is not 10");
    }
    if (practice && practice.optionsBasedPracticeCount !== 3) {
      errors.push("optionsBasedPracticeCount is not 3");
    }

    var reading = getReadingPageData();
    if (!reading || reading.pageName !== "reading") {
      errors.push("reading page data not generatable");
    }
    if (reading && reading.readingCount !== 2) {
      errors.push("reading count is not 2");
    }

    var vocab = getVocabularyPageData();
    if (!vocab || vocab.pageName !== "vocabulary") {
      errors.push("vocabulary page data not generatable");
    }
    if (vocab && vocab.vocabularyCount !== 12) {
      errors.push("vocabulary count is not 12");
    }
    if (vocab && vocab.expressionCount !== 2) {
      errors.push("expressionCount is not 2");
    }

    var courses = callSource("getRuntimeCourses");
    var lesson = null;
    if (Array.isArray(courses) && courses.length > 0) {
      lesson = getLessonPageData(courses[0].id);
      if (!lesson || lesson.pageName !== "lesson") {
        errors.push("lesson page data not generatable");
      }
      if (lesson && !lesson.hasOwnProperty("linkedVocabulary")) {
        errors.push("lesson linkedVocabulary missing");
      }
      if (lesson && !lesson.hasOwnProperty("linkedPractice")) {
        errors.push("lesson linkedPractice missing");
      }
      if (lesson && !lesson.hasOwnProperty("linkedFeedback")) {
        errors.push("lesson linkedFeedback missing");
      }
    }

    var approval = getPageApprovalState();
    if (!approval || approval.requiresUserReview !== true) {
      errors.push("requiresUserReview is not true");
    }
    if (!approval || approval.approvedForExpansion !== false) {
      errors.push("approvedForExpansion is not false");
    }
    if (!approval || approval.contentExpansionEnabled !== false) {
      errors.push("contentExpansionEnabled is not false");
    }
    if (!approval || approval.bulkGenerationEnabled !== false) {
      errors.push("bulkGenerationEnabled is not false");
    }
    if (!approval || approval.canEnterContentExpansion !== false) {
      errors.push("canEnterContentExpansion is not false");
    }

    var fbHome = getPageFallbackData("home");
    if (!fbHome || fbHome.fallbackUsed !== true) {
      errors.push("home fallback not generatable");
    }
    var fbPractice = getPageFallbackData("practice");
    if (!fbPractice || fbPractice.fallbackUsed !== true) {
      errors.push("practice fallback not generatable");
    }
    var fbReading = getPageFallbackData("reading");
    if (!fbReading || fbReading.fallbackUsed !== true) {
      errors.push("reading fallback not generatable");
    }
    var fbVocab = getPageFallbackData("vocabulary");
    if (!fbVocab || fbVocab.fallbackUsed !== true) {
      errors.push("vocabulary fallback not generatable");
    }
    var fbLesson = getPageFallbackData("lesson");
    if (!fbLesson || fbLesson.fallbackUsed !== true) {
      errors.push("lesson fallback not generatable");
    }
    if (fbHome && fbHome.approvalState && fbHome.approvalState.canEnterContentExpansion !== false) {
      errors.push("fallback approves content expansion");
    }

    var todayEntry = getTodayEntryData();
    if (!todayEntry || !todayEntry.hasOwnProperty("course") || !todayEntry.hasOwnProperty("practice") || !todayEntry.hasOwnProperty("reading")) {
      errors.push("today entry data not generatable");
    }

    var continueLearning = getContinueLearningData();
    if (continueLearning !== null && !isPlainObject(continueLearning)) {
      errors.push("continue learning data invalid");
    }

    var cards = getRuntimeCardData();
    if (!cards || !cards.home || !cards.practice || !cards.reading || !cards.vocabulary) {
      errors.push("runtime card data not generatable");
    }

    return {
      passed: errors.length === 0,
      errors: errors
    };
  }

  function resetPageRuntimeDataBinding() {
    return getPageRuntimeState();
  }

  /* ── export ── */
  var api = {
    getPageRuntimeState: getPageRuntimeState,
    getHomePageData: getHomePageData,
    getPracticePageData: getPracticePageData,
    getReadingPageData: getReadingPageData,
    getVocabularyPageData: getVocabularyPageData,
    getLessonPageData: getLessonPageData,
    getTodayEntryData: getTodayEntryData,
    getContinueLearningData: getContinueLearningData,
    getRuntimeCardData: getRuntimeCardData,
    getPageFallbackData: getPageFallbackData,
    getPageApprovalState: getPageApprovalState,
    validatePageRuntimeDataBinding: validatePageRuntimeDataBinding,
    resetPageRuntimeDataBinding: resetPageRuntimeDataBinding
  };

  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (typeof window !== "undefined") window.PageRuntimeDataBinding = api;
})();
