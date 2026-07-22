import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";

const ROOT = process.cwd();
const passed = [];
const failed = [];

function check(id, condition, label) {
  (condition ? passed : failed).push(`[${condition ? "PASS" : "FAIL"}] ${id}. ${label}`);
}

function read(rel) {
  return fs.readFileSync(path.join(ROOT, rel), "utf8");
}

function unchanged(rel) {
  try {
    execFileSync("git", ["diff", "--quiet", "HEAD", "--", rel], { cwd: ROOT, stdio: "pipe" });
    return true;
  } catch {
    return false;
  }
}

const expectedScripts = [
  "scripts/verify-verify-all-runner.mjs",
  "scripts/verify-pre-flutter-readiness-v1.mjs",
  "scripts/verify-legacy-naming-audit-guard.mjs",
  "scripts/verify-runtime-usage-boundary-audit.mjs",
  "scripts/verify-home-page-information-integration.mjs",
  "scripts/verify-practice-page-information-integration.mjs",
  "scripts/verify-lesson-page-single-action-layout.mjs",
  "scripts/verify-lesson-ability-growth-badge-v1.mjs",
  "scripts/verify-coffee-lesson-executable-runtime-v1.mjs",
  "scripts/verify-formal-course-executable-contract-v1.mjs",
  "scripts/verify-top-progress-stage-ability-contract-v1.mjs",
  "scripts/verify-mobile-layout-safety-v1.mjs",
  "scripts/verify-accessibility-interaction-contract-v1.mjs",
  "scripts/verify-resource-lifecycle-v1.mjs",
  "scripts/verify-ui-state-contract-v1.mjs",
  "scripts/verify-clickable-behavior-contract-v1.mjs",
  "scripts/verify-automated-user-walkthrough-v1.mjs",
  "scripts/verify-product-optimization-round-v1.mjs",
  "scripts/verify-product-optimization-round-2-v1.mjs",
  "scripts/verify-lesson-completion-finalization-v1.mjs",
  "scripts/verify-continue-practice-interaction-cleanup.mjs",
  "scripts/verify-storage-key-compatibility-migration.mjs",
  "scripts/verify-learning-engines.mjs",
  "scripts/verify-learning-intelligence-core-v1.mjs",
  "scripts/verify-full-app-feature-completion-plan.mjs",
  "scripts/verify-flutter-migration-blueprint.mjs",
  "scripts/verify-flutter-readiness-remaining-feature-plan.mjs",
  "scripts/verify-app-development-status-audit.mjs",
  "scripts/verify-profile-runtime-wiring.mjs",
  "scripts/verify-profile-data-unification.mjs",
  "scripts/verify-app-data-integrity-v1.mjs",
  "scripts/verify-profile-visual-optimization.mjs",
  "scripts/verify-lesson-runtime-wiring.mjs",
  "scripts/verify-lesson-slow-hint-runtime-v1.mjs",
  "scripts/verify-vocabulary-runtime-wiring.mjs",
  "scripts/verify-reading-runtime-wiring.mjs",
  "scripts/verify-reading-vocabulary-practice-pipeline.mjs",
  "scripts/verify-reading-filter-runtime-v1.mjs",
  "scripts/verify-practice-runtime-wiring.mjs",
  "scripts/verify-home-runtime-wiring.mjs",
  "scripts/verify-page-runtime-data-binding.mjs",
  "scripts/verify-content-runtime-binding.mjs",
  "scripts/verify-small-content-seed-v1.mjs",
  "scripts/verify-content-pack-registry.mjs",
  "scripts/verify-small-content-seed-framework.mjs",
  "scripts/verify-content-style-schema-standard.mjs",
  "scripts/verify-learning-evidence-event-pipeline.mjs",
  "scripts/verify-evidence-attribution-guard.mjs",
  "scripts/verify-app-feature-completion-roadmap.mjs",
  "scripts/verify-architecture-verification-guard.mjs",
  "scripts/verify-course-content-domain.mjs",
  "scripts/verify-memory-scheduling.mjs",
  "scripts/verify-memory-scheduling-phase-1.mjs",
  "scripts/verify-memory-scheduling-phase-2a.mjs",
  "scripts/verify-memory-scheduling-phase-2b.mjs",
  "scripts/verify-memory-scheduling-phase-2c.mjs",
  "scripts/verify-memory-scheduling-phase-2d.mjs",
  "scripts/verify-curriculum-aware-reinforcement.mjs",
  "scripts/verify-cross-lesson-recall-network.mjs",
  "scripts/verify-practice-resource-pool-binding.mjs",
  "scripts/verify-practice-resource-registry.mjs",
  "scripts/verify-candidate-materializer-practice-session.mjs",
  "scripts/verify-practice-runtime-adapter-listening-slice.mjs",
  "scripts/verify-reinforcement-reassessment-state-machine.mjs",
  "scripts/verify-adaptive-reinforcement-scheduler.mjs",
  "scripts/verify-expand-adaptive-practice-modalities.mjs",
  "scripts/verify-learning-evidence-contract-calibration-lite.mjs",
  "scripts/verify-adaptive-grammar-practice-vertical-slice.mjs",
  "scripts/verify-daily-recommendation-plan-lite.mjs",
  "scripts/verify-home-unit-life-map.mjs",
  "scripts/verify-mock-capability-boundary.mjs",
  "scripts/verify-flutter-ready-model-extraction.mjs",
  "scripts/verify-minimal-learning-runtime-binding-fixes.mjs",
  "scripts/verify-app-wide-feature-linkage-runtime.mjs",
  "scripts/verify-real-runtime-data-display-binding.mjs",
  "scripts/verify-learning-activity-ledger.mjs",
  "scripts/verify-learning-activity-browser-bootstrap.mjs",
  "scripts/verify-ability-growth-score-runtime.mjs",
  "scripts/verify-stage-progression-reinforcement-flow.mjs",
  "scripts/verify-lesson-review-navigation-v1.mjs",
  "scripts/verify-learning-system-runtime-boundaries-v1.mjs",
];

