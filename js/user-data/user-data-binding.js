(function () {
  "use strict";

  /* ── User Data Binding v1 ──
   * Binding layer between module memory state and Local Persistence Adapter.
   * Mock-only: persistenceEnabled=false by default, driver=memory, no real backend.
   * Mounted at window.UserDataBinding.
   */

  var VERSION = "1.0.0";
  var STATE_TYPE = "user_data_binding";
  var SOURCE = "user_data_binding_v1";
  var DEFAULT_USER_ID = "mock-user";
  var DEFAULT_DRIVER = "memory";
  var SNAPSHOT_TYPE = "user_data_snapshot";

  var SUPPORTED_SOURCES = [
    "home_learning_state",
    "lesson_completion",
    "practice_activity",
    "reading_progress",
    "vocabulary_review",
    "profile_growth",
    "user_preferences",
    "app_runtime",
  ];

  var SOURCE_TO_NAMESPACE = {
    home_learning_state: "home_learning_state",
    lesson_completion: "lesson_completion",
    practice_activity: "practice_activity",
    reading_progress: "reading_progress",
    vocabulary_review: "vocabulary_review",
    profile_growth: "profile_growth",
    user_preferences: "user_preferences",
    app_runtime: "app_runtime",
  };

  var LINKED_SYSTEMS = [
    "home_learning_state",
    "lesson_completion",
    "practice_module_framework",
    "reading_module_framework",
    "vocabulary_review_framework",
    "profile_growth_summary",
    "local_persistence_adapter",
  ];

  /* ── helpers ── */
  function isPlainObject(value) {
    return value !== null && typeof value === "object" && !Array.isArray(value);
  }
  function nowISO() { return new Date().toISOString(); }
  function safeString(value, fallback) {
    return typeof value === "string" && value ? value : fallback;
  }
  function safeNumber(value, fallback) {
    return typeof value === "number" && !isNaN(value) ? value : fallback;
  }
  function safeBool(value, fallback) {
    return typeof value === "boolean" ? value : fallback;
  }
  function safeArray(value) {
    return Array.isArray(value) ? value : [];
  }
  function safeObj(value, fallback) {
    return isPlainObject(value) ? value : fallback;
  }
  function uid(prefix) {
    return prefix + "-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 8);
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

  /* ── config ── */
  function getDefaultUserDataBindingConfig() {
    return {
      bindingVersion: VERSION,
      stateType: STATE_TYPE,
      userId: DEFAULT_USER_ID,
      status: "mock",
      persistenceEnabled: false,
      defaultDriver: DEFAULT_DRIVER,
      supportedSources: SUPPORTED_SOURCES.slice(),
      linkedSystems: LINKED_SYSTEMS.slice(),
      source: SOURCE,
    };
  }

  function getSupportedBindingSources() {
    return SUPPORTED_SOURCES.slice();
  }

  /* ── state ── */
  function createUserDataBindingState(initialData) {
    var cfg = getDefaultUserDataBindingConfig();
    var value = isPlainObject(initialData) ? initialData : {};
    var state = {
      stateType: STATE_TYPE,
      version: VERSION,
      userId: safeString(value.userId, DEFAULT_USER_ID),
      status: safeString(value.status, "mock"),
      persistenceEnabled: safeBool(value.persistenceEnabled, false),
      defaultDriver: safeString(value.defaultDriver, DEFAULT_DRIVER),
      bindings: Array.isArray(value.bindings) ? value.bindings.slice() : [],
      snapshots: Array.isArray(value.snapshots) ? value.snapshots.slice() : [],
      syncResults: Array.isArray(value.syncResults) ? value.syncResults.slice() : [],
      supportedSources: SUPPORTED_SOURCES.slice(),
      linkedSystems: LINKED_SYSTEMS.slice(),
      summary: {
        totalBindings: 0,
        totalSnapshots: 0,
        totalSyncResults: 0,
        persistenceEnabled: false,
      },
      source: SOURCE,
      lastUpdatedAt: nowISO(),
    };
    state.summary = getUserDataBindingSummary(state);
    return state;
  }

  function getUserDataBindingSummary(state) {
    var s = isPlainObject(state) ? state : {};
    var bindings = safeArray(s.bindings);
    var snapshots = safeArray(s.snapshots);
    var syncResults = safeArray(s.syncResults);
    return {
      totalBindings: bindings.length,
      totalSnapshots: snapshots.length,
      totalSyncResults: syncResults.length,
      persistenceEnabled: safeBool(s.persistenceEnabled, false),
    };
  }

  /* ── binding record ── */
  function createBindingRecord(input) {
    var value = isPlainObject(input) ? input : {};
    var source = safeString(value.source, "home_learning_state");
    var now = nowISO();
    return {
      id: safeString(value.id, uid("udb-record")),
      source: source,
      namespace: safeString(value.namespace, SOURCE_TO_NAMESPACE[source] || source),
      bindingType: safeString(value.bindingType, "record"),
      status: safeString(value.status, "mock"),
      mapperName: safeString(value.mapperName, ""),
      persistenceEnabled: safeBool(value.persistenceEnabled, false),
      createdAt: safeString(value.createdAt, now),
      updatedAt: safeString(value.updatedAt, now),
    };
  }

  /* ── binding snapshot ── */
  function createBindingSnapshot(input) {
    var value = isPlainObject(input) ? input : {};
    var source = safeString(value.source, "home_learning_state");
    var payload = safeObj(value.payload, {});
    return {
      id: safeString(value.id, uid("udb-snapshot")),
      source: source,
      namespace: safeString(value.namespace, SOURCE_TO_NAMESPACE[source] || source),
      snapshotType: safeString(value.snapshotType, SNAPSHOT_TYPE),
      payload: shallowClone(payload),
      status: safeString(value.status, "mock"),
      recordCount: safeNumber(value.recordCount, estimateRecordCount(payload)),
      createdAt: safeString(value.createdAt, nowISO()),
    };
  }

  function estimateRecordCount(payload) {
    if (Array.isArray(payload)) return payload.length;
    if (isPlainObject(payload)) {
      var keys = Object.keys(payload);
      var max = 0;
      for (var i = 0; i < keys.length; i++) {
        var v = payload[keys[i]];
        if (Array.isArray(v) && v.length > max) max = v.length;
      }
      return max;
    }
    return 0;
  }

  /* ── module binding ── */
  function createModuleBinding(input) {
    var value = isPlainObject(input) ? input : {};
    var source = safeString(value.source, "home_learning_state");
    var now = nowISO();
    return {
      id: safeString(value.id, uid("udb-binding")),
      source: source,
      namespace: safeString(value.namespace, SOURCE_TO_NAMESPACE[source] || source),
      status: safeString(value.status, "active"),
      readMode: safeString(value.readMode, "memory"),
      writeMode: safeString(value.writeMode, "memory"),
      persistenceEnabled: safeBool(value.persistenceEnabled, false),
      mapperName: safeString(value.mapperName, ""),
      sourceVersion: safeString(value.sourceVersion, "1.0.0"),
      createdAt: safeString(value.createdAt, now),
    };
  }

  /* ── binding registry on state ── */
  function registerModuleBinding(input) {
    var value = isPlainObject(input) ? input : {};
    var state = isPlainObject(value.state) ? value.state : createUserDataBindingState();
    var binding = isPlainObject(value.binding) ? value.binding : createModuleBinding(value.binding);
    if (!validateModuleBinding(binding)) {
      return { state: state, binding: null, ok: false };
    }
    var next = shallowClone(state);
    var bindings = safeArray(state.bindings).filter(function (b) {
      return safeString(b && b.id, "") !== binding.id;
    });
    bindings.push(shallowClone(binding));
    next.bindings = bindings;
    next.lastUpdatedAt = nowISO();
    next.summary = getUserDataBindingSummary(next);
    return { state: next, binding: shallowClone(binding), ok: true };
  }

  function unregisterModuleBinding(input) {
    var value = isPlainObject(input) ? input : {};
    var state = isPlainObject(value.state) ? value.state : createUserDataBindingState();
    var bindingId = safeString(value.bindingId, "");
    var next = shallowClone(state);
    next.bindings = safeArray(state.bindings).filter(function (b) {
      return safeString(b && b.id, "") !== bindingId;
    });
    next.lastUpdatedAt = nowISO();
    next.summary = getUserDataBindingSummary(next);
    return { state: next, ok: true };
  }

  function getModuleBinding(state, bindingId) {
    if (!isPlainObject(state)) return null;
    var id = safeString(bindingId, "");
    var bindings = safeArray(state.bindings);
    for (var i = 0; i < bindings.length; i++) {
      if (safeString(bindings[i] && bindings[i].id, "") === id) return shallowClone(bindings[i]);
    }
    return null;
  }

  function listModuleBindings(state) {
    if (!isPlainObject(state)) return [];
    return safeArray(state.bindings).map(shallowClone);
  }

  /* ── mappers ──
   * Each mapper safely reads a module state and produces a normalized payload.
   * They never throw on bad input.
   */
  function mapHomeLearningState(homeState) {
    var s = isPlainObject(homeState) ? homeState : {};
    var today = safeObj(s.today, {});
    var currentCourse = safeObj(s.currentCourse, {});
    var nextLesson = safeObj(s.nextLesson, {});
    var growthSummary = safeObj(s.growthSummary, {});
    return {
      source: "home_learning_state",
      namespace: "home_learning_state",
      stateType: safeString(s.stateType, "home_learning_state"),
      userId: safeString(s.userId, DEFAULT_USER_ID),
      today: {
        completedLessonCount: safeNumber(today.completedLessonCount, 0),
        xp: safeNumber(today.xp, 0),
        studyMinutes: safeNumber(today.studyMinutes, 0),
        speechMockCount: safeNumber(today.speechMockCount, 0),
      },
      currentLesson: {
        lessonId: safeString(currentCourse.lessonId, ""),
        lessonTitle: safeString(currentCourse.lessonTitle, ""),
        status: safeString(currentCourse.status, "ready"),
      },
      nextLessonId: safeString(nextLesson.lessonId, ""),
      recentCompletedLessonCount: safeArray(s.recentCompletedLessons).length,
      growthSummary: {
        totalMockXp: safeNumber(growthSummary.totalMockXp, 0),
        status: safeString(growthSummary.status, "mock"),
      },
      lastUpdatedAt: safeString(s.lastUpdatedAt, nowISO()),
    };
  }

  function mapLessonCompletionState(lessonState) {
    var s = isPlainObject(lessonState) ? lessonState : {};
    var event = safeObj(s.event, {});
    var growthResult = safeObj(s.growthResult, {});
    var summary = safeObj(s.summary, {});
    return {
      source: "lesson_completion",
      namespace: "lesson_completion",
      resultType: safeString(s.resultType, "lesson_completion_result"),
      status: safeString(s.status, "completed"),
      completedStepCount: safeNumber(event.completedStepCount, safeNumber(summary.completedStepCount, 0)),
      totalStepCount: safeNumber(event.totalStepCount, 7),
      xpDelta: safeNumber(growthResult.xpDelta, safeNumber(summary.xpDelta, 0)),
      summary: shallowClone(summary),
      lastUpdatedAt: safeString(s.lastUpdatedAt, nowISO()),
    };
  }

  function mapPracticeModuleState(practiceState) {
    var s = isPlainObject(practiceState) ? practiceState : {};
    var today = safeObj(s.today, {});
    var recommendation = safeObj(s.recommendation, {});
    return {
      source: "practice_activity",
      namespace: "practice_activity",
      stateType: safeString(s.stateType, "practice_module_framework"),
      userId: safeString(s.userId, DEFAULT_USER_ID),
      today: {
        completedPracticeCount: safeNumber(today.completedPracticeCount, 0),
        practiceMinutes: safeNumber(today.practiceMinutes, 0),
        mockXp: safeNumber(today.mockXp, 0),
        weaknessFocusCount: safeNumber(today.weaknessFocusCount, 0),
      },
      recentActivityCount: safeArray(s.recentActivities).length,
      recommendation: shallowClone(recommendation),
      lastUpdatedAt: safeString(s.lastUpdatedAt, nowISO()),
    };
  }

  function mapReadingModuleState(readingState) {
    var s = isPlainObject(readingState) ? readingState : {};
    var stats = safeObj(s.stats, {});
    var progress = safeObj(s.progress, {});
    return {
      source: "reading_progress",
      namespace: "reading_progress",
      stateType: safeString(s.stateType, "reading_module_framework"),
      userId: safeString(s.userId, DEFAULT_USER_ID),
      stats: shallowClone(stats),
      progress: shallowClone(progress),
      favoritesCount: safeArray(s.favorites).length,
      historyCount: safeArray(s.history).length,
      dictionaryPendingCount: safeArray(safeObj(s.dictionaryPlaceholder, {}).pendingWords).length,
      lastUpdatedAt: safeString(s.lastUpdatedAt, nowISO()),
    };
  }

  function mapVocabularyReviewState(vocabularyState) {
    var s = isPlainObject(vocabularyState) ? vocabularyState : {};
    var today = safeObj(s.today, {});
    var summary = safeObj(s.summary, {});
    var profileLink = safeObj(s.profileLink, {});
    return {
      source: "vocabulary_review",
      namespace: "vocabulary_review",
      stateType: safeString(s.stateType, "vocabulary_review_framework"),
      userId: safeString(s.userId, DEFAULT_USER_ID),
      savedWordCount: safeArray(s.savedWords).length,
      reviewQueueCount: safeArray(s.reviewQueue).length,
      mistakeCount: safeArray(s.mistakes).length,
      weaknessCount: safeArray(s.weaknesses).length,
      today: {
        savedWordCount: safeNumber(today.savedWordCount, 0),
        reviewCompletedCount: safeNumber(today.reviewCompletedCount, 0),
        mistakeCount: safeNumber(today.mistakeCount, 0),
        weaknessCount: safeNumber(today.weaknessCount, 0),
      },
      summary: shallowClone(summary),
      profileLink: shallowClone(profileLink),
      lastUpdatedAt: safeString(s.lastUpdatedAt, nowISO()),
    };
  }

  function mapProfileGrowthState(profileState) {
    var s = isPlainObject(profileState) ? profileState : {};
    var profile = safeObj(s.profile, {});
    var today = safeObj(s.today, {});
    var growthStats = safeObj(s.growthStats, {});
    return {
      source: "profile_growth",
      namespace: "profile_growth",
      stateType: safeString(s.stateType, "profile_growth_summary"),
      userId: safeString(s.userId, DEFAULT_USER_ID),
      profile: {
        nickname: safeString(profile.nickname, ""),
        levelTitle: safeString(profile.levelTitle, ""),
        avatarStatus: safeString(profile.avatarStatus, "placeholder"),
      },
      today: {
        learningMinutes: safeNumber(today.learningMinutes, 0),
        completedLessons: safeNumber(today.completedLessons, 0),
        practiceCount: safeNumber(today.practiceCount, 0),
        readingCount: safeNumber(today.readingCount, 0),
        mockXp: safeNumber(today.mockXp, 0),
      },
      growthStats: shallowClone(growthStats),
      badgeCount: safeArray(s.badges).length,
      milestoneCount: safeArray(s.milestones).length,
      linkedSystems: safeArray(s.linkedSystems).slice(),
      lastUpdatedAt: safeString(s.lastUpdatedAt, nowISO()),
    };
  }

  /* ── user data snapshot (aggregates mappers) ── */
  function createUserDataSnapshot(context) {
    var value = isPlainObject(context) ? context : {};
    var payload = {};
    if (isPlainObject(value.homeLearningState)) payload.home = mapHomeLearningState(value.homeLearningState);
    if (isPlainObject(value.lessonCompletion)) payload.lessonCompletion = mapLessonCompletionState(value.lessonCompletion);
    if (isPlainObject(value.practiceState)) payload.practice = mapPracticeModuleState(value.practiceState);
    if (isPlainObject(value.readingState)) payload.reading = mapReadingModuleState(value.readingState);
    if (isPlainObject(value.vocabularyState)) payload.vocabulary = mapVocabularyReviewState(value.vocabularyState);
    if (isPlainObject(value.profileState)) payload.profile = mapProfileGrowthState(value.profileState);
    return createBindingSnapshot({
      source: safeString(value.source, "app_runtime"),
      namespace: safeString(value.namespace, "app_runtime"),
      payload: payload,
      status: "mock",
    });
  }

  /* ── persistence bridge (mock, memory driver) ── */
  function getAdapter() {
    if (typeof window !== "undefined" && window.LocalPersistenceAdapter && typeof window.LocalPersistenceAdapter.saveSnapshot === "function") {
      return window.LocalPersistenceAdapter;
    }
    return null;
  }

  function bindSnapshotToPersistence(input) {
    var value = isPlainObject(input) ? input : {};
    var bindingState = isPlainObject(value.bindingState) ? value.bindingState : createUserDataBindingState();
    var adapter = isPlainObject(value.adapter) ? value.adapter : null;
    var snapshot = isPlainObject(value.snapshot) ? value.snapshot : createBindingSnapshot({});
    var adapterApi = getAdapter();
    if (!adapterApi || !adapter) {
      return {
        ok: false,
        reason: "persistence_disabled",
        bindingState: bindingState,
        snapshot: snapshot,
        persistenceEnabled: false,
      };
    }
    var next = adapterApi.saveSnapshot(adapter, {
      namespace: snapshot.namespace,
      payload: snapshot.payload,
    });
    var nextBinding = shallowClone(bindingState);
    nextBinding.snapshots = safeArray(bindingState.snapshots).concat([shallowClone(snapshot)]);
    nextBinding.lastUpdatedAt = nowISO();
    nextBinding.summary = getUserDataBindingSummary(nextBinding);
    return {
      ok: true,
      reason: "mock_saved",
      bindingState: nextBinding,
      adapter: next,
      snapshot: shallowClone(snapshot),
      persistenceEnabled: safeBool(bindingState.persistenceEnabled, false),
    };
  }

  function loadSnapshotFromPersistence(input) {
    var value = isPlainObject(input) ? input : {};
    var bindingState = isPlainObject(value.bindingState) ? value.bindingState : createUserDataBindingState();
    var adapter = isPlainObject(value.adapter) ? value.adapter : null;
    var namespace = safeString(value.namespace, "app_runtime");
    var adapterApi = getAdapter();
    if (!adapterApi || !adapter) {
      return { ok: false, reason: "persistence_disabled", snapshot: null, persistenceEnabled: false };
    }
    var snap = adapterApi.loadSnapshot(adapter, namespace);
    return {
      ok: !!snap,
      reason: snap ? "mock_loaded" : "not_found",
      bindingState: bindingState,
      snapshot: snap,
      persistenceEnabled: safeBool(bindingState.persistenceEnabled, false),
    };
  }

  /* ── mock sync ── */
  function createMockSyncResult(input) {
    var value = isPlainObject(input) ? input : {};
    var source = safeString(value.source, "home_learning_state");
    return {
      syncId: safeString(value.syncId, uid("udb-sync")),
      status: "mock",
      source: source,
      namespace: safeString(value.namespace, SOURCE_TO_NAMESPACE[source] || source),
      recordCount: safeNumber(value.recordCount, 0),
      mockMode: true,
      persistenceEnabled: false,
      syncedAt: safeString(value.syncedAt, nowISO()),
    };
  }

  /* ── validators ── */
  function validateBindingConfig(config) {
    if (!isPlainObject(config)) return false;
    if (safeString(config.stateType, "") !== STATE_TYPE) return false;
    if (safeString(config.defaultDriver, "") !== DEFAULT_DRIVER) return false;
    return true;
  }

  function validateBindingRecord(record) {
    if (!isPlainObject(record)) return false;
    if (!safeString(record.id, "")) return false;
    if (SUPPORTED_SOURCES.indexOf(safeString(record.source, "")) === -1) return false;
    if (!safeString(record.namespace, "")) return false;
    if (!safeString(record.bindingType, "")) return false;
    return true;
  }

  function validateBindingSnapshot(snapshot) {
    if (!isPlainObject(snapshot)) return false;
    if (!safeString(snapshot.id, "")) return false;
    if (SUPPORTED_SOURCES.indexOf(safeString(snapshot.source, "")) === -1) return false;
    if (!safeString(snapshot.namespace, "")) return false;
    if (!safeString(snapshot.snapshotType, "")) return false;
    if (!isPlainObject(snapshot.payload)) return false;
    return true;
  }

  function validateModuleBinding(binding) {
    if (!isPlainObject(binding)) return false;
    if (!safeString(binding.id, "")) return false;
    if (SUPPORTED_SOURCES.indexOf(safeString(binding.source, "")) === -1) return false;
    if (!safeString(binding.namespace, "")) return false;
    if (["active", "inactive"].indexOf(safeString(binding.status, "")) === -1) return false;
    if (["memory", "persistence"].indexOf(safeString(binding.readMode, "")) === -1) return false;
    if (["memory", "persistence"].indexOf(safeString(binding.writeMode, "")) === -1) return false;
    return true;
  }

  function validateUserDataBindingState(state) {
    if (!isPlainObject(state)) return false;
    if (safeString(state.stateType, "") !== STATE_TYPE) return false;
    if (safeString(state.version, "") !== VERSION) return false;
    if (safeString(state.source, "") !== SOURCE) return false;
    if (typeof state.persistenceEnabled !== "boolean") return false;
    if (!Array.isArray(state.bindings)) return false;
    if (!Array.isArray(state.snapshots)) return false;
    if (!Array.isArray(state.syncResults)) return false;
    return true;
  }

  /* ── current state singleton ── */
  var currentState = createUserDataBindingState();

  function getCurrentUserDataBindingState() {
    return shallowClone(currentState);
  }

  function resetUserDataBindingState() {
    currentState = createUserDataBindingState();
    return shallowClone(currentState);
  }

  /* ── export ── */
  var api = {
    getDefaultUserDataBindingConfig: getDefaultUserDataBindingConfig,
    getSupportedBindingSources: getSupportedBindingSources,
    createUserDataBindingState: createUserDataBindingState,
    createBindingRecord: createBindingRecord,
    createBindingSnapshot: createBindingSnapshot,
    createModuleBinding: createModuleBinding,
    registerModuleBinding: registerModuleBinding,
    unregisterModuleBinding: unregisterModuleBinding,
    getModuleBinding: getModuleBinding,
    listModuleBindings: listModuleBindings,
    mapHomeLearningState: mapHomeLearningState,
    mapLessonCompletionState: mapLessonCompletionState,
    mapPracticeModuleState: mapPracticeModuleState,
    mapReadingModuleState: mapReadingModuleState,
    mapVocabularyReviewState: mapVocabularyReviewState,
    mapProfileGrowthState: mapProfileGrowthState,
    createUserDataSnapshot: createUserDataSnapshot,
    bindSnapshotToPersistence: bindSnapshotToPersistence,
    loadSnapshotFromPersistence: loadSnapshotFromPersistence,
    createMockSyncResult: createMockSyncResult,
    getUserDataBindingSummary: getUserDataBindingSummary,
    validateBindingConfig: validateBindingConfig,
    validateBindingRecord: validateBindingRecord,
    validateBindingSnapshot: validateBindingSnapshot,
    validateModuleBinding: validateModuleBinding,
    validateUserDataBindingState: validateUserDataBindingState,
    getCurrentUserDataBindingState: getCurrentUserDataBindingState,
    resetUserDataBindingState: resetUserDataBindingState,
  };

  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (typeof window !== "undefined") window.UserDataBinding = api;
})();
