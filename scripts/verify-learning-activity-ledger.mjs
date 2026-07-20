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
 * 21-29: 真实时间差累计（短时退出/tick+1s/多次tick/快速切换/隐藏/恢复/空闲/真实余数/时间回退）
 * 30-32: 持久化语义（setJSON false/失败不派发/恢复后派发）
 * 33-36: 完成 ID 幂等（同 session/同阅读/新 session/无 ID 不伪造）
 * 37-40: 静态检查（persistedOnly/不写 DAILY_TIME/不每秒 interval/同源 summary）
 * 41-50: 实现守卫（无固定累计/无固定 stop/persistLedger 检查/blur-focus/sessionId/persistedOnly）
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
    _setJSONFail: !!opts.setJSONFail,
    _setJSONFailCount: opts.setJSONFailCount || 0,  /* 模拟前 N 次 setJSON 返回 false */
    _setJSONCallCount: 0,
    getJSON(key, fallback) {
      if (this._broken) throw new Error("storage broken");
      if (key in this._data) return JSON.parse(this._data[key]);
      return fallback;
    },
    setJSON(key, value) {
      if (this._broken) throw new Error("storage broken");
      this._setJSONCallCount++;
      if (this._setJSONFail) return false;
      if (this._setJSONFailCount > 0 && this._setJSONCallCount <= this._setJSONFailCount) {
        return false;
      }
      this._data[key] = JSON.stringify(value);
      return true;
    },
    remove(key) {
      delete this._data[key];
    }
  };
  let dispatchCount = 0;
  let lastDispatchReason = null;
  const dispatchLog = [];
  const fakeWindow = {
    STORE: store,
    dispatchEvent(event) {
      if (event && event.type === "yikeshuo:progress-updated") {
        dispatchCount++;
        lastDispatchReason = event.detail ? event.detail.reason : null;
        dispatchLog.push(lastDispatchReason);
      }
    },
    CustomEvent: function (type, opts) {
      return { type, detail: (opts && opts.detail) || {} };
    }
  };
  const sandbox = {
    window: fakeWindow,
    console,
    setTimeout,
    clearTimeout,
    setInterval: function () { return 0; },
    clearInterval: function () {},
    Date,
    CustomEvent: fakeWindow.CustomEvent
  };
  sandbox.global = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(ledgerSource, sandbox);
  return {
    sandbox,
    ledger: sandbox.window.LearningActivityLedger,
    store,
    getDispatchCount: () => dispatchCount,
    getLastDispatchReason: () => lastDispatchReason,
    getDispatchLog: () => dispatchLog.slice(),
    resetDispatchCount: () => { dispatchCount = 0; dispatchLog.length = 0; lastDispatchReason = null; }
  };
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

/* ── 21. 活跃 2 秒后停止，只记录约 2 秒，不能记录 15 秒 ── */
(() => {
  const { ledger } = createSandbox();
  ledger.resetForTests();
  const baseTime = Date.now();
  ledger._setNowFn(() => baseTime);
  ledger.startActivity({ type: "lesson", targetId: "L1" });
  /* 2 秒后停止，不经过任何 tick */
  ledger._setNowFn(() => baseTime + 2000);
  ledger.stopActivity({ completed: false });
  const seconds = ledger.getSummary().todaySeconds;
  /* 容差 0-3 秒，绝不能是 15 秒 */
  check(21, seconds >= 0 && seconds <= 3,
    `活跃 2 秒后停止只记录约 2 秒 (实际: ${seconds}s, 期望: 0-3s, 不能是 15s)`);
})();

/* ── 22. 第一次 tick 累计 15 秒，1 秒后停止，总计应为约 16 秒，不能变为 30 秒 ── */
(() => {
  const { ledger } = createSandbox();
  ledger.resetForTests();
  const baseTime = Date.now();
  ledger._setNowFn(() => baseTime);
  ledger.startActivity({ type: "lesson", targetId: "L1" });
  /* 15 秒 tick */
  ledger._tick(baseTime + 15000, { visible: true, focused: true, recentInteraction: true });
  /* 1 秒后停止 */
  ledger._setNowFn(() => baseTime + 16000);
  ledger.stopActivity({ completed: false });
  const seconds = ledger.getSummary().todaySeconds;
  /* 容差 15-17 秒，绝不能是 30 秒 */
  check(22, seconds >= 15 && seconds <= 17,
    `tick 15s + 1s 后停止总计约 16 秒 (实际: ${seconds}s, 期望: 15-17s, 不能是 30s)`);
})();

/* ── 23. 多次 tick 的累计值等于真实时间差，不等于 tick 次数 × 15 ── */
(() => {
  const { ledger } = createSandbox();
  ledger.resetForTests();
  const baseTime = Date.now();
  ledger._setNowFn(() => baseTime);
  ledger.startActivity({ type: "lesson", targetId: "L1" });
  /* 3 次 tick：t=15s, t=30s, t=45s */
  for (let i = 1; i <= 3; i++) {
    ledger._tick(baseTime + i * 15000, { visible: true, focused: true, recentInteraction: true });
  }
  /* t=46s 停止 */
  ledger._setNowFn(() => baseTime + 46000);
  ledger.stopActivity({ completed: false });
  const seconds = ledger.getSummary().todaySeconds;
  /* 真实时间差 46 秒，容差 44-47 秒；旧实现会变成 60 秒 */
  check(23, seconds >= 44 && seconds <= 47,
    `多次 tick 累计值=真实时间差 (实际: ${seconds}s, 期望: 44-47s, 不能是 60s)`);
})();

