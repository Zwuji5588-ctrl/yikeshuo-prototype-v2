import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
let passed = 0;
const storage = new Map();
global.window = globalThis;
global.window.localStorage = {
  getItem(key) { return storage.has(key) ? storage.get(key) : null; },
  setItem(key, value) { storage.set(key, String(value)); },
  removeItem(key) { storage.delete(key); }
};

function check(label, fn) {
  try {
    fn();
    passed += 1;
    console.log("[PASS] " + label);
  } catch (error) {
    console.error("[FAIL] " + label + ": " + error.message);
    process.exitCode = 1;
  }
}

const Identity = require("../js/domain/memory/memory-item-identity.js");
const Scheduler = require("../js/domain/memory/memory-scheduler.js");
const Projector = require("../js/domain/memory/memory-state-projector.js");
const LegacyWords = require("../js/domain/memory/memory-legacy-word-migration.js");
const LearningState = require("../js/engines/learning-state.js");

function wordEvidence(eventId, word, timestamp) {
  return {
    eventId,
    id: eventId,
    type: "word_practice_completed",
    timestamp: timestamp || "2026-07-16T10:00:00.000Z",
    source: "word_training_runtime_v1",
    metadata: { itemType: "word", word },
    result: { isCorrect: true, outcome: "correct", score: 1 }
  };
}

check("1. itemKey uses canonical type and normalized word", () => {
  assert.equal(Identity.buildMemoryItemIdentity({ itemType: "word", word: " Apple " }).itemKey, "word:apple");
  assert.equal(Identity.buildMemoryItemIdentity({ itemType: "reading_word", word: "APPLE" }).itemKey, "word:apple");
});

check("2. word normalization preserves internal apostrophes and hyphens", () => {
  assert.equal(Identity.normalizeWordKey("  DON\u2019T\u2014STOP! "), "don't-stop");
  assert.equal(Identity.buildMemoryItemIdentity({ itemType: "word", word: "apples", lemma: "apple" }).itemKey, "word:apple");
  assert.equal(Identity.buildMemoryItemIdentity({ itemType: "word", word: "apples" }).itemKey, "word:apples");
});

check("3. Unicode NFKC and whitespace normalization are stable", () => {
  assert.equal(Identity.buildMemoryItemIdentity({ itemType: "word", word: "ＡＰＰＬＥ   PIE" }).itemKey, "word:apple pie");
});

check("4. invalid memory item identities fail closed", () => {
  assert.equal(Identity.buildMemoryItemIdentity({ itemType: "word", word: " ... " }).valid, false);
  assert.equal(Identity.buildMemoryItemIdentity({ itemType: "grammar" }).valid, false);
});

check("5. scheduler is a pure event-to-item function", () => {
  const result = Scheduler.scheduleMemoryItem({ item: null, identity: Identity.buildMemoryItemIdentity({ itemType: "word", word: "apple" }), evidence: wordEvidence("evt:one", "apple"), now: "2026-07-16T10:00:00.000Z" });
  assert.equal(result.item.itemKey, "word:apple");
  assert.equal(result.item.exposureCount, 1);
  assert.equal(result.item.successCount, 1);
});

check("6. projector deduplicates only by eventId", () => {
  const first = Projector.projectMemoryState({ evidenceEvents: [wordEvidence("evt:one", "apple")], state: {} });
  const replay = Projector.projectMemoryState({ evidenceEvents: [wordEvidence("evt:one", "apple")], state: first });
  const distinct = Projector.projectMemoryState({ evidenceEvents: [wordEvidence("evt:one", "apple"), wordEvidence("evt:two", "apple")], state: first });
  assert.equal(first.memoryItems["word:apple"].exposureCount, 1);
  assert.deepEqual(replay, first);
  assert.equal(distinct.memoryItems["word:apple"].exposureCount, 2);
});

check("7. reading and vocabulary evidence merge into one word item", () => {
  const vocabulary = wordEvidence("evt:vocab", "Apple");
  const reading = { ...wordEvidence("evt:reading", "apple"), metadata: { itemType: "reading_word", word: "apple" } };
  const projected = Projector.projectMemoryState({ evidenceEvents: [vocabulary, reading], state: {} });
  assert.deepEqual(Object.keys(projected.memoryItems), ["word:apple"]);
  assert.equal(projected.memoryItems["word:apple"].exposureCount, 2);
});

