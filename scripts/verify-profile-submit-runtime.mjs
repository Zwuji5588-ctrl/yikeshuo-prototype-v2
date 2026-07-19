/* ── Profile Submit Runtime Verification ──
 * 真实行为测试：提取 app.js 中的资料修改函数源码，在 vm 沙箱中执行真实逻辑。
 * 使用最小 DOM/localStorage 桩，通过事件触发验证真实行为。
 * 不重写 saveEditField/closeEditModal，让它们在 vm 内部正常运行，
 * 通过拦截 localStorage.setItem 和检查 DOM 状态来验证行为。
 */
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";

const ROOT = process.cwd();
const passed = [];
const failed = [];

function check(id, condition, label) {
  (condition ? passed : failed).push(`[${condition ? "PASS" : "FAIL"}] ${id}. ${label}`);
}

const appSource = fs.readFileSync(path.join(ROOT, "app.js"), "utf8");

/* 提取函数源码 */
function extractFunction(name, source) {
  const pattern = new RegExp(`function\\s+${name}\\s*\\([^{]*\\)\\s*\\{`);
  const startMatch = source.match(pattern);
  if (!startMatch) return null;
  const start = startMatch.index;
  let depth = 0;
  let i = start + startMatch[0].length - 1;
  depth = 1;
  i++;
  while (i < source.length && depth > 0) {
    if (source[i] === "{") depth++;
    else if (source[i] === "}") depth--;
    i++;
  }
  return source.slice(start, i);
}

const funcsToExtract = [
  "openEditModal", "closeEditModal", "validateField",
  "getFieldValue", "saveEditField", "submitProfileChange", "initEditModal",
];

const funcSources = {};
for (const name of funcsToExtract) {
  const src = extractFunction(name, appSource);
  if (!src) {
    console.error(`无法提取函数: ${name}`);
    process.exit(1);
  }
  funcSources[name] = src;
}

/* ── 最小 DOM 桩 ── */
function createEnvironment() {
  const state = {
    localStorageData: new Map(),
    setItemCalls: 0,
    setItemCallsForKey: {},
  };

  const elements = new Map();

  function createElement(id) {
    const el = {
      id,
      tagName: "INPUT",
      _value: "",
      _hidden: false,
      _textContent: "",
      _classList: new Set(),
      _listeners: {},
      attributes: {},
      autofocus: false,
      type: "text",
      placeholder: "",
      classList: {
        add(c) { el._classList.add(c); },
        remove(c) { el._classList.delete(c); },
        contains(c) { return el._classList.has(c); },
      },
      setAttribute(name, val) { el.attributes[name] = val; },
      getAttribute(name) { return el.attributes[name] ?? null; },
      removeAttribute(name) { delete el.attributes[name]; },
      addEventListener(type, fn) {
        if (!el._listeners[type]) el._listeners[type] = [];
        el._listeners[type].push(fn);
      },
      removeEventListener() {},
      focus() {},
      select() {},
      contains(target) { return el === target; },
    };
    Object.defineProperty(el, "value", {
      get() { return el._value; },
      set(v) { el._value = v; },
      enumerable: true, configurable: true,
    });
    Object.defineProperty(el, "textContent", {
      get() { return el._textContent; },
      set(v) { el._textContent = v; },
      enumerable: true, configurable: true,
    });
    Object.defineProperty(el, "hidden", {
      get() { return el._hidden; },
      set(v) { el._hidden = v; },
      enumerable: true, configurable: true,
    });
    elements.set(id, el);
    return el;
  }

  const ids = [
    "editModalOverlay", "editModalCancel", "editModalConfirm",
    "editModalInput", "editModalVerifyInput", "editModalVerifyBtn",
    "editModalOldPasswordInput", "editModalOldPasswordError",
    "editModalError", "editModalVerifyError",
    "editModalTitle", "editModalVerify", "editModalOldPassword",
    "detailNickname", "detailEmail", "detailPhone", "detailPassword",
    "profileUsername",
  ];
  for (const id of ids) createElement(id);

  const document = {
    getElementById(id) { return elements.get(id) || null; },
    querySelector(sel) {
      if (sel === ".edit-modal") return elements.get("editModalOverlay");
      return null;
    },
    querySelectorAll() { return []; },
    addEventListener() {},
    readyState: "complete",
    activeElement: null,
  };

  /* 拦截 localStorage.setItem 来计数 */
  const localStorage = {
    getItem(key) { return state.localStorageData.has(key) ? state.localStorageData.get(key) : null; },
    setItem(key, val) {
      state.setItemCalls++;
      state.setItemCallsForKey[key] = (state.setItemCallsForKey[key] || 0) + 1;
      state.localStorageData.set(key, String(val));
    },
    removeItem(key) { state.localStorageData.delete(key); },
  };

  const screen = { classList: { add() {}, remove() {} } };

  return { document, localStorage, screen, elements, state };
}

