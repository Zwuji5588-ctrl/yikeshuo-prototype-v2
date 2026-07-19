(function vocabularyMemoryConsumerProjectionModule(global) {
  "use strict";

  var readModelApi = global.VocabularyMemoryReadModel;
  if (!readModelApi && typeof require === "function") {
    try { readModelApi = require("./vocabulary-memory-read-model.js"); } catch (e) {}
  }

  function asArray(value) {
    return Array.isArray(value) ? value.slice() : [];
  }

  function cloneItem(item) {
    return Object.assign({}, item || {});
  }

  function itemTime(value) {
    if (typeof value === "number" && Number.isFinite(value)) return value;
    if (typeof value === "string" && value) {
      var parsed = Date.parse(value);
      return Number.isFinite(parsed) ? parsed : Number.POSITIVE_INFINITY;
    }
    return Number.POSITIVE_INFINITY;
  }

  function byPriorityThenKey(a, b) {
    var priority = Number(b.priority || 0) - Number(a.priority || 0);
    if (priority) return priority;
    return String(a.itemKey || "").localeCompare(String(b.itemKey || ""));
  }

  function byDueThenKey(a, b) {
    var due = itemTime(a.nextReviewAt) - itemTime(b.nextReviewAt);
    if (due) return due;
    return String(a.itemKey || "").localeCompare(String(b.itemKey || ""));
  }

  function uniqueByItemKey(items) {
    var seen = Object.create(null);
    var out = [];
    asArray(items).forEach(function (item) {
      if (!item || !item.itemKey || seen[item.itemKey]) return;
      seen[item.itemKey] = true;
      out.push(cloneItem(item));
    });
    return out;
  }

  function buildCandidate(item, reason, index) {
    var targetId = item.text || String(item.itemKey || "").replace(/^word:/, "");
    return {
      id: "vocabulary-memory-" + reason + "-" + String(item.itemKey || targetId).replace(/[^a-zA-Z0-9_-]+/g, "-"),
      itemKey: item.itemKey,
      sourceType: "memory_schedule",
      sourceId: item.itemKey,
      targetType: "word",
      targetId: targetId,
      text: item.text || targetId,
      meaning: item.meaning || item.trans || "",
      phonetic: item.phonetic || "",
      source: item.source || "",
      articleId: item.articleId || "",
      lessonId: item.lessonId || null,
      courseId: item.courseId || null,
      priority: Number.isFinite(Number(item.priority)) ? Number(item.priority) : Math.max(1, 100 - index),
      reason: reason === "focus" ? "weak_chunk" : reason === "due" ? "due_review" : "new_word",
      memoryReason: reason,
      suggestedSurface: "practice",
      nextReviewAt: item.nextReviewAt || null,
      status: item.status || item.category || "learning",
      category: item.category || item.status || "learning",
      metadata: {
        itemKey: item.itemKey,
        modality: "vocabulary",
        practiceType: "vocabulary_choice",
        memoryCategory: item.category || item.status || "learning"
      }
    };
  }

  function computeVocabularyCapabilityScore(readModel) {
    var counts = buildVocabularyStatistics(readModel).counts;
    var attemptedCount = counts.attempted;
    if (attemptedCount <= 0) {
      return {
        score: 0,
        masteredRatio: 0,
        focusRatio: 0,
        dueRatio: 0,
        learningRatio: 0,
        attemptedCount: 0
      };
    }
    var weighted =
      counts.mastered * 1.00 +
      counts.learning * 0.65 +
      counts.due * 0.45 +
      counts.focus * 0.20;
    var score = Math.round(Math.max(0, Math.min(100, weighted / attemptedCount * 100)));
    return {
      score: score,
      masteredRatio: counts.mastered / attemptedCount,
      focusRatio: counts.focus / attemptedCount,
      dueRatio: counts.due / attemptedCount,
      learningRatio: counts.learning / attemptedCount,
      attemptedCount: attemptedCount
    };
  }

  function buildVocabularyStatistics(readModel) {
    var focusItems = uniqueByItemKey(readModel && readModel.focusItems);
    var dueItems = uniqueByItemKey(readModel && readModel.dueItems);
    var newItems = uniqueByItemKey(readModel && readModel.newItems);
    var learningItems = uniqueByItemKey(readModel && readModel.learningItems);
    var masteredItems = uniqueByItemKey(readModel && readModel.masteredItems);
    var suspendedItems = uniqueByItemKey(readModel && readModel.suspendedItems);
    var attempted = focusItems.length + dueItems.length + learningItems.length + masteredItems.length;
    return {
      counts: {
        total: focusItems.length + dueItems.length + newItems.length + learningItems.length + masteredItems.length,
        new: newItems.length,
        due: dueItems.length,
        focus: focusItems.length,
        learning: learningItems.length,
        mastered: masteredItems.length,
        suspended: suspendedItems.length,
        attempted: attempted
      },
      categories: {
        focusItems: focusItems,
        dueItems: dueItems,
        newItems: newItems,
        learningItems: learningItems,
        masteredItems: masteredItems,
        suspendedItems: suspendedItems
      }
    };
  }

  function buildVocabularyContextItems(readModel) {
    var stats = buildVocabularyStatistics(readModel);
    return uniqueByItemKey(
      stats.categories.focusItems.sort(byPriorityThenKey)
        .concat(stats.categories.dueItems.sort(byDueThenKey))
    );
  }

  function buildVocabularyReinforcementCandidates(readModel) {
    var stats = buildVocabularyStatistics(readModel);
    var focus = stats.categories.focusItems.sort(byPriorityThenKey)
      .map(function (item, index) { return buildCandidate(item, "focus", index); });
    var due = stats.categories.dueItems.sort(byDueThenKey)
      .map(function (item, index) { return buildCandidate(item, "due", focus.length + index); });
    return uniqueByItemKey(focus.concat(due));
  }

  function buildVocabularyRecommendationSignals(readModel) {
    var stats = buildVocabularyStatistics(readModel);
    var focus = stats.categories.focusItems.sort(byPriorityThenKey);
    var due = stats.categories.dueItems.sort(byDueThenKey);
    var news = stats.categories.newItems.sort(function (a, b) {
      return String(a.itemKey || "").localeCompare(String(b.itemKey || ""));
    });
    var primaryReason = focus.length ? "focus" : due.length ? "due" : news.length ? "new" : "none";
    var ordered = uniqueByItemKey(focus.concat(due).concat(news));
    return {
      hasVocabularyWork: ordered.length > 0,
      focusCount: focus.length,
      dueCount: due.length,
      newCount: news.length,
      primaryReason: primaryReason,
      recommendedItemKeys: ordered.map(function (item) { return item.itemKey; }),
      recommendedItems: ordered
    };
  }

  function buildVocabularyMemoryConsumerProjection(input) {
    var options = input || {};
    if (!readModelApi || typeof readModelApi.buildVocabularyMemoryReadModel !== "function") {
      return {
        items: [],
        counts: { total: 0, new: 0, due: 0, focus: 0, learning: 0, mastered: 0, suspended: 0, attempted: 0 },
        capability: { score: 0, masteredRatio: 0, focusRatio: 0, dueRatio: 0, learningRatio: 0, attemptedCount: 0 },
        contextItems: [],
        reinforcementCandidates: [],
        recommendationSignals: { hasVocabularyWork: false, focusCount: 0, dueCount: 0, newCount: 0, primaryReason: "none", recommendedItemKeys: [], recommendedItems: [] },
        byItemKey: Object.create(null)
      };
    }
    var readModel = readModelApi.buildVocabularyMemoryReadModel({
      memoryItems: options.memoryItems || {},
      legacyWords: options.legacyWords || {},
      now: options.now || null
    });
    var stats = buildVocabularyStatistics(readModel);
    var items = uniqueByItemKey(
      stats.categories.focusItems
        .concat(stats.categories.dueItems)
        .concat(stats.categories.newItems)
        .concat(stats.categories.learningItems)
        .concat(stats.categories.masteredItems)
    );
    var byItemKey = Object.create(null);
    items.forEach(function (item) {
      if (item && item.itemKey) byItemKey[item.itemKey] = cloneItem(item);
    });
    return {
      items: items,
      counts: stats.counts,
      capability: computeVocabularyCapabilityScore(readModel),
      contextItems: buildVocabularyContextItems(readModel),
      reinforcementCandidates: buildVocabularyReinforcementCandidates(readModel),
      recommendationSignals: buildVocabularyRecommendationSignals(readModel),
      byItemKey: byItemKey
    };
  }

  var api = {
    buildVocabularyMemoryConsumerProjection: buildVocabularyMemoryConsumerProjection,
    computeVocabularyCapabilityScore: computeVocabularyCapabilityScore,
    buildVocabularyStatistics: buildVocabularyStatistics,
    buildVocabularyContextItems: buildVocabularyContextItems,
    buildVocabularyReinforcementCandidates: buildVocabularyReinforcementCandidates,
    buildVocabularyRecommendationSignals: buildVocabularyRecommendationSignals
  };

  global.VocabularyMemoryConsumerProjection = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
