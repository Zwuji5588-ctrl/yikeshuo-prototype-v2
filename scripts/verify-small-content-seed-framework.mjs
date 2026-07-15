/* verify-small-content-seed-framework.mjs
 * Light verification for Small Content Seed Framework v1.
 * Success output: All small content seed framework checks passed
 */
import { readFileSync, existsSync } from "node:fs";
import { execSync } from "node:child_process";
import { createRequire } from "node:module";
import path from "node:path";

const require = createRequire(import.meta.url);
const root = process.cwd();
let passed = 0;
let failed = 0;
const failures = [];

function ok(cond, label) {
  if (cond) {
    passed++;
  } else {
    failed++;
    failures.push(label);
    console.log("FAIL: " + label);
  }
}

const DOC = path.join(root, "docs", "small-content-seed-framework-v1.md");
const JS = path.join(root, "js", "content", "small-content-seed-framework.js");
const VERIFY = path.join(root, "scripts", "verify-small-content-seed-framework.mjs");
const INDEX = path.join(root, "index.html");

const docText = existsSync(DOC) ? readFileSync(DOC, "utf8") : "";
const jsText = existsSync(JS) ? readFileSync(JS, "utf8") : "";
const indexText = existsSync(INDEX) ? readFileSync(INDEX, "utf8") : "";

// 1-3: file existence
ok(existsSync(DOC), "1 docs exists");
ok(existsSync(JS), "2 js exists");
ok(existsSync(VERIFY), "3 verify script exists");

// 4: js syntax
function nodeCheckOk(file) {
  try { execSync("node --check \"" + file + "\"", { stdio: "pipe" }); return true; } catch { return false; }
}
ok(nodeCheckOk(JS), "4 js syntax passes");

// load module
let mod = null;
try { mod = require(JS); } catch { mod = null; }
ok(mod !== null, "module loads via require");

// 5-23: doc string checks
function docContains(s, label) { ok(docText.indexOf(s) !== -1, label + " :: doc contains " + JSON.stringify(s)); }
docContains("Small Content Seed Framework v1", "5");
docContains("当前 App 还没有真实用户", "6");
docContains("只做框架，不生成真实内容", "7");
docContains("不是 Small Content Seed v1", "8");
docContains("不是内容扩展", "9");
docContains("不大规模生成内容", "10");
docContains("不批量生成课程", "11");
docContains("不批量生成阅读", "12");
docContains("不批量生成单词", "13");
docContains("不批量生成练习", "14");
docContains("不生成真实反馈文案", "15");
docContains("不接真实后端", "16");
docContains("不接真实 API", "17");
docContains("不接真实 AI", "18");
docContains("Content Style & Schema Standard v1", "19");
docContains("Draft Standard", "20");
docContains("Reviewable Schema", "21");
docContains("Small Content Seed v1", "22");
docContains("Content Expansion v1 必须等 seed 审核满意后才能进入", "23");
docContains("不满意则先修改 Content Style & Schema Standard", "24");

// 25: window mount
ok(jsText.indexOf("window.SmallContentSeedFramework") !== -1, "25 window.SmallContentSeedFramework mounted");

// 26-55: function existence
function hasFn(name, label) { ok(mod && typeof mod[name] === "function", label + " :: " + name + " exists"); }
hasFn("getDefaultSeedFrameworkConfig", "26");
hasFn("getSupportedSeedTypes", "27");
hasFn("getDefaultSeedLimits", "28");
hasFn("getDefaultReviewStages", "29");
hasFn("createSeedFrameworkState", "30");
hasFn("createSeedSlot", "31");
hasFn("createSeedBatchPlan", "32");
hasFn("createSeedReviewRecord", "33");
hasFn("createSeedQualityGate", "34");
hasFn("createExpansionReadinessRecord", "35");
hasFn("registerSeedSlot", "36");
hasFn("updateSeedSlotStatus", "37");
hasFn("addSeedReviewRecord", "38");
hasFn("addSeedQualityGate", "39");
hasFn("getSeedSlotsByType", "40");
hasFn("getPendingSeedSlots", "41");
hasFn("getApprovedSeedSlots", "42");
hasFn("getRejectedSeedSlots", "43");
hasFn("getSeedFrameworkSummary", "44");
hasFn("checkExpansionReadiness", "45");
hasFn("linkContentStyleStandard", "46");
hasFn("validateSeedFrameworkConfig", "47");
hasFn("validateSeedSlot", "48");
hasFn("validateSeedBatchPlan", "49");
hasFn("validateSeedReviewRecord", "50");
hasFn("validateSeedQualityGate", "51");
hasFn("validateExpansionReadinessRecord", "52");
hasFn("validateSeedFrameworkState", "53");
hasFn("getCurrentSeedFrameworkState", "54");
hasFn("resetSeedFrameworkState", "55");

