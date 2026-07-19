/* verify-reading-vocabulary-practice-pipeline.mjs
 * Runtime guard: reading "add to vocabulary" must work when the old static
 * lesson DOM is absent. The verifier executes the browser runtime in a VM
 * instead of relying on source-string checks for the main behavior.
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

function read(rel) {
  return fs.readFileSync(path.join(ROOT, rel), "utf8");
}

class FakeClassList {
  constructor() { this.values = new Set(); }
  add(...names) { names.forEach((name) => this.values.add(name)); }
  remove(...names) { names.forEach((name) => this.values.delete(name)); }
  contains(name) { return this.values.has(name); }
  toggle(name, force) {
    const next = force === undefined ? !this.values.has(name) : Boolean(force);
    if (next) this.values.add(name);
    else this.values.delete(name);
    return next;
  }
}

class FakeElement {
  constructor(tagName = "div", options = {}) {
    this.tagName = String(tagName).toUpperCase();
    this.id = options.id || "";
    this.className = options.className || "";
    this.dataset = { ...(options.dataset || {}) };
    this.style = {};
    this.hidden = options.hidden === true;
    this.children = [];
    this.parentNode = null;
    this.textContent = options.textContent || "";
    this.innerHTML = options.innerHTML || "";
    this.attributes = {};
    this.listeners = {};
    this.queryCache = new Map();
    this.classList = new FakeClassList();
    this.scrollTop = 0;
    this.scrollHeight = options.scrollHeight || 1000;
    this.clientHeight = options.clientHeight || 500;
    this.offsetWidth = options.offsetWidth || 320;
  }
  appendChild(child) { child.parentNode = this; this.children.push(child); return child; }
  insertAdjacentHTML() {}
  remove() {
    if (this.parentNode) this.parentNode.children = this.parentNode.children.filter((child) => child !== this);
    this.parentNode = null;
  }
  addEventListener(type, handler) {
    if (!this.listeners[type]) this.listeners[type] = [];
    this.listeners[type].push(handler);
  }
  dispatch(type, event = {}) {
    (this.listeners[type] || []).forEach((handler) => handler(event));
  }
  setAttribute(name, value = "") { this.attributes[name] = String(value); if (name === "hidden") this.hidden = true; }
  removeAttribute(name) { delete this.attributes[name]; if (name === "hidden") this.hidden = false; }
  toggleAttribute(name, force) {
    const next = force === undefined ? !this.attributes[name] : Boolean(force);
    if (next) this.setAttribute(name, "");
    else this.removeAttribute(name);
    return next;
  }
  getAttribute(name) { return this.attributes[name] ?? null; }
  hasAttribute(name) { return Object.prototype.hasOwnProperty.call(this.attributes, name); }
  querySelector(selector) {
    const docResult = this.ownerDocument?.querySelector(selector);
    if (docResult) return docResult;
    if (!this.queryCache.has(selector)) {
      const tag = selector === "button" || selector.includes("button") ? "button"
        : selector === "h2" || selector.includes("h2") ? "h2"
        : selector === "strong" || selector.includes("strong") ? "strong"
        : selector === "small" || selector.includes("small") ? "small"
        : selector === "input" || selector.includes("input") ? "input"
        : "span";
      const child = new FakeElement(tag);
      child.ownerDocument = this.ownerDocument;
      this.queryCache.set(selector, child);
    }
    return this.queryCache.get(selector);
  }
  querySelectorAll(selector) { return this.ownerDocument?.querySelectorAll(selector) || []; }
  closest(selector) {
    if (selector === ".word" && this.className.includes("word")) return this;
    if (selector === ".highlight-menu" && this.className.includes("highlight-menu")) return this;
    if (selector === "button" && this.tagName === "BUTTON") return this;
    return null;
  }
  getBoundingClientRect() { return { left: 16, top: 16, right: 96, bottom: 42, width: 80, height: 26 }; }
  click() { this.dispatch("click", { target: this, preventDefault() {} }); }
}

function createDocument() {
  const byId = new Map();
  const all = [];
  const doc = {
    body: null,
    documentElement: null,
    listeners: {},
    createElement(tagName) {
      const el = new FakeElement(tagName);
      el.ownerDocument = doc;
      all.push(el);
      return el;
    },
    getElementById(id) { return byId.get(id) || null; },
    querySelector(selector) {
      if (selector === ".ls-mic" || selector === ".ls-card-sentence") return null;
      if (selector === ".screen") return byId.get("screen");
      if (selector === ".page-reader") return byId.get("readerPage");
      if (selector === ".page-reader .sub-nav strong") return byId.get("readerTitle");
      if (selector === ".reader-progress span") return byId.get("readerProgressFill");
      if (selector === ".phone") return byId.get("phone");
      if (selector === ".word-list") return byId.get("wordList");
      if (selector === ".vocab-empty") return byId.get("vocabEmpty");
      if (selector === ".flash-card") return byId.get("flashCard");
      if (selector === ".word-detail-card") return byId.get("wordDetail");
      if (selector === ".vocab-new-section") return byId.get("vocabNewSection");
      return null;
    },
    querySelectorAll(selector) {
      if (selector === ".ls-mic" || selector === ".ls-card-sentence") return [];
      if (selector === ".tab" || selector === ".page") return [];
      if (selector === ".fav-tabs button") return [];
      if (selector === ".article-card") return [];
      return [];
    },
    addEventListener(type, handler) {
      if (!doc.listeners[type]) doc.listeners[type] = [];
      doc.listeners[type].push(handler);
    },
    removeEventListener(type, handler) {
      doc.listeners[type] = (doc.listeners[type] || []).filter((item) => item !== handler);
    },
  };

  function register(id, el) {
    el.id = id;
    el.ownerDocument = doc;
    byId.set(id, el);
    all.push(el);
    return el;
  }

  doc.body = register("body", new FakeElement("body"));
  doc.documentElement = register("html", new FakeElement("html"));
  register("screen", new FakeElement("div", { className: "screen" }));
  register("phone", new FakeElement("div", { className: "phone" }));
  register("readerPage", new FakeElement("section", { className: "page page-reader" }));
  register("readerTitle", new FakeElement("strong", { textContent: "A cup of coffee, please" }));
  register("reader-text", new FakeElement("article", { className: "reader-content", scrollHeight: 1200, clientHeight: 600 }));
  register("readerProgressBar", new FakeElement("div"));
  register("readerProgressFill", new FakeElement("span"));
  register("readerProgressThumb", new FakeElement("i"));
  register("longpress-menu", new FakeElement("div", { className: "longpress-menu", hidden: true }));
  register("readingStatNewWords", new FakeElement("strong", { textContent: "0" }));
  register("chapterLabel", new FakeElement("button"));
  register("prevChapterBtn", new FakeElement("button"));
  register("nextChapterBtn", new FakeElement("button"));
  register("wordList", new FakeElement("div", { className: "word-list" }));
  register("vocabEmpty", new FakeElement("p", { className: "vocab-empty" }));
  register("flashCard", new FakeElement("article", { className: "flash-card" }));
  register("wordDetail", new FakeElement("article", { className: "word-detail-card" }));
  register("vocabNewSection", new FakeElement("section", { className: "vocab-new-section" }));
  register("vocabNewCount", new FakeElement("strong", { textContent: "0" }));
  register("vocabReviewCount", new FakeElement("strong", { textContent: "0" }));
  register("vocabFocusCount", new FakeElement("strong", { textContent: "0" }));
  register("vocabMasteredCount", new FakeElement("strong", { textContent: "0" }));
  return doc;
}

function createSandbox() {
  const storage = new Map();
  const document = createDocument();
  const sandbox = {
    console,
    document,
    window: null,
    localStorage: {
      getItem(key) { return storage.has(key) ? storage.get(key) : null; },
      setItem(key, value) { storage.set(String(key), String(value)); },
      removeItem(key) { storage.delete(String(key)); },
      clear() { storage.clear(); },
      key(index) { return Array.from(storage.keys())[index] || null; },
      get length() { return storage.size; },
    },
    navigator: { userAgent: "verify-reading-vocabulary-practice-pipeline" },
    location: { hash: "#reader", search: "" },
    history: { replaceState() {}, pushState() {} },
    addEventListener() {},
    removeEventListener() {},
    scrollTo() {},
    requestAnimationFrame(fn) { return fn(); },
    cancelAnimationFrame() {},
    setTimeout(fn) { if (typeof fn === "function") fn(); return 1; },
    clearTimeout() {},
    setInterval() { return 1; },
    clearInterval() {},
    Date,
    Math,
    JSON,
    Number,
    String,
    Array,
    Object,
    Set,
    Map,
    RegExp,
    Error,
    Promise,
    URLSearchParams,
    speechSynthesis: { getVoices() { return []; }, cancel() {}, speak() {} },
    SpeechSynthesisUtterance: function SpeechSynthesisUtterance(text) { this.text = text; },
    Audio: function Audio() { return { play() { return Promise.resolve(); }, pause() {} }; },
    getComputedStyle() { return {}; },
  };
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;
  FakeElement.ELEMENT_NODE = 1;
  sandbox.Node = FakeElement;
  sandbox.Element = FakeElement;
  sandbox.HTMLElement = FakeElement;
  sandbox.__storage = storage;
  return vm.createContext(sandbox);
}

function runScript(context, rel) {
  vm.runInContext(read(rel), context, { filename: rel });
}

function loadRuntime(storageSeed) {
  const context = createSandbox();
  if (storageSeed instanceof Map) {
    for (const [key, value] of storageSeed.entries()) context.__storage.set(key, value);
  }
  [
    "js/store.js",
    "js/schema.js",
    "js/weakpoint-store.js",
    "js/learning-path-store.js",
    "js/recommendation/daily-recommendation-plan.js",
    "js/reinforcement-queue-store.js",
    "js/grammar-store.js",
    "js/lesson-flow.js",
    "js/delay.js",
    "js/state.js",
    "js/data/mvp-learning-data.js",
    "js/domain/practice/practice-modality-contracts.js",
    "js/domain/evidence/learning-evidence-contracts.js",
    "js/domain/memory/memory-item-identity.js",
    "js/domain/memory/memory-vocabulary-events.js",
    "js/domain/memory/memory-scheduler.js",
    "js/domain/memory/memory-state-projector.js",
    "js/domain/memory/memory-legacy-word-migration.js",
    "js/domain/memory/vocabulary-memory-read-model.js",
    "js/domain/memory/vocabulary-memory-consumer-projection.js",
    "js/domain/memory/vocabulary-legacy-metadata-adapter.js",
    "js/engines/learning-state.js",
    "js/engines/assessment-engine.js",
    "js/engines/course-engine.js",
    "js/engines/reinforcement-engine.js",
    "js/engines/practice-engine.js",
    "js/data/course-content-v1.js",
    "js/data/pre-a1-001-microtasks.js",
    "js/content/course-content-domain.js",
    "js/domain/course-content/pre-a1-content.js",
    "js/domain/course-content/course-content-domain.js",
    "js/domain/practice/listening-practice-resources.js",
    "js/domain/practice/vocabulary-practice-resources.js",
    "js/domain/practice/grammar-practice-resources.js",
    "js/domain/practice/practice-resource-registry.js",
    "js/domain/practice/candidate-materializer.js",
    "js/domain/practice/practice-session-generator.js",
    "js/domain/practice/reinforcement-reassessment-state-machine.js",
    "js/domain/practice/adaptive-reinforcement-scheduler.js",
    "js/practice/practice-runtime-adapter.js",
    "js/practice/listening-practice-vertical-slice.js",
    "js/practice/vocabulary-practice-vertical-slice.js",
    "js/practice/grammar-practice-vertical-slice.js",
    "js/engines/stage-engine.js",
    "js/data/stage-challenge-content.js",
    "js/reading/reading-content-registry.js",
    "js/reading/reading-user-state.js",
    "js/system/learning-context-linker.js",
    "js/system/runtime-progress-summary.js",
  ].forEach((rel) => runScript(context, rel));
  runScript(context, "app.js");
  runScript(context, "data/reader-enhance.js");
  return context;
}

const appSource = read("app.js");
const readerEnhanceSource = read("data/reader-enhance.js");
const shellSource = read("js/lesson-session/lesson-session-shell.js");

let runtime = null;
try {
  runtime = loadRuntime();
  check(1, true, "runtime loads without old static .ls-mic/.ls-card-sentence DOM");
} catch (error) {
  check(1, false, "runtime loads without old static lesson DOM: " + (error.stack || error.message));
}

if (runtime) {
  const hasRecordFn = typeof runtime.window.recordReadingNewWord === "function";
  check(2, hasRecordFn, "window.recordReadingNewWord is registered at normal runtime startup");
  const testNow = "2026-07-18T08:00:00.000Z";

  const beforeReading = runtime.ReadingUserState?.loadReadingUserState?.() || {};
  const beforeProjection = runtime.ReadingUserState?.getReadingStateProjection?.({
    state: beforeReading,
    articles: runtime.ReadingContentRegistry?.getAllReadingArticles?.() || [],
    now: testNow,
  });

  let firstResult = null;
  if (hasRecordFn) {
    firstResult = runtime.window.recordReadingNewWord({ word: "phasebreadingprobe", translation: "probe word", timestamp: testNow });
  }

  const wordsAfterFirst = runtime.STORE?.getJSON?.(runtime.STORE.KEYS.WORDS, {}) || {};
  const readingAfterFirst = runtime.ReadingUserState?.loadReadingUserState?.() || {};
  const afterProjection = runtime.ReadingUserState?.getReadingStateProjection?.({
    state: readingAfterFirst,
    articles: runtime.ReadingContentRegistry?.getAllReadingArticles?.() || [],
    now: testNow,
  });
  const evidenceAfterFirst = runtime.LearningState?.getLearningState?.().learningEvidenceEvents || [];
  const isProbeReadingEvent = (event) => event?.type === "reading_word_added"
    && (event.targetText === "phasebreadingprobe" || event.metadata?.word === "phasebreadingprobe");
  const readingEventsAfterFirst = evidenceAfterFirst.filter(isProbeReadingEvent);
  const practiceDeckAfterFirst = typeof runtime.buildWordPracticeDeck === "function" ? runtime.buildWordPracticeDeck() : [];
  const vocabDeckAfterFirst = typeof runtime.buildVocabReviewDeck === "function" ? runtime.buildVocabReviewDeck() : [];

  check(3, firstResult?.added === true, "recordReadingNewWord adds a reading word");
  check(4, Object.prototype.hasOwnProperty.call(wordsAfterFirst, "phasebreadingprobe"), "STORE.KEYS.WORDS contains the added word");
  check(5, readingAfterFirst.articles?.article_001?.newWordIds?.includes("phasebreadingprobe"), "ReadingUserState records the word on the current article");
  check(6, (afterProjection?.summary?.todayNewWords || 0) === (beforeProjection?.summary?.todayNewWords || 0) + 1, "todayNewWords increases by one");
  check("6.1", readingEventsAfterFirst[0]?.timestamp === testNow, "reading word write uses the injected clock consistently");
  check(7, readingEventsAfterFirst.length === 1, "reading_word_added evidence is written once");
  check(8, vocabDeckAfterFirst.some((item) => item.word === "phasebreadingprobe" || item.text === "phasebreadingprobe"), "vocabulary projection/deck contains the added word");
  check(9, practiceDeckAfterFirst.some((item) => item.word === "phasebreadingprobe"), "buildWordPracticeDeck contains the added word");
  check("9.1", practiceDeckAfterFirst[0]?.word === "phasebreadingprobe", "user vocabulary is not hidden behind static wpCoreDeck");

  const duplicateResult = hasRecordFn
    ? runtime.window.recordReadingNewWord({ word: "phasebreadingprobe", translation: "probe word", timestamp: testNow })
    : null;
  const readingAfterDuplicate = runtime.ReadingUserState?.loadReadingUserState?.() || {};
  const eventsAfterDuplicate = runtime.LearningState?.getLearningState?.().learningEvidenceEvents || [];
  const duplicateReadingEvents = eventsAfterDuplicate.filter(isProbeReadingEvent);
  const duplicateDeck = typeof runtime.buildWordPracticeDeck === "function" ? runtime.buildWordPracticeDeck() : [];

  check(10, duplicateResult?.duplicate === true, "duplicate add returns duplicate=true");
  check(11, readingAfterDuplicate.articles?.article_001?.newWordIds?.filter((id) => id === "phasebreadingprobe").length === 1, "duplicate add does not duplicate ReadingUserState");
  check(12, duplicateReadingEvents.length === 1, "duplicate add does not duplicate reading_word_added evidence");
  check(13, duplicateDeck.filter((item) => item.word === "phasebreadingprobe").length === 1, "duplicate add does not duplicate practice deck entries");

  const reloaded = loadRuntime(new Map(runtime.__storage));
  const reloadedDeck = typeof reloaded.buildWordPracticeDeck === "function" ? reloaded.buildWordPracticeDeck() : [];
  check(14, !!reloaded.STORE?.getJSON?.(reloaded.STORE.KEYS.WORDS, {})?.phasebreadingprobe, "stored word survives page/runtime reload");
  check(15, reloadedDeck.some((item) => item.word === "phasebreadingprobe"), "practice deck contains the word after page/runtime reload");
}

check(16, /window\.recordReadingNewWord\s*=\s*recordReadingNewWord/.test(appSource), "recordReadingNewWord is exported through the existing global contract");
check(17, (appSource.match(/function\s+recordReadingNewWord\b/g) || []).length === 1, "app.js has exactly one recordReadingNewWord definition");
check(18, (appSource.match(/function\s+wordTrack\b/g) || []).length === 1, "app.js has exactly one wordTrack definition");
check(19, /window\.recordReadingNewWord/.test(readerEnhanceSource), "reader-enhance menu calls window.recordReadingNewWord");
check(20, /recordReadingNewWord\s*\(/.test(appSource), "app.js long-press menu calls the same recordReadingNewWord authority");
check(21, /ls-ability-growth/.test(shellSource) && !/ls-energy/.test(shellSource), "lesson topbar uses ability growth badge instead of heart shell");

console.log(`\nPassed: ${passed.length}, Failed: ${failed.length}\n`);
passed.forEach((line) => console.log(line));
failed.forEach((line) => console.log(line));

if (failed.length > 0) {
  console.log("\nFAIL  scripts/verify-reading-vocabulary-practice-pipeline.mjs");
  process.exit(1);
}

console.log("\nPASS  scripts/verify-reading-vocabulary-practice-pipeline.mjs");
