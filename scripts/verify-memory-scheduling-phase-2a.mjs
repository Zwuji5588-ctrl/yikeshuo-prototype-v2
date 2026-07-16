import assert from "node:assert/strict";
import fs from "node:fs";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const ROOT = new URL("../", import.meta.url);
let passed = 0;
let verifyAllRan = false;

function read(path) {
  return fs.readFileSync(new URL(path, ROOT), "utf8");
}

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

const storage = new Map();
global.window = globalThis;
global.window.localStorage = {
  getItem(key) { return storage.has(key) ? storage.get(key) : null; },
  setItem(key, value) { storage.set(key, String(value)); },
  removeItem(key) { storage.delete(key); }
};

const Identity = require("../js/domain/memory/memory-item-identity.js");
const Scheduler = require("../js/domain/memory/memory-scheduler.js");
const Projector = require("../js/domain/memory/memory-state-projector.js");
const LegacyWords = require("../js/domain/memory/memory-legacy-word-migration.js");
const LearningState = require("../js/engines/learning-state.js");
let VocabularyEvents = null;
try {
  VocabularyEvents = require("../js/domain/memory/memory-vocabulary-events.js");
} catch {
  VocabularyEvents = null;
}

function stateAround(fn) {
  const before = LearningState.getLearningState();
  try {
    LearningState.resetLearningState();
    return fn();
  } finally {
    LearningState.saveLearningState(before);
  }
}

function event(input) {
  assert.ok(VocabularyEvents && typeof VocabularyEvents.createVocabularyMemoryEvidence === "function", "memory-vocabulary-events module missing");
  const type = input.type || "vocabulary_recall_correct";
  const word = input.word || "Apple";
  return VocabularyEvents.createVocabularyMemoryEvidence({
    eventId: input.eventId || `evt:${type}:${String(word).toLowerCase()}`,
    word,
    timestamp: "2026-07-16T10:00:00.000Z",
    source: "word_training_runtime_v1",
    ...input
  });
}

function record(input) {
  assert.equal(typeof LearningState.recordVocabularyMemoryEvidence, "function", "recordVocabularyMemoryEvidence missing");
  return LearningState.recordVocabularyMemoryEvidence({
    word: "Apple",
    timestamp: "2026-07-16T10:00:00.000Z",
    source: "word_training_runtime_v1",
    ...input
  });
}

function itemAfter(events) {
  return Projector.projectMemoryState({ evidenceEvents: events, state: {}, now: "2026-07-16T10:00:00.000Z" }).memoryItems["word:apple"];
}

function functionSlice(source, name) {
  const start = source.indexOf("function " + name);
  if (start < 0) return "";
  const next = source.indexOf("\nfunction ", start + 1);
  return source.slice(start, next < 0 ? source.length : next);
}

check("1. correct interaction records exactly one formal vocabulary evidence", () => stateAround(() => {
  const result = record({ type: "vocabulary_recall_correct" });
  const state = LearningState.getLearningState();
  assert.equal(result?.type, "vocabulary_recall_correct");
  assert.equal(state.learningEvidenceEvents.filter((ev) => ev.type === "vocabulary_recall_correct").length, 1);
  assert.equal(state.learningEvidenceEvents.filter((ev) => ev.source === "memory_legacy_word_adapter_v1").length, 0);
}));

check("2. wrong interaction records exactly one formal vocabulary evidence", () => stateAround(() => {
  record({ type: "vocabulary_recall_wrong" });
  const state = LearningState.getLearningState();
  assert.equal(state.learningEvidenceEvents.filter((ev) => ev.type === "vocabulary_recall_wrong").length, 1);
  assert.equal(state.learningEvidenceEvents.length, 1);
}));

