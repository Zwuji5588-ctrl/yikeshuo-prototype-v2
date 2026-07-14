import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { execFileSync } from "node:child_process";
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

const schedulerMod = requireFresh("js/domain/practice/adaptive-reinforcement-scheduler.js");
const stateMachine = requireFresh("js/domain/practice/reinforcement-reassessment-state-machine.js");
const schedulerSrc = read("js/domain/practice/adaptive-reinforcement-scheduler.js");
const scheduler = schedulerMod.createAdaptiveReinforcementScheduler({ stateMachine });
const relaxedScheduler = schedulerMod.createAdaptiveReinforcementScheduler({
  stateMachine,
  policy: { ...schedulerMod.DEFAULT_ADAPTIVE_REINFORCEMENT_POLICY, maxSessionsPerWeaknessPerDay: 10, maxSessionsPerDay: 20, maxReinforcementSessionsPerDay: 10, maxReassessmentSessionsPerDay: 10 }
});

const weakness = {
  type: "listening",
  source: "lesson_listen_choice_wrong",
  relatedLessonId: "pre-a1-001",
  relatedChunkId: "listening:pre-a1-001:listen-choice-2",
  taskId: "listen-choice-2",
  knowledgePointId: "kp-pre-a1-001-listening-variants",
  knowledgePointIds: ["kp-pre-a1-001-listening-variants"],
  status: "active",
  updatedAt: "2026-07-14T01:00:00.000Z",
  severity: "medium",
  evidenceCount: 3
};

const rawWrong = {
  id: "raw-1",
  type: "listen_choice_wrong",
  timestamp: "2026-07-14T01:00:00.000Z",
  source: "lesson_session",
  lessonId: "pre-a1-001",
  taskId: "listen-choice-2",
  taskType: "listen_choice",
  suggestedPracticeType: "listening",
  knowledgePointIds: ["kp-pre-a1-001-listening-variants"],
  result: { selected: "wrong", correct: "right", isCorrect: false, score: 0, outcome: "wrong", completed: false, targetText: "I'd like a coffee, please." }
};

function runtimeEvent(id, purpose, correct, timestamp, overrides = {}) {
  const resourceId = purpose === "reassessment"
    ? "practice-listen-pre-a1-001-coffee-order-reassess-1"
    : "practice-listen-pre-a1-001-coffee-order-reinforce-1";
  const surfaceVariantId = purpose === "reassessment"
    ? "surface-reassess-iced-tea-order"
    : "surface-reinforce-coffee-vs-iced-water";
  return Object.assign({
    id,
    type: correct ? "listen_choice_correct" : "listen_choice_wrong",
    timestamp,
    source: "practice_runtime_adapter_v1",
    lessonId: "pre-a1-001",
    taskId: "listen-choice-2",
    taskType: "listen_choice",
    suggestedPracticeType: "listening",
    knowledgePointIds: ["kp-pre-a1-001-listening-variants"],
    result: {
      selected: correct ? "I'd like a coffee, please." : "I'd like an iced coffee, please.",
      correct: "I'd like a coffee, please.",
      isCorrect: correct,
      score: correct ? 1 : 0,
      outcome: correct ? "correct" : "wrong",
      completed: correct
    },
    metadata: {
      purpose,
      runtimeSessionId: `${purpose}-session-${id}`,
      runtimeTaskId: `${purpose}-task-${id}`,
      resourceId,
      surfaceVariantId,
      variantGroupId: "vg-pre-a1-001-listening-variants-coffee-order",
      materializationId: `${purpose}-mat-${id}`,
      attemptNumber: 1
    }
  }, overrides);
}

function makeInput(overrides = {}) {
  return {
    weaknesses: clone(overrides.weaknesses || [weakness]),
    evidenceEvents: clone(overrides.evidenceEvents || [rawWrong]),
    resolutionHistory: clone(overrides.resolutionHistory || []),
    now: overrides.now || "2026-07-14T02:00:00.000Z",
    timezoneOffsetMinutes: overrides.timezoneOffsetMinutes ?? 0
  };
}

function schedule(overrides = {}) {
  return scheduler.createSchedule(makeInput(overrides));
}

function relaxedSchedule(overrides = {}) {
  return relaxedScheduler.createSchedule(makeInput(overrides));
}

