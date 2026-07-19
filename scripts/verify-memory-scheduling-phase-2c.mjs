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

function exists(relativePath) {
  return fs.existsSync(path.join(ROOT, relativePath));
}

function sliceBetween(source, startNeedle, endNeedle) {
  const start = source.indexOf(startNeedle);
  assert.notEqual(start, -1, `${startNeedle} not found`);
  const end = source.indexOf(endNeedle, start + startNeedle.length);
  assert.notEqual(end, -1, `${endNeedle} not found after ${startNeedle}`);
  return source.slice(start, end);
}

const adapterPath = "js/domain/memory/vocabulary-legacy-metadata-adapter.js";
const app = read("app.js");
const index = read("index.html");
const runner = read("scripts/verify-all.mjs");
const runnerVerifier = read("scripts/verify-verify-all-runner.mjs");
const phase2bModel = read("js/domain/memory/vocabulary-memory-read-model.js");
const dailyRecommendation = read("js/recommendation/daily-recommendation-plan.js");
const practiceEngine = read("js/engines/practice-engine.js");

const adapter = exists(adapterPath) ? require(path.join(ROOT, adapterPath)) : null;
const forbiddenFields = [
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
];

const allowedMetadataFields = [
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
];

function assertNoForbiddenKeys(record) {
  for (const field of forbiddenFields) {
    assert.equal(Object.prototype.hasOwnProperty.call(record, field), false, `${field} should not be created`);
  }
}

check("1. metadata adapter file exists", () => {
  assert.equal(exists(adapterPath), true);
});

check("2. metadata adapter is pure and does not access runtime state", () => {
  const source = read(adapterPath);
  assert.doesNotMatch(source, /document\b|window\.|localStorage|STORE\b|LearningState|Date\.now|new Date|recordLearningEvidence|recordVocabulary/i);
});

check("3. new legacy WORDS records contain no scheduling fields", () => {
  assert.ok(adapter);
  const result = adapter.upsertVocabularyLegacyMetadata({}, {
    text: "Apple",
    trans: "apple",
    source: "reading",
    articleId: "article-a",
    userTracked: true,
    reviews: 9,
    struggles: 3,
    box: 5,
    lastSeen: 1,
    lastCompletedAt: 2,
    nextReviewAt: 3,
    mastered: true
  });
  assertNoForbiddenKeys(result.records.apple);
});

check("4. forbidden scheduling fields are filtered from metadata patches", () => {
  assert.ok(adapter);
  const patch = adapter.buildVocabularyLegacyMetadataPatch({
    text: "Apple",
    trans: "apple",
    nextReviewAt: 3,
    box: 2,
    status: "due",
    known: true,
    unknown: false
  });
  for (const field of forbiddenFields) {
    assert.equal(Object.prototype.hasOwnProperty.call(patch, field), false);
  }
  assert.equal(patch.text, "Apple");
  assert.equal(patch.trans, "apple");
});

check("5. existing legacy scheduling fields are preserved during metadata updates", () => {
  assert.ok(adapter);
  const existing = {
    text: "apple",
    trans: "old",
    userTracked: true,
    reviews: 4,
    struggles: 2,
    box: 3,
    lastSeen: 10,
    lastCompletedAt: 11,
    nextReviewAt: 12,
    mastered: false
  };
  const merged = adapter.mergeVocabularyLegacyMetadata(existing, {
    text: "Apple",
    trans: "new",
    source: "reading",
    articleId: "article-a",
    reviews: 99,
    nextReviewAt: 99
  });
  for (const field of forbiddenFields) {
    if (Object.prototype.hasOwnProperty.call(existing, field)) {
      assert.equal(merged[field], existing[field], `${field} should be preserved`);
    }
  }
  assert.equal(merged.trans, "new");
  assert.equal(merged.source, "reading");
  assert.equal(merged.articleId, "article-a");
});

