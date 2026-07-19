import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";

const ROOT = process.cwd();
const require = createRequire(import.meta.url);
const passed = [];
const failed = [];

function check(label, fn) {
  try {
    fn();
    passed.push(`[PASS] ${label}`);
  } catch (error) {
    failed.push(`[FAIL] ${label}\n  ${error.message}`);
  }
}

function read(relativePath) {
  return fs.readFileSync(path.join(ROOT, relativePath), "utf8");
}

const modelPath = path.join(ROOT, "js/domain/memory/vocabulary-memory-read-model.js");
const app = read("app.js");
const dailyRecommendation = read("js/recommendation/daily-recommendation-plan.js");
const practiceEngine = read("js/engines/practice-engine.js");

check("1. VocabularyMemoryReadModel exists", () => {
  assert.equal(fs.existsSync(modelPath), true);
});

const VocabularyMemoryReadModel = fs.existsSync(modelPath)
  ? require(modelPath)
  : null;

function buildState(memoryItems, legacyWords, now = "2026-07-16T12:00:00.000Z") {
  return VocabularyMemoryReadModel.buildVocabularyMemoryReadModel({ memoryItems, legacyWords, now });
}

check("2. read model is pure and has no wall-clock, DOM, or storage dependency", () => {
  const source = read("js/domain/memory/vocabulary-memory-read-model.js");
  assert.equal(/Date\.now|document\b|window\.|localStorage|STORE\b/.test(source), false);
});

check("3. memoryItems are the only scheduling authority", () => {
  const state = buildState({
    "word:apple": { itemKey: "word:apple", itemType: "word", status: "new", nextReviewAt: null }
  }, [{ text: "apple", userTracked: true, nextReviewAt: 1, box: 6, struggles: 99 }]);
  assert.deepEqual(state.dueItems, []);
  assert.equal(state.newItems[0].text, "apple");
});

check("4. focus, due, new, mastered, and suspended are mutually exclusive", () => {
  const state = buildState({
    "word:focus": { itemKey: "word:focus", itemType: "word", status: "focus", nextReviewAt: "2026-07-15T12:00:00.000Z", priority: 9 },
    "word:due": { itemKey: "word:due", itemType: "word", status: "learning", nextReviewAt: "2026-07-15T12:00:00.000Z" },
    "word:new": { itemKey: "word:new", itemType: "word", status: "new", nextReviewAt: null },
    "word:mastered": { itemKey: "word:mastered", itemType: "word", status: "mastered", nextReviewAt: "2026-07-17T12:00:00.000Z" },
    "word:suspended": { itemKey: "word:suspended", itemType: "word", status: "suspended", nextReviewAt: "2026-07-15T12:00:00.000Z" }
  }, []);
  const categories = [state.focusItems, state.dueItems, state.newItems, state.masteredItems, state.suspendedItems];
  const keys = categories.flat().map((item) => item.itemKey);
  assert.equal(new Set(keys).size, keys.length);
  assert.deepEqual(state.focusItems.map((item) => item.itemKey), ["word:focus"]);
  assert.deepEqual(state.dueItems.map((item) => item.itemKey), ["word:due"]);
  assert.deepEqual(state.newItems.map((item) => item.itemKey), ["word:new"]);
  assert.deepEqual(state.masteredItems.map((item) => item.itemKey), ["word:mastered"]);
  assert.deepEqual(state.suspendedItems.map((item) => item.itemKey), ["word:suspended"]);
});

check("5. expired mastered items become due while focus keeps priority", () => {
  const state = buildState({
    "word:mastered": { itemKey: "word:mastered", itemType: "word", status: "mastered", nextReviewAt: "2026-07-15T12:00:00.000Z" },
    "word:focus": { itemKey: "word:focus", itemType: "word", status: "focus", nextReviewAt: "2026-07-15T12:00:00.000Z" }
  }, []);
  assert.deepEqual(state.focusItems.map((item) => item.itemKey), ["word:focus"]);
  assert.deepEqual(state.dueItems.map((item) => item.itemKey), ["word:mastered"]);
  assert.deepEqual(state.masteredItems, []);
});

