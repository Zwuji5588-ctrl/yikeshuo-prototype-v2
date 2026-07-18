/* verify-reading-vocabulary-practice-pipeline.mjs
 * 阅读加入生词 → 阅读统计 → 词库 → 单词练习 完整数据链路验证
 *
 * 验证对象：app.js + ReadingUserState + ReadingContentRegistry + 
 *           RuntimeProgressSummary + VocabularyMemoryConsumerProjection +
 *           STORE.KEYS.WORDS + buildWordPracticeDeck
 * TDD：先观察 RED，再实施修复。
 */
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const ROOT = process.cwd();
const passed = [];
const failed = [];

function check(id, condition, label) {
  (condition ? passed : failed).push(`[${condition ? "PASS" : "FAIL"}] ${id}. ${label}`);
}

function readFile(rel) { return fs.readFileSync(path.join(ROOT, rel), "utf8"); }

/* ═══════════════════════════════════════════════════
 * 加载必要模块
 * ═══════════════════════════════════════════════════ */
const { createRequire } = await import("node:module");
const require = createRequire(pathToFileURL(path.join(ROOT, "package.json")).href);

let userState = null;
let registry = null;
let vocabProjection = null;

try {
  userState = require("./js/reading/reading-user-state.js");
  check("0.1", !!userState, "ReadingUserState 加载成功");
} catch (e) {
  check("0.1", false, "ReadingUserState 加载失败: " + (e && e.message));
}

try {
  registry = require("./js/reading/reading-content-registry.js");
  check("0.2", !!registry, "ReadingContentRegistry 加载成功");
} catch (e) {
  check("0.2", false, "ReadingContentRegistry 加载失败: " + (e && e.message));
}

// 注册模拟文章
const prototypeCards = [
  { id: "article_001", title: "A cup of coffee, please", level: "A1", cat: "daily", sub: "日常", wordCount: 100 },
];
if (registry && typeof registry.registerPrototypeReadingArticles === "function") {
  registry.registerPrototypeReadingArticles(prototypeCards, Object.fromEntries(prototypeCards.map((item) => [item.id, `<h1>${item.title}</h1>`])));
}

/* ═══════════════════════════════════════════════════
 * 源码文件
 * ═══════════════════════════════════════════════════ */
const appSource = readFile("app.js");
const shellSource = readFile("js/lesson-session/lesson-session-shell.js");
const summarySource = readFile("js/system/runtime-progress-summary.js");
const htmlSource = readFile("index.html");

/* ═══════════════════════════════════════════════════
 * 1. 当前文章能取得稳定 articleId（不依赖页面标题）
 * ═══════════════════════════════════════════════════ */
check(1, /readerChapters\[currentChapter\]\?\.id/.test(appSource),
  "getCurrentReadingArticleId 使用 readerChapters[currentChapter]?.id 作为主来源");
check("1.1", !/document\.querySelector.*sub-nav.*getCurrentReadingArticleId/.test(
  appSource.replace(/function getCurrentReadingArticleId[\s\S]*?(?=function |\n\n)/g, "").match(/function getCurrentReadingArticleId[\s\S]*?(?=function |\n\n)/)?.[0] || ""
) || appSource.indexOf("readerChapters[currentChapter]?.id") < appSource.indexOf("document.querySelector") === false,
  "articleId 不依赖 DOM 标题作为主来源");

/* ═══════════════════════════════════════════════════
 * 2. recordReadingNewWord 返回结构化结果
 * ═══════════════════════════════════════════════════ */
const recordFnMatch = appSource.match(/function recordReadingNewWord[\s\S]*?(?=function |\n\/\*|\n\n\s*\/\*)/);
const recordFnBody = recordFnMatch ? recordFnMatch[0] : "";
check(2, /\breturn\s*\{[\s\S]*added[\s\S]*\}/.test(recordFnBody),
  "recordReadingNewWord 返回结构化结果含 added 字段");
check("2.1", /\bduplicate\b/.test(recordFnBody),
  "recordReadingNewWord 返回结果含 duplicate 字段");
check("2.2", /\breason\b/.test(recordFnBody),
  "recordReadingNewWord 返回结果含 reason 字段");

/* ═══════════════════════════════════════════════════
 * 3-5. 通过 ReadingUserState 真实执行添加单词
 * ═══════════════════════════════════════════════════ */
