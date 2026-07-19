import fs from "node:fs";
import path from "node:path";
import assert from "node:assert/strict";

const ROOT = process.cwd();
const passed = [];
const failed = [];

function read(rel) {
  return fs.existsSync(path.join(ROOT, rel)) ? fs.readFileSync(path.join(ROOT, rel), "utf8") : "";
}

function check(id, label, fn) {
  try {
    fn();
    passed.push(`[PASS] ${id}. ${label}`);
  } catch (error) {
    failed.push(`[FAIL] ${id}. ${label}${error?.message ? `\n       ${error.message}` : ""}`);
  }
}

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

async function loadRuntime() {
  const rel = "js/reading/reading-filter-runtime.js";
  const full = path.join(ROOT, rel);
  if (!fs.existsSync(full)) return null;
  return awaitImport(full);
}

async function awaitImport(full) {
  try {
    return await import(`file:///${full.replace(/\\/g, "/")}?t=${Date.now()}`);
  } catch {
    return null;
  }
}

const runtime = await loadRuntime();
const api = runtime?.default || runtime || {};
const app = read("app.js");
const html = read("index.html");
const css = read("styles.css");
const registrySource = read("js/reading/reading-content-registry.js");
const runner = read("scripts/verify-all.mjs");
const runnerGuard = read("scripts/verify-verify-all-runner.mjs");

const articles = [
  { id: "a1", title: "A1 Daily", level: "A1", category: "daily", estimatedMinutes: 5, wordCount: 420, body: "hello", vocabulary: ["hello"], originalIndex: 0 },
  { id: "a2", title: "A2 Food", level: "A2", category: "food", estimatedMinutes: 6, wordCount: 560, body: "food", vocabulary: ["order"], comprehensionChecks: [{ id: "c1" }], originalIndex: 1 },
  { id: "b1", title: "B1 Work", level: "B1", category: "work", estimatedMinutes: 10, wordCount: 900, body: "work", speakingPrompt: "Say it", originalIndex: 2 },
  { id: "b2", title: "B2 Tech", level: "B2", category: "tech", estimatedMinutes: 11, wordCount: 1200, body: "tech", originalIndex: 3 },
  { id: "pre", title: "Pre Story", level: "Pre-A1", category: "daily", estimatedMinutes: 4, wordCount: 240, body: "pre", originalIndex: 4 },
];

const userState = {
  articles: {
    a1: { progressPercent: 0, lastReadAt: "2026-07-01T00:00:00.000Z" },
    a2: { progressPercent: 40, lastReadAt: "2026-07-03T00:00:00.000Z" },
    b1: { progressPercent: 100, lastReadAt: "2026-07-02T00:00:00.000Z", completedAt: "2026-07-02T00:00:00.000Z" },
  },
};

function call(name, ...args) {
  assert.equal(typeof api[name], "function", `${name} is not a function`);
  return api[name](...args);
}

function vm(input = {}) {
  return call("buildReadingFilterViewModel", {
    articles,
    userState,
    state: call("createDefaultReadingFilterState"),
    userLevelContext: { known: true, level: "A2", source: "assessment" },
    capabilities: { speechSynthesisAvailable: true, vocabularyHelpAvailable: true, comprehensionAvailable: true, speakingTaskAvailable: true },
    ...input,
  });
}

check(1, "default state fields correct", () => {
  const state = call("createDefaultReadingFilterState");
  assert.equal(state.schemaVersion, 1);
  assert.equal(state.fitModelVersion, "level_match_v1");
  assert.deepEqual(state.filters, { fit: "all", progress: "all", duration: "all", supports: [], sort: "recommended" });
});

check(2, "illegal persisted state normalizes safely", () => {
  const state = call("normalizeReadingFilterState", { schemaVersion: "bad", fitModelVersion: 3, filters: { fit: "C1", progress: "read", duration: "tiny", supports: ["x"], sort: "newest" } });
  assert.equal(state.filters.fit, "all");
  assert.equal(state.filters.progress, "all");
  assert.equal(state.filters.duration, "all");
  assert.deepEqual(state.filters.supports, []);
  assert.equal(state.filters.sort, "recommended");
});