function createSandbox(env) {
  const sandbox = {
    document: env.document,
    localStorage: env.localStorage,
    screen: env.screen,
    console,
    Date,
    Math,
    JSON,
    Map,
    Set,
    Array,
    Object,
    String,
    Number,
    Boolean,
    RegExp,
    Error,
    parseInt,
    parseFloat,
    isNaN,
    requestAnimationFrame: (fn) => { if (typeof fn === "function") fn(); },
    setInterval: () => 0,
    clearInterval: () => {},
    setTimeout: (fn) => { if (typeof fn === "function") fn(); },
    clearTimeout: () => {},
  };
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;
  vm.createContext(sandbox);
  return sandbox;
}

function loadFunctions(sandbox) {
  const editKeyMatch = appSource.match(/const EDIT_KEY\s*=\s*['"][^'"]+['"]/);
  const editFieldConfigMatch = appSource.match(/const editFieldConfig\s*=\s*\{[\s\S]*?\};/);
  const setupCode = `
    ${editKeyMatch[0]}
    let currentEditField = '';
    let currentVerifyCode = '';
    let verifyCodeExpireTime = 0;
    let isSubmittingProfile = false;
    ${editFieldConfigMatch[0]}
    ${funcSources.openEditModal}
    ${funcSources.closeEditModal}
    ${funcSources.validateField}
    ${funcSources.getFieldValue}
    ${funcSources.saveEditField}
    ${funcSources.submitProfileChange}
    ${funcSources.initEditModal}
    function __setVerifyCode(code, expireTime) { currentVerifyCode = code; verifyCodeExpireTime = expireTime; }
  `;
  vm.runInContext(setupCode, sandbox, { filename: "profile-edit-funcs.js" });
  /* 初始化事件监听 */
  sandbox.initEditModal();
}

function setupProfile(env, data = {}) {
  env.localStorage.setItem("yks_user_profile", JSON.stringify({ password: "oldpass123", nickname: "可可", email: "old@test.com", phone: "13800000000", ...data }));
  /* 重置计数器 */
  env.state.setItemCalls = 0;
  env.state.setItemCallsForKey = {};
}

function resetCounters(env) {
  env.state.setItemCalls = 0;
  env.state.setItemCallsForKey = {};
}

function getProfile(env) {
  return JSON.parse(env.localStorage.getItem("yks_user_profile") || "{}");
}

function dispatchKeydown(el, key) {
  const event = { key, preventDefault() {}, target: el };
  if (!el._listeners.keydown) return;
  for (const fn of [...el._listeners.keydown]) fn(event);
}

function dispatchClick(el) {
  const event = { target: el };
  if (!el._listeners.click) return;
  for (const fn of [...el._listeners.click]) fn(event);
}

function getSaveCalls(env) {
  return env.state.setItemCallsForKey["yks_user_profile"] || 0;
}

function isModalClosed(env) {
  const overlay = env.elements.get("editModalOverlay");
  return overlay ? overlay._hidden : false;
}

/* ── 测试用例 ── */

function runTest(name, fn) {
  const env = createEnvironment();
  setupProfile(env);
  const sandbox = createSandbox(env);
  try {
    loadFunctions(sandbox);
  } catch (e) {
    check(name, false, `加载失败: ${e.message}`);
    return;
  }
  fn(env, sandbox);
}

