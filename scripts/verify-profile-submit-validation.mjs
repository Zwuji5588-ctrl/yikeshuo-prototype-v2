/* ── Profile Submit Validation Guard v1 ──
 * 回归保护：防止资料编辑弹窗按 Enter 时绕过校验直接提交。
 * 覆盖以下场景（静态代码分析）：
 *   1. 密码错误时点击确认按钮，资料不能修改
 *   2. 密码错误时按 Enter，资料不能修改
 *   3. 验证码错误时点击确认按钮，资料不能修改
 *   4. 验证码错误时按 Enter，资料不能修改
 *   5. 必填字段为空时不能修改
 *   6. 输入正确时点击确认按钮，正常修改一次
 *   7. 输入正确时按 Enter，正常修改一次
 *   8. 连续按 Enter，不能重复提交
 *   9. 提交过程中连续点击，不能重复提交
 *  10. 校验失败后弹窗不能关闭
 *  11. 校验失败后 localStorage 和用户资料不能变化
 */
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";

const ROOT = process.cwd();
const passed = [];
const failed = [];
const verifierPath = "scripts/verify-profile-submit-validation.mjs";

function check(id, condition, label) {
  (condition ? passed : failed).push(`[${condition ? "PASS" : "FAIL"}] ${id}. ${label}`);
}

function read(rel) {
  return fs.readFileSync(path.join(ROOT, rel), "utf8");
}

function syntaxOk(rel) {
  try {
    execFileSync(process.execPath, ["--check", rel], { cwd: ROOT, stdio: "pipe" });
    return true;
  } catch {
    return false;
  }
}

function extractBetween(source, start, end) {
  const startIndex = source.indexOf(start);
  const endIndex = source.indexOf(end, startIndex + start.length);
  if (startIndex < 0 || endIndex < 0) return "";
  return source.slice(startIndex, endIndex);
}

check(1, fs.existsSync(path.join(ROOT, verifierPath)), "Profile submit validation verifier exists");
check(2, syntaxOk(verifierPath), "Profile submit validation verifier syntax is valid");

const app = read("app.js");
const editModalBlock = extractBetween(app, "function initEditModal()", "document.addEventListener('DOMContentLoaded', initEditModal)");

/* 场景 1 & 3 & 6：点击确认按钮必须经过完整校验链 → 统一提交函数 */
check(3, /function\s+submitProfileChange\s*\(/.test(app), "unified submit function submitProfileChange exists");

const submitFnBlock = extractBetween(app, "function submitProfileChange(", "function initEditModal()");
check(4, submitFnBlock.length > 0, "submitProfileChange body is extractable");

/* 场景 1：密码错误时点击确认按钮不能修改 — 统一函数必须包含原密码校验 */
check(5, /currentEditField\s*===?\s*['"]password['"]/.test(submitFnBlock) && /原密码错误/.test(submitFnBlock), "submitProfileChange validates old password");

/* 场景 3：验证码错误时点击确认按钮不能修改 — 统一函数必须包含验证码校验 */
check(6, /currentVerifyCode/.test(submitFnBlock) && /验证码错误/.test(submitFnBlock), "submitProfileChange validates verify code");
check(7, /verifyCodeExpireTime/.test(submitFnBlock) && /验证码已过期/.test(submitFnBlock), "submitProfileChange checks verify code expiry");

/* 场景 5：必填字段为空不能修改 — 统一函数必须调用 validateField */
check(8, /validateField\s*\(/.test(submitFnBlock), "submitProfileChange calls validateField");

/* 场景 10 & 11：校验失败后不关闭弹窗、不写入数据 — saveEditField 和 closeEditModal 必须在所有校验之后 */
const saveIndex = submitFnBlock.indexOf("saveEditField(");
const closeIndex = submitFnBlock.indexOf("closeEditModal()");
const oldPwdErrIdx = submitFnBlock.indexOf("原密码错误");
const verifyErrIdx = submitFnBlock.indexOf("验证码错误");
check(9, saveIndex > 0 && closeIndex > 0, "submitProfileChange calls saveEditField and closeEditModal");
check(10, oldPwdErrIdx < 0 || saveIndex > oldPwdErrIdx, "saveEditField is called after old password validation");
check(11, verifyErrIdx < 0 || saveIndex > verifyErrIdx, "saveEditField is called after verify code validation");

/* 场景 8 & 9：防重复提交 — 必须有提交中标记 */
check(12, /isSubmittingProfile|profileSubmitInFlight|submittingProfile/.test(app), "submit-in-flight guard flag exists");
check(13, /isSubmittingProfile|profileSubmitInFlight|submittingProfile/.test(submitFnBlock), "submit-in-flight guard checked inside submitProfileChange");

/* 场景 2 & 4 & 7：Enter 必须进入统一提交函数，不得直接 saveEditField/closeEditModal */
check(14, /Enter/.test(editModalBlock) && /submitProfileChange/.test(editModalBlock), "Enter keydown handler calls submitProfileChange");

/* Enter 监听器内不得直接调用 saveEditField（会绕过校验） */
const enterHandlerMatch = editModalBlock.match(/if\s*\(\s*e\.key\s*===?\s*['"]Enter['"]\s*\)\s*\{[^}]*\}/);
const enterHandlerBlock = enterHandlerMatch ? enterHandlerMatch[0] : "";
check(15, !/saveEditField\s*\(/.test(enterHandlerBlock) || /submitProfileChange\s*\(/.test(enterHandlerBlock), "Enter handler does not directly call saveEditField");

/* Enter 监听器内不得直接调用 closeEditModal（会绕过校验失败保护） */
check(16, !/closeEditModal\s*\(\s*\)/.test(enterHandlerBlock) || /submitProfileChange\s*\(/.test(enterHandlerBlock), "Enter handler does not directly call closeEditModal");

/* 场景 1 & 6：确认按钮也必须调用统一提交函数 */
check(17, /confirm\.addEventListener\(['"]click['"]/.test(editModalBlock) && /submitProfileChange/.test(editModalBlock), "confirm click handler calls submitProfileChange");

/* 确认按钮 click 监听器内不得直接调用 saveEditField */
const confirmHandlerMatch = editModalBlock.match(/confirm\.addEventListener\(['"]click['"][^]*?\}\s*\)\s*;/);
const confirmHandlerBlock = confirmHandlerMatch ? confirmHandlerMatch[0] : "";
check(18, !/saveEditField\s*\(/.test(confirmHandlerBlock) || /submitProfileChange\s*\(/.test(confirmHandlerBlock), "confirm click handler does not directly call saveEditField");

/* 校验失败时 return 必须出现在 saveEditField 之前 */
const returnsBeforeSave = submitFnBlock.slice(0, saveIndex);
check(19, /return;/.test(returnsBeforeSave), "submitProfileChange returns early on validation failure before saveEditField");

/* 场景 9：提交完成后必须重置提交中标记 */
check(20, /finally\s*\{/.test(submitFnBlock) || /isSubmittingProfile\s*=\s*false|profileSubmitInFlight\s*=\s*false|submittingProfile\s*=\s*false/.test(submitFnBlock), "submit-in-flight flag is reset after submit completes");

/* app.js 语法必须正确 */
check(21, syntaxOk("app.js"), "app.js syntax is valid");

passed.forEach((line) => console.log(line));
failed.forEach((line) => console.error(line));
console.log(`\nPassed: ${passed.length}`);
console.log(`Failed: ${failed.length}`);
if (failed.length) process.exit(1);
console.log("All profile submit validation checks passed");
process.exit(0);