check("8. legacy adapter only emits changed tracked snapshots", () => {
  const words = {
    apple: { text: "Apple", userTracked: true, box: 1, struggles: 0, reviews: 1, lastSeen: 10, lastCompletedAt: 10, nextReviewAt: 20, mastered: false, source: "vocab", articleId: null },
    seed: { text: "Seed", userTracked: false, box: 0 }
  };
  const initial = LegacyWords.createLegacyWordSyncState();
  const once = LegacyWords.createLegacyWordEvidence({ words, syncState: initial, timestamp: "2026-07-16T10:00:00.000Z" });
  const twice = LegacyWords.createLegacyWordEvidence({ words, syncState: once.syncState, timestamp: "2026-07-16T10:00:00.000Z" });
  const changed = LegacyWords.createLegacyWordEvidence({ words: { ...words, apple: { ...words.apple, reviews: 2 } }, syncState: once.syncState, timestamp: "2026-07-16T10:01:00.000Z" });
  assert.equal(once.evidenceEvents.length, 1);
  assert.match(once.evidenceEvents[0].eventId, /^legacy-word:word:apple:/);
  assert.equal(twice.evidenceEvents.length, 0);
  assert.equal(changed.evidenceEvents.length, 1);
});

check("9. legacy adapter ignores mock and untracked seed words", () => {
  const result = LegacyWords.createLegacyWordEvidence({
    words: { seed: { text: "seed", userTracked: false }, mock: { text: "mock", userTracked: false, reviews: 9 } },
    syncState: {},
    timestamp: "2026-07-16T10:00:00.000Z"
  });
  assert.equal(result.evidenceEvents.length, 0);
});

check("10. synthetic legacy event IDs are deterministic fingerprints", () => {
  const words = { apple: { text: "apple", userTracked: true, reviews: 1 } };
  const left = LegacyWords.createLegacyWordEvidence({ words, syncState: {}, timestamp: "2026-07-16T10:00:00.000Z" });
  const right = LegacyWords.createLegacyWordEvidence({ words, syncState: {}, timestamp: "2026-07-16T10:00:00.000Z" });
  assert.equal(left.evidenceEvents[0].eventId, right.evidenceEvents[0].eventId);
});

check("11. LearningState persists caller eventId and generates one when missing", () => {
  const before = LearningState.getLearningState();
  try {
    LearningState.resetLearningState();
    const provided = LearningState.recordLearningEvidenceEvent({ eventId: "evt:caller", type: "word_practice_completed" });
    const generated = LearningState.recordLearningEvidenceEvent({ type: "word_practice_completed" });
    assert.equal(provided.eventId, "evt:caller");
    assert.match(generated.eventId, /^evt:/);
    assert.equal(LearningState.getLearningState().learningEvidenceEvents[0].eventId, "evt:caller");
  } finally {
    LearningState.saveLearningState(before);
  }
});

check("12. generated eventId survives a state reload", () => {
  const before = LearningState.getLearningState();
  try {
    LearningState.resetLearningState();
    const recorded = LearningState.recordLearningEvidenceEvent({ type: "word_practice_completed" });
    assert.equal(LearningState.getLearningState().learningEvidenceEvents[0].eventId, recorded.eventId);
  } finally {
    LearningState.saveLearningState(before);
  }
});

check("13. LearningState backfills stable legacy evidence IDs and keeps a shadow projection", () => {
  const before = LearningState.getLearningState();
  try {
    LearningState.saveLearningState({ learningEvidenceEvents: [{ type: "word_practice_completed", timestamp: "2026-07-16T10:00:00.000Z", source: "word_training_runtime_v1", metadata: { itemType: "word", word: "apple" } }] });
    const first = LearningState.getLearningState();
    const second = LearningState.getLearningState();
    assert.match(first.learningEvidenceEvents[0].eventId, /^legacy-evidence:/);
    assert.equal(second.learningEvidenceEvents[0].eventId, first.learningEvidenceEvents[0].eventId);
    assert.ok(first.memoryItems && typeof first.memoryItems === "object");
    assert.ok(first.memoryProjection && typeof first.memoryProjection === "object");
  } finally {
    LearningState.saveLearningState(before);
  }
});

