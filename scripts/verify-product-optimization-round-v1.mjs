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

const html = read("index.html");
const shellSource = read("js/lesson-session/lesson-session-shell.js");
const appSource = read("app.js");
const stylesSource = read("styles.css");
const walkthrough = run("scripts/verify-automated-user-walkthrough-v1.mjs");

const acceptedOptimizations = [
  {
    id: "dead_legal_links",
    accepted: true,
    fixed: !/href=["']#["']/.test(html) && /member-legal-link/.test(html) && /aria-disabled=["']true["']/.test(html),
    rationale: "法律页尚未正式接入，避免 hash-only 死链接"
  },
  {
    id: "recording_lifecycle_cleanup",
    accepted: true,
    fixed: /function\s+stopLessonResources/.test(shellSource) && /endRecording/.test(shellSource),
    rationale: "退出、切课、销毁时释放音频和录音互斥状态"
  },
  {
    id: "question_mark_placeholders",
    accepted: true,
    fixed: !/\?{3,}|�|\\uFFFD/.test(shellSource + html + appSource),
    rationale: "用户可见文案不得出现问号或替换字符占位"
  },
  {
    id: "blocked_action_semantics",
    accepted: true,
    fixed: /if\s*\(primary\.disabled\)\s*return/.test(shellSource) && /disabled\s*=/.test(shellSource),
    rationale: "按钮视觉禁用和真实行为一致"
  }
];

const deferredItems = [
  {
    id: "real_asr",
    deferred: true,
    guarded: !/SpeechRecognition|webkitSpeechRecognition/.test(shellSource + appSource) && /browser_recording_mock|mock|Mock/.test(shellSource + appSource)
  },
  {
    id: "backend_login_payment_cloud",
    deferred: true,
    guarded: !/api\.openai\.com|WeixinJSBridge|AlipayJSBridge|StoreKit|stripe|paypal/i.test(html + appSource)
  },
  {
    id: "flutter_ui_generation",
    deferred: true,
    guarded: !fs.existsSync(path.join(ROOT, "pubspec.yaml")) && !fs.existsSync(path.join(ROOT, "flutter_app"))
  },
  {
    id: "fifth_learning_tab",
    deferred: false,
    guarded: !/data-target=["']learning["']/.test(html)
  }
];

check(1, walkthrough.status === 0, "first-round automated user walkthrough completed before PM review");
acceptedOptimizations.forEach((item, index) => {
  check(2 + index, item.accepted && item.fixed, `accepted product optimization fixed: ${item.id}`, item.rationale);
});
deferredItems.forEach((item, index) => {
  check(10 + index, item.guarded, `PM boundary decision enforced: ${item.id}`);
});
check(20, /Mock|mock|browser_speech_synthesis_mock|browser_recording_mock/.test(shellSource + appSource), "mock capability boundary remains visible in runtime source");
check(21, /RuntimeProgressSummary|getAbilityGrowth/.test(appSource + shellSource), "growth surfaces keep shared runtime data source");
check(22, /saveLessonSessionDraft|getLessonSessionDraft/.test(appSource + shellSource), "resume contract remains in product flow");
check(23, /resolveNextLesson/.test(shellSource) && !/nextLessonId\s*\|\|\s*currentLessonId|return\s+currentLessonId/.test(shellSource), "next-lesson PM issue remains fixed");
check(24, /lesson-session--completed/.test(shellSource), "single completion page remains present");
check(25, !/学习 Tab|data-target=["']learning["']/.test(html + appSource), "PM rejected fifth Tab expansion");

for (const line of [...passed, ...failed]) console.log(line);
console.log("");
console.log(`Passed: ${passed.length}`);
console.log(`Failed: ${failed.length}`);

if (failed.length) {
  console.error("Product optimization round v1 verification FAILED");
  process.exit(1);
}

console.log("Product optimization round v1 verification passed");
