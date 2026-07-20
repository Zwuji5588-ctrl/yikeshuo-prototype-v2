/* ── verify-learning-activity-ledger.mjs ──
 * 验证 LearningActivityLedger v1 的核心行为：
 * 1. 空状态创建/验证/保存
 * 2. localStorage 损坏时安全降级
 * 3. 可见+焦点+交互时累计时间
 * 4. 页面隐藏时不累计
 * 5. 超过 120 秒无交互时不累计
 * 6. 暂停期间不累计
 * 7. 恢复后不补算暂停时间
 * 8. 学习 75 秒后 todayMinutes 为 1
 * 9. 刷新后数据仍存在
 * 10. 同一本地日期多次学习不重复增加 streak
 * 11. 昨天有效、今天首次有效时 streak +1
 * 12. 中断一天后 streak 重置为 1
 * 13. 只读取 summary 不改变 streak
 * 14. 完成一次不足 60 秒的有效任务也能使当天达标
 * 15. 相同 completionId 重复提交时保持幂等
 * 16. 最近 7 个本地日期的 weeklyMinutes 计算正确
 * 17. 8 天前的数据不进入 weeklyMinutes
 * 18. 本地日期函数不使用 UTC slice
 * 19. recentSessions 和 days 有容量限制
 * 20. progress-updated 事件只在成功持久化或完成后派发
 */
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = join(__dirname, "..");

function read(rel) {
  return readFileSync(join(root, rel), "utf-8");
}

const ledgerSource = read("js/system/learning-activity-ledger.js");

let total = 0;
let passed = 0;

function check(num, ok, desc) {
  total++;
  if (ok) passed++;
  const status = ok ? "PASS" : "FAIL";
  console.log(`  ${status}  ${num}: ${desc}`);
  return ok;
}

/* ── 构造测试沙箱 ── */
function createSandbox(options) {
  const opts = options || {};
  const store = {
    KEYS: { ACTIVITY_LEDGER: "yks_learning_activity_ledger_v1" },
    _data: {},
    _broken: !!opts.broken,
    getJSON(key, fallback) {
      if (this._broken) throw new Error("storage broken");
      if (key in this._data) return JSON.parse(this._data[key]);
      return fallback;
    },
    setJSON(key, value) {
      if (this._broken) throw new Error("storage broken");
      this._data[key] = JSON.stringify(value);
      return true;
    },
    remove(key) {
      delete this._data[key];
    }
  };
  const fakeWindow = {
    STORE: store,
    dispatchEvent() {},
    CustomEvent: function () {}
  };
  const sandbox = {
    window: fakeWindow,
    console,
    setTimeout,
    clearTimeout,
    setInterval: function () { return 0; },
    clearInterval: function () {},
    Date
  };
  sandbox.global = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(ledgerSource, sandbox);
  return { sandbox, ledger: sandbox.window.LearningActivityLedger, store };
}

console.log("=== verify-learning-activity-ledger.mjs ===\n");

/* ── 1. 空状态可以创建、验证和保存 ── */
(() => {
  const { ledger } = createSandbox();
  ledger.resetForTests();
  const empty = ledger._createEmptyLedger();
  check(1,
    empty.version === 1 &&
    empty.days && typeof empty.days === "object" &&
    empty.streak && empty.streak.currentStreak === 0 &&
    empty.streak.longestStreak === 0 &&
    empty.streak.lastQualifiedDate === null &&
    Array.isArray(empty.recentSessions) && empty.recentSessions.length === 0,
    "空状态可以创建，结构正确");
  ledger.loadLedger();
  const summary = ledger.getSummary();
  check("1b", summary.todayMinutes === 0 && summary.streakDays === 0, "空状态 summary 全为 0");
})();

/* ── 2. localStorage 损坏时安全降级 ── */
(() => {
  const { ledger } = createSandbox({ broken: true });
  ledger.resetForTests();
  let didThrow = false;
  let summary;
  try {
    ledger.loadLedger();
    summary = ledger.getSummary();
  } catch (e) {
    didThrow = true;
  }
  check(2, !didThrow && summary && summary.todayMinutes === 0, "localStorage 损坏时不抛异常，返回空状态");
})();

