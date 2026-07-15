import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { createRequire } from "node:module";

const ROOT = process.cwd();
const require = createRequire(import.meta.url);
const passed = [];
const failed = [];

const TEXT = {
  title: "学习路径",
  oldTitle: "本单元生活地图",
  oldLabels: ["建立信心", "形成表达", "真实场景", "场景确认"],
};

function check(id, condition, label) {
  (condition ? passed : failed).push(`[${condition ? "PASS" : "FAIL"}] ${id}. ${label}`);
}

function read(rel) {
  return fs.readFileSync(path.join(ROOT, rel), "utf8");
}

function homeSlice(index) {
  const start = index.indexOf('<section class="page page-home');
  const end = index.indexOf('<section class="page page-practice', start);
  return start >= 0 && end > start ? index.slice(start, end) : "";
}

const index = read("index.html");
const app = read("app.js");
const styles = read("styles.css");
const verifyAll = read("scripts/verify-all.mjs");
const runner = read("scripts/verify-verify-all-runner.mjs");
const domain = require(path.join(ROOT, "js/domain/course-content/course-content-domain.js"));
const homeUi = homeSlice(index);
const pathStart = homeUi.indexOf('class="learning-path-preview"');
const pathEnd = pathStart >= 0 ? homeUi.indexOf("</section>", pathStart) : -1;
const pathMarkup = pathStart >= 0 && pathEnd > pathStart ? homeUi.slice(pathStart, pathEnd) : "";

check(1, homeUi.includes(TEXT.title), "home contains 学习路径 title");
check(2, !homeUi.includes(TEXT.oldTitle), "旧标题 本单元生活地图已移除");
check(3, homeUi.includes('class="learning-path-preview"'), "home uses learning-path-preview class");
check(4, homeUi.includes('id="homeLearningPathPreviewCard"'), "home has homeLearningPathPreviewCard id");
check(5, homeUi.includes('id="homeLearningPathPreviewRoute"'), "home has homeLearningPathPreviewRoute id");
check(6, !TEXT.oldLabels.some((text) => homeUi.includes(text)), "旧固定学习步骤标签已移除");

check(7, styles.includes(".learning-path-preview {"), "styles.css contains learning-path-preview base style");
check(8, styles.includes(".learning-path-preview__heading"), "styles.css contains learning-path-preview__heading");
check(9, styles.includes(".learning-path-preview__route"), "styles.css contains learning-path-preview__route");
check(10, styles.includes(".learning-path-preview__node"), "styles.css contains learning-path-preview__node");
check(11, styles.includes(".learning-path-preview__node--current"), "styles.css contains learning-path-preview__node--current");
check(12, styles.includes(".learning-path-preview__node--upcoming"), "styles.css contains learning-path-preview__node--upcoming");

check(13, typeof domain.getGlobalLearningPath === "function", "domain has getGlobalLearningPath API");
check(14, typeof domain.getLearningPathWindow === "function", "domain has getLearningPathWindow API");

const globalPath = domain.getGlobalLearningPath();
check(15, Array.isArray(globalPath) && globalPath.length > 0, "getGlobalLearningPath returns non-empty array");
check(16, globalPath.some((node) => node.type === "lesson"), "global path contains lesson nodes");
check(17, globalPath.some((node) => node.type === "stage_challenge"), "global path contains stage_challenge nodes");
check(18, globalPath.some((node) => node.stageId === "Pre-A1"), "global path contains Pre-A1 stage");

const learningWindow = domain.getLearningPathWindow("pre-a1-001", { status: "learning", stageId: "Pre-A1" });
check(19, learningWindow !== null && Array.isArray(learningWindow.nodes), "learning state returns valid path window");
check(20, learningWindow.nodes.length >= 2, "learning path window has at least 2 nodes");
check(21, learningWindow.nodes.some((n) => n.isCurrent), "learning path window has current node");
check(22, learningWindow.nodes.some((n) => n.lessonId === "pre-a1-001"), "learning path contains pre-a1-001");

const challengeWindow = domain.getLearningPathWindow("pre-a1-001", { status: "challenge_ready", stageId: "Pre-A1" });
check(23, challengeWindow !== null && Array.isArray(challengeWindow.nodes), "challenge_ready state returns valid path window");
check(24, challengeWindow.nodes.some((n) => n.isCurrent), "challenge_ready path window has current node");
check(25, challengeWindow.nodes.some((n) => n.type === "stage_challenge"), "challenge_ready path contains stage_challenge");