/* ── 24. 快速进入并退出三个练习页面，不得每次额外增加 15 秒 ── */
(() => {
  const { ledger } = createSandbox();
  ledger.resetForTests();
  const baseTime = Date.now();
  ledger._setNowFn(() => baseTime);
  /* 页面 A：2 秒 */
  ledger.startActivity({ type: "practice", targetId: "phonetics" });
  ledger._setNowFn(() => baseTime + 2000);
  ledger.stopActivity({ completed: false });
  /* 页面 B：2 秒 */
  ledger.startActivity({ type: "practice", targetId: "word-practice" });
  ledger._setNowFn(() => baseTime + 4000);
  ledger.stopActivity({ completed: false });
  /* 页面 C：2 秒 */
  ledger.startActivity({ type: "practice", targetId: "grammar-training" });
  ledger._setNowFn(() => baseTime + 6000);
  ledger.stopActivity({ completed: false });
  const seconds = ledger.getSummary().todaySeconds;
  /* 真实总时长 6 秒，容差 0-8 秒；旧实现会变成 45 秒 */
  check(24, seconds >= 0 && seconds <= 8,
    `快速切换三个练习页面不固定+15 (实际: ${seconds}s, 期望: 0-8s, 不能是 45s)`);
})();

/* ── 25. 页面隐藏期间不计时（增强版）── */
(() => {
  const { ledger } = createSandbox();
  ledger.resetForTests();
  const baseTime = Date.now();
  ledger._setNowFn(() => baseTime);
  ledger.startActivity({ type: "lesson", targetId: "L1" });
  /* 可见 10 秒 */
  ledger._setNowFn(() => baseTime + 10000);
  ledger._tick(baseTime + 10000, { visible: true, focused: true, recentInteraction: true });
  /* 隐藏 60 秒 */
  ledger._setNowFn(() => baseTime + 70000);
  ledger._tick(baseTime + 70000, { visible: false, focused: true, recentInteraction: true });
  /* 恢复可见并 tick 5 秒后 */
  ledger._setNowFn(() => baseTime + 75000);
  ledger._tick(baseTime + 75000, { visible: true, focused: true, recentInteraction: true });
  const seconds = ledger.getSummary().todaySeconds;
  /* 隐藏 60 秒不计；容差 10-20 秒 */
  check(25, seconds >= 8 && seconds <= 20,
    `页面隐藏期间不计时 (实际: ${seconds}s, 期望: 8-20s, 隐藏 60s 不计)`);
})();

/* ── 26. 页面恢复后未重新交互不得补算后台时间 ── */
(() => {
  const { ledger } = createSandbox();
  ledger.resetForTests();
  const baseTime = Date.now();
  ledger._setNowFn(() => baseTime);
  ledger.startActivity({ type: "lesson", targetId: "L1" });
  /* 可见 10 秒 */
  ledger._tick(baseTime + 10000, { visible: true, focused: true, recentInteraction: true });
  const beforeHidden = ledger.getSummary().todaySeconds;
  /* 隐藏 60 秒 */
  ledger._tick(baseTime + 70000, { visible: false, focused: true, recentInteraction: true });
  /* 恢复可见但未交互，tick 一次不应补算 */
  ledger._tick(baseTime + 75000, { visible: true, focused: true, recentInteraction: false });
  const afterRecover = ledger.getSummary().todaySeconds;
  check(26, afterRecover <= beforeHidden + 1,
    `恢复后未交互不补算后台时间 (隐藏前: ${beforeHidden}s, 恢复后: ${afterRecover}s)`);
})();

/* ── 27. 空闲超过 120 秒后不继续累计 ── */
(() => {
  const { ledger } = createSandbox();
  ledger.resetForTests();
  const baseTime = Date.now();
  ledger._setNowFn(() => baseTime);
  ledger.startActivity({ type: "lesson", targetId: "L1" });
  /* 交互并 tick 10 秒 */
  ledger._tick(baseTime + 10000, { visible: true, focused: true, recentInteraction: true });
  const beforeIdle = ledger.getSummary().todaySeconds;
  /* 130 秒后 tick（超过 120 秒空闲） */
  ledger._tick(baseTime + 130000, { visible: true, focused: true });
  const afterIdle = ledger.getSummary().todaySeconds;
  check(27, afterIdle <= beforeIdle + 1,
    `空闲超过 120 秒后不继续累计 (空闲前: ${beforeIdle}s, 空闲后: ${afterIdle}s)`);
})();

/* ── 28. stopActivity 只能结算尚未统计的真实余数 ── */
(() => {
  const { ledger } = createSandbox();
  ledger.resetForTests();
  const baseTime = Date.now();
  ledger._setNowFn(() => baseTime);
  ledger.startActivity({ type: "lesson", targetId: "L1" });
  /* tick 到 30 秒 */
  ledger._tick(baseTime + 15000, { visible: true, focused: true, recentInteraction: true });
  ledger._tick(baseTime + 30000, { visible: true, focused: true, recentInteraction: true });
  /* 32 秒停止（余数 2 秒） */
  ledger._setNowFn(() => baseTime + 32000);
  ledger.stopActivity({ completed: false });
  const seconds = ledger.getSummary().todaySeconds;
  /* 期望约 32 秒，不能是 45 秒（旧 tick+stop 会变 45） */
  check(28, seconds >= 30 && seconds <= 34,
    `stopActivity 只结算真实余数 (实际: ${seconds}s, 期望: 30-34s, 不能是 45s)`);
})();

/* ── 29. 系统时间没有前进或发生回退时不能累计负数或额外时间 ── */
(() => {
  const { ledger } = createSandbox();
  ledger.resetForTests();
  const baseTime = Date.now();
  ledger._setNowFn(() => baseTime);
  ledger.startActivity({ type: "lesson", targetId: "L1" });
  /* 时间未前进的 tick */
  ledger._tick(baseTime, { visible: true, focused: true, recentInteraction: true });
  /* 时间回退的 tick */
  ledger._tick(baseTime - 5000, { visible: true, focused: true, recentInteraction: true });
  const seconds = ledger.getSummary().todaySeconds;
  check(29, seconds === 0,
    `系统时间未前进或回退时不累计 (实际: ${seconds}s, 期望: 0s)`);
})();

