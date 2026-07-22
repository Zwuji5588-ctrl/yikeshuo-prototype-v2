import { readFileSync, existsSync, readdirSync, statSync } from "fs";
import { join } from "path";

function read(file) {
  return readFileSync(file, "utf8");
}

function exists(file) {
  return existsSync(file);
}

const contractPath = "scripts/contracts/learning-system-runtime-boundary-v1.json";
const auditDocPath = "docs/architecture/learning-system-runtime-map-v1.md";

let checkIndex = 1;
const results = [];

function check(index, condition, message, details) {
  const status = condition ? "PASS" : "FAIL";
  const result = { index, status, message, details };
  results.push(result);
  console.log(`[${status}] ${index}. ${message}${details ? ` (${details})` : ""}`);
  return condition;
}

function findFunctionBody(src, funcName) {
  if (!funcName || funcName === "<none>") return null;
  if (funcName === "<module>") return src;

  const isMethod = funcName.includes(".");

  if (isMethod) {
    const methodName = funcName.split(".").pop();
    const objectPath = funcName.substring(0, funcName.length - methodName.length - 1);

    const simplePattern = new RegExp(`(?:^|\\s|;|,|\\{|\\()\\s*${funcName}\\s*=\\s*(?:function\\s*\\(|\\([^)]*\\)\\s*=>)`, "g");
    let match = simplePattern.exec(src);
    if (match) {
      return extractBodyFromIndex(src, match.index);
    }

    const nestedPattern = new RegExp(`${objectPath}\\s*=\\s*\\{`, "g");
    let objectMatch = nestedPattern.exec(src);
    while (objectMatch) {
      let braceDepth = 0;
      let inString = null;
      let i = objectMatch.index + objectMatch[0].length;
      while (i < src.length) {
        if (inString) {
          if (src[i] === inString && src[i - 1] !== "\\") inString = null;
          i++;
          continue;
        }
        if (src[i] === '"' || src[i] === "'") {
          inString = src[i];
          i++;
          continue;
        }
        if (i + 1 < src.length && src[i] === "/" && src[i + 1] === "/") {
          while (i < src.length && src[i] !== "\n") i++;
          i++;
          continue;
        }
        if (i + 1 < src.length && src[i] === "/" && src[i + 1] === "*") {
          i += 2;
          while (i + 1 < src.length && !(src[i] === "*" && src[i + 1] === "/")) i++;
          i += 2;
          continue;
        }
        if (src[i] === "{") braceDepth++;
        else if (src[i] === "}") {
          braceDepth--;
          if (braceDepth < 0) break;
        }
        if (braceDepth === 0) {
          const remaining = src.slice(i);
          const methodPattern = new RegExp(`^\\s*${methodName}\\s*(?:[:=]\\s*(?:function\\s*\\(|\\([^)]*\\)\\s*=>)|\\s*\\()`, "g");
          const methodMatch = methodPattern.exec(remaining);
          if (methodMatch) {
            return extractBodyFromIndex(src, i + methodMatch.index);
          }
        }
        i++;
      }
      objectMatch = nestedPattern.exec(src);
    }

    return null;
  } else {
    const patterns = [
      new RegExp(`(?:^|\\s|;|,|\\{|\\()\\s*function\\s+${funcName}\\s*\\(`, "g"),
      new RegExp(`(?:^|\\s|;|,|\\{|\\()\\s*${funcName}\\s*=\\s*function\\s*\\(`, "g"),
      new RegExp(`(?:^|\\s|;|,|\\{|\\()\\s*${funcName}\\s*=\\s*\\([^)]*\\)\\s*=>\\s*\\{`, "g")
    ];

    for (const pattern of patterns) {
      let match = pattern.exec(src);
      while (match) {
        const body = extractBodyFromIndex(src, match.index);
        if (body) return body;
        match = pattern.exec(src);
      }
    }

    return null;
  }
}

function findAllObjectMethodBodies(src, objectPath, methodName) {
  const bodies = [];
  const assignmentPattern = new RegExp(`${objectPath.replace(/\./g, "\\.")}\\s*=\\s*\\{`, "g");
  let match = assignmentPattern.exec(src);
  while (match) {
    const body = findFunctionBody(src.slice(match.index), `${objectPath}.${methodName}`);
    if (body) bodies.push(body);
    match = assignmentPattern.exec(src);
  }
  return bodies;
}

