import assert from "node:assert/strict";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";
import fs from "node:fs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const require = createRequire(import.meta.url);
let passed = 0;
let total = 0;
function check(label, fn) {
  total += 1;
  try { fn(); passed += 1; console.log(`PASS ${total}: ${label}`); }
  catch (error) { console.error(`FAIL ${total}: ${label}\n${error.stack}`); process.exitCode = 1; }
}

const registry = require(path.join(ROOT, "js/reading/reading-content-registry.js"));
const userState = require(path.join(ROOT, "js/reading/reading-user-state.js"));
const prototypeCards = Array.from({ length: 16 }, (_, index) => ({
  id: `article_${String(index + 1).padStart(3, "0")}`,
  title: index === 0 ? "A cup of coffee, please" : (index === 3 ? "At the airport" : `Prototype ${index + 1}`),
  level: "A1", cat: "daily", sub: "日常", wordCount: 100,
}));
registry.registerPrototypeReadingArticles(prototypeCards, Object.fromEntries(prototypeCards.map((item) => [item.id, `<h1>${item.title}</h1>`])));

check("统一注册表保留 16 篇 prototype 内容和稳定 articleId", () => {
  const items = registry.getAllReadingArticles();
  assert.equal(items.length, 16);
  assert.equal(new Set(items.map((item) => item.id)).size, 16);
  assert.ok(items.every((item) => item.isPrototypeContent === true && item.body));
});

check("文章卡与正文从同一 articleId 读取", () => {
  const item = registry.getReadingArticleById("article_001");
  assert.equal(item.title, "A cup of coffee, please");
  assert.match(item.body, /A cup of coffee/);
});

check("空状态不伪造继续阅读且推荐项单独标识", () => {
  const state = userState.createReadingUserState();
  const view = userState.getReadingStateProjection({ state, articles: registry.getAllReadingArticles(), now: "2026-07-15T08:00:00.000Z" });
  assert.equal(view.continueReading, null);
  assert.equal(view.recommendedReading.id, "article_001");
  assert.equal(view.summary.todayProgressPercent, 0);
});

check("进度以 articleId 保存并可作为继续阅读投影", () => {
  const state = userState.recordReadingProgress({ state: userState.createReadingUserState(), articleId: "article_002", progressPercent: 37, timestamp: "2026-07-15T08:00:00.000Z" });
  assert.equal(state.articles.article_002.progressPercent, 37);
  const view = userState.getReadingStateProjection({ state, articles: registry.getAllReadingArticles(), now: "2026-07-15T09:00:00.000Z" });
  assert.equal(view.continueReading.id, "article_002");
  assert.equal(view.continueReading.progressPercent, 37);
});

check("不可信 legacy 22 或 42 进度不迁移", () => {
  const state = userState.migrateLegacyReadingProgress({ legacyProgress: { "At the airport": 22, "A cup of coffee, please": 42 }, articles: registry.getAllReadingArticles() });
  assert.deepEqual(state.articles, {});
});

check("有活动证据的 legacy 标题进度迁移到 articleId", () => {
  const state = userState.migrateLegacyReadingProgress({ legacyProgress: { "At the airport": { progressPercent: 42, lastReadAt: "2026-07-14T08:00:00.000Z" } }, articles: registry.getAllReadingArticles() });
  assert.equal(state.articles.article_004.progressPercent, 42);
});

check("新词按文章和当天去重并关联 articleId", () => {
  let state = userState.createReadingUserState();
  state = userState.recordNewWord({ state, articleId: "article_001", wordId: "barista", timestamp: "2026-07-15T08:00:00.000Z" });
  state = userState.recordNewWord({ state, articleId: "article_001", wordId: "barista", timestamp: "2026-07-15T09:00:00.000Z" });
  const view = userState.getReadingStateProjection({ state, articles: registry.getAllReadingArticles(), now: "2026-07-15T10:00:00.000Z" });
  assert.deepEqual(state.articles.article_001.newWordIds, ["barista"]);
  assert.equal(view.summary.todayNewWords, 1);
});

check("完成归一为 100 且不再作为继续阅读", () => {
  const state = userState.recordReadingProgress({ state: userState.createReadingUserState(), articleId: "article_003", progressPercent: 96, timestamp: "2026-07-15T08:00:00.000Z" });
  const view = userState.getReadingStateProjection({ state, articles: registry.getAllReadingArticles(), now: "2026-07-15T09:00:00.000Z" });
  assert.equal(state.articles.article_003.progressPercent, 100);
  assert.equal(view.continueReading, null);
});

check("稍后阅读只保存 articleId 且不自动填充", () => {
  const state = userState.addToReadLater(userState.createReadingUserState(), "article_005");
  assert.deepEqual(state.readLaterIds, ["article_005"]);
  assert.deepEqual(userState.createReadingUserState().readLaterIds, []);
});

