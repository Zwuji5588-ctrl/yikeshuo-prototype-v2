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