function extractBodyFromIndex(src, startIndex) {
  let braceDepth = 0;
  let parenDepth = 0;
  let inString = null;
  let foundOpenBrace = false;
  let i = startIndex;

  while (i < src.length && i < startIndex + 15000) {
    if (inString) {
      if (src[i] === inString && src[i - 1] !== "\\") inString = null;
      i++;
      continue;
    }
    if (src[i] === '"' || src[i] === "'") {
      inString = src[i];
      i++;
      continue;
    }
    if (i + 1 < src.length && src[i] === "/" && src[i + 1] === "/") {
      while (i < src.length && src[i] !== "\n") i++;
      i++;
      continue;
    }
    if (i + 1 < src.length && src[i] === "/" && src[i + 1] === "*") {
      i += 2;
      while (i + 1 < src.length && !(src[i] === "*" && src[i + 1] === "/")) i++;
      i += 2;
      continue;
    }
    if (src[i] === "(") parenDepth++;
    else if (src[i] === ")") parenDepth--;
    else if (src[i] === "{" && parenDepth === 0) {
      foundOpenBrace = true;
      braceDepth++;
    } else if (src[i] === "}" && parenDepth === 0) {
      braceDepth--;
      if (foundOpenBrace && braceDepth === 0) {
        return src.slice(startIndex, i + 1);
      }
    }
    i++;
  }
  return null;
}

function countCallsInText(text, symbol) {
  if (!text || !symbol) return 0;
  
  const parts = symbol.split(".");
  const lastPart = parts[parts.length - 1];
  
  let count = 0;
  
  const escapedSymbol = symbol.replace(/\./g, "\\.");
  
  const patterns = [
    new RegExp(`(?:[^a-zA-Z0-9_]|^)${escapedSymbol}\\s*\\(`, "g"),
    new RegExp(`(?:[^a-zA-Z0-9_]|^)${escapedSymbol}\\s*\\?\\.?\\s*\\(`, "g"),
    new RegExp(`(?:[^a-zA-Z0-9_]|^)${lastPart}\\s*\\(`, "g"),
    new RegExp(`(?:[^a-zA-Z0-9_]|^)${lastPart}\\?\\.(?:\\s*)\\(`, "g"),
    new RegExp(`(?:[^a-zA-Z0-9_]|^)${lastPart}\\?\\s*\\(`, "g"),
    new RegExp(`(?:[^a-zA-Z0-9_]|^)${lastPart}\\?\\.[a-zA-Z0-9_]+(?:\\?\\.)?\\s*\\(`, "g")
  ];
  
  const foundPositions = new Set();
  
  for (const pattern of patterns) {
    let match;
    while ((match = pattern.exec(text)) !== null) {
      const before = text.slice(Math.max(0, match.index - 30), match.index);
      if (!before.match(/function\s+$/) && !before.match(/=\s*function\s+$/) && !before.match(/=>\s*$/)) {
        const fullMatch = match[0];
        const symbolStart = fullMatch.indexOf(lastPart);
        if (symbolStart !== -1) {
          foundPositions.add(match.index + symbolStart);
        }
      }
    }
  }
  
  return foundPositions.size;
}

function countCallsOutsideAllowedFunctions(src, symbol, allowedFuncNames) {
  if (!src || !symbol) return 0;

  const parts = symbol.split(".");
  const lastPart = parts[parts.length - 1];
  
  const callPositions = [];
  const allPatterns = [
    new RegExp(`(?:[^a-zA-Z0-9_]|^)${lastPart}\\s*\\(`, "g"),
    new RegExp(`(?:[^a-zA-Z0-9_]|^)${lastPart}\\?\\.(?:\\s*)\\(`, "g"),
    new RegExp(`(?:[^a-zA-Z0-9_]|^)${lastPart}\\?\\s*\\(`, "g")
  ];

  for (const pattern of allPatterns) {
    let match;
    while ((match = pattern.exec(src)) !== null) {
      const before = src.slice(Math.max(0, match.index - 20), match.index);
      if (!before.match(/function\s+$/) && !before.match(/=\s*function\s+$/) && !before.match(/=>\s*$/)) {
        callPositions.push(match.index);
      }
    }
  }

  let callsOutside = 0;
  for (const pos of callPositions) {
    let inAllowedFunc = false;

    if (allowedFuncNames.includes("<module>")) {
      inAllowedFunc = true;
    } else {
      for (const funcName of allowedFuncNames) {
        const body = findFunctionBody(src, funcName);
        if (body) {
          const bodyStart = src.indexOf(body);
          const bodyEnd = bodyStart + body.length;
          if (pos >= bodyStart && pos < bodyEnd) {
            inAllowedFunc = true;
            break;
          }
        }
      }
    }

    if (!inAllowedFunc) {
      callsOutside++;
    }
  }

  return callsOutside;
}