check("14. legacy ID backfill assigns distinct occurrence indexes", () => {
  const before = LearningState.getLearningState();
  try {
    const legacy = { type: "word_practice_completed", timestamp: "2026-07-16T10:00:00.000Z", source: "word_training_runtime_v1" };
    LearningState.saveLearningState({ learningEvidenceEvents: [legacy, { ...legacy }] });
    const ids = LearningState.getLearningState().learningEvidenceEvents.map((event) => event.eventId);
    assert.notEqual(ids[0], ids[1]);
    assert.match(ids[0], /:0$/);
    assert.match(ids[1], /:1$/);
  } finally {
    LearningState.saveLearningState(before);
  }
});

check("15. LearningState legacy word sync is idempotent and writes through the projector", () => {
  const before = LearningState.getLearningState();
  try {
    LearningState.resetLearningState();
    const words = { apple: { text: "Apple", userTracked: true, reviews: 1, box: 1 } };
    const first = LearningState.syncLegacyWordMemory(words, { timestamp: "2026-07-16T10:00:00.000Z" });
    const second = LearningState.syncLegacyWordMemory(words, { timestamp: "2026-07-16T10:00:00.000Z" });
    const state = LearningState.getLearningState();
    assert.equal(first.evidenceEvents.length, 1);
    assert.equal(second.evidenceEvents.length, 0);
    assert.ok(state.memoryItems["word:apple"]);
    assert.equal(state.learningEvidenceEvents.length, 1);
  } finally {
    LearningState.saveLearningState(before);
  }
});

check("16. changed legacy words produce exactly one additional synthetic event", () => {
  const before = LearningState.getLearningState();
  try {
    LearningState.resetLearningState();
    const words = { apple: { text: "apple", userTracked: true, reviews: 1 } };
    LearningState.syncLegacyWordMemory(words, { timestamp: "2026-07-16T10:00:00.000Z" });
    LearningState.syncLegacyWordMemory({ apple: { ...words.apple, reviews: 2 } }, { timestamp: "2026-07-16T10:01:00.000Z" });
    assert.equal(LearningState.getLearningState().learningEvidenceEvents.length, 2);
  } finally {
    LearningState.saveLearningState(before);
  }
});

check("17. projector does not read legacy WORDS structures", () => {
  assert.equal(Projector.projectMemoryState({ evidenceEvents: [], state: { WORDS: { apple: {} } } }).memoryItems["word:apple"], undefined);
});

check("18. scheduler and projector remain storage-free domain modules", () => {
  const schedulerSource = require("node:fs").readFileSync(new URL("../js/domain/memory/memory-scheduler.js", import.meta.url), "utf8");
  const projectorSource = require("node:fs").readFileSync(new URL("../js/domain/memory/memory-state-projector.js", import.meta.url), "utf8");
  assert.equal(/localStorage|STORE\b|document\b/.test(schedulerSource + projectorSource), false);
});

check("19. the existing vocabulary UI still reads its legacy training state", () => {
  const appSource = require("node:fs").readFileSync(new URL("../app.js", import.meta.url), "utf8");
  assert.match(appSource, /function getVocabularyTrainingState/);
  assert.match(appSource, /srGetDueWords/);
});

check("20. legacy sync is called after existing WORDS writes", () => {
  const appSource = require("node:fs").readFileSync(new URL("../app.js", import.meta.url), "utf8");
  assert.ok((appSource.match(/syncLegacyWordMemory/g) || []).length >= 2);
});

check("21. no MemoryEngine or ReviewEngine is introduced", () => {
  assert.equal(Identity.MemoryEngine, undefined);
  assert.equal(Scheduler.MemoryEngine, undefined);
  assert.equal(Projector.ReviewEngine, undefined);
});

check("22. evidence remains the only input consumed by the projector", () => {
  const result = Projector.projectMemoryState({ evidenceEvents: [wordEvidence("evt:evidence-only", "apple")], state: {} });
  assert.equal(result.memoryItems["word:apple"].sourceEvidenceIds[0], "evt:evidence-only");
});

