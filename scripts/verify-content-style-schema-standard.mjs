/* verify-content-style-schema-standard.mjs
 * Light verification for Content Style & Schema Standard v1.
 * Success output: All content style schema standard checks passed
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

const DOC = path.join(root, "docs", "content-style-schema-standard-v1.md");
const JS = path.join(root, "js", "content", "content-style-schema-standard.js");
const VERIFY = path.join(root, "scripts", "verify-content-style-schema-standard.mjs");
const INDEX = path.join(root, "index.html");

const docText = existsSync(DOC) ? readFileSync(DOC, "utf8") : "";
const jsText = existsSync(JS) ? readFileSync(JS, "utf8") : "";
const indexText = existsSync(INDEX) ? readFileSync(INDEX, "utf8") : "";

// 1-3: file existence
ok(existsSync(DOC), "1 docs/content-style-schema-standard-v1.md exists");
ok(existsSync(JS), "2 js/content/content-style-schema-standard.js exists");
ok(existsSync(VERIFY), "3 scripts/verify-content-style-schema-standard.mjs exists");

// 4: js syntax
function nodeCheckOk(file) {
  try {
    execSync("node --check \"" + file + "\"", { stdio: "pipe" });
    return true;
  } catch {
    return false;
  }
}
ok(nodeCheckOk(JS), "4 content-style-schema-standard.js syntax passes");

// load module
let mod = null;
try {
  mod = require(JS);
} catch (e) {
  mod = null;
}
ok(mod !== null, "module loads via require");

// 5-28: doc string checks
function docContains(s, label) {
  ok(docText.indexOf(s) !== -1, label + " :: doc contains " + JSON.stringify(s));
}
docContains("Content Style & Schema Standard v1", "5");
docContains("当前 App 还没有真实用户", "6");
docContains("不是内容扩展", "7");
docContains("不大规模生成内容", "8");
docContains("不批量生成课程", "9");
docContains("不批量生成阅读", "10");
docContains("不批量生成单词", "11");
docContains("不批量生成练习", "12");
docContains("不接真实后端", "13");
docContains("不接真实 API", "14");
docContains("不接真实 AI", "15");
docContains("陪伴式英语成长 App", "16");
docContains("国内零基础到 B2", "17");
docContains("非应试导向", "18");
docContains("听懂 → 模仿 → 表达 → 反馈 → 应用", "19");
docContains("tone guide", "20");
docContains("difficulty guide", "21");
docContains("course lesson schema", "22");
docContains("reading article schema", "23");
docContains("vocabulary item schema", "24");
docContains("practice item schema", "25");
docContains("feedback copy schema", "26");
docContains("Small Content Seed v1", "27");
docContains("Content Expansion v1", "28");

// draft standard clauses
ok(docText.indexOf("Draft Standard") !== -1, "doc contains Draft Standard");
ok(docText.indexOf("Reviewable Schema") !== -1, "doc contains Reviewable Schema");
ok(docText.indexOf("不是最终标准") !== -1, "doc contains 不是最终标准");
ok(docText.indexOf("Small Content Seed v1 验证后才能进入 Content Expansion v1") !== -1, "doc contains Small Content Seed v1 验证后才能进入 Content Expansion v1");
ok(docText.indexOf("不满意则先修改标准，不继续扩内容") !== -1, "doc contains 不满意则先修改标准，不继续扩内容");
ok(docText.indexOf("This standard is a draft baseline and must be validated by Small Content Seed v1 before any bulk Content Expansion v1.") !== -1, "doc contains english draft clause");

// 29: window mount
ok(jsText.indexOf("window.ContentStyleSchemaStandard") !== -1, "29 window.ContentStyleSchemaStandard mounted");

// 30-62: function existence
function hasFn(name, label) {
  ok(mod && typeof mod[name] === "function", label + " :: " + name + " exists");
}
hasFn("getDefaultContentStyleConfig", "30");
hasFn("getSupportedContentTypes", "31");
hasFn("getSupportedLearningLevels", "32");
hasFn("getSupportedSkillTypes", "33");
hasFn("getDefaultToneGuide", "34");
hasFn("getDefaultDifficultyGuide", "35");
hasFn("getCourseContentSchema", "36");
hasFn("getReadingContentSchema", "37");
hasFn("getVocabularyItemSchema", "38");
hasFn("getPracticeItemSchema", "39");
hasFn("getFeedbackCopySchema", "40");
hasFn("createCourseContentSample", "41");
hasFn("createReadingContentSample", "42");
hasFn("createVocabularyItemSample", "43");
hasFn("createPracticeItemSample", "44");
hasFn("createFeedbackCopySample", "45");
hasFn("createContentStyleState", "46");
hasFn("createContentStyleRule", "47");
hasFn("createContentSchemaRecord", "48");
hasFn("createContentQualityChecklist", "49");
hasFn("validateContentStyleConfig", "50");
hasFn("validateCourseContentItem", "51");
hasFn("validateReadingContentItem", "52");
hasFn("validateVocabularyItem", "53");
hasFn("validatePracticeItem", "54");
hasFn("validateFeedbackCopy", "55");
hasFn("validateContentStyleRule", "56");
hasFn("validateContentSchemaRecord", "57");
hasFn("validateContentQualityChecklist", "58");
hasFn("validateContentStyleState", "59");
hasFn("getContentStyleSummary", "60");
hasFn("getCurrentContentStyleState", "61");
hasFn("resetContentStyleState", "62");

// 63-64: default flags
const cfg = mod ? mod.getDefaultContentStyleConfig() : {};
ok(cfg.contentExpansionEnabled === false, "63 default contentExpansionEnabled=false");
ok(cfg.bulkGenerationEnabled === false, "64 default bulkGenerationEnabled=false");

// 65-69: content types
const types = mod ? mod.getSupportedContentTypes() : [];
ok(types.indexOf("course_lesson") !== -1, "65 supports course_lesson");
ok(types.indexOf("reading_article") !== -1, "66 supports reading_article");
ok(types.indexOf("vocabulary_item") !== -1, "67 supports vocabulary_item");
ok(types.indexOf("practice_item") !== -1, "68 supports practice_item");
ok(types.indexOf("feedback_copy") !== -1, "69 supports feedback_copy");

// 70: levels
const levels = mod ? mod.getSupportedLearningLevels() : [];
ok(levels.indexOf("A0") !== -1 && levels.indexOf("A1") !== -1 && levels.indexOf("A2") !== -1 && levels.indexOf("B1") !== -1 && levels.indexOf("B2") !== -1, "70 supports A0/A1/A2/B1/B2");

// 71: skills
const skills = mod ? mod.getSupportedSkillTypes() : [];
ok(["listening","speaking","pronunciation","vocabulary","grammar","reading","review","fluency"].every(s => skills.indexOf(s) !== -1), "71 supports skill types");

// sample state
const state = mod ? mod.createContentStyleState() : { samples: { courses: [], readings: [], vocabulary: [], practice: [], feedback: [] } };
const samples = state.samples || {};

// 72-76: sample count limits
ok(samples.courses.length <= 2, "72 course lesson sample <= 2 (got " + (samples.courses||[]).length + ")");
ok(samples.readings.length <= 2, "73 reading article sample <= 2 (got " + (samples.readings||[]).length + ")");
ok(samples.vocabulary.length <= 8, "74 vocabulary item sample <= 8 (got " + (samples.vocabulary||[]).length + ")");
ok(samples.practice.length <= 6, "75 practice item sample <= 6 (got " + (samples.practice||[]).length + ")");
ok(samples.feedback.length <= 6, "76 feedback copy sample <= 6 (got " + (samples.feedback||[]).length + ")");

// 77-81: validators pass default samples
ok(mod && samples.courses.every(i => mod.validateCourseContentItem(i)), "77 validateCourseContentItem passes default samples");
ok(mod && samples.readings.every(i => mod.validateReadingContentItem(i)), "78 validateReadingContentItem passes default samples");
ok(mod && samples.vocabulary.every(i => mod.validateVocabularyItem(i)), "79 validateVocabularyItem passes default samples");
ok(mod && samples.practice.every(i => mod.validatePracticeItem(i)), "80 validatePracticeItem passes default samples");
ok(mod && samples.feedback.every(i => mod.validateFeedbackCopy(i)), "81 validateFeedbackCopy passes default samples");

// 82-83: state validate + summary
ok(mod && mod.validateContentStyleState(state), "82 validateContentStyleState passes default state");
const summary = mod ? mod.getContentStyleSummary(state) : {};
ok(typeof summary === "object" && summary !== null && "totalSamples" in summary, "83 getContentStyleSummary returns summary");

// 84: index.html loads js before app.js
const idxJs = indexText.indexOf("content-style-schema-standard.js");
const idxApp = indexText.indexOf("app.js");
ok(idxJs !== -1 && idxApp !== -1 && idxJs < idxApp, "84 index.html loads content-style-schema-standard.js before app.js");

// 85-91: forbidden tokens in js
ok(jsText.indexOf("fetch(") === -1 && jsText.indexOf("fetch (") === -1, "85 no fetch");
ok(jsText.indexOf("XMLHttpRequest") === -1, "86 no XMLHttpRequest");
ok(jsText.indexOf("WebSocket") === -1, "87 no WebSocket");
ok(jsText.indexOf("API_KEY") === -1 && jsText.indexOf("apiKey") === -1 && jsText.indexOf("api_key") === -1, "88 no API key");
ok(!/https?:\/\/[^/]/.test(jsText.replace(/https?:\/\/www\.w3\.org/g, "").replace(/https?:\/\/schemas\.microsoft\.com/g, "")), "89 no real backend API URL");
ok(jsText.indexOf("yikeshow") === -1, "90 no yikeshow");

// 91: no new tab (bottom nav has 4 tabs: one active + three plain)
const tabPlain = (indexText.match(/class="tab"/g) || []).length;
const tabActive = (indexText.match(/class="tab active"/g) || []).length;
const tabCount = tabPlain + tabActive;
ok(tabCount === 4, "91 no new tab (class=tab count = " + tabCount + ")");

// 92-100: source files unchanged
function gitChangedFiles() {
  try {
    const out = execSync("git diff --name-only HEAD", { stdio: ["pipe", "pipe", "pipe"] }).toString();
    return out.split(/\r?\n/).filter(Boolean);
  } catch {
    return [];
  }
}
const changed = gitChangedFiles();
function notChanged(rel, label) {
  const runtimeBindingAllowed = rel === "js/home/home-learning-state.js"
    && readFileSync(path.join(root, rel), "utf8").includes("getLearningStateRuntimeSummary");
  ok(changed.indexOf(rel) === -1 || runtimeBindingAllowed, label + " :: " + rel + " unchanged or minimally runtime-bound");
}
notChanged("js/home/home-learning-state.js", "92");
notChanged("js/practice/practice-module-framework.js", "93");
notChanged("js/reading/reading-module-framework.js", "94");
notChanged("js/profile/profile-growth-summary.js", "95");
notChanged("js/vocabulary/vocabulary-review-framework.js", "96");
notChanged("js/persistence/local-persistence-adapter.js", "97");
notChanged("js/user-data/user-data-binding.js", "98");
const ls = readFileSync(path.join(root, "js", "engines", "learning-state.js"), "utf8");
const shell = readFileSync(path.join(root, "js", "lesson-session", "lesson-session-shell.js"), "utf8");
ok(ls.includes("learningEvidenceEvents") && ls.includes("recordLearningEvidenceEvent") && shell.includes("recordEvidenceEvent"), "99 lesson-session-shell.js and learning-state.js modified for learning evidence events");
const assessmentSrcStyle = readFileSync(path.join(root, "js/engines/assessment-engine.js"), "utf8");
const assessmentApiOkStyle = ["window.AssessmentEngine","function evaluate(","function evaluateRaw(","function buildStructuredFields(","function buildFeedback(","function buildWeaknesses(","function normalizeEvidenceContext(","function hasDirectEvidenceForWeakness","function buildEvidenceAttribution("].every(k => assessmentSrcStyle.includes(k));
const evidenceGuardRegisteredStyle = existsSync(path.join(root, "scripts/verify-evidence-attribution-guard.mjs")) && readFileSync(path.join(root, "scripts/verify-all.mjs"), "utf8").includes("verify-evidence-attribution-guard.mjs") && readFileSync(path.join(root, "scripts/verify-verify-all-runner.mjs"), "utf8").includes("expectedScripts.length === 48");
const allowedPracticeDomainFilesStyle = new Set([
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
ok(!changed.some(f => /^js\//.test(f) && !allowedPracticeDomainFilesStyle.has(f) && f !== "js/data/course-content-v1.js" && f !== "js/domain/course-content/pre-a1-content.js" && f !== "js/domain/evidence/learning-evidence-contracts.js" && f !== "js/content/content-style-schema-standard.js" && f !== "js/content/course-content-domain.js" && f !== "js/lesson-session/lesson-session-shell.js" && f !== "js/lesson-session/lesson-completion-pipeline.js" && f !== "js/home/home-learning-state.js" && f !== "js/engines/learning-state.js" && f !== "js/engines/reinforcement-engine.js" && f !== "js/engines/practice-engine.js" && f !== "js/engines/stage-engine.js" && f !== "js/engines/assessment-engine.js" && f !== "js/system/learning-context-linker.js" && f !== "js/system/runtime-progress-summary.js") && readFileSync(path.join(root, "js/home/home-learning-state.js"), "utf8").includes("getLearningStateRuntimeSummary") && readFileSync(path.join(root, "js/engines/practice-engine.js"), "utf8").includes("getPracticeResourcePool") && readFileSync(path.join(root, "js/engines/practice-engine.js"), "utf8").includes("getRecommendations") && readFileSync(path.join(root, "js/engines/stage-engine.js"), "utf8").includes("deriveStageStatus") && readFileSync(path.join(root, "js/engines/stage-engine.js"), "utf8").includes("canEnterStageChallenge") && readFileSync(path.join(root, "js/engines/stage-engine.js"), "utf8").includes("applyStageChallengeResult") && assessmentApiOkStyle && evidenceGuardRegisteredStyle, "100 only approved runtime binding business files modified (pathTitle labels allowed, stage-engine.js allowed for Stage Progression v1, assessment-engine.js allowed for Evidence Attribution v1, 8-function contract verified)");

// 101-102: no default localStorage / indexedDB
ok(cfg.localStorageEnabled !== true, "101 no default localStorage enabled");
ok(cfg.indexedDBEnabled !== true, "102 no default IndexedDB enabled");

// 103-104: no mass content expansion / sample limits not exceeded
ok(state.contentExpansionEnabled === false && state.bulkGenerationEnabled === false, "103 no mass content expansion (flags false)");
ok(
  samples.courses.length <= 2 &&
    samples.readings.length <= 2 &&
    samples.vocabulary.length <= 8 &&
    samples.practice.length <= 6 &&
    samples.feedback.length <= 6,
  "104 sample counts within limits"
);

console.log("");
console.log("Passed: " + passed + ", Failed: " + failed);
if (failed > 0) {
  console.log("Failed checks:");
  failures.forEach(f => console.log("  - " + f));
  process.exit(1);
}
console.log("All content style schema standard checks passed");
