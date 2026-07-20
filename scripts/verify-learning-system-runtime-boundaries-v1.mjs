/* ──────────────────────────────────────────────────────────────
 * 学习系统真实运行链审计与旧链冻结守卫 V1
 * 守卫对象：scripts/contracts/learning-system-runtime-boundary-v1.json
 * 守卫目标：
 *   1. 主课程链存在（LessonSessionShell → LessonCompletionPipeline → LearningState）
 *   2. 旧入口生产调用位置不增长（数量与位置冻结）
 *   3. KEEP 模块仍存在并可加载
 *   4. 主课程不依赖旧 CourseEngine / AssessmentEngine 执行
 *   5. 合同与文档一致性
 * 修改范围：本脚本为新增脚本，不修改任何运行时代码。
 * ────────────────────────────────────────────────────────────── */
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";

const ROOT = process.cwd();
const CONTRACT_PATH = "scripts/contracts/learning-system-runtime-boundary-v1.json";
const DOC_PATH = "docs/architecture/learning-system-runtime-map-v1.md";
const passed = [];
const failed = [];

function check(id, condition, label) {
  (condition ? passed : failed).push(`[${condition ? "PASS" : "FAIL"}] ${id}. ${label}`);
}

function read(rel) {
  return fs.readFileSync(path.join(ROOT, rel), "utf8");
}

function exists(rel) {
  return fs.existsSync(path.join(ROOT, rel));
}

function loadContract() {
  return JSON.parse(read(CONTRACT_PATH));
}

/* 从源码中提取某符号的"生产调用位置"。
 * 逻辑：
 *   - 仅扫描生产代码目录（app.js + js/），不扫描 scripts/、docs/、node_modules/
 *   - 用精确正则匹配符号的引用
 *   - 跳过注释行（// ... 或 * ... 或 /* ...）以避免误判文档性自引用
 *   - 返回 "file:line" 形式的位置数组
 */
function findProductionCallSites(symbolPattern, files) {
  const sites = [];
  for (const rel of files) {
    const full = path.join(ROOT, rel);
    if (!fs.existsSync(full)) continue;
    const src = read(rel);
    const lines = src.split(/\r?\n/);
    const re = new RegExp(symbolPattern);
    for (let i = 0; i < lines.length; i += 1) {
      const line = lines[i];
      if (re.test(line)) {
        /* 跳过注释行：以 // 开头（可选空白）、以 * 开头（块注释续行）、以 /* 开头 */
        const trimmed = line.trim();
        if (trimmed.startsWith("//") || trimmed.startsWith("*") || trimmed.startsWith("/*")) {
          continue;
        }
        sites.push(`${rel}:${i + 1}`);
      }
    }
  }
  return sites;
}

/* 列出生产代码文件（仅 app.js + js/ 顶层 *.js）。 */
function listProductionFiles() {
  const files = ["app.js"];
  function walk(dir) {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (entry.name === "node_modules" || entry.name === ".git") continue;
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (entry.name.endsWith(".js")) files.push(path.relative(ROOT, full).replace(/\\/g, "/"));
    }
  }
  walk(path.join(ROOT, "js"));
  return files;
}

/* ──────────────────────────────────────────────────────────────
 * 0. 基础检查
 * ────────────────────────────────────────────────────────────── */
check(1, exists(CONTRACT_PATH), `contract file exists: ${CONTRACT_PATH}`);
check(2, exists(DOC_PATH), `audit document exists: ${DOC_PATH}`);

let contract = null;
try {
  contract = loadContract();
  check(3, true, "contract JSON parses successfully");
} catch (e) {
  check(3, false, `contract JSON parses successfully (${e.message})`);
  console.log("");
  console.log("Failed to parse contract, aborting remaining checks.");
  console.log(`Passed: ${passed.length}`);
  console.log(`Failed: ${failed.length}`);
  process.exit(1);
}

check(4, contract.version === "1.0.0", `contract version is 1.0.0 (actual: ${contract.version})`);

const doc = exists(DOC_PATH) ? read(DOC_PATH) : "";

/* ──────────────────────────────────────────────────────────────
 * 1. 当前主课程链存在性守卫
 *    不依赖用户可见文案，仅追踪代码结构。
 * ────────────────────────────────────────────────────────────── */
