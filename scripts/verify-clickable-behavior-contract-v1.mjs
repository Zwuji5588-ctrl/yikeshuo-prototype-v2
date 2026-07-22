import fs from "node:fs";
import path from "node:path";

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

class Element {
  constructor(tag) {
    this.tagName = String(tag).toUpperCase();
    this.children = [];
    this.attributes = {};
    this.style = {};
    this.className = "";
    this.textContent = "";
    this.disabled = false;
    this.hidden = false;
    this.listeners = {};
    this.parentNode = null;
    this.firstChild = null;
    this.classList = {
      add: (...names) => { this.className = Array.from(new Set((this.className || "").split(/\s+/).filter(Boolean).concat(names))).join(" "); },
      remove: (...names) => { this.className = (this.className || "").split(/\s+/).filter((item) => !names.includes(item)).join(" "); },
      toggle: (name, force) => {
        const has = this.className.split(/\s+/).includes(name);
        const next = force == null ? !has : !!force;
        if (next) this.classList.add(name); else this.classList.remove(name);
        return next;
      },
      contains: (name) => this.className.split(/\s+/).includes(name)
    };
  }
  setAttribute(name, value) { this.attributes[name] = String(value); }
  getAttribute(name) { return this.attributes[name]; }
  appendChild(child) {
    child.parentNode = this;
    this.children.push(child);
    this.firstChild = this.children[0] || null;
    return child;
  }
  removeChild(child) {
    this.children = this.children.filter((item) => item !== child);
    this.firstChild = this.children[0] || null;
    return child;
  }
  addEventListener(type, fn) { this.listeners[type] = fn; }
  click() { if (this.listeners.click) this.listeners.click({ target: this, preventDefault() {} }); }
  matches(selector) {
    if (selector.startsWith(".")) return this.className.split(/\s+/).includes(selector.slice(1));
    if (selector.startsWith("[data-target=")) return this.attributes["data-target"] === selector.match(/"([^"]+)"/)?.[1];
    return selector.toUpperCase() === this.tagName;
  }
  querySelector(selector) { return this.querySelectorAll(selector)[0] || null; }
  querySelectorAll(selector) {
    const found = [];
    const visit = (node) => {
      if (node.matches && node.matches(selector)) found.push(node);
      node.children.forEach(visit);
    };
    this.children.forEach(visit);
    return found;
  }
}

global.document = {
  createElement: (tag) => new Element(tag),
  createElementNS: (_ns, tag) => new Element(tag),
  createTextNode(text) { const node = new Element("#text"); node.textContent = String(text || ""); return node; },
  querySelectorAll() { return []; }
};

let evidenceCount = 0;
let saveCount = 0;
global.window = {
  LessonAudioCoordinator: {
    stop() {},
    beginRecording() {},
    endRecording() {},
    canUseSlow() { return false; },
    getSnapshot() { return { status: "idle" }; }
  },
  RuntimeProgressSummary: { getAbilityGrowth() { return { score: 0, maxScore: 1000 }; } },
  LearningState: {
    getLessonSessionDraft() { return null; },
    saveLessonSessionDraft() { saveCount += 1; },
    recordLearningEvidenceEvent() { evidenceCount += 1; },
    clearLessonSessionDraft() {}
  },
  CustomEvent: function CustomEvent(type, init) { return { type, detail: init && init.detail }; },
  dispatchEvent() {}
};

const shell = await import(`../js/lesson-session/lesson-session-shell.js?clickable=${Date.now()}`);
const shellApi = shell.default || shell;
const html = read("index.html");
const appSource = read("app.js");
const shellSource = read("js/lesson-session/lesson-session-shell.js");

const lesson = {
  lessonId: "clickable-lesson",
  title: "Clickable",
  shortTitle: "Clickable",
  microTasks: [
    {
      id: "listen_choice",
      type: "listen_choice",
      prompt: "Choose",
      rounds: [{ id: "r1", correctAnswer: "A", options: ["A", "B"], targetText: "A" }],
      internalLearningPhase: "comprehension",
      learningObjective: "clickable"
    }
  ]
};
const container = new Element("div");
shellApi.renderLessonSessionShell(container, { lesson, onExit() {} });
const primary = container.querySelector(".lesson-session__primary-button");
const beforeEvidence = evidenceCount;
const beforeSave = saveCount;
primary?.click();
const state = shellApi.__getCurrentShellStateForTests();

const navTargets = [...html.matchAll(/data-target="([^"]+)"/g)].map((match) => match[1]);
const uniqueNavTargets = Array.from(new Set(navTargets.filter((target) => ["home", "practice", "reading", "profile", "learning"].includes(target))));

check(1, uniqueNavTargets.length === 4, "bottom navigation exposes exactly four clickable tab targets", uniqueNavTargets.join(","));
check(2, uniqueNavTargets.includes("home") && uniqueNavTargets.includes("practice") && uniqueNavTargets.includes("reading") && uniqueNavTargets.includes("profile"), "four tab targets are home/practice/reading/profile");
check(3, !uniqueNavTargets.includes("learning"), "legacy learning tab has no clickable target");
check(4, primary instanceof Element, "lesson primary action is rendered as a button");
check(5, primary?.disabled === true, "blocked lesson primary action is disabled");
check(6, evidenceCount === beforeEvidence, "clicking disabled primary action writes no evidence");
check(7, saveCount === beforeSave, "clicking disabled primary action saves no draft mutation");
check(8, state?.microTaskState?.currentTaskIndex === 0, "clicking disabled primary action does not advance task index");
check(9, /if\s*\(primary\.disabled\)\s*return/.test(shellSource), "primary click handler has a disabled guard");
check(10, /if\s*\(slow\.disabled/.test(shellSource), "slow helper click handler has a disabled guard");
check(11, /if\s*\(state\.currentTaskIndex\s*>\s*0\)\s*goToPreviousMicroTask/.test(shellSource), "previous helper only navigates when allowed");
check(12, /if\s*\(result\s*&&\s*result\.completionFinalization[\s\S]*status\s*===\s*["']failed["']\)\s*return/.test(shellSource), "completion next button guards failed finalization");
check(13, /homeBtn\.disabled\s*=/.test(shellSource) && /nextBtn\.disabled\s*=/.test(shellSource), "completion buttons expose disabled state");
check(14, /addEventListener\(["']keydown["']/.test(appSource) || /keydown/.test(shellSource), "keyboard interaction paths exist");
check(15, !/onclick\s*=/.test(shellSource), "lesson shell does not use inline onclick handlers");
check(16, !/href=["']#["']/.test(html), "navigation does not rely on inert hash-only anchors");
check(17, /data-action=|data-target=|addEventListener\(["']click["']/.test(appSource), "app clickable surfaces are wired through explicit actions or click handlers");
check(18, /disabled\s*=/.test(shellSource), "lesson shell sets semantic disabled states");
check(19, /aria-label/.test(shellSource + html), "clickable controls include accessible labels");
check(20, !/pointer-events\s*:\s*none[\s\S]{0,80}button/.test(read("styles.css")), "styles do not make buttons inert via broad pointer-events overrides");

for (const line of [...passed, ...failed]) console.log(line);
console.log("");
console.log(`Passed: ${passed.length}`);
console.log(`Failed: ${failed.length}`);

if (failed.length) {
  console.error("Clickable behavior contract v1 verification FAILED");
  process.exit(1);
}

console.log("Clickable behavior contract v1 verification passed");
