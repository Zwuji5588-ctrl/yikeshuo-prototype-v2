import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";

const ROOT = process.cwd();
const require = createRequire(import.meta.url);
const EXPECTED_BRANCH = "codex/lesson-ability-growth-badge-v1";
const verifierCache = new Map();

function exists(relativePath) {
  return fs.existsSync(path.join(ROOT, relativePath));
}

function read(relativePath) {
  return fs.readFileSync(path.join(ROOT, relativePath), "utf8");
}

function run(command, args, options = {}) {
  return spawnSync(command, args, {
    cwd: ROOT,
    encoding: "utf8",
    maxBuffer: 32 * 1024 * 1024,
    timeout: options.timeout || 180000,
    env: { ...process.env, ...(options.env || {}) }
  });
}

function compactOutput(result) {
  const lines = `${result.stdout || ""}\n${result.stderr || ""}`
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  const useful = lines.filter((line) => /(?:FAIL|Failed:|Passed:|Total:|checks passed|\/\d+$)/i.test(line));
  return (useful.length ? useful : lines).slice(-4).join(" | ") || `exit code ${result.status}`;
}

function runVerifier(relativePath) {
  if (verifierCache.has(relativePath)) return verifierCache.get(relativePath);
  if (!exists(relativePath)) {
    const missing = { path: relativePath, missing: true, passed: false, status: null, summary: "verifier file is missing" };
    verifierCache.set(relativePath, missing);
    return missing;
  }
  const result = run(process.execPath, [relativePath]);
  const record = {
    path: relativePath,
    missing: false,
    passed: result.status === 0,
    status: result.status,
    summary: compactOutput(result)
  };
  verifierCache.set(relativePath, record);
  return record;
}

function git(args) {
  return run("git", args, { timeout: 30000 });
}

function check(ok, reason, status = "FAIL") {
  return { ok: Boolean(ok), reason, status };
}

function getRegisteredScripts() {
  const source = read("scripts/verify-all.mjs");
  const scripts = [];
  for (const match of source.matchAll(/"(scripts\/verify-[^"]+\.mjs)"/g)) {
    if (!scripts.includes(match[1])) scripts.push(match[1]);
  }
  return scripts;
}

function getAllVerifierScripts() {
  return fs.readdirSync(path.join(ROOT, "scripts"))
    .filter((name) => /^verify-.*\.mjs$/.test(name))
    .map((name) => `scripts/${name}`)
    .filter((name) => ![
      "scripts/verify-all.mjs",
      "scripts/verify-pre-flutter-readiness-v1.mjs"
    ].includes(name))
    .sort();
}

function courseDisplayChecks() {
  const domain = require("../js/domain/course-content/course-content-domain.js");
  const lessons = domain.getAllLessonIds().map((lessonId) => domain.getLesson(lessonId));
  return [
    check(lessons.length > 0, "CourseContentDomain must expose at least one formal lesson"),
    check(lessons.every((lesson) => typeof lesson?.shortTitle === "string" && /[\u3400-\u9fff]/u.test(lesson.shortTitle.trim())), "every formal lesson must have a Chinese shortTitle")
  ];
}

function formalCourseExecutionChecks() {
  const domain = require("../js/domain/course-content/course-content-domain.js");
  const lessons = domain.getAllLessonIds().map((lessonId) => domain.getLesson(lessonId));
  const missing = lessons.filter((lesson) => {
    const lessonId = lesson?.lessonId || lesson?.id;
    return !Array.isArray(lesson?.microTasks) || lesson.microTasks.length === 0
      ? (!Array.isArray(lesson?.steps) || lesson.steps.length === 0) && domain.getTasksByLesson(lessonId).length === 0
      : false;
  });
  return [
    check(missing.length === 0, `formal lessons without executable tasks: ${missing.map((lesson) => lesson.lessonId || lesson.id).join(", ") || "none"}`)
  ];
}

function workspaceChecks() {
  const branch = git(["branch", "--show-current"]);
  const diff = git(["diff", "--check"]);
  return [
    check(branch.status === 0 && branch.stdout.trim() === EXPECTED_BRANCH, `current branch must be ${EXPECTED_BRANCH}`),
    check(diff.status === 0, "git diff --check must pass"),
    check(!exists("flutter_app") && !exists("pubspec.yaml"), "no Flutter project or pubspec may exist in this phase")
  ];
}