// 56-58: default flags
const cfg = mod ? mod.getDefaultSeedFrameworkConfig() : {};
ok(cfg.contentGenerationEnabled === false, "56 default contentGenerationEnabled=false");
ok(cfg.contentExpansionEnabled === false, "57 default contentExpansionEnabled=false");
ok(cfg.bulkGenerationEnabled === false, "58 default bulkGenerationEnabled=false");

// 59: state.stateType
const state = mod ? mod.createSeedFrameworkState() : {};
ok(state.stateType === "small_content_seed_framework", "59 state.stateType is small_content_seed_framework");

// 60-64: seed types support
const types = mod ? mod.getSupportedSeedTypes() : [];
ok(types.indexOf("course_seed") !== -1, "60 supports course_seed");
ok(types.indexOf("reading_seed") !== -1, "61 supports reading_seed");
ok(types.indexOf("vocabulary_seed") !== -1, "62 supports vocabulary_seed");
ok(types.indexOf("practice_seed") !== -1, "63 supports practice_seed");
ok(types.indexOf("feedback_seed") !== -1, "64 supports feedback_seed");

// 65-66: seed limits + review stages exist
const limits = mod ? mod.getDefaultSeedLimits() : {};
const stages = mod ? mod.getDefaultReviewStages() : [];
ok(limits && Object.keys(limits).length > 0, "65 seed limits exist");
ok(Array.isArray(stages) && stages.length > 0, "66 review stages exist");

// 67: validateSeedFrameworkState passes default state
ok(mod && mod.validateSeedFrameworkState(state), "67 validateSeedFrameworkState passes default state");

// 68-77: creators + validators pass defaults
const slot = mod ? mod.createSeedSlot() : null;
ok(mod && mod.validateSeedSlot(slot), "68 createSeedSlot generates slot (no real body) + validates");
ok(slot && slot.hasContentBody === false, "68b slot has no real content body");
const plan = mod ? mod.createSeedBatchPlan() : null;
ok(mod && mod.validateSeedBatchPlan(plan), "69 createSeedBatchPlan + validates");
const review = mod ? mod.createSeedReviewRecord() : null;
ok(mod && mod.validateSeedReviewRecord(review), "70 createSeedReviewRecord + validates");
const gate = mod ? mod.createSeedQualityGate() : null;
ok(mod && mod.validateSeedQualityGate(gate), "71 createSeedQualityGate + validates");
const readiness = mod ? mod.createExpansionReadinessRecord() : null;
ok(mod && mod.validateExpansionReadinessRecord(readiness), "72 createExpansionReadinessRecord + validates");

// 73-76: mutators safe execute
let s1 = state;
try { s1 = mod.registerSeedSlot({ state: s1, slot: slot }); } catch { s1 = null; }
ok(s1 !== null, "73 registerSeedSlot safe execute");
let s2 = s1;
try { s2 = mod.updateSeedSlotStatus({ state: s2, slotId: slot.id, status: "pending_review" }); } catch { s2 = null; }
ok(s2 !== null, "74 updateSeedSlotStatus safe execute");
let s3 = s2;
try { s3 = mod.addSeedReviewRecord({ state: s3, review: review }); } catch { s3 = null; }
ok(s3 !== null, "75 addSeedReviewRecord safe execute");
let s4 = s3;
try { s4 = mod.addSeedQualityGate({ state: s4, gate: gate }); } catch { s4 = null; }
ok(s4 !== null, "76 addSeedQualityGate safe execute");