check("23. metadata-only legacy changes preserve scheduling counts and nextReviewAt", () => {
  const first = LegacyWords.createLegacyWordEvidence({
    words: { apple: { text: "apple", userTracked: true, reviews: 2, struggles: 1, box: 1, lastSeen: 10, lastCompletedAt: 10, nextReviewAt: 20, source: "vocabulary" } },
    syncState: {}, timestamp: "2026-07-16T10:00:00.000Z"
  });
  const projected = Projector.projectMemoryState({ evidenceEvents: first.evidenceEvents, state: {} });
  const second = LegacyWords.createLegacyWordEvidence({
    words: { apple: { text: "apple", userTracked: true, reviews: 2, struggles: 1, box: 1, lastSeen: 10, lastCompletedAt: 10, nextReviewAt: 20, source: "reading", articleId: "article-a" } },
    syncState: first.syncState, timestamp: "2026-07-16T10:01:00.000Z"
  });
  const result = Projector.projectMemoryState({ evidenceEvents: second.evidenceEvents, state: projected });
  const before = projected.memoryItems["word:apple"];
  const after = result.memoryItems["word:apple"];
  assert.equal(second.evidenceEvents[0].metadata.legacyChangeKind, "metadata_only");
  assert.equal(after.exposureCount, before.exposureCount);
  assert.equal(after.successCount, before.successCount);
  assert.equal(after.failureCount, before.failureCount);
  assert.equal(after.attemptCount, before.attemptCount);
  assert.equal(after.nextReviewAt, before.nextReviewAt);
});

check("24. source and article associations merge without creating another item", () => {
  const first = LegacyWords.createLegacyWordEvidence({
    words: { apple: { text: "Apple", userTracked: true, reviews: 1, source: "vocabulary" } },
    syncState: {}, timestamp: "2026-07-16T10:00:00.000Z"
  });
  const state = Projector.projectMemoryState({ evidenceEvents: first.evidenceEvents, state: {} });
  const second = LegacyWords.createLegacyWordEvidence({
    words: { apple: { text: "apple", userTracked: true, reviews: 1, source: "reading", articleId: "article-a" } },
    syncState: first.syncState, timestamp: "2026-07-16T10:01:00.000Z"
  });
  const result = Projector.projectMemoryState({ evidenceEvents: second.evidenceEvents, state });
  assert.deepEqual(Object.keys(result.memoryItems), ["word:apple"]);
  assert.deepEqual(result.memoryItems["word:apple"].sources, ["reading", "vocabulary"]);
  assert.deepEqual(result.memoryItems["word:apple"].articleIds, ["article-a"]);
});

check("25. ten unchanged sync calls remain completely idempotent", () => {
  const before = LearningState.getLearningState();
  try {
    LearningState.resetLearningState();
    const words = { apple: { text: "apple", userTracked: true, reviews: 1 } };
    for (let index = 0; index < 10; index += 1) LearningState.syncLegacyWordMemory(words, { timestamp: "2026-07-16T10:00:00.000Z" });
    const state = LearningState.getLearningState();
    assert.equal(state.learningEvidenceEvents.length, 1);
    assert.equal(state.memoryItems["word:apple"].sourceEvidenceIds.length, 1);
  } finally {
    LearningState.saveLearningState(before);
  }
});

check("26. legacy hash is canonical across object key order", () => {
  const left = { type: "word", timestamp: "2026-07-16T10:00:00.000Z", metadata: { word: "apple", itemType: "word" } };
  const right = { metadata: { itemType: "word", word: "apple" }, timestamp: "2026-07-16T10:00:00.000Z", type: "word" };
  const before = LearningState.getLearningState();
  try {
    LearningState.saveLearningState({ learningEvidenceEvents: [left] });
    const firstId = LearningState.getLearningState().learningEvidenceEvents[0].eventId;
    LearningState.saveLearningState({ learningEvidenceEvents: [right] });
    const secondId = LearningState.getLearningState().learningEvidenceEvents[0].eventId;
    assert.equal(firstId, secondId);
  } finally {
    LearningState.saveLearningState(before);
  }
});

check("27. existing eventId is never rewritten during backfill", () => {
  const before = LearningState.getLearningState();
  try {
    LearningState.saveLearningState({ learningEvidenceEvents: [{ eventId: "evt:fixed", id: "legacy-id", type: "word" }] });
    const event = LearningState.getLearningState().learningEvidenceEvents[0];
    assert.equal(event.eventId, "evt:fixed");
    assert.equal(event.id, "legacy-id");
  } finally {
    LearningState.saveLearningState(before);
  }
});

