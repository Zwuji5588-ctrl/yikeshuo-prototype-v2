(function vocabularyLegacyMetadataAdapterModule(global) {
  "use strict";

  const ALLOWED_METADATA_FIELDS = Object.freeze([
    "text",
    "lemma",
    "trans",
    "meaning",
    "phonetic",
    "type",
    "source",
    "articleId",
    "lessonId",
    "courseId"
  ]);

  const FORBIDDEN_SCHEDULING_FIELDS = Object.freeze([
    "userTracked",
    "count",
    "reviews",
    "struggles",
    "box",
    "lastSeen",
    "lastCompletedAt",
    "nextReviewAt",
    "mastered",
    "status",
    "due",
    "known",
    "unknown"
  ]);

  function normalizeWordKey(value) {
    const identity = global.MemoryItemIdentity;
    if (identity && typeof identity.normalizeWordKey === "function") {
      return identity.normalizeWordKey(value);
    }
    return typeof value === "string"
      ? value.normalize("NFKC").trim().toLowerCase().replace(/\s+/g, " ")
      : "";
  }

  function cleanString(value) {
    return typeof value === "string" ? value.trim() : "";
  }

  function buildVocabularyLegacyMetadataPatch(input = {}) {
    const patch = {};
    for (const field of ALLOWED_METADATA_FIELDS) {
      const value = cleanString(input[field]);
      if (value) patch[field] = value;
    }
    if (!patch.text) {
      const fallback = cleanString(input.word);
      if (fallback) patch.text = fallback;
    }
    return patch;
  }

  function mergeVocabularyLegacyMetadata(existingRecord = {}, input = {}) {
    const patch = buildVocabularyLegacyMetadataPatch(input);
    return { ...existingRecord, ...patch };
  }

  function recordsEqual(a, b) {
    const aKeys = Object.keys(a || {}).sort();
    const bKeys = Object.keys(b || {}).sort();
    if (aKeys.length !== bKeys.length) return false;
    return aKeys.every((key, index) => key === bKeys[index] && a[key] === b[key]);
  }

  function upsertVocabularyLegacyMetadata(records = {}, input = {}) {
    const text = cleanString(input.text || input.word);
    const key = normalizeWordKey(input.lemma || text);
    if (!key) {
      return {
        records: { ...(records || {}) },
        changed: false,
        key: "",
        record: null
      };
    }

    const nextRecords = { ...(records || {}) };
    const existingKey = Object.prototype.hasOwnProperty.call(nextRecords, key)
      ? key
      : Object.keys(nextRecords).find((candidateKey) => normalizeWordKey(nextRecords[candidateKey]?.text || candidateKey) === key) || key;
    const existing = nextRecords[existingKey] || {};
    const merged = mergeVocabularyLegacyMetadata(existing, { ...input, text: text || existing.text || key });
    if (existingKey !== key) delete nextRecords[existingKey];
    nextRecords[key] = merged;

    return {
      records: nextRecords,
      changed: existingKey !== key || !recordsEqual(existing, merged),
      key,
      record: merged
    };
  }

  const api = {
    ALLOWED_METADATA_FIELDS,
    FORBIDDEN_SCHEDULING_FIELDS,
    buildVocabularyLegacyMetadataPatch,
    mergeVocabularyLegacyMetadata,
    upsertVocabularyLegacyMetadata
  };

  global.VocabularyLegacyMetadataAdapter = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
