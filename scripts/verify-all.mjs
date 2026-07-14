/* ── Verify All Runner v1 ──
 * 统一验证入口：按固定顺序串行运行项目全部验证脚本。
 * - 使用 Node.js 标准库，无第三方依赖
 * - 使用 child_process.spawnSync + process.execPath
 * - 中途失败也继续运行剩余脚本，最后统一汇总
 * - 不递归调用自己，不修改文件，不 commit，不 push
 */
import { spawnSync } from "node:child_process";
import path from "node:path";

const ROOT = process.cwd();

const SCRIPTS = [
  "scripts/verify-verify-all-runner.mjs",
  "scripts/verify-legacy-naming-audit-guard.mjs",
  "scripts/verify-runtime-usage-boundary-audit.mjs",
  "scripts/verify-home-page-information-integration.mjs",
  "scripts/verify-practice-page-information-integration.mjs",
  "scripts/verify-lesson-page-single-action-layout.mjs",
  "scripts/verify-continue-practice-interaction-cleanup.mjs",
  "scripts/verify-storage-key-compatibility-migration.mjs",
  "scripts/verify-learning-engines.mjs",
  "scripts/verify-full-app-feature-completion-plan.mjs",
  "scripts/verify-flutter-migration-blueprint.mjs",
  "scripts/verify-flutter-readiness-remaining-feature-plan.mjs",
  "scripts/verify-app-development-status-audit.mjs",
  "scripts/verify-profile-runtime-wiring.mjs",
  "scripts/verify-lesson-runtime-wiring.mjs",
  "scripts/verify-vocabulary-runtime-wiring.mjs",
  "scripts/verify-reading-runtime-wiring.mjs",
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
  "scripts/verify-mock-capability-boundary.mjs",
  "scripts/verify-flutter-ready-model-extraction.mjs",
  "scripts/verify-minimal-learning-runtime-binding-fixes.mjs",
  "scripts/verify-app-wide-feature-linkage-runtime.mjs",
  "scripts/verify-real-runtime-data-display-binding.mjs",
  "scripts/verify-ability-growth-score-runtime.mjs",
  "scripts/verify-stage-progression-reinforcement-flow.mjs",
];

const passed = [];
const failed = [];

for (const script of SCRIPTS) {
  const rel = path.relative(ROOT, path.join(ROOT, script));
  console.log("");
  console.log(`▶ Running ${script} ...`);

  const result = spawnSync(process.execPath, [script], {
    cwd: ROOT,
    encoding: "utf8",
    stdio: "inherit",
  });

  if (result.status === 0) {
    console.log(`✅ PASS  ${script}`);
    passed.push(script);
  } else {
    console.log(`❌ FAIL  ${script} (exit code ${result.status})`);
    failed.push(script);
  }
}

console.log("");
console.log("════════════════════════════════════════");
console.log(`  Verify All Runner Summary`);
console.log(`  Total: ${SCRIPTS.length}  |  Passed: ${passed.length}  |  Failed: ${failed.length}`);
console.log("════════════════════════════════════════");

if (failed.length > 0) {
  console.log("");
  console.log("Failed scripts:");
  for (const f of failed) {
    console.log(`  ❌ ${f}`);
  }
  console.log("");
  console.log(`${failed.length} verification script(s) failed`);
  process.exit(1);
} else {
  console.log("");
  console.log("All verification scripts passed");
  process.exit(0);
}
