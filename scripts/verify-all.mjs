/* 鈹€鈹€ Verify All Runner v1 鈹€鈹€
 * 缁熶竴楠岃瘉鍏ュ彛锛氭寜鍥哄畾椤哄簭涓茶杩愯椤圭洰鍏ㄩ儴楠岃瘉鑴氭湰銆? * - 浣跨敤 Node.js 鏍囧噯搴擄紝鏃犵涓夋柟渚濊禆
 * - 浣跨敤 child_process.spawnSync + process.execPath
 * - 涓€斿け璐ヤ篃缁х画杩愯鍓╀綑鑴氭湰锛屾渶鍚庣粺涓€姹囨€? * - 涓嶉€掑綊璋冪敤鑷繁锛屼笉淇敼鏂囦欢锛屼笉 commit锛屼笉 push
 */
import { spawnSync } from "node:child_process";
import path from "node:path";

const ROOT = process.cwd();

const SCRIPTS = [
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

const passed = [];
const failed = [];

for (const script of SCRIPTS) {
  const rel = path.relative(ROOT, path.join(ROOT, script));
  console.log("");
  console.log(`鈻?Running ${script} ...`);

  const result = spawnSync(process.execPath, [script], {
    cwd: ROOT,
    encoding: "utf8",
    stdio: "inherit",
  });

  if (result.status === 0) {
    console.log(`鉁?PASS  ${script}`);
    passed.push(script);
  } else {
    console.log(`鉂?FAIL  ${script} (exit code ${result.status})`);
    failed.push(script);
  }
}

console.log("");
console.log("鈺愨晲鈺愨晲鈺愨晲鈺愨晲鈺愨晲鈺愨晲鈺愨晲鈺愨晲鈺愨晲鈺愨晲鈺愨晲鈺愨晲鈺愨晲鈺愨晲鈺愨晲鈺愨晲鈺愨晲鈺愨晲鈺愨晲鈺愨晲");
console.log(`  Verify All Runner Summary`);
console.log(`  Total: ${SCRIPTS.length}  |  Passed: ${passed.length}  |  Failed: ${failed.length}`);
console.log("鈺愨晲鈺愨晲鈺愨晲鈺愨晲鈺愨晲鈺愨晲鈺愨晲鈺愨晲鈺愨晲鈺愨晲鈺愨晲鈺愨晲鈺愨晲鈺愨晲鈺愨晲鈺愨晲鈺愨晲鈺愨晲鈺愨晲鈺愨晲");

if (failed.length > 0) {
  console.log("");
  console.log("Failed scripts:");
  for (const f of failed) {
    console.log(`  鉂?${f}`);
  }
  console.log("");
  console.log(`${failed.length} verification script(s) failed`);
  process.exit(1);
} else {
  console.log("");
  console.log("All verification scripts passed");
  process.exit(0);
}
