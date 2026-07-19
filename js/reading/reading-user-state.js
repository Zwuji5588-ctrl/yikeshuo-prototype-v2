(function () {
  "use strict";

  var VERSION = 1;
  var STATE_KEY = "yks_reading_user_state";

  function clone(value) { return JSON.parse(JSON.stringify(value)); }
  function isObject(value) { return value && typeof value === "object" && !Array.isArray(value); }
  function validIso(value) { return typeof value === "string" && !Number.isNaN(Date.parse(value)); }
  function number(value, fallback) { var n = Number(value); return Number.isFinite(n) ? n : fallback; }
  function dayKey(value) { return validIso(value) ? value.slice(0, 10) : ""; }
  function baseArticle(value) {
    var item = isObject(value) ? value : {};
    return {
      progressPercent: Math.max(0, Math.min(100, Math.round(number(item.progressPercent, 0)))),
      accumulatedSeconds: Math.max(0, Math.round(number(item.accumulatedSeconds, 0))),
      lastReadAt: validIso(item.lastReadAt) ? item.lastReadAt : null,
      completedAt: validIso(item.completedAt) ? item.completedAt : null,
      newWordIds: Array.isArray(item.newWordIds) ? Array.from(new Set(item.newWordIds.filter(function (id) { return typeof id === "string" && id; }))) : [],
      newWords: isObject(item.newWords) ? item.newWords : {},
      startedAt: validIso(item.startedAt) ? item.startedAt : null,
      lastPosition: Math.max(0, Math.min(1, number(item.lastPosition, 0)))
    };
  }
  function createReadingUserState(input) {
    var source = isObject(input) ? input : {};
    var articles = {};
    Object.keys(isObject(source.articles) ? source.articles : {}).forEach(function (id) { articles[id] = baseArticle(source.articles[id]); });
    return { version: VERSION, articles: articles, readLaterIds: Array.isArray(source.readLaterIds) ? Array.from(new Set(source.readLaterIds.filter(function (id) { return typeof id === "string" && id; }))) : [] };
  }
  function getStorage() { return typeof window !== "undefined" && window.STORE ? window.STORE : null; }
  function loadReadingUserState() {
    var store = getStorage();
    var existing = store?.getJSON?.(STATE_KEY, null);
    if (isObject(existing)) return createReadingUserState(existing);
    var legacy = store?.getJSON?.(store.KEYS.READER_PROGRESS, {});
    var articles = typeof window !== "undefined" ? window.ReadingContentRegistry?.getAllReadingArticles?.() : [];
    var migrated = migrateLegacyReadingProgress({ legacyProgress: legacy, articles: articles });
    if (Object.keys(migrated.articles).length > 0) store?.setJSON?.(STATE_KEY, migrated);
    return migrated;
  }
  function saveReadingUserState(state) { var normalized = createReadingUserState(state); getStorage()?.setJSON?.(STATE_KEY, normalized); return clone(normalized); }
  function findArticleByTitle(articles, title) { return (Array.isArray(articles) ? articles : []).find(function (article) { return article && article.title === title; }) || null; }
  function migrateLegacyReadingProgress(input) {
    var args = isObject(input) ? input : {};
    var out = createReadingUserState();
    Object.keys(isObject(args.legacyProgress) ? args.legacyProgress : {}).forEach(function (title) {
      var article = findArticleByTitle(args.articles, title); var legacy = args.legacyProgress[title];
      var record = isObject(legacy) ? legacy : { progressPercent: legacy };
      var progress = Math.round(number(record.progressPercent, number(record.progress, 0)));
      var timestamp = record.lastReadAt || record.updatedAt || record.timestamp;
      if (!article || !validIso(timestamp) || progress <= 0) return;
      out.articles[article.id] = baseArticle({ progressPercent: progress, lastReadAt: timestamp, startedAt: timestamp, lastPosition: progress / 100 });
    });
    return out;
  }
  function recordReadingProgress(input) {
    var args = isObject(input) ? input : {}; var state = createReadingUserState(args.state); var id = args.articleId;
    if (typeof id !== "string" || !id || !validIso(args.timestamp)) return state;
    var record = baseArticle(state.articles[id]); var progress = Math.max(0, Math.min(100, Math.round(number(args.progressPercent, record.progressPercent))));
    if (progress >= 95) { progress = 100; record.completedAt = args.timestamp; }
    record.progressPercent = progress; record.lastPosition = progress / 100; record.lastReadAt = args.timestamp; record.startedAt = record.startedAt || args.timestamp;
    state.articles[id] = record; return state;
  }
  function recordReadingSeconds(input) {
    var args = isObject(input) ? input : {}; var state = createReadingUserState(args.state); var id = args.articleId;
    if (typeof id !== "string" || !id || !validIso(args.timestamp)) return state;
    var record = baseArticle(state.articles[id]); record.accumulatedSeconds += Math.max(0, Math.round(number(args.seconds, 0))); record.lastReadAt = args.timestamp; record.startedAt = record.startedAt || args.timestamp; state.articles[id] = record; return state;
  }
  function recordNewWord(input) {
    var args = isObject(input) ? input : {}; var state = createReadingUserState(args.state); var id = args.articleId; var word = typeof args.wordId === "string" ? args.wordId.toLowerCase() : "";
    if (!id || !word || !validIso(args.timestamp)) return state;
    var record = baseArticle(state.articles[id]); if (record.newWordIds.indexOf(word) < 0) record.newWordIds.push(word); record.newWords[word] = args.timestamp; record.lastReadAt = args.timestamp; record.startedAt = record.startedAt || args.timestamp; state.articles[id] = record; return state;
  }
  function getReadingStateProjection(input) {
    var args = isObject(input) ? input : {}; var state = createReadingUserState(args.state); var articles = Array.isArray(args.articles) ? args.articles : []; var now = validIso(args.now) ? args.now : new Date().toISOString(); var today = dayKey(now);
    var cards = articles.map(function (article) { var record = baseArticle(state.articles[article.id]); return Object.assign({}, article, { progressPercent: record.progressPercent, progress: record.progressPercent, isRead: !!record.completedAt, lastReadAt: record.lastReadAt, accumulatedSeconds: record.accumulatedSeconds, newWordIds: record.newWordIds.slice() }); });
    var inProgress = cards.filter(function (article) { return article.progressPercent > 0 && article.progressPercent < 100; }).sort(function (a, b) { return String(b.lastReadAt || "").localeCompare(String(a.lastReadAt || "")); })[0] || null;
    var todayRecords = Object.keys(state.articles).map(function (id) { return state.articles[id]; }).filter(function (record) { return dayKey(record.lastReadAt) === today; });
    var newWords = new Set(); todayRecords.forEach(function (record) { Object.keys(record.newWords || {}).forEach(function (word) { if (dayKey(record.newWords[word]) === today) newWords.add(word); }); });
    return { articles: cards, continueReading: inProgress, recommendedReading: cards[0] || null, readLaterIds: state.readLaterIds.slice(), summary: { todayProgressPercent: todayRecords.reduce(function (max, record) { return Math.max(max, record.progressPercent); }, 0), todayNewWords: newWords.size, todayReadingMinutes: Math.floor(todayRecords.reduce(function (sum, record) { return sum + record.accumulatedSeconds; }, 0) / 60), readingMinutes: Math.floor(Object.keys(state.articles).reduce(function (sum, id) { return sum + state.articles[id].accumulatedSeconds; }, 0) / 60), completedCount: cards.filter(function (article) { return article.progressPercent === 100; }).length } };
  }
  function addToReadLater(state, articleId) { var next = createReadingUserState(state); if (typeof articleId === "string" && articleId && next.readLaterIds.indexOf(articleId) < 0) next.readLaterIds.push(articleId); return next; }
  function removeFromReadLater(state, articleId) { var next = createReadingUserState(state); next.readLaterIds = next.readLaterIds.filter(function (id) { return id !== articleId; }); return next; }
  var api = { VERSION: VERSION, STATE_KEY: STATE_KEY, createReadingUserState: createReadingUserState, loadReadingUserState: loadReadingUserState, saveReadingUserState: saveReadingUserState, migrateLegacyReadingProgress: migrateLegacyReadingProgress, recordReadingProgress: recordReadingProgress, recordReadingSeconds: recordReadingSeconds, recordNewWord: recordNewWord, getReadingStateProjection: getReadingStateProjection, addToReadLater: addToReadLater, removeFromReadLater: removeFromReadLater };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (typeof window !== "undefined") window.ReadingUserState = api;
})();