check("阅读时长按同一文章累积", () => {
  let state = userState.createReadingUserState();
  state = userState.recordReadingSeconds({ state, articleId: "article_001", seconds: 35, timestamp: "2026-07-15T08:00:00.000Z" });
  state = userState.recordReadingSeconds({ state, articleId: "article_001", seconds: 25, timestamp: "2026-07-15T08:01:00.000Z" });
  assert.equal(state.articles.article_001.accumulatedSeconds, 60);
});

const appSource = fs.readFileSync(path.join(ROOT, "app.js"), "utf8");
const htmlSource = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
const enhanceSource = fs.readFileSync(path.join(ROOT, "data/reader-enhance.js"), "utf8");
const stylesSource = fs.readFileSync(path.join(ROOT, "styles.css"), "utf8");
const summarySource = fs.readFileSync(path.join(ROOT, "js/system/runtime-progress-summary.js"), "utf8");
const contextSource = fs.readFileSync(path.join(ROOT, "js/system/learning-context-linker.js"), "utf8");
check("HTML 不再提供固定 42% 阅读进度", () => assert.equal(htmlSource.includes("读到 42%"), false));
check("阅读器不再以 22 作为缺省进度", () => assert.equal(enhanceSource.includes("|| 22"), false));
check("首页正文加载通过统一内容注册表", () => assert.match(appSource, /ReadingContentRegistry.*getReadingArticleById/));
check("上一篇和下一篇通过统一加载入口切换正文", () => assert.match(appSource, /openReadingArticle\(readerChapters\[currentChapter [+-] 1\]\.id\)/));
check("运行时统计读取统一阅读用户状态", () => assert.match(summarySource, /ReadingUserState/));
check("阅读加入生词写入关联 articleId", () => assert.match(appSource, /upsertLegacyVocabularyMetadata\(\{[\s\S]*articleId/));
check("全局收藏键仍是唯一文章收藏入口", () => assert.match(appSource, /STORE\.KEYS\.FAVORITES/));
check("Framework 默认用户进度为空", () => {
  const framework = require(path.join(ROOT, "js/reading/reading-module-framework.js"));
  assert.equal(framework.getDefaultReadingItems()[0].progress, 0);
});
check("首页无阅读历史时使用开始阅读而不是继续阅读进度", () => assert.match(appSource, /continueItem \? `读到/));
check("阅读状态使用独立持久化键而非文章标题键", () => assert.equal(userState.STATE_KEY, "yks_reading_user_state"));
check("阅读 evidence 通过既有 LearningContext 管道携带 articleId", () => assert.match(contextSource, /articleId: data\.articleId/));
check("阅读生词统一入口会写入 WORDS 的 reading 来源和文章关联", () => assert.match(appSource, /function recordReadingNewWord[\s\S]*wordTrack\([\s\S]*source: "reading"[\s\S]*function wordTrack[\s\S]*upsertLegacyVocabularyMetadata\(\{[\s\S]*source: metadata\.source \|\| \(type === "reading" \? "reading" : type\)[\s\S]*articleId/));
check("首次、重复、第二个不同阅读生词按当天唯一值统计", () => {
  let state = userState.createReadingUserState();
  state = userState.recordNewWord({ state, articleId: "article_001", wordId: "barista", timestamp: "2026-07-15T08:00:00.000Z" });
  state = userState.recordNewWord({ state, articleId: "article_001", wordId: "barista", timestamp: "2026-07-15T08:01:00.000Z" });
  state = userState.recordNewWord({ state, articleId: "article_001", wordId: "croissant", timestamp: "2026-07-15T08:02:00.000Z" });
  assert.equal(userState.getReadingStateProjection({ state, articles: registry.getAllReadingArticles(), now: "2026-07-15T09:00:00.000Z" }).summary.todayNewWords, 2);
  const reloadedState = JSON.parse(JSON.stringify(state));
  assert.equal(userState.getReadingStateProjection({ state: reloadedState, articles: registry.getAllReadingArticles(), now: "2026-07-15T09:00:00.000Z" }).summary.todayNewWords, 2);
});
check("非 reading 来源不进入阅读新词状态", () => {
  const state = userState.createReadingUserState();
  assert.equal(userState.getReadingStateProjection({ state, articles: registry.getAllReadingArticles(), now: "2026-07-15T09:00:00.000Z" }).summary.todayNewWords, 0);
});
check("长按和划词菜单调用同一阅读生词入口", () => {
  assert.match(appSource, /recordReadingNewWord\(\{ word/);
  assert.match(enhanceSource, /recordReadingNewWord\(\{ word/);
  assert.doesNotMatch(enhanceSource, /wordTrack\(text, "", "reading", false\)/);
});
check("阅读生词写入后立即刷新阅读统计 DOM", () => assert.match(appSource, /recordReadingNewWord[\s\S]*updateReadingStats\(\)/));
check("短阅读内容通过页面自然弹性流复用空状态的统计落点", () => {
  assert.match(htmlSource, /reading-list-area[\s\S]*articleListContainer[\s\S]*reading-empty[\s\S]*reading-list-spacer/);
  assert.match(stylesSource, /\.reading-list-area\s*\{[\s\S]*display:\s*flex[\s\S]*flex-direction:\s*column[\s\S]*min-height:\s*100%/);
  assert.match(stylesSource, /\.page-reading\s+\.article-list,\s*\.page-reading\s+\.reading-empty\s*\{[\s\S]*flex:\s*0\s+0\s+auto/);
  assert.match(stylesSource, /\.reading-list-spacer\s*\{[\s\S]*flex:\s*1\s+0\s+auto/);
  assert.match(stylesSource, /\.reading-empty\s*\{[\s\S]*flex:\s*0\s+0\s+auto/);
  assert.doesNotMatch(stylesSource, /\.page-reading:has\(\.reading-empty:not\(\[hidden\]\)\)\s+\.reading-list-spacer\s*\{[\s\S]*display:\s*none/);
  const shortContentBlock = stylesSource.match(/\.page-reading\s+\.article-list,\s*\.page-reading\s+\.reading-empty\s*\{([^}]*)\}/)?.[1] || "";
  assert.doesNotMatch(shortContentBlock, /flex:\s*1\s+0\s+auto/);
  assert.doesNotMatch(stylesSource, /\.article-card\s*\{[^}]*flex-grow/);
  assert.doesNotMatch(stylesSource, /\.article-card\s*\{[^}]*height:\s*100%/);
  const readingStatsBlock = stylesSource.match(/\.reading-stats\s*\{([^}]*)\}/)?.[1] || "";
  assert.doesNotMatch(readingStatsBlock, /position:\s*(?:fixed|absolute)/);
});
check("Runtime Wiring 保留注册表 categoryLabel", () => assert.match(fs.readFileSync(path.join(ROOT, "js/reading/reading-runtime-wiring.js"), "utf8"), /categoryLabel:\s*safeString\(item\.categoryLabel/));
check("注册表不会输出 undefined/null 分类标签", () => {
  registry.registerPrototypeReadingArticles([{ id: "label_probe", title: "Probe", level: "A1", cat: "daily", sub: "undefined", wordCount: 1 }], { label_probe: "<p>Probe</p>" });
  assert.equal(registry.getReadingArticleById("label_probe").categoryLabel, "");
  registry.registerPrototypeReadingArticles(prototypeCards, Object.fromEntries(prototypeCards.map((item) => [item.id, `<h1>${item.title}</h1>`])));
});
check("文章卡仅在存在合法分类名时输出分类标签", () => {
  assert.match(appSource, /const categoryLabel = typeof a\.categoryLabel === "string" \? a\.categoryLabel\.trim\(\) : ""/);
  assert.match(appSource, /\$\{categoryLabel \? `<span>\$\{categoryLabel\}<\/span>` : ""\}/);
  assert.doesNotMatch(appSource, /<span>\$\{a\.categoryLabel \|\| a\.sub\}<\/span>/);
});
check("推荐切换从统一 ViewModel 重新派生选择而不筛选旧 DOM", () => {
  assert.match(appSource, /function getReadingSelectionItems\(viewModel, channel, subcategory\)/);
  assert.match(appSource, /function renderReadingSelection\(viewModel\)\s*\{\s*if \(!readingSelectionReady\) return;\s*const currentViewModel = viewModel \|\| buildReadingViewModel\(\)/);
  assert.match(appSource, /renderReadingSelection\(viewModel\)/);
  assert.doesNotMatch(appSource, /function filterReadingArticles\(/);
  assert.doesNotMatch(appSource, /function applyRecommendSort\(/);
});
check("空选择不会破坏统一文章源且下次有内容选择会重建列表", () => {
  assert.match(appSource, /const sourceItems = Array\.isArray\(viewModel\?\.articleCards\) \? viewModel\.articleCards\.slice\(\) : \[\]/);
  assert.match(appSource, /container\.toggleAttribute\("hidden", isEmpty\)/);
  assert.match(appSource, /emptyState\?\.toggleAttribute\("hidden", !isEmpty\)/);
  assert.doesNotMatch(appSource, /articleCards\.splice\(/);
});

console.log(`Reading Data Unification: ${passed}/${total}`);
if (passed !== total) process.exit(1);
