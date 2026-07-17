import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { execFileSync } from "node:child_process";
import { createRequire } from "node:module";

const ROOT = process.cwd();
const require = createRequire(import.meta.url);
const VocabularyMemoryReadModel = require(path.join(ROOT, "js/domain/memory/vocabulary-memory-read-model.js"));
const VocabularyLegacyMetadataAdapter = require(path.join(ROOT, "js/domain/memory/vocabulary-legacy-metadata-adapter.js"));
const passed = [];
const failed = [];

function check(id, condition, label) {
  (condition ? passed : failed).push(`[${condition ? "PASS" : "FAIL"}] ${id}. ${label}`);
}

function read(relativePath) {
  return fs.readFileSync(path.join(ROOT, relativePath), "utf8");
}

function section(html, startMarker, endMarker) {
  const start = html.indexOf(startMarker);
  const end = html.indexOf(endMarker, start);
  return start >= 0 && end > start ? html.slice(start, end) : "";
}

function hasTarget(markup, target) {
  return markup.includes(`data-target="${target}"`);
}

function countMatches(markup, pattern) {
  return (markup.match(pattern) || []).length;
}

const index = read("index.html");
const styles = read("styles.css");
const app = read("app.js");
const practice = section(index, '<section class="page page-practice', '<section class="page page-reading');
const vocab = section(index, '<section class="page page-vocab', '<section class="page page-favorites');
const favorites = section(index, '<section class="page page-favorites', '<section class="page page-root-learn');
const vocabTabs = section(vocab, '<section class="vocab-tabs"', '</section>');
const listeningSlice = read("js/practice/listening-practice-vertical-slice.js");
const vocabularySlice = read("js/practice/vocabulary-practice-vertical-slice.js");
const grammarSlice = read("js/practice/grammar-practice-vertical-slice.js");
const classifierStart = app.indexOf("const SR_INTERVALS");
const classifierEnd = app.indexOf("/* 计算某个词的下次到期时间 */", classifierStart);
let getVocabularyTrainingState = null;
let getWordPracticeSummary = null;
const classifierMemoryItems = {};
if (classifierStart >= 0 && classifierEnd > classifierStart) {
  const sandbox = {
    window: {
      VocabularyMemoryReadModel,
      LearningState: { getLearningState() { return { memoryItems: classifierMemoryItems }; } }
    },
    globalThis: {}
  };
  const summaryExport = app.slice(classifierStart, classifierEnd).includes("function getWordPracticeSummary")
    ? "\nglobalThis.getWordPracticeSummary = getWordPracticeSummary;"
    : "";
  vm.runInNewContext(`${app.slice(classifierStart, classifierEnd)}\nglobalThis.getVocabularyTrainingState = getVocabularyTrainingState;${summaryExport}`, sandbox);
  getVocabularyTrainingState = sandbox.globalThis.getVocabularyTrainingState;
  getWordPracticeSummary = sandbox.globalThis.getWordPracticeSummary;
}

try {
  execFileSync(process.execPath, ["--check", "app.js"], { cwd: ROOT, stdio: "pipe" });
  check(1, true, "app.js syntax ok");
} catch {
  check(1, false, "app.js syntax ok");
}