const indexHtml = read("index.html");
const appJs = read("app.js");
const lessonShellSrc = read("js/lesson-session/lesson-session-shell.js");
const lessonPipelineSrc = read("js/lesson-session/lesson-completion-pipeline.js");
const learningStateSrc = read("js/engines/learning-state.js");

/* index.html 中存在 data-lesson-session 用户入口 */
check(11, /data-lesson-session=/.test(indexHtml), "index.html contains data-lesson-session user entry");
const lessonSessionEntries = (indexHtml.match(/data-lesson-session="[^"]+"/g) || []).length;
check(12, lessonSessionEntries >= 1, `index.html has at least 1 data-lesson-session entry (actual: ${lessonSessionEntries})`);

/* app.js 中 showLessonSessionShell 函数存在 */
check(13, /function\s+showLessonSessionShell\s*\(/.test(appJs), "app.js defines showLessonSessionShell function");

/* app.js 中存在 [data-lesson-session] 全局 click 监听器
 * 实际形式：closest("[data-lesson-session]") —— 选择器是字符串字面量 "[data-lesson-session]" */
check(14, /["']\[data-lesson-session\]["']/.test(appJs), "app.js references [data-lesson-session] selector string");

/* LessonSessionShell 模块导出 renderLessonSessionShell */
check(15, /renderLessonSessionShell\s*[:(]/.test(lessonShellSrc), "lesson-session-shell.js exports renderLessonSessionShell");

/* LessonSessionShell 中存在 finishMicroTaskLesson 入口 */
check(16, /function\s+finishMicroTaskLesson\s*\(/.test(lessonShellSrc), "lesson-session-shell.js defines finishMicroTaskLesson");

/* LessonCompletionPipeline 中存在 runLessonCompletionPipeline 入口 */
check(17, /function\s+runLessonCompletionPipeline\s*\(/.test(lessonPipelineSrc), "lesson-completion-pipeline.js defines runLessonCompletionPipeline");

/* lesson-completion-pipeline.js 调用 LearningState.applyCourseResult 或 LearningState.recordLessonResult */
check(
  18,
  /LearningState[\s\S]{0,200}applyCourseResult|learningState[\s\S]{0,80}applyCourseResult/.test(lessonPipelineSrc)
    || /LearningState[\s\S]{0,200}recordLessonResult|learningState[\s\S]{0,80}recordLessonResult/.test(lessonPipelineSrc),
  "lesson-completion-pipeline.js invokes LearningState.applyCourseResult or recordLessonResult"
);

/* LearningState 中存在 applyCourseResult 函数 */
check(19, /function\s+applyCourseResult\s*\(/.test(learningStateSrc), "learning-state.js defines applyCourseResult");

/* LearningState 中存在 recordLessonResult 函数（fallback） */
check(20, /function\s+recordLessonResult\s*\(/.test(learningStateSrc), "learning-state.js defines recordLessonResult (fallback)");

/* app.js 中存在 yikeshuo:lesson-completed 事件派发或监听 */
check(
  21,
  /yikeshuo:lesson-completed/.test(appJs),
  "app.js contains yikeshuo:lesson-completed event (dispatch or listen)"
);

/* ──────────────────────────────────────────────────────────────
 * 2. 旧入口生产调用位置不增长
 *    对每个旧符号，提取当前所有生产调用位置，与 contract 允许清单比较。
 *    测试文件不算生产调用（scripts/、docs/ 不扫描）。
 * ────────────────────────────────────────────────────────────── */
const productionFiles = listProductionFiles();

const legacySymbolPatterns = {
  "openMvpCourse": /\bopenMvpCourse\b/,
  "openMvpPractice": /\bopenMvpPractice\b/,
  "MvpLearningLoop": /\bMvpLearningLoop\b/,
  "CourseEngine.startLesson": /\bCourseEngine\s*\.\s*startLesson\b/,
  "PracticeEngine.startPractice": /\bPracticeEngine\s*\.\s*startPractice\b/,
  "AssessmentEngine.evaluate": /\bAssessmentEngine\s*\.\s*evaluate\b(?!Raw)/,
  "AssessmentEngine.evaluateRaw": /\bAssessmentEngine\s*\.\s*evaluateRaw\b/
};

const allowedSites = contract.allowedLegacyProductionCallSites || {};
let legacyCheckIndex = 30;
const legacySiteFindings = {};

for (const [symbol, pattern] of Object.entries(legacySymbolPatterns)) {
  const actual = findProductionCallSites(pattern.source, productionFiles);
  legacySiteFindings[symbol] = actual;
  const allowed = allowedSites[symbol] || [];
  /* 允许清单中的每一项必须在 actual 中存在（位置未消失） */
  const allowedStillPresent = allowed.every((site) => actual.includes(site));
  /* actual 中的每一项必须在 allowed 中存在（无新增） */
  const noNewSites = actual.every((site) => allowed.includes(site));
  check(
    legacyCheckIndex,
    allowedStillPresent,
    `legacy ${symbol}: all allowed sites still present (allowed=${allowed.length}, actual=${actual.length})`
  );
  check(
    legacyCheckIndex + 1,
    noNewSites,
    `legacy ${symbol}: no new production call site beyond allowed list`
  );
  legacyCheckIndex += 2;
}

/* 输出当前实际位置摘要，便于复核 */
console.log("");
console.log("── Legacy entry production call site summary ──");
for (const [symbol, sites] of Object.entries(legacySiteFindings)) {
  console.log(`  ${symbol}: ${sites.length} site(s)`);
  for (const site of sites) console.log(`    - ${site}`);
}
console.log("");

/* ──────────────────────────────────────────────────────────────
 * 3. 保留模块（KEEP）存在性守卫
 *    验证 liveLearningCore 与 partiallyLiveModules 中的模块文件真实存在。
 * ────────────────────────────────────────────────────────────── */
const keepModulePaths = [
  ...contract.liveLearningCore.map((m) => m.path),
  ...contract.partiallyLiveModules.map((m) => m.path)
];

let keepCheckIndex = 50;
for (const mod of keepModulePaths) {
  check(keepCheckIndex, exists(mod), `KEEP module exists: ${mod}`);
  keepCheckIndex += 1;
}

/* liveCourseRuntime 中的模块也存在 */
for (const mod of contract.liveCourseRuntime.map((m) => m.path)) {
  check(keepCheckIndex, exists(mod), `live course runtime exists: ${mod}`);
  keepCheckIndex += 1;
}

/* 关键 LIVE 模块仍能 require（语法检查） */
const criticalModules = [
  "js/engines/learning-state.js",
  "js/engines/stage-engine.js",
  "js/engines/reinforcement-engine.js",
  "js/engines/practice-engine.js",
  "js/domain/evidence/learning-evidence-contracts.js",
  "js/domain/practice/adaptive-reinforcement-scheduler.js",
  "js/practice/practice-runtime-adapter.js",
  "js/system/learning-activity-ledger.js"
];

for (const mod of criticalModules) {
  try {
    execFileSync(process.execPath, ["--check", mod], { cwd: ROOT, stdio: "pipe" });
    check(keepCheckIndex, true, `module syntax ok: ${mod}`);
  } catch {
    check(keepCheckIndex, false, `module syntax ok: ${mod}`);
  }
  keepCheckIndex += 1;
}

/* ──────────────────────────────────────────────────────────────
 * 4. 主课程不依赖旧 CourseEngine / AssessmentEngine 执行
 *    守卫：
 *      - showLessonSessionShell 函数体内部不调用 CourseEngine.startLesson
 *      - showLessonSessionShell 函数体内部不调用 AssessmentEngine.evaluate / evaluateRaw
 *      - lesson-completion-pipeline.js 不调用 CourseEngine.startLesson
 *      - lesson-completion-pipeline.js 不调用 AssessmentEngine.evaluate / evaluateRaw
 * ────────────────────────────────────────────────────────────── */
function extractFunctionBody(src, funcName) {
  const startRe = new RegExp(`function\\s+${funcName}\\s*\\(`);
  const m = src.match(startRe);
  if (!m) return null;
  const start = m.index;
  /* 找到函数体的左大括号 */
  let i = start;
  while (i < src.length && src[i] !== "{") i += 1;
  if (i >= src.length) return null;
  let depth = 0;
  let end = i;
  while (end < src.length) {
    if (src[end] === "{") depth += 1;
    else if (src[end] === "}") {
      depth -= 1;
      if (depth === 0) break;
    }
    end += 1;
  }
  return src.slice(start, end + 1);
}

const showLessonShellBody = extractFunctionBody(appJs, "showLessonSessionShell");
check(
  70,
  showLessonShellBody !== null,
  "showLessonSessionShell function body extracted from app.js"
);
if (showLessonShellBody) {
  check(
    71,
    !/\bCourseEngine\s*\.\s*startLesson\b/.test(showLessonShellBody),
    "showLessonSessionShell does NOT invoke CourseEngine.startLesson"
  );
  check(
    72,
    !/\bAssessmentEngine\s*\.\s*evaluate(Raw)?\b/.test(showLessonShellBody),
    "showLessonSessionShell does NOT invoke AssessmentEngine.evaluate/evaluateRaw"
  );
  check(
    73,
    !/\bopenMvpCourse\b/.test(showLessonShellBody) && !/\bopenMvpPractice\b/.test(showLessonShellBody),
    "showLessonSessionShell does NOT invoke openMvpCourse/openMvpPractice"
  );
}

check(
  74,
  !/\bCourseEngine\s*\.\s*startLesson\b/.test(lessonPipelineSrc),
  "lesson-completion-pipeline.js does NOT invoke CourseEngine.startLesson"
);
check(
  75,
  !/\bAssessmentEngine\s*\.\s*evaluate(Raw)?\b/.test(lessonPipelineSrc),
  "lesson-completion-pipeline.js does NOT invoke AssessmentEngine.evaluate/evaluateRaw"
);

/* lesson-session-shell.js 不直接调用 CourseEngine.startLesson / AssessmentEngine.evaluate
 *（验证当前主课程 shell 不依赖旧引擎执行） */
check(
  76,
  !/\bCourseEngine\s*\.\s*startLesson\b/.test(lessonShellSrc),
  "lesson-session-shell.js does NOT invoke CourseEngine.startLesson"
);
check(
  77,
  !/\bAssessmentEngine\s*\.\s*evaluate(Raw)?\b/.test(lessonShellSrc),
  "lesson-session-shell.js does NOT invoke AssessmentEngine.evaluate/evaluateRaw"
);

/* 旧入口在 index.html 中无 UI 触发元素（data-mvp-entry） */
check(
  78,
  !/data-mvp-entry=/.test(indexHtml),
  "index.html does NOT contain any [data-mvp-entry] element (legacy entries UI-unreachable)"
);

/* ──────────────────────────────────────────────────────────────
 * 5. 合同与文档一致性
 * ────────────────────────────────────────────────────────────── */
/* 5.1 contract 中声明的模块路径真实存在 */
const allContractPaths = [
  ...contract.liveCourseRuntime.map((m) => m.path),
  ...contract.liveLearningCore.map((m) => m.path),
  ...contract.partiallyLiveModules.map((m) => m.path),
  ...contract.legacyFrozenModules.map((m) => m.path)
];

let consistencyCheckIndex = 90;
let allContractPathsExist = true;
for (const p of allContractPaths) {
  if (!exists(p)) {
    allContractPathsExist = false;
    check(consistencyCheckIndex, false, `contract module path exists: ${p}`);
    consistencyCheckIndex += 1;
  }
}
check(
  consistencyCheckIndex,
  allContractPathsExist,
  `all contract module paths exist (${allContractPaths.length} paths checked)`
);
consistencyCheckIndex += 1;

/* 5.2 每个 legacy entry point 必须在 moduleClassification 中有分类 */
const legacyEntrySymbols = (contract.legacyEntryPoints || []).map((e) => e.symbol);
let allLegacyClassified = true;
const legacyClassMap = {
  "openMvpCourse": "REMOVE_AFTER_COURSE_V2",
  "openMvpPractice": "REMOVE_AFTER_COURSE_V2",
  "MvpLearningLoop": "REMOVE_AFTER_COURSE_V2",
  "CourseEngine.startLesson": "REMOVE_AFTER_COURSE_V2",
  "PracticeEngine.startPractice": "REMOVE_AFTER_COURSE_V2",
  "AssessmentEngine.evaluate": "FREEZE",
  "AssessmentEngine.evaluateRaw": "FREEZE"
};
for (const sym of legacyEntrySymbols) {
  const expectedClass = legacyClassMap[sym];
  /* 这些符号是入口本身，分类由其所属模块决定 */
  if (!expectedClass) {
    allLegacyClassified = false;
    check(consistencyCheckIndex, false, `legacy entry ${sym} has classification`);
    consistencyCheckIndex += 1;
  }
}
check(
  consistencyCheckIndex,
  allLegacyClassified,
  `all legacy entry points have classification (${legacyEntrySymbols.length} symbols)`
);
consistencyCheckIndex += 1;

/* 5.3 每个 futureRemovalCandidate 不属于 liveLearningCore */
const liveCoreNames = new Set(
  contract.liveLearningCore.map((m) => m.module).flatMap((n) => {
    /* 处理 "PracticeEngine (recommendation API only)" 这种带括号的名称 */
    const base = n.split(/\s*\(/)[0].trim();
    return [n, base];
  })
);
let noRemovalInLiveCore = true;
for (const cand of contract.futureRemovalCandidates || []) {
  /* 提取模块基础名（取第一个词或冒号前的部分） */
  const baseName = cand.module.split(/[\s\/]/)[0].trim();
  /* 排除：liveLearningCore 中的 PracticeEngine 仅含推荐 API，不含 startPractice 等 */
  if (cand.module.startsWith("PracticeEngine.startPractice")) continue;
  if (cand.module.startsWith("PracticeEngine.")) continue;
  if (cand.module.startsWith("CourseEngine.")) continue;
  if (cand.module.startsWith("AssessmentEngine.")) continue;
  /* 检查整名是否在 liveCoreNames */
  if (liveCoreNames.has(cand.module) || liveCoreNames.has(baseName)) {
    noRemovalInLiveCore = false;
    check(consistencyCheckIndex, false, `future removal candidate NOT in liveLearningCore: ${cand.module}`);
    consistencyCheckIndex += 1;
  }
}
check(
  consistencyCheckIndex,
  noRemovalInLiveCore,
  `no future removal candidate belongs to liveLearningCore (${contract.futureRemovalCandidates.length} candidates checked)`
);
consistencyCheckIndex += 1;

/* 5.4 文档中列出的正式模块与 JSON 一致
 *    从文档第 6 节"模块分类表"中提取所有模块名，验证至少包含 liveCourseRuntime + liveLearningCore + partiallyLiveModules + legacyFrozenModules 中的所有模块名。 */
const docSection6Match = doc.match(/## 6\.\s*模块分类表[\s\S]*?(?=\n##\s|$)/);
check(
  consistencyCheckIndex,
  docSection6Match !== null,
  "document section 6 (module classification table) exists"
);
consistencyCheckIndex += 1;

if (docSection6Match) {
  const section6 = docSection6Match[0];
  const requiredModuleNames = [
    ...contract.liveCourseRuntime.map((m) => m.module),
    ...contract.liveLearningCore.map((m) => m.module),
    ...contract.partiallyLiveModules.map((m) => m.module),
    ...contract.legacyFrozenModules.map((m) => m.module)
  ];
  /* 同时检查 contract.moduleClassification 中的所有键 */
  const classificationKeys = Object.keys(contract.moduleClassification || {});
  let allModulesInDoc = true;
  for (const name of requiredModuleNames) {
    const baseName = name.split(/\s*\(/)[0].trim();
    if (!section6.includes(baseName)) {
      allModulesInDoc = false;
      check(consistencyCheckIndex, false, `document section 6 includes module: ${baseName}`);
      consistencyCheckIndex += 1;
    }
  }
  check(
    consistencyCheckIndex,
    allModulesInDoc,
    `document section 6 includes all contract modules (${requiredModuleNames.length} modules)`
  );
  consistencyCheckIndex += 1;

  /* 5.5 文档中必须出现 contract.moduleClassification 中的所有分类标签 */
  const requiredClasses = new Set(Object.values(contract.moduleClassification || {}));
  let allClassesInDoc = true;
  for (const cls of requiredClasses) {
    if (!section6.includes(cls)) {
      allClassesInDoc = false;
      check(consistencyCheckIndex, false, `document section 6 includes classification: ${cls}`);
      consistencyCheckIndex += 1;
    }
  }
  check(
    consistencyCheckIndex,
    allClassesInDoc,
    `document section 6 includes all classification labels (${requiredClasses.size} classes)`
  );
  consistencyCheckIndex += 1;
}

/* 5.6 文档中存在与 contract 一致的"旧入口当前生产调用位置"清单
 *    抽查关键文件:行号是否都出现在文档中。 */
const allowedSiteStrings = [];
for (const [symbol, sites] of Object.entries(allowedSites)) {
  for (const site of sites) {
    allowedSiteStrings.push(site);
  }
}
let allSitesInDoc = true;
for (const site of allowedSiteStrings) {
  /* 文档中以反引号包裹 file:line 的形式呈现，检查去掉反引号后的字符串 */
  if (!doc.includes(site)) {
    allSitesInDoc = false;
    check(consistencyCheckIndex, false, `document includes allowed legacy call site: ${site}`);
    consistencyCheckIndex += 1;
  }
}
check(
  consistencyCheckIndex,
  allSitesInDoc,
  `document includes all allowed legacy call sites (${allowedSiteStrings.length} sites)`
);
consistencyCheckIndex += 1;

/* 5.7 contract.contractInvariants 与文档一致 */
const invariants = contract.contractInvariants || {};
check(
  consistencyCheckIndex,
  invariants.mainCourseDoesNotInvokeCourseEngine === true,
  "contract invariant: mainCourseDoesNotInvokeCourseEngine = true"
);
consistencyCheckIndex += 1;
check(
  consistencyCheckIndex,
  invariants.mainCourseDoesNotInvokeAssessmentEngine === true,
  "contract invariant: mainCourseDoesNotInvokeAssessmentEngine = true"
);
consistencyCheckIndex += 1;
check(
  consistencyCheckIndex,
  invariants.legacyEntryPointsUiReachable === false,
  "contract invariant: legacyEntryPointsUiReachable = false"
);
consistencyCheckIndex += 1;

// ──────────────────────────────────────────────────────────────
// 6. 运行时代码未修改守卫
//    本任务禁止修改 app.js、index.html、styles.css、js/ 下所有 .js
// ──────────────────────────────────────────────────────────────
function unchanged(rel) {
  try {
    execFileSync("git", ["diff", "--quiet", "HEAD", "--", rel], { cwd: ROOT, stdio: "pipe" });
    return true;
  } catch (e) {
    return e.status === 0;
  }
}

let runtimeCheckIndex = 130;
const runtimeFiles = ["app.js", "index.html", "styles.css"];
for (const rel of runtimeFiles) {
  check(runtimeCheckIndex, unchanged(rel), `runtime file unchanged: ${rel}`);
  runtimeCheckIndex += 1;
}

/* 检查 js/ 下所有 .js 文件是否未修改 */
function listJsFiles(dir) {
  const dirPath = path.join(ROOT, dir);
  if (!fs.existsSync(dirPath)) return [];
  const result = [];
  for (const entry of fs.readdirSync(dirPath, { withFileTypes: true })) {
    if (entry.name === "node_modules" || entry.name === ".git") continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) result.push(...listJsFiles(full));
    else if (entry.name.endsWith(".js")) result.push(full.replace(/\\/g, "/"));
  }
  return result;
}

const jsFiles = listJsFiles("js");
let allJsUnchanged = true;
const modifiedJsFiles = [];
for (const rel of jsFiles) {
  if (!unchanged(rel)) {
    allJsUnchanged = false;
    modifiedJsFiles.push(rel);
  }
}
check(
  runtimeCheckIndex,
  allJsUnchanged,
  `all js/**/*.js files unchanged (${jsFiles.length} files${modifiedJsFiles.length ? `, modified: ${modifiedJsFiles.join(", ")}` : ""})`
);
runtimeCheckIndex += 1;

/* ──────────────────────────────────────────────────────────────
 * 输出汇总
 * ────────────────────────────────────────────────────────────── */
passed.forEach((line) => console.log(line));
failed.forEach((line) => console.error(line));
console.log("");
console.log(`── Learning System Runtime Boundary V1 Summary ──`);
console.log(`Passed: ${passed.length}`);
console.log(`Failed: ${failed.length}`);
if (failed.length > 0) {
  console.log("");
  console.log(`${failed.length} boundary check(s) failed`);
  process.exit(1);
}
console.log("");
console.log("All learning system runtime boundary v1 checks passed");
process.exit(0);
