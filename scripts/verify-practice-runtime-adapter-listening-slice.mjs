import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { execFileSync, spawnSync } from "node:child_process";
import { createRequire } from "node:module";

const root = process.cwd();
const require = createRequire(import.meta.url);
const passed = [];
const failed = [];

function check(id, condition, label) {
  const line = `[${condition ? "PASS" : "FAIL"}] ${id}. ${label}`;
  (condition ? passed : failed).push(line);
  if (!condition) console.log(line);
}

function read(rel) {
  return fs.readFileSync(path.join(root, rel), "utf8");
}

function requireFresh(rel) {
  const full = path.join(root, rel);
  delete require.cache[require.resolve(full)];
  return require(full);
}

function clone(value) {
  return value == null ? value : JSON.parse(JSON.stringify(value));
}

function unchanged(rel) {
  return spawnSync("git", ["diff", "--quiet", "HEAD", "--", rel], { cwd: root }).status === 0;
}

function onlyAddsPathTitle(rel) {
  const diff = spawnSync("git", ["diff", "--unified=0", "HEAD", "--", rel], { cwd: root, encoding: "utf8" }).stdout || "";
  const changedLines = diff.split(/\r?\n/)
    .filter((line) => /^[+-]/.test(line) && !line.startsWith("+++") && !line.startsWith("---"));
  const normalize = (line) => line
    .slice(1)
    .replace(/,\s*pathTitle:\s*"[^"]+"/g, "")
    .replace(/\s*pathTitle:\s*"[^"]+",?\s*/g, "")
    .replace(/,\s*shortTitle:\s*"[^"]+"/g, "")
    .replace(/\s*shortTitle:\s*"[^"]+",?\s*/g, "")
    .replace(/,\s*shortDescription:\s*"[^"]+"/g, "")
    .replace(/\s*shortDescription:\s*"[^"]+",?\s*/g, "")
    .trim();
  const removed = changedLines.filter((line) => line.startsWith("-")).map(normalize).filter(Boolean);
  const added = changedLines.filter((line) => line.startsWith("+")).map(normalize).filter(Boolean);
  return changedLines.length > 0 && JSON.stringify(removed) === JSON.stringify(added);
}

function onlyAddsStageChallengePathTitle(rel) {
  const diff = spawnSync("git", ["diff", "--unified=0", "HEAD", "--", rel], { cwd: root, encoding: "utf8" }).stdout || "";
  const changedLines = diff.split(/\r?\n/)
    .filter((line) => /^[+-]/.test(line) && !line.startsWith("+++") && !line.startsWith("---"));
  if (changedLines.length === 0) return false;
  /* 归一化：把旧拼接和新函数调用互相归一化，使替换对在 normalize 后相同 */
  const normalize = (line) => line
    .slice(1)
    .replace(/stageId \+ " 阶段挑战"/g, "__STAGE_CHALLENGE_TITLE__")
    .replace(/getStageChallengePathTitle\(stageId\)/g, "__STAGE_CHALLENGE_TITLE__")
    .trim();
  const removed = changedLines.filter((line) => line.startsWith("-")).map(normalize).filter(Boolean);
  const added = changedLines.filter((line) => line.startsWith("+")).map(normalize).filter(Boolean);
  /* 允许两类变更：
   * 1. 替换对：旧拼接 ↔ 新函数调用（normalize 后相同）
   * 2. 纯新增：映射表、函数定义、导出 */
  const allowedPureAdditions = [
    /^\/\* ── 阶段挑战节点用户可见标题的唯一来源 ──$/,
    /^\* 内部 stageId 保持原值（Pre-A1、A1 等），仅控制学习路径节点的用户可见标题。$/,
    /^\* 不影响其他页面的正式等级名称显示。$/,
    /^\* 当前已有阶段：Pre-A1。其他 stageId 走 fallback。 \*\/$/,
    /^var STAGE_CHALLENGE_PATH_TITLE_BY_STAGE = \{$/,
    /^"Pre-A1": "A1挑战"$/,
    /^\};$/,
    /^function getStageChallengePathTitle\(stageId\) \{$/,
    /^var key = typeof stageId === "string" && stageId \? stageId : "Pre-A1";$/,
    /^return STAGE_CHALLENGE_PATH_TITLE_BY_STAGE\[key\] \|\| \(key \+ "挑战"\);$/,
    /^\}$/,
    /^getStageChallengePathTitle: getStageChallengePathTitle,$/
  ];
  /* 检查每个 + 行：要么是替换对的新行（与前一 - 行 normalize 后相同），要么是纯新增白名单 */
  for (let i = 0; i < changedLines.length; i += 1) {
    const line = changedLines[i];
    if (line.startsWith("+")) {
      const text = line.slice(1).trim();
      if (!text) continue;
      const normalized = normalize(line);
      const prevRemoved = i > 0 && changedLines[i - 1].startsWith("-") ? normalize(changedLines[i - 1]) : null;
      const isReplacement = prevRemoved !== null && prevRemoved === normalized;
      const isPureAddition = allowedPureAdditions.some((pattern) => pattern.test(text));
      if (!isReplacement && !isPureAddition) return false;
    } else {
      const text = line.slice(1).trim();
      if (!text) continue;
      const normalized = normalize(line);
      const nextAdded = i + 1 < changedLines.length && changedLines[i + 1].startsWith("+") ? normalize(changedLines[i + 1]) : null;
      const isReplacement = nextAdded !== null && nextAdded === normalized;
      if (!isReplacement) return false;
    }
  }
  return true;
}