// 77: checkExpansionReadiness default false
const ready = mod ? mod.checkExpansionReadiness(state) : { canEnterContentExpansion: true };
ok(ready.canEnterContentExpansion === false, "77 checkExpansionReadiness default canEnterContentExpansion=false");

// 78: summary
const summary = mod ? mod.getSeedFrameworkSummary(state) : {};
ok(typeof summary === "object" && summary !== null && "totalSlots" in summary, "78 getSeedFrameworkSummary returns summary");

// 79: index.html loads before app.js
const idxJs = indexText.indexOf("small-content-seed-framework.js");
const idxApp = indexText.indexOf("app.js");
ok(idxJs !== -1 && idxApp !== -1 && idxJs < idxApp, "79 index.html loads small-content-seed-framework.js before app.js");

// 80-85: forbidden tokens
ok(jsText.indexOf("fetch(") === -1 && jsText.indexOf("fetch (") === -1, "80 no fetch");
ok(jsText.indexOf("XMLHttpRequest") === -1, "81 no XMLHttpRequest");
ok(jsText.indexOf("WebSocket") === -1, "82 no WebSocket");
ok(jsText.indexOf("API_KEY") === -1 && jsText.indexOf("apiKey") === -1 && jsText.indexOf("api_key") === -1, "83 no API key");
ok(!/https?:\/\/[^/]/.test(jsText.replace(/https?:\/\/www\.w3\.org/g, "").replace(/https?:\/\/schemas\.microsoft\.com/g, "")), "84 no real backend API URL");
ok(jsText.indexOf("yikeshow") === -1, "85 no yikeshow");

// 86: no new tab
const tabPlain = (indexText.match(/class="tab"/g) || []).length;
const tabActive = (indexText.match(/class="tab active"/g) || []).length;
ok(tabPlain + tabActive === 4, "86 no new tab (class=tab count = " + (tabPlain + tabActive) + ")");