check(3, "appliedState and draftState do not share references", () => {
  const draft = call("cloneReadingFilterDraftState", call("createDefaultReadingFilterState"));
  draft.filters.supports.push("listen_read");
  const fresh = call("createDefaultReadingFilterState");
  assert.deepEqual(fresh.filters.supports, []);
});

check(4, "closing draft leaves applied state unchanged", () => {
  const applied = call("createDefaultReadingFilterState");
  const draft = call("cloneReadingFilterDraftState", applied);
  draft.filters.progress = "completed";
  assert.equal(applied.filters.progress, "all");
});

check(5, "reset only changes draft state", () => {
  const applied = call("normalizeReadingFilterState", { filters: { fit: "level:A1", progress: "completed", duration: "over_10", supports: ["listen_read"], sort: "shortest" } });
  const draft = call("resetReadingFilterDraftState", applied);
  assert.equal(applied.filters.progress, "completed");
  assert.equal(draft.filters.progress, "all");
});

check(6, "difficulty options are fixed to A1 A2 B1 B2 C1", () => {
  const out = vm({ userLevelContext: { known: false, level: null, source: "unverified_default" } });
  assert.deepEqual(out.options.fit.map((option) => option.value), ["level:A1", "level:A2", "level:B1", "level:B2", "level:C1"]);
});

check(7, "difficulty options do not expose semantic fit choices", () => {
  const values = vm().options.fit.map((option) => option.value);
  assert.equal(values.includes("all"), false);
  assert.equal(values.includes("easy"), false);
  assert.equal(values.includes("suitable"), false);
  assert.equal(values.includes("challenge"), false);
});

check(8, "level C1 is a legal filter state", () => {
  assert.equal(call("normalizeReadingFilterState", { filters: { fit: "level:C1" } }).filters.fit, "level:C1");
});

check(9, "old easy state migrates to all", () => {
  assert.equal(call("normalizeReadingFilterState", { filters: { fit: "easy", progress: "completed" } }).filters.fit, "all");
});

check(10, "old suitable state migrates to all", () => {
  assert.equal(call("normalizeReadingFilterState", { filters: { fit: "suitable", duration: "under_5" } }).filters.fit, "all");
});

check(11, "old challenge state migrates to all", () => {
  assert.equal(call("normalizeReadingFilterState", { filters: { fit: "challenge", supports: ["listen_read"] } }).filters.fit, "all");
});

check(12, "C1 filter does not fabricate C1 articles", () => {
  const out = call("applyReadingFilters", vm().projectedArticles, call("normalizeReadingFilterState", { filters: { fit: "level:C1" } }), { known: false });
  assert.equal(out.length, 0);
});

check(13, "Pre-A1 remains in scoring order but is not displayed as a difficulty option", () => {
  const values = vm({ userLevelContext: { known: false } }).options.fit.map((option) => option.value);
  assert.equal(values.includes("level:Pre-A1"), false);
  assert.equal(call("sortReadingFilterArticles", vm().projectedArticles, "easiest")[0].level, "Pre-A1");
});

for (const [id, progress, expected] of [[14, 0, "not_started"], [15, 1, "in_progress"], [16, 99, "in_progress"], [17, 100, "completed"]]) {
  check(id, `progress ${progress} maps to ${expected}`, () => {
    assert.equal(call("classifyReadingProgress", progress), expected);
  });
}

for (const [id, minutes, expected] of [[18, 5, "under_5"], [19, 6, "five_to_ten"], [20, 10, "five_to_ten"], [21, 11, "over_10"]]) {
  check(id, `estimatedMinutes ${minutes} maps to ${expected}`, () => {
    assert.equal(call("classifyReadingDuration", minutes), expected);
  });
}