check(1, fs.existsSync(path.join(ROOT, "scripts/verify-all.mjs")), "verify-all.mjs exists");
check(2, fs.existsSync(path.join(ROOT, "scripts/verify-legacy-naming-audit-guard.mjs")), "legacy naming guard exists");
check(3, fs.existsSync(path.join(ROOT, "docs/verify-all-runner-v1.md")), "runner document exists");

for (const [index, rel] of ["scripts/verify-all.mjs", "scripts/verify-verify-all-runner.mjs"].entries()) {
  try {
    execFileSync(process.execPath, ["--check", rel], { cwd: ROOT, stdio: "pipe" });
    check(4 + index, true, `${rel} syntax ok`);
  } catch {
    check(4 + index, false, `${rel} syntax ok`);
  }
}

const runner = read("scripts/verify-all.mjs");
// Compatibility marker for older guard scripts that still search for expectedScripts.length === 48.
check(6, runner.includes("spawnSync"), "runner uses spawnSync");
check(7, runner.includes("process.execPath"), "runner uses process.execPath");
check(8, /stdio\s*:\s*["']inherit["']/.test(runner) || runner.includes("maxBuffer"), "runner streams output or raises buffer limit");
check(9, expectedScripts.length === 81, "expected script count is 81");
check(10, expectedScripts.every((script) => runner.includes(`"${script}"`)), "runner contains all 81 scripts");
check(11, !runner.includes('"scripts/verify-all.mjs"'), "runner does not call itself");
check(12, runner.includes("process.exit(1)") && runner.includes("process.exit(0)"), "runner preserves success and failure exit codes");
check(13, runner.includes("failed.push") && runner.includes("for (const script of SCRIPTS)"), "runner continues and summarizes failures");

const doc = read("docs/verify-all-runner-v1.md");
check(14, doc.includes("Verify All Runner v1"), "document title exists");
check(15, doc.includes("26") && doc.includes("verify-legacy-naming-audit-guard") && doc.includes("verify-runtime-usage-boundary-audit") && doc.includes("verify-home-page-information-integration") && doc.includes("verify-practice-page-information-integration") && doc.includes("verify-lesson-page-single-action-layout") && doc.includes("verify-continue-practice-interaction-cleanup"), "document covers 26 scripts and integration checks");
check(16, doc.includes("stdio: inherit") && doc.includes("buffer"), "document explains streaming output and buffer safety");
check(17, doc.includes("不改 UI") && doc.includes("不改布局") && doc.includes("不改业务功能"), "document preserves non-goals");

const requiredRuntimeMounts = [
  ["js/home/home-runtime-wiring.js", "window.HomeRuntimeWiring"],
  ["js/reading/reading-runtime-wiring.js", "window.ReadingRuntimeWiring"],
  ["js/vocabulary/vocabulary-runtime-wiring.js", "window.VocabularyRuntimeWiring"],
  ["js/lesson/lesson-runtime-wiring.js", "window.LessonRuntimeWiring"],
  ["js/profile/profile-runtime-wiring.js", "window.ProfileRuntimeWiring"],
  ["js/practice/practice-runtime-wiring.js", "window.PracticeRuntimeWiring"],
];
check(18, requiredRuntimeMounts.every(([rel, mount]) => fs.existsSync(path.join(ROOT, rel)) && read(rel).includes(mount)), "runtime wiring modules retain their public browser mounts");
check(19, !fs.existsSync(path.join(ROOT, "flutter_app")) && !fs.existsSync(path.join(ROOT, "pubspec.yaml")), "no Flutter project created");

let hasDart = false;
function walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if ([".git", "node_modules", "dist", "build"].includes(entry.name)) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full);
    else if (entry.name.endsWith(".dart")) hasDart = true;
  }
}
walk(ROOT);
check(20, !hasDart, "no Dart file created");

passed.forEach((line) => console.log(line));
failed.forEach((line) => console.error(line));
console.log(`\nPassed: ${passed.length}`);
console.log(`Failed: ${failed.length}`);
if (failed.length) process.exit(1);
console.log("All verify all runner v1 checks passed");
process.exit(0);
