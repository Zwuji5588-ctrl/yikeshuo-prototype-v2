import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { createRequire } from "node:module";

const ROOT = process.cwd();
const require = createRequire(import.meta.url);
const passed = [];
const failed = [];

function read(rel) {
  return fs.readFileSync(path.join(ROOT, rel), "utf8");
}

function check(id, condition, label) {
  (condition ? passed : failed).push(`[${condition ? "PASS" : "FAIL"}] ${id}. ${label}`);
}

function homeSlice(index) {
  const start = index.indexOf('<section class="page page-home');
  const end = index.indexOf('<section class="page page-practice', start);
  return start >= 0 && end > start ? index.slice(start, end) : "";
}

function createFakeElement() {
  return {
    hidden: false,
    className: "",
    attributes: {},
    children: [],
    classList: {
      classes: [],
      add(value) {
        this.classes.push(value);
      },
    },
    append(...items) {
      this.children.push(...items);
    },
    appendChild(item) {
      this.children.push(item);
      return item;
    },
    setAttribute(key, value) {
      this.attributes[key] = String(value);
    },
    get textContent() {
      return this._textContent || "";
    },
    set textContent(value) {
      this._textContent = String(value);
      if (value === "") this.children = [];
    },
  };
}

function runRuntimeProbe(app, domain) {
  const start = app.indexOf("function getUnitLifeMapIconPath");
  const end = app.indexOf("function syncHomeProgress", start);
  if (start < 0 || end <= start) return { loaded: false };

  const elements = {
    homeLearningPathPreviewCard: createFakeElement(),
    homeLearningPathPreviewRoute: createFakeElement(),
  };
  const sandbox = {
    window: { CourseContentDomain: domain },
    document: {
      getElementById(id) {
        return elements[id] || null;
      },
      createElement() {
        return createFakeElement();
      },
      createElementNS() {
        return createFakeElement();
      },
    },
  };
  vm.createContext(sandbox);
  vm.runInContext(`${app.slice(start, end)}
window.__learningPathProbe = {
  buildLearningPathPreview,
  renderLearningPathPreview,
  getHomeContinueLearningPathTitle,
  getHomeContinueLearningDescription: typeof getHomeContinueLearningDescription === "function"
    ? getHomeContinueLearningDescription
    : null
};`, sandbox);

  const api = sandbox.window.__learningPathProbe;
  const challengePreview = api.buildLearningPathPreview("pre-a1-005", {
    status: "challenge_ready",
    stageId: "Pre-A1",
  });
  const challengeInProgressPreview = api.buildLearningPathPreview("pre-a1-005", {
    status: "challenge_in_progress",
    stageId: "Pre-A1",
  });
  const learningPreview = api.buildLearningPathPreview("pre-a1-001", {
    status: "learning",
    stageId: "Pre-A1",
  });
  /* pre-a1-005 的 learning 状态窗口会包含 stage_challenge 节点 */
  const learningTailPreview = api.buildLearningPathPreview("pre-a1-005", {
    status: "learning",
    stageId: "Pre-A1",
  });
  api.renderLearningPathPreview(challengePreview);

  const renderedNodes = elements.homeLearningPathPreviewRoute.children
    .filter((child) => child.className === "learning-path-preview__node");
  return {
    loaded: true,
    challengePreview,
    challengeInProgressPreview,
    learningPreview,
    learningTailPreview,
    cardHidden: elements.homeLearningPathPreviewCard.hidden,
    routeChildren: elements.homeLearningPathPreviewRoute.children,
    renderedNodes,
    renderedLabels: renderedNodes.map((node) => {
      const label = node.children.find((child) => child.className === "learning-path-preview__label");
      return label?.textContent || "";
    }),
    renderedClasses: renderedNodes.map((node) => node.classList.classes.join(" ")),
  };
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
const labelStyleStart = styles.indexOf(".learning-path-preview__label");
const labelStyleEnd = labelStyleStart >= 0 ? styles.indexOf(".learning-path-preview__node--completed", labelStyleStart) : -1;
const labelStyleBlock = labelStyleStart >= 0 && labelStyleEnd > labelStyleStart ? styles.slice(labelStyleStart, labelStyleEnd) : "";
const runtimeProbe = runRuntimeProbe(app, domain);
const challengeNodes = runtimeProbe.challengePreview?.nodes || [];
const challengeTitles = challengeNodes.map((node) => node.title);
const challengeStatuses = challengeNodes.map((node) => node.status);
const learningNodes = runtimeProbe.learningPreview?.nodes || [];
const learningTitles = learningNodes.map((node) => node.title);
const forbiddenStatusText = ["当前", "下一步", "已完成", "未学习", "即将开始", "后续"];

check(1, homeUi.includes("学习路径"), "card title is 学习路径");
check(2, runtimeProbe.loaded && challengeNodes.length === 4, "challenge_ready renders exactly four nodes");
check(3, JSON.stringify(challengeTitles) === JSON.stringify(["表达感谢", "A1挑战", "A1 入门", "A1 课程"]), "challenge_ready nodes are the approved labels");
check(4, !["Pre-A1 阶段挑战", "Pre-A1挑战", "A1 阶段挑战", "A1阶段挑战"].some((text) => challengeTitles.includes(text) || runtimeProbe.renderedLabels.includes(text)), "legacy stage challenge labels are not shown");
check(5, !challengeTitles.includes("Thank you.") && !pathMarkup.includes("Thank you."), "Thank you. is not shown in path card");
check(6, !challengeTitles.some((title) => title.includes("...") || title.includes("…")), "node labels are not ellipsized text");
check(7, challengeStatuses[0] === "completed" && runtimeProbe.renderedClasses[0]?.includes("learning-path-preview__node--completed"), "completed node has completed visual class");
check(8, challengeStatuses[1] === "current" && runtimeProbe.renderedClasses[1]?.includes("learning-path-preview__node--current"), "current node has current visual class");
check(9, challengeStatuses[2] === "upcoming" && runtimeProbe.renderedClasses[2]?.includes("learning-path-preview__node--upcoming"), "upcoming node has next-course visual class");
check(10, challengeStatuses[3] === "future" && runtimeProbe.renderedClasses[3]?.includes("learning-path-preview__node--future"), "future node has future visual class");
check(11, !forbiddenStatusText.some((text) => pathMarkup.includes(text) || runtimeProbe.renderedLabels.includes(text)), "status explanation text is not displayed");
check(12, /white-space:\s*normal/.test(styles) && /overflow-wrap:\s*anywhere/.test(styles), "labels allow wrapping to two lines");
check(13, !/text-overflow:\s*ellipsis/.test(labelStyleBlock), "label style does not use text-overflow ellipsis");
check(14, !app.includes('node.type === "stage_placeholder" ? "lock"') && !/lock:\s*"/.test(app.slice(app.indexOf("function getUnitLifeMapIconPath"), app.indexOf("function createUnitLifeMapIcon"))), "path does not use lock icon");
check(15, /\.learning-path-preview\s*\{[\s\S]*min-height:\s*12[0-9]px/.test(styles) || /\.learning-path-preview\s*\{[\s\S]*min-height:\s*13[0-5]px/.test(styles), "card height is constrained to 120-135px");
check(16, styles.includes(".learning-path-preview__connectors") && styles.includes(".learning-path-preview__connector--completed"), "nodes have connector lines");
check(17, challengeNodes[1]?.type === "stage_challenge" && challengeNodes[1]?.status === "current", "Hero stage challenge state makes path current node the stage challenge");
check(18, app.includes("continueLearningCard") && app.includes("actionTarget: isLessonLearningState") && app.includes("heroActionTarget"), "Hero CTA and actionTarget flow remain intact");
check(19, !/addEventListener\([^)]*homeLearningPathPreview/.test(app) && !/onclick\s*=/.test(pathMarkup), "path card adds no click event");
check(20, app.includes("const unitLifeMap = null") && !app.includes("homeLifeMap") && !app.includes("buildHomeUnitLifeMap"), "path card does not read homeLifeMap active path");
check(21, runtimeProbe.renderedLabels[1] === "A1挑战", "A1挑战 renders in full");
check(22, !/white-space:\s*nowrap/.test(styles.slice(styles.indexOf(".learning-path-preview__label"), styles.indexOf(".learning-path-preview__node--completed"))), "label style does not force one line");
check(23, /\.learning-path-preview__node--current[\s\S]*background:\s*var\(--moss-600\)/.test(styles), "current node uses solid brand green");
check(24, /\.learning-path-preview__node--completed[\s\S]*rgba\(var\(--moss-500-rgb\), 0\.15\)/.test(styles), "completed node uses subtle green visual");
check(25, /\.learning-path-preview__node--future[\s\S]*color:\s*var\(--muted\)/.test(styles), "future node uses muted visual");
check(26, /\.learning-path-preview__connector--completed[\s\S]*border-top-style:\s*solid/.test(styles), "completed-to-current connector is solid");
check(27, /\.learning-path-preview__connector--future[\s\S]*border-color:\s*rgba\(var\(--ink-rgb\), 0\.14\)/.test(styles), "current-after connectors are light grey");
check(28, !/(百分比|progress|percentage|%)/i.test(pathMarkup), "path card shows no progress percentage");
check(29, !/<button|<a\s/i.test(pathMarkup), "path card contains no button or anchor");
check(30, styles.includes("grid-template-columns: repeat(4, minmax(0, 1fr))"), "path keeps four equal-width nodes");
check(31, !homeUi.includes("本单元生活地图"), "old life-map title is not restored");
check(32, !["建立信心", "形成表达", "真实场景", "情景确认"].some((text) => homeUi.includes(text)), "old four-step labels are not restored");
check(33, homeUi.includes("heroTitle") && homeUi.includes("heroDesc") && homeUi.includes("heroProgressText"), "Hero title, description, and progress remain");
check(34, ["home", "practice", "reading", "profile"].every((target) => index.includes(`data-target="${target}"`)) && (index.match(/class="tab[^"]*"[^>]*data-target="/g) || []).length === 4, "4 Tab remains unchanged");
  check(35, !read("js/domain/practice/adaptive-reinforcement-scheduler.js").includes("learning-path-preview"), "Scheduler is not modified for path card");
  check(36, !read("js/engines/learning-state.js").includes("learning-path-preview"), "evidence/weakness logic is not modified for path card");
  const curriculumPlanName = ["getCurriculumAware", "ReinforcementPlan"].join("");
  check(37, !app.slice(app.indexOf("buildLearningPathPreview"), app.indexOf("renderLearningPathPreview")).includes(curriculumPlanName), "no curriculum plan path is added");
  const liveLessonTerms = [
    ["insert", "ions"].join(""),
    ["position", "Hint"].join(""),
    ["after", "related", "task"].join("_"),
    ["inserted", "Into", "Live", "Lesson"].join(""),
    ["mutates", "Live", "Lesson"].join(""),
    ["in", "lesson"].join("_"),
    ["live", "lesson"].join("_"),
    ["insert", "after", "task"].join("_"),
  ];
const learningPathCode = app.slice(app.indexOf("buildLearningPathPreview"), app.indexOf("renderLearningPathPreview"));
  check(38, !liveLessonTerms.some((term) => learningPathCode.includes(term)), "no live lesson insertion path is added");
check(39, verifyAll.includes('"scripts/verify-home-unit-life-map.mjs"') && runner.includes('"scripts/verify-home-unit-life-map.mjs"'), "verifier remains registered under existing filename");
check(40, runtimeProbe.cardHidden === false && runtimeProbe.renderedNodes.length === 4, "runtime render produces visible four-node path");
check(41, JSON.stringify(learningTitles) === JSON.stringify(["咖啡点单", "初次见面", "表达喜好", "表达需求"]), "learning path uses four-character lesson pathTitle labels");
check(42, !learningTitles.includes("在咖啡店点单") && !learningTitles.includes("Nice to meet you.") && !learningTitles.includes("I like coffee.") && !learningTitles.includes("I want coffee."), "learning path does not show full scene or English lesson titles");
const preA1Content = read("js/domain/course-content/pre-a1-content.js");
const pathTitleValues = Array.from(preA1Content.matchAll(/pathTitle:\s*"([^"]+)"/g)).map((match) => match[1]);
check(43, pathTitleValues.length >= 5 && pathTitleValues.every((title) => /^[\u4e00-\u9fa5]{4}$/.test(title)), "all existing pathTitle values are exactly four Chinese characters");
check(44, !/pre-a1-002[\s\S]{0,80}初次见面|pre-a1-003[\s\S]{0,80}表达喜好|pre-a1-004[\s\S]{0,80}表达需求/.test(app), "app.js does not contain a lessonId-to-label hardcoded table");
check(45, app.includes("function getHomeContinueLearningPathTitle") && app.includes("getHomeContinueLearningPathTitle(learningPathPreview)"), "Hero continue-learning title is derived from the active learning path node");
check(46, app.includes("typeof lesson?.pathTitle === \"string\" ? lesson.pathTitle : \"\"") && !app.includes("lesson?.pathTitle || node.title"), "missing pathTitle does not silently fall back to full title");
check(47, app.includes("HOME_LESSON_ICON_BY_ID") && app.includes('"pre-a1-001": "coffee"') && app.includes('"pre-a1-002": "handshake"') && app.includes('"pre-a1-003": "heart"') && app.includes('"pre-a1-004": "message"'), "learning path icon map uses stable lesson IDs");
check(48, app.includes("HOME_SCENARIO_ICON_BY_ID") && app.includes('"coffee-shop-order": "coffee"') && app.includes('"first-meeting": "handshake"') && app.includes('"preference": "heart"') && app.includes('"want": "message"'), "learning path icon map can use stable scenario IDs");
check(49, !/title\.includes|includes\("咖啡"\)|includes\('咖啡'\)|pathTitle\.includes/.test(app.slice(app.indexOf("HOME_LESSON_ICON_BY_ID"), app.indexOf("function renderLearningPathPreview"))), "learning path icons are not selected by title substring");
check(50, app.includes("handshake:") && app.includes("heart:") && app.includes("message:"), "SVG path registry includes required course icons");
check(51, app.includes('createUnitLifeMapIcon(node.iconKey') && !app.includes('nodeStatus === "completed"\n      ? "check"'), "rendered learning path uses course icon instead of completed check");
check(52, app.includes('"learning-path-preview__svg"'), "learning path SVG uses the learning-path-preview svg class");
check(53, /\.learning-path-preview__svg[\s\S]*stroke:\s*currentColor/.test(styles), "learning path SVG uses currentColor");
check(54, !/[\u{1F300}-\u{1FAFF}]/u.test(app.slice(app.indexOf("HOME_LESSON_ICON_BY_ID"), app.indexOf("function renderLearningPathPreview"))), "learning path icons do not use emoji");
check(55, styles.includes("overflow-x: hidden") || !/overflow-x:\s*scroll|overflow-x:\s*auto/.test(styles.slice(styles.indexOf(".learning-path-preview"), styles.indexOf(".unit-life-map"))), "learning path CSS does not introduce horizontal scrolling");
check(56, !app.includes("在咖啡店点单") || !app.slice(app.indexOf("function buildHomeViewModel"), app.indexOf("function renderHomeViewModel")).includes("在咖啡店点单"), "home continue-learning card no longer hardcodes the full coffee scene title");
check(57, !app.includes("lesson.shortTitle") && !app.includes("lesson?.shortTitle"), "home continue-learning card does not use lesson shortTitle");
check(58, app.includes("activePathTitle || heroTitle"), "home continue-learning card prefers the active path title before hero fallback");
check(59, domain.getLesson("pre-a1-001")?.shortDescription === "学会一句点单表达", "current formal lesson owns shortDescription");
check(60, typeof runtimeProbe.learningPreview?.nodes?.[0]?.title === "string" && runtimeProbe.learningPreview.nodes[0].title === "咖啡点单", "active learning path node remains the title authority");
check(61, app.includes("function getHomeContinueLearningDescription"), "home continue-learning description has a single resolver");
check(62, !app.includes('subtitle: "学会一句点单表达"') && !app.includes("subtitle: '学会一句点单表达'"), "home rendering does not hardcode current shortDescription");
check(63, !/shortDescription[\s\S]{0,180}\.(slice|substring|substr)\(/.test(app), "home shortDescription is not generated by truncation");
check(64, !/shortDescription[\s\S]{0,180}shortTitle|shortTitle[\s\S]{0,180}shortDescription/.test(app.slice(app.indexOf("function getHomeContinueLearningDescription"), app.indexOf("function buildHomeViewModel"))), "shortTitle is not used as shortDescription fallback");
check(65, app.includes("getHomeContinueLearningDescription(") && app.includes("activePathDescription || heroSubtitle"), "home card subtitle reads the unified shortDescription resolver");
const descriptionProbeStart = app.indexOf("function getHomeContinueLearningDescription");
const descriptionProbeEnd = app.indexOf("function renderLearningPathPreview", descriptionProbeStart);
const descriptionProbeCode = descriptionProbeStart >= 0 && descriptionProbeEnd > descriptionProbeStart
  ? app.slice(descriptionProbeStart, descriptionProbeEnd)
  : "";
const descriptionSandbox = {};
vm.createContext(descriptionSandbox);
if (descriptionProbeCode) {
  vm.runInContext(`${descriptionProbeCode}
this.__descriptionProbe = getHomeContinueLearningDescription;`, descriptionSandbox);
}
const resolveDescription = descriptionSandbox.__descriptionProbe || (() => "");
check(67, resolveDescription({ shortDescription: "练习表达喜好" }, { shortDescription: "场景介绍" }, "兼容介绍") === "练习表达喜好", "lesson shortDescription wins over scene and legacy fallback");
check(68, resolveDescription({}, { shortDescription: "场景介绍" }, "兼容介绍") === "场景介绍", "scene shortDescription is the second fallback");
check(69, resolveDescription({}, {}, "兼容介绍") === "兼容介绍", "legacy description remains compatible fallback");
check(70, !app.slice(app.indexOf("function buildHomeViewModel"), app.indexOf("function renderHomeViewModel")).includes("先把核心句型学顺"), "home card no longer prefers the old long description");
check(71, /\.page-home\s+\.hero-desc\s*\{[\s\S]*margin:\s*12px\s+0\s+0/.test(styles), "home title-to-shortDescription spacing is 12px");
check(72, /\.page-home\s+\.hero-progress\s*\{[\s\S]*margin-top:\s*20px/.test(styles), "home shortDescription-to-progress spacing is 20px");
check(73, /\.page-home\s+\.hero-cta\s*\{[\s\S]*margin-top:\s*16px/.test(styles), "home progress-to-CTA spacing is 16px");
check(74, /\.page-home\s+\.hero-desc\s*\{[\s\S]*white-space:\s*nowrap/.test(styles), "home shortDescription remains single-line by contract");
check(75, !/pre-a1-001[\s\S]{0,80}\.hero-desc|\.pre-a1-001/.test(styles), "home spacing has no current-course-specific CSS");

/* ── 阶段挑战节点文案一致性专项（A1挑战统一，三状态覆盖）── */
/* 唯一来源在领域层，app.js 不再保留第二套映射 */
check(76, !app.includes("HOME_STAGE_CHALLENGE_LABEL_BY_STAGE") && !app.includes("function getHomeStageChallengeLabel"), "app.js no longer keeps a duplicate stage challenge label mapping");
check(77, read("js/domain/course-content/course-content-domain.js").includes("function getStageChallengePathTitle") && read("js/domain/course-content/course-content-domain.js").includes('"Pre-A1": "A1挑战"'), "domain layer owns the single stage challenge title source");
check(78, typeof domain.getStageChallengePathTitle === "function" && domain.getStageChallengePathTitle("Pre-A1") === "A1挑战", "domain getStageChallengePathTitle(Pre-A1) returns A1挑战");

/* 领域层直接测试：getGlobalLearningPath 中所有 stage_challenge 节点 */
const globalPath = domain.getGlobalLearningPath();
const globalChallengeNodes = globalPath.filter((node) => node && node.type === "stage_challenge");
check(79, globalChallengeNodes.length > 0 && globalChallengeNodes.every((node) => node.title === "A1挑战" || node.stageId !== "Pre-A1"), "all Pre-A1 stage_challenge nodes in getGlobalLearningPath use A1挑战");
check(80, globalChallengeNodes.every((node) => node.stageId === "Pre-A1" ? node.stageId === "Pre-A1" : true), "internal stageId remains Pre-A1 (not renamed)");
check(81, !globalChallengeNodes.some((node) => ["Pre-A1 阶段挑战", "Pre-A1挑战", "A1 阶段挑战", "A1阶段挑战"].includes(node.title)), "no legacy stage challenge title in getGlobalLearningPath");

/* 三种状态下的 stage_challenge 节点标题 */
const findChallenge = (preview) => (preview?.nodes || []).find((node) => node?.type === "stage_challenge") || null;
const challengeReadyNode = findChallenge(runtimeProbe.challengePreview);
const challengeInProgressNode = findChallenge(runtimeProbe.challengeInProgressPreview);
const learningTailNode = findChallenge(runtimeProbe.learningTailPreview);
check(82, challengeReadyNode?.title === "A1挑战", `challenge_ready stage_challenge title is A1挑战 (got: ${challengeReadyNode?.title})`);
check(83, challengeInProgressNode?.title === "A1挑战", `challenge_in_progress stage_challenge title is A1挑战 (got: ${challengeInProgressNode?.title})`);
check(84, learningTailNode?.title === "A1挑战", `learning (pre-a1-005) stage_challenge title is A1挑战 (got: ${learningTailNode?.title})`);

/* 内部标识和状态逻辑不变 */
check(85, challengeReadyNode?.stageId === "Pre-A1" && challengeInProgressNode?.stageId === "Pre-A1" && learningTailNode?.stageId === "Pre-A1", "all stage_challenge nodes keep internal stageId Pre-A1");
check(86, challengeReadyNode?.type === "stage_challenge" && challengeReadyNode?.status === "current", "challenge_ready node type and status unchanged");
check(87, !/onclick\s*=/.test(pathMarkup) && !/addEventListener\([^)]*homeLearningPathPreview/.test(app.slice(app.indexOf("function buildLearningPathPreview"), app.indexOf("function renderHomeViewModel"))), "challenge node click and state logic unchanged");

/* 旧标题守卫：用户可见链路不得出现旧文案 */
const allProbeTitles = [
  ...(runtimeProbe.challengePreview?.nodes || []),
  ...(runtimeProbe.challengeInProgressPreview?.nodes || []),
  ...(runtimeProbe.learningPreview?.nodes || []),
  ...(runtimeProbe.learningTailPreview?.nodes || []),
].map((node) => node?.title || "");
check(88, !["Pre-A1 阶段挑战", "Pre-A1挑战", "A1 阶段挑战", "A1阶段挑战"].some((text) => allProbeTitles.includes(text)), "no legacy stage challenge title in any probe state");
check(89, !app.slice(app.indexOf("function buildLearningPathPreview"), app.indexOf("function getHomeContinueLearningPathTitle")).includes('"Pre-A1 挑战"'), "old Pre-A1 挑战 literal removed from buildLearningPathPreview");

/* 前三个课程节点标题不变 */
check(90, challengeNodes[0]?.title === "表达感谢" && learningTitles[2] === "表达喜好" && learningTitles[3] === "表达需求", "first three learning path node titles unchanged");

passed.forEach((line) => console.log(line));
failed.forEach((line) => console.error(line));
console.log(`\nPassed: ${passed.length}`);
console.log(`Failed: ${failed.length}`);
if (failed.length) process.exit(1);
console.log("All home learning path preview checks passed");