check(22, "support present but unavailable does not match", () => {
  const projected = call("projectReadingFilterArticle", { id: "x", body: "text", level: "A1", estimatedMinutes: 5 }, { progressPercent: 0 }, { speechSynthesisAvailable: false });
  assert.equal(projected.supportAvailability.listenRead.present, true);
  assert.equal(projected.supportAvailability.listenRead.available, false);
});

check(23, "available support matches", () => {
  const projected = call("projectReadingFilterArticle", { id: "x", body: "text", vocabulary: ["tea"], level: "A1", estimatedMinutes: 5 }, { progressPercent: 0 }, { speechSynthesisAvailable: true, vocabularyHelpAvailable: true });
  const result = call("applyReadingFilters", [projected], call("normalizeReadingFilterState", { filters: { supports: ["listen_read", "vocabulary_help"] } }), { known: false });
  assert.equal(result.length, 1);
});

check(24, "multiple supports use AND", () => {
  const projected = vm().projectedArticles;
  const result = call("applyReadingFilters", projected, call("normalizeReadingFilterState", { filters: { supports: ["comprehension", "speaking_task"] } }), { known: true, level: "A2" });
  assert.equal(result.length, 0);
});

check(25, "filter groups use AND", () => {
  const result = call("applyReadingFilters", vm().projectedArticles, call("normalizeReadingFilterState", { filters: { progress: "in_progress", duration: "five_to_ten" } }), { known: true, level: "A2" });
  assert.deepEqual(result.map((item) => item.id), ["a2"]);
});

for (const [id, progress, expected] of [[26, 40, 45], [27, 0, 20], [28, 100, -15]]) {
  check(id, `recommendation progress score ${expected}`, () => {
    const projected = call("projectReadingFilterArticle", { id: "x", level: "A2", estimatedMinutes: 5 }, { progressPercent: progress }, {});
    assert.equal(projected.scoreBreakdown.progress, expected);
  });
}

for (const [id, level, expected] of [[29, "A2", 30], [30, "A1", 22], [31, "B1", 15], [32, "B2", 0]]) {
  check(id, `recommendation level score ${expected}`, () => {
    const projected = call("projectReadingFilterArticle", { id: "x", level, estimatedMinutes: 5 }, { progressPercent: 0 }, {}, { known: true, level: "A2" });
    assert.equal(projected.scoreBreakdown.levelFit, expected);
  });
}

check(33, "unknown user level scores zero for level fit", () => {
  const projected = call("projectReadingFilterArticle", { id: "x", level: "A2", estimatedMinutes: 5 }, { progressPercent: 0 }, {}, { known: false });
  assert.equal(projected.scoreBreakdown.levelFit, 0);
});

check(34, "support score adds three each with max twelve", () => {
  const projected = call("projectReadingFilterArticle", { id: "x", body: "text", vocabulary: ["x"], comprehensionChecks: [{}], speakingPrompt: "say", level: "A2", estimatedMinutes: 5 }, { progressPercent: 0 }, { speechSynthesisAvailable: true, vocabularyHelpAvailable: true, comprehensionAvailable: true, speakingTaskAvailable: true }, { known: true, level: "A2" });
  assert.equal(projected.scoreBreakdown.supports, 12);
});

for (const [id, minutes, expected] of [[35, 5, 5], [36, 8, 3]]) {
  check(id, `duration score ${expected}`, () => {
    const projected = call("projectReadingFilterArticle", { id: "x", level: "A2", estimatedMinutes: minutes }, { progressPercent: 0 }, {}, { known: true, level: "A2" });
    assert.equal(projected.scoreBreakdown.duration, expected);
  });
}

check(37, "scoreBreakdown total equals sum", () => {
  const p = vm().projectedArticles.find((item) => item.id === "a2");
  assert.equal(p.scoreBreakdown.total, p.scoreBreakdown.progress + p.scoreBreakdown.levelFit + p.scoreBreakdown.supports + p.scoreBreakdown.duration);
});

check(38, "recommended sort uses recommendationScore", () => {
  const sorted = call("sortReadingFilterArticles", vm().projectedArticles, "recommended");
  assert.equal(sorted[0].id, "a2");
});