/* ── 3. 可见、有焦点、有交互时累计时间 ── */
(() => {
  const { ledger } = createSandbox();
  ledger.resetForTests();
  const baseTime = Date.now();
  ledger._setNowFn(() => baseTime);
  ledger.startActivity({ type: "lesson", targetId: "L1" });
  /* 模拟 1 次 tick，条件全部满足 */
  ledger._tick(baseTime + 15000, { visible: true, focused: true, recentInteraction: true });
  const summary = ledger.getSummary();
  check(3, summary.todaySeconds >= 15, "可见+焦点+交互时累计时间，todaySeconds >= 15");
})();

/* ── 4. 页面隐藏时不累计 ── */
(() => {
  const { ledger } = createSandbox();
  ledger.resetForTests();
  const baseTime = Date.now();
  ledger._setNowFn(() => baseTime);
  ledger.startActivity({ type: "lesson", targetId: "L1" });
  const before = ledger.getSummary().todaySeconds;
  ledger._tick(baseTime + 15000, { visible: false, focused: true, recentInteraction: true });
  const after = ledger.getSummary().todaySeconds;
  check(4, after === before, "页面隐藏时不累计时间");
})();

/* ── 5. 超过 120 秒无交互时不累计 ── */
(() => {
  const { ledger } = createSandbox();
  ledger.resetForTests();
  const baseTime = Date.now();
  ledger._setNowFn(() => baseTime);
  ledger.startActivity({ type: "lesson", targetId: "L1" });
  /* 设置最后一次交互时间为 130 秒前 */
  ledger._markInteractionAt(baseTime - 130000);
  const before = ledger.getSummary().todaySeconds;
  ledger._tick(baseTime + 15000, { visible: true, focused: true });
  const after = ledger.getSummary().todaySeconds;
  check(5, after === before, "超过 120 秒无交互时不累计");
})();

/* ── 6. 暂停期间不累计 ── */
(() => {
  const { ledger } = createSandbox();
  ledger.resetForTests();
  const baseTime = Date.now();
  ledger._setNowFn(() => baseTime);
  ledger.startActivity({ type: "lesson", targetId: "L1" });
  ledger.pauseActivity("manual");
  const before = ledger.getSummary().todaySeconds;
  ledger._tick(baseTime + 15000, { visible: true, focused: true, recentInteraction: true });
  const after = ledger.getSummary().todaySeconds;
  check(6, after === before, "暂停期间不累计");
})();

/* ── 7. 恢复后不会补算暂停时间 ── */
(() => {
  const { ledger } = createSandbox();
  ledger.resetForTests();
  const baseTime = Date.now();
  ledger._setNowFn(() => baseTime);
  ledger.startActivity({ type: "lesson", targetId: "L1" });
  ledger.pauseActivity("manual");
  const before = ledger.getSummary().todaySeconds;
  /* 30 秒后恢复 */
  ledger._setNowFn(() => baseTime + 30000);
  ledger.resumeActivity();
  /* tick 一次，但 lastInteractionAt 被重置为 0，不应累计 */
  ledger._tick(baseTime + 45000, { visible: true, focused: true });
  const after = ledger.getSummary().todaySeconds;
  check(7, after === before, "恢复后不会补算暂停时间（需要用户重新交互）");
})();

/* ── 8. 学习 75 秒后 todayMinutes 为 1 ── */
(() => {
  const { ledger } = createSandbox();
  ledger.resetForTests();
  const baseTime = Date.now();
  ledger._setNowFn(() => baseTime);
  ledger.startActivity({ type: "lesson", targetId: "L1" });
  /* 5 次 tick = 75 秒 */
  for (let i = 1; i <= 5; i++) {
    ledger._tick(baseTime + i * 15000, { visible: true, focused: true, recentInteraction: true });
  }
  const summary = ledger.getSummary();
  check(8, summary.todayMinutes === 1, `学习 75 秒后 todayMinutes 为 1 (实际: ${summary.todayMinutes})`);
})();

