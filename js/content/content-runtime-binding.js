(function () {
  "use strict";

  /* ── Content Runtime Binding v1 ──
   * Runtime content binding layer that reads SmallContentSeedV1
   * and exposes unified data interfaces for the App.
   * This is NOT Content Expansion v1.
   * This does NOT generate new content.
   * This does NOT modify seed content text.
   * canEnterContentExpansion() is always false.
   * Mounted at window.ContentRuntimeBinding.
   */

  var RUNTIME_NAME = "content_runtime_binding_v1";
  var VERSION = "1.0.0";
  var STATUS = "seed_bound_for_runtime";
  var SOURCE_PACK = "small-content-seed-v1.1";

  var LINKED_SYSTEMS = [
    "small_content_seed_v1",
    "content_pack_registry",
    "small_content_seed_framework",
    "content_style_schema_standard"
  ];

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
  function findById(items, id) {
    if (!Array.isArray(items)) return null;
    for (var i = 0; i < items.length; i++) {
      if (items[i] && items[i].id === id) return items[i];
    }
    return null;
  }

  /* ── source access ── */
  function getSource() {
    if (typeof window !== "undefined" && window.SmallContentSeedV1) {
      return window.SmallContentSeedV1;
    }
    if (typeof module !== "undefined" && module.exports) {
      try {
        var mod = require("./packs/small-content-seed-v1.js");
        if (mod) return mod;
      } catch (e) { /* fall through */ }
    }
    return null;
  }

  function hasSource() {
    return getSource() !== null;
  }

  function getPack() {
    var src = getSource();
    if (!src || typeof src.getSmallContentSeedPack !== "function") return null;
    try {
      return src.getSmallContentSeedPack();
    } catch (e) {
      return null;
    }
  }

  function getCourses() {
    var src = getSource();
    if (!src || typeof src.getSeedCourses !== "function") return [];
    try {
      return safeArray(src.getSeedCourses());
    } catch (e) {
      return [];
    }
  }

  function getReadings() {
    var src = getSource();
    if (!src || typeof src.getSeedReadings !== "function") return [];
    try {
      return safeArray(src.getSeedReadings());
    } catch (e) {
      return [];
    }
  }

  function getVocabulary() {
    var src = getSource();
    if (!src || typeof src.getSeedVocabulary !== "function") return [];
    try {
      return safeArray(src.getSeedVocabulary());
    } catch (e) {
      return [];
    }
  }

  function getPractice() {
    var src = getSource();
    if (!src || typeof src.getSeedPractice !== "function") return [];
    try {
      return safeArray(src.getSeedPractice());
    } catch (e) {
      return [];
    }
  }

  function getFeedback() {
    var src = getSource();
    if (!src || typeof src.getSeedFeedback !== "function") return [];
    try {
      return safeArray(src.getSeedFeedback());
    } catch (e) {
      return [];
    }
  }

  function getPackRecord() {
    var src = getSource();
    if (!src || typeof src.getSeedContentPackRecord !== "function") return null;
    try {
      return src.getSeedContentPackRecord();
    } catch (e) {
      return null;
    }
  }

  function getReviewSummary() {
    var src = getSource();
    if (!src || typeof src.getSeedReviewSummary !== "function") return null;
    try {
      return src.getSeedReviewSummary();
    } catch (e) {
      return null;
    }
  }

  /* ═══════════════════════════════════════════════
   *  API
   * ═══════════════════════════════════════════════ */

  function getContentRuntimeState() {
    var pack = getPack();
    var active = pack !== null;
    return {
      runtimeName: RUNTIME_NAME,
      version: VERSION,
      status: STATUS,
      sourcePack: SOURCE_PACK,
      realContentEnabled: active ? !!pack.realContentEnabled : false,
      requiresUserReview: true,
      approvedForExpansion: false,
      contentExpansionEnabled: false,
      bulkGenerationEnabled: false,
      activePackAvailable: active,
      counts: {
        courses: getCourses().length,
        readings: getReadings().length,
        vocabulary: getVocabulary().length,
        practice: getPractice().length,
        feedback: getFeedback().length
      },
      linkedSystems: LINKED_SYSTEMS.slice()
    };
  }

  function getActiveContentPack() {
    return getPack();
  }

  function getActiveContentPackRecord() {
    return getPackRecord();
  }

  function getRuntimeCourses() {
    return getCourses().map(shallowClone);
  }

  function getRuntimeReadings() {
    return getReadings().map(shallowClone);
  }

  function getRuntimeVocabulary() {
    return getVocabulary().map(shallowClone);
  }

  function getRuntimePractice() {
    return getPractice().map(shallowClone);
  }

  function getRuntimeFeedback() {
    return getFeedback().map(shallowClone);
  }

  function getRuntimeLessonById(id) {
    var item = findById(getCourses(), id);
    return item ? shallowClone(item) : null;
  }

  function getRuntimeReadingById(id) {
    var item = findById(getReadings(), id);
    return item ? shallowClone(item) : null;
  }

  function getRuntimeVocabularyById(id) {
    var item = findById(getVocabulary(), id);
    return item ? shallowClone(item) : null;
  }

  function getRuntimePracticeById(id) {
    var item = findById(getPractice(), id);
    return item ? shallowClone(item) : null;
  }

  function getRuntimeFeedbackById(id) {
    var item = findById(getFeedback(), id);
    return item ? shallowClone(item) : null;
  }

  /* ── deterministic recommendations ── */

  function getTodayRecommendedContent() {
    var courses = getCourses();
    var practice = getPractice();
    var readings = getReadings();
    var vocab = getVocabulary();

    var continueCourse = courses.length > 0 ? courses[0] : null;
    var todayPractice = null;
    for (var i = 0; i < practice.length; i++) {
      if (practice[i].type === "speaking" || practice[i].type === "pronunciation") {
        todayPractice = practice[i];
        break;
      }
    }
    if (!todayPractice && practice.length > 0) todayPractice = practice[0];
    var todayReading = readings.length > 0 ? readings[0] : null;
    var reviewVocabulary = vocab.slice(0, 3);

    return {
      continueCourse: continueCourse ? shallowClone(continueCourse) : null,
      todayPractice: todayPractice ? shallowClone(todayPractice) : null,
      todayReading: todayReading ? shallowClone(todayReading) : null,
      reviewVocabulary: reviewVocabulary.map(shallowClone)
    };
  }

  function getHomeRuntimeContent() {
    var rec = getTodayRecommendedContent();
    var courses = getCourses();
    var vocab = getVocabulary();
    var state = getContentApprovalState();

    var progressSnapshot = {
      totalCourses: courses.length,
      totalVocabulary: vocab.length,
      completedCourses: 0,
      learnedVocabulary: 0,
      streakDays: 0
    };

    return {
      continueCourse: rec.continueCourse,
      todayPractice: rec.todayPractice,
      todayReading: rec.todayReading,
      reviewVocabulary: rec.reviewVocabulary,
      progressSnapshot: progressSnapshot,
      approvalState: state
    };
  }

  function getPracticeRuntimeContent() {
    var practice = getPractice();
    var speaking = practice.filter(function (p) { return p.type === "speaking"; });
    var pronunciation = practice.filter(function (p) { return p.type === "pronunciation"; });
    var listening = practice.filter(function (p) { return p.type === "listening"; });
    var review = practice.filter(function (p) { return p.type === "review"; });
    var optionsBased = practice.filter(function (p) {
      return Array.isArray(p.options) && p.options.length > 0;
    });

    return {
      allPractice: practice.map(shallowClone),
      speakingPractice: speaking.map(shallowClone),
      pronunciationPractice: pronunciation.map(shallowClone),
      listeningPractice: listening.map(shallowClone),
      reviewPractice: review.map(shallowClone),
      optionsBasedPracticeCount: optionsBased.length,
      activePracticeCount: practice.length
    };
  }

  function getReadingRuntimeContent() {
    var readings = getReadings();
    var recommended = readings.length > 0 ? readings[0] : null;

    var levelSummary = {};
    readings.forEach(function (r) {
      var lv = r.level || "unknown";
      levelSummary[lv] = (levelSummary[lv] || 0) + 1;
    });

    return {
      allReadings: readings.map(shallowClone),
      recommendedReading: recommended ? shallowClone(recommended) : null,
      readingCount: readings.length,
      levelSummary: levelSummary
    };
  }

  function getVocabularyRuntimeContent() {
    var vocab = getVocabulary();
    var review = vocab.slice(0, 3);
    var expressions = vocab.filter(function (v) {
      return v.wordType === "expression" || v.wordType === "phrase";
    });

    var levelSummary = {};
    vocab.forEach(function (v) {
      var lv = v.level || "unknown";
      levelSummary[lv] = (levelSummary[lv] || 0) + 1;
    });

    return {
      allVocabulary: vocab.map(shallowClone),
      reviewVocabulary: review.map(shallowClone),
      vocabularyCount: vocab.length,
      expressionCount: expressions.length,
      levelSummary: levelSummary
    };
  }

  function getLessonRuntimeContent(courseId) {
    var courses = getCourses();
    var course = findById(courses, courseId);
    if (!course) {
      return {
        course: null,
        linkedVocabulary: [],
        linkedPractice: [],
        linkedFeedback: [],
        canStartLesson: false,
        requiresUserReview: true
      };
    }

    var vocabRefs = course.vocabularyRefs || [];
    var practiceRefs = course.practiceRefs || [];
    var feedbackRefs = course.feedbackRules || [];

    var allVocab = getVocabulary();
    var allPractice = getPractice();
    var allFeedback = getFeedback();

    var linkedVocabulary = allVocab.filter(function (v) {
      return vocabRefs.indexOf(v.id) !== -1;
    });
    var linkedPractice = allPractice.filter(function (p) {
      return practiceRefs.indexOf(p.id) !== -1;
    });
    var linkedFeedback = allFeedback.filter(function (f) {
      return feedbackRefs.indexOf(f.id) !== -1;
    });

    return {
      course: shallowClone(course),
      linkedVocabulary: linkedVocabulary.map(shallowClone),
      linkedPractice: linkedPractice.map(shallowClone),
      linkedFeedback: linkedFeedback.map(shallowClone),
      canStartLesson: true,
      requiresUserReview: true
    };
  }

  /* ── approval / expansion gate ── */

  function getContentApprovalState() {
    return {
      requiresUserReview: true,
      approvedForExpansion: false,
      contentExpansionEnabled: false,
      bulkGenerationEnabled: false,
      canEnterContentExpansion: false,
      reason: "Small Content Seed v1.1 is stable but not approved for expansion."
    };
  }

  function canEnterContentExpansion() {
    return false;
  }

  /* ── validation ── */

  function validateRuntimeBinding() {
    var errors = [];

    if (!hasSource()) {
      errors.push("SmallContentSeedV1 not found");
    } else {
      var pack = getPack();
      if (!pack) {
        errors.push("pack not readable");
      } else {
        if (!Array.isArray(pack.courses) || pack.courses.length !== 2) {
          errors.push("courses count is not 2");
        }
        if (!Array.isArray(pack.readings) || pack.readings.length !== 2) {
          errors.push("readings count is not 2");
        }
        if (!Array.isArray(pack.vocabulary) || pack.vocabulary.length !== 12) {
          errors.push("vocabulary count is not 12");
        }
        if (!Array.isArray(pack.practice) || pack.practice.length !== 10) {
          errors.push("practice count is not 10");
        }
        if (!Array.isArray(pack.feedback) || pack.feedback.length !== 8) {
          errors.push("feedback count is not 8");
        }
        if (pack.requiresUserReview !== true) {
          errors.push("requiresUserReview is not true");
        }
        if (pack.approvedForExpansion !== false) {
          errors.push("approvedForExpansion is not false");
        }
        if (pack.contentExpansionEnabled !== false) {
          errors.push("contentExpansionEnabled is not false");
        }
        if (pack.bulkGenerationEnabled !== false) {
          errors.push("bulkGenerationEnabled is not false");
        }
      }
    }

    if (canEnterContentExpansion() !== false) {
      errors.push("canEnterContentExpansion is not false");
    }

    var home = getHomeRuntimeContent();
    if (!home || !home.hasOwnProperty("continueCourse")) {
      errors.push("home runtime content not generatable");
    }

    var practiceRC = getPracticeRuntimeContent();
    if (!practiceRC || !practiceRC.hasOwnProperty("allPractice")) {
      errors.push("practice runtime content not generatable");
    }

    var readingRC = getReadingRuntimeContent();
    if (!readingRC || !readingRC.hasOwnProperty("allReadings")) {
      errors.push("reading runtime content not generatable");
    }

    var vocabRC = getVocabularyRuntimeContent();
    if (!vocabRC || !vocabRC.hasOwnProperty("allVocabulary")) {
      errors.push("vocabulary runtime content not generatable");
    }

    var courses = getCourses();
    var lessonRC = null;
    if (courses.length > 0) {
      lessonRC = getLessonRuntimeContent(courses[0].id);
      if (!lessonRC || !lessonRC.hasOwnProperty("linkedVocabulary")) {
        errors.push("lesson runtime content not generatable");
      }
    }

    var testId = "non-existent-id-test";
    if (getRuntimeLessonById(testId) !== null) {
      errors.push("getRuntimeLessonById should return null for unknown id");
    }
    if (getRuntimeReadingById(testId) !== null) {
      errors.push("getRuntimeReadingById should return null for unknown id");
    }
    if (getRuntimeVocabularyById(testId) !== null) {
      errors.push("getRuntimeVocabularyById should return null for unknown id");
    }
    if (getRuntimePracticeById(testId) !== null) {
      errors.push("getRuntimePracticeById should return null for unknown id");
    }
    if (getRuntimeFeedbackById(testId) !== null) {
      errors.push("getRuntimeFeedbackById should return null for unknown id");
    }

    return {
      passed: errors.length === 0,
      errors: errors
    };
  }

  function resetContentRuntimeBinding() {
    return getContentRuntimeState();
  }

  /* ── export ── */
  var api = {
    getContentRuntimeState: getContentRuntimeState,
    getActiveContentPack: getActiveContentPack,
    getActiveContentPackRecord: getActiveContentPackRecord,
    getRuntimeCourses: getRuntimeCourses,
    getRuntimeReadings: getRuntimeReadings,
    getRuntimeVocabulary: getRuntimeVocabulary,
    getRuntimePractice: getRuntimePractice,
    getRuntimeFeedback: getRuntimeFeedback,
    getRuntimeLessonById: getRuntimeLessonById,
    getRuntimeReadingById: getRuntimeReadingById,
    getRuntimeVocabularyById: getRuntimeVocabularyById,
    getRuntimePracticeById: getRuntimePracticeById,
    getRuntimeFeedbackById: getRuntimeFeedbackById,
    getTodayRecommendedContent: getTodayRecommendedContent,
    getHomeRuntimeContent: getHomeRuntimeContent,
    getPracticeRuntimeContent: getPracticeRuntimeContent,
    getReadingRuntimeContent: getReadingRuntimeContent,
    getVocabularyRuntimeContent: getVocabularyRuntimeContent,
    getLessonRuntimeContent: getLessonRuntimeContent,
    getContentApprovalState: getContentApprovalState,
    canEnterContentExpansion: canEnterContentExpansion,
    validateRuntimeBinding: validateRuntimeBinding,
    resetContentRuntimeBinding: resetContentRuntimeBinding
  };

  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (typeof window !== "undefined") window.ContentRuntimeBinding = api;
})();