function gitFinalizationChecks() {
  const branch = git(["branch", "--show-current"]);
  const diff = git(["diff", "--check"]);
  const status = git(["status", "--porcelain"]);
  const unsafe = (status.stdout || "").split(/\r?\n/).filter((line) => /(?:\.png|\.jpe?g|\.log|\.tmp|docs\/)/i.test(line));
  return [
    check(branch.status === 0 && branch.stdout.trim() === EXPECTED_BRANCH, "final branch must remain the PF feature branch"),
    check(diff.status === 0, "final diff whitespace check must pass"),
    check(unsafe.length === 0, `no docs, screenshots, logs, or temp files may be pending (${unsafe.join(", ") || "none"})`),
    check(status.status === 0 && status.stdout.trim() === "", "working tree must be clean before final push", "BLOCKED")
  ];
}

const GATES = [
  { id: "PF-01", name: "当前工作区和架构基线", verifiers: ["scripts/verify-architecture-verification-guard.mjs"], checks: workspaceChecks },
  { id: "PF-02", name: "四 Tab 和导航", verifiers: ["scripts/verify-lesson-review-navigation-v1.mjs", "scripts/verify-app-wide-feature-linkage-runtime.mjs"] },
  { id: "PF-03", name: "首页完整性", verifiers: ["scripts/verify-home-learning-state.mjs", "scripts/verify-home-runtime-wiring.mjs", "scripts/verify-home-page-information-integration.mjs"] },
  { id: "PF-04", name: "Lesson Page Display Contract", verifiers: ["scripts/verify-lesson-page-single-action-layout.mjs"], checks: courseDisplayChecks },
  { id: "PF-05", name: "所有正式课程数据完整性", verifiers: ["scripts/verify-course-content-domain.mjs", "scripts/verify-content-style-schema-standard.mjs"] },
  { id: "PF-06", name: "所有正式课程可执行性", verifiers: ["scripts/verify-formal-course-executable-contract-v1.mjs", "scripts/verify-coffee-lesson-executable-runtime-v1.mjs"], checks: formalCourseExecutionChecks },
  { id: "PF-07", name: "课程导航、回退和草稿", verifiers: ["scripts/verify-lesson-review-navigation-v1.mjs", "scripts/verify-lesson-completion-finalization-v1.mjs", "scripts/verify-storage-key-compatibility-migration.mjs"] },
  { id: "PF-08", name: "音频、录音、提示和解析", verifiers: ["scripts/verify-lesson-slow-hint-runtime-v1.mjs", "scripts/verify-coffee-lesson-executable-runtime-v1.mjs", "scripts/verify-speech-capability-adapter.mjs"] },
  { id: "PF-09", name: "课程完成事务", verifiers: ["scripts/verify-lesson-completion-finalization-v1.mjs", "scripts/verify-lesson-completion-pipeline.mjs"] },
  { id: "PF-10", name: "全局能力值", verifiers: ["scripts/verify-ability-growth-score-runtime.mjs", "scripts/verify-user-data-binding.mjs", "scripts/verify-real-runtime-data-display-binding.mjs"] },
  { id: "PF-11", name: "A1 1000 分模型", verifiers: ["scripts/verify-ability-growth-score-runtime.mjs"] },
  { id: "PF-12", name: "顶部任务位置和阶段能力条", verifiers: ["scripts/verify-top-progress-stage-ability-contract-v1.mjs"] },
  { id: "PF-13", name: "Evidence Pipeline", verifiers: ["scripts/verify-learning-evidence-event-pipeline.mjs", "scripts/verify-evidence-attribution-guard.mjs", "scripts/verify-learning-evidence-contract-calibration-lite.mjs"] },
  { id: "PF-14", name: "Memory Scheduling", verifiers: ["scripts/verify-memory-scheduling.mjs", "scripts/verify-memory-scheduling-phase-2d.mjs"] },
  { id: "PF-15", name: "Curriculum-aware Reinforcement", verifiers: ["scripts/verify-curriculum-aware-reinforcement.mjs", "scripts/verify-adaptive-reinforcement-scheduler.mjs"] },
  { id: "PF-16", name: "Cross-Lesson Recall Network", verifiers: ["scripts/verify-cross-lesson-recall-network.mjs"] },
  { id: "PF-17", name: "Practice Resource Pool Binding", verifiers: ["scripts/verify-practice-resource-pool-binding.mjs", "scripts/verify-practice-resource-registry.mjs", "scripts/verify-candidate-materializer-practice-session.mjs"] },
  { id: "PF-18", name: "Stage、Weakness、Practice Engine", verifiers: ["scripts/verify-stage-progression-reinforcement-flow.mjs", "scripts/verify-learning-engines.mjs", "scripts/verify-reinforcement-reassessment-state-machine.mjs"] },
  { id: "PF-19", name: "练习页全部暴露模块", verifiers: ["scripts/verify-practice-module-framework.mjs", "scripts/verify-practice-runtime-wiring.mjs", "scripts/verify-practice-page-information-integration.mjs"] },
  { id: "PF-20", name: "阅读和词汇流水线", verifiers: ["scripts/verify-reading-data-unification.mjs", "scripts/verify-reading-runtime-wiring.mjs", "scripts/verify-reading-vocabulary-practice-pipeline.mjs", "scripts/verify-vocabulary-runtime-wiring.mjs"] },
  { id: "PF-21", name: "我的页面和成长数据", verifiers: ["scripts/verify-profile-data-unification.mjs", "scripts/verify-profile-growth-summary.mjs", "scripts/verify-profile-runtime-wiring.mjs", "scripts/verify-user-data-binding.mjs"] },
  { id: "PF-22", name: "状态持久化和数据迁移", verifiers: ["scripts/verify-local-persistence-adapter.mjs", "scripts/verify-storage-key-compatibility-migration.mjs"] },
  { id: "PF-23", name: "Mock Capability Boundary", verifiers: ["scripts/verify-mock-capability-boundary.mjs", "scripts/verify-speech-capability-adapter.mjs"] },
  { id: "PF-24", name: "Flutter-ready Model Extraction", verifiers: ["scripts/verify-flutter-ready-model-extraction.mjs"] },
  { id: "PF-25", name: "移动端布局和安全区", verifiers: ["scripts/verify-mobile-layout-safety-v1.mjs"] },
  { id: "PF-26", name: "可访问性和交互语义", verifiers: ["scripts/verify-accessibility-interaction-contract-v1.mjs"] },
  { id: "PF-27", name: "性能与资源生命周期", verifiers: ["scripts/verify-resource-lifecycle-v1.mjs"] },
  { id: "PF-28", name: "空状态、错误状态和加载状态", verifiers: ["scripts/verify-ui-state-contract-v1.mjs"] },
  { id: "PF-29", name: "全部可点击元素行为", verifiers: ["scripts/verify-clickable-behavior-contract-v1.mjs"] },
  { id: "PF-30", name: "自动化用户完整走查", verifiers: ["scripts/verify-automated-user-walkthrough-v1.mjs"] },
  { id: "PF-31", name: "产品经理第一轮优化", verifiers: ["scripts/verify-product-optimization-round-v1.mjs"] },
  { id: "PF-32", name: "必要时第二轮优化", verifiers: ["scripts/verify-product-optimization-round-2-v1.mjs"] },
  { id: "PF-33", name: "所有专项 verifier", dynamicVerifiers: getAllVerifierScripts },
  { id: "PF-34", name: "verify-all", dynamicVerifiers: () => getRegisteredScripts().filter((script) => !["scripts/verify-pre-flutter-readiness-v1.mjs"].includes(script)) },
  { id: "PF-35", name: "git 和最终推送条件", checks: gitFinalizationChecks }
];