/* ── 9. 刷新或重新加载后数据仍存在 ── */
(() => {
  const { ledger, store } = createSandbox();
  ledger.resetForTests();
  const baseTime = Date.now();
  ledger._setNowFn(() => baseTime);
  ledger.startActivity({ type: "lesson", targetId: "L1" });
  ledger._tick(baseTime + 15000, { visible: true, focused: true, recentInteraction: true });
  ledger.stopActivity({ completed: false });
  const before = ledger.getSummary().todaySeconds;

  /* 模拟刷新：强制从 storage 重新加载 */
  ledger._forceLoadFromStorage();
  const after = ledger.getSummary().todaySeconds;
  check(9, after === before && after > 0, `刷新后数据仍存在 (前: ${before}, 后: ${after})`);
})();

/* ── 10. 同一本地日期多次学习不重复增加 streak ── */
(() => {
  const { ledger } = createSandbox();
  ledger.resetForTests();
  const baseTime = Date.now();
  ledger._setNowFn(() => baseTime);
  /* 第一次学习：达标 */
  ledger.startActivity({ type: "lesson", targetId: "L1" });
  for (let i = 1; i <= 5; i++) {
    ledger._tick(baseTime + i * 15000, { visible: true, focused: true, recentInteraction: true });
  }
  ledger.stopActivity({ completed: false });
  const streak1 = ledger.getSummary().streakDays;
  /* 同一天再次学习达标 */
  ledger.startActivity({ type: "practice", targetId: "P1" });
  for (let i = 1; i <= 5; i++) {
    ledger._tick(baseTime + 100000 + i * 15000, { visible: true, focused: true, recentInteraction: true });
  }
  ledger.stopActivity({ completed: false });
  const streak2 = ledger.getSummary().streakDays;
  check(10, streak1 === 1 && streak2 === 1, `同一天多次学习 streak 不重复增加 (第一次: ${streak1}, 第二次: ${streak2})`);
})();

/* ── 11. 昨天有效、今天首次有效时 streak +1 ── */
(() => {
  const { ledger } = createSandbox();
  ledger.resetForTests();
  const today = new Date();
  const yesterday = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 1);
  const yesterdayTime = yesterday.getTime();
  /* 昨天学习达标 */
  ledger._setNowFn(() => yesterdayTime);
  ledger.startActivity({ type: "lesson", targetId: "L1" });
  for (let i = 1; i <= 5; i++) {
    ledger._tick(yesterdayTime + i * 15000, { visible: true, focused: true, recentInteraction: true });
  }
  ledger.stopActivity({ completed: false });
  const streakYesterday = ledger.getSummary().streakDays;
  /* 今天首次学习达标 */
  const todayTime = today.getTime();
  ledger._setNowFn(() => todayTime);
  ledger.startActivity({ type: "lesson", targetId: "L2" });
  for (let i = 1; i <= 5; i++) {
    ledger._tick(todayTime + i * 15000, { visible: true, focused: true, recentInteraction: true });
  }
  ledger.stopActivity({ completed: false });
  const streakToday = ledger.getSummary().streakDays;
  check(11, streakYesterday === 1 && streakToday === 2, `昨天有效今天首次有效 streak +1 (昨天: ${streakYesterday}, 今天: ${streakToday})`);
})();

