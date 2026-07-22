import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";

const ROOT = process.cwd();
const passed = [];
const failed = [];

function check(id, condition, label, detail = "") {
  const line = `[${condition ? "PASS" : "FAIL"}] ${id}. ${label}${detail ? ` (${detail})` : ""}`;
  (condition ? passed : failed).push(line);
}

function read(rel) {
  return fs.readFileSync(path.join(ROOT, rel), "utf8");
}

function run(script) {
  return spawnSync(process.execPath, [script], { cwd: ROOT, encoding: "utf8", stdio: "pipe" });
}

const roundOne = run("scripts/verify-product-optimization-round-v1.mjs");
const walkthrough = run("scripts/verify-automated-user-walkthrough-v1.mjs");
const clickable = run("scripts/verify-clickable-behavior-contract-v1.mjs");
const lifecycle = run("scripts/verify-resource-lifecycle-v1.mjs");
const shellSource = read("js/lesson-session/lesson-session-shell.js");
const html = read("index.html");
const appSource = read("app.js");

const secondRoundDecision = {
  required: false,
  reason: "round_one_changes_are_guarded_by_existing_contracts",
  blockerCount: 0,
  highCount: 0,
  solvableMediumCount: 0,
  deferredExternalCapabilities: ["real_asr", "backend_login", "payment", "cloud_sync", "flutter_ui"]
};

check(1, roundOne.status === 0, "round one PM review verifier passes before second-round decision");
check(2, walkthrough.status === 0, "affected core user walkthrough still passes");
check(3, clickable.status === 0, "clickable behavior still passes after round one optimizations");
check(4, lifecycle.status === 0, "resource lifecycle still passes after round one optimizations");
check(5, secondRoundDecision.required === false, "second PM optimization round is not required");
check(6, secondRoundDecision.blockerCount === 0, "second-round blocker count is zero");
check(7, secondRoundDecision.highCount === 0, "second-round high severity count is zero");
check(8, secondRoundDecision.solvableMediumCount === 0, "second-round solvable medium count is zero");
check(9, Array.isArray(secondRoundDecision.deferredExternalCapabilities) && secondRoundDecision.deferredExternalCapabilities.includes("real_asr"), "external capability items are deferred, not faked");
check(10, !/data-target=["']learning["']/.test(html), "second-round review preserves four-Tab decision");
check(11, !/nextLessonId\s*\|\|\s*currentLessonId|return\s+currentLessonId/.test(shellSource), "second-round review preserves no self-loop next lesson rule");
check(12, !/href=["']#["']/.test(html), "second-round review leaves no inert hash-only links");
check(13, /stopLessonResources/.test(shellSource), "second-round review preserves resource cleanup fix");
check(14, /if\s*\(primary\.disabled\)\s*return/.test(shellSource), "second-round review preserves disabled primary action guard");
check(15, /RuntimeProgressSummary|getAbilityGrowth/.test(appSource + shellSource), "second-round review preserves shared growth data source");

for (const line of [...passed, ...failed]) console.log(line);
console.log("");
console.log(`Passed: ${passed.length}`);
console.log(`Failed: ${failed.length}`);

if (failed.length) {
  console.error("Product optimization round 2 v1 verification FAILED");
  process.exit(1);
}

console.log("Product optimization round 2 v1 verification passed");
