import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (file) => fs.readFileSync(path.join(ROOT, file), "utf8");
const exists = (file) => fs.existsSync(path.join(ROOT, file));

let passed = 0;
let failed = 0;
const failures = [];

function check(name, fn) {
  try {
    fn();
    passed += 1;
    console.log(`[PASS] ${name}`);
  } catch (error) {
    failed += 1;
    failures.push({ name, error });
    console.error(`[FAIL] ${name}`);
    console.error(`       ${error.message}`);
  }
}

const app = read("app.js");
const index = read("index.html");
const runtime = read("js/system/runtime-progress-summary.js");
const linker = read("js/system/learning-context-linker.js");
const reinforcement = read("js/engines/reinforcement-engine.js");
const practice = read("js/engines/practice-engine.js");
const daily = read("js/recommendation/daily-recommendation-plan.js");
const adaptive = read("js/domain/practice/adaptive-reinforcement-scheduler.js");
const readModelSource = read("js/domain/memory/vocabulary-memory-read-model.js");
const schedulerSource = read("js/domain/memory/memory-scheduler.js");
const projectorSource = read("js/domain/memory/memory-state-projector.js");
const evidenceSource = read("js/domain/memory/memory-vocabulary-events.js");
const phase2cAdapter = read("js/domain/memory/vocabulary-legacy-metadata-adapter.js");
const verifyAll = read("scripts/verify-all.mjs");
const verifyRunner = read("scripts/verify-verify-all-runner.mjs");

const projectionPath = "js/domain/memory/vocabulary-memory-consumer-projection.js";
let consumer = null;
let projectionSource = "";
if (exists(projectionPath)) {
  projectionSource = read(projectionPath);
  const imported = await import(`file:///${path.join(ROOT, projectionPath).replace(/\\/g, "/")}?v=${Date.now()}`);
  consumer = imported.default || imported;
}

function buildFixtureProjection() {
  assert.ok(consumer?.buildVocabularyMemoryConsumerProjection, "consumer projection module unavailable");
  const now = "2026-07-16T12:00:00.000Z";
  const legacyWordsA = {
    newword: { text: "newword", meaning: "new", reviews: 99, struggles: 99, box: 6, nextReviewAt: "1999-01-01T00:00:00.000Z", mastered: true },
    focusword: { text: "focusword", trans: "focus", source: "reading" },
    dueword: { text: "dueword", phonetic: "/duː/" },
    learningword: { text: "learningword" },
    masteredword: { text: "masteredword" },
    suspendedword: { text: "suspendedword" }
  };
  const memoryItems = {
    "word:newword": { itemKey: "word:newword", itemType: "word", status: "new", nextReviewAt: null, priority: 10, exposureCount: 0, successCount: 0, failureCount: 0 },
    "word:focusword": { itemKey: "word:focusword", itemType: "word", status: "focus", nextReviewAt: "2026-07-17T12:00:00.000Z", priority: 80, exposureCount: 2, successCount: 0, failureCount: 2 },
    "word:dueword": { itemKey: "word:dueword", itemType: "word", status: "learning", nextReviewAt: "2026-07-15T12:00:00.000Z", priority: 30, exposureCount: 1, successCount: 1, failureCount: 0 },
    "word:learningword": { itemKey: "word:learningword", itemType: "word", status: "learning", nextReviewAt: "2026-07-18T12:00:00.000Z", priority: 20, exposureCount: 1, successCount: 1, failureCount: 0 },
    "word:masteredword": { itemKey: "word:masteredword", itemType: "word", status: "mastered", nextReviewAt: "2026-07-19T12:00:00.000Z", priority: 5, exposureCount: 4, successCount: 4, failureCount: 0 },
    "word:suspendedword": { itemKey: "word:suspendedword", itemType: "word", status: "suspended", nextReviewAt: null, priority: 100, exposureCount: 4, successCount: 4, failureCount: 0 }
  };
  return consumer.buildVocabularyMemoryConsumerProjection({ memoryItems, legacyWords: legacyWordsA, now });
}

check("1. consumer projection file exists", () => {
  assert.ok(exists(projectionPath));
});

check("2. consumer projection is pure and browser/CommonJS compatible", () => {
  assert.ok(projectionSource.includes("buildVocabularyMemoryConsumerProjection"));
  assert.ok(projectionSource.includes("module.exports"));
  assert.ok(projectionSource.includes("VocabularyMemoryConsumerProjection"));
  assert.doesNotMatch(projectionSource, /document\.|localStorage|STORE|LearningState|Date\.now|recordVocabulary|recordLearning|setJSON|getJSON/);
});

check("3. consumer projection reuses VocabularyMemoryReadModel", () => {
  assert.match(projectionSource, /VocabularyMemoryReadModel/);
  assert.match(projectionSource, /buildVocabularyMemoryReadModel/);
});

