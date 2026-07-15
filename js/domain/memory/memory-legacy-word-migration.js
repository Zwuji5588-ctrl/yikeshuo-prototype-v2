(function () {
  "use strict";

  var MEMORY_LEGACY_WORD_MIGRATION_VERSION = "memory-legacy-word-migration-v1";

  function loadIdentityApi() {
    if (typeof window !== "undefined" && window.MemoryItemIdentity) return window.MemoryItemIdentity;
    if (typeof require === "function") {
      try { return require("./memory-item-identity.js"); } catch (error) { return null; }
    }
    return null;
  }

  function stableStringify(value) {
    if (value === null || typeof value !== "object") return JSON.stringify(value);
    if (Array.isArray(value)) return "[" + value.map(stableStringify).join(",") + "]";
    return "{" + Object.keys(value).sort().map(function (key) { return JSON.stringify(key) + ":" + stableStringify(value[key]); }).join(",") + "}";
  }

  function hash(value) {
    var text = String(value);
    var result = 2166136261;
    for (var index = 0; index < text.length; index += 1) {
      result ^= text.charCodeAt(index);
      result = Math.imul(result, 16777619);
    }
    return (result >>> 0).toString(16).padStart(8, "0");
  }

  function createLegacyWordSyncState(value) {
    var source = value && typeof value === "object" ? value : {};
    return {
      version: 2,
      legacyWordFingerprints: source.legacyWordFingerprints && typeof source.legacyWordFingerprints === "object" ? Object.assign({}, source.legacyWordFingerprints) : {},
      legacyWordSnapshots: source.legacyWordSnapshots && typeof source.legacyWordSnapshots === "object" ? JSON.parse(JSON.stringify(source.legacyWordSnapshots)) : {},
      legacyCutover: source.legacyCutover && typeof source.legacyCutover === "object"
        ? { version: 1, itemKeys: source.legacyCutover.itemKeys && typeof source.legacyCutover.itemKeys === "object" ? JSON.parse(JSON.stringify(source.legacyCutover.itemKeys)) : {} }
        : { version: 1, itemKeys: {} }
    };
  }

  function createWordSnapshot(word, identity) {
    return {
      itemKey: identity.itemKey,
      box: Number(word.box) || 0,
      struggles: Number(word.struggles) || 0,
      reviews: Number(word.reviews) || 0,
      lastSeen: Number.isFinite(Number(word.lastSeen)) ? Number(word.lastSeen) : null,
      lastCompletedAt: Number.isFinite(Number(word.lastCompletedAt)) ? Number(word.lastCompletedAt) : null,
      nextReviewAt: Number.isFinite(Number(word.nextReviewAt)) ? Number(word.nextReviewAt) : null,
      mastered: word.mastered === true,
      userTracked: word.userTracked === true,
      source: typeof word.source === "string" ? word.source : typeof word.type === "string" ? word.type : null,
      articleId: typeof word.articleId === "string" ? word.articleId : null
    };
  }

  function isSchedulingSnapshotChanged(previous, next) {
    var fields = ["box", "struggles", "reviews", "lastSeen", "lastCompletedAt", "nextReviewAt", "mastered", "userTracked"];
    return fields.some(function (field) { return previous[field] !== next[field]; });
  }

  function isMetadataSnapshotChanged(previous, next) {
    if (!previous) return !!(next.source || next.articleId);
    return previous.source !== next.source || previous.articleId !== next.articleId;
  }

  function createLegacyWordEvidence(input) {
    var source = input && typeof input === "object" ? input : {};
    var identityApi = loadIdentityApi();
    var syncState = createLegacyWordSyncState(source.syncState);
    var evidenceEvents = [];
    if (!identityApi || typeof identityApi.buildMemoryItemIdentity !== "function") return { evidenceEvents: evidenceEvents, syncState: syncState };

    Object.keys(source.words && typeof source.words === "object" ? source.words : {}).sort().forEach(function (key) {
      var word = source.words[key];
      if (!word || word.userTracked !== true) return;
      var identity = identityApi.buildMemoryItemIdentity({ itemType: "word", word: word.text || key, lemma: word.lemma });
      if (!identity || identity.valid !== true) return;
      var snapshot = createWordSnapshot(word, identity);
      var fingerprint = hash(stableStringify(snapshot));
      if (syncState.legacyWordFingerprints[identity.itemKey] === fingerprint) return;
      var previousSnapshot = syncState.legacyWordSnapshots[identity.itemKey] || null;
      var isCutover = !!(syncState.legacyCutover && syncState.legacyCutover.itemKeys && syncState.legacyCutover.itemKeys[identity.itemKey]);
      var changeKind = !previousSnapshot
        ? "import"
        : isSchedulingSnapshotChanged(previousSnapshot, snapshot)
          ? "scheduling_state"
          : "metadata_only";
      if (isCutover) {
        syncState.legacyWordFingerprints[identity.itemKey] = fingerprint;
        syncState.legacyWordSnapshots[identity.itemKey] = JSON.parse(JSON.stringify(snapshot));
        if (!isMetadataSnapshotChanged(previousSnapshot, snapshot)) return;
        changeKind = "metadata_only";
      }
      var eventId = "legacy-word:" + identity.itemKey + ":" + fingerprint;
      evidenceEvents.push({
        eventId: eventId,
        id: eventId,
        type: changeKind === "import" ? "legacy_word_state_imported" : changeKind === "metadata_only" ? "legacy_word_metadata_changed" : "legacy_word_state_changed",
        timestamp: typeof source.timestamp === "string" ? source.timestamp : new Date(0).toISOString(),
        source: "memory_legacy_word_adapter_v1",
        metadata: { itemType: "word", word: identity.normalizedKey, legacyWordSnapshot: snapshot, legacyChangeKind: changeKind },
        result: { outcome: "legacy_import", isCorrect: null }
      });
      syncState.legacyWordFingerprints[identity.itemKey] = fingerprint;
      syncState.legacyWordSnapshots[identity.itemKey] = JSON.parse(JSON.stringify(snapshot));
    });
    return { evidenceEvents: evidenceEvents, syncState: syncState };
  }

  var api = Object.freeze({
    MEMORY_LEGACY_WORD_MIGRATION_VERSION: MEMORY_LEGACY_WORD_MIGRATION_VERSION,
    createLegacyWordSyncState: createLegacyWordSyncState,
    createWordSnapshot: createWordSnapshot,
    createLegacyWordEvidence: createLegacyWordEvidence,
    stableStringify: stableStringify,
    hash: hash
  });

  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (typeof window !== "undefined") window.MemoryLegacyWordMigration = api;
})();