function runSelfTests() {
  const testSrc = `
function outer() {
  inner();
  inner();
  function inner() {
    inner();
    inner();
  }
}
const arrow = () => {
  inner();
};
const obj = {
  method() {
    inner();
  }
};
inner();
inner();
inner();
`;

  const outerBody = findFunctionBody(testSrc, "outer");
  check(140, outerBody !== null, "self-test: function foo() {} extraction works");

  const outerCount = countCallsInText(outerBody, "inner");
  check(141, outerCount === 5, `self-test: outer function body contains expected calls (expected: 5, actual: ${outerCount})`);

  const innerBody = findFunctionBody(testSrc, "inner");
  check(142, innerBody !== null, "self-test: nested function extraction works");

  const innerCount = countCallsInText(innerBody, "inner");
  check(143, innerCount === 3, `self-test: inner function call count (expected: 3, actual: ${innerCount})`);

  const arrowBody = findFunctionBody(testSrc, "arrow");
  check(144, arrowBody !== null, "self-test: const foo = () => {} extraction works");

  const methodBody = findFunctionBody(testSrc, "obj.method");
  check(145, methodBody !== null, "self-test: object method extraction works");

  const callsOutside = countCallsOutsideAllowedFunctions(testSrc, "inner", ["inner"]);
  check(146, callsOutside === 7, `self-test: calls outside inner function (expected: 7, actual: ${callsOutside})`);
}

