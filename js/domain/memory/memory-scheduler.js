"use strict";

  var MEMORY_SCHEDULER_VERSION = "memory-scheduler-v1";

  function clone(value) {
    return value == null ? value : JSON.parse(JSON.stringify(value));
  }

  function toIso(value) {
    if (typeof value !== "string" || !value) return null;
    var timestamp = Date.parse(value);
    return Number.isFinite(timestamp) && new Date(timestamp).toISOString() === value ? value : null;
  }

  function addMinutes(iso, minutes) {
    var base = Date.parse(iso);
    if (!Number.isFinite(base)) return null;
    return new Date(base + minutes * 60000).toISOString();
  }

  function isCorrectEvidence(evidence) {
    var result = evidence && evidence.result;
    return !!(result && result.isCorrect === true && result.outcome === "correct");
  }

  function isWrongEvidence(evidence) {
    var result = evidence && evidence.result;
    return !!(result && result.isCorrect === false && result.outcome === "wrong");
  }

  function createMemoryItem(identity, now) {
    return {
      itemKey: identity.itemKey,
      itemType: identity.itemType,
      targetId: null,
      knowledgePointIds: [],
      exposureCount: 0,
      successCount: 0,
      failureCount: 0,
      hintCount: 0,
      attemptCount: 0,
      lastResult: null,
      lastScore: null,
      lastReviewedAt: null,
      nextReviewAt: null,
      stability: null,
      difficulty: null,
      retrievability: null,
      mastery: 0,
      status: "new",
      priority: 0,
      sourceEvidenceIds: [],
      sources: [],
      articleIds: [],
      courseIds: [],
      lessonIds: [],
      migratedFrom: null,
      createdAt: now || null,
      updatedAt: now || null
    };
  }

  function mergeString(values, value) {
    var merged = Array.isArray(values) ? values.filter(function (item) { return typeof item === "string" && item; }) : [];
    if (typeof value === "string" && value && !merged.includes(value)) merged.push(value);
    return merged.sort();
  }

  function mergeLegacyAssociations(item, snapshot) {
    item.sources = mergeString(item.sources, snapshot.source);
    item.articleIds = mergeString(item.articleIds, snapshot.articleId);
  }

  function mergeEvidenceAssociations(item, evidence) {
    var metadata = evidence && evidence.metadata && typeof evidence.metadata === "object" ? evidence.metadata : {};
    if (evidence && evidence.source !== "memory_legacy_word_adapter_v1") {
      item.sources = mergeString(item.sources, evidence.source);
    }
    item.articleIds = mergeString(item.articleIds, metadata.articleId || evidence && evidence.articleId);
    item.courseIds = mergeString(item.courseIds, metadata.courseId || evidence && evidence.courseId);
    item.lessonIds = mergeString(item.lessonIds, metadata.lessonId || evidence && evidence.lessonId);
  }

  function setTracked(item, status) {
    item.lastResult = status || "tracked";
    if (item.status === "suspended") item.status = "new";
    if (!item.status || item.status === "observed") item.status = "new";
    return item;
  }

  function scheduleByQuality(item, quality, now) {
    var success = Number(item.successCount) || 0;
    var goodDays = [1, 2, 4, 7, 15, 30];
    var index = Math.min(Math.max(success - 1, 0), goodDays.length - 1);
    if (quality === "again") return addMinutes(now, 10);
    if (quality === "hard") return addMinutes(now, 1440);
    if (quality === "easy") index = Math.min(index + 1, goodDays.length - 1);
    return addMinutes(now, goodDays[index] * 1440);
  }

  function isVocabularyMemoryEvent(type) {
    return [
      "vocabulary_word_added",
      "reading_word_added",
      "vocabulary_word_seen",
      "vocabulary_recall_correct",
      "vocabulary_recall_wrong",
      "vocabulary_practice_correct",
      "vocabulary_practice_wrong",
      "vocabulary_self_assessed_known",
      "vocabulary_skipped",
      "vocabulary_removed",
      "vocabulary_review_acknowledged"
    ].indexOf(type) >= 0;
  }

  function applyVocabularyMemoryEvent(item, evidence, now) {
    var type = evidence.type;
    var result = evidence.result && typeof evidence.result === "object" ? evidence.result : {};
    var metadata = evidence.metadata && typeof evidence.metadata === "object" ? evidence.metadata : {};
    var quality = metadata.quality || result.quality || "tracked";

    if (type === "vocabulary_word_added" || type === "reading_word_added") {
      if (type === "reading_word_added") item.exposureCount = (Number(item.exposureCount) || 0) + 1;
      item.lastResult = "tracked";
      item.status = item.status === "suspended" ? "new" : (item.status || "new");
      item.nextReviewAt = item.status === "new" ? null : item.nextReviewAt;
      return { item: item, diagnostics: [{ reason: type + "_projected" }] };
    }

    if (type === "vocabulary_word_seen") {
      return { item: setTracked(item, "seen"), diagnostics: [{ reason: "vocabulary_word_seen_projected" }] };
    }

    if (type === "vocabulary_removed") {
      item.status = "suspended";
      item.nextReviewAt = null;
      item.lastResult = "removed";
      return { item: item, diagnostics: [{ reason: "vocabulary_removed_projected" }] };
    }

    if (type === "vocabulary_skipped" || type === "vocabulary_review_acknowledged") {
      item.lastResult = type === "vocabulary_skipped" ? "skipped" : "review_acknowledged";
      return { item: item, diagnostics: [{ reason: type + "_projected" }] };
    }

    if (type === "vocabulary_self_assessed_known") {
      item.selfAssessedKnownCount = (Number(item.selfAssessedKnownCount) || 0) + 1;
      item.lastResult = "self_assessed_known";
      item.mastery = Math.min(0.25, Math.max(Number(item.mastery) || 0, 0.25));
      if (item.status !== "focus" && item.status !== "suspended") item.status = "learning";
      item.nextReviewAt = addMinutes(now, 240);
      return { item: item, diagnostics: [{ reason: "vocabulary_self_assessed_known_projected" }] };
    }

    item.exposureCount = (Number(item.exposureCount) || 0) + 1;
    item.attemptCount = (Number(item.attemptCount) || 0) + 1;
    item.lastReviewedAt = now || item.lastReviewedAt;
    item.lastScore = Number.isFinite(Number(result.score)) ? Number(result.score) : item.lastScore;
    if (result.hintUsed === true || metadata.hintUsed === true) item.hintCount = (Number(item.hintCount) || 0) + 1;

    if (type === "vocabulary_recall_wrong" || type === "vocabulary_practice_wrong") {
      item.failureCount = (Number(item.failureCount) || 0) + 1;
      item.consecutiveSuccessCount = 0;
      item.lastResult = "wrong";
      item.status = "focus";
      item.nextReviewAt = scheduleByQuality(item, "again", now);
    } else if (type === "vocabulary_recall_correct" || type === "vocabulary_practice_correct") {
      var wasFocus = item.status === "focus";
      item.successCount = (Number(item.successCount) || 0) + 1;
      item.consecutiveSuccessCount = (Number(item.consecutiveSuccessCount) || 0) + 1;
      item.lastResult = "correct";
      item.nextReviewAt = scheduleByQuality(item, quality, now);
      var intervalAtLeastSevenDays = item.nextReviewAt && now && Date.parse(item.nextReviewAt) - Date.parse(now) >= 7 * 86400000;
      if (wasFocus && item.consecutiveSuccessCount < 2) {
        item.status = "focus";
      } else if (item.successCount >= 4 && item.consecutiveSuccessCount >= 2 && intervalAtLeastSevenDays) {
        item.status = "mastered";
      } else {
        item.status = "learning";
      }
    }
    item.mastery = item.attemptCount > 0 ? Number((item.successCount / item.attemptCount).toFixed(4)) : (Number(item.mastery) || 0);
    return { item: item, diagnostics: [{ reason: type + "_projected" }] };
  }

  function scheduleMemoryItem(input) {
    var source = input && typeof input === "object" ? input : {};
    var identity = source.identity;
    if (!identity || identity.valid !== true || !identity.itemKey) {
      return { item: clone(source.item) || null, diagnostics: [{ reason: "invalid_memory_identity" }] };
    }

    var evidence = source.evidence && typeof source.evidence === "object" ? source.evidence : null;
    var eventId = evidence && evidence.eventId;
    if (typeof eventId !== "string" || !eventId) {
      return { item: clone(source.item) || createMemoryItem(identity, toIso(source.now)), diagnostics: [{ reason: "missing_evidence_event_id" }] };
    }

    var now = toIso(source.now) || toIso(evidence.timestamp);
    var item = clone(source.item) || createMemoryItem(identity, now);
    item.itemKey = identity.itemKey;
    item.itemType = identity.itemType;
    item.updatedAt = now || item.updatedAt;
    item.sourceEvidenceIds = Array.isArray(item.sourceEvidenceIds) ? item.sourceEvidenceIds.slice() : [];
    if (!item.sourceEvidenceIds.includes(eventId)) item.sourceEvidenceIds.push(eventId);
    mergeEvidenceAssociations(item, evidence);
    item.consecutiveSuccessCount = Number(item.consecutiveSuccessCount) || 0;

    var legacySnapshot = evidence.metadata && evidence.metadata.legacyWordSnapshot;
    if (legacySnapshot && typeof legacySnapshot === "object") {
      var legacyChangeKind = evidence.metadata.legacyChangeKind || "scheduling_state";
      item.migratedFrom = "legacy_words";
      item.legacyWordSnapshot = clone(legacySnapshot);
      mergeLegacyAssociations(item, legacySnapshot);
      if (legacyChangeKind !== "metadata_only") {
        item.exposureCount = Math.max(Number(item.exposureCount) || 0, Number(legacySnapshot.reviews) || 0);
        item.failureCount = Math.max(Number(item.failureCount) || 0, Number(legacySnapshot.struggles) || 0);
        item.lastReviewedAt = Number.isFinite(Number(legacySnapshot.lastCompletedAt)) ? new Date(Number(legacySnapshot.lastCompletedAt)).toISOString() : item.lastReviewedAt;
        item.status = item.exposureCount > 0 ? "learning" : "new";
        item.mastery = legacySnapshot.mastered === true ? 1 : item.mastery;
      }
      return { item: item, diagnostics: [{ reason: legacyChangeKind === "metadata_only" ? "legacy_word_metadata_projected" : "legacy_word_snapshot_projected" }] };
    }

    if (isVocabularyMemoryEvent(evidence.type)) {
      return applyVocabularyMemoryEvent(item, evidence, now);
    }

    if (evidence.type === "reading_word_added") {
      item.exposureCount = (Number(item.exposureCount) || 0) + 1;
      item.lastResult = "tracked";
      item.lastReviewedAt = now || item.lastReviewedAt;
      item.status = "learning";
      return { item: item, diagnostics: [{ reason: "reading_word_tracking_projected" }] };
    }

    if (evidence.type === "self_assessed_known") {
      item.exposureCount = (Number(item.exposureCount) || 0) + 1;
      item.attemptCount = (Number(item.attemptCount) || 0) + 1;
      item.selfAssessedKnownCount = (Number(item.selfAssessedKnownCount) || 0) + 1;
      item.lastResult = "self_assessed_known";
      item.lastReviewedAt = now || item.lastReviewedAt;
      item.status = "learning";
      return { item: item, diagnostics: [{ reason: "self_assessed_known_projected" }] };
    }

    item.exposureCount = (Number(item.exposureCount) || 0) + 1;
    item.attemptCount = (Number(item.attemptCount) || 0) + 1;
    item.lastReviewedAt = now || item.lastReviewedAt;
    item.lastScore = evidence && evidence.result && Number.isFinite(Number(evidence.result.score)) ? Number(evidence.result.score) : item.lastScore;
    if (isCorrectEvidence(evidence)) {
      item.successCount = (Number(item.successCount) || 0) + 1;
      item.lastResult = "correct";
    } else if (isWrongEvidence(evidence)) {
      item.failureCount = (Number(item.failureCount) || 0) + 1;
      item.lastResult = "wrong";
    } else {
      item.lastResult = "observed";
    }
    item.mastery = item.exposureCount > 0 ? Number((item.successCount / item.exposureCount).toFixed(4)) : 0;
    item.status = item.failureCount > 0 ? "needs_attention" : item.successCount > 0 ? "learning" : "observed";
    return { item: item, diagnostics: [] };
  }

var MemoryScheduler = Object.freeze({
    MEMORY_SCHEDULER_VERSION: MEMORY_SCHEDULER_VERSION,
    scheduleMemoryItem: scheduleMemoryItem
});

if (typeof module !== "undefined" && module.exports) module.exports = MemoryScheduler;
