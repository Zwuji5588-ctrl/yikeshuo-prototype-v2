(function () {
  "use strict";

  var MEMORY_ITEM_IDENTITY_VERSION = "memory-item-identity-v1";

  function isNonEmptyString(value) {
    return typeof value === "string" && value.trim() !== "";
  }

  function normalizeUnicode(value) {
    return String(value || "").normalize("NFKC")
      .replace(/[\u2018\u2019\u201B\u2032]/g, "'")
      .replace(/[\u2010-\u2015\u2212]/g, "-")
      .replace(/\s+/g, " ")
      .trim()
      .toLowerCase();
  }

  function normalizeWordKey(value) {
    var normalized = normalizeUnicode(value)
      .replace(/^[\s\p{P}\p{S}]+|[\s\p{P}\p{S}]+$/gu, "")
      .replace(/\s+/g, " ");
    return normalized;
  }

  function canonicalItemType(value) {
    if (value === "word" || value === "reading_word") return "word";
    if (value === "grammar" || value === "listening" || value === "pronunciation" || value === "expression") return value;
    return null;
  }

  function pickStableKey(input, itemType) {
    if (itemType === "word") {
      var lemma = normalizeWordKey(input && input.lemma);
      return lemma || normalizeWordKey(input && (input.word || input.targetText || input.key));
    }
    return normalizeUnicode(input && (input.targetId || input.knowledgePointId || input.canonicalKey || input.key));
  }

  function buildMemoryItemIdentity(input) {
    var source = input && typeof input === "object" ? input : {};
    var itemType = canonicalItemType(source.itemType || source.type || source.modality);
    if (!itemType) return { valid: false, reason: "unsupported_memory_item_type", itemKey: null, itemType: null, normalizedKey: null };

    var normalizedKey = pickStableKey(source, itemType);
    if (!isNonEmptyString(normalizedKey)) {
      return { valid: false, reason: "invalid_memory_item_key", itemKey: null, itemType: itemType, normalizedKey: null };
    }

    return {
      valid: true,
      itemType: itemType,
      normalizedKey: normalizedKey,
      itemKey: itemType + ":" + normalizedKey
    };
  }

  var api = Object.freeze({
    MEMORY_ITEM_IDENTITY_VERSION: MEMORY_ITEM_IDENTITY_VERSION,
    normalizeWordKey: normalizeWordKey,
    canonicalItemType: canonicalItemType,
    buildMemoryItemIdentity: buildMemoryItemIdentity
  });

  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (typeof window !== "undefined") window.MemoryItemIdentity = api;
})();