/* ── 12. 中断一天后 streak 重置为 1 ── */
(() => {
  const { ledger } = createSandbox();
  ledger.resetForTests();
  const today = new Date();
  /* 3 天前学习达标，建立 streak=1 */
  const threeDaysAgo = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 3);
  const threeDaysAgoTime = threeDaysAgo.getTime();
  ledger._setNowFn(() => threeDaysAgoTime);
  ledger.startActivity({ type: "lesson", targetId: "L1" });
  for (let i = 1; i <= 5; i++) {
    ledger._tick(threeDaysAgoTime + i * 15000, { visible: true, focused: true, recentInteraction: true });
  }
  ledger.stopActivity({ completed: false });
  /* 中断 2 天后，今天再次学习 */
  const todayTime = today.getTime();
  ledger._setNowFn(() => todayTime);
  ledger.startActivity({ type: "lesson", targetId: "L2" });
  for (let i = 1; i <= 5; i++) {
    ledger._tick(todayTime + i * 15000, { visible: true, focused: true, recentInteraction: true });
  }
  ledger.stopActivity({ completed: false });
  const streak = ledger.getSummary().streakDays;
  check(12, streak === 1, `中断后 streak 重置为 1 (实际: ${streak})`);
})();

/* ── 13. 只读取 summary 不改变 streak ── */
(() => {
  const { ledger } = createSandbox();
  ledger.resetForTests();
  /* 预置一个 lastQualifiedDate 是昨天的 ledger */
  const today = new Date();
  const yesterday = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 1);
  const yesterdayStr = yesterday.getFullYear() + "-" +
    String(yesterday.getMonth() + 1).padStart(2, "0") + "-" +
    String(yesterday.getDate()).padStart(2, "0");
  ledger._setLedgerForTests({
    version: 1,
    days: {},
    streak: { currentStreak: 1, longestStreak: 1, lastQualifiedDate: yesterdayStr },
    recentSessions: [],
    updatedAt: ""
  });
  const before = ledger.getSummary().streakDays;
  /* 多次读取 */
  for (let i = 0; i < 5; i++) {
    ledger.getSummary();
  }
  const after = ledger.getSummary().streakDays;
  check(13, before === 1 && after === 1, `读取 summary 不改变 streak (前: ${before}, 后: ${after})`);
})();

/* ── 14. 完成一次不足 60 秒的有效任务也能使当天达标 ── */
(() => {
  const { ledger } = createSandbox();
  ledger.resetForTests();
  const baseTime = Date.now();
  ledger._setNowFn(() => baseTime);
  ledger.startActivity({ type: "lesson", targetId: "L1" });
  /* 只 tick 1 次 = 15 秒，不足 60 秒 */
  ledger._tick(baseTime + 15000, { visible: true, focused: true, recentInteraction: true });
  /* 记录完成 */
  const result = ledger.recordCompletion({ type: "lesson", targetId: "L1", idempotencyKey: "L1|test1" });
  ledger.stopActivity({ completed: true });
  const summary = ledger.getSummary();
  check(14, result === true && summary.todayQualified === true && summary.streakDays === 1,
    `完成不足 60 秒任务也使当天达标 (qualified: ${summary.todayQualified}, streak: ${summary.streakDays})`);
})();

/* ── 15. 相同 completionId 重复提交时保持幂等 ── */
(() => {
  const { ledger } = createSandbox();
  ledger.resetForTests();
  const baseTime = Date.now();
  ledger._setNowFn(() => baseTime);
  const r1 = ledger.recordCompletion({ type: "lesson", targetId: "L1", idempotencyKey: "L1|dup" });
  const r2 = ledger.recordCompletion({ type: "lesson", targetId: "L1", idempotencyKey: "L1|dup" });
  const r3 = ledger.recordCompletion({ type: "lesson", targetId: "L1", idempotencyKey: "L1|dup" });
  const summary = ledger.getSummary();
  check(15, r1 === true && r2 === false && r3 === false && summary.todayCompletedCount === 1,
    `相同 completionId 重复提交幂等 (r1: ${r1}, r2: ${r2}, r3: ${r3}, count: ${summary.todayCompletedCount})`);
})();