/* 1. 原密码错误，点击确认 */
runTest("pwd-error-click", (env, sandbox) => {
  sandbox.openEditModal("password");
  env.elements.get("editModalInput")._value = "newpass456";
  env.elements.get("editModalOldPasswordInput")._value = "wrongpassword";
  const before = getProfile(env);
  resetCounters(env);
  dispatchClick(env.elements.get("editModalConfirm"));
  const after = getProfile(env);
  check(1, getSaveCalls(env) === 0, "原密码错误点击确认：不写入 localStorage");
  check(2, !isModalClosed(env), "原密码错误点击确认：弹窗不关闭");
  check(3, after.password === before.password, "原密码错误点击确认：密码未变化");
  check(4, after.password === "oldpass123", "原密码错误点击确认：密码仍为原值");
});

/* 2. 原密码错误，在新密码输入框按 Enter */
runTest("pwd-error-enter-new", (env, sandbox) => {
  sandbox.openEditModal("password");
  const newPwd = env.elements.get("editModalInput");
  newPwd._value = "newpass456";
  env.elements.get("editModalOldPasswordInput")._value = "wrongpassword";
  const before = getProfile(env);
  resetCounters(env);
  dispatchKeydown(newPwd, "Enter");
  const after = getProfile(env);
  check(5, getSaveCalls(env) === 0, "原密码错误在新密码框 Enter：不写入 localStorage");
  check(6, !isModalClosed(env), "原密码错误在新密码框 Enter：弹窗不关闭");
  check(7, after.password === before.password, "原密码错误在新密码框 Enter：密码未变化");
});

/* 3. 原密码错误，在原密码输入框按 Enter */
runTest("pwd-error-enter-old", (env, sandbox) => {
  sandbox.openEditModal("password");
  env.elements.get("editModalInput")._value = "newpass456";
  const oldPwd = env.elements.get("editModalOldPasswordInput");
  oldPwd._value = "wrongpassword";
  const before = getProfile(env);
  resetCounters(env);
  dispatchKeydown(oldPwd, "Enter");
  const after = getProfile(env);
  check(8, getSaveCalls(env) === 0, "原密码错误在原密码框 Enter：不写入 localStorage");
  check(9, !isModalClosed(env), "原密码错误在原密码框 Enter：弹窗不关闭");
  check(10, after.password === before.password, "原密码错误在原密码框 Enter：密码未变化");
});

/* 4. 原密码正确，按 Enter */
runTest("pwd-correct-enter", (env, sandbox) => {
  sandbox.openEditModal("password");
  const newPwd = env.elements.get("editModalInput");
  newPwd._value = "newpass456";
  const oldPwd = env.elements.get("editModalOldPasswordInput");
  oldPwd._value = "oldpass123";
  resetCounters(env);
  dispatchKeydown(oldPwd, "Enter");
  const after = getProfile(env);
  check(11, getSaveCalls(env) === 1, "原密码正确按 Enter：只保存一次");
  check(12, isModalClosed(env), "原密码正确按 Enter：弹窗关闭");
  check(13, after.password === "newpass456", "原密码正确按 Enter：密码更新为新值");
});

/* 5. 验证码错误，在主输入框按 Enter */
runTest("verify-error-enter-main", (env, sandbox) => {
  sandbox.openEditModal("email");
  const mainInput = env.elements.get("editModalInput");
  mainInput._value = "new@test.com";
  env.elements.get("editModalVerifyInput")._value = "WRONGCODE";
  sandbox.__setVerifyCode("CORRECT", Date.now() + 60000);
  const before = getProfile(env);
  resetCounters(env);
  dispatchKeydown(mainInput, "Enter");
  const after = getProfile(env);
  check(14, getSaveCalls(env) === 0, "验证码错误主输入框 Enter：不保存");
  check(15, !isModalClosed(env), "验证码错误主输入框 Enter：不关闭弹窗");
  check(16, after.email === before.email, "验证码错误主输入框 Enter：邮箱未变化");
});

/* 6. 验证码错误，在验证码输入框按 Enter */
runTest("verify-error-enter-verify", (env, sandbox) => {
  sandbox.openEditModal("email");
  env.elements.get("editModalInput")._value = "new@test.com";
  const verifyInput = env.elements.get("editModalVerifyInput");
  verifyInput._value = "WRONGCODE";
  sandbox.__setVerifyCode("CORRECT", Date.now() + 60000);
  const before = getProfile(env);
  resetCounters(env);
  dispatchKeydown(verifyInput, "Enter");
  const after = getProfile(env);
  check(17, getSaveCalls(env) === 0, "验证码错误验证码框 Enter：不保存");
  check(18, !isModalClosed(env), "验证码错误验证码框 Enter：不关闭弹窗");
  check(19, after.email === before.email, "验证码错误验证码框 Enter：邮箱未变化");
});

