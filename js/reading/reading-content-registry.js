(function () {
  "use strict";
  var REGISTRY_VERSION = "reading_content_registry_v1";
  var registry = [];
  function clone(value) { return JSON.parse(JSON.stringify(value)); }
  function normalizeCategoryLabel(value) {
    var label = typeof value === "string" ? value.trim() : "";
    return label === "undefined" || label === "null" ? "" : label;
  }
  function normalize(article) {
    if (!article || typeof article.id !== "string" || !article.id) return null;
    return { id: article.id, contentType: article.contentType || "article", title: article.title || "", description: article.description || article.desc || "", level: article.level || "", category: article.category || article.cat || "", categoryLabel: normalizeCategoryLabel(article.categoryLabel || article.sub), estimatedMinutes: Number(article.estimatedMinutes) || Math.max(1, Math.ceil((Number(article.wordCount) || 0) / 90)), wordCount: Number(article.wordCount) || 0, cover: article.cover || "", body: article.body || "", vocabulary: Array.isArray(article.vocabulary) ? article.vocabulary.slice() : (Array.isArray(article.vocab) ? article.vocab.slice() : []), keyVocabulary: Array.isArray(article.keyVocabulary) ? article.keyVocabulary.slice() : [], comprehensionChecks: Array.isArray(article.comprehensionChecks) ? article.comprehensionChecks.slice() : [], speakingPrompt: article.speakingPrompt || "", audioUrl: article.audioUrl || "", audioSrc: article.audioSrc || "", audioScript: article.audioScript || "", supportAccess: article.supportAccess && typeof article.supportAccess === "object" ? Object.assign({}, article.supportAccess) : {}, chapters: Array.isArray(article.chapters) ? article.chapters.slice() : [], source: article.source || "prototype_reading_content_v1", isPrototypeContent: true };
  }
  function registerPrototypeReadingArticles(cards, bodies) {
    var bodyMap = bodies && typeof bodies === "object" ? bodies : {}; var seen = {};
    registry = (Array.isArray(cards) ? cards : []).map(function (card) { return normalize(Object.assign({}, card, { body: bodyMap[card.id] || card.body || "" })); }).filter(function (article) { return article && article.body && !seen[article.id] && (seen[article.id] = true); });
    return getAllReadingArticles();
  }
  function getAllReadingArticles() { return clone(registry); }
  function getReadingArticleById(id) { var item = registry.find(function (article) { return article.id === id; }); return item ? clone(item) : null; }
  function validateReadingContentRegistry() { return registry.length === 16 && registry.every(function (article) { return article && article.id && article.title && article.body && article.isPrototypeContent === true; }); }
  var api = { REGISTRY_VERSION: REGISTRY_VERSION, registerPrototypeReadingArticles: registerPrototypeReadingArticles, getAllReadingArticles: getAllReadingArticles, getReadingArticleById: getReadingArticleById, validateReadingContentRegistry: validateReadingContentRegistry };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (typeof window !== "undefined") window.ReadingContentRegistry = api;
})();