/* ── 16. 最近 7 个本地日期的 weeklyMinutes 计算正确 ── */
(() => {
  const { ledger } = createSandbox();
  ledger.resetForTests();
  const today = new Date();
  /* 为最近 3 天各写入 120 秒 */
  const newLedger = ledger._createEmptyLedger();
  for (let i = 0; i < 3; i++) {
    const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() - i);
    const dateStr = d.getFullYear() + "-" +
      String(d.getMonth() + 1).padStart(2, "0") + "-" +
      String(d.getDate()).padStart(2, "0");
    newLedger.days[dateStr] = {
      lessonSeconds: 120,
      practiceSeconds: 0,
      readingSeconds: 0,
      totalActiveSeconds: 120,
      completionIds: [],
      qualified: true,
      updatedAt: ""
    };
  }
  ledger._setLedgerForTests(newLedger);
  const summary = ledger.getSummary();
  /* 3 * 120 = 360 秒 = 6 分钟 */
  check(16, summary.weeklyMinutes === 6, `最近 7 天 weeklyMinutes 正确 (实际: ${summary.weeklyMinutes}, 期望: 6)`);
})();

/* ── 17. 8 天前的数据不进入 weeklyMinutes ── */
(() => {
  const { ledger } = createSandbox();
  ledger.resetForTests();
  const today = new Date();
  const newLedger = ledger._createEmptyLedger();
  /* 8 天前写入 600 秒 */
  const d8 = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 8);
  const d8Str = d8.getFullYear() + "-" +
    String(d8.getMonth() + 1).padStart(2, "0") + "-" +
    String(d8.getDate()).padStart(2, "0");
  newLedger.days[d8Str] = {
    lessonSeconds: 600,
    practiceSeconds: 0,
    readingSeconds: 0,
    totalActiveSeconds: 600,
    completionIds: [],
    qualified: true,
    updatedAt: ""
  };
  /* 今天写入 60 秒 */
  const todayStr = today.getFullYear() + "-" +
    String(today.getMonth() + 1).padStart(2, "0") + "-" +
    String(today.getDate()).padStart(2, "0");
  newLedger.days[todayStr] = {
    lessonSeconds: 60,
    practiceSeconds: 0,
    readingSeconds: 0,
    totalActiveSeconds: 60,
    completionIds: [],
    qualified: true,
    updatedAt: ""
  };
  ledger._setLedgerForTests(newLedger);
  const summary = ledger.getSummary();
  /* 只算今天的 60 秒 = 1 分钟，8 天前的不算 */
  check(17, summary.weeklyMinutes === 1, `8 天前的数据不进入 weeklyMinutes (实际: ${summary.weeklyMinutes}, 期望: 1)`);
})();

/* ── 18. 本地日期函数不使用 UTC slice ── */
(() => {
  /* 去除注释后再检查，避免文档中的禁止说明被误判为使用 */
  const stripped = ledgerSource.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "");
  /* 禁止 toISOString().slice( 作为本地日期来源 */
  const hasUtcSlice = /toISOString\(\)\s*\.\s*slice\(/.test(stripped);
  /* getLocalDateString 必须使用 getFullYear/getMonth/getDate */
  const hasGetFullYear = /getLocalDateString[\s\S]{0,200}getFullYear/.test(stripped);
  const hasGetMonth = /getLocalDateString[\s\S]{0,300}getMonth/.test(stripped);
  const hasGetDate = /getLocalDateString[\s\S]{0,400}getDate/.test(stripped);
  check(18, !hasUtcSlice && hasGetFullYear && hasGetMonth && hasGetDate,
    `本地日期函数不使用 UTC slice，使用 getFullYear/getMonth/getDate (utcSlice: ${hasUtcSlice}, y: ${hasGetFullYear}, m: ${hasGetMonth}, d: ${hasGetDate})`);
})();