check("3. formal evidence passes through LearningState.recordLearningEvidenceEvent", () => {
  const source = read("js/engines/learning-state.js");
  assert.match(source, /function recordVocabularyMemoryEvidence[\s\S]*recordLearningEvidenceEvent\(/);
});

check("4. formal evidence has a stable eventId", () => stateAround(() => {
  const first = record({ eventId: "evt:vocab-fixed", type: "vocabulary_recall_correct" });
  const replay = record({ eventId: "evt:vocab-fixed", type: "vocabulary_recall_correct" });
  assert.equal(first.eventId, "evt:vocab-fixed");
  assert.equal(replay.eventId, "evt:vocab-fixed");
}));

check("5. formal evidence immediately updates memoryItems", () => stateAround(() => {
  record({ type: "vocabulary_recall_correct" });
  assert.equal(LearningState.getLearningState().memoryItems["word:apple"].successCount, 1);
}));

check("6. first formal vocabulary evidence creates itemKey cutover marker", () => stateAround(() => {
  record({ type: "vocabulary_recall_correct" });
  const marker = LearningState.getLearningState().memoryProjection.legacyCutover.itemKeys["word:apple"];
  assert.equal(marker.authority, "evidence_v1");
  assert.equal(marker.cutoverAt, "2026-07-16T10:00:00.000Z");
}));

check("7. cutover legacy scheduling state no longer double-counts memory item", () => stateAround(() => {
  record({ type: "vocabulary_recall_correct" });
  const before = LearningState.getLearningState().memoryItems["word:apple"];
  LearningState.syncLegacyWordMemory({ apple: { text: "apple", userTracked: true, reviews: 9, struggles: 7, box: 6, lastSeen: 2, lastCompletedAt: 2, nextReviewAt: 3 } }, { timestamp: "2026-07-16T10:01:00.000Z" });
  const after = LearningState.getLearningState().memoryItems["word:apple"];
  assert.equal(after.exposureCount, before.exposureCount);
  assert.equal(after.successCount, before.successCount);
  assert.equal(after.failureCount, before.failureCount);
  assert.equal(after.nextReviewAt, before.nextReviewAt);
}));

check("8. cutover legacy metadata can still merge source and articleId", () => stateAround(() => {
  record({ type: "vocabulary_recall_correct" });
  LearningState.syncLegacyWordMemory({ apple: { text: "apple", userTracked: true, reviews: 9, source: "reading", articleId: "article-a" } }, { timestamp: "2026-07-16T10:01:00.000Z" });
  const item = LearningState.getLearningState().memoryItems["word:apple"];
  assert.ok(item.sources.includes("reading"));
  assert.ok(item.articleIds.includes("article-a"));
}));

check("9. non-cutover legacy words continue incremental sync", () => stateAround(() => {
  LearningState.syncLegacyWordMemory({ banana: { text: "banana", userTracked: true, reviews: 1, box: 1 } }, { timestamp: "2026-07-16T10:00:00.000Z" });
  assert.equal(LearningState.getLearningState().memoryItems["word:banana"].exposureCount, 1);
}));

check("10. same formal eventId replay is idempotent", () => stateAround(() => {
  record({ eventId: "evt:stable", type: "vocabulary_recall_correct" });
  const before = JSON.stringify(LearningState.getLearningState().memoryItems["word:apple"]);
  record({ eventId: "evt:stable", type: "vocabulary_recall_correct" });
  assert.equal(JSON.stringify(LearningState.getLearningState().memoryItems["word:apple"]), before);
}));

check("11. one user interaction is not also counted through legacy scheduling evidence", () => stateAround(() => {
  record({ type: "vocabulary_practice_wrong" });
  LearningState.syncLegacyWordMemory({ apple: { text: "apple", userTracked: true, reviews: 1, struggles: 1, box: 0 } }, { timestamp: "2026-07-16T10:01:00.000Z" });
  const events = LearningState.getLearningState().learningEvidenceEvents;
  assert.equal(events.filter((ev) => ev.type === "vocabulary_practice_wrong").length, 1);
  assert.equal(events.filter((ev) => ev.type === "legacy_word_state_changed").length, 0);
}));

check("12. startup legacy sync does not re-import cutover words", () => stateAround(() => {
  record({ type: "vocabulary_recall_correct" });
  const beforeCount = LearningState.getLearningState().learningEvidenceEvents.length;
  LearningState.syncLegacyWordMemory({ apple: { text: "apple", userTracked: true, reviews: 4, box: 5, nextReviewAt: 99 } }, { timestamp: "2026-07-16T10:02:00.000Z" });
  const events = LearningState.getLearningState().learningEvidenceEvents;
  assert.equal(events.filter((ev) => ev.source === "memory_legacy_word_adapter_v1" && ev.type !== "legacy_word_metadata_changed").length, 0);
  assert.ok(events.length <= beforeCount + 1);
}));

check("13. reading and vocabulary source apple merge into word:apple", () => {
  const vocabulary = event({ type: "vocabulary_word_added", word: "APPLE", source: "word_training_runtime_v1" });
  const reading = event({ type: "reading_word_added", word: "apple", source: "reader_runtime_v1", articleId: "article-a", itemType: "reading_word" });
  const projected = Projector.projectMemoryState({ evidenceEvents: [vocabulary, reading], state: {} });
  assert.deepEqual(Object.keys(projected.memoryItems), ["word:apple"]);
});

check("14. vocabulary_word_added does not increase successCount", () => {
  const item = itemAfter([event({ type: "vocabulary_word_added" })]);
  assert.equal(item.successCount, 0);
});

check("15. vocabulary_word_added does not create due schedule", () => {
  const item = itemAfter([event({ type: "vocabulary_word_added" })]);
  assert.equal(item.nextReviewAt, null);
  assert.equal(item.status, "new");
});

check("16. reading_word_added does not increase successCount", () => {
  const item = itemAfter([event({ type: "reading_word_added", source: "reader_runtime_v1", itemType: "reading_word" })]);
  assert.equal(item.successCount, 0);
});

check("17. reading_word_added does not create due schedule", () => {
  const item = itemAfter([event({ type: "reading_word_added", source: "reader_runtime_v1", itemType: "reading_word" })]);
  assert.equal(item.nextReviewAt, null);
  assert.equal(item.status, "new");
});

check("18. vocabulary_word_seen only merges associations", () => {
  const first = event({ type: "vocabulary_recall_correct" });
  const seen = event({ eventId: "evt:seen", type: "vocabulary_word_seen", articleId: "article-a", source: "reader_runtime_v1" });
  const item = itemAfter([first, seen]);
  assert.equal(item.exposureCount, 1);
  assert.equal(item.successCount, 1);
  assert.ok(item.articleIds.includes("article-a"));
});

check("19. vocabulary_recall_correct increments success once", () => {
  const item = itemAfter([event({ type: "vocabulary_recall_correct" })]);
  assert.equal(item.successCount, 1);
  assert.equal(item.attemptCount, 1);
});

check("20. vocabulary_recall_wrong increments failure once", () => {
  const item = itemAfter([event({ type: "vocabulary_recall_wrong" })]);
  assert.equal(item.failureCount, 1);
  assert.equal(item.attemptCount, 1);
});

check("21. vocabulary_practice_correct increments success once", () => {
  const item = itemAfter([event({ type: "vocabulary_practice_correct" })]);
  assert.equal(item.successCount, 1);
});

check("22. vocabulary_practice_wrong increments failure once", () => {
  const item = itemAfter([event({ type: "vocabulary_practice_wrong" })]);
  assert.equal(item.failureCount, 1);
});

check("23. hinted correct is treated as hard", () => {
  const hard = event({ type: "vocabulary_practice_correct", hintUsed: true });
  assert.equal(hard.metadata.quality, "hard");
  assert.equal(hard.result.quality, "hard");
});

check("24. vocabulary_self_assessed_known does not directly master item", () => {
  const item = itemAfter([event({ type: "vocabulary_self_assessed_known" })]);
  assert.notEqual(item.status, "mastered");
  assert.ok(item.mastery <= 0.25);
});

check("25. vocabulary_skipped is not success or failure", () => {
  const item = itemAfter([event({ type: "vocabulary_skipped" })]);
  assert.equal(item.successCount, 0);
  assert.equal(item.failureCount, 0);
});

check("26. vocabulary_removed suspends the item", () => {
  const item = itemAfter([event({ type: "vocabulary_recall_correct" }), event({ eventId: "evt:removed", type: "vocabulary_removed" })]);
  assert.equal(item.status, "suspended");
  assert.equal(item.nextReviewAt, null);
});

check("27. re-adding a removed word unsuspends without making it due", () => {
  const item = itemAfter([
    event({ type: "vocabulary_removed" }),
    event({ eventId: "evt:readd", type: "vocabulary_word_added" })
  ]);
  assert.equal(item.status, "new");
  assert.equal(item.nextReviewAt, null);
});

check("28. one ordinary correct does not master item", () => {
  const item = itemAfter([event({ type: "vocabulary_recall_correct" })]);
  assert.notEqual(item.status, "mastered");
});

check("29. wrong enters focus", () => {
  const item = itemAfter([event({ type: "vocabulary_recall_wrong" })]);
  assert.equal(item.status, "focus");
});

check("30. first correct after focus stays focus", () => {
  const item = itemAfter([event({ type: "vocabulary_recall_wrong" }), event({ eventId: "evt:c1", type: "vocabulary_recall_correct" })]);
  assert.equal(item.status, "focus");
});

check("31. second consecutive correct after focus can recover", () => {
  const item = itemAfter([
    event({ type: "vocabulary_recall_wrong" }),
    event({ eventId: "evt:c1", type: "vocabulary_recall_correct" }),
    event({ eventId: "evt:c2", type: "vocabulary_recall_correct" })
  ]);
  assert.notEqual(item.status, "focus");
});

check("32. scheduler uses only supplied now for interval timestamps", () => {
  const item = itemAfter([event({ type: "vocabulary_recall_correct", timestamp: "2026-07-16T10:00:00.000Z" })]);
  assert.equal(item.nextReviewAt, "2026-07-17T10:00:00.000Z");
});

check("33. getVocabularyTrainingState switches to the Phase 2B memory read model", () => {
  const slice = functionSlice(read("app.js"), "getVocabularyTrainingState");
  assert.match(slice, /VocabularyMemoryReadModel/);
  assert.match(slice, /memoryItems/);
});

check("34. srGetDueWords returns only focus and due memory categories", () => {
  const slice = functionSlice(read("app.js"), "srGetDueWords");
  assert.match(slice, /vocabularyState\.focus/);
  assert.match(slice, /vocabularyState\.review/);
  assert.equal(/srNextDue\(/.test(slice), false);
});

check("35. Daily Recommendation has not switched to memoryItems", () => {
  assert.equal(/memoryItems|memoryProjection/.test(read("js/recommendation/daily-recommendation-plan.js")), false);
});

check("36. no MemoryEngine, ReviewEngine, or VocabularyReviewEngine introduced", () => {
  const runtime = read("app.js") + read("js/domain/memory/memory-scheduler.js") + read("js/domain/memory/memory-state-projector.js");
  assert.equal(/MemoryEngine|ReviewEngine|VocabularyReviewEngine/.test(runtime), false);
});

check("37. verify-all has not been run by this focused verifier", () => {
  assert.equal(verifyAllRan, false);
});

check("38. phase 1 verifier remains registered", () => {
  assert.match(read("scripts/verify-all.mjs"), /verify-memory-scheduling-phase-1\.mjs/);
});

console.log("\nPassed: " + passed);
if (!process.exitCode) console.log("All memory scheduling phase 2A checks passed");
