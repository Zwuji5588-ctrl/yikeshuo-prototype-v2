(function vocabularyMemoryReadModelModule(global) {
  "use strict";

  function normalizeWord(value) {
    const identity = global.MemoryItemIdentity;
    if (identity && typeof identity.normalizeWordKey === "function") {
      return identity.normalizeWordKey(value);
    }
    return typeof value === "string"
      ? value.normalize("NFKC").trim().toLowerCase().replace(/\s+/g, " ")
      : "";
  }

  function parseNow(now) {
    if (typeof now === "number" && Number.isFinite(now)) return now;
    if (typeof now === "string") {
      const parsed = Date.parse(now);
      return Number.isFinite(parsed) ? parsed : null;
    }
    return null;
  }

  function parseTimestamp(value) {
    if (typeof value === "number" && Number.isFinite(value)) return value;
    if (typeof value === "string") {
      const parsed = Date.parse(value);
      return Number.isFinite(parsed) ? parsed : null;
    }
    return null;
  }

  function stringValue(value) {
    return typeof value === "string" && value.trim() ? value.trim() : "";
  }

  function legacyWordLookup(legacyWords) {
    const lookup = {};
    const records = Array.isArray(legacyWords)
      ? legacyWords
      : legacyWords && typeof legacyWords === "object"
        ? Object.values(legacyWords)
        : [];
    records.forEach((record) => {
      if (!record || typeof record !== "object") return;
      const key = normalizeWord(record.text || record.word || "");
      if (key && !lookup[key]) lookup[key] = record;
    });
    return lookup;
  }

  function categoryFor(item, nowMs) {
    const status = stringValue(item.status) || "new";
    if (status === "suspended") return "suspended";
    if (status === "focus") return "focus";
    const dueAt = parseTimestamp(item.nextReviewAt);
    if (dueAt !== null && nowMs !== null && dueAt <= nowMs) return "due";
    if (status === "mastered") return "mastered";
    if (status === "new") return "new";
    return "learning";
  }

  function compareByDueThenKey(a, b) {
    const aDue = parseTimestamp(a.nextReviewAt);
    const bDue = parseTimestamp(b.nextReviewAt);
    const aTime = aDue === null ? Number.POSITIVE_INFINITY : aDue;
    const bTime = bDue === null ? Number.POSITIVE_INFINITY : bDue;
    if (aTime !== bTime) return aTime - bTime;
    return a.itemKey.localeCompare(b.itemKey);
  }

  function compareFocus(a, b) {
    const priority = Number(b.priority || 0) - Number(a.priority || 0);
    if (priority) return priority;
    const failures = Number(b.failureCount || 0) - Number(a.failureCount || 0);
    if (failures) return failures;
    return compareByDueThenKey(a, b);
  }

  function buildVocabularyMemoryReadModel({ memoryItems, legacyWords, now } = {}) {
    const nowMs = parseNow(now);
    const lookup = legacyWordLookup(legacyWords);
    const allItems = [];
    const categories = {
      focusItems: [],
      dueItems: [],
      newItems: [],
      learningItems: [],
      masteredItems: [],
      suspendedItems: []
    };

    Object.keys(memoryItems || {}).sort().forEach((itemKey) => {
      const memoryItem = memoryItems[itemKey];
      if (!memoryItem || memoryItem.itemType !== "word" || !itemKey.startsWith("word:")) return;
      const canonicalWord = itemKey.slice("word:".length);
      const legacy = lookup[canonicalWord] || {};
      const category = categoryFor(memoryItem, nowMs);
      const view = {
        ...memoryItem,
        itemKey,
        itemType: "word",
        category,
        nextReviewAt: memoryItem.nextReviewAt || null,
        lastCompletedAt: memoryItem.lastReviewedAt || null,
        text: stringValue(legacy.text || legacy.word) || canonicalWord,
        trans: stringValue(legacy.trans),
        meaning: stringValue(legacy.meaning) || stringValue(legacy.trans).split(" · ").slice(1).join(" · "),
        phonetic: stringValue(legacy.phonetic) || stringValue(legacy.trans).split(" · ")[0],
        source: stringValue(legacy.source) || stringValue(legacy.type) || (memoryItem.sources || [])[0] || "",
        articleId: stringValue(legacy.articleId) || (memoryItem.articleIds || [])[0] || ""
      };
      allItems.push(view);
      categories[`${category}Items`].push(view);
    });

    categories.focusItems.sort(compareFocus);
    categories.dueItems.sort(compareByDueThenKey);
    ["newItems", "learningItems", "masteredItems", "suspendedItems"].forEach((key) => {
      categories[key].sort((a, b) => a.itemKey.localeCompare(b.itemKey));
    });

    const activeItems = allItems.filter((item) => item.category !== "suspended");
    const byItemKey = Object.fromEntries(allItems.map((item) => [item.itemKey, item]));
    return {
      now: nowMs,
      items: activeItems,
      allItems,
      byItemKey,
      ...categories
    };
  }

  const api = { buildVocabularyMemoryReadModel };
  global.VocabularyMemoryReadModel = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