check(2, practice.includes('id="aiBuddyKicker"') && practice.includes('id="aiBuddyHint"') && practice.includes('id="aiBuddyBtn"'), "today recommendation card remains wired");
check(3, practice.includes('id="adaptiveListeningPracticeHost"') && practice.includes('id="adaptiveVocabularyPracticeHost"') && practice.includes('id="adaptiveGrammarPracticeHost"'), "all adaptive practice hosts remain");
check(3.1, /id="adaptiveListeningPracticeHost"[^>]*hidden/.test(practice), "adaptive listening host remains hidden in practice markup");
check(3.2, /id="adaptiveVocabularyPracticeHost"[^>]*hidden/.test(practice), "adaptive vocabulary host remains hidden in practice markup");
check(3.3, /id="adaptiveGrammarPracticeHost"[^>]*hidden/.test(practice), "adaptive grammar host remains hidden in practice markup");
check(3.4, ![app, listeningSlice, vocabularySlice, grammarSlice].some((src) => src.includes("__adaptivePracticeHostDisplayEnabled")), "no global boolean can authorize all adaptive hosts");
check(3.5, [listeningSlice, vocabularySlice, grammarSlice].every((src) => /renderUnavailable\s*\(/.test(src) && src.includes("isPracticeHomeHost") && src.includes("showHost")), "adaptive vertical slices cannot auto-show homepage hosts");
const goTodayStart = app.indexOf("function goTodayRecommendation()");
const goTodayEnd = app.indexOf("const rec = todayPracticeRecommendationViewModel", goTodayStart);
const goTodaySource = goTodayStart >= 0 && goTodayEnd > goTodayStart ? app.slice(goTodayStart, goTodayEnd) : "";
check(3.6, goTodaySource.includes('switchPage("listening-daily")') && goTodaySource.includes('switchPage("word-practice")') && goTodaySource.includes('switchPage("grammar-training")'), "top recommendation routes adaptive tasks to existing standalone training pages");
check(3.61, !goTodaySource.includes("__adaptiveListeningPracticeVerticalSlice?.render") && !goTodaySource.includes("__adaptiveVocabularyPracticeVerticalSlice?.render") && !goTodaySource.includes("__adaptiveGrammarPracticeVerticalSlice?.refresh"), "top recommendation does not inline-render vertical slices on practice home");
check(3.62, goTodaySource.includes("prepareAdaptiveVocabularyLaunch") && goTodaySource.includes("setWordPracticeAdaptiveLaunchContext"), "top vocabulary recommendation creates a formal adaptive word-practice launch context");
check(3.63, app.includes("function renderAdaptiveWordPracticeSession") && app.includes("getAdaptiveVocabularyViewModel") && app.includes("adaptiveVocabularyWordPracticeHost"), "word-practice can render the active adaptive vocabulary session in its own host");
check(3.64, app.includes("function enterNormalWordPractice") && app.includes("function enterAdaptiveWordPractice"), "word-practice has explicit normal and adaptive entry paths");
check(3.65, app.includes("adaptive_vocabulary_session_has_no_target") && app.includes("return false"), "empty adaptive vocabulary sessions do not silently fall back to the normal core deck");
check(3.66, app.includes("createVocabularyPracticeVerticalSlice") && app.includes("wordPracticeAdaptiveController"), "adaptive vocabulary mode reuses the existing vocabulary vertical slice runtime");
check(3.67, app.includes("clearWordPracticeAdaptiveLaunchContext") && app.includes('switchPage("practice")'), "adaptive vocabulary completion can return to practice without leaving a stale launch context");
const prepareLaunchStart = app.indexOf("function prepareAdaptiveVocabularyLaunch(");
const prepareLaunchEnd = app.indexOf("function setWordPracticeAdaptiveLaunchContext", prepareLaunchStart);
const prepareLaunchSource = prepareLaunchStart >= 0 && prepareLaunchEnd > prepareLaunchStart
  ? app.slice(prepareLaunchStart, prepareLaunchEnd)
  : "";
check(3.68, prepareLaunchSource.includes("getAdaptiveVocabularyRuntimeState") && prepareLaunchSource.includes("reused: true"), "an unfinished vocabulary recommendation reuses its active session");
check(3.69, prepareLaunchSource.includes("targetText") && !prepareLaunchSource.includes("options.length > 0"), "adaptive launch requires a real target word instead of accepting answer options as targets");
check(3.70, goTodaySource.includes("prepareAdaptiveVocabularyLaunch") && goTodaySource.includes("launchResult.ok") && goTodaySource.indexOf('switchPage("word-practice")') > goTodaySource.indexOf("launchResult.ok"), "word-practice navigation happens only after adaptive launch preflight succeeds");
check(3.71, app.includes("function invalidateAdaptiveRecommendationTask") && app.includes("invalidAdaptiveRecommendationTaskIds") && app.includes("renderTodayRecommendations()"), "an unavailable recommendation is invalidated and the top card refreshes immediately");
check(3.72, !app.includes("Adaptive vocabulary task is unavailable."), "adaptive vocabulary failures never expose an English technical toast");
check(3.73, app.includes("adaptiveVocabularyLaunchPending") && goTodaySource.includes("adaptiveVocabularyLaunchPending"), "top recommendation launch has a re-entry guard");
const wordPracticeHookStart = app.indexOf('pageHooks["word-practice"] = {');
const wordPracticeHookEnd = app.indexOf("/*", wordPracticeHookStart + 1);
const wordPracticeHookSource = wordPracticeHookStart >= 0 && wordPracticeHookEnd > wordPracticeHookStart
  ? app.slice(wordPracticeHookStart, wordPracticeHookEnd)
  : "";
check(3.74, wordPracticeHookSource.includes("handleInvalidAdaptiveVocabularyLaunch") && !wordPracticeHookSource.includes("syncWordPractice()"), "an invalid adaptive context returns to practice without entering the normal six-word deck");
const adaptiveRenderStart = app.indexOf("function renderAdaptiveWordPracticeSession()");
const adaptiveRenderEnd = app.indexOf("function enterAdaptiveWordPractice", adaptiveRenderStart);
const adaptiveRenderSource = adaptiveRenderStart >= 0 && adaptiveRenderEnd > adaptiveRenderStart
  ? app.slice(adaptiveRenderStart, adaptiveRenderEnd)
  : "";
check(3.75, adaptiveRenderSource.includes("viewModel.sessionId !== context.sessionId") && adaptiveRenderSource.includes("viewModel.taskId !== context.taskId"), "adaptive word-practice validates the exact launched session and task before rendering");
check(3.7, app.includes("buildAdaptiveScheduleForDailyRecommendationPlan") && app.includes("startAdaptiveListeningPractice") && app.includes("startAdaptiveVocabularyPractice") && app.includes("startAdaptiveGrammarPractice"), "adaptive candidates and runtime wiring remain available");
const overviewStart = practice.indexOf('class="practice-overview"');
const coreStart = practice.indexOf('class="training-section"');
const overview = overviewStart >= 0 && coreStart > overviewStart ? practice.slice(overviewStart, coreStart) : "";
const coreHeading = section(practice, 'class="training-section"', 'class="practice-core-grid"');
const funHeading = section(practice, 'class="practice-fun"', 'class="practice-fun-list"');
check(4, !overview.includes('class="section-title"'), "today recommendation card has no redundant section heading");
check(5, practice.includes('\u6838\u5fc3\u8bad\u7ec3'), "core training section exists");
check(6, practice.includes('\u5b66\u4e60\u7ba1\u7406'), "learning management section exists");
check(7, practice.includes('\u8da3\u5473\u8bad\u7ec3'), "fun training section exists");
check(8, coreHeading.includes('<span>\u6838\u5fc3\u8bad\u7ec3</span>') && countMatches(practice, /<span>\u6838\u5fc3\u8bad\u7ec3<\/span>/g) === 1, "core training heading appears once above its four cards");
check(9, funHeading.includes('<span>\u8da3\u5473\u8bad\u7ec3</span>') && countMatches(practice, /<span>\u8da3\u5473\u8bad\u7ec3<\/span>/g) === 1, "fun training heading appears once above its six rows");
check(10, app.includes('".training-section .section-title span"') && app.includes('".practice-fun .section-title span"'), "runtime targets section headings by their explicit containers");

const core = section(practice, 'class="practice-core-grid"', '</section>');
const coreTargets = ["phonetics", "vocab", "listening-daily", "grammar-training"];
check(11, coreTargets.every((target) => hasTarget(core, target)), "core training keeps all four original targets");
check(12, coreTargets.filter((target) => hasTarget(core, target)).length === 4, "core training contains exactly four target cards");
check(13, core.includes('\u97f3\u6807\u4e13\u9879') && core.includes('\u53d1\u97f3\u57fa\u7840'), "phonetics card copy is correct");
check(14, core.includes('\u5355\u8bcd\u8bad\u7ec3') && core.includes('\u6838\u5fc3\u5355\u8bcd'), "vocabulary card copy is correct");
check(15, core.includes('\u542c\u529b\u8bad\u7ec3') && core.includes('\u542c\u8fa8\u7406\u89e3'), "listening card copy is correct");
check(16, core.includes('\u8bed\u6cd5\u8bad\u7ec3') && core.includes('\u5f3a\u5316\u8bed\u6cd5'), "grammar card copy is correct");
check(17, !practice.includes("training-concave-layout") && !practice.includes("concave-center"), "old concave core layout is removed");

const management = section(practice, 'class="practice-management-grid"', '</section>');
check(18, hasTarget(management, "errorbook") && hasTarget(management, "favorites"), "management cards link to error book and existing favorites page");
check(19, management.includes('\u9519\u9898\u672c') && management.includes('\u590d\u4e60\u8584\u5f31\u9879'), "error book management copy is correct");
check(20, management.includes('\u6211\u7684\u6536\u85cf') && management.includes('\u67e5\u770b\u6536\u85cf\u5185\u5bb9'), "favorites management copy is correct");
check(21, !vocabTabs.includes('>\u6536\u85cf</button>'), "vocabulary training no longer exposes a favorites list filter");
check(22, vocab.includes('data-wp-action="star"') || app.includes('addFavorite(w.word, "word", "word-practice")'), "word-level favorite toggle remains");
check(23, favorites.includes('data-page="favorites"') && app.includes("STORE.KEYS.FAVORITES"), "favorites page and existing favorites storage remain reusable");

const fun = section(practice, 'class="practice-fun-list"', '</section>');
const funTargets = ["daily-challenge", "word-match", "expression-pass", "situation-speak", "root-learn", "accent-challenge"];
check(24, funTargets.every((target) => hasTarget(fun, target)), "all six fun training targets remain");
check(25, funTargets.filter((target) => hasTarget(fun, target)).length === 6, "fun training contains exactly six rows");
check(26, !practice.includes("fun-scroll") && !practice.includes("\u66f4\u591a\u8bad\u7ec3"), "no horizontal fun scroll or more-training page entry remains");

check(27, /\.practice-core-grid\s*\{[^}]*grid-template-columns:\s*repeat\(2,/s.test(styles), "core training uses a two-column grid");
check(28, /\.practice-management-grid\s*\{[^}]*grid-template-columns:\s*repeat\(2,/s.test(styles), "learning management uses two equal columns");
check(29, /\.practice-fun-list\s*\{[^}]*display:\s*flex[^}]*flex-direction:\s*column/s.test(styles), "fun training uses a vertical list");
check(30, /\.practice-fun-row\s*\+\s*\.practice-fun-row/s.test(styles), "fun rows use lightweight separators");
check(31, index.includes('data-target="home"') && index.includes('data-target="practice"') && index.includes('data-target="reading"') && index.includes('data-target="profile"'), "four bottom tabs remain");
check(32, !app.includes("DailyRecommendationPlan") || practice.includes('id="aiBuddyBtn"'), "recommendation wiring remains available without a new practice data path");
check(33, favorites.includes('data-favorites-back') && !favorites.includes('data-target="vocab"'), "favorites back control is no longer fixed to vocabulary training");
check(34, app.includes("favoritesReturnPage") && app.includes('target === "favorites"') && app.includes('favoritesReturnPage || "practice"'), "favorites records its source page and falls back to practice");
check(35, !favorites.includes("favorites-capacity") && !/\u5df2\u6536\u85cf\s*[^<]*\//.test(favorites), "favorites page has no capacity strip or quota copy");
check(36, !vocab.includes("vocab-limit") && !vocab.includes("vocab-stats"), "vocabulary training removes the old capacity hint and stat cards");
check(37, !vocab.includes("vocab-review-summary") && !vocab.includes('\u672c\u7ec4\u76ee\u6807') && !vocab.includes('\u4eca\u65e5\u76ee\u6807'), "vocabulary training removes duplicate group and daily goals");
check(38, countMatches(vocabTabs, /data-vocab-filter=/g) === 3, "vocabulary training exposes exactly three status filters");
check(39, ["review", "focus", "mastered"].every((filter) => vocabTabs.includes(`data-vocab-filter="${filter}"`)), "vocabulary filters use stable status identifiers");
check(40, vocabTabs.includes('id="vocabReviewCount"') && vocabTabs.includes('id="vocabFocusCount"') && vocabTabs.includes('id="vocabMasteredCount"'), "each vocabulary filter has a dynamic count");
check(41, !vocabTabs.includes("vocabTotalCount") && !vocabTabs.includes('\u5171<em') && !app.includes('setVocabCount("vocabTotalCount"'), "vocabulary training does not expose total vocabulary count");
check(42, app.includes("function getVocabularyTrainingState") && app.includes("VocabularyMemoryReadModel") && app.includes("memoryItems"), "one explicit memory read model owns vocabulary training status");
check(43, !app.includes("seed demo data on first visit") && !app.includes("seed.forEach(w => { store[w.text] = w; })"), "mock seed words are not persisted as user vocabulary progress");
check(44, app.includes("const dueWords = vocabularyState.review") && app.includes("const focusWords = vocabularyState.focus") && app.includes("const masteredWords = vocabularyState.mastered"), "counts derive from mutually exclusive classified word sets");
check(45, app.includes("function srGetDueWords()") && app.includes("vocabularyState.focus") && app.includes("vocabularyState.review"), "review candidates use the same memory training-state authority");
check(46, app.includes("recordVocabularyEvidence({") && app.includes("upsertLegacyVocabularyMetadata({") && !app.includes("entry.userTracked = true") && !app.includes("w.userTracked = true"), "real word interactions use formal evidence plus metadata-only WORDS writes");
check(47, app.includes("STORE.KEYS.WORDS") && app.includes("STORE.KEYS.FAVORITES"), "word state and favorites reuse existing persisted sources");
check(48, !app.includes("FAVORITES_FREE_LIMIT") && !app.includes("favorites.length >=") && !app.includes('\u5355\u8bcd\u65e0\u9650\u6536\u85cf'), "favorite actions have no quota or membership interception");
check(49, !/\u6536\u85cf\u4e0a\u9650\s*20\s*\u4e2a|\u5355\u8bcd\u65e0\u9650\u6536\u85cf|\u5347\u7ea7\u540e\u65e0\u9650\u6536\u85cf|\u66f4\u591a\u6536\u85cf\u989d\u5ea6/.test(index), "membership pages no longer promote favorite capacity benefits");
check(50, app.includes('\u6682\u65e0\u6536\u85cf\u5185\u5bb9') && app.includes('\u5728\u5b66\u4e60\u8fc7\u7a0b\u4e2d\u70b9\u51fb\u6536\u85cf\uff0c\u5373\u53ef\u5728\u8fd9\u91cc\u67e5\u770b') && !app.includes('\u5728\u5b66\u4e60\u8fc7\u7a0b\u4e2d\u70b9\u51fb\u6536\u85cf\u6309\u94ae\u6dfb\u52a0'), "favorites empty state uses the compact two-line copy");
check(51, countMatches(vocabTabs, /<button\b/g) === 3 && !vocabTabs.includes("vocab-total-count"), "only the three training statuses appear as equal clickable filters");
check(52, /\.vocab-tabs\s*\{[^}]*grid-template-columns:\s*repeat\(3,\s*minmax\(0,\s*1fr\)\)/s.test(styles), "three vocabulary status filters share equal width");
check(53, !/\.vocab-total-count\s*\{/s.test(styles) && !/\.favorites-capacity\s*\{/s.test(styles) && !/\.vocab-limit\s*\{/s.test(styles), "obsolete total-count and favorite capacity styles are removed");
const classifierNow = 1_000_000;
Object.assign(classifierMemoryItems, {
  "word:new": { itemKey: "word:new", itemType: "word", status: "new" },
  "word:due": { itemKey: "word:due", itemType: "word", status: "learning", nextReviewAt: classifierNow - 1 },
  "word:focus": { itemKey: "word:focus", itemType: "word", status: "focus", nextReviewAt: classifierNow + 1 },
  "word:mastered": { itemKey: "word:mastered", itemType: "word", status: "mastered", nextReviewAt: classifierNow + 1 }
});
const classifiedState = getVocabularyTrainingState?.([
  { text: "new", userTracked: true, nextReviewAt: classifierNow - 1, box: 6, struggles: 99 },
  { text: "due", userTracked: true, nextReviewAt: classifierNow + 1, box: 0, struggles: 0 },
  { text: "focus", userTracked: true, nextReviewAt: classifierNow + 1, box: 0, struggles: 0 },
  { text: "mastered", userTracked: true, nextReviewAt: classifierNow - 1, box: 0, struggles: 0 },
  { text: "legacy-seed", nextReviewAt: classifierNow - 1, box: 6, struggles: 2 }
], classifierNow);
check(54, classifiedState?.review.length === 1 && classifiedState?.focus.length === 1 && classifiedState?.mastered.length === 1 && classifiedState?.tracked.length === 4 && classifiedState?.new.length === 1, "memory categories stay mutually exclusive and legacy scheduling fields do not inflate them");
const syncFavoritesStart = app.indexOf("function syncFavorites()");
const syncFavoritesEnd = app.indexOf("pageHooks.favorites", syncFavoritesStart);
const syncFavoritesSource = syncFavoritesStart >= 0 && syncFavoritesEnd > syncFavoritesStart ? app.slice(syncFavoritesStart, syncFavoritesEnd) : "";
check(55, syncFavoritesSource.includes("STORE.getJSON(STORE.KEYS.FAVORITES") && !syncFavoritesSource.includes("Membership.isMember") && !syncFavoritesSource.includes("STORE.setJSON"), "favorites rendering reads existing data without membership gating or clearing it");

const wordPractice = section(index, '<section class="page page-word-practice', '<section class="page page-listening-daily');
check(56, wordPractice.includes("今日核心词") && wordPractice.includes("已练") && wordPractice.includes("待复习") && !wordPractice.includes("需复习"), "word practice uses the unified pending-review copy");
check(57, wordPractice.includes('id="wpCoreWordCount"') && wordPractice.includes('id="wpPracticedTodayCount"') && wordPractice.includes('id="wpReviewDueCount"'), "word practice statistic fields have stable data bindings");
check(58, app.includes("function getWordPracticeSummary") && app.includes("getVocabularyTrainingState(records, now)") && app.includes("srGetDueWords()"), "word practice summary delegates review state to the shared vocabulary classifier");
check(59, !app.includes("const errorBook = STORE.getJSON(STORE.KEYS.ERRORBOOK") && !app.includes("lastSeen && w.lastSeen > todayCutoff"), "word practice no longer substitutes error-book or recent views for review status");
const summaryNow = new Date("2026-07-15T10:00:00.000Z").getTime();
Object.keys(classifierMemoryItems).forEach((key) => delete classifierMemoryItems[key]);
Object.assign(classifierMemoryItems, {
  "word:fresh": { itemKey: "word:fresh", itemType: "word", status: "learning", nextReviewAt: summaryNow + 1, lastReviewedAt: new Date(summaryNow).toISOString() },
  "word:due": { itemKey: "word:due", itemType: "word", status: "learning", nextReviewAt: summaryNow - 1, lastReviewedAt: new Date(summaryNow).toISOString() },
  "word:old": { itemKey: "word:old", itemType: "word", status: "mastered", nextReviewAt: summaryNow + 1, lastReviewedAt: new Date(summaryNow - 86400000).toISOString() }
});
const wordPracticeSummary = getWordPracticeSummary?.([
  { text: "legacy", nextReviewAt: summaryNow - 1, lastSeen: summaryNow, box: 6 },
  { text: "fresh", userTracked: true, nextReviewAt: summaryNow + 1, lastCompletedAt: summaryNow, box: 0 },
  { text: "due", userTracked: true, nextReviewAt: summaryNow - 1, lastCompletedAt: summaryNow, box: 6 },
  { text: "old", userTracked: true, nextReviewAt: summaryNow + 1, lastCompletedAt: summaryNow - 86400000, box: 6 }
], [{ word: "hello" }, { word: "coffee" }], summaryNow);
check(60, wordPracticeSummary?.coreWordCount === 2 && wordPracticeSummary?.practicedTodayCount === 2 && wordPracticeSummary?.reviewCount === 1, "core, practiced-today, and due counts use real resources and mutually consistent tracked records");
check(61, app.includes("recordVocabularyEvidence({") && app.includes("upsertLegacyVocabularyMetadata({") && !/w\.lastCompletedAt\s*=|entry\.lastSeen\s*=|entry\.nextReviewAt\s*=/.test(app), "real word practice completion no longer writes legacy scheduling timestamps");
const wordRecordEnd = app.indexOf("function recordWordPracticeResult", classifierStart);
const recordStore = {};
let srReviewWord = null;
if (classifierStart >= 0 && wordRecordEnd > classifierStart) {
  const fixedNow = 1_000_000;
  const FakeDate = class extends Date {
    static now() { return fixedNow; }
  };
  const recordMemoryItems = {};
  const sandbox = {
    Date: FakeDate,
    STORE: {
      KEYS: { WORDS: "words" },
      getJSON() { return recordStore; },
      setJSON(_key, value) { Object.assign(recordStore, value); }
    },
    syncWordPractice() {},
    window: {
      VocabularyLegacyMetadataAdapter,
      VocabularyMemoryReadModel,
      LearningState: {
        getLearningState() { return { memoryItems: recordMemoryItems }; },
        syncLegacyWordMemory() {},
        recordVocabularyMemoryEvidence() {}
      }
    },
    globalThis: {}
  };
  vm.runInNewContext(`${app.slice(classifierStart, wordRecordEnd)}\nglobalThis.srReviewWord = srReviewWord;\nglobalThis.getVocabularyTrainingState = getVocabularyTrainingState;`, sandbox);
  srReviewWord = sandbox.globalThis.srReviewWord;
  srReviewWord?.("coffee", false, { trans: "咖啡", type: "word-practice" });
  const recordedState = sandbox.globalThis.getVocabularyTrainingState(Object.values(recordStore), fixedNow);
check(62, recordStore.coffee?.text === "coffee" && !("userTracked" in recordStore.coffee) && !("lastCompletedAt" in recordStore.coffee) && !("nextReviewAt" in recordStore.coffee) && recordedState.tracked.length === 0, "a real incorrect word-practice result keeps only metadata while memory state remains the classifier authority");
} else {
  check(62, false, "a real incorrect word-practice result keeps only metadata while memory state remains the classifier authority");
}
const finishDeckStart = app.indexOf("const finishWPDeck = () =>");
const finishDeckMatch = finishDeckStart >= 0 ? app.slice(finishDeckStart).match(/^const finishWPDeck = \(\) => \{[\s\S]*?^\};/m) : null;
const finishDeckSource = finishDeckMatch?.[0] || "";
check(63, finishDeckSource.includes("syncWordPractice()") && !finishDeckSource.includes('querySelectorAll(".wp-stats article")'), "finishing a word-practice deck refreshes the shared summary instead of overwriting it with session counters");

const entryResolverMatch = app.match(/function resolveWordPracticeEntryMode\([^)]*\)\s*\{[\s\S]*?\n\}/);
let resolveWordPracticeEntryMode = null;
if (entryResolverMatch) {
  const sandbox = { globalThis: {} };
  vm.runInNewContext(`${entryResolverMatch[0]}\nglobalThis.resolveWordPracticeEntryMode = resolveWordPracticeEntryMode;`, sandbox);
  resolveWordPracticeEntryMode = sandbox.globalThis.resolveWordPracticeEntryMode;
}
const adaptiveEntry = {
  mode: "adaptive_reassessment",
  source: "daily_recommendation",
  sessionId: "session-vocabulary-1",
  taskId: "task-vocabulary-1",
  scheduleItemId: "schedule-vocabulary-1",
  returnPage: "practice",
  createdAt: "2026-07-16T10:00:00.000Z"
};
const matchingRuntime = {
  status: "awaiting_answer",
  session: {
    sessionId: "session-vocabulary-1",
    tasks: [{ taskId: "task-vocabulary-1", modality: "vocabulary", targetText: "hello" }]
  }
};
const firstAdaptiveResolution = resolveWordPracticeEntryMode?.(adaptiveEntry, matchingRuntime);
const secondAdaptiveResolution = resolveWordPracticeEntryMode?.(adaptiveEntry, matchingRuntime);
check(64, firstAdaptiveResolution?.mode === "adaptive_reassessment" && secondAdaptiveResolution?.mode === "adaptive_reassessment", "repeated word-practice onEnter resolves the same active session as adaptive");
check(65, firstAdaptiveResolution?.session?.sessionId === "session-vocabulary-1" && secondAdaptiveResolution?.entryState?.taskId === "task-vocabulary-1", "adaptive entry identity remains stable across repeated onEnter resolution");
const mismatchedResolution = resolveWordPracticeEntryMode?.(adaptiveEntry, {
  status: "awaiting_answer",
  session: { sessionId: "different-session", tasks: [{ taskId: "task-vocabulary-1", modality: "vocabulary", targetText: "hello" }] }
});
check(66, mismatchedResolution?.mode === "invalid_adaptive" && mismatchedResolution?.reason === "session_mismatch", "mismatched adaptive session fails closed instead of using the normal deck");
check(67, resolveWordPracticeEntryMode?.(null, null)?.mode === "normal", "word practice without adaptive entry state resolves to normal mode");
check(68, app.includes("wordPracticeEntryState = {") && app.includes("sessionId: context.sessionId") && app.includes("taskId: context.taskId"), "adaptive recommendation establishes stable word-practice entry state");
check(69, !index.includes("adaptive-launch-debug.js") && !/AdaptiveLaunchDebug|adaptiveDebug|adaptive_launch_debug_trace|__dumpAdaptiveLaunchTrace|recommendation_click|word_practice_final_state/.test(app), "temporary adaptive launch diagnostics are fully removed");
const repeatedEntryHookStart = app.indexOf('pageHooks["word-practice"] = {');
const repeatedEntryHookEnd = app.indexOf("function syncNotifications", repeatedEntryHookStart);
const repeatedEntryHookSource = repeatedEntryHookStart >= 0 && repeatedEntryHookEnd > repeatedEntryHookStart
  ? app.slice(repeatedEntryHookStart, repeatedEntryHookEnd)
  : "";
const adaptiveEntryStart = app.indexOf("function enterAdaptiveWordPractice");
const adaptiveEntryEnd = app.indexOf("function enterNormalWordPractice", adaptiveEntryStart);
const adaptiveEntrySource = adaptiveEntryStart >= 0 && adaptiveEntryEnd > adaptiveEntryStart
  ? app.slice(adaptiveEntryStart, adaptiveEntryEnd)
  : "";
check(70, repeatedEntryHookSource.includes("resolveWordPracticeEntryMode(wordPracticeEntryState") && repeatedEntryHookSource.includes("restoreWordPracticeAdaptiveLaunchContext(resolution)"), "word-practice onEnter resolves and restores the stable adaptive entry on every invocation");
check(71, repeatedEntryHookSource.includes('navigation.target !== "word-practice"') && app.includes('onLeave?.({ from: currentPage, target, options })'), "same-target hash routing does not clear adaptive entry state");
check(72, adaptiveEntrySource.includes("setWordPracticeStandardContentHidden(true)") && adaptiveEntrySource.includes("host.hidden = false"), "adaptive entry keeps normal controls hidden and its host visible");
const invalidAdaptiveBranch = repeatedEntryHookSource.match(/if \(resolution\.mode === "invalid_adaptive"\) \{([\s\S]*?)\n    \}/)?.[1] || "";
check(73, invalidAdaptiveBranch.includes("handleInvalidAdaptiveVocabularyLaunch") && invalidAdaptiveBranch.includes("return;") && !invalidAdaptiveBranch.includes("enterNormalWordPractice"), "invalid adaptive identity returns safely instead of opening the normal deck");
(() => {
  const normalEntryStart = app.indexOf("function setWordPracticeNormalEntryState");
  const normalEntryEnd = app.indexOf("function clearWordPracticeAdaptiveLaunchContext", normalEntryStart);
  const adaptiveEntryStart = app.indexOf("function setWordPracticeAdaptiveLaunchContext");
  const adaptiveEntryEnd = app.indexOf("function setWordPracticeNormalEntryState", adaptiveEntryStart);
  const normalEntrySrc = normalEntryStart >= 0 && normalEntryEnd > normalEntryStart ? app.slice(normalEntryStart, normalEntryEnd) : "";
  const adaptiveEntrySrc = adaptiveEntryStart >= 0 && adaptiveEntryEnd > adaptiveEntryStart ? app.slice(adaptiveEntryStart, adaptiveEntryEnd) : "";

  let normalModeCheck = false;
  let adaptiveCheck = false;
  try {
    const sandbox = {
      console,
      document: { getElementById: () => null },
      wordPracticeEntryState: null,
      wordPracticeAdaptiveLaunchContext: null,
      globalThis: {}
    };
    sandbox.globalThis = sandbox;
    vm.runInNewContext(`${normalEntrySrc}\n${adaptiveEntrySrc}\nsetWordPracticeNormalEntryState("explicit_navigation");\nnormalModeCheck = wordPracticeEntryState && wordPracticeEntryState.mode === "normal" && wordPracticeEntryState.source === "explicit_navigation";\nsetWordPracticeAdaptiveLaunchContext({mode: "adaptive_reinforcement", taskType: "vocabulary", source: "daily_recommendation", sessionId: "s1", taskId: "t1", scheduleItemId: "sch1", returnPage: "practice"});\nadaptiveCheck = wordPracticeEntryState && String(wordPracticeEntryState.mode).startsWith("adaptive_");`, sandbox);
    normalModeCheck = sandbox.normalModeCheck;
    adaptiveCheck = sandbox.adaptiveCheck;
  } catch (e) {
    // ignore sandbox errors
  }

  const clickHandlerCheck = app.includes('setWordPracticeNormalEntryState("explicit_navigation")');
  check(74, normalModeCheck && adaptiveCheck && clickHandlerCheck, "explicit core word-practice navigation establishes normal mode");
})();
check(75, app.includes('setWordPracticePageTitle("单词复测")') && app.includes('setWordPracticePageTitle("单词练习")'), "adaptive and normal word-practice modes expose distinct titles");
check(76, !fs.existsSync(path.join(ROOT, "js/practice/adaptive-launch-debug.js")), "temporary adaptive debug module is deleted");
check(77, !/sessionId[^\n]*(?:startsWith|includes|match)[^\n]*adaptive-listening/.test(app), "vocabulary modality does not depend on the legacy sessionId prefix");
check(78, !/function resolveWordPracticeEntryMode[\s\S]*?(?:recordVocabularyEvidence|startAdaptiveVocabularyPractice)/.test(entryResolverMatch?.[0] || ""), "repeated entry resolution does not create sessions or evidence");
check(79, adaptiveEntrySource.includes("renderAdaptiveWordPracticeSession()") && !adaptiveEntrySource.includes("syncWordPractice") && !adaptiveEntrySource.includes("renderWPPanel"), "adaptive re-entry never initializes the normal six-word deck");

passed.forEach((line) => console.log(line));
failed.forEach((line) => console.error(line));
console.log(`\nPassed: ${passed.length}`);
if (failed.length) process.exit(1);
console.log("All practice page information integration checks passed");