check(39, "recommended sort is not fixed original first article", () => {
  const sorted = call("sortReadingFilterArticles", vm().projectedArticles, "recommended");
  assert.notEqual(sorted[0].id, articles[0].id);
});

check(40, "recommended ties use lastReadAt originalIndex and id", () => {
  const tied = [
    { id: "b", recommendationScore: 10, lastReadAt: "2026-07-01T00:00:00.000Z", originalIndex: 1 },
    { id: "a", recommendationScore: 10, lastReadAt: "2026-07-02T00:00:00.000Z", originalIndex: 2 },
    { id: "c", recommendationScore: 10, lastReadAt: "2026-07-01T00:00:00.000Z", originalIndex: 0 },
  ];
  assert.deepEqual(call("sortReadingFilterArticles", tied, "recommended").map((item) => item.id), ["a", "c", "b"]);
});

check(41, "shortest sort is correct", () => {
  assert.equal(call("sortReadingFilterArticles", vm().projectedArticles, "shortest")[0].estimatedMinutes, 4);
});

check(42, "easiest sort is correct", () => {
  assert.equal(call("sortReadingFilterArticles", vm().projectedArticles, "easiest")[0].level, "Pre-A1");
});

check(43, "filter badge does not count sort", () => {
  assert.equal(call("countActiveReadingFilters", call("normalizeReadingFilterState", { filters: { sort: "shortest" } })), 0);
});

check(44, "each support filter counts separately", () => {
  assert.equal(call("countActiveReadingFilters", call("normalizeReadingFilterState", { filters: { supports: ["listen_read", "speaking_task"] } })), 2);
});

check(45, "zero-count options are disabled", () => {
  const out = vm({ userLevelContext: { known: true, level: "B2", source: "assessment" } });
  const c1 = out.options.fit.find((item) => item.value === "level:C1");
  assert.equal(c1?.label, "C1");
  assert.equal(c1?.disabled, true);
});

check(46, "invalid applied fit falls back to all", () => {
  const state = call("normalizeReadingFilterState", { filters: { fit: "challenge" } });
  const out = vm({ articles: articles.filter((item) => item.level !== "B1"), state });
  assert.equal(out.appliedState.filters.fit, "all");
});

check(47, "local state keys are scoped by guest or user", () => {
  assert.equal(call("getReadingFilterStorageKey", "guest"), "yks_reading_filter_state_v1:guest");
  assert.equal(call("getReadingFilterStorageKey", "user-1"), "yks_reading_filter_state_v1:user-1");
});

check(48, "draft is not persisted", () => {
  const store = {};
  const storage = { getItem: (k) => store[k] || null, setItem: (k, v) => { store[k] = v; } };
  const draft = call("normalizeReadingFilterState", { filters: { progress: "completed" } });
  call("saveReadingFilterState", draft, { storage, userId: "guest", isDraft: true });
  assert.deepEqual(store, {});
});

check(49, "applied state is persisted", () => {
  const store = {};
  const storage = { getItem: (k) => store[k] || null, setItem: (k, v) => { store[k] = v; } };
  call("saveReadingFilterState", call("normalizeReadingFilterState", { filters: { progress: "completed" } }), { storage, userId: "guest" });
  assert(Object.keys(store).some((key) => key.includes("yks_reading_filter_state_v1:guest")));
});

check(50, "same fit model does not reset fit", () => {
  const out = call("migrateReadingFilterState", call("normalizeReadingFilterState", { fitModelVersion: "level_match_v1", filters: { fit: "level:A1" } }), "level_match_v1");
  assert.equal(out.state.filters.fit, "level:A1");
});

check(51, "fit model change resets only fit", () => {
  const input = call("normalizeReadingFilterState", { fitModelVersion: "level_match_v1", filters: { fit: "suitable", progress: "completed", duration: "under_5", supports: ["listen_read"], sort: "shortest" } });
  const out = call("migrateReadingFilterState", input, "adaptive_fit_v2");
  assert.equal(out.state.filters.fit, "all");
  assert.equal(out.state.fitModelVersion, "adaptive_fit_v2");
});

