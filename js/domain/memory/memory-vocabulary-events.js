(function () {
  "use strict";

  var MEMORY_VOCABULARY_EVENTS_VERSION = "memory-vocabulary-events-v1";
  var TYPES = Object.freeze([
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
  ]);

  function loadIdentityApi() {
    if (typeof window !== "undefined" && window.MemoryItemIdentity) return window.MemoryItemIdentity;
    if (typeof require === "function") {
      try { return require("./memory-item-identity.js"); } catch (error) { return null; }
    }
    return null;
  }

  function stringOrNull(value) {
    return typeof value === "string" && value.trim() ? value.trim() : null;
  }

  function numberOrNull(value) {
    var number = Number(value);
    return Number.isFinite(number) ? number : null;
  }

  function normalizeQuality(type, input) {
    var requested = stringOrNull(input && input.quality);
    var hintUsed = input && input.hintUsed === true;
    if (hintUsed && type === "vocabulary_practice_correct") return "hard";
    if (requested === "easy") return "easy";
    if (requested === "hard") return "hard";
    if (type === "vocabulary_recall_wrong" || type === "vocabulary_practice_wrong") return "again";
    if (type === "vocabulary_recall_correct" || type === "vocabulary_practice_correct") return "good";
    if (type === "vocabulary_self_assessed_known") return "self_assessed";
    if (type === "vocabulary_skipped") return "skipped";
    if (type === "vocabulary_removed") return "removed";
    return "tracked";
  }

  function resultFor(type, quality, input) {
    var score = numberOrNull(input && input.score);
    if (type === "vocabulary_recall_correct" || type === "vocabulary_practice_correct") {
      return { outcome: "correct", isCorrect: true, score: score == null ? 1 : score, quality: quality, hintUsed: input && input.hintUsed === true };
    }
    if (type === "vocabulary_recall_wrong" || type === "vocabulary_practice_wrong") {
      return { outcome: "wrong", isCorrect: false, score: score == null ? 0 : score, quality: quality, hintUsed: input && input.hintUsed === true };
    }
    if (type === "vocabulary_self_assessed_known") return { outcome: "self_assessed", isCorrect: null, score: score, quality: quality, hintUsed: false };
    if (type === "vocabulary_skipped") return { outcome: "skipped", isCorrect: null, score: score, quality: quality, hintUsed: false };
    if (type === "vocabulary_removed") return { outcome: "removed", isCorrect: null, score: score, quality: quality, hintUsed: false };
    return { outcome: "tracked", isCorrect: null, score: score, quality: quality, hintUsed: input && input.hintUsed === true };
  }

  function createVocabularyMemoryEvidence(input) {
    var source = input && typeof input === "object" ? input : {};
    var type = stringOrNull(source.type);
    if (TYPES.indexOf(type) === -1) return null;
    var identityApi = loadIdentityApi();
    if (!identityApi || typeof identityApi.buildMemoryItemIdentity !== "function") return null;
    var word = stringOrNull(source.word || source.targetText);
    var itemType = stringOrNull(source.itemType) || (type === "reading_word_added" ? "reading_word" : "word");
    var identity = identityApi.buildMemoryItemIdentity({
      itemType: itemType,
      word: word,
      lemma: stringOrNull(source.lemma)
    });
    if (!identity || identity.valid !== true) return null;
    var quality = normalizeQuality(type, source);
    var metadata = {
      itemType: itemType,
      word: identity.normalizedKey,
      lemma: stringOrNull(source.lemma),
      itemKey: identity.itemKey,
      interactionType: type,
      source: stringOrNull(source.source),
      articleId: stringOrNull(source.articleId),
      lessonId: stringOrNull(source.lessonId),
      courseId: stringOrNull(source.courseId),
      hintUsed: source.hintUsed === true,
      attemptCount: numberOrNull(source.attemptCount),
      score: numberOrNull(source.score),
      quality: quality
    };
    Object.keys(metadata).forEach(function (key) {
      if (metadata[key] === null || metadata[key] === undefined || metadata[key] === "undefined" || metadata[key] === "null") delete metadata[key];
    });
    var event = {
      type: type,
      source: stringOrNull(source.source) || "word_training_runtime_v1",
      targetText: word,
      metadata: metadata,
      result: resultFor(type, quality, source)
    };
    if (stringOrNull(source.eventId)) {
      event.eventId = stringOrNull(source.eventId);
      event.id = stringOrNull(source.eventId);
    }
    if (stringOrNull(source.timestamp)) event.timestamp = stringOrNull(source.timestamp);
    if (stringOrNull(source.lessonId)) event.lessonId = stringOrNull(source.lessonId);
    if (stringOrNull(source.taskId)) event.taskId = stringOrNull(source.taskId);
    if (stringOrNull(source.taskType)) event.taskType = stringOrNull(source.taskType);
    if (Array.isArray(source.knowledgePointIds)) event.knowledgePointIds = source.knowledgePointIds.filter(stringOrNull);
    return event;
  }

  var api = Object.freeze({
    MEMORY_VOCABULARY_EVENTS_VERSION: MEMORY_VOCABULARY_EVENTS_VERSION,
    VOCABULARY_MEMORY_EVENT_TYPES: TYPES,
    createVocabularyMemoryEvidence: createVocabularyMemoryEvidence
  });

  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (typeof window !== "undefined") window.MemoryVocabularyEvents = api;
})();