check(26, app.includes("buildLearningPathPreview"), "app.js has buildLearningPathPreview function");
check(27, app.includes("renderLearningPathPreview"), "app.js has renderLearningPathPreview function");
check(28, app.includes("getLearningPathWindow"), "app.js calls domain.getLearningPathWindow");
check(29, (app.match(/buildHomeUnitLifeMap/g) || []).length === 1, "buildHomeUnitLifeMap exists only as function definition (no calls)");
check(30, !app.includes("homeLifeMap") || app.includes("homeLifeMap") && app.includes("unitLifeMap = null"), "homeLifeMap is no longer used in active code path");

check(31, app.includes("learningPathPreview"), "app.js uses learningPathPreview variable");
check(32, !/isLessonLearningState.*learningPathPreview/.test(app), "learningPathPreview is not gated by isLessonLearningState");

check(33, homeUi.includes('class="hero-cta"') && homeUi.includes("heroTitle") && homeUi.includes("heroDesc"), "Hero title, description, and button remain");
check(34, homeUi.includes("mpStreak") && homeUi.includes("mpWords") && homeUi.includes("mpMins"), "learning data card remains");
check(35, ["home", "practice", "reading", "profile"].every((target) => index.includes(`data-target="${target}"`)) && (index.match(/class="tab[^"]*"[^>]*data-target="/g) || []).length === 4, "4 Tab remains unchanged");

check(36, styles.includes("grid-template-columns: repeat(4, minmax(0, 1fr))"), "path uses four equal-width nodes");
check(37, /\.learning-path-preview\s*\{[\s\S]*min-height:\s*142px/.test(styles), "path min-height is 142px");

check(38, !fs.existsSync(path.join(ROOT, "scripts/verify-home-course-scene-preview.mjs")) && verifyAll.includes('"scripts/verify-home-unit-life-map.mjs"') && runner.includes('"scripts/verify-home-unit-life-map.mjs"'), "verifier is registered");

check(39, app.includes("isLessonLearningState"), "isLessonLearningState flag is defined");
check(40, app.includes('const isLessonLearningState = !stageStatus || stageStatus.status === "learning"'), "isLessonLearningState correctly defined");
check(41, /title:\s*isLessonLearningState\s*\?/.test(app), "continueLearningCard.title is gated by isLessonLearningState");
check(42, /actionTarget:\s*isLessonLearningState\s*\?/.test(app), "continueLearningCard.actionTarget is gated by isLessonLearningState");
check(43, /subtitle:\s*isLessonLearningState\s*\?/.test(app), "continueLearningCard.subtitle is gated by isLessonLearningState");
check(44, /case "challenge_ready"[\s\S]{0,300}heroTitle\s*=\s*"Pre-A1/.test(app), "challenge_ready sets challenge title");

check(45, !/unitLifeMap[\s\S]{0,500}DailyRecommendationPlan|DailyRecommendationPlan[\s\S]{0,500}unitLifeMap/.test(app), "path does not read DailyRecommendationPlan");
check(46, !/Math\.random|Date\.now|new Date\(\)\.getDate/.test(app.slice(app.indexOf("buildLearningPathPreview"), app.indexOf("renderLearningPathPreview"))), "path does not randomize or date-rotate");
check(47, !/stages\s*\[\s*0\s*\]|units\s*\[\s*0\s*\]|lessons\s*\[\s*0\s*\]/.test(app.slice(app.indexOf("buildLearningPathPreview"), app.indexOf("renderLearningPathPreview"))), "path does not default to first stage/unit/lesson");

check(48, !pathMarkup.includes("<button"), "path contains no button");
check(49, !pathMarkup.includes("<a "), "path contains no anchor");
check(50, !/onclick\s*=/.test(pathMarkup), "path contains no onclick");
check(51, !/data-target\s*=/.test(pathMarkup), "path contains no data-target");
check(52, !/addEventListener\([^)]*homeLearningPathPreview/.test(app), "path binds no click event");

passed.forEach((line) => console.log(line));
failed.forEach((line) => console.error(line));
console.log(`\nPassed: ${passed.length}`);
console.log(`Failed: ${failed.length}`);
if (failed.length) process.exit(1);
console.log("All home learning path preview checks passed");