check("28. reading_word_added starts tracking without success or mastery", () => {
  const event = { eventId: "evt:reading", type: "reading_word_added", timestamp: "2026-07-16T10:00:00.000Z", metadata: { itemType: "reading_word", word: "apple" }, result: { isCorrect: null, outcome: "tracked" } };
  const item = Projector.projectMemoryState({ evidenceEvents: [event], state: {} }).memoryItems["word:apple"];
  assert.equal(item.exposureCount, 1);
  assert.equal(item.successCount, 0);
  assert.notEqual(item.status, "mastered");
});

check("29. self_assessed_known does not directly mark permanent mastery", () => {
  const event = { eventId: "evt:self", type: "self_assessed_known", timestamp: "2026-07-16T10:00:00.000Z", metadata: { itemType: "word", word: "apple" }, result: { isCorrect: true, outcome: "correct" } };
  const item = Projector.projectMemoryState({ evidenceEvents: [event], state: {} }).memoryItems["word:apple"];
  assert.notEqual(item.status, "mastered");
  assert.notEqual(item.mastered, true);
});

check("30. phase 1 verifier is registered without replacing existing verify-all scripts", () => {
  const fs = require("node:fs");
  const verifyAll = fs.readFileSync(new URL("../scripts/verify-all.mjs", import.meta.url), "utf8");
  const runner = fs.readFileSync(new URL("../scripts/verify-verify-all-runner.mjs", import.meta.url), "utf8");
  assert.match(verifyAll, /verify-memory-scheduling-phase-1\.mjs/);
  assert.match(runner, /verify-memory-scheduling-phase-1\.mjs/);
});

check("31. formal vocabulary and reading evidence merge source associations on one item", () => {
  const vocabulary = { ...wordEvidence("evt:source-vocab", "APPLE"), source: "word_training_runtime_v1", metadata: { itemType: "word", word: "APPLE", courseId: "course-a", lessonId: "lesson-a" } };
  const reading = { ...wordEvidence("evt:source-reading", "apple"), source: "reader_runtime_v1", metadata: { itemType: "reading_word", word: "apple", articleId: "article-a" } };
  const item = Projector.projectMemoryState({ evidenceEvents: [vocabulary, reading], state: {} }).memoryItems["word:apple"];
  assert.deepEqual(item.sources, ["reader_runtime_v1", "word_training_runtime_v1"]);
  assert.deepEqual(item.articleIds, ["article-a"]);
  assert.deepEqual(item.courseIds, ["course-a"]);
  assert.deepEqual(item.lessonIds, ["lesson-a"]);
});

function functionSlice(source, name) {
  const start = source.indexOf("function " + name);
  if (start < 0) return "";
  const next = source.indexOf("\nfunction ", start + 1);
  return source.slice(start, next < 0 ? source.length : next);
}

check("32. vocabulary UI reads the Phase 2B memory projection through its read model", () => {
  const appSource = require("node:fs").readFileSync(new URL("../app.js", import.meta.url), "utf8");
  assert.match(functionSlice(appSource, "getVocabularyTrainingState"), /VocabularyMemoryReadModel/);
  assert.match(functionSlice(appSource, "getVocabularyTrainingState"), /memoryItems/);
  assert.match(functionSlice(appSource, "srGetDueWords"), /vocabularyState\.focus/);
  assert.match(functionSlice(appSource, "srGetDueWords"), /vocabularyState\.review/);
});

check("33. Daily Recommendation and PracticeEngine do not consume the shadow projection", () => {
  const fs = require("node:fs");
  const daily = fs.readFileSync(new URL("../js/recommendation/daily-recommendation-plan.js", import.meta.url), "utf8");
  const practice = fs.readFileSync(new URL("../js/engines/practice-engine.js", import.meta.url), "utf8");
  assert.equal(/memoryItems|memoryProjection/.test(daily + practice), false);
});

check("34. scheduler has no wall-clock, random, DOM or storage dependencies", () => {
  const schedulerSource = require("node:fs").readFileSync(new URL("../js/domain/memory/memory-scheduler.js", import.meta.url), "utf8");
  assert.equal(/Date\.now|Math\.random|window\.|document\b|localStorage|STORE\b/.test(schedulerSource), false);
});

console.log("\nPassed: " + passed);
if (!process.exitCode) console.log("All memory scheduling phase 1 checks passed");