/* 7. 验证码过期 */
runTest("verify-expired", (env, sandbox) => {
  sandbox.openEditModal("email");
  env.elements.get("editModalInput")._value = "new@test.com";
  env.elements.get("editModalVerifyInput")._value = "CORRECT";
  sandbox.__setVerifyCode("CORRECT", Date.now() - 1000);
  const before = getProfile(env);
  resetCounters(env);
  dispatchClick(env.elements.get("editModalConfirm"));
  const after = getProfile(env);
  const verifyError = env.elements.get("editModalVerifyError");
  check(20, getSaveCalls(env) === 0, "验证码过期：不保存");
  check(21, verifyError && verifyError._textContent.includes("过期"), "验证码过期：显示过期提示");
  check(22, after.email === before.email, "验证码过期：邮箱未变化");
});

/* 8. 验证码正确，在验证码输入框按 Enter */
runTest("verify-correct-enter", (env, sandbox) => {
  sandbox.openEditModal("email");
  env.elements.get("editModalInput")._value = "new@test.com";
  const verifyInput = env.elements.get("editModalVerifyInput");
  verifyInput._value = "CORRECT";
  sandbox.__setVerifyCode("CORRECT", Date.now() + 60000);
  resetCounters(env);
  dispatchKeydown(verifyInput, "Enter");
  const after = getProfile(env);
  check(23, getSaveCalls(env) === 1, "验证码正确验证码框 Enter：只保存一次");
  check(24, isModalClosed(env), "验证码正确验证码框 Enter：弹窗关闭");
  check(25, after.email === "new@test.com", "验证码正确验证码框 Enter：邮箱更新");
});

/* 9. 必填字段为空 */
runTest("empty-field", (env, sandbox) => {
  sandbox.openEditModal("nickname");
  env.elements.get("editModalInput")._value = "";
  const before = getProfile(env);
  resetCounters(env);
  dispatchClick(env.elements.get("editModalConfirm"));
  const after = getProfile(env);
  check(26, getSaveCalls(env) === 0, "必填字段为空：不保存");
  check(27, !isModalClosed(env), "必填字段为空：不关闭弹窗");
  check(28, after.nickname === before.nickname, "必填字段为空：昵称未变化");
});

/* 10. 连续两次 Enter */
runTest("consecutive-enter", (env, sandbox) => {
  sandbox.openEditModal("password");
  const newPwd = env.elements.get("editModalInput");
  newPwd._value = "newpass456";
  env.elements.get("editModalOldPasswordInput")._value = "oldpass123";
  resetCounters(env);
  dispatchKeydown(newPwd, "Enter");
  dispatchKeydown(newPwd, "Enter");
  check(29, getSaveCalls(env) <= 1, "连续两次 Enter：最多只保存一次");
});

/* 11. 连续两次点击确认 */
runTest("consecutive-click", (env, sandbox) => {
  sandbox.openEditModal("password");
  env.elements.get("editModalInput")._value = "newpass456";
  env.elements.get("editModalOldPasswordInput")._value = "oldpass123";
  resetCounters(env);
  const confirmBtn = env.elements.get("editModalConfirm");
  dispatchClick(confirmBtn);
  dispatchClick(confirmBtn);
  check(30, getSaveCalls(env) <= 1, "连续两次点击确认：最多只保存一次");
});

/* 12. Escape */
runTest("escape", (env, sandbox) => {
  sandbox.openEditModal("password");
  const newPwd = env.elements.get("editModalInput");
  newPwd._value = "newpass456";
  const before = getProfile(env);
  resetCounters(env);
  dispatchKeydown(newPwd, "Escape");
  const after = getProfile(env);
  check(31, getSaveCalls(env) === 0, "Escape：不保存");
  check(32, after.password === before.password, "Escape：密码未变化");
});

passed.forEach((line) => console.log(line));
failed.forEach((line) => console.error(line));
console.log(`\nPassed: ${passed.length}`);
console.log(`Failed: ${failed.length}`);
if (failed.length) process.exit(1);
console.log("All profile submit runtime checks passed");
process.exit(0);