/* ── 30. localStorage 的 setJSON 返回 false 时，flush 返回 false ── */
(() => {
  const { ledger } = createSandbox({ setJSONFail: true });
  ledger.resetForTests();
  const baseTime = Date.now();
  ledger._setNowFn(() => baseTime);
  ledger.startActivity({ type: "lesson", targetId: "L1" });
  ledger._tick(baseTime + 15000, { visible: true, focused: true, recentInteraction: true });
  const flushResult = ledger.flush();
  check(30, flushResult === false,
    `setJSON 返回 false 时 flush 返回 false (实际: ${flushResult})`);
})();

/* ── 31. 保存失败时不派发 yikeshuo:progress-updated 成功事件 ── */
(() => {
  const { ledger, getDispatchCount } = createSandbox({ setJSONFail: true });
  ledger.resetForTests();
  const baseTime = Date.now();
  ledger._setNowFn(() => baseTime);
  ledger.startActivity({ type: "lesson", targetId: "L1" });
  ledger._tick(baseTime + 15000, { visible: true, focused: true, recentInteraction: true });
  /* tick 内部会调用 flush，flush 失败时不应派发 */
  const dispatched = getDispatchCount();
  /* 停止时也调用 flush，失败也不应派发 */
  ledger.stopActivity({ completed: false });
  const finalDispatched = getDispatchCount();
  check(31, dispatched === 0 && finalDispatched === 0,
    `保存失败时不派发 progress-updated (tick 后: ${dispatched}, stop 后: ${finalDispatched})`);
})();

/* ── 32. 保存恢复后再次 flush，数据可以成功持久化并只派发一次更新事件 ── */
(() => {
  const { ledger, store, getDispatchCount } = createSandbox({ setJSONFailCount: 1 });
  ledger.resetForTests();
  const baseTime = Date.now();
  ledger._setNowFn(() => baseTime);
  ledger.startActivity({ type: "lesson", targetId: "L1" });
  /* 第一次 flush：setJSON 失败（不派发） */
  const flushFail = ledger.flush("first");
  const dispatchedAfterFail = getDispatchCount();
  /* 再次 flush：setJSON 成功（应派发 1 次） */
  const flushResult = ledger.flush("recovery");
  const dispatchedAfterSuccess = getDispatchCount();
  check(32,
    flushFail === false &&
    dispatchedAfterFail === 0 &&
    flushResult === true &&
    dispatchedAfterSuccess === 1,
    `保存恢复后 flush 成功才派发一次 (失败时: ${dispatchedAfterFail}, 成功后: ${dispatchedAfterSuccess}, flush: ${flushResult})`);
})();

/* ── 33. 相同练习 session 的完成事件重复派发，只记录一个 completionId ── */
(() => {
  const { ledger } = createSandbox();
  ledger.resetForTests();
  const baseTime = Date.now();
  ledger._setNowFn(() => baseTime);
  ledger.startActivity({ type: "practice", targetId: "phonetics" });
  /* 同一 session 内重复调用 recordCompletion，无 idempotencyKey */
  /* 应使用当前 session 的 sessionId 作为稳定 ID */
  const r1 = ledger.recordCompletion({ type: "practice", targetId: "phonetics" });
  const r2 = ledger.recordCompletion({ type: "practice", targetId: "phonetics" });
  const r3 = ledger.recordCompletion({ type: "practice", targetId: "phonetics" });
  const summary = ledger.getSummary();
  check(33,
    r1 === true && r2 === false && r3 === false && summary.todayCompletedCount === 1,
    `相同练习 session 重复完成只记一个 (r1: ${r1}, r2: ${r2}, r3: ${r3}, count: ${summary.todayCompletedCount})`);
})();

/* ── 34. 相同阅读 session 的完成事件重复派发，只记录一个 completionId ── */
(() => {
  const { ledger } = createSandbox();
  ledger.resetForTests();
  const baseTime = Date.now();
  ledger._setNowFn(() => baseTime);
  ledger.startActivity({ type: "reading", targetId: "article-001" });
  const r1 = ledger.recordCompletion({ type: "reading", targetId: "article-001" });
  const r2 = ledger.recordCompletion({ type: "reading", targetId: "article-001" });
  const summary = ledger.getSummary();
  check(34,
    r1 === true && r2 === false && summary.todayCompletedCount === 1,
    `相同阅读 session 重复完成只记一个 (r1: ${r1}, r2: ${r2}, count: ${summary.todayCompletedCount})`);
})();

/* ── 35. 同一目标的新 session 可以产生新的合法完成记录 ── */
(() => {
  const { ledger } = createSandbox();
  ledger.resetForTests();
  const baseTime = Date.now();
  /* session 1 */
  ledger._setNowFn(() => baseTime);
  ledger.startActivity({ type: "practice", targetId: "phonetics" });
  const r1 = ledger.recordCompletion({ type: "practice", targetId: "phonetics" });
  ledger.stopActivity({ completed: true });
  /* session 2：同一目标新 session */
  ledger._setNowFn(() => baseTime + 60000);
  ledger.startActivity({ type: "practice", targetId: "phonetics" });
  const r2 = ledger.recordCompletion({ type: "practice", targetId: "phonetics" });
  ledger.stopActivity({ completed: true });
  const summary = ledger.getSummary();
  check(35,
    r1 === true && r2 === true && summary.todayCompletedCount === 2,
    `同一目标新 session 可产生新完成记录 (r1: ${r1}, r2: ${r2}, count: ${summary.todayCompletedCount})`);
})();

/* ── 36. 没有稳定业务 ID 或 session ID 时，不得使用当前时间伪造"稳定幂等 ID" ── */
(() => {
  const { ledger } = createSandbox();
  ledger.resetForTests();
  /* 无 session、无 idempotencyKey、无 completionId、无 attemptId、无 sessionId */
  const r1 = ledger.recordCompletion({ type: "practice", targetId: "orphan" });
  const r2 = ledger.recordCompletion({ type: "practice", targetId: "orphan" });
  const summary = ledger.getSummary();
  check(36,
    r1 === false && r2 === false && summary.todayCompletedCount === 0,
    `无稳定 ID 时不伪造幂等键 (r1: ${r1}, r2: ${r2}, count: ${summary.todayCompletedCount})`);
})();