check(52, "fit model migration preserves other filters", () => {
  const input = call("normalizeReadingFilterState", { fitModelVersion: "level_match_v1", filters: { fit: "suitable", progress: "completed", duration: "under_5", supports: ["listen_read"], sort: "shortest" } });
  const out = call("migrateReadingFilterState", input, "adaptive_fit_v2");
  assert.equal(out.state.filters.progress, "completed");
  assert.equal(out.state.filters.duration, "under_5");
  assert.deepEqual(out.state.filters.supports, ["listen_read"]);
  assert.equal(out.state.filters.sort, "shortest");
});

check(53, "empty result suggestions compute real counts", () => {
  const state = call("normalizeReadingFilterState", { filters: { duration: "over_10", supports: ["speaking_task"], progress: "completed" } });
  const suggestions = call("buildReadingRelaxationSuggestions", vm().projectedArticles, state, { known: true, level: "A2" });
  assert(suggestions.some((item) => item.resultCount > 0));
});

check(54, "empty result suggestions are capped at two", () => {
  const state = call("normalizeReadingFilterState", { filters: { duration: "over_10", supports: ["speaking_task"], progress: "completed", fit: "suitable" } });
  assert(call("buildReadingRelaxationSuggestions", vm().projectedArticles, state, { known: true, level: "A2" }).length <= 2);
});

check(55, "suggestion tie priority prefers duration", () => {
  const tieArticles = [
    call("projectReadingFilterArticle", { id: "x", level: "A2", estimatedMinutes: 5 }, { progressPercent: 0 }, {}, { known: true, level: "A2" }),
    call("projectReadingFilterArticle", { id: "y", level: "A2", estimatedMinutes: 9 }, { progressPercent: 40 }, {}, { known: true, level: "A2" })
  ];
  const state = call("normalizeReadingFilterState", { filters: { duration: "under_5", progress: "in_progress" } });
  const suggestions = call("buildReadingRelaxationSuggestions", tieArticles, state, { known: true, level: "A2" });
  assert.equal(suggestions[0]?.group, "duration");
});

check(56, "suggestion priority includes supports after duration", () => {
  const state = call("normalizeReadingFilterState", { filters: { duration: "under_5", supports: ["speaking_task"] } });
  const suggestions = call("buildReadingRelaxationSuggestions", vm().projectedArticles, state, { known: true, level: "A2" });
  assert(suggestions.some((item) => item.group === "supports"));
});

check(57, "support suggestions prefer last selected support", () => {
  const state = call("normalizeReadingFilterState", { filters: { supports: ["listen_read", "speaking_task"], supportsSelectionOrder: ["listen_read", "speaking_task"] } });
  const suggestions = call("buildReadingRelaxationSuggestions", vm().projectedArticles, state, { known: true, level: "A2" });
  const support = suggestions.find((item) => item.group === "supports");
  assert.equal(support?.value, "speaking_task");
});

check(58, "clicking suggestion only changes draft", () => {
  const state = call("normalizeReadingFilterState", { filters: { duration: "over_10" } });
  const next = call("applyReadingRelaxationSuggestionToDraft", state, { group: "duration", value: "over_10" });
  assert.equal(state.filters.duration, "over_10");
  assert.equal(next.filters.duration, "all");
});

check(59, "updated article progress changes projection category", () => {
  const before = call("projectReadingFilterArticle", articles[0], { progressPercent: 0 }, {});
  const after = call("projectReadingFilterArticle", articles[0], { progressPercent: 40 }, {});
  assert.equal(before.progressCategory, "not_started");
  assert.equal(after.progressCategory, "in_progress");
});