function evaluateGate(gate) {
  const verifierPaths = [...(gate.verifiers || []), ...(gate.dynamicVerifiers ? gate.dynamicVerifiers() : [])];
  const verifiers = [...new Set(verifierPaths)].map(runVerifier);
  const checks = gate.checks ? gate.checks() : [];
  const missing = verifiers.filter((item) => item.missing);
  const failed = verifiers.filter((item) => !item.missing && !item.passed);
  const failedChecks = checks.filter((item) => !item.ok);
  let status = "PASS";
  if (failed.length || failedChecks.some((item) => item.status !== "BLOCKED")) status = "FAIL";
  else if (missing.length || failedChecks.length) status = "BLOCKED";
  const reasons = [
    ...missing.map((item) => `missing ${item.path}`),
    ...failed.map((item) => `${item.path}: ${item.summary}`),
    ...failedChecks.map((item) => item.reason)
  ];
  return { ...gate, status, verifiers, reasons };
}

const results = GATES.map(evaluateGate);
for (const result of results) {
  console.log(`[${result.status}] ${result.id} ${result.name}`);
  for (const reason of result.reasons) console.log(`  reason: ${reason}`);
  for (const verifier of result.verifiers) {
    console.log(`  verifier: ${verifier.path} => ${verifier.missing ? "BLOCKED" : verifier.passed ? "PASS" : "FAIL"}`);
  }
}

const counts = results.reduce((acc, result) => {
  acc[result.status] += 1;
  return acc;
}, { PASS: 0, FAIL: 0, BLOCKED: 0 });
const next = results.find((result) => result.status !== "PASS");
console.log("");
console.log(`Pre-Flutter Readiness Summary: PASS ${counts.PASS} | FAIL ${counts.FAIL} | BLOCKED ${counts.BLOCKED}`);
console.log(`Next gate: ${next ? `${next.id} ${next.name}` : "none"}`);

if (next) process.exit(1);
process.exit(0);