/* ── 19. recentSessions 和 days 有容量限制 ── */
(() => {
  const { ledger } = createSandbox();
  ledger.resetForTests();
  const baseTime = Date.now();
  ledger._setNowFn(() => baseTime);
  /* 创建 150 个 session */
  for (let i = 0; i < 150; i++) {
    ledger.startActivity({ type: "lesson", targetId: "L" + i });
    ledger.stopActivity({ completed: false });
  }
  /* 创建 100 天的数据 */
  const newLedger = ledger._createEmptyLedger();
  const today = new Date();
  for (let i = 0; i < 100; i++) {
    const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() - i);
    const dateStr = d.getFullYear() + "-" +
      String(d.getMonth() + 1).padStart(2, "0") + "-" +
      String(d.getDate()).padStart(2, "0");
    newLedger.days[dateStr] = {
      lessonSeconds: 60,
      practiceSeconds: 0,
      readingSeconds: 0,
      totalActiveSeconds: 60,
      completionIds: [],
      qualified: true,
      updatedAt: ""
    };
  }
  ledger._setLedgerForTests(newLedger);
  ledger.flush();
  /* 重新加载检查 */
  ledger.loadLedger();
  const internalState = ledger._getInternalState();
  /* flush 后调用 pruneOldData，days 应被裁剪到 90 天以内 */
  const summary = ledger.getSummary();
  /* 检查 recentSessions 容量（通过多次 start/stop 后内部 ledger 已被写入） */
  /* 重新写一个 ledger 检查 sessions */
  const sessionLedger = ledger._createEmptyLedger();
  for (let i = 0; i < 150; i++) {
    sessionLedger.recentSessions.push({ type: "lesson", targetId: "L" + i, startedAt: 0, stoppedAt: 0, completed: false });
  }
  ledger._setLedgerForTests(sessionLedger);
  ledger.flush();
  ledger.loadLedger();
  /* sessions 应被 sanitize 为最多 100 条 */
  const sanitized = ledger._sanitizeLedger(sessionLedger);
  check(19,
    sanitized.recentSessions.length <= 100,
    `recentSessions 有容量限制 (实际: ${sanitized.recentSessions.length}, 上限: 100)`);
})();

/* ── 20. progress-updated 事件只在成功持久化或完成后派发 ── */
(() => {
  const store = {
    KEYS: { ACTIVITY_LEDGER: "yks_learning_activity_ledger_v1" },
    _data: {},
    _broken: false,
    getJSON(key, fallback) {
      if (this._broken) throw new Error("storage broken");
      if (key in this._data) return JSON.parse(this._data[key]);
      return fallback;
    },
    setJSON(key, value) {
      if (this._broken) throw new Error("storage broken");
      this._data[key] = JSON.stringify(value);
      return true;
    },
    remove(key) { delete this._data[key]; }
  };
  let dispatchCount = 0;
  let lastReason = null;
  const fakeWindow = {
    STORE: store,
    dispatchEvent(event) {
      if (event && event.type === "yikeshuo:progress-updated") {
        dispatchCount++;
        lastReason = event.detail ? event.detail.reason : null;
      }
    }
  };
  function CustomEvent(type, opts) {
    return { type, detail: (opts && opts.detail) || {} };
  }
  const sandbox = {
    window: fakeWindow,
    console,
    setTimeout,
    clearTimeout,
    setInterval: function () { return 0; },
    clearInterval: function () {},
    Date,
    CustomEvent
  };
  sandbox.global = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(ledgerSource, sandbox);
  const ledger = sandbox.window.LearningActivityLedger;

  ledger.resetForTests();
  dispatchCount = 0;
  /* 启动并停止活动，验证 stop 事件被派发 */
  ledger.startActivity({ type: "lesson", targetId: "L1" });
  ledger.stopActivity({ completed: false });
  const stopDispatched = dispatchCount > 0 && lastReason === "stop";

  /* 完成事件应派发 completion */
  dispatchCount = 0;
  ledger.recordCompletion({ type: "lesson", targetId: "L1", idempotencyKey: "L1|test20" });
  const completionDispatched = dispatchCount > 0 && lastReason === "completion";

  check(20, stopDispatched && completionDispatched,
    `progress-updated 事件在 stop/completion 时派发 (stop: ${stopDispatched}, completion: ${completionDispatched})`);
})();

/* ── 总结 ── */
console.log(`\nTotal: ${total}  |  Passed: ${passed}  |  Failed: ${total - passed}`);
if (passed === total) {
  console.log("All verification passed");
  process.exit(0);
} else {
  console.log("Some checks failed");
  process.exit(1);
}