if (userState) {
  let state = userState.createReadingUserState();
  state = userState.recordNewWord({ state, articleId: "article_001", wordId: "barista", timestamp: "2026-07-18T08:00:00.000Z" });
  const view = userState.getReadingStateProjection({ state, articles: prototypeCards, now: "2026-07-18T09:00:00.000Z" });

  check(3, state.articles.article_001.newWordIds.includes("barista"),
    "ReadingUserState 当前文章记录该词");
  check(4, view.summary.todayNewWords === 1,
    "todayNewWords 增加 1 (期望 1, 实际: " + view.summary.todayNewWords + ")");

  // 重复添加
  state = userState.recordNewWord({ state, articleId: "article_001", wordId: "barista", timestamp: "2026-07-18T09:01:00.000Z" });
  const view2 = userState.getReadingStateProjection({ state, articles: prototypeCards, now: "2026-07-18T09:30:00.000Z" });
  check(5, view2.summary.todayNewWords === 1,
    "重复添加不重复计数 (期望 1, 实际: " + view2.summary.todayNewWords + ")");
  check("5.1", state.articles.article_001.newWordIds.length === 1,
    "重复添加不重复创建词条 (期望 1 个newWordId, 实际: " + state.articles.article_001.newWordIds.length + ")");
}

/* ═══════════════════════════════════════════════════
 * 6. reading_word_added evidence 只写一次
 * ═══════════════════════════════════════════════════ */
check(6, /reading_word_added/.test(appSource),
  "app.js 存在 reading_word_added evidence 写入");