check("4. consumer projection does not independently parse nextReviewAt", () => {
  assert.doesNotMatch(projectionSource, /Date\.parse\([^)]*nextReviewAt|new Date\([^)]*nextReviewAt|<=\s*now|nextReviewAt\s*<=/);
});

check("5. counts are mutually exclusive and exclude suspended", () => {
  const p = buildFixtureProjection();
  assert.deepEqual(p.counts, { total: 5, new: 1, due: 1, focus: 1, learning: 1, mastered: 1, suspended: 1, attempted: 4 });
  assert.equal(p.items.length, 5);
  assert.equal(Boolean(p.byItemKey["word:suspendedword"]), false);
});

check("6. new items never count as failure, due, focus or mastered", () => {
  const p = buildFixtureProjection();
  const newItem = p.byItemKey["word:newword"];
  assert.equal(newItem.category, "new");
  assert.equal(p.reinforcementCandidates.some((item) => item.itemKey === "word:newword"), false);
  assert.equal(p.capability.attemptedCount, 4);
});

check("7. recommendation signals are focus then due then new", () => {
  const p = buildFixtureProjection();
  assert.equal(p.recommendationSignals.hasVocabularyWork, true);
  assert.deepEqual(p.recommendationSignals.recommendedItemKeys.slice(0, 3), ["word:focusword", "word:dueword", "word:newword"]);
  assert.equal(p.recommendationSignals.primaryReason, "focus");
});

check("8. capability score follows fixed formula", () => {
  const p = buildFixtureProjection();
  assert.equal(p.capability.attemptedCount, 4);
  assert.equal(p.capability.score, 58);
  assert.equal(p.capability.masteredRatio, 0.25);
  assert.equal(p.capability.focusRatio, 0.25);
  assert.equal(p.capability.dueRatio, 0.25);
  assert.equal(p.capability.learningRatio, 0.25);
});

check("9. legacy scheduling fields do not change projection", () => {
  const now = "2026-07-16T12:00:00.000Z";
  const memoryItems = {
    "word:apple": { itemKey: "word:apple", itemType: "word", status: "learning", nextReviewAt: "2026-07-18T12:00:00.000Z", exposureCount: 1, successCount: 1, failureCount: 0 }
  };
  const a = consumer.buildVocabularyMemoryConsumerProjection({ memoryItems, legacyWords: { apple: { text: "apple", reviews: 0, struggles: 99, box: 0, mastered: false } }, now });
  const b = consumer.buildVocabularyMemoryConsumerProjection({ memoryItems, legacyWords: { apple: { text: "apple", reviews: 999, struggles: 0, box: 6, mastered: true, nextReviewAt: "1999-01-01T00:00:00.000Z" } }, now });
  assert.deepEqual(a.counts, b.counts);
  assert.deepEqual(a.capability, b.capability);
});

check("10. total and mastered remain separate", () => {
  const p = buildFixtureProjection();
  assert.notEqual(p.counts.total, p.counts.mastered);
});

check("11. RuntimeProgressSummary uses consumer projection for vocabulary stats and score", () => {
  assert.match(runtime, /VocabularyMemoryConsumerProjection/);
  assert.match(runtime, /buildVocabularyMemoryConsumerProjection/);
  assert.doesNotMatch(runtime, /w\.reviews|w\.struggles|w\.box|w\.nextReviewAt|w\.userTracked|w\.mastered/);
});

check("12. GrowthRecord writes vocabulary totals and mastered separately", () => {
  assert.match(app, /GrowthRecord\.recordVocabularySnapshot|recordVocabularySnapshot/);
  assert.match(app, /vocabularyTotal|vocabularyMastered|vocabularyCapability/);
  assert.doesNotMatch(app, /GrowthRecord\.recordScore\('vocabulary', Object\.keys\(updatedStore\)\.length\)/);
});

