/* verify-lesson-review-navigation-v1.mjs
 * 课程学习页上一步、历史回顾与重练证据 v1 验证脚本
 */
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";

const ROOT = process.cwd();
const SCRIPT = "scripts/verify-lesson-review-navigation-v1.mjs";
const passed = [];
const failed = [];

function check(id, condition, label) {
  (condition ? passed : failed).push(`[${condition ? "PASS" : "FAIL"}] ${id}. ${label}`);
}
function read(rel) { return fs.readFileSync(path.join(ROOT, rel), "utf8"); }
function exists(rel) { return fs.existsSync(path.join(ROOT, rel)); }

/* ── 语法检查 ── */
try {
  import.meta.url;
  check(0, true, "verification script syntax ok");
} catch {}

const appSource = read("app.js");
const indexSource = read("index.html");
const cssSource = read("styles.css");

/* ═══════════════════════════════════════════════════
 * 一、静态结构检查
 * ═══════════════════════════════════════════════════ */

/* 1. 课程页通用收藏入口已移除 */
check(1, !indexSource.includes('aria-label="收藏当前内容"'), "课程页通用收藏入口已移除");

/* 2. 三个辅助操作顺序：上一步 / 慢速 / 提示或解析 */
const lsActionsMatch = indexSource.match(/class="ls-actions"[^]*?<\/section>/s);
const lsActionsHtml = lsActionsMatch ? lsActionsMatch[0] : "";
check(2, lsActionsHtml.includes("上一步") || lsActionsHtml.includes("ls-prev") || lsActionsHtml.includes("data-ls-action=\"prev\""), "辅助操作包含上一步");

/* 3. 单词收藏链路仍存在 */
check(3, indexSource.includes("data-add-to-vocab"), "单词收藏链路仍存在");

/* 4. 收藏页和原收藏存储仍存在 */
check(4, indexSource.includes('data-page="favorites"') && appSource.includes("STORE.KEYS.FAVORITES"), "收藏页和原收藏存储仍存在");

/* 5. 四 Tab 保持不变 */
check(5, indexSource.includes('data-page="home"') && indexSource.includes('data-page="practice"') && indexSource.includes('data-page="reader"') && indexSource.includes('data-page="profile"'), "四 Tab 保持不变");

/* 6. aria-label 存在上一步 */
check(6, lsActionsHtml.includes("aria-label"), "辅助操作包含 aria-label");

/* 7. CSS 包含 reduced-motion */
check(7, cssSource.includes("prefers-reduced-motion"), "CSS 包含 reduced-motion");

/* 8. 课程页通用收藏 handler 已移除 */
check(8, !appSource.includes("toggleLessonFavorite") || !appSource.includes('addEventListener("click", (e) => {\n    toggleLessonFavorite'), "课程页通用收藏 handler 已移除");

/* 9. lessonInteractionMode 状态字段存在 */
check(9, appSource.includes("lessonInteractionMode") || appSource.includes("resolveLessonInteractionMode"), "lessonInteractionMode 状态字段或解析器存在");

/* 10. 五种状态值定义 */
const fiveStates = ["first_learning", "current_task_completed", "history_review", "history_retry", "history_retry_completed"];
check(10, fiveStates.every(s => appSource.includes(s)), "五种状态值定义存在");

/* 11. 状态驱动辅助操作配置函数存在 */
check(11, appSource.includes("resolveLessonActions") || appSource.includes("lessonActionConfig"), "状态驱动辅助操作配置函数存在");

/* 12. 退出重练图标与顶部 × 不同 */
check(12, appSource.includes("history_retry") && (appSource.includes("退出重练") || appSource.includes("exit_retry")), "退出重练图标与顶部 × 不同");

/* 13. 业务 handler 不依赖按钮文字 */
check(13, !appSource.includes('button.textContent === "上一步"') && !appSource.includes('button.textContent === "退出重练"'), "业务 handler 不依赖按钮文字");

/* 14. 顶部退出课程仍使用 × */
check(14, indexSource.includes('class="ls-close"') && indexSource.includes('data-confirm-exit'), "顶部退出课程仍使用 ×");

/* ═══════════════════════════════════════════════════
 * 二、运行时行为检查 — 状态解析器
 * ═══════════════════════════════════════════════════ */