check(60, "updated progress changes recommendation score", () => {
  const before = call("projectReadingFilterArticle", articles[0], { progressPercent: 0 }, {}, { known: true, level: "A1" });
  const after = call("projectReadingFilterArticle", articles[0], { progressPercent: 40 }, {}, { known: true, level: "A1" });
  assert.notEqual(before.recommendationScore, after.recommendationScore);
});

check(61, "view model result is not cached by reference", () => {
  const first = vm();
  const second = vm();
  assert.notEqual(first.resultArticles, second.resultArticles);
});

check(62, "page filter DOM does not include C1+", () => {
  assert.equal(html.includes("C1+"), false);
});

check(63, "page support copy uses 可听读", () => {
  assert(app.includes("可听读") || read("js/reading/reading-filter-runtime.js").includes("可听读"));
  assert.equal(html.includes("有音频"), false);
});

check(64, "page sort copy uses 为你推荐", () => {
  assert(app.includes("为你推荐") || read("js/reading/reading-filter-runtime.js").includes("为你推荐"));
  assert.equal(html.includes("智能推荐"), false);
});

check(65, "page does not expose 最近更新 sorting", () => {
  assert.equal(html.includes("最近更新"), false);
  assert.equal(html.includes("data-sort=\"newest\""), false);
});

check(66, "no external reading filter tag rail is added", () => {
  assert.equal(html.includes("reading-filter-tags"), false);
  assert.equal(html.includes("reading-filter-chips"), false);
});

check(67, "article card structure and class are preserved", () => {
  assert(app.includes('function renderArticleCards(container, articles = READING_ARTICLES)'));
  assert(app.includes('class="article-card${isRead ?'));
  assert(app.includes('data-article-id="${a.id}"'));
});

check(68, "onLeave no longer resets applied reading filter state", () => {
  assert.equal(app.includes(".reading-filter-chips .chip"), false);
  assert(app.includes("closeReadingFilterDrawer") || app.includes("hideReadingFilter"));
});

check(69, "script order loads ReadingFilterRuntime before app.js", () => {
  const runtimeIndex = html.indexOf("js/reading/reading-filter-runtime.js");
  const appIndex = html.indexOf("./app.js");
  assert(runtimeIndex >= 0 && appIndex > runtimeIndex);
});

check(70, "runtime does not depend on random numbers", () => {
  const source = read("js/reading/reading-filter-runtime.js");
  assert.equal(/Math\.random|crypto\.getRandomValues/.test(source), false);
});

check(71, "verify-all registers reading filter verifier exactly once", () => {
  assert.equal((runner.match(/verify-reading-filter-runtime-v1\.mjs/g) || []).length, 1);
});

check(72, "verify-all runner guard expects correct script count", () => {
  assert(runnerGuard.includes("expectedScripts.length === 69"));
  assert(runnerGuard.includes("all 69 scripts"));
});

check(73, "filter drawer renders sort before difficulty", () => {
  assert(app.indexOf('section("sort", "排序方式"') >= 0);
  assert(app.indexOf('section("sort", "排序方式"') < app.indexOf('section("fit", "难度等级"'));
});

check(74, "sort order is recommended easiest shortest", () => {
  const options = vm().options.sort.map((item) => item.label);
  assert.deepEqual(options, ["为你推荐", "难度最低", "用时最短"]);
});

check(75, "difficulty copy excludes all semantic fit labels", () => {
  assert.equal(app.includes("适合我"), false);
  assert.equal(app.includes("轻松阅读"), false);
  assert.equal(app.includes("进阶阅读"), false);
  assert.equal(app.includes("全部等级"), false);
});

check(76, "draft option helper supports cancelling selected difficulty", () => {
  const state = call("normalizeReadingFilterState", { filters: { fit: "level:A1" } });
  assert.equal(call("applyReadingFilterDraftOption", state, "fit", "level:A1").filters.fit, "all");
});

check(77, "draft option helper supports cancelling selected progress", () => {
  const state = call("normalizeReadingFilterState", { filters: { progress: "completed" } });
  assert.equal(call("applyReadingFilterDraftOption", state, "progress", "completed").filters.progress, "all");
});