check("13. Home, Profile and Share stats use RuntimeProgressSummary consumer output", () => {
  assert.doesNotMatch(app, /summary\.vocabularyLearnedCount \|\| Object\.keys\(STORE\.getJSON\(STORE\.KEYS\.WORDS/);
  assert.doesNotMatch(app, /w\.lastSeen > today/);
  assert.match(app, /summary\.vocabularyMasteredCount|summary\.vocabularyDueCount|summary\.vocabularyFocusCount|summary\.vocabularyTotalCount/);
});

check("14. LearningContextLinker exposes vocabulary memory without weakWords", () => {
  assert.match(linker, /VocabularyMemoryConsumerProjection/);
  assert.match(linker, /vocabularyMemory/);
  assert.doesNotMatch(linker, /weakWords/);
});

check("15. AI Buddy uses consumer projection, not WP_PROGRESS or weakWords, for vocabulary state", () => {
  const aiSlice = app.slice(app.indexOf('pageHooks["ai-buddy"]'), app.indexOf("/* ═", app.indexOf('pageHooks["ai-buddy"]') + 1));
  assert.match(aiSlice, /RuntimeProgressSummary|VocabularyMemoryConsumerProjection|vocabularyDueCount/);
  assert.doesNotMatch(aiSlice, /WP_PROGRESS|weakWords/);
});

check("16. ReinforcementEngine consumes unified vocabulary reinforcement candidates", () => {
  assert.match(reinforcement, /VocabularyMemoryConsumerProjection|vocabularyMemoryProjection|reinforcementCandidates/);
  assert.doesNotMatch(reinforcement, /matchingWeakness\.type === "vocabulary"/);
});

check("17. Curriculum-aware Reinforcement consumes unified candidates without changing scheduler rules", () => {
  assert.match(reinforcement, /sourceType:\s*"memory_schedule"|reinforcementCandidates/);
  assert.match(reinforcement, /getCurriculumAwareReinforcementPlan/);
});

check("18. Cross-Lesson Recall / resource pool can consume vocabulary memory candidates", () => {
  assert.match(practice, /reinforcementCandidates|VocabularyMemoryConsumerProjection|memoryCandidateId/);
  assert.match(practice, /resourceFromCandidate/);
});

check("19. Daily Recommendation accepts recommendationSignals", () => {
  assert.match(daily + app, /recommendationSignals|vocabularyRecommendationSignals/);
  assert.match(daily, /focusCount|dueCount|newCount|primaryReason/);
});

check("20. PracticeEngine top recommendation uses unified recommendation signals", () => {
  assert.match(practice, /recommendationSignals|vocabularyRecommendationSignals/);
  assert.doesNotMatch(practice, /weakness\.type === "vocabulary"/);
});

check("21. Adaptive schedule input uses unified vocabulary signals and preserves non-vocabulary weaknesses", () => {
  assert.match(app + adaptive, /vocabularyRecommendationSignals|vocabularyMemoryProjection|recommendationSignals/);
  assert.match(app, /filterNonVocabularyWeaknesses|nonVocabularyWeaknesses/);
});

check("22. 今日强化推荐入口 remains single-card and data-driven", () => {
  assert.ok(index.includes("aiBuddyKicker"));
  assert.ok(index.includes("adaptiveListeningPracticeHost"));
  assert.ok(index.includes("adaptiveVocabularyPracticeHost"));
  assert.match(app, /buildDailyRecommendationPlan/);
  assert.doesNotMatch(app, /removeAttribute\(["']hidden["']\)[\s\S]{0,120}adaptiveVocabularyPracticeHost/);
});

check("23. weakWords is not a formal vocabulary authority", () => {
  const formalSlices = [runtime, linker, reinforcement, practice, daily].join("\n");
  assert.doesNotMatch(formalSlices, /weakWords/);
  assert.doesNotMatch(app.slice(app.indexOf("function updateTrainingBadges"), app.indexOf("/*", app.indexOf("function updateTrainingBadges") + 20)), /weakWords/);
});

check("24. non-vocabulary weaknesses remain supported", () => {
  assert.match(practice, /type === "pronunciation"/);
  assert.match(practice, /type === "grammar"/);
  assert.match(practice, /type === "listening"/);
  assert.match(reinforcement, /weaknessType: "grammar"|modality: "grammar"/);
});

check("25. Phase 2C metadata write boundary remains", () => {
  assert.match(phase2cAdapter, /FORBIDDEN_SCHEDULING_FIELDS/);
  assert.match(app, /upsertLegacyVocabularyMetadata/);
});

check("26. MemoryScheduler, Projector, ReadModel and vocabulary event semantics are not rewritten by Phase 2D", () => {
  assert.match(schedulerSource, /function scheduleMemoryItem/);
  assert.match(projectorSource, /processedEvidenceIds/);
  assert.match(readModelSource, /buildVocabularyMemoryReadModel/);
  assert.match(evidenceSource, /vocabulary_recall_correct/);
});

check("27. no parallel memory/review engine introduced", () => {
  const files = execFileSync("git", ["ls-files"], { cwd: ROOT, encoding: "utf8" });
  assert.doesNotMatch(files, /VocabularyRecommendationEngine|VocabularyReviewEngine|ReviewEngine|MemoryEngine/);
});

check("28. Phase 2D verifier is registered exactly once and does not run verify-all", () => {
  assert.equal((verifyAll.match(/verify-memory-scheduling-phase-2d\.mjs/g) || []).length, 1);
  assert.equal((verifyRunner.match(/verify-memory-scheduling-phase-2d\.mjs/g) || []).length, 1);
  assert.doesNotMatch(read("scripts/verify-memory-scheduling-phase-2d.mjs"), /spawnSync\([^)]*verify-all|execFileSync\([^)]*verify-all/);
});

check("29. no docs changes are required by Phase 2D implementation", () => {
  const diffDocs = execFileSync("git", ["diff", "--name-only", "--", "docs"], { cwd: ROOT, encoding: "utf8" }).trim();
  assert.equal(diffDocs, "");
});

console.log(`\nMemory Scheduling Phase 2D verifier: ${passed} passed, ${failed} failed`);
if (failed) {
  process.exitCode = 1;
}