check(1, !!schedulerMod.createAdaptiveReinforcementScheduler, "CommonJS loads scheduler factory");
const sandbox = { window: {} };
vm.createContext(sandbox);
vm.runInContext(schedulerSrc, sandbox);
check(2, !!sandbox.window.AdaptiveReinforcementScheduler, "window export exists");
check(3, execFileSync(process.execPath, ["--check", "js/domain/practice/adaptive-reinforcement-scheduler.js"], { cwd: root }).length === 0, "Node check succeeds without window");
try { schedulerMod.createAdaptiveReinforcementScheduler({}); check(4, false, "missing state machine fails"); } catch (error) { check(4, error.code === "adaptive_scheduler_state_machine_missing", "missing state machine fails"); }
try { schedulerMod.createAdaptiveReinforcementScheduler({ stateMachine, policy: { maxSessionsPerDay: -1 } }); check(5, false, "invalid policy fails"); } catch (error) { check(5, error.code === "adaptive_scheduler_policy_invalid", "invalid policy fails"); }
check(6, !/\bDate\.now\s*\(/.test(schedulerSrc), "Scheduler does not call Date.now");
check(7, !/\bMath\.random\s*\(/.test(schedulerSrc), "Scheduler does not call Math.random");
check(8, !/localStorage|sessionStorage|indexedDB/.test(schedulerSrc), "Scheduler does not access storage");
const immutableInput = makeInput();
const beforeInput = JSON.stringify(immutableInput);
scheduler.createSchedule(immutableInput);
check(9, JSON.stringify(immutableInput) === beforeInput, "Scheduler does not mutate input");
const deepSchedule = schedule();
deepSchedule.selectedItems[0].knowledgePointIds.push("pollution");
check(10, !schedule().selectedItems[0].knowledgePointIds.includes("pollution"), "Schedule output is deep copied");

check(11, scheduler.createSchedule({ weaknesses: [weakness], evidenceEvents: [rawWrong], resolutionHistory: [], timezoneOffsetMinutes: 0 }).diagnostics.some((e) => e.field === "now"), "missing now rejected");
check(12, scheduler.createSchedule(makeInput({ now: "not-a-date" })).diagnostics.some((e) => e.field === "now"), "invalid now rejected");
check(13, scheduler.createSchedule(makeInput({ timezoneOffsetMinutes: 1.5 })).diagnostics.some((e) => e.field === "timezoneOffsetMinutes"), "non-integer timezone offset rejected");
check(14, scheduler.createSchedule(makeInput({ timezoneOffsetMinutes: 900 })).diagnostics.some((e) => e.field === "timezoneOffsetMinutes"), "out-of-range timezone offset rejected");
check(15, schedule({ weaknesses: [{ ...weakness, type: "grammar" }] }).diagnostics.some((d) => d.reason === "invalid_or_unsupported_weakness"), "non-listening weakness ignored with diagnostics");
check(16, schedule({ weaknesses: [{ ...weakness, relatedChunkId: "listening:wrong" }] }).diagnostics.some((d) => d.reason === "invalid_or_unsupported_weakness"), "mismatched weakness key ignored");
check(17, schedule({ weaknesses: [{ ...weakness, knowledgePointIds: [], knowledgePointId: null }] }).diagnostics.some((d) => d.reason === "invalid_or_unsupported_weakness"), "empty KP weakness ignored");

check(18, schedule({ now: "2026-07-14T16:30:00.000Z", timezoneOffsetMinutes: -480 }).localDayKey === "2026-07-15", "UTC to positive local day crosses forward");
check(19, schedule({ now: "2026-07-14T01:30:00.000Z", timezoneOffsetMinutes: 480 }).localDayKey === "2026-07-13", "positive offset moves local day backward");
check(20, schedule({ now: "2026-07-14T18:00:00.000Z", timezoneOffsetMinutes: -480 }).localDayKey === "2026-07-15", "negative offset moves local day forward");
const previousDayEvent = runtimeEvent("day-prev", "reinforcement", false, "2026-07-14T15:59:00.000Z");
check(21, schedule({ evidenceEvents: [rawWrong, previousDayEvent], now: "2026-07-14T16:01:00.000Z", timezoneOffsetMinutes: -480 }).usage.totalSessions === 0, "local midnight resets budget");

const sameSessionWrong = runtimeEvent("same-a", "reinforcement", false, "2026-07-14T01:10:00.000Z", { metadata: { ...runtimeEvent("same-a", "reinforcement", false, "2026-07-14T01:10:00.000Z").metadata, runtimeSessionId: "same-session" } });
const sameSessionWrong2 = runtimeEvent("same-b", "reinforcement", false, "2026-07-14T01:11:00.000Z", { metadata: { ...runtimeEvent("same-b", "reinforcement", false, "2026-07-14T01:11:00.000Z").metadata, runtimeSessionId: "same-session" } });
check(22, schedule({ evidenceEvents: [rawWrong, sameSessionWrong, sameSessionWrong2] }).usage.totalSessions === 1, "same session multiple wrong counts once");
const sameSessionCorrect = runtimeEvent("same-c", "reinforcement", true, "2026-07-14T01:12:00.000Z", { metadata: { ...runtimeEvent("same-c", "reinforcement", true, "2026-07-14T01:12:00.000Z").metadata, runtimeSessionId: "same-session" } });
check(23, schedule({ evidenceEvents: [rawWrong, sameSessionWrong, sameSessionCorrect] }).items[0].flowState === "reassessment_ready", "same session wrong to correct final result succeeds");
check(24, schedule({ evidenceEvents: [rawWrong, runtimeEvent("s1", "reinforcement", false, "2026-07-14T01:10:00.000Z"), runtimeEvent("s2", "reinforcement", false, "2026-07-14T01:12:00.000Z")] }).usage.totalSessions === 2, "different sessions count separately");
check(25, schedule({ evidenceEvents: [rawWrong] }).usage.totalSessions === 0, "raw lesson wrong does not count budget");
const mixedUsage = schedule({ evidenceEvents: [rawWrong, runtimeEvent("r1", "reinforcement", true, "2026-07-14T01:10:00.000Z"), runtimeEvent("ra1", "reassessment", false, "2026-07-14T01:12:00.000Z")] }).usage;
check(26, mixedUsage.reinforcementSessions === 1 && mixedUsage.reassessmentSessions === 1, "reinforcement and reassessment usage split");
const conflictPurpose = runtimeEvent("conflict", "reinforcement", false, "2026-07-14T01:10:00.000Z", { metadata: { ...runtimeEvent("conflict", "reinforcement", false, "2026-07-14T01:10:00.000Z").metadata, runtimeSessionId: "conflict-session" } });
const conflictPurpose2 = runtimeEvent("conflict2", "reassessment", false, "2026-07-14T01:11:00.000Z", { metadata: { ...runtimeEvent("conflict2", "reassessment", false, "2026-07-14T01:11:00.000Z").metadata, runtimeSessionId: "conflict-session" } });
check(27, schedule({ evidenceEvents: [rawWrong, conflictPurpose, conflictPurpose2] }).usage.diagnostics.some((d) => d.reason === "session_purpose_conflict"), "session purpose conflict diagnostics");
const conflictContext2 = runtimeEvent("conflict-context", "reinforcement", false, "2026-07-14T01:11:00.000Z", { lessonId: "pre-a1-999", metadata: { ...runtimeEvent("conflict-context", "reinforcement", false, "2026-07-14T01:11:00.000Z").metadata, runtimeSessionId: "context-session" } });
check(28, schedule({ evidenceEvents: [rawWrong, runtimeEvent("context-a", "reinforcement", false, "2026-07-14T01:10:00.000Z", { metadata: { ...runtimeEvent("context-a", "reinforcement", false, "2026-07-14T01:10:00.000Z").metadata, runtimeSessionId: "context-session" } }), conflictContext2] }).usage.diagnostics.some((d) => d.reason === "session_context_conflict"), "session context conflict diagnostics");

check(29, schedule().selectedItems[0].dueReason === "raw_wrong", "new raw wrong immediately due");
check(30, schedule({ evidenceEvents: [rawWrong, runtimeEvent("rein-ok", "reinforcement", true, "2026-07-14T01:10:00.000Z")] }).selectedItems[0].purpose === "reassessment", "reinforcement correct makes reassessment immediately due");
check(31, schedule({ evidenceEvents: [rawWrong, runtimeEvent("rf1", "reinforcement", false, "2026-07-14T01:10:00.000Z")], now: "2026-07-14T01:10:00.000Z" }).selectedItems[0].status === "eligible", "first reinforcement failed session immediately due");
check(32, relaxedSchedule({ evidenceEvents: [rawWrong, runtimeEvent("rf1", "reinforcement", false, "2026-07-14T01:10:00.000Z"), runtimeEvent("rf2", "reinforcement", false, "2026-07-14T01:20:00.000Z")], now: "2026-07-14T01:24:00.000Z" }).deferredItems[0].dueAt === "2026-07-14T01:25:00.000Z", "second reinforcement failure cooldown 5 minutes");
check(33, relaxedSchedule({ evidenceEvents: [rawWrong, runtimeEvent("rf1", "reinforcement", false, "2026-07-14T01:00:00.000Z"), runtimeEvent("rf2", "reinforcement", false, "2026-07-14T01:10:00.000Z"), runtimeEvent("rf3", "reinforcement", false, "2026-07-14T01:20:00.000Z")], now: "2026-07-14T01:30:00.000Z" }).deferredItems[0].dueAt === "2026-07-14T01:35:00.000Z", "third reinforcement failure cooldown 15 minutes");
check(34, relaxedSchedule({ evidenceEvents: [rawWrong, runtimeEvent("rf1", "reinforcement", false, "2026-07-14T01:00:00.000Z"), runtimeEvent("rf2", "reinforcement", false, "2026-07-14T01:10:00.000Z"), runtimeEvent("rf3", "reinforcement", false, "2026-07-14T01:20:00.000Z"), runtimeEvent("rf4", "reinforcement", false, "2026-07-14T01:30:00.000Z")], now: "2026-07-14T02:00:00.000Z" }).deferredItems[0].dueAt === "2026-07-14T02:30:00.000Z", "fourth reinforcement failure cooldown 60 minutes");
check(35, relaxedSchedule({ evidenceEvents: [rawWrong, runtimeEvent("ra-f1", "reassessment", false, "2026-07-14T01:10:00.000Z")], now: "2026-07-14T01:20:00.000Z" }).deferredItems[0].dueAt === "2026-07-14T01:40:00.000Z", "first reassessment failure cooldown 30 minutes");
check(36, relaxedSchedule({ evidenceEvents: [rawWrong, runtimeEvent("ra-f1", "reassessment", false, "2026-07-14T01:00:00.000Z"), runtimeEvent("ra-f2", "reassessment", false, "2026-07-14T02:00:00.000Z")], now: "2026-07-14T03:00:00.000Z" }).deferredItems[0].dueAt === "2026-07-14T04:00:00.000Z", "second reassessment failure cooldown 2 hours");
check(37, relaxedSchedule({ evidenceEvents: [rawWrong, runtimeEvent("ra-f1", "reassessment", false, "2026-07-14T01:00:00.000Z"), runtimeEvent("ra-f2", "reassessment", false, "2026-07-14T02:00:00.000Z"), runtimeEvent("ra-f3", "reassessment", false, "2026-07-14T03:00:00.000Z")], now: "2026-07-14T05:00:00.000Z" }).deferredItems[0].dueAt === "2026-07-14T09:00:00.000Z", "third reassessment failure cooldown 6 hours");
check(38, relaxedSchedule({ evidenceEvents: [rawWrong, runtimeEvent("ra-f1", "reassessment", false, "2026-07-14T01:00:00.000Z"), runtimeEvent("ra-f2", "reassessment", false, "2026-07-14T02:00:00.000Z"), runtimeEvent("ra-f3", "reassessment", false, "2026-07-14T03:00:00.000Z"), runtimeEvent("ra-f4", "reassessment", false, "2026-07-14T04:00:00.000Z")], now: "2026-07-14T12:00:00.000Z" }).deferredItems[0].dueAt === "2026-07-15T04:00:00.000Z", "fourth reassessment failure cooldown 24 hours");
check(39, relaxedSchedule({ evidenceEvents: [rawWrong, runtimeEvent("rf2-a", "reinforcement", false, "2026-07-14T01:00:00.000Z"), runtimeEvent("rf2-b", "reinforcement", false, "2026-07-14T01:10:00.000Z")], now: "2026-07-14T01:14:59.000Z" }).deferredItems[0].status === "not_due", "not due before boundary");
check(40, relaxedSchedule({ evidenceEvents: [rawWrong, runtimeEvent("rf-bound-a", "reinforcement", false, "2026-07-14T01:00:00.000Z"), runtimeEvent("rf-bound-b", "reinforcement", false, "2026-07-14T01:10:00.000Z")], now: "2026-07-14T01:15:00.000Z" }).selectedItems[0].status === "eligible", "eligible at boundary");
check(41, schedule({ evidenceEvents: [{ ...rawWrong, timestamp: "bad" }] }).items[0].status === "invalid", "invalid timing without legal timestamp");
check(42, schedule({ evidenceEvents: [rawWrong, runtimeEvent("oldfail", "reassessment", false, "2026-07-14T01:10:00.000Z"), { ...rawWrong, id: "raw-new", timestamp: "2026-07-14T02:00:00.000Z" }], now: "2026-07-14T02:01:00.000Z" }).selectedItems[0].status === "eligible", "new raw wrong resets old failure count");
check(43, schedule({ evidenceEvents: [rawWrong, runtimeEvent("oldfail2", "reassessment", false, "2026-07-14T01:10:00.000Z"), { ...rawWrong, id: "raw-new-2", timestamp: "2026-07-14T02:00:00.000Z" }], now: "2026-07-14T02:01:00.000Z" }).selectedItems[0].dueAt === "2026-07-14T02:00:00.000Z", "old cycle failure does not delay new cycle");
check(44, schedule({ evidenceEvents: [rawWrong, runtimeEvent("res-rf", "reinforcement", true, "2026-07-14T01:10:00.000Z"), runtimeEvent("res-ra", "reassessment", true, "2026-07-14T01:11:00.000Z")] }).resolutionPendingItems[0].status === "resolution_pending", "resolved projection becomes resolution_pending");
check(45, schedule({ evidenceEvents: [rawWrong, runtimeEvent("res-rf2", "reinforcement", true, "2026-07-14T01:10:00.000Z"), runtimeEvent("res-ra2", "reassessment", true, "2026-07-14T01:11:00.000Z")] }).selectedItems.length === 0, "resolved item is not selected");

check(46, schedule({ evidenceEvents: [rawWrong, runtimeEvent("b1", "reinforcement", false, "2026-07-14T01:00:00.000Z"), runtimeEvent("b2", "reinforcement", false, "2026-07-14T01:01:00.000Z"), runtimeEvent("b3", "reinforcement", false, "2026-07-14T01:02:00.000Z"), runtimeEvent("b4", "reassessment", false, "2026-07-14T01:03:00.000Z"), runtimeEvent("b5", "reassessment", false, "2026-07-14T01:04:00.000Z")], now: "2026-07-15T02:00:00.000Z" }).usage.remaining.totalSessions === 5, "budget is local-day scoped");
check(47, schedule({ evidenceEvents: [rawWrong, runtimeEvent("br1", "reinforcement", false, "2026-07-14T01:00:00.000Z"), runtimeEvent("br2", "reinforcement", false, "2026-07-14T01:01:00.000Z"), runtimeEvent("br3", "reinforcement", false, "2026-07-14T01:02:00.000Z")] }).usage.remaining.reinforcementSessions === 0, "reinforcement budget 3");
check(48, schedule({ evidenceEvents: [rawWrong, runtimeEvent("ba1", "reassessment", false, "2026-07-14T01:00:00.000Z"), runtimeEvent("ba2", "reassessment", false, "2026-07-14T01:01:00.000Z")] }).usage.remaining.reassessmentSessions === 0, "reassessment budget 2");
check(49, schedule({ evidenceEvents: [rawWrong, runtimeEvent("bw1", "reinforcement", false, "2026-07-14T01:00:00.000Z"), runtimeEvent("bw2", "reassessment", false, "2026-07-14T01:01:00.000Z")] }).items[0].status === "budget_blocked", "per weakness budget 2");
check(50, schedule({ evidenceEvents: [rawWrong, sameSessionWrong, sameSessionWrong2] }).usage.byWeakness[weakness.relatedChunkId].totalSessions === 1, "same session not duplicated in weakness budget");
const reassessmentWeakness = { ...weakness, relatedChunkId: "listening:pre-a1-001:listen-choice-3", taskId: "listen-choice-3", knowledgePointIds: ["kp-pre-a1-001-listening-variants"] };
const reassessmentRaw = { ...rawWrong, id: "raw-r3", taskId: "listen-choice-3" };
const reassessmentReadyEvents = [reassessmentRaw, runtimeEvent("rf-ready", "reinforcement", true, "2026-07-14T01:10:00.000Z", { taskId: "listen-choice-3" })];
check(51, schedule({ weaknesses: [weakness, reassessmentWeakness], evidenceEvents: [rawWrong, runtimeEvent("rr1", "reinforcement", false, "2026-07-14T01:00:00.000Z"), runtimeEvent("rr2", "reinforcement", false, "2026-07-14T01:01:00.000Z"), runtimeEvent("rr3", "reinforcement", false, "2026-07-14T01:02:00.000Z"), ...reassessmentReadyEvents], now: "2026-07-14T02:00:00.000Z" }).selectedItems.some((item) => item.purpose === "reassessment"), "reassessment still selectable when reinforcement budget full");
check(52, schedule({ weaknesses: [weakness, reassessmentWeakness], evidenceEvents: [rawWrong, runtimeEvent("ar1", "reassessment", false, "2026-07-14T01:00:00.000Z"), runtimeEvent("ar2", "reassessment", false, "2026-07-14T01:01:00.000Z"), { ...reassessmentRaw, id: "raw-reinforce-other" }], now: "2026-07-14T02:00:00.000Z" }).selectedItems.some((item) => item.purpose === "reinforcement"), "reinforcement still selectable when reassessment budget full");
check(53, Object.values(schedule({ evidenceEvents: [rawWrong, runtimeEvent("x1", "reinforcement", false, "2026-07-14T01:00:00.000Z"), runtimeEvent("x2", "reinforcement", false, "2026-07-14T01:01:00.000Z"), runtimeEvent("x3", "reinforcement", false, "2026-07-14T01:02:00.000Z"), runtimeEvent("x4", "reinforcement", false, "2026-07-14T01:03:00.000Z")] }).usage.remaining).every((value) => value >= 0), "remaining never negative");
check(54, schedule({ weaknesses: [weakness, reassessmentWeakness], evidenceEvents: [rawWrong, ...reassessmentReadyEvents], now: "2026-07-14T02:00:00.000Z" }).selectedItems[0].purpose === "reassessment", "reassessment priority wins");
check(55, schedule({ weaknesses: [weakness, { ...reassessmentWeakness, severity: "low" }], evidenceEvents: [rawWrong, reassessmentRaw], now: "2026-07-14T02:00:00.000Z" }).selectedItems[0].weaknessKey === weakness.relatedChunkId, "medium severity beats low");
check(56, schedule({ weaknesses: [{ ...weakness, evidenceCount: 999 }, { ...reassessmentWeakness, evidenceCount: 1 }], evidenceEvents: [rawWrong, reassessmentRaw], now: "2026-07-14T02:00:00.000Z" }).selectedItems[0].priorityScore - schedule({ weaknesses: [{ ...weakness, evidenceCount: 1 }, { ...reassessmentWeakness, evidenceCount: 1 }], evidenceEvents: [rawWrong, reassessmentRaw], now: "2026-07-14T02:00:00.000Z" }).selectedItems[0].priorityScore <= 20, "evidenceCount bonus capped");
check(57, schedule({ now: "2026-07-15T02:00:00.000Z" }).selectedItems[0].priorityScore - schedule({ now: "2026-07-14T01:01:00.000Z" }).selectedItems[0].priorityScore <= 20, "overdue bonus capped");
check(58, schedule({ evidenceEvents: [rawWrong, runtimeEvent("penalty", "reinforcement", false, "2026-07-14T01:10:00.000Z")], now: "2026-07-14T01:10:00.000Z" }).selectedItems[0].priorityScore < schedule().selectedItems[0].priorityScore, "same-day practice penalty applies");
const tieA = { ...weakness, relatedChunkId: "listening:pre-a1-001:a", taskId: "a" };
const tieB = { ...weakness, relatedChunkId: "listening:pre-a1-001:b", taskId: "b" };
check(59, schedule({ weaknesses: [tieB, tieA], evidenceEvents: [{ ...rawWrong, taskId: "a" }, { ...rawWrong, id: "raw-b", taskId: "b" }] }).selectedItems[0].weaknessKey === "listening:pre-a1-001:a", "tie uses weaknessKey stable sort");
check(60, JSON.stringify(schedule().selectedItems.map((item) => item.rank)) === JSON.stringify(schedule().selectedItems.map((item) => item.rank)), "same input rank stable");
check(61, !/sort\s*\(\s*\(\s*\)\s*=>\s*Math\.random/.test(schedulerSrc), "no random sorting");
check(62, schedule({ evidenceEvents: [rawWrong, runtimeEvent("wcap1", "reinforcement", false, "2026-07-14T01:00:00.000Z"), runtimeEvent("wcap2", "reassessment", false, "2026-07-14T01:01:00.000Z")] }).items[0].dueReason === "daily_weakness_budget_exhausted", "same weakness blocked after 2 sessions");
check(63, schedule({ weaknesses: [weakness, reassessmentWeakness], evidenceEvents: [rawWrong, runtimeEvent("wcap3", "reinforcement", false, "2026-07-14T01:00:00.000Z"), runtimeEvent("wcap4", "reassessment", false, "2026-07-14T01:01:00.000Z"), reassessmentRaw], now: "2026-07-14T02:00:00.000Z" }).selectedItems[0].weaknessKey === reassessmentWeakness.relatedChunkId, "other due weakness selected when first capped");
check(64, schedule({ weaknesses: [weakness, reassessmentWeakness], evidenceEvents: [rawWrong, reassessmentRaw] }).selectedItems.length <= schedulerMod.DEFAULT_ADAPTIVE_REINFORCEMENT_POLICY.maxSelectedItems, "selected items respect policy cap");
check(65, schedule({ weaknesses: [weakness, reassessmentWeakness], evidenceEvents: [rawWrong, reassessmentRaw] }).nextItem.scheduleItemId === schedule({ weaknesses: [weakness, reassessmentWeakness], evidenceEvents: [rawWrong, reassessmentRaw] }).selectedItems[0].scheduleItemId, "nextItem is first selected item");
const ready = schedule({ evidenceEvents: [rawWrong, runtimeEvent("ready", "reinforcement", true, "2026-07-14T01:10:00.000Z")] }).selectedItems[0];
check(66, ready.excludeResourceIds.includes("practice-listen-pre-a1-001-coffee-order-reinforce-1"), "State Machine exclusions preserved");
check(67, !JSON.stringify(ready).includes("correctAnswer"), "Scheduler does not generate Registry resource or task");
const projectedBefore = JSON.stringify(ready.projectedState);
ready.projectedState.status = "pollution";
check(68, JSON.stringify(schedule({ evidenceEvents: [rawWrong, runtimeEvent("ready2", "reinforcement", true, "2026-07-14T01:10:00.000Z")] }).selectedItems[0].projectedState) !== JSON.stringify(ready.projectedState) && projectedBefore.includes("reassessment_ready"), "projected state output is copy");
check(69, schedule().selectedItems[0].scheduleItemId === schedule().selectedItems[0].scheduleItemId, "scheduleItemId stable");
check(70, schedule({ weaknesses: [{ ...weakness, relatedChunkId: "listening:a:b:c", relatedLessonId: "a:b", taskId: "c" }], evidenceEvents: [{ ...rawWrong, lessonId: "a:b", taskId: "c" }] }).items[0].scheduleItemId.includes("weakness=listening%3Aa%3Ab%3Ac"), "scheduleItemId encodes dynamic parts");

if (failed.length) {
  console.log(`Adaptive Reinforcement Scheduler checks: ${passed.length}/${passed.length + failed.length}`);
  for (const line of failed) console.log(line);
  process.exit(1);
}

console.log(`Adaptive Reinforcement Scheduler checks: ${passed.length}/${passed.length}`);
console.log("All adaptive reinforcement scheduler checks passed");