/* ── 37. RuntimeProgressSummary 使用 getSummary({ persistedOnly: true }) ── */
(() => {
  const summarySource = read("js/system/runtime-progress-summary.js");
  const summaryNoComments = summarySource.replace(/\/\/.*$|\/\*[\s\S]*?\*\//gm, "");
  /* persistedOnly 选项必须被使用 */
  const hasPersistedOnly = /persistedOnly/.test(summaryNoComments);
  /* getSummary 调用必须传 { persistedOnly: true } */
  const callsPersistedOnly = /getSummary\s*\(\s*\{\s*persistedOnly:\s*true\s*\}\s*\)/.test(summaryNoComments);
  check(37,
    hasPersistedOnly && callsPersistedOnly,
    `RuntimeProgressSummary 使用 getSummary({ persistedOnly: true }) (hasOption: ${hasPersistedOnly}, callsWithTrue: ${callsPersistedOnly})`);
})();

/* ── 38. 旧 StudyTimer 不再写 yks_daily_time ── */
(() => {
  const appSource = read("app.js");
  const appNoComments = appSource.replace(/\/\/.*$|\/\*[\s\S]*?\*\//gm, "");
  /* StudyTimer 内不得调用 STORE.setJSON 写 DAILY_TIME */
  const writesDailyTime = /STORE\.setJSON\s*\(\s*STORE\.KEYS\.DAILY_TIME/.test(appNoComments);
  /* 不得调用 saveDailyTime（除非只是定义但不调用） */
  const callsSaveDailyTime = /saveDailyTime\s*\(/.test(appNoComments.replace(/function\s+saveDailyTime/g, ""));
  check(38,
    !writesDailyTime && !callsSaveDailyTime,
    `StudyTimer 不再写 yks_daily_time (writesDailyTime: ${writesDailyTime}, callsSaveDailyTime: ${callsSaveDailyTime})`);
})();

/* ── 39. 旧 StudyTimer 不再运行独立的每秒计时 interval ── */
(() => {
  const appSource = read("app.js");
  const appNoComments = appSource.replace(/\/\/.*$|\/\*[\s\S]*?\*\//gm, "");
  /* 不得在 StudyTimer IIFE 范围内使用 setInterval(tick, 1000) 或 setInterval(..., 1000) 写计时 */
  /* 提取 StudyTimer IIFE 范围 */
  const studyTimerMatch = appNoComments.match(/const\s+StudyTimer\s*=\s*\(\s*function[\s\S]{0,8000}?\}\)\(\)/);
  const studyTimerBlock = studyTimerMatch ? studyTimerMatch[0] : "";
  const hasPerSecondInterval = /setInterval\s*\([^)]*,\s*1000\s*\)/.test(studyTimerBlock);
  /* addSeconds(1) 也不得被调用（saveDailyTime 的间接调用） */
  const callsAddSeconds = /addSeconds\s*\(\s*1\s*\)/.test(studyTimerBlock);
  check(39,
    !hasPerSecondInterval && !callsAddSeconds,
    `StudyTimer 不再运行每秒 interval (hasPerSecondInterval: ${hasPerSecondInterval}, callsAddSeconds: ${callsAddSeconds})`);
})();

/* ── 40. 首页和"我的"仍从同一 RuntimeProgressSummary 读取 ── */
(() => {
  const appSource = read("app.js");
  const appNoComments = appSource.replace(/\/\/.*$|\/\*[\s\S]*?\*\//gm, "");
  const hasHomeSummary = /buildHomeViewModel[\s\S]{0,500}buildProgressSummary/.test(appNoComments);
  const hasProfileSummary = /getCurrentProfileDataViewModel[\s\S]{0,500}buildProgressSummary/.test(appNoComments);
  check(40,
    hasHomeSummary && hasProfileSummary,
    `首页和我的仍从同一 RuntimeProgressSummary 读取 (home: ${hasHomeSummary}, profile: ${hasProfileSummary})`);
})();

/* ── 41. Ledger 不再使用固定 TICK_INTERVAL_MS / 1000 作为累计值 ── */
(() => {
  const src = ledgerSource.replace(/\/\/.*$|\/\*[\s\S]*?\*\//gm, "");
  /* 不得在 tick 或 stopActivity 中使用 Math.min(TICK_INTERVAL_MS / 1000, MAX_TICK_SECONDS) 作为累计 */
  const usesFixedTickSeconds = /Math\.min\s*\(\s*TICK_INTERVAL_MS\s*\/\s*1000/.test(src);
  check(41, !usesFixedTickSeconds,
    `Ledger 不再使用 TICK_INTERVAL_MS / 1000 作为固定累计值 (uses: ${usesFixedTickSeconds})`);
})();

/* ── 42. stopActivity 不存在固定增加 15 秒 ── */
(() => {
  const src = ledgerSource.replace(/\/\/.*$|\/\*[\s\S]*?\*\//gm, "");
  /* stopActivity 函数体内不得使用固定 15 秒累计 */
  const stopMatch = src.match(/function\s+stopActivity[\s\S]{0,800}?\}/);
  const stopBlock = stopMatch ? stopMatch[0] : "";
  const hasFixed15 = /TICK_INTERVAL_MS\s*\/\s*1000/.test(stopBlock);
  check(42, !hasFixed15,
    `stopActivity 不存在固定增加 15 秒 (hasFixed15: ${hasFixed15})`);
})();

/* ── 43. persistLedger 检查 STORE.setJSON 的布尔返回值 ── */
(() => {
  const src = ledgerSource.replace(/\/\/.*$|\/\*[\s\S]*?\*\//gm, "");
  /* persistLedger 必须检查 setJSON 返回值 */
  const persistMatch = src.match(/function\s+persistLedger[\s\S]{0,500}?\}/);
  const persistBlock = persistMatch ? persistMatch[0] : "";
  const checksReturn = /setJSON\s*\([^)]+\)\s*[!=;]?.*?(===\s*true|saved|return\s+saved)/.test(persistBlock) ||
                       /var\s+saved\s*=\s*storage\.setJSON/.test(persistBlock);
  check(43, checksReturn,
    `persistLedger 检查 setJSON 布尔返回值 (checks: ${checksReturn})`);
})();

/* ── 44. progress-updated 只在成功持久化后派发 ── */
(() => {
  const src = ledgerSource.replace(/\/\/.*$|\/\*[\s\S]*?\*\//gm, "");
  /* 不得出现 flush(); dispatchProgressUpdated(...) 这种无视返回值的模式 */
  const hasFlushThenDispatch = /flush\s*\(\s*\)\s*;\s*dispatchProgressUpdated/.test(src);
  /* flush 应返回布尔值，由调用方决定是否派发 */
  check(44, !hasFlushThenDispatch,
    `progress-updated 只在成功持久化后派发 (hasBlindDispatch: ${hasFlushThenDispatch})`);
})();

/* ── 45. practice/reading 不再使用 completedAt 构造所谓稳定完成 ID ── */
(() => {
  const linkerSource = read("js/system/learning-context-linker.js");
  const linkerNoComments = linkerSource.replace(/\/\/.*$|\/\*[\s\S]*?\*\//gm, "");
  /* 不得使用 targetId + "|" + event.completedAt 作为 idempotencyKey */
  const usesCompletedAtKey = /completedAt/.test(linkerNoComments) &&
    /\+\s*["']\|["']\s*\+\s*event\.completedAt/.test(linkerNoComments);
  check(45, !usesCompletedAtKey,
    `practice/reading 不再使用 completedAt 构造稳定 ID (uses: ${usesCompletedAtKey})`);
})();

/* ── 46. completion ID 可以来自 sessionId ── */
(() => {
  const src = ledgerSource.replace(/\/\/.*$|\/\*[\s\S]*?\*\//gm, "");
  /* Ledger 必须公开 getCurrentSession 和 resolveCompletionId */
  const hasGetCurrentSession = /getCurrentSession/.test(src);
  const hasResolveCompletionId = /resolveCompletionId/.test(src);
  check(46,
    hasGetCurrentSession && hasResolveCompletionId,
    `Ledger 公开 getCurrentSession 和 resolveCompletionId (session: ${hasGetCurrentSession}, resolve: ${hasResolveCompletionId})`);
})();

/* ── 47. 相同 session 重复完成保持幂等（通过 resolveCompletionId）── */
(() => {
  const { ledger } = createSandbox();
  ledger.resetForTests();
  const baseTime = Date.now();
  ledger._setNowFn(() => baseTime);
  ledger.startActivity({ type: "practice", targetId: "word-match" });
  const session = ledger.getCurrentSession();
  const id = ledger.resolveCompletionId({ type: "practice", targetId: "word-match" });
  const id2 = ledger.resolveCompletionId({ type: "practice", targetId: "word-match" });
  check(47,
    session && typeof session.sessionId === "string" && session.sessionId.length > 0 &&
    id && id2 && id === id2,
    `相同 session 的 resolveCompletionId 返回相同 ID (sessionId: ${session ? session.sessionId : "null"}, id1: ${id}, id2: ${id2})`);
})();

/* ── 48. recentSessions 中记录 sessionId ── */
(() => {
  const { ledger } = createSandbox();
  ledger.resetForTests();
  const baseTime = Date.now();
  ledger._setNowFn(() => baseTime);
  ledger.startActivity({ type: "practice", targetId: "phonetics" });
  const session = ledger.getCurrentSession();
  ledger.stopActivity({ completed: false });
  /* 强制从 storage 重新加载并检查 recentSessions */
  const raw = ledger._forceLoadFromStorage();
  const lastSession = raw.recentSessions && raw.recentSessions[raw.recentSessions.length - 1];
  check(48,
    lastSession && typeof lastSession.sessionId === "string" && lastSession.sessionId.length > 0 &&
    lastSession.sessionId === session.sessionId,
    `recentSessions 中记录 sessionId (sessionId: ${lastSession ? lastSession.sessionId : "null"})`);
})();

/* ── 49. getSummary 支持 persistedOnly 选项 ── */
(() => {
  const { ledger, store } = createSandbox({ setJSONFailCount: 2 });
  ledger.resetForTests();
  const baseTime = Date.now();
  ledger._setNowFn(() => baseTime);
  ledger.startActivity({ type: "lesson", targetId: "L1" });
  /* tick 后内存有数据但未持久化（前 2 次 setJSON 失败） */
  ledger._tick(baseTime + 15000, { visible: true, focused: true, recentInteraction: true });
  const memSummary = ledger.getSummary();
  const persistedSummary = ledger.getSummary({ persistedOnly: true });
  /* 内存视图应包含未持久化数据；persistedOnly 应只显示已持久化数据（应为 0） */
  check(49,
    memSummary.todaySeconds > 0 && persistedSummary.todaySeconds === 0 &&
    memSummary.dirty === true && persistedSummary.dirty === false,
    `getSummary 支持 persistedOnly (mem: ${memSummary.todaySeconds}s dirty=${memSummary.dirty}, persisted: ${persistedSummary.todaySeconds}s dirty=${persistedSummary.dirty})`);
})();

/* ── 50. blur/focus 安全处理：blur 暂停、focus 不立即恢复 ── */
(() => {
  const { ledger } = createSandbox();
  ledger.resetForTests();
  const baseTime = Date.now();
  ledger._setNowFn(() => baseTime);
  ledger.startActivity({ type: "lesson", targetId: "L1" });
  /* 可见 10 秒 */
  ledger._tick(baseTime + 10000, { visible: true, focused: true, recentInteraction: true });
  const beforeBlur = ledger.getSummary().todaySeconds;
  /* blur 后即使可见也不应累计 */
  ledger._tick(baseTime + 20000, { visible: true, focused: false, recentInteraction: true });
  const afterBlur = ledger.getSummary().todaySeconds;
  /* focus 恢复但未交互，不应累计 */
  ledger._tick(baseTime + 25000, { visible: true, focused: true, recentInteraction: false });
  const afterFocusNoInteraction = ledger.getSummary().todaySeconds;
  check(50,
    afterBlur <= beforeBlur + 1 && afterFocusNoInteraction <= beforeBlur + 1,
    `blur 暂停 focus 不立即恢复 (blur 前: ${beforeBlur}, blur 后: ${afterBlur}, focus 后: ${afterFocusNoInteraction})`);
})();

/* ── 51. 前台活跃 14 秒后切到后台，这 14 秒应被记录 ──
 * 当前实现 visibilitychange hidden 时调用 settleElapsed(now, false)，
 * 但此时 canAccumulate() 已返回 false，导致前台最后一段被丢弃。
 * 关键：只 tick 一次到 7 秒，然后 14 秒切后台——hidden 应结算 7-14 秒这段 */
(() => {
  const { ledger } = createSandbox();
  ledger.resetForTests();
  const baseTime = Date.now();
  ledger._setNowFn(() => baseTime);
  ledger.startActivity({ type: "lesson", targetId: "L51" });
  /* 只 tick 到 7 秒，累计 7 秒 */
  ledger._tick(baseTime + 7000, { visible: true, focused: true, recentInteraction: true });
  const beforeHidden = ledger.getSummary().todaySeconds;
  /* 第 14 秒切到后台：visibilitychange hidden 事件
   * 应该结算 7-14 秒这段前台时间（约 7 秒），总计约 14 秒 */
  ledger._simulateVisibilityHidden(baseTime + 14000);
  const afterHidden = ledger.getSummary().todaySeconds;
  check(51,
    afterHidden >= 13 && afterHidden <= 15,
    `切后台前 14 秒应被记录 (隐藏前: ${beforeHidden}s, 隐藏后: ${afterHidden}s, 期望 13-15s)`);
})();

/* ── 52. 前台活跃 14 秒后窗口 blur，这 14 秒应被记录 ──
 * 只 tick 一次到 7 秒，然后 14 秒 blur——blur 应结算 7-14 秒这段 */
(() => {
  const { ledger } = createSandbox();
  ledger.resetForTests();
  const baseTime = Date.now();
  ledger._setNowFn(() => baseTime);
  ledger.startActivity({ type: "lesson", targetId: "L52" });
  ledger._tick(baseTime + 7000, { visible: true, focused: true, recentInteraction: true });
  const beforeBlur = ledger.getSummary().todaySeconds;
  /* 第 14 秒 blur：应结算 7-14 秒，然后暂停 */
  ledger._simulateBlur(baseTime + 14000);
  const afterBlur = ledger.getSummary().todaySeconds;
  check(52,
    afterBlur >= 13 && afterBlur <= 15,
    `blur 前 14 秒应被记录 (blur 前: ${beforeBlur}s, blur 后: ${afterBlur}s, 期望 13-15s)`);
})();

/* ── 53. 后台停留 120 秒不计入 ── */
(() => {
  const { ledger } = createSandbox();
  ledger.resetForTests();
  const baseTime = Date.now();
  ledger._setNowFn(() => baseTime);
  ledger.startActivity({ type: "lesson", targetId: "L53" });
  ledger._tick(baseTime + 10000, { visible: true, focused: true, recentInteraction: true });
  ledger._simulateVisibilityHidden(baseTime + 10000);
  const beforeBack = ledger.getSummary().todaySeconds;
  /* 后台停留 120 秒 */
  ledger._tick(baseTime + 70000, { visible: false, focused: true, recentInteraction: false });
  ledger._tick(baseTime + 130000, { visible: false, focused: true, recentInteraction: false });
  const afterBack = ledger.getSummary().todaySeconds;
  check(53,
    afterBack >= beforeBack - 1 && afterBack <= beforeBack + 1,
    `后台 120 秒不计入 (后台前: ${beforeBack}s, 后台后: ${afterBack}s, 期望 ≈${beforeBack}s)`);
})();

/* ── 54. blur 后停留 120 秒不计入 ── */
(() => {
  const { ledger } = createSandbox();
  ledger.resetForTests();
  const baseTime = Date.now();
  ledger._setNowFn(() => baseTime);
  ledger.startActivity({ type: "lesson", targetId: "L54" });
  ledger._tick(baseTime + 10000, { visible: true, focused: true, recentInteraction: true });
  ledger._simulateBlur(baseTime + 10000);
  const beforeWait = ledger.getSummary().todaySeconds;
  /* blur 后停留 120 秒 */
  ledger._tick(baseTime + 70000, { visible: true, focused: false, recentInteraction: false });
  ledger._tick(baseTime + 130000, { visible: true, focused: false, recentInteraction: false });
  const afterWait = ledger.getSummary().todaySeconds;
  check(54,
    afterWait >= beforeWait - 1 && afterWait <= beforeWait + 1,
    `blur 后 120 秒不计入 (blur 前: ${beforeWait}s, 等待后: ${afterWait}s, 期望 ≈${beforeWait}s)`);
})();

/* ── 55. 用户空闲超过 120 秒后重新点击，点击前的空闲时间不得计入 ── */
(() => {
  const { ledger } = createSandbox();
  ledger.resetForTests();
  const baseTime = Date.now();
  ledger._setNowFn(() => baseTime);
  ledger.startActivity({ type: "lesson", targetId: "L55" });
  ledger._tick(baseTime + 10000, { visible: true, focused: true, recentInteraction: true });
  const beforeIdle = ledger.getSummary().todaySeconds;
  /* 空闲 130 秒（超过 120 秒阈值）*/
  ledger._tick(baseTime + 70000, { visible: true, focused: true, recentInteraction: false });
  ledger._tick(baseTime + 140000, { visible: true, focused: true, recentInteraction: false });
  const afterIdle = ledger.getSummary().todaySeconds;
  /* 重新点击 */
  ledger._setNowFn(() => baseTime + 140000);
  ledger.markInteraction();
  ledger._tick(baseTime + 145000, { visible: true, focused: true, recentInteraction: true });
  const afterClick = ledger.getSummary().todaySeconds;
  check(55,
    afterIdle <= beforeIdle + 11 && (afterClick - afterIdle) <= 6,
    `空闲 130s 不计入，点击后只计 5s (空闲前: ${beforeIdle}s, 空闲后: ${afterIdle}s, 点击后: ${afterClick}s)`);
})();

/* ── 56. 空闲后重新点击 5 秒，再停止，只增加约 5 秒 ── */
(() => {
  const { ledger } = createSandbox();
  ledger.resetForTests();
  const baseTime = Date.now();
  ledger._setNowFn(() => baseTime);
  ledger.startActivity({ type: "lesson", targetId: "L56" });
  ledger._tick(baseTime + 10000, { visible: true, focused: true, recentInteraction: true });
  /* 空闲 130 秒 */
  ledger._tick(baseTime + 140000, { visible: true, focused: true, recentInteraction: false });
  const beforeClick = ledger.getSummary().todaySeconds;
  /* 重新点击后操作 5 秒 */
  ledger._setNowFn(() => baseTime + 140000);
  ledger.markInteraction();
  ledger._tick(baseTime + 145000, { visible: true, focused: true, recentInteraction: true });
  ledger._setNowFn(() => baseTime + 145000);
  ledger.stopActivity({ completed: false });
  const afterStop = ledger.getSummary().todaySeconds;
  const delta = afterStop - beforeClick;
  check(56,
    delta >= 4 && delta <= 6,
    `空闲后点击 5 秒只增加约 5 秒 (点击前: ${beforeClick}s, 停止后: ${afterStop}s, 增量: ${delta}s)`);
})();

/* ── 57. 空闲阈值落在两次 tick 中间时，只累计到空闲截止时刻 ──
 * 最后交互在 0 秒，空闲阈值 120 秒
 * 第 150 秒切到后台，最多只能累计到第 120 秒 */
(() => {
  const { ledger } = createSandbox();
  ledger.resetForTests();
  const baseTime = Date.now();
  ledger._setNowFn(() => baseTime);
  ledger.startActivity({ type: "lesson", targetId: "L57" });
  /* 最后交互在 0 秒（startActivity 时设置）*/
  /* 第 150 秒切到后台，期间无交互 */
  ledger._simulateVisibilityHidden(baseTime + 150000);
  const afterHidden = ledger.getSummary().todaySeconds;
  /* 最多累计 120 秒（到空闲截止时刻），不能是 150 秒 */
  check(57,
    afterHidden >= 119 && afterHidden <= 121,
    `空闲阈值落在 tick 中间，只累计到 120s (实际: ${afterHidden}s, 期望 119-121s, 不能是 150s)`);
})();

/* ── 58. 暂停和恢复不能清除之前合法产生的毫秒余数 ──
 * remainderMs 只在新 session 创建时初始化为 0，暂停/恢复时保留。 */
(() => {
  const { ledger } = createSandbox();
  ledger.resetForTests();
  const baseTime = Date.now();
  ledger._setNowFn(() => baseTime);
  ledger.startActivity({ type: "lesson", targetId: "L58" });
  /* 累计 1500ms 余数（不足 1 秒）*/
  ledger._tick(baseTime + 1500, { visible: true, focused: true, recentInteraction: true });
  const sessionBeforePause = ledger.getCurrentSession();
  const remainderBefore = sessionBeforePause ? sessionBeforePause.remainderMs : -1;
  /* 暂停 */
  ledger._setNowFn(() => baseTime + 1500);
  ledger.pauseActivity("manual");
  const sessionAfterPause = ledger.getCurrentSession();
  const remainderAfterPause = sessionAfterPause ? sessionAfterPause.remainderMs : -1;
  /* 恢复交互 */
  ledger._setNowFn(() => baseTime + 5000);
  ledger.markInteraction();
  const sessionAfterResume = ledger.getCurrentSession();
  const remainderAfterResume = sessionAfterResume ? sessionAfterResume.remainderMs : -1;
  check(58,
    remainderBefore > 0 && remainderAfterPause === remainderBefore && remainderAfterResume === remainderBefore,
    `暂停恢复保留 remainderMs (前: ${remainderBefore}, 暂停后: ${remainderAfterPause}, 恢复后: ${remainderAfterResume})`);
})();

/* ── 59. 同一练习页面重复调用 startActivity，不产生新 sessionId ──
 * 需要通过 ledger 的 "same target" 防重逻辑实现。 */
(() => {
  const { ledger } = createSandbox();
  ledger.resetForTests();
  const baseTime = Date.now();
  ledger._setNowFn(() => baseTime);
  ledger.startActivity({ type: "practice", targetId: "word-match" });
  const session1 = ledger.getCurrentSession();
  const id1 = session1 ? session1.sessionId : null;
  /* 重复调用同一 targetId，应保持 sessionId 不变 */
  ledger.startActivity({ type: "practice", targetId: "word-match" });
  const session2 = ledger.getCurrentSession();
  const id2 = session2 ? session2.sessionId : null;
  check(59,
    id1 !== null && id2 !== null && id1 === id2,
    `同一练习重复 start 不产生新 sessionId (id1: ${id1}, id2: ${id2})`);
})();

/* ── 60. 同一练习页面重复 start，不新增 recentSessions ── */
(() => {
  const { ledger } = createSandbox();
  ledger.resetForTests();
  const baseTime = Date.now();
  ledger._setNowFn(() => baseTime);
  ledger.startActivity({ type: "practice", targetId: "word-match" });
  const beforeCount = ledger._getInternalState();
  /* 读取 recentSessions 长度 */
  const summary1 = ledger.getSummary();
  /* 重复调用 3 次 */
  ledger.startActivity({ type: "practice", targetId: "word-match" });
  ledger.startActivity({ type: "practice", targetId: "word-match" });
  ledger.startActivity({ type: "practice", targetId: "word-match" });
  /* 没有 stop，recentSessions 不应增加 */
  const ledgerData = ledger._forceLoadFromStorage();
  const sessionsCount = (ledgerData && ledgerData.recentSessions) ? ledgerData.recentSessions.length : 0;
  check(60,
    sessionsCount === 0,
    `同一练习重复 start 不新增 recentSessions (实际: ${sessionsCount}, 期望: 0)`);
})();

/* ── 61. 同一文章重复打开不重启 reading session ── */
(() => {
  const { ledger } = createSandbox();
  ledger.resetForTests();
  const baseTime = Date.now();
  ledger._setNowFn(() => baseTime);
  ledger.startActivity({ type: "reading", targetId: "article-A" });
  const id1 = ledger.getCurrentSession().sessionId;
  /* 重复打开同一文章 */
  ledger.startActivity({ type: "reading", targetId: "article-A" });
  const id2 = ledger.getCurrentSession().sessionId;
  check(61,
    id1 === id2,
    `同一文章重复打开不重启 reading session (id1: ${id1}, id2: ${id2})`);
})();

/* ── 62. 不同文章切换仍正确停止旧 session 并启动新 session ── */
(() => {
  const { ledger } = createSandbox();
  ledger.resetForTests();
  const baseTime = Date.now();
  ledger._setNowFn(() => baseTime);
  ledger.startActivity({ type: "reading", targetId: "article-A" });
  const id1 = ledger.getCurrentSession().sessionId;
  /* 切换到文章 B */
  ledger.startActivity({ type: "reading", targetId: "article-B" });
  const id2 = ledger.getCurrentSession().sessionId;
  const ledgerData = ledger._forceLoadFromStorage();
  const sessions = (ledgerData && ledgerData.recentSessions) ? ledgerData.recentSessions : [];
  const hasA = sessions.some(s => s.targetId === "article-A");
  check(62,
    id1 !== id2 && hasA,
    `不同文章切换正确停止旧 session (id1: ${id1}, id2: ${id2}, A 在 recent: ${hasA})`);
})();

/* ── 63. 同一课程重复启动不得产生两个 lesson session ── */
(() => {
  const { ledger } = createSandbox();
  ledger.resetForTests();
  const baseTime = Date.now();
  ledger._setNowFn(() => baseTime);
  ledger.startActivity({ type: "lesson", targetId: "pre-a1-001", sourceLessonId: "pre-a1-001" });
  const id1 = ledger.getCurrentSession().sessionId;
  /* 重复启动同一课程 */
  ledger.startActivity({ type: "lesson", targetId: "pre-a1-001", sourceLessonId: "pre-a1-001" });
  const id2 = ledger.getCurrentSession().sessionId;
  const ledgerData = ledger._forceLoadFromStorage();
  const sessions = (ledgerData && ledgerData.recentSessions) ? ledgerData.recentSessions : [];
  check(63,
    id1 === id2 && sessions.length === 0,
    `同一课程重复启动不产生两个 session (id1: ${id1}, id2: ${id2}, recent: ${sessions.length})`);
})();

/* ── 64. 浏览器 bootstrap 沙盒执行 Ledger 后 window.LearningActivityLedger === "object" ── */
(() => {
  const { ledger } = createSandbox();
  const ok = typeof ledger === "object" && ledger !== null;
  check(64, ok, `bootstrap 沙盒执行后 window.LearningActivityLedger 为 object (实际: ${typeof ledger})`);
})();

/* ── 65. index.html 中 Ledger 位于 store.js 之后、runtime-progress-summary.js 和 app.js 之前 ── */
(() => {
  const indexHtml = read("index.html");
  const storeIdx = indexHtml.indexOf("store.js");
  const ledgerIdx = indexHtml.indexOf("learning-activity-ledger.js");
  const summaryIdx = indexHtml.indexOf("runtime-progress-summary.js");
  const appIdx = indexHtml.indexOf("app.js");
  const ok = storeIdx > 0 && ledgerIdx > 0 && summaryIdx > 0 && appIdx > 0 &&
    storeIdx < ledgerIdx && ledgerIdx < summaryIdx && ledgerIdx < appIdx;
  check(65, ok,
    `index.html 中 Ledger 顺序正确 (store: ${storeIdx}, ledger: ${ledgerIdx}, summary: ${summaryIdx}, app: ${appIdx})`);
})();

/* ── 66. Ledger 文件请求内容不是 HTML ──
 * 检查本地文件首字符不是 < 或 <! */
(() => {
  const src = read("js/system/learning-activity-ledger.js");
  const trimmed = src.trim();
  const isHtml = trimmed.startsWith("<") || trimmed.startsWith("<!") || trimmed.startsWith("<html");
  check(66, !isHtml,
    `Ledger 文件不是 HTML (首字符: ${JSON.stringify(trimmed.slice(0, 20))})`);
})();

/* ── 67. 所有页面重复渲染不会将当前 session 无意义切碎 ──
 * 模拟同一 session 内多次 tick 且页面可见有焦点有交互，session 不应被切碎 */
(() => {
  const { ledger } = createSandbox();
  ledger.resetForTests();
  const baseTime = Date.now();
  ledger._setNowFn(() => baseTime);
  ledger.startActivity({ type: "lesson", targetId: "L67" });
  const id1 = ledger.getCurrentSession().sessionId;
  /* 模拟多次页面重渲染（触发 tick 但不 stop）*/
  for (let i = 1; i <= 5; i++) {
    ledger._tick(baseTime + i * 5000, { visible: true, focused: true, recentInteraction: true });
  }
  const id2 = ledger.getCurrentSession().sessionId;
  const ledgerData = ledger._forceLoadFromStorage();
  const sessions = (ledgerData && ledgerData.recentSessions) ? ledgerData.recentSessions : [];
  check(67,
    id1 === id2 && sessions.length === 0,
    `重复渲染不切碎 session (id1: ${id1}, id2: ${id2}, recent: ${sessions.length})`);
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