function onlyAddsHintPolicyValidation(rel) {
  const diff = spawnSync("git", ["diff", "--unified=0", "HEAD", "--", rel], { cwd: root, encoding: "utf8" }).stdout || "";
  const changedLines = diff.split(/\r?\n/)
    .filter((line) => /^[+-]/.test(line) && !line.startsWith("+++") && !line.startsWith("---"));
  const allowedAdditions = [
    /^var VALID_HINT_POLICIES = \["none", "single", "progressive"\];$/,
    /^function validateHintPolicyOverride\(task\) \{$/,
    /^var errors = \[\];$/,
    /^if \(!task \|\| !task\.hintPolicyOverride\) return \{ ok: true, valid: true, errors: errors \};$/,
    /^if \(VALID_HINT_POLICIES\.indexOf\(task\.hintPolicyOverride\) < 0\) \{$/,
    /^errors\.push\("task " \+ \(task\.id \|\| task\.taskId \|\| "unknown"\) \+ " has invalid hintPolicyOverride"\);$/,
    /^if \(task\.hintPolicyOverride === "none" && \(task\.hintText \|\| task\.hints \|\| task\.hintLevels\)\) \{$/,
    /^errors\.push\("task " \+ \(task\.id \|\| task\.taskId \|\| "unknown"\) \+ " cannot define hint content when hintPolicyOverride is none"\);$/,
    /^return \{ ok: errors\.length === 0, valid: errors\.length === 0, errors: errors \};$/,
    /^\}$/,
    /^var hintPolicyValidation = validateHintPolicyOverride\(task\);$/,
    /^if \(!hintPolicyValidation\.ok\) errors\.push\.apply\(errors, hintPolicyValidation\.errors\);$/,
    /^validateHintPolicyOverride: validateHintPolicyOverride,$/
    ,
    /^function validateLessonShortTitle\(lesson\) \{$/,
    /^if \(!lesson \|\| lesson\.shortTitle == null\) return \{ ok: true, valid: true, errors: errors \};$/,
    /^if \(typeof lesson\.shortTitle !== "string"\) \{$/,
    /^errors\.push\("lesson " \+ \(lesson\.id \|\| lesson\.lessonId \|\| "unknown"\) \+ " shortTitle must be a string"\);$/,
    /^var trimmed = lesson\.shortTitle\.trim\(\);$/,
    /^if \(!trimmed\) errors\.push\("lesson " \+ \(lesson\.id \|\| lesson\.lessonId \|\| "unknown"\) \+ " shortTitle cannot be blank"\);$/,
    /^if \(trimmed\.length > 8\) errors\.push\("lesson " \+ \(lesson\.id \|\| lesson\.lessonId \|\| "unknown"\) \+ " shortTitle should be 8 characters or fewer"\);$/,
    /^return \{ ok: false, valid: false, errors: errors \};$/,
    /^if \(\/\[:：\]\/\.test\(trimmed\)\) errors\.push\("lesson " \+ \(lesson\.id \|\| lesson\.lessonId \|\| "unknown"\) \+ " shortTitle cannot contain a colon prefix"\);$/,
    /^if \(\/第\\s\*\\d\+\\s\*课\|咖啡店\\s\*\\d\+\/i\.test\(trimmed\)\) errors\.push\("lesson " \+ \(lesson\.id \|\| lesson\.lessonId \|\| "unknown"\) \+ " shortTitle cannot contain management sequence text"\);$/,
    /^var shortTitleValidation = validateLessonShortTitle\(lesson\);$/,
    /^if \(!shortTitleValidation\.ok\) errors\.push\.apply\(errors, shortTitleValidation\.errors\);$/,
    /^validateLessonShortTitle: validateLessonShortTitle,$/,
    /^function validateLessonShortDescription\(lesson\) \{$/,
    /^if \(!lesson \|\| lesson\.shortDescription == null\) return \{ ok: true, valid: true, errors: errors \};$/,
    /^var lessonId = lesson\.id \|\| lesson\.lessonId \|\| "unknown";$/,
    /^if \(typeof lesson\.shortDescription !== "string"\) \{$/,
    /^errors\.push\("lesson " \+ lessonId \+ " shortDescription must be a string"\);$/,
    /^var trimmed = lesson\.shortDescription\.trim\(\);$/,
    /^if \(!trimmed\) errors\.push\("lesson " \+ lessonId \+ " shortDescription cannot be blank"\);$/,
    /^if \(\/\[\\r\\n\]\/\.test\(trimmed\)\) errors\.push\("lesson " \+ lessonId \+ " shortDescription cannot contain line breaks"\);$/,
    /^if \(Array\.from\(trimmed\)\.length > 8\) errors\.push\("lesson " \+ lessonId \+ " shortDescription should be 8 visible characters or fewer"\);$/,
    /^if \(\/\[。。，，,:：；;！!？\?\]\/\.test\(trimmed\)\) errors\.push\("lesson " \+ lessonId \+ " shortDescription cannot contain punctuation"\);$/,
    /^if \(\/第\\s\*\\d\+\\s\*课\|咖啡店\\s\*\\d\+\/i\.test\(trimmed\)\) errors\.push\("lesson " \+ lessonId \+ " shortDescription cannot contain management sequence text"\);$/,
    /^if \(\/建立稳定节奏\|提升核心能力\|掌握核心能力\/\.test\(trimmed\)\) errors\.push\("lesson " \+ lessonId \+ " shortDescription must be a concrete learning outcome"\);$/,
    /^var shortDescriptionValidation = validateLessonShortDescription\(lesson\);$/,
    /^if \(!shortDescriptionValidation\.ok\) errors\.push\.apply\(errors, shortDescriptionValidation\.errors\);$/,
    /^validateLessonShortDescription: validateLessonShortDescription,$/
  ];
  return changedLines.length > 0 && changedLines.every((line) => {
    if (line.startsWith("-")) return false;
    const text = line.slice(1).trim();
    if (!text) return true;
    return allowedAdditions.some((pattern) => pattern.test(text));
  });
}

function runCheck(rel) {
  try {
    execFileSync(process.execPath, ["--check", rel], { cwd: root, stdio: "pipe" });
    return true;
  } catch {
    return false;
  }
}

const adapterMod = requireFresh("js/practice/practice-runtime-adapter.js");
const uiMod = requireFresh("js/practice/listening-practice-vertical-slice.js");
const modalityContracts = requireFresh("js/domain/practice/practice-modality-contracts.js");
const evidenceContractsModule = requireFresh("js/domain/evidence/learning-evidence-contracts.js");
const evidenceContracts = evidenceContractsModule.createLearningEvidenceContracts({ practiceModalityContracts: modalityContracts });
const registry = requireFresh("js/domain/practice/practice-resource-registry.js");
const materializer = requireFresh("js/domain/practice/candidate-materializer.js");
const sessionGenerator = requireFresh("js/domain/practice/practice-session-generator.js");
const stateMachine = requireFresh("js/domain/practice/reinforcement-reassessment-state-machine.js");
const schedulerMod = requireFresh("js/domain/practice/adaptive-reinforcement-scheduler.js");
const adaptiveScheduler = schedulerMod.createAdaptiveReinforcementScheduler({ stateMachine, learningEvidenceContracts: evidenceContracts, practiceModalityContracts: modalityContracts });
const adapterSrc = read("js/practice/practice-runtime-adapter.js");
const uiSrc = read("js/practice/listening-practice-vertical-slice.js");
const indexSrc = read("index.html");

const baseCandidate = {
  id: "cand-learning_event-microtask_skill-listen_wrong:pre-a1-001-listen_comprehension:pre-a1-001",
  sourceType: "learning_event",
  sourceId: "listen_wrong:pre-a1-001",
  targetType: "microtask_skill",
  targetId: "listen_comprehension:pre-a1-001",
  lessonId: "pre-a1-001",
  priority: 70,
  reason: "recent_wrong",
  suggestedSurface: "practice"
};

const baseEvidence = {
  id: "source-evidence-1",
  type: "listen_choice_wrong",
  timestamp: "2026-07-14T01:00:00.000Z",
  source: "lesson_session",
  lessonId: "pre-a1-001",
  taskId: "listen-choice-2",
  taskType: "listen_choice",
  targetText: "I'd like a coffee, please.",
  knowledgePointIds: ["kp-pre-a1-001-listening-variants"],
  suggestedPracticeType: "listening",
  result: {
    selected: "I'd like an iced coffee, please.",
    correct: "I'd like a coffee, please.",
    isCorrect: false,
    score: 0,
    outcome: "wrong",
    completed: false,
    targetText: "I'd like a coffee, please."
  }
};

function makeHarness(overrides = {}) {
  const evidenceEvents = clone(overrides.evidenceEvents || [baseEvidence]);
  const candidates = clone(overrides.candidates || [baseCandidate]);
  const activeWeaknesses = overrides.activeWeaknesses === undefined ? [{
    type: "listening",
    source: "lesson_listen_choice_wrong",
    relatedLessonId: "pre-a1-001",
    relatedChunkId: "listening:pre-a1-001:listen-choice-2",
    taskId: "listen-choice-2",
    knowledgePointId: "kp-pre-a1-001-listening-variants",
    knowledgePointIds: ["kp-pre-a1-001-listening-variants"],
    status: "active",
    updatedAt: "2026-07-14T01:00:00.000Z"
  }] : clone(overrides.activeWeaknesses);
  const written = [];
  const calls = {
    completeRescuePack: 0,
    resolveWeakChunk: 0,
    removeWeakChunk: 0,
    resolveTask: 0,
    evaluate: 0
  };
  const learningState = overrides.learningState || {
    getLearningState() {
      return clone({ learningEvidenceEvents: evidenceEvents, weaknesses: activeWeaknesses, weaknessResolutionHistory: [] });
    },
    getLearningEvidenceEvents() {
      return clone(evidenceEvents);
    },
    getLearningEvidenceEventsForLesson(lessonId) {
      return clone(evidenceEvents.filter((event) => event.lessonId === lessonId));
    },
    recordLearningEvidenceEvent(event) {
      if (overrides.writerThrows) throw new Error("writer failed");
      if (overrides.writerReturnsNull) return null;
      written.push(clone(event));
      return clone(event);
    },
    resolveListeningWeaknessAfterReassessment() {
      return overrides.resolutionResult || { resolved: true, reason: "resolved" };
    },
    resolveVocabularyWeaknessAfterReassessment() {
      return overrides.resolutionResult || { resolved: true, reason: "resolved" };
    },
    getWeaknessResolutionHistory() {
      return [];
    },
    completeRescuePack() { calls.completeRescuePack += 1; },
    resolveWeakChunk() { calls.resolveWeakChunk += 1; },
    removeWeakChunk() { calls.removeWeakChunk += 1; }
  };
  const reinforcementEngine = overrides.reinforcementEngine || {
    getMemorySchedule() {
      return { candidates: clone(candidates), summary: { totalCandidates: candidates.length } };
    },
    resolveTask() { calls.resolveTask += 1; }
  };
  const wrappedGenerator = overrides.practiceSessionGenerator || Object.assign({}, sessionGenerator, {
    evaluatePracticeTaskResponse(session, taskId, response) {
      calls.evaluate += 1;
      return sessionGenerator.evaluatePracticeTaskResponse(session, taskId, response);
    }
  });
  const adapter = adapterMod.createPracticeRuntimeAdapter({
    learningState,
    reinforcementEngine,
    courseContentDomain: {},
    practiceResourceRegistry: overrides.practiceResourceRegistry || registry,
    practiceModalityContracts: modalityContracts,
    learningEvidenceContracts: evidenceContracts,
    candidateMaterializer: overrides.candidateMaterializer || materializer,
    practiceSessionGenerator: wrappedGenerator,
    reinforcementReassessmentStateMachine: overrides.reinforcementReassessmentStateMachine || stateMachine,
    adaptiveReinforcementScheduler: overrides.adaptiveReinforcementScheduler || adaptiveScheduler,
    nowProvider: overrides.nowProvider || (() => "2026-07-14T02:00:00.000Z"),
    timezoneOffsetProvider: overrides.timezoneOffsetProvider || (() => 0),
    sessionIdProvider: overrides.sessionIdProvider || (() => "runtime-session-001")
  });
  return { adapter, written, calls, evidenceEvents, candidates };
}

function startAndPlay(harness) {
  const started = harness.adapter.startListeningPractice();
  const task = harness.adapter.getRuntimeState().session.tasks[0];
  const played = harness.adapter.markPlaybackCompleted({ sessionId: "runtime-session-001", taskId: task.taskId });
  return { started, task, played };
}

function wrongOption(task) {
  return task.options.find((option) => option !== task.correctAnswer);
}

function correctOption(task) {
  return task.correctAnswer;
}

function makeFakeHost() {
  return {
    hidden: true,
    innerHTML: "",
    dataset: {},
    listeners: {},
    addEventListener(type, handler) { this.listeners[type] = handler; },
    querySelector() { return null; }
  };
}

function makeFakeDocument(host) {
  return {
    head: { appended: [], appendChild(el) { this.appended.push(el); } },
    getElementById(id) {
      if (id === "adaptiveListeningPracticeHost") return host;
      return null;
    },
    createElement(tag) {
      return { tagName: tag.toUpperCase(), id: "", textContent: "", dataset: {}, appendChild() {} };
    },
    querySelector() { return null; },
    addEventListener() {}
  };
}

check(1, !!adapterMod && typeof adapterMod.createPracticeRuntimeAdapter === "function", "Adapter Node loads");
check(2, !!uiMod && typeof uiMod.createListeningPracticeVerticalSlice === "function", "UI Controller Node loads without window");
check(3, runCheck("js/practice/practice-runtime-adapter.js") && runCheck("js/practice/listening-practice-vertical-slice.js"), "new runtime files pass node --check");

const adapterSandbox = { window: {}, console, JSON, Object, Array, Set, Error, Number, String, Date, encodeURIComponent };
vm.createContext(adapterSandbox);
vm.runInContext(adapterSrc, adapterSandbox);
const uiSandbox = { window: { document: { readyState: "loading", addEventListener() {} } }, console, JSON, Object, Array, Set, Error, Number, String, Promise, encodeURIComponent, decodeURIComponent, setTimeout };
vm.createContext(uiSandbox);
vm.runInContext(uiSrc, uiSandbox);
check(4, !!adapterSandbox.window.PracticeRuntimeAdapter && !!uiSandbox.window.ListeningPracticeVerticalSlice, "window exports exist");

function initFails(config, code) {
  try {
    adapterMod.createPracticeRuntimeAdapter(config);
    return false;
  } catch (error) {
    return error && error.code === code;
  }
}

const validDeps = {
  learningState: {
    getLearningState() { return {}; },
    getLearningEvidenceEvents() { return []; },
    recordLearningEvidenceEvent() { return {}; },
    resolveListeningWeaknessAfterReassessment() { return { resolved: true }; },
    resolveVocabularyWeaknessAfterReassessment() { return { resolved: true }; },
    getWeaknessResolutionHistory() { return []; }
  },
  reinforcementEngine: { getMemorySchedule() { return { candidates: [] }; } },
  practiceResourceRegistry: registry,
  practiceModalityContracts: modalityContracts,
  learningEvidenceContracts: evidenceContracts,
  candidateMaterializer: materializer,
  practiceSessionGenerator: sessionGenerator,
  reinforcementReassessmentStateMachine: stateMachine,
  adaptiveReinforcementScheduler: adaptiveScheduler,
  nowProvider: () => "2026-07-14T02:00:00.000Z",
  timezoneOffsetProvider: () => 0,
  sessionIdProvider: () => "s"
};
check(5, initFails({ ...validDeps, learningState: null }, "practice_runtime_learning_state_missing"), "LearningState missing fails");
check(6, initFails({ ...validDeps, reinforcementEngine: null }, "practice_runtime_reinforcement_engine_missing"), "ReinforcementEngine missing fails");
check(7, initFails({ ...validDeps, candidateMaterializer: null }, "practice_runtime_materializer_missing"), "Materializer missing fails");
check(8, initFails({ ...validDeps, practiceSessionGenerator: null }, "practice_runtime_session_generator_missing"), "SessionGenerator missing fails");
check(9, initFails({ ...validDeps, practiceResourceRegistry: null }, "practice_runtime_registry_missing"), "Registry missing fails");
check(10, initFails({ ...validDeps, nowProvider: null }, "practice_runtime_clock_missing") && initFails({ ...validDeps, sessionIdProvider: null }, "practice_runtime_session_id_provider_missing"), "clock and sessionId providers are required");

const availableHarness = makeHarness();
const opportunity = availableHarness.adapter.inspectListeningOpportunity();
check(11, opportunity.available === true && opportunity.reason === "eligible_listening_wrong_evidence", "real listening recent_wrong candidate is recognized");
check(12, makeHarness({ candidates: [{ ...baseCandidate, sourceId: "other", targetId: "other" }] }).adapter.inspectListeningOpportunity().reason === "no_listening_wrong_candidate", "ordinary learning_event is not recognized");
check(13, makeHarness({ candidates: [{ ...baseCandidate, reason: "due_review" }] }).adapter.inspectListeningOpportunity().reason === "no_listening_wrong_candidate", "due_review is not recognized");
check(14, makeHarness({ candidates: [{ ...baseCandidate, sourceId: "speech_missing:pre-a1-001", targetType: "expression", targetId: "speaking:pre-a1-001" }] }).adapter.inspectListeningOpportunity().reason === "no_listening_wrong_candidate", "speech_missing is not recognized");
check(15, makeHarness({ candidates: [{ ...baseCandidate, sourceType: "expression" }] }).adapter.inspectListeningOpportunity().reason === "no_listening_wrong_candidate", "expression candidate is not recognized");
check(16, makeHarness({ candidates: [{ ...baseCandidate, sourceType: "lesson" }] }).adapter.inspectListeningOpportunity().reason === "no_listening_wrong_candidate", "lesson candidate is not recognized");
check(17, makeHarness({ candidates: [{ ...baseCandidate, sourceType: "review_hook" }] }).adapter.inspectListeningOpportunity().reason === "no_listening_wrong_candidate", "review_hook is not recognized");
check(18, makeHarness({ candidates: [] }).adapter.inspectListeningOpportunity().reason === "no_listening_wrong_candidate", "no candidate returns unavailable");
check(19, makeHarness({ evidenceEvents: [] }).adapter.inspectListeningOpportunity().reason === "no_matching_evidence_event", "no evidence returns unavailable");
check(20, makeHarness({ evidenceEvents: [{ ...baseEvidence, knowledgePointIds: [] }] }).adapter.inspectListeningOpportunity().reason === "evidence_missing_knowledge_point", "evidence without knowledgePointIds returns unavailable");
check(21, makeHarness({ practiceResourceRegistry: { ...registry, getReinforcementResources() { return []; } } }).adapter.inspectListeningOpportunity().reason === "no_registered_listening_resource", "registry with no resource returns unavailable");

const multiEvidence = [
  { ...baseEvidence, id: "invalid-latest", timestamp: "not-a-date", taskId: "listen-choice-3" },
  { ...baseEvidence, id: "old", timestamp: "2026-07-14T00:00:00.000Z", taskId: "listen-choice-2" },
  { ...baseEvidence, id: "new", timestamp: "2026-07-14T03:00:00.000Z", taskId: "listen-choice-2" }
];
const multiOpp = makeHarness({ evidenceEvents: multiEvidence, nowProvider: () => "2026-07-14T04:00:00.000Z" }).adapter.inspectListeningOpportunity();
check(22, multiOpp.sourceEvidenceEvent.id === "new", "multiple events choose latest valid event");
check(23, multiOpp.sourceEvidenceEvent.id !== "invalid-latest", "invalid timestamp does not sort first");
check(24, makeHarness({ evidenceEvents: [] }).adapter.inspectListeningOpportunity().reason !== "eligible_listening_wrong_evidence", "adapter does not infer KP from listen_comprehension string");
const originalCandidateJson = JSON.stringify(availableHarness.candidates[0]);
const originalEvidenceJson = JSON.stringify(availableHarness.evidenceEvents[0]);
availableHarness.adapter.inspectListeningOpportunity();
check(25, JSON.stringify(availableHarness.candidates[0]) === originalCandidateJson, "original candidate is not modified");
check(26, JSON.stringify(availableHarness.evidenceEvents[0]) === originalEvidenceJson, "original evidence is not modified");

const hStart = makeHarness();
const startResult = hStart.adapter.startListeningPractice();
const runtimeState = hStart.adapter.getRuntimeState();
check(27, runtimeState.enrichedCandidate.purpose === "reinforcement", "enriched candidate purpose is reinforcement");
check(28, runtimeState.enrichedCandidate.knowledgePointIds[0] === baseEvidence.knowledgePointIds[0], "knowledgePointIds come from evidence");
check(29, Object.keys(runtimeState.enrichedCandidate.metadata).sort().join("|") === "runtimeAdapterVersion|sourceEvidenceEventId|sourceEvidenceTaskId|weaknessKey", "metadata is limited");
check(30, !JSON.stringify(runtimeState.enrichedCandidate).includes("learningEvidenceEvents"), "does not copy full LearningState");
check(31, startResult.started === true && runtimeState.materialization.materialized === true, "Materializer succeeds");
check(32, runtimeState.materialization.purpose === "reinforcement" && runtimeState.materialization.taskBlueprint.modality === "listening" && runtimeState.materialization.taskBlueprint.practiceType === "listen_choice", "only listening/listen_choice/reinforcement selected");
check(33, runtimeState.materialization.taskBlueprint.purpose !== "reassessment", "does not fallback to reassessment");
check(34, !adapterSrc.includes("stepSets") && !adapterSrc.includes("rescue_pack") && !adapterSrc.includes("light_review"), "does not fallback to old PracticeEngine paths");
check(35, runtimeState.materialization.knowledgePointIds.length === 1 && runtimeState.materialization.knowledgePointIds[0] === baseEvidence.knowledgePointIds[0], "does not cross knowledgePoint fallback");
check(36, runtimeState.session.sessionId === "runtime-session-001" && runtimeState.session.tasks.length === 1, "Session creation succeeds with one task");
check(37, runtimeState.session.sessionId === "runtime-session-001", "sessionId comes from injected provider");
check(38, runtimeState.session.generatedAt === "2026-07-14T02:00:00.000Z", "generatedAt comes from injected clock");
check(39, runtimeState.status === "awaiting_playback", "state enters awaiting_playback");
check(40, runtimeState.playbackCount === 0, "playbackCount starts at 0");
check(41, runtimeState.attemptCount === 0, "attemptCount starts at 0");
check(42, runtimeState.session.tasks.length === 1, "Session has one task");
const vm0 = hStart.adapter.getListeningViewModel();
check(43, !("correctAnswer" in vm0), "ViewModel does not expose correctAnswer");
check(44, !("evidenceRule" in vm0), "ViewModel does not expose evidenceRule");
vm0.options.push("pollution");
check(45, !hStart.adapter.getListeningViewModel().options.includes("pollution"), "ViewModel returns deep copy");

const hPlayback = makeHarness();
const startedPlayback = hPlayback.adapter.startListeningPractice();
const playbackTask = hPlayback.adapter.getRuntimeState().session.tasks[0];
check(46, hPlayback.adapter.submitListeningAnswer({ sessionId: "runtime-session-001", taskId: playbackTask.taskId, selectedAnswer: wrongOption(playbackTask) }).reason === "playback_required", "unplayed session cannot submit");
check(47, hPlayback.adapter.markPlaybackCompleted({ sessionId: "wrong", taskId: playbackTask.taskId }).reason === "session_mismatch", "wrong session playback fails");
check(48, hPlayback.adapter.markPlaybackCompleted({ sessionId: "runtime-session-001", taskId: "wrong" }).reason === "task_mismatch", "wrong task playback fails");
const playOk = hPlayback.adapter.markPlaybackCompleted({ sessionId: "runtime-session-001", taskId: playbackTask.taskId });
check(49, playOk.played === true && hPlayback.adapter.getRuntimeState().status === "awaiting_answer", "playback success enters awaiting_answer");
check(50, hPlayback.adapter.getRuntimeState().playbackCount === 1, "playbackCount increases");
const hPlayFail = makeHarness();
hPlayFail.adapter.startListeningPractice();
const failTask = hPlayFail.adapter.getRuntimeState().session.tasks[0];
const failPlay = hPlayFail.adapter.markPlaybackCompleted({ sessionId: "runtime-session-001", taskId: failTask.taskId, playbackFailed: true });
check(51, failPlay.reason === "playback_failed" && hPlayFail.adapter.getRuntimeState().playbackCount === 0, "playback failure does not increase count");
check(52, hPlayFail.adapter.submitListeningAnswer({ sessionId: "runtime-session-001", taskId: failTask.taskId, selectedAnswer: wrongOption(failTask) }).reason === "playback_required", "playback failure cannot submit");

const hWrong = makeHarness();
const wrongRun = startAndPlay(hWrong);
const wrongSubmit = hWrong.adapter.submitListeningAnswer({ sessionId: "runtime-session-001", taskId: wrongRun.task.taskId, selectedAnswer: wrongOption(wrongRun.task) });
check(53, hWrong.calls.evaluate === 1, "SessionGenerator evaluate API is called");
check(54, wrongSubmit.evaluation.correct === false, "wrong answer returns correct=false");
check(55, wrongSubmit.evaluation.completed === false, "wrong answer completed=false");
check(56, wrongSubmit.evaluation.evidenceEventType === "listen_choice_wrong", "wrong evidence type is listen_choice_wrong");
check(57, hWrong.written.length === 1, "Evidence writer called once for wrong answer");
check(58, hWrong.adapter.getRuntimeState().status === "awaiting_retry", "wrong answer enters awaiting_retry");
check(59, hWrong.adapter.getRuntimeState().attemptCount === 1, "wrong answer increments attemptCount");
check(60, hWrong.adapter.submitListeningAnswer({ sessionId: "runtime-session-001", taskId: wrongRun.task.taskId, selectedAnswer: correctOption(wrongRun.task) }).reason === "playback_required", "wrong answer requires replay");
const replay = hWrong.adapter.markPlaybackCompleted({ sessionId: "runtime-session-001", taskId: wrongRun.task.taskId });
check(61, replay.played === true && hWrong.adapter.getRuntimeState().status === "awaiting_answer", "wrong answer can retry after replay");
check(62, hWrong.calls.completeRescuePack === 0, "does not call completeRescuePack");
check(63, hWrong.calls.resolveWeakChunk === 0, "does not call resolveWeakChunk");
check(64, hWrong.calls.removeWeakChunk === 0, "does not call removeWeakChunk");
check(65, hWrong.calls.resolveTask === 0, "does not call ReinforcementEngine.resolveTask");

const correctSubmit = hWrong.adapter.submitListeningAnswer({ sessionId: "runtime-session-001", taskId: wrongRun.task.taskId, selectedAnswer: correctOption(wrongRun.task) });
check(66, hWrong.calls.evaluate === 2, "correct answer also calls SessionGenerator evaluate API");
check(67, correctSubmit.evaluation.correct === true, "correct answer returns correct=true");
check(68, correctSubmit.evaluation.completed === true, "correct answer completed=true");
check(69, correctSubmit.evaluation.evidenceEventType === "listen_choice_correct", "correct evidence type is listen_choice_correct");
check(70, hWrong.written.length === 2, "Evidence writer called once for correct answer");
check(71, hWrong.adapter.getRuntimeState().status === "completed", "correct answer enters completed");
const duplicate = hWrong.adapter.submitListeningAnswer({ sessionId: "runtime-session-001", taskId: wrongRun.task.taskId, selectedAnswer: correctOption(wrongRun.task) });
check(72, duplicate.reason === "session_already_completed", "completed session cannot submit again");
check(73, hWrong.written.length === 2, "duplicate submit does not write evidence");
check(74, hWrong.calls.completeRescuePack === 0 && hWrong.calls.resolveWeakChunk === 0, "correct answer does not clear weakness");
check(75, !JSON.stringify(hWrong.written).includes("nextReviewAt") && !JSON.stringify(hWrong.written).includes("schedulerUpdated"), "correct answer does not update scheduler state");

const wrongEvent = hWrong.written[0];
check(76, wrongEvent.lessonId === "pre-a1-001", "event.lessonId is stable source lesson");
check(77, wrongEvent.taskId === "listen-choice-2", "event.taskId uses stable sourceTaskId");
check(78, wrongEvent.metadata.runtimeTaskId === wrongRun.task.taskId && wrongEvent.taskId !== wrongRun.task.taskId, "runtime taskId only in metadata");
check(79, wrongEvent.knowledgePointIds.length === 1 && wrongEvent.knowledgePointIds[0] === baseEvidence.knowledgePointIds[0], "knowledgePointIds are evidence/task intersection");
const hKpMismatch = makeHarness({
  practiceSessionGenerator: {
    ...sessionGenerator,
    createPracticeSession(materialization, options) {
      const result = sessionGenerator.createPracticeSession(materialization, options);
      result.session.tasks[0].knowledgePointIds = ["kp-other"];
      result.session.knowledgePointIds = ["kp-other"];
      return result;
    },
    evaluatePracticeTaskResponse: sessionGenerator.evaluatePracticeTaskResponse
  }
});
const mismatchRun = startAndPlay(hKpMismatch);
check(80, hKpMismatch.adapter.submitListeningAnswer({ sessionId: "runtime-session-001", taskId: mismatchRun.task.taskId, selectedAnswer: correctOption(mismatchRun.task) }).reason === "evidence_attribution_failed", "empty KP intersection rejects evidence");
check(81, wrongEvent.result.selected === wrongOption(wrongRun.task), "result.selected is user answer");
check(82, wrongEvent.result.correct === correctOption(wrongRun.task), "result.correct is correct answer string");
check(83, wrongEvent.result.isCorrect === false, "result.isCorrect is boolean");
check(84, wrongEvent.result.targetText === "I'd like a coffee, please.", "targetText is correct");
check(85, wrongEvent.source === "practice_runtime_adapter_v1", "event source is adapter");
check(86, wrongEvent.metadata.attemptNumber === 1, "attemptNumber is correct");
check(87, wrongEvent.id.includes("session=") && wrongEvent.id.includes("task=") && wrongEvent.id.includes("attempt=1") && wrongEvent.id.includes("outcome=wrong"), "Event ID has field labels");
check(88, wrongEvent.id.includes("runtime-session-001") && wrongEvent.id.includes("task%3A1"), "Event ID dynamic task part is encoded");
check(89, wrongEvent.timestamp === "2026-07-14T02:00:00.000Z", "Event timestamp comes from clock");
check(90, wrongEvent.type !== "task_completed" && !JSON.stringify(wrongEvent).includes("task_completed"), "does not generate task_completed");
check(91, !("attemptId" in wrongEvent) && !("attemptId" in wrongEvent.metadata), "does not fake attemptId");
check(92, !JSON.stringify(wrongEvent.metadata).includes("learningEvidenceEvents"), "does not include full candidate metadata");
check(93, !("weaknessCleared" in wrongEvent.metadata) && !("schedulerUpdated" in wrongEvent.metadata), "does not include weakness cleanup commands");

const hWriterNull = makeHarness({ writerReturnsNull: true });
const nullRun = startAndPlay(hWriterNull);
const nullSubmit = hWriterNull.adapter.submitListeningAnswer({ sessionId: "runtime-session-001", taskId: nullRun.task.taskId, selectedAnswer: correctOption(nullRun.task) });
check(94, nullSubmit.reason === "evidence_record_failed", "writer returning null is structured failure");
const hWriterThrow = makeHarness({ writerThrows: true });
const throwRun = startAndPlay(hWriterThrow);
const throwSubmit = hWriterThrow.adapter.submitListeningAnswer({ sessionId: "runtime-session-001", taskId: throwRun.task.taskId, selectedAnswer: correctOption(throwRun.task) });
check(95, throwSubmit.reason === "evidence_record_failed", "writer throwing is structured failure");
check(96, hWriterThrow.adapter.getRuntimeState().status !== "completed", "write failure does not enter completed");
check(97, hWriterThrow.adapter.getRuntimeState().lastEvidenceEvent === null, "write failure does not fake lastEvidenceEvent");

const stateCopy = hWrong.adapter.getRuntimeState();
stateCopy.session.tasks[0].options.push("pollution");
check(98, !hWrong.adapter.getRuntimeState().session.tasks[0].options.includes("pollution"), "getRuntimeState returns deep copy");
const vmCopy = hWrong.adapter.getListeningViewModel();
vmCopy.options.push("pollution");
check(99, !hWrong.adapter.getListeningViewModel().options.includes("pollution"), "ViewModel options cannot mutate session");
const submitCopy = clone(correctSubmit);
submitCopy.evaluation.evidencePayload.knowledgePointIds.push("kp-pollution");
check(100, !hWrong.adapter.getRuntimeState().lastEvaluation.evidencePayload.knowledgePointIds.includes("kp-pollution"), "submit result cannot mutate lastEvaluation");
const payload = { sessionId: "runtime-session-001", taskId: wrongRun.task.taskId, selectedAnswer: correctOption(wrongRun.task) };
const payloadJson = JSON.stringify(payload);
hWrong.adapter.submitListeningAnswer(payload);
check(101, JSON.stringify(payload) === payloadJson, "Adapter does not modify submit payload");
check(102, JSON.stringify(availableHarness.candidates[0]) === originalCandidateJson, "Adapter does not mutate candidate object");
check(103, JSON.stringify(availableHarness.evidenceEvents[0]) === originalEvidenceJson, "Adapter does not mutate source evidence object");
const matCopy = hWrong.adapter.getRuntimeState().materialization;
matCopy.taskBlueprint.options.push("pollution");
check(104, !hWrong.adapter.getRuntimeState().materialization.taskBlueprint.options.includes("pollution"), "Adapter does not expose mutable materialization");
const sessionCopy = hWrong.adapter.getRuntimeState().session;
sessionCopy.tasks[0].options.push("pollution");
check(105, !hWrong.adapter.getRuntimeState().session.tasks[0].options.includes("pollution"), "Adapter does not expose mutable session");

function runtimeCorrectEvidence(id, purpose, overrides = {}) {
  const resourceId = purpose === "reassessment"
    ? "practice-listen-pre-a1-001-coffee-order-reassess-1"
    : "practice-listen-pre-a1-001-coffee-order-reinforce-1";
  const surfaceVariantId = purpose === "reassessment"
    ? "surface-reassess-iced-tea-order"
    : "surface-reinforce-coffee-vs-iced-water";
  return Object.assign({
    id,
    type: "listen_choice_correct",
    timestamp: id.includes("ra") ? "2026-07-14T02:05:00.000Z" : "2026-07-14T02:04:00.000Z",
    source: "practice_runtime_adapter_v1",
    lessonId: "pre-a1-001",
    taskId: "listen-choice-2",
    taskType: "listen_choice",
    targetText: "I'd like a coffee, please.",
    knowledgePointIds: ["kp-pre-a1-001-listening-variants"],
    suggestedPracticeType: "listening",
    result: {
      selected: "I'd like a coffee, please.",
      correct: "I'd like a coffee, please.",
      isCorrect: true,
      score: 1,
      outcome: "correct",
      completed: true,
      targetText: "I'd like a coffee, please."
    },
    metadata: {
      runtimeSessionId: `${purpose}-session-${id}`,
      runtimeTaskId: `${purpose}-task-${id}`,
      resourceId,
      candidateId: "candidate",
      materializationId: `${purpose}-materialization-${id}`,
      attemptNumber: 1,
      purpose,
      surfaceVariantId,
      variantGroupId: "vg-pre-a1-001-listening-variants-coffee-order"
    }
  }, overrides);
}

function makeReconciliationHarness(options = {}) {
  let active = true;
  let resolutionCalls = 0;
  const events = clone(options.events || [
    baseEvidence,
    runtimeCorrectEvidence("rf-reconcile", "reinforcement"),
    runtimeCorrectEvidence("ra-reconcile", "reassessment")
  ]);
  const history = [];
  const learningState = {
    getLearningState() {
      return clone({
        learningEvidenceEvents: events,
        weaknessResolutionHistory: history,
        weaknesses: active ? [{
          type: "listening",
          source: "lesson_listen_choice_wrong",
          relatedLessonId: "pre-a1-001",
          relatedChunkId: "listening:pre-a1-001:listen-choice-2",
          taskId: "listen-choice-2",
          knowledgePointIds: ["kp-pre-a1-001-listening-variants"],
          status: "active",
          updatedAt: "2026-07-14T01:00:00.000Z"
        }] : []
      });
    },
    getLearningEvidenceEvents() { return clone(events); },
    getLearningEvidenceEventsForLesson(lessonId) { return clone(events.filter((event) => event.lessonId === lessonId)); },
    getWeaknessResolutionHistory() { return clone(history); },
    recordLearningEvidenceEvent(event) { events.push(clone(event)); return clone(event); },
    resolveListeningWeaknessAfterReassessment(proof) {
      resolutionCalls += 1;
      if (options.alwaysFail || resolutionCalls <= (options.failuresBeforeSuccess || 0)) {
        return { resolved: false, reason: "proof_failed", proof: clone(proof) };
      }
      active = false;
      history.push({
        resolutionId: `resolution:v1:weakness=${encodeURIComponent(proof.weaknessKey)}:reassessmentEvidence=${encodeURIComponent(proof.reassessmentEvidenceEventId)}`,
        weaknessKey: proof.weaknessKey,
        reassessmentEvidenceEventId: proof.reassessmentEvidenceEventId,
        resolvedAt: proof.resolvedAt
      });
      return { resolved: true, alreadyResolved: false, reason: "resolved" };
    },
    resolveVocabularyWeaknessAfterReassessment() {
      return { resolved: false, reason: "not_used" };
    }
  };
  const harness = makeHarness({ learningState, nowProvider: options.nowProvider });
  Object.defineProperty(harness, "resolutionCalls", { get: () => resolutionCalls });
  Object.defineProperty(harness, "active", { get: () => active });
  harness.events = events;
  harness.history = history;
  return harness;
}

const hFirstResolutionFail = makeHarness({
  evidenceEvents: [baseEvidence, runtimeCorrectEvidence("rf-first-fail", "reinforcement")],
  resolutionResult: { resolved: false, reason: "proof_failed" },
  nowProvider: () => "2026-07-14T02:06:00.000Z"
});
const firstFailRun = startAndPlay(hFirstResolutionFail);
const firstFailSubmit = hFirstResolutionFail.adapter.submitListeningAnswer({ sessionId: "runtime-session-001", taskId: firstFailRun.task.taskId, selectedAnswer: correctOption(firstFailRun.task) });
check("105.1", firstFailSubmit.reason === "weakness_resolution_failed" && hFirstResolutionFail.written.length === 1, "resolution first failure writes reassessment evidence once and does not declare resolved");

const hReconcile = makeReconciliationHarness();
const reconciled = hReconcile.adapter.inspectListeningOpportunity();
check("105.2", reconciled.available === false && reconciled.reason === "weakness_resolved" && hReconcile.resolutionCalls === 1 && hReconcile.active === false, "inspect automatically reconciles resolved projection");

// The explicit cross-refresh behavior is covered by constructing a fresh harness with the same persisted evidence.
const hRefreshReconcile = makeReconciliationHarness();
const refreshInspect = hRefreshReconcile.adapter.inspectListeningOpportunity();
check("105.3", refreshInspect.reason === "weakness_resolved" && hRefreshReconcile.resolutionCalls === 1 && hRefreshReconcile.events.length === 3, "fresh Adapter instance reconciles without new session or evidence");

const hPending = makeReconciliationHarness({ alwaysFail: true });
const pending = hPending.adapter.inspectListeningOpportunity();
check("105.4", pending.available === false && pending.reason === "weakness_resolution_pending" && hPending.active === true, "reconciliation failure returns pending and does not offer practice");

const hResolvedAgain = makeReconciliationHarness();
hResolvedAgain.adapter.inspectListeningOpportunity();
const resolvedAgain = hResolvedAgain.adapter.inspectListeningOpportunity();
check("105.5", resolvedAgain.available === false && resolvedAgain.reason !== "eligible_listening_wrong_evidence", "resolved weakness no longer shows opportunity");

const newRawAfterResolutionEvents = [
  baseEvidence,
  runtimeCorrectEvidence("rf-old-cycle", "reinforcement"),
  runtimeCorrectEvidence("ra-old-cycle", "reassessment"),
  Object.assign({}, baseEvidence, { id: "source-evidence-new-cycle", timestamp: "2026-07-14T03:00:00.000Z" })
];
const hNewRaw = makeReconciliationHarness({ events: newRawAfterResolutionEvents, nowProvider: () => "2026-07-15T04:00:00.000Z" });
const newRawOpportunity = hNewRaw.adapter.inspectListeningOpportunity();
check("105.6", newRawOpportunity.available === true && newRawOpportunity.nextPurpose === "reinforcement", "new raw wrong reopens reinforcement opportunity after old resolved cycle");

check("105.7", initFails({ ...validDeps, adaptiveReinforcementScheduler: null }, "practice_runtime_adaptive_scheduler_missing"), "missing Adaptive Scheduler initialization fails");
check("105.8", initFails({ ...validDeps, timezoneOffsetProvider: null }, "practice_runtime_timezone_provider_missing"), "missing timezone provider initialization fails");
let nowCallCount = 0;
makeHarness({ nowProvider: () => { nowCallCount += 1; return "2026-07-14T02:00:00.000Z"; } }).adapter.inspectListeningOpportunity();
check("105.9", nowCallCount === 1, "inspect reads now once");
let schedulerSawWeaknessCount = 0;
const spyScheduler = {
  createSchedule(input) {
    schedulerSawWeaknessCount = input.weaknesses.length;
    return adaptiveScheduler.createSchedule(input);
  },
  getNextItem(schedule) { return schedule.nextItem; }
};
makeHarness({ activeWeaknesses: [
  {
    type: "listening", source: "lesson_listen_choice_wrong", relatedLessonId: "pre-a1-001", relatedChunkId: "listening:pre-a1-001:listen-choice-2", taskId: "listen-choice-2", knowledgePointIds: ["kp-pre-a1-001-listening-variants"], status: "active", updatedAt: "2026-07-14T01:00:00.000Z"
  },
  {
    type: "listening", source: "lesson_listen_choice_wrong", relatedLessonId: "pre-a1-001", relatedChunkId: "listening:pre-a1-001:listen-choice-3", taskId: "listen-choice-3", knowledgePointIds: ["kp-pre-a1-001-listening-variants"], status: "active", updatedAt: "2026-07-14T01:01:00.000Z"
  }
], evidenceEvents: [baseEvidence, { ...baseEvidence, id: "source-evidence-task3", taskId: "listen-choice-3" }], adaptiveReinforcementScheduler: spyScheduler }).adapter.inspectListeningOpportunity();
check("105.10", schedulerSawWeaknessCount === 2, "all active listening weaknesses are passed to Scheduler");

function fakeScheduleForItems(items, overrides = {}) {
  return {
    schedulerVersion: "adaptive-reinforcement-scheduler-v1",
    generatedAt: "2026-07-14T02:00:00.000Z",
    localDayKey: "2026-07-14",
    policy: schedulerMod.DEFAULT_ADAPTIVE_REINFORCEMENT_POLICY,
    usage: { localDayKey: "2026-07-14", totalSessions: 0, reinforcementSessions: 0, reassessmentSessions: 0, byWeakness: {}, remaining: { totalSessions: 5, reinforcementSessions: 3, reassessmentSessions: 2 }, diagnostics: [] },
    items,
    eligibleItems: items,
    deferredItems: [],
    resolutionPendingItems: [],
    selectedItems: items,
    nextItem: items[0] || null,
    summary: { activeWeaknessCount: items.length, eligibleCount: items.length, notDueCount: 0, budgetBlockedCount: 0, resolutionPendingCount: 0, invalidCount: 0, selectedCount: items.length, earliestNextEligibleAt: null },
    diagnostics: [],
    ...overrides
  };
}

function scheduleItem(weaknessKey, taskId, kp = "kp-pre-a1-001-listening-variants", extra = {}) {
  return {
    scheduleItemId: `adaptive-schedule:v1:weakness=${encodeURIComponent(weaknessKey)}:cycle=1:purpose=reinforcement`,
    weaknessKey,
    lessonId: "pre-a1-001",
    sourceTaskId: taskId,
    knowledgePointIds: [kp],
    flowState: "reinforcement_required",
    purpose: "reinforcement",
    status: "eligible",
    dueAt: "2026-07-14T01:00:00.000Z",
    dueReason: "raw_wrong",
    priorityScore: extra.priorityScore || 100,
    rank: extra.rank || 1,
    consecutiveReinforcementFailures: 0,
    reassessmentFailureCount: 0,
    dailyWeaknessSessionCount: 0,
    excludeResourceIds: [],
    excludeSurfaceVariantIds: [],
    projectedState: { status: "reinforcement_required", resolutionEligible: false },
    nextPracticePlan: { available: true, purpose: "reinforcement", excludeResourceIds: [], excludeSurfaceVariantIds: [] },
    ...extra
  };
}

const secondWeakness = {
  type: "listening", source: "lesson_listen_choice_wrong", relatedLessonId: "pre-a1-001", relatedChunkId: "listening:pre-a1-001:listen-choice-3", taskId: "listen-choice-3", knowledgePointIds: ["kp-pre-a1-001-listening-variants"], status: "active", updatedAt: "2026-07-14T00:30:00.000Z"
};
const fakeSchedulerSecond = {
  createSchedule() {
    return fakeScheduleForItems([scheduleItem("listening:pre-a1-001:listen-choice-3", "listen-choice-3", "kp-pre-a1-001-listening-variants", { rank: 1 })]);
  },
  getNextItem(schedule) { return schedule.nextItem; }
};
const secondOpp = makeHarness({ activeWeaknesses: [makeHarness().adapter.getRuntimeState().activeWeakness || {
  type: "listening", source: "lesson_listen_choice_wrong", relatedLessonId: "pre-a1-001", relatedChunkId: "listening:pre-a1-001:listen-choice-2", taskId: "listen-choice-2", knowledgePointIds: ["kp-pre-a1-001-listening-variants"], status: "active", updatedAt: "2026-07-14T01:00:00.000Z"
}, secondWeakness], evidenceEvents: [baseEvidence, { ...baseEvidence, id: "source-task3", taskId: "listen-choice-3" }], adaptiveReinforcementScheduler: fakeSchedulerSecond }).adapter.inspectListeningOpportunity();
check("105.11", secondOpp.weaknessKey === "listening:pre-a1-001:listen-choice-3", "Adapter uses Scheduler selected item rather than latest weakness");

const fakeSchedulerSkipFirst = {
  createSchedule() {
    return fakeScheduleForItems([
      scheduleItem("listening:pre-a1-001:listen-choice-999", "listen-choice-999", "kp-missing", { rank: 1 }),
      scheduleItem("listening:pre-a1-001:listen-choice-2", "listen-choice-2", "kp-pre-a1-001-listening-variants", { rank: 2 })
    ]);
  },
  getNextItem(schedule) { return schedule.nextItem; }
};
const skipFirstWeakness = { type: "listening", source: "lesson_listen_choice_wrong", relatedLessonId: "pre-a1-001", relatedChunkId: "listening:pre-a1-001:listen-choice-999", taskId: "listen-choice-999", knowledgePointIds: ["kp-missing"], status: "active", updatedAt: "2026-07-14T01:10:00.000Z" };
const skipOpp = makeHarness({ activeWeaknesses: [skipFirstWeakness, {
  type: "listening", source: "lesson_listen_choice_wrong", relatedLessonId: "pre-a1-001", relatedChunkId: "listening:pre-a1-001:listen-choice-2", taskId: "listen-choice-2", knowledgePointIds: ["kp-pre-a1-001-listening-variants"], status: "active", updatedAt: "2026-07-14T01:00:00.000Z"
}], evidenceEvents: [{ ...baseEvidence, id: "missing-kp-evidence", taskId: "listen-choice-999", knowledgePointIds: ["kp-missing"] }, baseEvidence], adaptiveReinforcementScheduler: fakeSchedulerSkipFirst }).adapter.inspectListeningOpportunity();
check("105.12", skipOpp.available === true && skipOpp.weaknessKey === "listening:pre-a1-001:listen-choice-2", "first scheduler item without resource is skipped");

let materializeCount = 0;
let sessionCreateCount = 0;
let deferredWriteCount = 0;
const deferredScheduler = {
  createSchedule() {
    const item = scheduleItem("listening:pre-a1-001:listen-choice-2", "listen-choice-2", "kp-pre-a1-001-listening-variants", { status: "not_due", dueAt: "2026-07-14T02:30:00.000Z", dueReason: "reinforcement_failed" });
    return fakeScheduleForItems([], { items: [item], eligibleItems: [], selectedItems: [], nextItem: null, deferredItems: [item], summary: { activeWeaknessCount: 1, eligibleCount: 0, notDueCount: 1, budgetBlockedCount: 0, resolutionPendingCount: 0, invalidCount: 0, selectedCount: 0, earliestNextEligibleAt: "2026-07-14T02:30:00.000Z" } });
  },
  getNextItem(schedule) { return schedule.nextItem; }
};
const hDeferred = makeHarness({
  adaptiveReinforcementScheduler: deferredScheduler,
  candidateMaterializer: { materializeCandidate() { materializeCount += 1; return materializer.materializeCandidate(...arguments); } },
  practiceSessionGenerator: { ...sessionGenerator, createPracticeSession() { sessionCreateCount += 1; return sessionGenerator.createPracticeSession(...arguments); } },
  learningState: {
    getLearningState() { return clone({ learningEvidenceEvents: [baseEvidence], weaknesses: [{
      type: "listening", source: "lesson_listen_choice_wrong", relatedLessonId: "pre-a1-001", relatedChunkId: "listening:pre-a1-001:listen-choice-2", taskId: "listen-choice-2", knowledgePointIds: ["kp-pre-a1-001-listening-variants"], status: "active"
    }], weaknessResolutionHistory: [] }); },
    getLearningEvidenceEvents() { return clone([baseEvidence]); },
    recordLearningEvidenceEvent() { deferredWriteCount += 1; return {}; },
    resolveListeningWeaknessAfterReassessment() { return { resolved: false }; },
    resolveVocabularyWeaknessAfterReassessment() { return { resolved: false }; },
    getWeaknessResolutionHistory() { return []; }
  }
});
const deferredOpp = hDeferred.adapter.inspectListeningOpportunity();
const deferredStart = hDeferred.adapter.startListeningPractice();
check("105.13", deferredOpp.deferred === true && deferredOpp.reason === "adaptive_reinforcement_not_due", "not_due returns deferred opportunity");
check("105.14", materializeCount === 0 && deferredStart.started === false, "deferred does not create materialization");
check("105.15", sessionCreateCount === 0, "deferred does not create session");
check("105.16", deferredWriteCount === 0, "deferred does not write evidence");

function budgetScheduler(reason) {
  return {
    createSchedule() {
      const item = scheduleItem("listening:pre-a1-001:listen-choice-2", "listen-choice-2", "kp-pre-a1-001-listening-variants", { status: "budget_blocked", dueReason: reason });
      return fakeScheduleForItems([], { items: [item], eligibleItems: [], selectedItems: [], nextItem: null, deferredItems: [item], summary: { activeWeaknessCount: 1, eligibleCount: 0, notDueCount: 0, budgetBlockedCount: 1, resolutionPendingCount: 0, invalidCount: 0, selectedCount: 0, earliestNextEligibleAt: null } });
    },
    getNextItem(schedule) { return schedule.nextItem; }
  };
}
check("105.17", makeHarness({ adaptiveReinforcementScheduler: budgetScheduler("daily_total_budget_exhausted") }).adapter.inspectListeningOpportunity().reason === "daily_total_budget_exhausted", "daily total budget exhausted is deferred");
check("105.18", makeHarness({ adaptiveReinforcementScheduler: budgetScheduler("daily_reinforcement_budget_exhausted") }).adapter.inspectListeningOpportunity().reason === "daily_reinforcement_budget_exhausted", "purpose budget exhausted is deferred");
check("105.19", makeHarness({ adaptiveReinforcementScheduler: budgetScheduler("daily_weakness_budget_exhausted") }).adapter.inspectListeningOpportunity().reason === "daily_weakness_budget_exhausted", "per weakness budget exhausted is deferred");

const hSchedulerMeta = makeHarness();
const metaRun = startAndPlay(hSchedulerMeta);
const metaSubmit = hSchedulerMeta.adapter.submitListeningAnswer({ sessionId: "runtime-session-001", taskId: metaRun.task.taskId, selectedAnswer: wrongOption(metaRun.task), scheduleItemId: "ui-pollution" });
check("105.20", !!metaSubmit.evidenceEvent.metadata.scheduleItemId && !!metaSubmit.evidenceEvent.metadata.schedulerVersion && !!metaSubmit.evidenceEvent.metadata.localDayKey, "evidence metadata contains scheduler fields");
check("105.21", metaSubmit.evidenceEvent.metadata.scheduleItemId !== "ui-pollution", "scheduler metadata cannot be overwritten by UI payload");

let resolvedSchedulerCalls = 0;
const hNoActiveScheduler = makeHarness({
  activeWeaknesses: [],
  adaptiveReinforcementScheduler: {
    createSchedule(input) { resolvedSchedulerCalls += 1; return adaptiveScheduler.createSchedule(input); },
    getNextItem(schedule) { return schedule.nextItem; }
  }
});
check("105.22", hNoActiveScheduler.adapter.inspectListeningOpportunity().reason === "no_active_listening_weakness" && resolvedSchedulerCalls === 0, "resolved/no active weakness does not enter Scheduler");

let scheduleCallCount = 0;
const hReconcileSchedule = makeReconciliationHarness({
  nowProvider: () => "2026-07-14T03:00:00.000Z"
});
hReconcileSchedule.adapter.inspectListeningOpportunity();
check("105.23", hReconcileSchedule.resolutionCalls === 1, "resolution_pending coordinates before rescheduling");
const mutationHarness = makeHarness();
mutationHarness.adapter.inspectListeningOpportunity();
const stateBeforeMutation = mutationHarness.adapter.getRuntimeState();
stateBeforeMutation.schedulerSchedule.selectedItems[0].scheduleItemId = "pollution";
check("105.24", mutationHarness.adapter.getRuntimeState().schedulerSchedule.selectedItems[0].scheduleItemId !== "pollution", "Scheduler return object mutation does not pollute Adapter state");

const fakeHost = makeFakeHost();
const fakeDoc = makeFakeDocument(fakeHost);
const fakeAdapter = {
  started: 0,
  played: 0,
  submitted: 0,
  inspectListeningOpportunity() { return { available: true }; },
  getListeningViewModel() {
    return this.started ? {
      visible: true,
      status: "awaiting_answer",
      title: "\u542c\u8fa8\u5f3a\u5316",
      title: "\u542c\u8fa8\u5f3a\u5316",
      sessionId: "ui-session",
      taskId: "ui-session:task:1",
      prompt: "Which sentence did you hear?",
      instruction: "Listen again.",
      options: ["A", "B"],
      canPlay: true,
      canSubmit: true,
      canRetry: false,
      playbackCount: 1,
      attemptCount: 0,
      feedback: { type: this.submitted ? "correct" : null, message: this.submitted ? "\u542c\u5bf9\u4e86" : "" },
      completed: this.submitted > 0
    } : { visible: false, status: "idle", options: [] };
  },
  getRuntimeState() {
    return { session: { tasks: [{ taskId: "ui-session:task:1", sessionId: "ui-session", targetText: "Secret answer", correctAnswer: "Secret answer" }] } };
  },
  startListeningPractice() { this.started += 1; return { started: true }; },
  markPlaybackCompleted() { this.played += 1; return { played: true }; },
  submitListeningAnswer() { this.submitted += 1; return { submitted: true, evaluation: { correct: true } }; }
};
let audioCalls = 0;
const ui = uiMod.createListeningPracticeVerticalSlice({
  adapter: fakeAdapter,
  host: fakeHost,
  document: fakeDoc,
  audioProvider: { play(text) { audioCalls += 1; return Promise.resolve({ played: true, text }); } }
});
const uiInitial = ui.mount();
check(106, uiInitial.visible === true && fakeHost.hidden === false, "no-op empty shell hidden only when no opportunity; opportunity shows entry");
check(107, fakeHost.innerHTML.includes("听辨强化"), "opportunity shows listening entry");
ui.start();
check(108, fakeAdapter.started === 1, "start entry calls Adapter start");
await ui.playCurrent();
check(109, audioCalls === 1, "play button path calls audio provider");
check(110, fakeAdapter.played === 1, "audio success calls markPlaybackCompleted");
const failUiAdapter = { ...fakeAdapter, played: 0 };
const failHost = makeFakeHost();
const failUi = uiMod.createListeningPracticeVerticalSlice({
  adapter: failUiAdapter,
  host: failHost,
  document: makeFakeDocument(failHost),
  audioProvider: { play() { return Promise.reject(new Error("no audio")); } }
});
failUi.start();
await failUi.playCurrent();
check(111, failUiAdapter.played === 1, "audio failure reports through playback API");
ui.submit("B");
check(112, fakeAdapter.submitted === 1, "option submit calls Adapter submit");
check(113, wrongSubmit.viewModel.feedback.type === "wrong", "wrong shows retry feedback");
check(114, correctSubmit.viewModel.feedback.type === "correct", "correct shows success feedback");
check(115, correctSubmit.viewModel.completed === true, "correct result completes ViewModel");
check(116, !fakeHost.innerHTML.includes("Secret answer"), "UI does not render correctAnswer field");
check(117, !uiSrc.includes("LearningState"), "UI does not directly call LearningState");
check(118, !uiSrc.includes("CandidateMaterializer") && !uiSrc.includes("materializeCandidate"), "UI does not directly call Materializer");
const tabPlain = (indexSrc.match(/class="tab"/g) || []).length;
const tabActive = (indexSrc.match(/class="tab active"/g) || []).length;
check(119, tabPlain + tabActive === 4, "does not add bottom Tab");
const bottomTabs = indexSrc.slice(indexSrc.indexOf('<nav class="tab-bar"'));
check(120, bottomTabs.indexOf('data-target="home"') < bottomTabs.indexOf('data-target="practice"') && bottomTabs.indexOf('data-target="practice"') < bottomTabs.indexOf('data-target="reading"') && bottomTabs.indexOf('data-target="reading"') < bottomTabs.indexOf('data-target="profile"'), "4 Tab order remains home/practice/reading/profile");

const practiceEngineHasLearningIntelligenceGuard =
  read("js/engines/practice-engine.js").includes("getPracticeResourcePool") &&
  read("js/engines/practice-engine.js").includes("getRecommendations") &&
  read("js/engines/practice-engine.js").includes("getAdaptivePracticePlan") &&
  read("scripts/verify-all.mjs").includes("scripts/verify-learning-intelligence-core-v1.mjs");
check(121, unchanged("js/engines/practice-engine.js") || practiceEngineHasLearningIntelligenceGuard, "PracticeEngine unchanged or learning intelligence core guarded");
check(122, read("js/engines/reinforcement-engine.js").includes("getMemorySchedule") && read("js/engines/reinforcement-engine.js").includes("knowledgePointIds"), "ReinforcementEngine preserves scheduling API and candidate KP contract");
check(123, read("js/engines/learning-state.js").includes("resolveListeningWeaknessAfterReassessment") && read("js/engines/learning-state.js").includes("resolveVocabularyWeaknessAfterReassessment") && read("js/engines/learning-state.js").includes("getWeaknessResolutionHistory"), "LearningState exposes reassessment-safe resolution APIs");
check(124, read("js/domain/practice/practice-resource-registry.js").includes("getResourcesByModality") && read("js/domain/practice/practice-resource-registry.js").includes("vocabulary"), "Registry preserves API and adds vocabulary support");
check(125, read("js/domain/practice/candidate-materializer.js").includes("materializeCandidate") && read("js/domain/practice/candidate-materializer.js").includes("targetId"), "CandidateMaterializer preserves API and target fields");
check(126, read("js/domain/practice/practice-session-generator.js").includes("createPracticeSession") && read("js/domain/practice/practice-session-generator.js").includes("evaluatePracticeTaskResponse") && read("js/domain/practice/practice-session-generator.js").includes("PracticeModalityContracts"), "SessionGenerator preserves API and contract-driven practice type support");
check(127, !read("scripts/verify-all.mjs").includes("planningOnly"), "planningOnly not modified");
check(128, (unchanged("js/domain/course-content/pre-a1-content.js") || onlyAddsPathTitle("js/domain/course-content/pre-a1-content.js")) && (unchanged("js/domain/course-content/course-content-domain.js") || onlyAddsHintPolicyValidation("js/domain/course-content/course-content-domain.js") || onlyAddsStageChallengePathTitle("js/domain/course-content/course-content-domain.js")), "Pre-A1 domain content unchanged except pathTitle/shortTitle/shortDescription labels, hint/title validation, and stage challenge path title resolution");
check(129, unchanged("js/data/pre-a1-001-microtasks.js"), "18 microtasks unchanged");
check(130, (unchanged("styles.css") || read("styles.css").includes("unit-life-map")) && !indexSrc.includes("adaptive-listening-host") ? false : true, "UI change is scoped to Practice host/controller");
const statusLinesForFlutter = spawnSync("git", ["status", "--short"], { cwd: root, encoding: "utf8" }).stdout
  .split(/\r?\n/)
  .filter(Boolean)
  .map((line) => line.slice(3));
check(131, !statusLinesForFlutter.some((file) => /^flutter\//.test(file) || /^js\/flutter\//.test(file) || /\.dart$/.test(file)), "no Flutter modifications");
check(132, !/fetch\s*\(|XMLHttpRequest|WebSocket|indexedDB|sessionStorage|localStorage\s*\./.test(adapterSrc + "\n" + uiSrc), "no network or direct browser storage dependencies");
check(133, !/completeRescuePack|resolveWeakChunk|removeWeakChunk|markLessonCompleted|completeRescuePack|applyWeaknesses/.test(adapterSrc + "\n" + uiSrc), "Adapter/UI do not call weakness cleanup APIs");
check(134, !/recordLearningEvidenceEvent/.test(uiSrc) && adapterSrc.includes("recordLearningEvidenceEvent"), "only Adapter writes learning evidence");
check(135, indexSrc.indexOf("course-content-domain.js") < indexSrc.indexOf("listening-practice-resources.js") && indexSrc.indexOf("listening-practice-resources.js") < indexSrc.indexOf("practice-resource-registry.js") && indexSrc.indexOf("practice-resource-registry.js") < indexSrc.indexOf("candidate-materializer.js") && indexSrc.indexOf("candidate-materializer.js") < indexSrc.indexOf("practice-session-generator.js") && indexSrc.indexOf("practice-session-generator.js") < indexSrc.indexOf("reinforcement-reassessment-state-machine.js") && indexSrc.indexOf("reinforcement-reassessment-state-machine.js") < indexSrc.indexOf("adaptive-reinforcement-scheduler.js") && indexSrc.indexOf("adaptive-reinforcement-scheduler.js") < indexSrc.indexOf("practice-runtime-adapter.js") && indexSrc.indexOf("practice-runtime-adapter.js") < indexSrc.indexOf("listening-practice-vertical-slice.js"), "script loading order is dependency-safe");
check(136, read("js/practice/practice-runtime-wiring.js").includes("getAdaptiveListeningOpportunity") && read("js/practice/practice-runtime-wiring.js").includes("submitAdaptiveListeningAnswer"), "PracticeRuntimeWiring exposes adaptive listening forwarding APIs");
check(137, read("scripts/verify-all.mjs").includes("scripts/verify-practice-runtime-adapter-listening-slice.mjs"), "verify-all includes runtime adapter listening slice script");
const runnerSelfCheck = read("scripts/verify-verify-all-runner.mjs");
const expectedScriptCountMatch = runnerSelfCheck.match(/check\(9,\s*expectedScripts\.length\s*===\s*(\d+)/);
const expectedScriptCount = expectedScriptCountMatch ? Number(expectedScriptCountMatch[1]) : 0;
const verifyAllScriptCount = (read("scripts/verify-all.mjs").match(/"scripts\/verify-[^"]+\.mjs"/g) || []).length;
check(138, expectedScriptCount > 0 && verifyAllScriptCount === expectedScriptCount && runnerSelfCheck.includes(`runner contains all ${expectedScriptCount} scripts`), "verify runner expects the current registered script count");
check(139, !read("scripts/verify-small-content-seed-framework.mjs").includes('startsWith("js/practice/') && !read("scripts/verify-content-style-schema-standard.mjs").includes('startsWith("js/practice/'), "guards do not use js/practice directory wildcard");
check(140, !read("scripts/verify-small-content-seed-framework.mjs").includes("gitChangedFiles") && !read("scripts/verify-content-style-schema-standard.mjs").includes("gitChangedFiles") && read("scripts/verify-small-content-seed-framework.mjs").includes("central architecture guard owns cross-domain boundaries") && read("scripts/verify-content-style-schema-standard.mjs").includes("central architecture guard owns cross-domain boundaries"), "guards delegate cross-domain scope to the architecture guard");

console.log(`Practice Runtime Adapter / Listening Slice checks: ${passed.length}/${passed.length + failed.length}`);
if (failed.length) {
  console.log(failed.join("\n"));
  process.exit(1);
}
console.log("All practice runtime adapter listening slice checks passed");