check("6. allowed metadata fields are the only newly writable legacy fields", () => {
  assert.ok(adapter);
  assert.deepEqual([...adapter.ALLOWED_METADATA_FIELDS].sort(), [...allowedMetadataFields].sort());
  const result = adapter.upsertVocabularyLegacyMetadata({}, {
    text: "apple",
    lemma: "apple",
    trans: "apple",
    meaning: "apple",
    phonetic: "/ae/",
    type: "reading",
    source: "reading",
    articleId: "a1",
    lessonId: "l1",
    courseId: "c1"
  });
  for (const field of allowedMetadataFields) {
    assert.equal(result.records.apple[field], field === "text" ? "apple" : result.records.apple[field]);
    assert.ok(Object.prototype.hasOwnProperty.call(result.records.apple, field));
  }
});

check("7. metadata adapter does not mutate input records or patches", () => {
  assert.ok(adapter);
  const records = { apple: { text: "apple", reviews: 1, source: "old" } };
  const input = { text: "Apple", source: "reading", reviews: 9 };
  const before = JSON.stringify({ records, input });
  adapter.upsertVocabularyLegacyMetadata(records, input);
  assert.equal(JSON.stringify({ records, input }), before);
});

check("8. srReviewWord still records formal vocabulary evidence", () => {
  const srReviewWord = sliceBetween(app, "function srReviewWord", "function recordVocabularyEvidence");
  assert.match(srReviewWord, /recordVocabularyEvidence\(/);
  assert.match(srReviewWord, /vocabulary_(?:recall|practice)_(?:correct|wrong)|type:\s*evidenceType/);
});

check("9. srReviewWord no longer writes legacy scheduling fields", () => {
  const srReviewWord = sliceBetween(app, "function srReviewWord", "function recordVocabularyEvidence");
  assert.doesNotMatch(srReviewWord, /\.userTracked\s*=|\.count\s*=|\.reviews\s*=|\.struggles\s*=|\.box\s*=|\.lastSeen\s*=|\.lastCompletedAt\s*=|\.nextReviewAt\s*=|\.mastered\s*=/);
});

check("10. srReviewWord no longer calls srNextDue for legacy review times", () => {
  const srReviewWord = sliceBetween(app, "function srReviewWord", "function recordVocabularyEvidence");
  assert.doesNotMatch(srReviewWord, /srNextDue\(/);
});

check("11. correct and wrong word-practice interactions still write exactly one formal evidence call", () => {
  const recordWordPracticeResult = sliceBetween(app, "function recordWordPracticeResult", "function srNextReviewLabel");
  assert.match(recordWordPracticeResult, /srReviewWord\(/);
  assert.doesNotMatch(recordWordPracticeResult, /recordVocabularyEvidence\(/);
  const srReviewWord = sliceBetween(app, "function srReviewWord", "function recordVocabularyEvidence");
  assert.equal((srReviewWord.match(/recordVocabularyEvidence\(/g) || []).length, 1);
});

check("12. reading add-new-word path still writes reading_word_added evidence", () => {
  const wordTrack = sliceBetween(app, "function wordTrack", "function wordGetReviewCandidates");
  assert.match(wordTrack, /reading_word_added/);
  assert.match(app, /recordReadingNewWord/);
});

check("13. reading path updates WORDS only through the metadata boundary", () => {
  const wordTrack = sliceBetween(app, "function wordTrack", "function wordGetReviewCandidates");
  assert.match(wordTrack, /upsertLegacyVocabularyMetadata\(/);
  assert.doesNotMatch(wordTrack, /\.userTracked\s*=|\.count\s*=|\.reviews\s*=|\.struggles\s*=|\.box\s*=|\.lastSeen\s*=|\.lastCompletedAt\s*=|\.nextReviewAt\s*=|\.mastered\s*=/);
});

check("14. production vocabulary result paths use formal evidence plus metadata only", () => {
  assert.match(app, /function upsertLegacyVocabularyMetadata\(/);
  const srReviewWord = sliceBetween(app, "function srReviewWord", "function recordVocabularyEvidence");
  assert.match(srReviewWord, /upsertLegacyVocabularyMetadata\(/);
  assert.doesNotMatch(srReviewWord, /STORE\.setJSON\(STORE\.KEYS\.WORDS/);
});

check("15. metadata updates do not directly modify memory scheduling state", () => {
  const wrapper = sliceBetween(app, "function upsertLegacyVocabularyMetadata", "function srGetDueWords");
  assert.doesNotMatch(wrapper, /memoryItems|nextReviewAt|successCount|failureCount|mastery|status\s*=/);
});

check("16. syncLegacyWordMemory remains available for migration and metadata association", () => {
  assert.match(read("js/engines/learning-state.js"), /syncLegacyWordMemory/);
  assert.match(app, /syncLegacyWordMemory/);
});

check("17. production UI has no other direct writes to legacy scheduling fields", () => {
  const allowedLegacyMigration = read("js/domain/memory/memory-legacy-word-migration.js");
  assert.match(allowedLegacyMigration, /createLegacyWordEvidence|legacy_word_state/);
  const directAssignments = (app.match(/(?:entry|w|store\[[^\]]+\]|store\.\w+)\.(?:userTracked|count|reviews|struggles|box|lastSeen|lastCompletedAt|nextReviewAt|mastered)\s*=/g) || [])
    .filter((match) => !/===|==/.test(match));
  assert.deepEqual(directAssignments, []);
});

check("18. wordMarkReviewed is not a legacy scheduling writer", () => {
  assert.doesNotMatch(app, /function wordMarkReviewed\(/);
  assert.doesNotMatch(app, /wordMarkReviewed[\s\S]{0,500}\.reviews\s*\+\+/);
});

check("19. Phase 2B read model remains the vocabulary read authority", () => {
  assert.match(phase2bModel, /buildVocabularyMemoryReadModel/);
  const getState = sliceBetween(app, "function getVocabularyTrainingState", "function getWordPracticeSummary");
  assert.match(getState, /VocabularyMemoryReadModel/);
});

check("20. Daily Recommendation and PracticeEngine are not switched to memoryItems", () => {
  assert.doesNotMatch(dailyRecommendation + practiceEngine, /memoryItems|memoryProjection|VocabularyMemoryReadModel/);
});

check("21. UI, favorites, profile, and membership surfaces are not part of Phase 2C", () => {
  assert.doesNotMatch(read(adapterPath), /ProfileGrowthSummary|Membership|InviteService|STORE\.KEYS\.FAVORITES/);
  assert.doesNotMatch(app, /STORE\.KEYS\.FAVORITES[\s\S]{0,180}reading_word_added/);
});

check("22. metadata adapter is loaded before app.js", () => {
  const adapterIndex = index.indexOf("vocabulary-legacy-metadata-adapter.js");
  const appIndex = index.indexOf("./app.js");
  assert.ok(adapterIndex > -1, "adapter script missing");
  assert.ok(adapterIndex < appIndex, "adapter must load before app.js");
});

check("23. Phase 2C verifier is registered exactly once in verify-all", () => {
  const matches = runner.match(/scripts\/verify-memory-scheduling-phase-2c\.mjs/g) || [];
  assert.equal(matches.length, 1);
  assert.match(runnerVerifier, /verify-memory-scheduling-phase-2c\.mjs/);
});

check("24. focused Phase 2C verifier does not run verify-all", () => {
  const self = read("scripts/verify-memory-scheduling-phase-2c.mjs");
  assert.doesNotMatch(self, /execFileSync\([^)]*verify-all|spawnSync\([^)]*verify-all|execSync\([^)]*verify-all/);
});

passed.forEach((line) => console.log(line));
failed.forEach((line) => console.error(line));
console.log(`\nPassed: ${passed.length}`);
if (failed.length) {
  console.error(`Failed: ${failed.length}`);
  process.exit(1);
}
console.log("All memory scheduling phase 2C checks passed");