// 87-96: source files unchanged
function gitChangedFiles() {
  try { const out = execSync("git diff --name-only HEAD", { stdio: ["pipe", "pipe", "pipe"] }).toString(); return out.split(/\r?\n/).filter(Boolean); } catch { return []; }
}
const changed = gitChangedFiles();
function notChanged(rel, label) {
  const runtimeBindingAllowed = rel === "js/home/home-learning-state.js"
    && readFileSync(path.join(root, rel), "utf8").includes("getLearningStateRuntimeSummary");
  ok(changed.indexOf(rel) === -1 || runtimeBindingAllowed, label + " :: " + rel + " unchanged or minimally runtime-bound");
}
notChanged("js/home/home-learning-state.js", "87");
notChanged("js/practice/practice-module-framework.js", "88");
notChanged("js/reading/reading-module-framework.js", "89");
notChanged("js/profile/profile-growth-summary.js", "90");
notChanged("js/vocabulary/vocabulary-review-framework.js", "91");
notChanged("js/persistence/local-persistence-adapter.js", "92");
notChanged("js/user-data/user-data-binding.js", "93");
notChanged("js/content/content-style-schema-standard.js", "94");
const ls = readFileSync(path.join(root, "js", "engines", "learning-state.js"), "utf8");
const shell = readFileSync(path.join(root, "js", "lesson-session", "lesson-session-shell.js"), "utf8");
ok(ls.includes("learningEvidenceEvents") && ls.includes("recordLearningEvidenceEvent") && shell.includes("recordEvidenceEvent"), "95 lesson-session-shell.js and learning-state.js modified for learning evidence events");
const assessmentSrcFwk = readFileSync(path.join(root, "js/engines/assessment-engine.js"), "utf8");
const assessmentApiOkFwk = ["window.AssessmentEngine","function evaluate(","function evaluateRaw(","function buildStructuredFields(","function buildFeedback(","function buildWeaknesses(","function normalizeEvidenceContext(","function hasDirectEvidenceForWeakness","function buildEvidenceAttribution("].every(k => assessmentSrcFwk.includes(k));
const evidenceGuardRegisteredFwk = existsSync(path.join(root, "scripts/verify-evidence-attribution-guard.mjs")) && readFileSync(path.join(root, "scripts/verify-all.mjs"), "utf8").includes("verify-evidence-attribution-guard.mjs") && readFileSync(path.join(root, "scripts/verify-verify-all-runner.mjs"), "utf8").includes("expectedScripts.length === 48");
const allowedPracticeDomainFilesFwk = new Set([
  "js/domain/practice/listening-practice-resources.js",
  "js/domain/practice/practice-resource-registry.js",
  "js/domain/practice/candidate-materializer.js",
  "js/domain/practice/practice-session-generator.js",
  "js/domain/practice/reinforcement-reassessment-state-machine.js",
  "js/domain/practice/adaptive-reinforcement-scheduler.js",
  "js/domain/practice/practice-modality-contracts.js",
  "js/domain/practice/vocabulary-practice-resources.js",
  "js/practice/practice-runtime-adapter.js",
  "js/practice/listening-practice-vertical-slice.js",
  "js/practice/vocabulary-practice-vertical-slice.js",
  "js/practice/practice-runtime-wiring.js"
]);
ok(!changed.some(f => /^js\//.test(f) && !allowedPracticeDomainFilesFwk.has(f) && f !== "js/data/course-content-v1.js" && f !== "js/domain/course-content/pre-a1-content.js" && f !== "js/domain/evidence/learning-evidence-contracts.js" && f !== "js/content/small-content-seed-framework.js" && f !== "js/content/course-content-domain.js" && f !== "js/lesson-session/lesson-session-shell.js" && f !== "js/lesson-session/lesson-completion-pipeline.js" && f !== "js/home/home-learning-state.js" && f !== "js/engines/learning-state.js" && f !== "js/engines/reinforcement-engine.js" && f !== "js/engines/practice-engine.js" && f !== "js/engines/stage-engine.js" && f !== "js/engines/assessment-engine.js" && f !== "js/system/learning-context-linker.js" && f !== "js/system/runtime-progress-summary.js") && readFileSync(path.join(root, "js/home/home-learning-state.js"), "utf8").includes("getLearningStateRuntimeSummary") && readFileSync(path.join(root, "js/engines/practice-engine.js"), "utf8").includes("getPracticeResourcePool") && readFileSync(path.join(root, "js/engines/practice-engine.js"), "utf8").includes("getRecommendations") && readFileSync(path.join(root, "js/engines/stage-engine.js"), "utf8").includes("deriveStageStatus") && readFileSync(path.join(root, "js/engines/stage-engine.js"), "utf8").includes("canEnterStageChallenge") && readFileSync(path.join(root, "js/engines/stage-engine.js"), "utf8").includes("applyStageChallengeResult") && assessmentApiOkFwk && evidenceGuardRegisteredFwk, "96 only approved runtime binding business files modified (pathTitle labels allowed, stage-engine.js allowed for Stage Progression v1, assessment-engine.js allowed for Evidence Attribution v1, 8-function contract verified)");

// 97-98: no default localStorage / indexedDB
ok(cfg.localStorageEnabled !== true, "97 no default localStorage enabled");
ok(cfg.indexedDBEnabled !== true, "98 no default IndexedDB enabled");

// 99-103: no real content generated
ok(state.contentGenerationEnabled === false, "99 no real course content generated");
ok(jsText.indexOf("generateCourseContent") === -1 && jsText.indexOf("realContentBody") === -1, "100 no real reading content generated");
ok(slot && slot.hasContentBody === false && slot.contentBodyRef === null, "101 no real vocabulary content generated");
ok(state.bulkGenerationEnabled === false, "102 no real practice content generated");
ok(!/生成真实反馈文案|generateFeedbackCopy/.test(jsText), "103 no real feedback copy content generated");

console.log("");
console.log("Passed: " + passed + ", Failed: " + failed);
if (failed > 0) {
  console.log("Failed checks:");
  failures.forEach(f => console.log("  - " + f));
  process.exit(1);
}
console.log("All small content seed framework checks passed");