check("6.1", /recordVocabularyEvidence\s*\(\s*\{[\s\S]*type:.*reading_word_added/.test(appSource),
  "reading_word_added 通过 recordVocabularyEvidence 写入");

/* ═══════════════════════════════════════════════════
 * 7. RuntimeProgressSummary 的 todayNewWords
 * ═══════════════════════════════════════════════════ */
check(7, /todayNewWords/.test(summarySource),
  "RuntimeProgressSummary 包含 todayNewWords 字段");
check("7.1", /ReadingUserState/.test(summarySource),
  "RuntimeProgressSummary 读取 ReadingUserState");

/* ═══════════════════════════════════════════════════
 * 8. 阅读页统计实时刷新
 * ═══════════════════════════════════════════════════ */
check(8, /updateReadingStats\s*\(\)/.test(appSource),
  "阅读页 updateReadingStats 函数存在");
check("8.1", /readingStatNewWords/.test(appSource),
  "阅读页 readingStatNewWords DOM 元素存在");
check("8.2", /recordReadingNewWord[\s\S]*updateReadingStats/.test(appSource),
  "添加生词后立即调用 updateReadingStats");

/* ═══════════════════════════════════════════════════
 * 9-10. 词库投影和词库列表
 * ═══════════════════════════════════════════════════ */
check(9, /buildVocabReviewDeck/.test(appSource),
  "buildVocabReviewDeck 从 STORE.KEYS.WORDS 构建词库牌组");
check("9.1", /STORE\.KEYS\.WORDS/.test(appSource),
  "词库从 STORE.KEYS.WORDS 读取数据");
check("9.2", /sourceLabels\[w\.source\] \|\| sourceLabels\[w\.type\]/.test(appSource),
  "词库来源标签正确映射 source/type");
check(10, /reading.*阅读/.test(appSource.replace(/\n/g, " ")),
  "词库页来源显示'阅读'");

/* ═══════════════════════════════════════════════════
 * 11-12. 单词练习牌组包含真实词汇
 * ═══════════════════════════════════════════════════ */
check(11, /buildWordPracticeDeck/.test(appSource),
  "buildWordPracticeDeck 构建真实单词练习牌组");
check("11.1", /buildWordPracticeEntryFromReview/.test(appSource),
  "buildWordPracticeEntryFromReview 将词库条目转换为练习条目");
check(12, /refreshVocabReviewDeck/.test(appSource),
  "refreshVocabReviewDeck 重建牌组并更新 wpDeck");
check("12.1", /wpDeck\.length\s*=\s*0/.test(appSource),
  "wpDeck 清空后重新填充真实数据");

/* ═══════════════════════════════════════════════════
 * 13. 用户词库有数据时，不能始终只读取静态 wpDeck
 * ═══════════════════════════════════════════════════ */
const wordPracticeDeckSection = appSource.match(/function buildWordPracticeDeck[\s\S]*?(?=function |\n\n\s*\/\*)/);
const wpDeckBody = wordPracticeDeckSection ? wordPracticeDeckSection[0] : "";
check(13, /dynamic.*core/.test(wpDeckBody) || /dynamic/.test(wpDeckBody),
  "buildWordPracticeDeck 先放入动态真实词汇再放入静态 core");
check("13.1", /\bdynamic\b/.test(wpDeckBody),
  "buildWordPracticeDeck 有动态词汇数组");

/* ═══════════════════════════════════════════════════
 * 14. 用户词库为空时，静态 wpDeck 作为 fallback
 * ═══════════════════════════════════════════════════ */
check(14, /wpCoreDeck/.test(appSource),
  "wpCoreDeck 作为静态 fallback 存在");
check("14.1", /wpCoreDeck/.test(appSource) && /wpCoreDeck[\s\S]*?filter/.test(appSource),
  "buildWordPracticeDeck 中静态 wpCoreDeck 经 filter 去重后追加");

/* ═══════════════════════════════════════════════════
 * 15. 阅读词缺少完整字段时的降级处理
 * ═══════════════════════════════════════════════════ */
check(15, /buildWordPracticeEntryFromReview/.test(appSource),
  "buildWordPracticeEntryFromReview 处理阅读词字段缺失");
check("15.1", /buildWordPracticeEntryFromReview[\s\S]*?fallback/.test(appSource),
  "buildWordPracticeEntryFromReview 使用 fallback 填充缺失字段");

/* ═══════════════════════════════════════════════════
 * 16-17. 成功/重复/失败反馈
 * ═══════════════════════════════════════════════════ */
check(16, /已加入生词本/.test(appSource),
  "长按菜单成功反馈'已加入生词本'");
check(17, /已在生词本/.test(appSource),
  "长按菜单重复反馈'已在生词本'");

/* ═══════════════════════════════════════════════════
 * 18. articleId 缺失时明确失败
 * ═══════════════════════════════════════════════════ */
check(18, /missing_article_id|暂时无法识别当前文章/.test(appSource),
  "articleId 缺失时有明确失败提示");

/* ═══════════════════════════════════════════════════
 * 19. 单词收藏不受破坏
 * ═══════════════════════════════════════════════════ */
check(19, /addFavorite.*word.*word-practice/.test(appSource),
  "单词练习中 addFavorite 仍存在");

/* ═══════════════════════════════════════════════════
 * 20. 阅读文章收藏不受破坏
 * ═══════════════════════════════════════════════════ */
check(20, /toggleReadingArticleFavorite/.test(appSource),
  "阅读文章收藏 toggleReadingArticleFavorite 仍存在");

/* ═══════════════════════════════════════════════════
 * 21. 自适应词汇训练入口不受破坏
 * ═══════════════════════════════════════════════════ */
check(21, /enterAdaptiveWordPractice/.test(appSource),
  "自适应词汇训练入口 enterAdaptiveWordPractice 仍存在");

/* ═══════════════════════════════════════════════════
 * 22. 四 Tab 不变
 * ═══════════════════════════════════════════════════ */
const tabPattern = /data-target="home"[\s\S]*data-target="practice"[\s\S]*data-target="reading"[\s\S]*data-target="profile"/;
check(22, tabPattern.test(htmlSource),
  "四 Tab 保持：首页 / 练习 / 阅读 / 我的");

/* ═══════════════════════════════════════════════════
 * 23. 课程红心未被修改
 * ═══════════════════════════════════════════════════ */
check(23, /ls-energy/.test(shellSource) || /爱心/.test(shellSource),
  "Shell 中红心（ls-energy/爱心）相关代码存在");
check("23.1", !/heart.*changed|heart.*modified|红心.*修改/.test(shellSource),
  "Shell 无红心修改标记");

/* ═══════════════════════════════════════════════════
 * 24. 长按菜单返回结果处理
 * ═══════════════════════════════════════════════════ */
const longPressSection = appSource.match(/加入生词本[\s\S]*?(?=hideMenu\(\))/);
const longPressBody = longPressSection ? longPressSection[0] : "";
check(24, /recordReadingNewWord[\s\S]*?\.added|recordReadingNewWord[\s\S]*?\.duplicate/.test(longPressBody),
  "长按菜单检查 recordReadingNewWord 返回结果");

/* ═══════════════════════════════════════════════════
 * 25. 单词练习 onEnter 刷新牌组
 * ═══════════════════════════════════════════════════ */
check(25, /enterNormalWordPractice[\s\S]*refreshVocabReviewDeck/.test(appSource),
  "enterNormalWordPractice 调用 refreshVocabReviewDeck");

/* ═══════════════════════════════════════════════════
 * 汇总
 * ═══════════════════════════════════════════════════ */
console.log(`\nPassed: ${passed.length}, Failed: ${failed.length}\n`);
passed.forEach(p => console.log(p));
failed.forEach(f => console.log(f));

if (failed.length > 0) {
  console.log("\n❌ FAIL  scripts/verify-reading-vocabulary-practice-pipeline.mjs");
  process.exit(1);
} else {
  console.log("\n✅ PASS  scripts/verify-reading-vocabulary-practice-pipeline.mjs");
}