check("6. legacy words enrich text, definition, phonetic, source, and articleId only", () => {
  const state = buildState({
    "word:apple": { itemKey: "word:apple", itemType: "word", status: "new", sources: ["reader_runtime_v1"], articleIds: ["article-1"] }
  }, [{ text: "APPLE", trans: "/ae/ · 苹果", phonetic: "/ae/", meaning: "苹果", source: "reading", articleId: "article-1", nextReviewAt: 1 }]);
  const item = state.newItems[0];
  assert.equal(item.text, "APPLE");
  assert.equal(item.meaning, "苹果");
  assert.equal(item.phonetic, "/ae/");
  assert.equal(item.source, "reading");
  assert.equal(item.articleId, "article-1");
  assert.equal(item.nextReviewAt, null);
});

check("7. reading new words are trainable but never due before a scheduled review", () => {
  const state = buildState({
    "word:coffee": { itemKey: "word:coffee", itemType: "word", status: "new", nextReviewAt: null, sources: ["reader_runtime_v1"], articleIds: ["article-7"] }
  }, [{ text: "coffee", trans: "咖啡", type: "reading", source: "reading", articleId: "article-7" }]);
  assert.equal(state.newItems.length, 1);
  assert.equal(state.dueItems.length, 0);
  assert.equal(state.newItems[0].source, "reading");
});

check("8. non-word memory items never enter vocabulary categories", () => {
  const state = buildState({
    "grammar:present-simple": { itemKey: "grammar:present-simple", itemType: "grammar", status: "focus" },
    "word:apple": { itemKey: "word:apple", itemType: "word", status: "new" }
  }, []);
  assert.deepEqual(state.items.map((item) => item.itemKey), ["word:apple"]);
});

check("9. model result is deterministic and does not mutate inputs", () => {
  const memoryItems = { "word:apple": { itemKey: "word:apple", itemType: "word", status: "new", sources: ["reader"] } };
  const legacyWords = [{ text: "apple", source: "reading" }];
  const before = JSON.stringify({ memoryItems, legacyWords });
  const first = buildState(memoryItems, legacyWords);
  const second = buildState(memoryItems, legacyWords);
  assert.deepEqual(first, second);
  assert.equal(JSON.stringify({ memoryItems, legacyWords }), before);
});

check("10. app delegates vocabulary training state to the read model", () => {
  const slice = app.slice(app.indexOf("function getVocabularyTrainingState"), app.indexOf("function getWordPracticeSummary"));
  assert.match(slice, /VocabularyMemoryReadModel/);
  assert.equal(/Number\(word\.(?:struggles|box|nextReviewAt)\)/.test(slice), false);
});