check(78, "draft option helper supports cancelling selected duration", () => {
  const state = call("normalizeReadingFilterState", { filters: { duration: "under_5" } });
  assert.equal(call("applyReadingFilterDraftOption", state, "duration", "under_5").filters.duration, "all");
});

check(79, "sort option cannot be cancelled to empty", () => {
  const state = call("normalizeReadingFilterState", { filters: { sort: "recommended" } });
  assert.equal(call("applyReadingFilterDraftOption", state, "sort", "recommended").filters.sort, "recommended");
});

check(80, "drawer rendering does not append option counts", () => {
  assert.equal(app.includes("${option.label}${count}"), false);
  assert.equal(app.includes("typeof option.count"), false);
});

check(81, "bottom apply button uses 查看结果 without counts", () => {
  assert(app.includes('"查看结果"') || app.includes(">查看结果<"));
  assert.equal(/显示\s*\$\{[^}]+}\s*篇/.test(app), false);
});

check(82, "zero result button uses 查看建议 and never 0篇", () => {
  assert(app.includes('"查看建议"'));
  assert.equal(app.includes("0篇"), false);
});

check(83, "filter body does not scroll", () => {
  const bodyRule = css.match(/\.reading-filter-body\s*\{[\s\S]*?\}/)?.[0] || "";
  assert.equal(/overflow-y\s*:\s*(auto|scroll)/.test(bodyRule), false);
  assert.equal(/overflow\s*:\s*(auto|scroll)/.test(bodyRule), false);
});

