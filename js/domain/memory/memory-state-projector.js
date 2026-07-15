(function () {
  "use strict";

  var MEMORY_STATE_PROJECTOR_VERSION = "memory-state-projector-v1";

  function clone(value) {
    return value == null ? value : JSON.parse(JSON.stringify(value));
  }

  function loadDependency(globalName, requirePath) {
    if (typeof window !== "undefined" && window[globalName]) return window[globalName];
    if (globalName === "MemoryScheduler" && typeof MemoryScheduler !== "undefined") return MemoryScheduler;
    if (typeof require === "function") {
      try { return require(requirePath); } catch (error) { return null; }
    }
    return null;
  }

  function normalizeProjection(value) {
    var source = value && typeof value === "object" ? value : {};
    return {
      version: 2,
      processedEvidenceIds: source.processedEvidenceIds && typeof source.processedEvidenceIds === "object" ? clone(source.processedEvidenceIds) : {},
      legacyWordFingerprints: source.legacyWordFingerprints && typeof source.legacyWordFingerprints === "object" ? clone(source.legacyWordFingerprints) : {},
      legacyWordSnapshots: source.legacyWordSnapshots && typeof source.legacyWordSnapshots === "object" ? clone(source.legacyWordSnapshots) : {},
      legacyCutover: source.legacyCutover && typeof source.legacyCutover === "object"
        ? { version: 1, itemKeys: source.legacyCutover.itemKeys && typeof source.legacyCutover.itemKeys === "object" ? clone(source.legacyCutover.itemKeys) : {} }
        : { version: 1, itemKeys: {} }
    };
  }

  function isFormalVocabularyEvidence(event) {
    return event && [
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
    ].indexOf(event.type) >= 0 && event.source !== "memory_legacy_word_adapter_v1";
  }

  function markCutover(memoryProjection, itemKey, event) {
    if (!memoryProjection.legacyCutover || typeof memoryProjection.legacyCutover !== "object") {
      memoryProjection.legacyCutover = { version: 1, itemKeys: {} };
    }
    if (!memoryProjection.legacyCutover.itemKeys || typeof memoryProjection.legacyCutover.itemKeys !== "object") {
      memoryProjection.legacyCutover.itemKeys = {};
    }
    if (memoryProjection.legacyCutover.itemKeys[itemKey]) return;
    memoryProjection.legacyCutover.itemKeys[itemKey] = {
      authority: "evidence_v1",
      cutoverAt: event.timestamp || null,
      legacyFingerprintAtCutover: memoryProjection.legacyWordFingerprints[itemKey] || null
    };
  }

  function getEvidenceIdentity(event, identityApi) {
    var metadata = event && event.metadata && typeof event.metadata === "object" ? event.metadata : {};
    var itemType = metadata.itemType || metadata.memoryItemType || event.itemType || event.modality || null;
    var word = metadata.word || metadata.wordId || event.word || null;
    if (!itemType && word) itemType = "word";
    return identityApi.buildMemoryItemIdentity({
      itemType: itemType,
      word: word || event.targetText,
      lemma: metadata.lemma || event.lemma,
      targetId: metadata.targetId || event.targetId,
      knowledgePointId: metadata.knowledgePointId || event.knowledgePointId,
      canonicalKey: metadata.canonicalKey || event.canonicalKey
    });
  }

  function projectMemoryState(input) {
    var source = input && typeof input === "object" ? input : {};
    var identityApi = loadDependency("MemoryItemIdentity", "./memory-item-identity.js");
    var scheduler = loadDependency("MemoryScheduler", "./memory-scheduler.js");
    var existing = source.state && typeof source.state === "object" ? source.state : {};
    var memoryItems = existing.memoryItems && typeof existing.memoryItems === "object" ? clone(existing.memoryItems) : {};
    var memoryProjection = normalizeProjection(existing.memoryProjection);
    var diagnostics = [];

    if (!identityApi || typeof identityApi.buildMemoryItemIdentity !== "function" || !scheduler || typeof scheduler.scheduleMemoryItem !== "function") {
      return { memoryItems: memoryItems, memoryProjection: memoryProjection, diagnostics: [{ reason: "memory_domain_unavailable" }] };
    }

    (Array.isArray(source.evidenceEvents) ? source.evidenceEvents : []).forEach(function (event) {
      var eventId = event && event.eventId;
      if (typeof eventId !== "string" || !eventId || memoryProjection.processedEvidenceIds[eventId]) return;
      var identity = getEvidenceIdentity(event, identityApi);
      if (!identity || identity.valid !== true) {
        diagnostics.push({ reason: "unprojectable_evidence", eventId: eventId });
        return;
      }
      if (isFormalVocabularyEvidence(event)) markCutover(memoryProjection, identity.itemKey, event);
      var scheduled = scheduler.scheduleMemoryItem({
        item: memoryItems[identity.itemKey] || null,
        evidence: event,
        identity: identity,
        now: source.now || event.timestamp
      });
      if (!scheduled || !scheduled.item) {
        diagnostics.push({ reason: "scheduler_rejected_evidence", eventId: eventId });
        return;
      }
      memoryItems[identity.itemKey] = scheduled.item;
      memoryProjection.processedEvidenceIds[eventId] = true;
      diagnostics = diagnostics.concat(Array.isArray(scheduled.diagnostics) ? scheduled.diagnostics : []);
    });

    return { memoryItems: memoryItems, memoryProjection: memoryProjection, diagnostics: diagnostics };
  }

  var api = Object.freeze({
    MEMORY_STATE_PROJECTOR_VERSION: MEMORY_STATE_PROJECTOR_VERSION,
    projectMemoryState: projectMemoryState
  });

  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (typeof window !== "undefined") window.MemoryStateProjector = api;
})();