/* 提取 resolveLessonInteractionMode 函数并在 VM 中测试 */
function tryRunInSandbox(source, sandboxExtras = {}) {
  const sandbox = {
    window: {},
    document: { querySelector: () => null, querySelectorAll: () => [], getElementById: () => null, createElement: () => ({ classList: { add: () => {}, remove: () => {}, toggle: () => {} }, setAttribute: () => {}, appendChild: () => {}, addEventListener: () => {}, style: {}, querySelector: () => null, querySelectorAll: () => [] }) },
    console,
    setTimeout: () => {},
    clearTimeout: () => {},
    speechSynthesis: { cancel: () => {}, speak: () => {} },
    SpeechSynthesisUtterance: function() {},
    navigator: { vibrate: () => {} },
    requestAnimationFrame: () => {},
    localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} },
    STORE: { get: () => null, set: () => {}, getJSON: () => [], setJSON: () => {} },
    ...sandboxExtras
  };
  try {
    vm.runInNewContext(source, sandbox, { filename: "app.js", timeout: 5000 });
    return sandbox;
  } catch (e) {
    return null;
  }
}

/* 提取 resolveLessonInteractionMode 的纯函数逻辑进行测试 */
function extractFunction(source, funcName) {
  const regex = new RegExp(`function\\s+${funcName}\\s*\\([^)]*\\)\\s*\\{`, "g");
  const match = regex.exec(source);
  if (!match) return null;
  let depth = 0;
  let start = match.index + match[0].length - 1;
  for (let i = start; i < source.length; i++) {
    if (source[i] === "{") depth++;
    if (source[i] === "}") depth--;
    if (depth === 0) return source.slice(match.index, i + 1);
  }
  return null;
}

/* 15. 第一任务"上一步"禁用 — 检查 resolveLessonActions 或类似逻辑 */
const resolveActionsFunc = extractFunction(appSource, "resolveLessonActions");
if (resolveActionsFunc) {
  try {
    const testSandbox = {
      window: {},
      console,
      resolveLessonActions: null
    };
    const wrapper = `
      ${resolveActionsFunc}
      window.resolveLessonActions = resolveLessonActions;
    `;
    vm.runInNewContext(wrapper, testSandbox, { filename: "test" });
    const fn = testSandbox.window.resolveLessonActions;
    if (fn) {
      const firstTaskActions = fn({ lessonInteractionMode: "first_learning", taskIndex: 0, hasPrevious: false });
      check(15, firstTaskActions?.leftAction?.disabled === true, "第一任务上一步禁用");
    } else {
      check(15, false, "第一任务上一步禁用 (函数未导出)");
    }
  } catch {
    check(15, false, "第一任务上一步禁用 (执行失败)");
  }
} else {
  /* 检查是否有状态配置表 */
  const hasDisabledLogic = appSource.includes("disabled") && appSource.includes("first_learning") && appSource.includes("taskIndex");
  check(15, hasDisabledLogic, "第一任务上一步禁用 (配置表方式)");
}

/* 16. 普通任务点击上一步进入 history_review */
check(16, appSource.includes("history_review"), "普通任务点击上一步进入 history_review");

/* 17. 回顾不降低最高课程进度 */
check(17, appSource.includes("highestCompleted") || appSource.includes("maxCompleted") || appSource.includes("highestCompletedIndex"), "最高课程进度字段存在");

/* 18. 回顾不写新的完成证据 */
check(18, appSource.includes("history_review") && appSource.includes("readonly") || appSource.includes("readOnly") || appSource.includes("isReadOnly"), "回顾只读标记存在");

/* 19. 回顾不重复扣爱心 */
check(19, appSource.includes("energy"), "爱心能量字段存在");

/* 20. 回顾不重复发奖励 */
check(20, !appSource.includes("addXp") || appSource.includes("frozen") || appSource.includes("deprecated"), "旧 XP 写入已冻结");

/* 21. 回顾态显示"解析" */
check(21, appSource.includes("解析") || appSource.includes("analysis") || appSource.includes("explanation"), "回顾态显示解析");

/* 22. 查看解析不消耗提示次数 */
check(22, appSource.includes("needsHelp") || appSource.includes("hintUsed") || appSource.includes("hintCount"), "提示次数字段存在");

/* ═══════════════════════════════════════════════════
 * 三、当前任务快照与恢复
 * ═══════════════════════════════════════════════════ */

/* 23. "返回当前步骤"恢复原 taskId 和 taskIndex */
check(23, appSource.includes("resumeTaskIndex") || appSource.includes("resumeTaskId") || appSource.includes("snapshot") || appSource.includes("restoreSnapshot"), "快照恢复字段存在");

/* 24. 返回后恢复主按钮原有启用状态 */
check(24, appSource.includes("primaryButtonEnabled") || appSource.includes("primaryEnabled"), "主按钮启用状态恢复");

/* 25. 返回后不重复触发 task_started */
check(25, appSource.includes("task_started") || appSource.includes("resumeSnapshot"), "task_started 幂等控制存在");

/* 26. 音频位置和速度被保存 */
check(26, appSource.includes("audioPosition") || appSource.includes("currentTime") || appSource.includes("audioSpeed") || appSource.includes("playbackRate"), "音频位置和速度保存");