check(84, "drawer sheet hides overflow and content does not rely on scrolling", () => {
  const sheetRule = css.match(/\.reading-filter-sheet\s*\{[\s\S]*?\}/)?.[0] || "";
  assert(/overflow\s*:\s*hidden/.test(sheetRule));
  assert.equal(/\.reading-filter[^{]*::-webkit-scrollbar/.test(css), false);
});

check(85, "grid columns are one row per group", () => {
  assert(css.includes(".reading-filter-options--sort"));
  assert(css.includes("grid-template-columns: repeat(3, minmax(0, 1fr))"));
  assert(css.includes(".reading-filter-options--fit"));
  assert(css.includes("grid-template-columns: repeat(5, minmax(0, 1fr))"));
  assert(css.includes(".reading-filter-options--supports"));
  assert(css.includes("grid-template-columns: repeat(4, minmax(0, 1fr))"));
});

check(86, "filter button badge still ignores sort", () => {
  const state = call("normalizeReadingFilterState", { filters: { fit: "level:A1", duration: "under_5", supports: ["listen_read"], sort: "easiest" } });
  assert.equal(call("countActiveReadingFilters", state), 3);
});

check(87, "no displayed count-like option text remains in static or dynamic filter markup", () => {
  assert.equal(/A1\s+\$\{/.test(app), false);
  assert.equal(/未开始\s+\$\{/.test(app), false);
  assert.equal(/不限\s+\$\{/.test(app), false);
  assert.equal(/全部\s+\$\{/.test(app), false);
});

check(88, "filter sheet has expanded fixed one-screen height", () => {
  const sheetRule = css.match(/\.reading-filter-sheet\s*\{[\s\S]*?\}/)?.[0] || "";
  assert.match(sheetRule, /height\s*:\s*min\(\s*64\dpx\s*,\s*calc\(100dvh\s*-\s*7\dpx\)\s*\)/);
  assert.match(sheetRule, /max-height\s*:\s*calc\(100dvh\s*-\s*7\dpx\)/);
});

check(89, "filter sheet uses stable hidden state instead of display none", () => {
  const hiddenRule = css.match(/\.reading-filter-overlay\[hidden\]\s*\{[\s\S]*?\}/)?.[0] || "";
  assert.equal(/display\s*:\s*none/.test(hiddenRule), false);
  assert.match(hiddenRule, /visibility\s*:\s*hidden/);
  assert.match(hiddenRule, /pointer-events\s*:\s*none/);
});

check(90, "filter overlay only animates opacity", () => {
  const overlayRule = css.match(/\.reading-filter-overlay\s*\{[\s\S]*?\}/)?.[0] || "";
  assert.match(overlayRule, /transition\s*:\s*opacity/);
  assert.equal(/animation\s*:/.test(overlayRule), false);
  assert.equal(/backdrop-filter/.test(overlayRule), false);
});

check(91, "filter sheet only animates transform", () => {
  const sheetRule = css.match(/\.reading-filter-sheet\s*\{[\s\S]*?\}/)?.[0] || "";
  assert.match(sheetRule, /transition\s*:\s*transform/);
  assert.equal(/animation\s*:/.test(sheetRule), false);
  assert.equal(/transition[^;]*(height|max-height|top)/.test(sheetRule), false);
  assert.equal(/transition[^;]*opacity/.test(sheetRule), false);
});

check(92, "filter open and close focus uses preventScroll", () => {
  const openFn = app.match(/function openReadingFilterDrawer\(\)\s*\{[\s\S]*?\n\}/)?.[0] || "";
  const closeFn = app.match(/function closeReadingFilterDrawer\(\)\s*\{[\s\S]*?\n\}/)?.[0] || "";
  assert.match(openFn, /focus\?\.\(\s*\{\s*preventScroll\s*:\s*true\s*\}\s*\)/);
  assert.match(closeFn, /focus\?\.\(\s*\{\s*preventScroll\s*:\s*true\s*\}\s*\)/);
});

check(93, "filter open does not call scroll correction helpers", () => {
  const openFn = app.match(/function openReadingFilterDrawer\(\)\s*\{[\s\S]*?\n\}/)?.[0] || "";
  assert.equal(/scrollIntoView|scrollTo|setTimeout/.test(openFn), false);
});

check(94, "filter open does not rerender reading page or replace main list", () => {
  const openFn = app.match(/function openReadingFilterDrawer\(\)\s*\{[\s\S]*?\n\}/)?.[0] || "";
  assert.equal(/renderReadingSelection|buildReadingViewModel|articleListContainer|innerHTML/.test(openFn), false);
});

check(95, "legacy filter click handler is removed", () => {
  assert.equal(app.includes("const showReadingFilter"), false);
  assert.equal(app.includes("const hideReadingFilter"), false);
  assert.equal(app.includes("filter option clicks"), false);
});

check(96, "filter vertical spacing is relaxed but still one screen", () => {
  const sectionRule = css.match(/\.reading-filter-section\s*\{[\s\S]*?\}/)?.[0] || "";
  const headRule = css.match(/\.reading-filter-head\s*\{[\s\S]*?\}/)?.[0] || "";
  const actionRule = css.match(/\.reading-filter-actions\s*\{[\s\S]*?\}/)?.[0] || "";
  assert.match(headRule, /min-height\s*:\s*5[4-8]px/);
  assert.match(sectionRule, /margin-bottom\s*:\s*1[6-8]px/);
  assert.match(actionRule, /margin-top\s*:\s*1[2-4]px/);
});

check(97, "filter pills keep usable tap height", () => {
  const buttonRule = css.match(/\.reading-filter-options button\s*\{[\s\S]*?\}/)?.[0] || "";
  assert.match(buttonRule, /min-height\s*:\s*3[6-8]px/);
});

check(98, "verify-all runner registration remains unchanged", () => {
  assert.equal((runner.match(/verify-reading-filter-runtime-v1\.mjs/g) || []).length, 1);
  assert.match(runnerGuard, /expected script count is 69|EXPECTED_SCRIPT_COUNT\s*=\s*69|EXPECTED_COUNT\s*=\s*69/);
});

console.log(`Reading Filter Runtime v1 verifier`);
for (const line of [...passed, ...failed]) console.log(line);
console.log(`Total: ${passed.length + failed.length}`);
console.log(`Passed: ${passed.length}`);
console.log(`Failed: ${failed.length}`);

if (failed.length) process.exit(1);