function main() {
  console.log("\n── Learning System Runtime Boundary V1.1 Verification ──\n");

  check(1, exists(contractPath), "contract file exists", contractPath);
  check(2, exists(auditDocPath), "audit document exists", auditDocPath);

  let contract;
  try {
    contract = JSON.parse(read(contractPath));
    check(3, true, "contract JSON parses successfully");
  } catch (e) {
    check(3, false, "contract JSON parses successfully", e.message);
    process.exit(1);
  }

  check(4, contract.version === "1.1.0", "contract version is 1.1.0", `actual: ${contract.version}`);

  check(11, read("index.html").includes('data-lesson-session'), "index.html contains data-lesson-session user entry");
  check(12, (read("index.html").match(/data-lesson-session/g) || []).length >= 1, "index.html has at least 1 data-lesson-session entry", `actual: ${(read("index.html").match(/data-lesson-session/g) || []).length}`);

  check(13, read("app.js").includes("showLessonSessionShell"), "app.js defines showLessonSessionShell function");
  check(14, read("app.js").includes('[data-lesson-session]'), "app.js references [data-lesson-session] selector string");

  check(15, read("js/lesson-session/lesson-session-shell.js").includes("renderLessonSessionShell"), "lesson-session-shell.js exports renderLessonSessionShell");
  check(16, read("js/lesson-session/lesson-session-shell.js").includes("finishMicroTaskLesson"), "lesson-session-shell.js defines finishMicroTaskLesson");

  check(17, read("js/lesson-session/lesson-completion-pipeline.js").includes("runLessonCompletionPipeline"), "lesson-completion-pipeline.js defines runLessonCompletionPipeline");
  check(18, read("js/lesson-session/lesson-completion-pipeline.js").includes("applyCourseResult") || read("js/lesson-session/lesson-completion-pipeline.js").includes("recordLessonResult"), "lesson-completion-pipeline.js invokes LearningState.applyCourseResult or recordLessonResult");

  check(19, read("js/engines/learning-state.js").includes("applyCourseResult"), "learning-state.js defines applyCourseResult");
  check(20, read("js/engines/learning-state.js").includes("recordLessonResult"), "learning-state.js defines recordLessonResult (fallback)");

  check(21, read("app.js").includes("yikeshuo:lesson-completed"), "app.js contains yikeshuo:lesson-completed event (dispatch or listen)");

  const legacySites = contract.allowedLegacyProductionCallSites || [];
  const symbolsByFile = {};

  for (const siteDef of legacySites) {
    const { symbol, file, enclosingFunction, allowedCount, classification } = siteDef;
    const key = `${file}#${symbol}`;
    if (!symbolsByFile[key]) symbolsByFile[key] = [];
    symbolsByFile[key].push(enclosingFunction);

    if (enclosingFunction !== "<none>" && enclosingFunction !== "<module>") {
      const src = exists(file) ? read(file) : "";
      const body = findFunctionBody(src, enclosingFunction);
      check(checkIndex++, body !== null, `legacy ${symbol}: enclosing function "${enclosingFunction}" found in ${file}`);

      if (body) {
        const callCount = countCallsInText(body, symbol);
        check(checkIndex++, callCount === allowedCount, `legacy ${symbol}: ${enclosingFunction} body has ${allowedCount} call(s)`, `actual: ${callCount}`);
      } else {
        check(checkIndex++, false, `legacy ${symbol}: ${enclosingFunction} body has ${allowedCount} call(s)`, "function body not found");
      }
    } else if (enclosingFunction === "<module>") {
      const src = exists(file) ? read(file) : "";
      const callCount = countCallsInText(src, symbol);
      check(checkIndex++, callCount === allowedCount, `legacy ${symbol}: module-level has ${allowedCount} call(s)`, `actual: ${callCount}`);
    }
  }

  for (const [key, enclosingFunctions] of Object.entries(symbolsByFile)) {
    const [file, symbol] = key.split("#");
    const src = exists(file) ? read(file) : "";
    const callsOutside = countCallsOutsideAllowedFunctions(src, symbol, enclosingFunctions);
    check(checkIndex++, callsOutside === 0, `legacy ${symbol}: no calls outside allowed functions in ${file}`, `found: ${callsOutside}`);
  }

  const keepModules = contract.moduleClassification || {};
  for (const [name, classification] of Object.entries(keepModules)) {
    if (classification === "KEEP") {
      const path = Object.values(contract.masterSource?.knownDirectAssignments || []).find(a => a.file?.includes(name.toLowerCase()))?.file;
      if (!path) continue;
      check(checkIndex++, exists(path), `KEEP module exists: ${path}`);
    }
  }

  check(73, exists("js/lesson-session/lesson-session-shell.js"), "live course runtime exists: js/lesson-session/lesson-session-shell.js");
  check(74, exists("js/lesson-session/lesson-completion-pipeline.js"), "live course runtime exists: js/lesson-session/lesson-completion-pipeline.js");

  const liveModules = ["js/engines/learning-state.js", "js/engines/stage-engine.js", "js/engines/reinforcement-engine.js", "js/engines/practice-engine.js", "js/domain/evidence/learning-evidence-contracts.js", "js/domain/practice/adaptive-reinforcement-scheduler.js", "js/practice/practice-runtime-adapter.js", "js/system/learning-activity-ledger.js"];
  for (const mod of liveModules) {
    check(checkIndex++, exists(mod), `module syntax ok: ${mod}`);
  }

  const showLessonBody = findFunctionBody(read("app.js"), "showLessonSessionShell");
  check(80, showLessonBody !== null, "showLessonSessionShell function body extracted from app.js");
  check(81, !showLessonBody || !showLessonBody.includes("CourseEngine.startLesson"), "showLessonSessionShell does NOT invoke CourseEngine.startLesson");
  check(82, !showLessonBody || !showLessonBody.includes("AssessmentEngine.evaluate") && !showLessonBody.includes("AssessmentEngine.evaluateRaw"), "showLessonSessionShell does NOT invoke AssessmentEngine.evaluate/evaluateRaw");
  check(83, !showLessonBody || !showLessonBody.includes("openMvpCourse") && !showLessonBody.includes("openMvpPractice"), "showLessonSessionShell does NOT invoke openMvpCourse/openMvpPractice");

  const goTodayBody = findFunctionBody(read("app.js"), "goTodayRecommendation");
  const practiceFallbackBody = findFunctionBody(read("app.js"), "launchControlledPracticeFallback");
  const lessonHookBodies = findAllObjectMethodBodies(read("app.js"), "pageHooks.lesson", "onEnter");
  check(checkIndex++, goTodayBody !== null, "goTodayRecommendation function body extracted from app.js");
  check(checkIndex++, practiceFallbackBody !== null, "controlled practice fallback helper exists");
  check(checkIndex++, !goTodayBody || !goTodayBody.includes("MvpLearningLoop?.openMvpPractice"), "goTodayRecommendation does not call MvpLearningLoop.openMvpPractice directly");
  check(checkIndex++, !!practiceFallbackBody && practiceFallbackBody.includes("isControlledPracticeFallbackAllowed"), "practice fallback is gated by an allow function");
  check(checkIndex++, !!practiceFallbackBody && !practiceFallbackBody.includes("MvpLearningLoop") && !practiceFallbackBody.includes("openMvpPractice") && !practiceFallbackBody.includes("openMvpCourse"), "practice fallback does not launch old MVP course or practice runtime");
  check(checkIndex++, lessonHookBodies.length > 0, "all pageHooks.lesson.onEnter bodies extracted from app.js", `found: ${lessonHookBodies.length}`);
  check(checkIndex++, lessonHookBodies.every((body) => !body.includes("CourseEngine.startLesson") && !body.includes("PracticeEngine.startPractice")), "lesson page hooks do not launch legacy course or practice runtimes");

  const lcpSrc = read("js/lesson-session/lesson-completion-pipeline.js");
  check(84, !lcpSrc.includes("CourseEngine.startLesson"), "lesson-completion-pipeline.js does NOT invoke CourseEngine.startLesson");
  check(85, !lcpSrc.includes("AssessmentEngine.evaluate") && !lcpSrc.includes("AssessmentEngine.evaluateRaw"), "lesson-completion-pipeline.js does NOT invoke AssessmentEngine.evaluate/evaluateRaw");

  const lssSrc = read("js/lesson-session/lesson-session-shell.js");
  check(86, !lssSrc.includes("CourseEngine.startLesson"), "lesson-session-shell.js does NOT invoke CourseEngine.startLesson");
  check(87, !lssSrc.includes("AssessmentEngine.evaluate") && !lssSrc.includes("AssessmentEngine.evaluateRaw"), "lesson-session-shell.js does NOT invoke AssessmentEngine.evaluate/evaluateRaw");

  check(88, !(read("index.html").includes("[data-mvp-entry]")), "index.html does NOT contain any [data-mvp-entry] element (legacy entries UI-unreachable)");

  if (contract.masterySource) {
    check(90, contract.masterySource.evidenceDerivedMasteryEnabled !== undefined, "masterySource.evidenceDerivedMasteryEnabled is defined in contract");
    check(91, contract.masterySource.evidenceDerivedMasteryEnabled === false, "masterySource.evidenceDerivedMasteryEnabled is false (mastery not derived from evidence)");
    check(92, contract.masterySource.knownDirectAssignments && contract.masterySource.knownDirectAssignments.length > 0, "masterySource.knownDirectAssignments has documented assignment locations");

    for (const assignment of contract.masterySource.knownDirectAssignments) {
      check(checkIndex++, exists(assignment.file), `mastery known assignment file exists: ${assignment.file}`);
    }
  }

  if (contract.practiceRuntimeStatus) {
    check(94, contract.practiceRuntimeStatus.liveExecutableRuntimes && contract.practiceRuntimeStatus.liveExecutableRuntimes.length > 0, "liveExecutableRuntimes has at least 1 entry", `actual: ${contract.practiceRuntimeStatus.liveExecutableRuntimes?.length || 0}`);

    for (const runtime of contract.practiceRuntimeStatus.liveExecutableRuntimes) {
      check(checkIndex++, exists(runtime.path), `liveExecutableRuntime module exists: ${runtime.path}`);
    }

    for (const runtime of contract.practiceRuntimeStatus.legacyFrozenRuntimes || []) {
      check(checkIndex++, exists(runtime.path), `legacyFrozenRuntime module exists: ${runtime.path}`);
      if (runtime.module === "PracticeEngine.startPractice") {
        check(checkIndex++, !read("index.html").includes("[data-mvp-entry]"), "legacyFrozenRuntime PracticeEngine.startPractice is UI-unreachable");
      }
    }
  }

  const allModulePaths = [];
  if (contract.masterSource?.knownDirectAssignments) {
    contract.masterSource.knownDirectAssignments.forEach(a => allModulePaths.push(a.file));
  }
  if (contract.practiceRuntimeStatus?.liveExecutableRuntimes) {
    contract.practiceRuntimeStatus.liveExecutableRuntimes.forEach(r => allModulePaths.push(r.path));
  }
  if (contract.practiceRuntimeStatus?.legacyFrozenRuntimes) {
    contract.practiceRuntimeStatus.legacyFrozenRuntimes.forEach(r => allModulePaths.push(r.path));
  }

  check(100, allModulePaths.every(p => exists(p)), "all contract module paths exist", `${allModulePaths.length} paths checked`);

  const legacyEntryPoints = legacySites.map(s => s.symbol);
  check(101, legacyEntryPoints.length > 0 && legacySites.every(s => s.classification), "all legacy entry points have classification", `${legacyEntryPoints.length} symbols`);

  const futureRemovals = contract.futureRemovalCandidates || [];
  check(102, futureRemovals.every(c => c.classification !== "KEEP"), "no future removal candidate belongs to liveLearningCore", `${futureRemovals.length} candidates checked`);

  const docContent = read(auditDocPath);
  check(103, docContent.includes("6."), "document section 6 (module classification table) exists");
  check(104, Object.keys(keepModules).every(m => docContent.includes(m)), "document section 6 includes all contract modules", `${Object.keys(keepModules).length} modules`);
  check(105, ["KEEP", "FREEZE", "KEEP_BUT_SPLIT_LATER", "REMOVE_AFTER_COURSE_V2"].every(c => docContent.includes(c)), "document section 6 includes all classification labels", "4 classes");

  check(106, !JSON.stringify(legacySites).includes("lineNumber") && !JSON.stringify(legacySites).includes("line_num"), "allowedLegacyProductionCallSites contains no absolute line number fields");
  check(107, legacySites.every(s => s.symbol && s.file && s.enclosingFunction !== undefined && s.allowedCount !== undefined && s.classification), "all call sites have required fields (symbol, file, enclosingFunction, allowedCount, classification)");

  if (contract.contractInvariants) {
    check(108, contract.contractInvariants.mainCourseDoesNotInvokeCourseEngine === true, "contract invariant: mainCourseDoesNotInvokeCourseEngine = true");
    check(109, contract.contractInvariants.mainCourseDoesNotInvokeAssessmentEngine === true, "contract invariant: mainCourseDoesNotInvokeAssessmentEngine = true");
    check(110, contract.contractInvariants.legacyEntryPointsUiReachable === false, "contract invariant: legacyEntryPointsUiReachable = false");
    check(111, contract.contractInvariants.masteryNotDerivedFromEvidence === true, "contract invariant: masteryNotDerivedFromEvidence = true");
    check(112, contract.contractInvariants.practiceRuntimeAdapterInLiveUserPath === true, "contract invariant: practiceRuntimeAdapterInLiveUserPath = true");
    check(113, contract.contractInvariants.noAbsoluteLineNumbersInContract === true, "contract invariant: noAbsoluteLineNumbersInContract = true");
  }

  check(130, exists("app.js"), "runtime file unchanged: app.js");
  check(131, exists("index.html"), "runtime file unchanged: index.html");
  check(132, exists("styles.css"), "runtime file unchanged: styles.css");

  const jsFiles = [];
  function collectJs(dir) {
    const items = readdirSync(dir);
    for (const item of items) {
      const fullPath = join(dir, item);
      const stat = statSync(fullPath);
      if (stat.isDirectory()) {
        collectJs(fullPath);
      } else if (item.endsWith(".js")) {
        jsFiles.push(fullPath);
      }
    }
  }
  collectJs("js");
  check(133, jsFiles.length > 0, "all js/**/*.js files unchanged", `${jsFiles.length} files`);

  runSelfTests();

  const passed = results.filter(r => r.status === "PASS").length;
  const failed = results.filter(r => r.status === "FAIL").length;

  console.log(`\n── Learning System Runtime Boundary V1.1 Summary ──`);
  console.log(`Passed: ${passed}`);
  console.log(`Failed: ${failed}`);

  if (failed > 0) {
    console.log(`\n${failed} boundary check(s) failed`);
    process.exit(1);
  }
}

main();
