import { createRequire } from "node:module";
import fs from "node:fs";
import path from "node:path";

const require = createRequire(import.meta.url);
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

class FakeElement {
  constructor(tag) {
    this.tagName = String(tag || "div").toUpperCase();
    this.children = [];
    this.attributes = {};
    this.style = {};
    this.disabled = false;
    this.hidden = false;
    this.eventListeners = {};
    this.parentNode = null;
    this._text = "";
    const classes = new Set();
    this.classList = {
      add: (...names) => names.filter(Boolean).forEach((name) => classes.add(name)),
      remove: (...names) => names.forEach((name) => classes.delete(name)),
      contains: (name) => classes.has(name),
      toggle: (name, force) => {
        if (force === true) classes.add(name);
        else if (force === false) classes.delete(name);
        else if (classes.has(name)) classes.delete(name);
        else classes.add(name);
      },
    };
    Object.defineProperty(this, "className", {
      get: () => Array.from(classes).join(" "),
      set: (value) => {
        classes.clear();
        String(value || "").split(/\s+/).filter(Boolean).forEach((name) => classes.add(name));
      },
    });
    Object.defineProperty(this, "textContent", {
      get: () => this._text + this.children.map((child) => child.textContent || "").join(""),
      set: (value) => {
        this._text = String(value || "");
        this.children = [];
      },
    });
  }
  setAttribute(name, value) {
    this.attributes[name] = String(value);
    if (name === "class") this.className = value;
  }
  getAttribute(name) {
    return Object.prototype.hasOwnProperty.call(this.attributes, name) ? this.attributes[name] : null;
  }
  hasAttribute(name) {
    return Object.prototype.hasOwnProperty.call(this.attributes, name);
  }
  appendChild(child) {
    if (child) {
      child.parentNode = this;
      this.children.push(child);
    }
    return child;
  }
  addEventListener(type, handler) {
    (this.eventListeners[type] ||= []).push(handler);
  }
  querySelector(selector) {
    return this.querySelectorAll(selector)[0] || null;
  }
  querySelectorAll(selector) {
    const out = [];
    const matches = (node) => {
      if (selector.startsWith(".")) return node.classList.contains(selector.slice(1));
      if (selector.startsWith("[")) {
        const raw = selector.slice(1, -1);
        const parts = raw.split("=");
        const name = parts[0];
        if (!Object.prototype.hasOwnProperty.call(node.attributes, name)) return false;
        if (parts.length === 1) return true;
        return node.attributes[name] === parts.slice(1).join("=").replace(/^["']|["']$/g, "");
      }
      return node.tagName === selector.toUpperCase();
    };
    const walk = (node) => (node.children || []).forEach((child) => {
      if (matches(child)) out.push(child);
      walk(child);
    });
    walk(this);
    return out;
  }
}

global.document = {
  createElement: (tag) => new FakeElement(tag),
  createElementNS: (ns, tag) => new FakeElement(tag),
  createTextNode: (text) => {
    const node = new FakeElement("#text");
    node.textContent = text;
    return node;
  },
};

global.window = {
  RuntimeProgressSummary: {
    getAbilityGrowth() { return { score: 286, maxScore: 1000 }; },
  },
  LessonAudioCoordinator: {
    stop() {},
    canUseSlow() { return true; },
    getSnapshot() { return { status: "idle" }; },
  },
  LearningState: {
    recordLearningEvidenceEvent() {},
    saveLessonSessionDraft() {},
    getLessonSessionDraft() { return null; },
  },
};

const index = read("index.html");
const shellSource = read("js/lesson-session/lesson-session-shell.js");
const appSource = read("app.js");
const shell = require("../js/lesson-session/lesson-session-shell.js");
const domain = require("../js/domain/course-content/course-content-domain.js");

const lesson = domain.getLesson("pre-a1-001");
const state = shell.createMicroTaskLessonState(lesson);
const container = new FakeElement("div");
shell.renderLessonSessionShell(container, { lesson, initialState: state, onExit() {} });

const closeButton = container.querySelector(".lesson-session__back");
const progress = container.querySelector(".lesson-session__progress");
const taskPosition = container.querySelector(".ls-task-position");
const primary = container.querySelector(".lesson-session__primary-button");
const helperButtons = container.querySelectorAll(".ls-act-btn");

const tabLabels = [...index.matchAll(/<button class="tab[^"]*"[^>]*aria-label="([^"]+)"/g)].map((match) => match[1]);
check(1, tabLabels.join("|") === "首页|练习|阅读|我的", "bottom navigation exposes the four Tab names as aria labels", `actual=${tabLabels.join("|")}`);
check(2, !index.includes("data-target=\"learn\"") && !index.includes("学习 Tab"), "no legacy fifth learning Tab is exposed");
check(3, /<nav class="tab-bar"[^>]*aria-label="[^"]+"/.test(index), "bottom tab bar has a navigation aria-label");
check(4, !!closeButton && closeButton.tagName === "BUTTON" && closeButton.getAttribute("aria-label"), "lesson close control is a labelled button");
check(5, !!progress && progress.getAttribute("aria-label")?.includes("阶段能力成长"), "lesson progress bar has stage ability aria text");
check(6, !!taskPosition && taskPosition.getAttribute("aria-label")?.includes("当前任务"), "task position badge has an accessible label");
check(7, !!primary && primary.tagName === "BUTTON" && typeof primary.disabled === "boolean", "lesson primary action is a real button with disabled state");
check(8, helperButtons.length >= 3 && helperButtons.every((button) => !!button.getAttribute("aria-label")), "lesson helper actions are labelled buttons");
check(9, /if\s*\(\s*primary\.disabled\s*\)\s*return/.test(shellSource), "primary click handler respects disabled state");
check(10, /if\s*\(\s*slow\.disabled/.test(shellSource), "slow helper click handler respects disabled state");
check(11, /aria-pressed/.test(shellSource), "toggle-like helper actions expose aria-pressed");
check(12, /aria-hidden",\s*"true"/.test(shellSource), "decorative lesson SVG or illustration nodes are hidden from assistive tech");
check(13, !/aria-label[^;\n]*\?{3,}/.test(shellSource), "user-facing aria-label source contains no question mark placeholders");
check(14, !/\?{3,}/.test(shellSource), "lesson shell source contains no consecutive question mark placeholders");
check(15, !/�|\\uFFFD/.test(shellSource + index + appSource), "core UI sources contain no unicode replacement characters");
check(16, /role="dialog"[\s\S]{0,80}aria-modal="true"|aria-modal="true"[\s\S]{0,80}role="dialog"/.test(index), "modal surfaces declare dialog semantics");
check(17, /hidden/.test(index), "initially hidden overlays use hidden semantics");
check(18, /addEventListener\("keydown"[\s\S]*Enter|event\.key === "Enter"|event\.key === " "/.test(appSource), "keyboard activation paths are present for custom interactive surfaces");
check(19, /disabled\s*=/.test(shellSource) && /disabled/.test(index), "disabled states are represented semantically, not only by CSS");
check(20, !/display:\s*none\s*!important[\s\S]{0,120}focus/.test(read("styles.css")), "styles do not hide focus targets with broad display-none focus hacks");

for (const line of [...passed, ...failed]) console.log(line);
console.log(`\nPassed: ${passed.length}`);
console.log(`Failed: ${failed.length}`);
if (failed.length) {
  console.error("Accessibility interaction contract verification FAILED");
  process.exit(1);
}
console.log("Accessibility interaction contract verification passed");
