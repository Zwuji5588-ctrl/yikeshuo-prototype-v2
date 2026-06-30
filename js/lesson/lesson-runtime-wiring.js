(function () {
  "use strict";

  /* ── Lesson Runtime Wiring v1 ──
   * Lesson / course runtime wiring layer that reads PageRuntimeDataBinding
   * and exposes course / lesson page ViewModel for lessonCards /
   * currentLessonCard / linkedVocabulary / linkedPractice / linkedReading /
   * progressSummary.
   * This is NOT Content Expansion v1.
   * This does NOT generate new content.
   * This does NOT add new courses.
   * This does NOT modify course copy or learning steps.
   * This does NOT modify UI / DOM / layout.
   * This does NOT approve content.
   * canEnterContentExpansion stays false.
   * Mounted at window.LessonRuntimeWiring.
   */

  var RUNTIME_NAME = "lesson_runtime_wiring_v1";
  var VERSION = "1.0.0";
  var STATUS = "lesson_wired_to_runtime";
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
  function getPrimarySource() {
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

  function getSecondarySource() {
    /* Used only to obtain the course list, because PageRuntimeDataBinding
     * does not expose getCoursePageData(). This is the "compatible" fallback. */
    if (typeof window !== "undefined" && window.ContentRuntimeBinding) {
      return window.ContentRuntimeBinding;
    }
    if (typeof module !== "undefined" && module.exports) {
      try {
        var mod = require("../content/content-runtime-binding.js");
        if (mod) return mod;
      } catch (e) { /* fall through */ }
    }
    return null;
  }

  function hasPrimarySource() {
    return getPrimarySource() !== null;
  }

  function callPrimary(name, args) {
    var src = getPrimarySource();
    if (!src || typeof src[name] !== "function") return null;
    try {
      return src[name].apply(src, args || []);
    } catch (e) {
      return null;
    }
  }

  function callSecondary(name, args) {
    var src = getSecondarySource();
    if (!src || typeof src[name] !== "function") return null;
    try {
      return src[name].apply(src, args || []);
    } catch (e) {
      return null;
    }
  }

  /* ── course list ── */
  function getCourseList() {
    /* Prefer getCoursePageData if it ever exists (compatible). */
    var coursePage = callPrimary("getCoursePageData");
    if (coursePage && isPlainObject(coursePage) && Array.isArray(coursePage.allCourses)) {
      return coursePage.allCourses;
    }
    /* Fallback: read course list from ContentRuntimeBinding. */
    var courses = callSecondary("getRuntimeCourses");
    return safeArray(courses);
  }

  /* ── readings (for deriving linkedReading) ── */
  function getReadingList() {
    var readingPage = callPrimary("getReadingPageData");
    if (readingPage && isPlainObject(readingPage) && Array.isArray(readingPage.allReadings)) {
      return readingPage.allReadings;
    }
    var readings = callSecondary("getRuntimeReadings");
    return safeArray(readings);
  }

  /* ── approval state ── */
  function getLessonApprovalState() {
    var state = callPrimary("getPageApprovalState");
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
   *  Lesson Runtime Data APIs
   * ═══════════════════════════════════════════════ */

  function getRuntimeLessonData() {
    var available = hasPrimarySource();
    var approvalState = getLessonApprovalState();

    if (!available) {
      return {
        pageName: "lesson",
        runtimeAvailable: false,
        courses: [],
        lessonCount: 0,
        approvalState: approvalState,
        fallbackUsed: true
      };
    }

    var courses = getCourseList().map(shallowClone);
    return {
      pageName: "lesson",
      runtimeAvailable: true,
      courses: courses,
      lessonCount: courses.length,
      approvalState: approvalState,
      fallbackUsed: false
    };
  }

  /* ── step mapping ── */
  function mapSteps(rawSteps) {
    var steps = safeArray(rawSteps);
    return steps.map(function (s) {
      if (!isPlainObject(s)) return { type: "", instruction: "", content: "" };
      return {
        type: safeString(s.type, ""),
        instruction: safeString(s.instruction, ""),
        content: safeString(s.content, "")
      };
    });
  }

  /* ── linked reading derivation (by shared vocabulary) ── */
  function deriveLinkedReading(course) {
    if (!course) return [];
    var vocabRefs = safeArray(course.vocabularyRefs);
    if (vocabRefs.length === 0) return [];
    var readings = getReadingList();
    return readings.filter(function (r) {
      var keyVocab = safeArray(r.keyVocabulary);
      for (var i = 0; i < keyVocab.length; i++) {
        if (vocabRefs.indexOf(keyVocab[i]) !== -1) return true;
      }
      return false;
    }).map(shallowClone);
  }

  /* ── lesson card mapping ── */
  function mapLessonCard(course) {
    if (!course || !isPlainObject(course)) return null;

    var courseId = safeString(course.id, "");
    var lessonPage = callPrimary("getLessonPageData", [courseId]);

    var linkedVocabulary = [];
    var linkedPractice = [];
    var canStart = false;
    if (lessonPage && isPlainObject(lessonPage)) {
      linkedVocabulary = safeArray(lessonPage.linkedVocabulary).map(shallowClone);
      linkedPractice = safeArray(lessonPage.linkedPractice).map(shallowClone);
      canStart = lessonPage.canStartLesson === true;
    }

    var linkedReading = deriveLinkedReading(course);

    return {
      id: courseId,
      title: safeString(course.title, ""),
      subtitle: safeString(course.scenario, safeString(course.objective, "")),
      level: safeString(course.level, ""),
      estimatedMinutes: safeNumber(course.estimatedMinutes, 0),
      steps: mapSteps(course.steps),
      linkedVocabulary: linkedVocabulary,
      linkedPractice: linkedPractice,
      linkedReading: linkedReading,
      canStart: canStart,
      source: SOURCE
    };
  }

  function getAllLessonCards() {
    var data = getRuntimeLessonData();
    return safeArray(data.courses).map(mapLessonCard).filter(function (c) { return c !== null; });
  }

  function getCurrentLessonCard() {
    var all = getAllLessonCards();
    if (all.length === 0) return null;
    /* Prefer the first course as the "current" lesson (continue learning entry). */
    return all[0];
  }

  function getLessonCardById(lessonId) {
    if (!lessonId) return null;
    var all = getAllLessonCards();
    for (var i = 0; i < all.length; i++) {
      if (all[i].id === lessonId) return all[i];
    }
    return null;
  }

  function getLessonStepsById(lessonId) {
    var card = getLessonCardById(lessonId);
    if (!card) return [];
    return safeArray(card.steps);
  }

  function getLessonLinkedVocabulary(lessonId) {
    var card = getLessonCardById(lessonId);
    if (!card) return [];
    return safeArray(card.linkedVocabulary);
  }

  function getLessonLinkedPractice(lessonId) {
    var card = getLessonCardById(lessonId);
    if (!card) return [];
    return safeArray(card.linkedPractice);
  }

  function getLessonLinkedReading(lessonId) {
    var card = getLessonCardById(lessonId);
    if (!card) return [];
    return safeArray(card.linkedReading);
  }

  function getLessonProgressSummary() {
    var all = getAllLessonCards();
    var totalMinutes = 0;
    all.forEach(function (c) {
      totalMinutes += safeNumber(c.estimatedMinutes, 0);
    });
    return {
      totalLessons: all.length,
      availableLessons: all.length,
      completedLessons: 0,
      estimatedTotalMinutes: totalMinutes
    };
  }

  function getLessonStats() {
    var all = getAllLessonCards();
    var progress = getLessonProgressSummary();
    return {
      totalLessons: progress.totalLessons,
      availableLessons: progress.availableLessons,
      completedLessons: progress.completedLessons,
      estimatedTotalMinutes: progress.estimatedTotalMinutes
    };
  }

  /* ── fallback ── */
  function getLessonFallbackData() {
    var approvalState = getLessonApprovalState();
    return {
      pageName: "lesson",
      runtimeAvailable: false,
      courses: [],
      lessonCount: 0,
      approvalState: approvalState,
      fallbackUsed: true
    };
  }

  /* ── ViewModel mapping ── */
  function mapLessonRuntimeToViewModel() {
    var data = getRuntimeLessonData();
    var approvalState = getLessonApprovalState();

    var lessonCards = getAllLessonCards();
    var currentLessonCard = getCurrentLessonCard();
    var progressSummary = getLessonProgressSummary();
    var stats = getLessonStats();

    return {
      pageName: "lesson",
      runtimeAvailable: !!data.runtimeAvailable,
      fallbackUsed: !!data.fallbackUsed,
      lessonCards: lessonCards,
      currentLessonCard: currentLessonCard,
      progressSummary: progressSummary,
      stats: {
        totalLessons: stats.totalLessons,
        availableLessons: stats.availableLessons,
        completedLessons: stats.completedLessons,
        estimatedTotalMinutes: stats.estimatedTotalMinutes
      },
      approvalState: approvalState
    };
  }

  /* ── runtime state ── */
  function getLessonRuntimeWiringState() {
    var available = hasPrimarySource();
    var approvalState = getLessonApprovalState();
    var vm = mapLessonRuntimeToViewModel();
    return {
      runtimeName: RUNTIME_NAME,
      version: VERSION,
      status: STATUS,
      source: SOURCE,
      runtimeAvailable: available,
      totalLessons: vm.stats.totalLessons,
      availableLessons: vm.stats.availableLessons,
      completedLessons: vm.stats.completedLessons,
      estimatedTotalMinutes: vm.stats.estimatedTotalMinutes,
      approvalState: approvalState,
      requiresUserReview: true,
      approvedForExpansion: false,
      contentExpansionEnabled: false,
      bulkGenerationEnabled: false,
      canEnterContentExpansion: false
    };
  }

  /* ── validation ── */
  function validateLessonRuntimeWiring() {
    var errors = [];

    var mounted = (typeof window !== "undefined" && window.LessonRuntimeWiring) ||
                  (typeof module !== "undefined" && module.exports);
    if (!mounted) {
      errors.push("LessonRuntimeWiring not mounted");
    }

    if (!hasPrimarySource()) {
      errors.push("PageRuntimeDataBinding not found");
    } else {
      var lessonData = callPrimary("getLessonPageData");
      if (!lessonData) {
        errors.push("PageRuntimeDataBinding not readable");
      }
    }

    var data = getRuntimeLessonData();
    if (!data || data.pageName !== "lesson") {
      errors.push("lesson runtime data not generatable");
    }

    var vm = mapLessonRuntimeToViewModel();
    if (!vm || vm.pageName !== "lesson") {
      errors.push("lesson view model not generatable");
    }

    if (!vm || !Array.isArray(vm.lessonCards)) {
      errors.push("lessonCards missing or invalid");
    }
    if (vm && vm.lessonCards.length !== 2) {
      errors.push("lessonCards count is not 2");
    }

    if (!vm || !vm.currentLessonCard) {
      errors.push("currentLessonCard missing");
    }
    if (!vm || !vm.progressSummary) {
      errors.push("progressSummary missing");
    }
    if (vm && vm.stats && vm.stats.totalLessons !== 2) {
      errors.push("stats.totalLessons is not 2");
    }

    var all = getAllLessonCards();
    if (all.length !== 2) {
      errors.push("getAllLessonCards count is not 2");
    }
    var fieldsOk = all.every(function (c) {
      return c.hasOwnProperty("id") && c.hasOwnProperty("title") && c.hasOwnProperty("level") &&
             c.hasOwnProperty("estimatedMinutes") && c.hasOwnProperty("steps") &&
             c.hasOwnProperty("canStart") && c.hasOwnProperty("source");
    });
    if (!fieldsOk) {
      errors.push("lesson card fields missing");
    }

    if (all.length > 0) {
      var first = all[0];
      if (getLessonCardById(first.id) === null) {
        errors.push("getLessonCardById returns null for existing id");
      }
      if (!Array.isArray(getLessonStepsById(first.id))) {
        errors.push("getLessonStepsById does not return array");
      }
      if (!Array.isArray(getLessonLinkedVocabulary(first.id))) {
        errors.push("getLessonLinkedVocabulary does not return array");
      }
      if (!Array.isArray(getLessonLinkedPractice(first.id))) {
        errors.push("getLessonLinkedPractice does not return array");
      }
      if (!Array.isArray(getLessonLinkedReading(first.id))) {
        errors.push("getLessonLinkedReading does not return array");
      }
    }

    if (getLessonCardById("non-existent-id-test") !== null) {
      errors.push("getLessonCardById should return null for unknown id");
    }

    var approval = getLessonApprovalState();
    if (!approval || approval.requiresUserReview !== true) {
      errors.push("requiresUserReview is not true");
    }
    if (!approval || approval.approvedForExpansion !== false) {
      errors.push("approvedForExpansion is not false");
    }
    if (!approval || approval.canEnterContentExpansion !== false) {
      errors.push("canEnterContentExpansion is not false");
    }

    var fb = getLessonFallbackData();
    if (!fb || fb.fallbackUsed !== true) {
      errors.push("lesson fallback not generatable");
    }
    if (fb && fb.approvalState && fb.approvalState.canEnterContentExpansion !== false) {
      errors.push("fallback approves content expansion");
    }

    return {
      passed: errors.length === 0,
      errors: errors
    };
  }

  function resetLessonRuntimeWiring() {
    return getLessonRuntimeWiringState();
  }

  /* ── export ── */
  var api = {
    getLessonRuntimeWiringState: getLessonRuntimeWiringState,
    getRuntimeLessonData: getRuntimeLessonData,
    getAllLessonCards: getAllLessonCards,
    getCurrentLessonCard: getCurrentLessonCard,
    getLessonCardById: getLessonCardById,
    getLessonStepsById: getLessonStepsById,
    getLessonLinkedVocabulary: getLessonLinkedVocabulary,
    getLessonLinkedPractice: getLessonLinkedPractice,
    getLessonLinkedReading: getLessonLinkedReading,
    getLessonProgressSummary: getLessonProgressSummary,
    getLessonStats: getLessonStats,
    getLessonApprovalState: getLessonApprovalState,
    getLessonFallbackData: getLessonFallbackData,
    mapLessonRuntimeToViewModel: mapLessonRuntimeToViewModel,
    validateLessonRuntimeWiring: validateLessonRuntimeWiring,
    resetLessonRuntimeWiring: resetLessonRuntimeWiring
  };

  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (typeof window !== "undefined") window.LessonRuntimeWiring = api;
})();
