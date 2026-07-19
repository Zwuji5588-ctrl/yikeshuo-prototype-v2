(function () {
  "use strict";

  var SCHEMA_VERSION = 1;
  var FIT_MODEL_VERSION = "level_match_v1";
  var STORAGE_PREFIX = "yks_reading_filter_state_v1";
  var LEVELS = ["Pre-A1", "A1", "A2", "B1", "B2", "C1"];
  var DISPLAY_LEVELS = ["A1", "A2", "B1", "B2", "C1"];
  var SUPPORTS = ["listen_read", "vocabulary_help", "comprehension", "speaking_task"];
  var SUPPORT_KEYS = {
    listen_read: "listenRead",
    vocabulary_help: "vocabularyHelp",
    comprehension: "comprehension",
    speaking_task: "speakingTask"
  };
  var SUPPORT_LABELS = {
    listen_read: "可听读",
    vocabulary_help: "生词讲解",
    comprehension: "理解练习",
    speaking_task: "口语任务"
  };
  var FALLBACK_SUPPORT_ORDER = ["speaking_task", "comprehension", "vocabulary_help", "listen_read"];

  function isObject(value) { return value && typeof value === "object" && !Array.isArray(value); }
  function clone(value) { return JSON.parse(JSON.stringify(value)); }
  function number(value, fallback) { var n = Number(value); return Number.isFinite(n) ? n : fallback; }
  function unique(values) {
    var out = [];
    (Array.isArray(values) ? values : []).forEach(function (value) {
      if (typeof value === "string" && out.indexOf(value) < 0) out.push(value);
    });
    return out;
  }
  function validLevel(level) { return LEVELS.indexOf(level) >= 0; }
  function levelIndex(level) { return LEVELS.indexOf(level); }
  function estimateMinutes(article) {
    var explicit = number(article && article.estimatedMinutes, NaN);
    if (Number.isFinite(explicit) && explicit > 0) return explicit;
    return Math.max(1, Math.ceil(number(article && article.wordCount, 0) / 90));
  }

  function createDefaultReadingFilterState() {
    return {
      schemaVersion: SCHEMA_VERSION,
      fitModelVersion: FIT_MODEL_VERSION,
      filters: {
        fit: "all",
        progress: "all",
        duration: "all",
        supports: [],
        sort: "recommended"
      }
    };
  }

  function normalizeReadingFilterState(input) {
    var source = isObject(input) ? input : {};
    var filters = isObject(source.filters) ? source.filters : {};
    var fit = typeof filters.fit === "string" ? filters.fit : "all";
    var legalFits = ["all"].concat(DISPLAY_LEVELS.map(function (level) { return "level:" + level; }));
    if (legalFits.indexOf(fit) < 0) fit = "all";
    var progress = ["all", "not_started", "in_progress", "completed"].indexOf(filters.progress) >= 0 ? filters.progress : "all";
    var duration = ["all", "under_5", "five_to_ten", "over_10"].indexOf(filters.duration) >= 0 ? filters.duration : "all";
    var supports = unique(filters.supports).filter(function (value) { return SUPPORTS.indexOf(value) >= 0; });
    var order = unique(filters.supportsSelectionOrder).filter(function (value) { return SUPPORTS.indexOf(value) >= 0; });
    supports.forEach(function (value) { if (order.indexOf(value) < 0) order.push(value); });
    var sort = ["recommended", "shortest", "easiest"].indexOf(filters.sort) >= 0 ? filters.sort : "recommended";
    return {
      schemaVersion: SCHEMA_VERSION,
      fitModelVersion: typeof source.fitModelVersion === "string" && source.fitModelVersion ? source.fitModelVersion : FIT_MODEL_VERSION,
      filters: {
        fit: fit,
        progress: progress,
        duration: duration,
        supports: supports,
        supportsSelectionOrder: order,
        sort: sort
      }
    };
  }

  function cloneReadingFilterDraftState(appliedState) {
    return clone(normalizeReadingFilterState(appliedState));
  }

  function resetReadingFilterDraftState(appliedState) {
    var sort = normalizeReadingFilterState(appliedState).filters.sort;
    var next = createDefaultReadingFilterState();
    next.filters.sort = sort;
    return next;
  }

  function applyReadingFilterDraftOption(state, group, value) {
    var next = cloneReadingFilterDraftState(state);
    if (group === "supports") {
      if (next.filters.supports.indexOf(value) >= 0) {
        next.filters.supports = next.filters.supports.filter(function (item) { return item !== value; });
      } else if (SUPPORTS.indexOf(value) >= 0) {
        next.filters.supports.push(value);
        next.filters.supportsSelectionOrder = (next.filters.supportsSelectionOrder || []).filter(function (item) { return item !== value; });
        next.filters.supportsSelectionOrder.push(value);
      }
      return normalizeReadingFilterState(next);
    }
    if (group === "sort") {
      if (["recommended", "shortest", "easiest"].indexOf(value) >= 0) next.filters.sort = value;
      return normalizeReadingFilterState(next);
    }
    if (group === "fit") {
      next.filters.fit = next.filters.fit === value ? "all" : value;
      return normalizeReadingFilterState(next);
    }
    if (group === "progress") {
      next.filters.progress = next.filters.progress === value ? "all" : value;
      return normalizeReadingFilterState(next);
    }
    if (group === "duration") {
      next.filters.duration = next.filters.duration === value ? "all" : value;
      return normalizeReadingFilterState(next);
    }
    return normalizeReadingFilterState(next);
  }

  function migrateReadingFilterState(savedState, currentFitModelVersion) {
    var state = normalizeReadingFilterState(savedState);
    var nextVersion = typeof currentFitModelVersion === "string" && currentFitModelVersion ? currentFitModelVersion : FIT_MODEL_VERSION;
    if (state.fitModelVersion !== nextVersion) {
      state.filters.fit = "all";
      state.fitModelVersion = nextVersion;
      return { state: state, migrated: true, migrationNotice: "适合度推荐已更新，请重新选择" };
    }
    return { state: state, migrated: false, migrationNotice: "" };
  }

  function getReadingFilterStorageKey(userId) {
    var id = typeof userId === "string" && userId && userId !== "guest" ? userId : "guest";
    return STORAGE_PREFIX + ":" + id;
  }

  function resolveStorage(options) {
    if (options && options.storage) return options.storage;
    if (typeof window !== "undefined" && window.localStorage) return window.localStorage;
    return null;
  }

  function resolveReadingFilterUserId(options) {
    if (options && typeof options.userId === "string" && options.userId) return options.userId;
    var user = typeof window !== "undefined" ? window.currentUser || window.AUTH_USER || null : null;
    if (user && typeof user.id === "string" && user.id) return user.id;
    return "guest";
  }

  function loadReadingFilterState(options) {
    var storage = resolveStorage(options);
    var key = getReadingFilterStorageKey(resolveReadingFilterUserId(options));
    var parsed = null;
    if (storage && typeof storage.getItem === "function") {
      try { parsed = JSON.parse(storage.getItem(key) || "null"); } catch (e) { parsed = null; }
    }
    var migrated = migrateReadingFilterState(parsed || createDefaultReadingFilterState(), options && options.fitModelVersion);
    if (migrated.migrated) saveReadingFilterState(migrated.state, options);
    return migrated;
  }

  function saveReadingFilterState(state, options) {
    if (options && options.isDraft) return normalizeReadingFilterState(state);
    var normalized = normalizeReadingFilterState(state);
    var storage = resolveStorage(options);
    if (storage && typeof storage.setItem === "function") {
      storage.setItem(getReadingFilterStorageKey(resolveReadingFilterUserId(options)), JSON.stringify(normalized));
    }
    return clone(normalized);
  }

  function resolveReadingUserLevelContext(input) {
    var source = isObject(input) ? input : {};
    var level = source.level || source.userLevel || source.currentLevel;
    var levelSource = source.source || source.levelSource || "";
    var trusted = source.known === true || ["assessment", "stage_progression", "confirmed"].indexOf(levelSource) >= 0 || source.assessmentCompleted === true;
    if (trusted && validLevel(level)) return { known: true, level: level, source: levelSource || "assessment" };
    return { known: false, level: null, source: "unverified_default" };
  }

  function classifyReadingProgress(progress) {
    var value = Math.max(0, number(progress, 0));
    if (value >= 100) return "completed";
    if (value > 0) return "in_progress";
    return "not_started";
  }

  function classifyReadingDuration(minutes) {
    var value = number(minutes, 0);
    if (value <= 5) return "under_5";
    if (value <= 10) return "five_to_ten";
    return "over_10";
  }

  function supportState(present, available, locked, reason) {
    return { present: !!present, available: !!present && !!available && !locked, locked: !!locked, reason: reason || null };
  }

  function resolveReadingSupportAvailability(article, capabilities, record) {
    var item = isObject(article) ? article : {};
    var caps = isObject(capabilities) ? capabilities : {};
    var access = isObject(item.supportAccess) ? item.supportAccess : {};
    var hasBody = typeof item.body === "string" && item.body.trim().length > 0;
    var hasAudio = !!(item.audioUrl || item.audioSrc || item.audioScript);
    var speechAvailable = caps.speechSynthesisAvailable === true || caps.listenReadAvailable === true || hasAudio;
    var vocab = Array.isArray(item.keyVocabulary) ? item.keyVocabulary : (Array.isArray(item.vocabulary) ? item.vocabulary : []);
    var checks = Array.isArray(item.comprehensionChecks) ? item.comprehensionChecks : [];
    var hasSpeaking = typeof item.speakingPrompt === "string" && item.speakingPrompt.trim() || item.speakingTask;
    var completed = number(record && (record.progressPercent ?? record.progress), 0) >= 100;
    var speakingRequiresCompletion = access.speakingTaskRequiresCompleted === true;
    return {
      listenRead: supportState(hasBody || hasAudio, speechAvailable, access.listenReadLocked === true, speechAvailable ? null : "listen_read_unavailable"),
      vocabularyHelp: supportState(vocab.length > 0, caps.vocabularyHelpAvailable !== false, access.vocabularyHelpLocked === true, vocab.length ? null : "no_vocabulary"),
      comprehension: supportState(checks.length > 0, caps.comprehensionAvailable === true, access.comprehensionLocked === true, checks.length ? null : "no_comprehension"),
      speakingTask: supportState(!!hasSpeaking, caps.speakingTaskAvailable === true && (!speakingRequiresCompletion || completed), access.speakingTaskLocked === true, hasSpeaking ? null : "no_speaking_task")
    };
  }

  function durationScore(minutes) {
    var kind = classifyReadingDuration(minutes);
    return kind === "under_5" ? 5 : (kind === "five_to_ten" ? 3 : 0);
  }

  function calculateReadingRecommendationScore(article, userLevelContext) {
    var item = isObject(article) ? article : {};
    var progressCategory = item.progressCategory || classifyReadingProgress(item.progressPercent ?? item.progress);
    var progressScore = progressCategory === "in_progress" ? 45 : (progressCategory === "completed" ? -15 : 20);
    var context = resolveReadingUserLevelContext(userLevelContext);
    var levelFitScore = 0;
    if (context.known && validLevel(item.level)) {
      var diff = levelIndex(item.level) - levelIndex(context.level);
      if (diff === 0) levelFitScore = 30;
      else if (diff === -1) levelFitScore = 22;
      else if (diff === 1) levelFitScore = 15;
    }
    var supportAvailability = item.supportAvailability || {};
    var supportCount = Object.keys(SUPPORT_KEYS).reduce(function (sum, key) {
      var support = supportAvailability[SUPPORT_KEYS[key]];
      return sum + (support && support.available ? 1 : 0);
    }, 0);
    var supportScore = Math.min(12, supportCount * 3);
    var timeScore = durationScore(item.estimatedMinutes);
    var total = progressScore + levelFitScore + supportScore + timeScore;
    return { progress: progressScore, levelFit: levelFitScore, supports: supportScore, duration: timeScore, total: total };
  }

  function projectReadingFilterArticle(article, record, capabilities, userLevelContext, originalIndex) {
    var item = isObject(article) ? article : {};
    var rec = isObject(record) ? record : {};
    var minutes = estimateMinutes(item);
    var progress = Math.max(0, Math.min(100, number(rec.progressPercent ?? rec.progress ?? item.progressPercent ?? item.progress, 0)));
    var projected = Object.assign({}, item, {
      estimatedMinutes: minutes,
      progressPercent: progress,
      progress: progress,
      progressCategory: classifyReadingProgress(progress),
      durationCategory: classifyReadingDuration(minutes),
      lastReadAt: rec.lastReadAt || item.lastReadAt || "",
      originalIndex: number(item.originalIndex, number(originalIndex, 0))
    });
    projected.supportAvailability = resolveReadingSupportAvailability(projected, capabilities, projected);
    projected.scoreBreakdown = calculateReadingRecommendationScore(projected, userLevelContext);
    projected.recommendationScore = projected.scoreBreakdown.total;
    return projected;
  }

  function matchesFit(article, fit, context) {
    if (!fit || fit === "all") return true;
    if (fit.indexOf("level:") === 0) return article.level === fit.slice(6);
    var user = resolveReadingUserLevelContext(context);
    if (!user.known || !validLevel(article.level)) return false;
    var diff = levelIndex(article.level) - levelIndex(user.level);
    if (fit === "easy") return diff < 0;
    if (fit === "suitable") return diff === 0;
    if (fit === "challenge") return diff === 1;
    return true;
  }

  function applyReadingFilters(articles, state, userLevelContext) {
    var filters = normalizeReadingFilterState(state).filters;
    return (Array.isArray(articles) ? articles : []).filter(function (article) {
      if (!matchesFit(article, filters.fit, userLevelContext)) return false;
      if (filters.progress !== "all" && article.progressCategory !== filters.progress) return false;
      if (filters.duration !== "all" && article.durationCategory !== filters.duration) return false;
      for (var i = 0; i < filters.supports.length; i++) {
        var support = article.supportAvailability && article.supportAvailability[SUPPORT_KEYS[filters.supports[i]]];
        if (!support || support.available !== true) return false;
      }
      return true;
    });
  }

  function compareId(a, b) { return String(a.id || "").localeCompare(String(b.id || "")); }
  function compareBase(a, b) { return (number(a.originalIndex, 0) - number(b.originalIndex, 0)) || compareId(a, b); }
  function sortReadingFilterArticles(articles, sort) {
    var mode = ["recommended", "shortest", "easiest"].indexOf(sort) >= 0 ? sort : "recommended";
    var items = (Array.isArray(articles) ? articles : []).slice();
    items.sort(function (a, b) {
      if (mode === "shortest") {
        return (number(a.estimatedMinutes, 0) - number(b.estimatedMinutes, 0)) ||
          (number(b.recommendationScore, 0) - number(a.recommendationScore, 0)) || compareBase(a, b);
      }
      if (mode === "easiest") {
        var ai = validLevel(a.level) ? levelIndex(a.level) : 999;
        var bi = validLevel(b.level) ? levelIndex(b.level) : 999;
        return (ai - bi) || (number(b.recommendationScore, 0) - number(a.recommendationScore, 0)) ||
          (number(a.estimatedMinutes, 0) - number(b.estimatedMinutes, 0)) || compareBase(a, b);
      }
      return (number(b.recommendationScore, 0) - number(a.recommendationScore, 0)) ||
        String(b.lastReadAt || "").localeCompare(String(a.lastReadAt || "")) || compareBase(a, b);
    });
    return items;
  }

  function option(value, label, count) {
    return { value: value, label: label, count: count, disabled: count === 0 };
  }

  function buildReadingFilterOptionCounts(articles, state, userLevelContext) {
    var items = Array.isArray(articles) ? articles : [];
    var context = resolveReadingUserLevelContext(userLevelContext);
    var fit = DISPLAY_LEVELS.map(function (level) {
      return option("level:" + level, level, items.filter(function (a) { return a.level === level; }).length);
    });
    return {
      fit: fit,
      progress: [
        option("all", "全部", items.length),
        option("not_started", "未开始", items.filter(function (a) { return a.progressCategory === "not_started"; }).length),
        option("in_progress", "阅读中", items.filter(function (a) { return a.progressCategory === "in_progress"; }).length),
        option("completed", "已完成", items.filter(function (a) { return a.progressCategory === "completed"; }).length)
      ],
      duration: [
        option("all", "不限", items.length),
        option("under_5", "5分钟内", items.filter(function (a) { return a.durationCategory === "under_5"; }).length),
        option("five_to_ten", "5-10分钟", items.filter(function (a) { return a.durationCategory === "five_to_ten"; }).length),
        option("over_10", "10分钟以上", items.filter(function (a) { return a.durationCategory === "over_10"; }).length)
      ],
      supports: SUPPORTS.map(function (key) {
        return option(key, SUPPORT_LABELS[key], items.filter(function (a) {
          var support = a.supportAvailability && a.supportAvailability[SUPPORT_KEYS[key]];
          return support && support.available;
        }).length);
      }),
      sort: [
        { value: "recommended", label: "为你推荐" },
        { value: "easiest", label: "难度最低" },
        { value: "shortest", label: "用时最短" }
      ]
    };
  }

  function countActiveReadingFilters(state) {
    var filters = normalizeReadingFilterState(state).filters;
    return (filters.fit !== "all" ? 1 : 0) +
      (filters.progress !== "all" ? 1 : 0) +
      (filters.duration !== "all" ? 1 : 0) +
      filters.supports.length;
  }

  function removeCondition(state, group, value) {
    var next = cloneReadingFilterDraftState(state);
    if (group === "fit") next.filters.fit = "all";
    if (group === "progress") next.filters.progress = "all";
    if (group === "duration") next.filters.duration = "all";
    if (group === "supports") next.filters.supports = next.filters.supports.filter(function (item) { return item !== value; });
    return next;
  }

  function buildReadingRelaxationSuggestions(articles, state, userLevelContext) {
    var current = normalizeReadingFilterState(state);
    var filters = current.filters;
    var candidates = [];
    if (filters.fit !== "all") candidates.push({ group: "fit", value: filters.fit, label: "不限适合程度" });
    if (filters.progress !== "all") candidates.push({ group: "progress", value: filters.progress, label: "不限阅读进度" });
    if (filters.duration !== "all") candidates.push({ group: "duration", value: filters.duration, label: "不限阅读时长" });
    filters.supports.forEach(function (support) { candidates.push({ group: "supports", value: support, label: "去掉" + SUPPORT_LABELS[support] }); });
    var supportOrder = (filters.supportsSelectionOrder.length ? filters.supportsSelectionOrder : FALLBACK_SUPPORT_ORDER).slice().reverse();
    var priority = { duration: 0, supports: 1, fit: 2, progress: 3 };
    return candidates.map(function (candidate) {
      var next = removeCondition(current, candidate.group, candidate.value);
      var count = applyReadingFilters(articles, next, userLevelContext).length;
      return Object.assign({}, candidate, { resultCount: count, draftState: next });
    }).filter(function (candidate) { return candidate.resultCount > 0; }).sort(function (a, b) {
      return (b.resultCount - a.resultCount) ||
        (priority[a.group] - priority[b.group]) ||
        (a.group === "supports" && b.group === "supports" ? supportOrder.indexOf(a.value) - supportOrder.indexOf(b.value) : 0) ||
        String(a.value).localeCompare(String(b.value));
    }).slice(0, 2);
  }

  function applyReadingRelaxationSuggestionToDraft(state, suggestion) {
    return removeCondition(state, suggestion && suggestion.group, suggestion && suggestion.value);
  }

  function buildArticleRecords(userState) {
    var articles = isObject(userState && userState.articles) ? userState.articles : {};
    return articles;
  }

  function buildReadingFilterViewModel(input) {
    var args = isObject(input) ? input : {};
    var state = normalizeReadingFilterState(args.state);
    var userLevel = resolveReadingUserLevelContext(args.userLevelContext);
    var records = buildArticleRecords(args.userState);
    var projected = (Array.isArray(args.articles) ? args.articles : []).map(function (article, index) {
      return projectReadingFilterArticle(article, records[article.id] || article, args.capabilities, userLevel, index);
    });
    var options = buildReadingFilterOptionCounts(projected, state, userLevel);
    if (["easy", "suitable", "challenge"].indexOf(state.filters.fit) >= 0 && applyReadingFilters(projected, state, userLevel).length === 0) {
      state.filters.fit = "all";
    }
    var filtered = applyReadingFilters(projected, state, userLevel);
    var sorted = sortReadingFilterArticles(filtered, state.filters.sort);
    var suggestions = filtered.length === 0 ? buildReadingRelaxationSuggestions(projected, state, userLevel) : [];
    return {
      appliedState: clone(state),
      projectedArticles: clone(projected),
      resultArticles: clone(sorted),
      resultCount: sorted.length,
      options: options,
      activeFilterCount: countActiveReadingFilters(state),
      relaxationSuggestions: suggestions,
      userLevelContext: userLevel
    };
  }

  var api = {
    SCHEMA_VERSION: SCHEMA_VERSION,
    FIT_MODEL_VERSION: FIT_MODEL_VERSION,
    createDefaultReadingFilterState: createDefaultReadingFilterState,
    normalizeReadingFilterState: normalizeReadingFilterState,
    cloneReadingFilterDraftState: cloneReadingFilterDraftState,
    resetReadingFilterDraftState: resetReadingFilterDraftState,
    migrateReadingFilterState: migrateReadingFilterState,
    getReadingFilterStorageKey: getReadingFilterStorageKey,
    loadReadingFilterState: loadReadingFilterState,
    saveReadingFilterState: saveReadingFilterState,
    resolveReadingUserLevelContext: resolveReadingUserLevelContext,
    resolveReadingSupportAvailability: resolveReadingSupportAvailability,
    classifyReadingProgress: classifyReadingProgress,
    classifyReadingDuration: classifyReadingDuration,
    projectReadingFilterArticle: projectReadingFilterArticle,
    calculateReadingRecommendationScore: calculateReadingRecommendationScore,
    applyReadingFilters: applyReadingFilters,
    sortReadingFilterArticles: sortReadingFilterArticles,
    buildReadingFilterOptionCounts: buildReadingFilterOptionCounts,
    buildReadingRelaxationSuggestions: buildReadingRelaxationSuggestions,
    applyReadingRelaxationSuggestionToDraft: applyReadingRelaxationSuggestionToDraft,
    applyReadingFilterDraftOption: applyReadingFilterDraftOption,
    countActiveReadingFilters: countActiveReadingFilters,
    buildReadingFilterViewModel: buildReadingFilterViewModel
  };

  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (typeof window !== "undefined") window.ReadingFilterRuntime = api;
})();