check("11. srGetDueWords returns only focus and due memory categories", () => {
  const slice = app.slice(app.indexOf("function srGetDueWords"), app.indexOf("function srReviewWord"));
  assert.match(slice, /\.focus/);
  assert.match(slice, /\.review/);
  assert.equal(/srNextDue\(/.test(slice), false);
});

check("12. review deck merges focus, due, and new categories", () => {
  const slice = app.slice(app.indexOf("function buildVocabReviewDeck"), app.indexOf("let vocabReviewDeck"));
  assert.match(slice, /vocabularyState\.focus/);
  assert.match(slice, /vocabularyState\.review/);
  assert.match(slice, /vocabularyState\.new/);
});

check("13. Daily Recommendation and PracticeEngine remain outside memoryItems", () => {
  assert.equal(/memoryItems|memoryProjection/.test(dailyRecommendation + practiceEngine), false);
});

check("14. no parallel MemoryEngine or VocabularyReviewEngine is introduced", () => {
  const source = app + read("js/domain/memory/memory-scheduler.js") + read("js/domain/memory/memory-state-projector.js");
  assert.equal(/MemoryEngine|ReviewEngine|VocabularyReviewEngine/.test(source), false);
});

check("15. Phase 2B verifier is registered exactly once in the central runner", () => {
  const runner = read("scripts/verify-all.mjs");
  const matches = runner.match(/scripts\/verify-memory-scheduling-phase-2b\.mjs/g) || [];
  assert.equal(matches.length, 1);
  assert.match(read("scripts/verify-verify-all-runner.mjs"), /verify-memory-scheduling-phase-2b\.mjs/);
});

check("16. ordinary word-practice entry refreshes the latest focus, due, and new deck", () => {
  const lifecycle = app.slice(app.indexOf("function enterNormalWordPractice"), app.indexOf("function updateTrainingBadges"));
  assert.match(app, /function refreshVocabReviewDeck\(\)/);
  assert.match(lifecycle, /refreshVocabReviewDeck\(\)[\s\S]*syncWordPractice\(\)/);
});

check("17. reading new word lifecycle enters the ordinary training deck as a new, non-due item", () => {
  const state = buildState({
    "word:phasebreadingprobe": {
      itemKey: "word:phasebreadingprobe",
      itemType: "word",
      status: "new",
      nextReviewAt: null,
      sources: ["reader_runtime_v1"],
      articleIds: ["article-phase2b"]
    }
  }, [{
    text: "phasebreadingprobe",
    trans: "phase b reading probe",
    type: "reading",
    source: "reading",
    articleId: "article-phase2b",
    userTracked: true
  }]);
  const candidates = [...state.focusItems, ...state.dueItems, ...state.newItems]
    .filter((word, index, items) => items.findIndex((item) => item.itemKey === word.itemKey) === index);
  assert.equal(candidates.length, 1);
  assert.equal(candidates[0].itemKey, "word:phasebreadingprobe");
  assert.equal(candidates[0].category, "new");
  assert.equal(state.focusItems.length, 0);
  assert.equal(state.dueItems.length, 0);
});

check("18. new vocabulary items remain outside the three top memory status counts", () => {
  const state = buildState({
    "word:new": { itemKey: "word:new", itemType: "word", status: "new", nextReviewAt: null },
    "word:due": { itemKey: "word:due", itemType: "word", status: "learning", nextReviewAt: "2026-07-15T12:00:00.000Z" },
    "word:focus": { itemKey: "word:focus", itemType: "word", status: "focus" },
    "word:mastered": { itemKey: "word:mastered", itemType: "word", status: "mastered", nextReviewAt: "2026-07-17T12:00:00.000Z" }
  }, []);
  assert.equal(state.newItems.length, 1);
  assert.equal(state.dueItems.length, 1);
  assert.equal(state.focusItems.length, 1);
  assert.equal(state.masteredItems.length, 1);
});

check("19. vocabulary page has an independent new-word section instead of a fourth status tab", () => {
  const index = read("index.html");
  const tabBlock = index.slice(index.indexOf("class=\"vocab-tabs\""), index.indexOf("class=\"word-detail-card\""));
  assert.equal((tabBlock.match(/data-vocab-filter=/g) || []).length, 3);
  assert.match(index, /class="vocab-new-section"/);
  assert.match(index, /id="vocabNewCount"/);
  assert.match(index, /新词/);
  assert.match(index, /先判断是否认识，再进入学习计划/);
  assert.doesNotMatch(index, /今日新词/);
});

check("20. app renders and hides the new-word section from deduped memory newItems", () => {
  assert.match(app, /function getNewVocabularyItems/);
  assert.match(app, /itemKey/);
  assert.match(app, /function renderVocabNewSection/);
  assert.match(app, /vocabNewCount/);
  assert.match(app, /vocab-new-section/);
  assert.match(app, /newWords\.length/);
});

check("21. new-word flash card uses source plus 新词 without fake next-review text", () => {
  const updateSlice = app.slice(app.indexOf("const updateFlashCard"), app.indexOf("document.querySelector(\".flash-card\")?.addEventListener"));
  assert.match(updateSlice, /isNew/);
  assert.match(updateSlice, /新词/);
  assert.match(updateSlice, /来自/);
  assert.doesNotMatch(updateSlice, /下次复习：新词/);
});

check("22. selected empty states use memory-status-specific copy", () => {
  assert.match(app, /const vocabEmptyCopy/);
  assert.match(app, /暂无待复习单词/);
  assert.match(app, /暂无需要加强的单词/);
  assert.match(app, /暂无已掌握单词/);
  assert.doesNotMatch(read("index.html"), /当前筛选下没有单词/);
});

check("23. Phase 2B display changes do not add favorites or recommendation wiring", () => {
  const source = app + read("index.html");
  assert.doesNotMatch(source, /reading_word_added[\s\S]{0,240}(favorite|收藏)/i);
  assert.doesNotMatch(source, /vocab-new-section[\s\S]{0,240}(favorite|收藏)/i);
  assert.equal(/DailyRecommendation|PracticeEngine|AdaptiveReinforcementScheduler/.test(read("js/domain/memory/vocabulary-memory-read-model.js")), false);
});

passed.forEach((line) => console.log(line));
failed.forEach((line) => console.error(line));
console.log(`\nPassed: ${passed.length}`);
if (failed.length) {
  console.error(`Failed: ${failed.length}`);
  process.exit(1);
}
console.log("All memory scheduling phase 2B checks passed");