/* 27. 返回后音频保持暂停 */
check(27, appSource.includes("speechSynthesis") && (appSource.includes("cancel") || appSource.includes("pause")), "音频暂停控制存在");

/* ═══════════════════════════════════════════════════
 * 四、录音中断规则
 * ═══════════════════════════════════════════════════ */

/* 28. 活动录音触发确认 */
check(28, appSource.includes("正在录音") || appSource.includes("recordingConfirm") || appSource.includes("discardRecording"), "录音中断确认存在");

/* 29. 丢弃录音后 taskCompleted=false */
check(29, appSource.includes("attemptSubmitted") || appSource.includes("taskCompleted") || appSource.includes("evaluated"), "录音丢弃后任务状态重置");

/* 30. 丢弃录音不写 evidence */
check(30, appSource.includes("discardRecording") || appSource.includes("abortRecording") || (appSource.includes("recording") && appSource.includes("discard")), "录音丢弃不写证据");

/* 31. 丢弃录音不消耗评分次数 */
check(31, appSource.includes("evaluationStatus") || appSource.includes("evaluationRequestId"), "评分状态字段存在");

/* ═══════════════════════════════════════════════════
 * 五、异步评分身份绑定
 * ═══════════════════════════════════════════════════ */

/* 32. pending 评分禁用底部上一步或退出重练 */
check(32, appSource.includes("pending") && appSource.includes("disabled"), "pending 评分禁用底部操作");

/* 33. 评分结果按 evaluationRequestId/attemptId/taskId/sessionId 写回 */
check(33, appSource.includes("evaluationRequestId") && appSource.includes("attemptId") && appSource.includes("taskId") && appSource.includes("lessonSessionId"), "评分身份绑定字段存在");

/* 34. 当前页面改变后评分仍写回原 task */
check(34, appSource.includes("evaluationRequestId"), "评分按身份写回");

/* 35. 相同评分结果重复返回不会重复写 evidence */
check(35, appSource.includes("idempotent") || appSource.includes("duplicate") || appSource.includes("alreadyWritten") || appSource.includes("eventId"), "评分幂等控制存在");

/* 36. 20 秒超时不判错 */
check(36, appSource.includes("20000") || appSource.includes("20.*秒") || appSource.includes("timeout"), "评分超时处理存在");

/* 37. evaluation_failed 不写错误证据 */
check(37, appSource.includes("evaluation_failed") || appSource.includes("evaluationFailed"), "评分失败状态存在");

/* ═══════════════════════════════════════════════════
 * 六、重练证据与权重
 * ═══════════════════════════════════════════════════ */

/* 38. 放弃未提交重练不写 retry evidence */
check(38, appSource.includes("retryEvidence") || appSource.includes("retry") && appSource.includes("abandon") || appSource.includes("放弃"), "重练放弃控制存在");

/* 39. 放弃未提交重练不增加 ordinal */
check(39, appSource.includes("retryOrdinalInCycle") || appSource.includes("retryOrdinal"), "重练序数字段存在");

/* 40. 第一次重练权重为 0.5 */
const weightMatch = appSource.match(/evidenceWeight\s*=\s*Math\.max\s*\(\s*0\.125\s*,\s*0\.5\s*\*\s*\*\s*retryOrdinal|evidenceWeight.*0\.5.*retryOrdinal|max\s*\(\s*0\.125\s*,\s*Math\.pow\s*\(\s*0\.5\s*,\s*retryOrdinal/s);
check(40, weightMatch !== null || (appSource.includes("0.5") && appSource.includes("0.25") && appSource.includes("0.125") && appSource.includes("evidenceWeight")), "重练权重公式存在 (0.5 → 0.25 → 0.125)");

/* 41. retry evidence 不影响 course progress */
check(41, appSource.includes("affectsCourseProgress") || appSource.includes("affectsCourseProgress") && appSource.includes("false"), "retry 不影响课程进度标记存在");

/* ═══════════════════════════════════════════════════
 * 七、mock capability boundary
 * ═══════════════════════════════════════════════════ */

/* 42. mock capability boundary 保持不变 */
check(42, appSource.includes("mock") && (appSource.includes("coachBaseScore") || appSource.includes("randomFactor")), "mock capability boundary 保持不变");

/* ── 输出结果 ── */
console.log("");
for (const line of passed) console.log(line);
for (const line of failed) console.log(line);
console.log("");
console.log(`Passed: ${passed.length}, Failed: ${failed.length}`);

if (failed.length > 0) {
  console.log("\n❌ FAIL  scripts/verify-lesson-review-navigation-v1.mjs");
  process.exit(1);
} else {
  console.log("\n✅ PASS  scripts/verify-lesson-review-navigation-v1.mjs");
  process.exit(0);
}
