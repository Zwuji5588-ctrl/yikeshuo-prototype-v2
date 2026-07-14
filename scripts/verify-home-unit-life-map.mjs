import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";

const ROOT = process.cwd();
const passed = [];
const failed = [];

const TEXT = {
  title: "\u672c\u5355\u5143\u751f\u6d3b\u5730\u56fe",
  oldEyebrow: "\u8fd9\u8282\u8bfe\u4f1a\u7528\u5728",
  oldFourStep: "\u4eca\u5929\u53ea\u505a\u8fd9\u56db\u6b65",
  oldLabels: ["\u5efa\u7acb\u4fe1\u5fc3", "\u5f62\u6210\u8868\u8fbe", "\u771f\u5b9e\u573a\u666f", "\u60c5\u666f\u786e\u8ba4"],
  reinforcement: ["\u5f3a\u5316", "\u63a8\u8350", "\u4eca\u65e5\u542c\u529b\u5f3a\u5316", "\u4eca\u65e5\u8bcd\u6c47\u5f3a\u5316", "\u4eca\u65e5\u8bed\u6cd5\u5f3a\u5316"],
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
const courseContent = await import("../js/data/course-content-v1.js");
const units = courseContent.default?.stages?.flatMap((stage) => stage.units || []) || [];
const basicUnit = units.find((unit) => unit.unitId === "basic-expressions");
const homeUi = homeSlice(index);
const mapStart = homeUi.indexOf('class="unit-life-map"');
const mapEnd = mapStart >= 0 ? homeUi.indexOf("</section>", mapStart) : -1;
const mapMarkup = mapStart >= 0 && mapEnd > mapStart ? homeUi.slice(mapStart, mapEnd) : "";
const mapStyleStart = styles.indexOf(".unit-life-map {");
const mapStyleEnd = mapStyleStart >= 0 ? styles.indexOf(".unit-life-map__label", mapStyleStart) : -1;
const mapStyleBlock = mapStyleStart >= 0 && mapStyleEnd > mapStyleStart
  ? styles.slice(mapStyleStart, mapStyleEnd + 220)
  : "";
const mapRenderStart = app.indexOf("function renderHomeUnitLifeMap");
const mapRenderEnd = mapRenderStart >= 0 ? app.indexOf("function syncHomeProgress", mapRenderStart) : -1;
const mapRenderBlock = mapRenderStart >= 0 && mapRenderEnd > mapRenderStart
  ? app.slice(mapRenderStart, mapRenderEnd)
  : "";
const mapImplementation = [mapMarkup, mapStyleBlock, mapRenderBlock].join("\n");
const mapTextImplementation = [mapMarkup, mapRenderBlock].join("\n");
const nodes = basicUnit?.homeLifeMap?.nodes || [];
const oldPreviewScript = path.join(ROOT, "scripts/verify-home-course-scene-preview.mjs");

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

function runUnitLifeMapRuntimeProbe() {
  const functionStart = app.indexOf("function findCourseContentLessonContext");
  const functionEnd = app.indexOf("function syncHomeProgress", functionStart);
  if (functionStart < 0 || functionEnd <= functionStart) return { loaded: false };

  const elements = {
    homeUnitLifeMapCard: createFakeElement(),
    homeUnitLifeMapRoute: createFakeElement(),
  };
  const sandbox = {
    window: { CourseContentV1: courseContent.default },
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
    console: { warn() {} },
  };
  vm.createContext(sandbox);
  vm.runInContext(`${app.slice(functionStart, functionEnd)}
window.__unitLifeMapProbe = {
  buildHomeUnitLifeMap,
  renderHomeUnitLifeMap,
  resolveHomeHeroCourseIdentity
};`, sandbox);

  const api = sandbox.window.__unitLifeMapProbe;
  const knownMap = api.buildHomeUnitLifeMap("pre-a1-001");
  api.renderHomeUnitLifeMap(knownMap);
  const shownCount = elements.homeUnitLifeMapRoute.children.length;
  const hiddenAfterKnown = elements.homeUnitLifeMapCard.hidden;
  const unknownMap = api.buildHomeUnitLifeMap("coffee-shop-lesson");
  api.renderHomeUnitLifeMap(unknownMap);

  return {
    loaded: true,
    knownMap,
    unknownMap,
    shownCount,
    hiddenAfterKnown,
    hiddenAfterUnknown: elements.homeUnitLifeMapCard.hidden,
    childrenAfterUnknown: elements.homeUnitLifeMapRoute.children.length,
    summaryWithoutTitle: api.resolveHomeHeroCourseIdentity({
      nextSuggestion: null,
      summary: { currentLessonId: "pre-a1-001" },
      course: {},
    }),
    summaryWithTitle: api.resolveHomeHeroCourseIdentity({
      nextSuggestion: null,
      summary: { currentLessonId: "pre-a1-001", currentLessonTitle: "Hello, I'm..." },
      course: {},
    }),
  };
}

const runtimeProbe = runUnitLifeMapRuntimeProbe();

check(1, homeUi.includes(TEXT.title), "home contains unit life map title");
check(2, !homeUi.includes(TEXT.oldEyebrow), "old course scene preview eyebrow removed");
check(3, !homeUi.includes("homeCourse" + "Example") && !mapMarkup.includes("Hello, I'm Zhang.") && !mapMarkup.includes("Thank you."), "English example display removed");
check(4, !homeUi.includes(TEXT.oldFourStep), "old four-step heading absent");
check(5, !TEXT.oldLabels.some((text) => homeUi.includes(text)), "old fixed learning step labels absent");
check(6, app.includes("currentLesson.unitId") && app.includes("unit?.unitId"), "map data is selected from currentLesson.unitId");
check(7, app.includes("unit?.homeLifeMap?.nodes") && read("js/data/course-content-v1.js").includes("homeLifeMap"), "map data comes from formal unit.homeLifeMap");
check(8, nodes.length === 4, "unit life map has exactly 4 nodes");
check(9, basicUnit?.homeLifeMap?.lessonSceneMap?.["pre-a1-001"] !== basicUnit?.homeLifeMap?.lessonSceneMap?.["pre-a1-005"] && nodes.length === 4, "same unit keeps the same 4-node map across different lessons");
check(10, app.includes("findCourseContentLessonContext") && app.includes("unitLifeMap"), "map changes when current lesson resolves to a different unit");
check(11, !/buildHomeUnitLifeMap[\s\S]{0,700}(Math\.random|Date\.now|new Date\(\)\.getDate)/.test(app), "map does not randomize or date-rotate");
check(12, !["currentStep", "homeStep1", "homeStep2", "homeStep3", "homeStep4"].some((text) => mapMarkup.includes(text)), "four nodes are not course steps");
check(13, !/(done|completed|locked)/.test(mapImplementation), "map has no done/completed/locked states");
check(14, !/(%|percent|percentage|progress)/i.test(mapTextImplementation), "map does not show percentage or progress");
check(15, !/unitLifeMap[\s\S]{0,500}DailyRecommendationPlan|DailyRecommendationPlan[\s\S]{0,500}unitLifeMap|secondaryTask[\s\S]{0,500}unitLifeMap/.test(app), "map does not read DailyRecommendationPlan");
check(16, !TEXT.reinforcement.some((text) => mapMarkup.includes(text)), "map does not show reinforcement recommendation");
check(17, !mapMarkup.includes("<button"), "map contains no button");
check(18, !mapMarkup.includes("<a "), "map contains no anchor");
check(19, !/onclick\s*=/.test(mapMarkup), "map contains no onclick");
check(20, !/data-target\s*=/.test(mapMarkup), "map contains no data-target");
check(21, !/addEventListener\([^)]*homeUnitLifeMap|querySelector\([^)]*unit-life-map[\s\S]{0,200}addEventListener/.test(app), "map binds no click event");
check(22, app.includes("card.hidden = !hasMap") && app.includes("missing_formal_lesson_or_unit"), "map hides when data is missing");
check(23, app.includes("nodes.length !== 4") && app.includes("unitLifeMap.nodes.length === 4"), "map hides invalid node counts");
check(24, app.includes('return icons[iconKey] || "M7 12h10M12 7v10"'), "unknown iconKey safely falls back");
check(25, homeUi.includes('class="hero-cta"') && homeUi.includes("heroTitle") && homeUi.includes("heroDesc") && homeUi.includes("heroProgressText"), "Hero title, description, progress, and button remain");
check(26, homeUi.includes("mpStreak") && homeUi.includes("mpWords") && homeUi.includes("mpMins"), "learning data card remains");
check(27, ["home", "practice", "reading", "profile"].every((target) => index.includes(`data-target="${target}"`)) && (index.match(/class="tab[^"]*"[^>]*data-target="/g) || []).length === 4, "4 Tab remains unchanged");
check(28, !read("js/domain/practice/adaptive-reinforcement-scheduler.js").includes("unitLifeMap"), "Scheduler not modified");
check(29, !read("js/engines/learning-state.js").includes("unitLifeMap") && !/recordLearningEvidenceEvent[\s\S]{0,200}unitLifeMap/.test(app), "evidence and weakness logic not modified");
check(30, /\.unit-life-map\s*\{[\s\S]*min-height:\s*142px/.test(styles), "map min-height is 142px");
check(31, styles.includes("grid-template-columns: repeat(4, minmax(0, 1fr))"), "map uses four equal-width nodes");
check(32, !fs.existsSync(oldPreviewScript) && verifyAll.includes('"scripts/verify-home-unit-life-map.mjs"') && runner.includes('"scripts/verify-home-unit-life-map.mjs"'), "old preview verifier deleted and new verifier registered");
check(33, app.includes("resolveHomeHeroCourseIdentity") && app.includes("buildHomeUnitLifeMap(heroCourseId)") && app.includes("unitId: unit.unitId"), "Hero lessonId and map unitId come from the same formal course context");
check(34, !/heroCourseId[\s\S]{0,140}\|\|\s*"pre-a1-001"/.test(app), "map does not use default pre-a1-001 to override the real hero lesson");
check(35, !app.includes("isHeroTitleCompatibleWithLesson") && !/title\.includes|includes\(value|value\.trim\(\)\.includes/.test(app), "map does not infer lesson identity from Hero title or fuzzy includes matching");
check(36, /\.unit-life-map__icon\s*\{[\s\S]*background:\s*rgba\(var\(--paper-rgb\), 0\.86\)[\s\S]*color:\s*var\(--muted\)/.test(styles), "non-active nodes share one neutral visual state");
check(37, !/unit-life-map[\s\S]{0,1200}(completed|done|locked)/.test(styles + "\n" + app), "map has no completed/done/locked styles");
check(38, !/(👋|🙂|☕|🛍|🤝|♡|❤️|🤍)/.test(mapRenderBlock + "\n" + app.slice(app.indexOf("function getUnitLifeMapIconPath"), app.indexOf("function createUnitLifeMapIcon"))), "formal node icons do not use Emoji characters");
check(39, styles.includes(".unit-life-map__route::before") && /border-top:\s*1\.5px dashed/.test(styles) && !/unit-life-map[\s\S]{0,1400}(arrow|→|➜|check|✓)/i.test(styles), "map route is a light decorative line, not arrows or checks");
check(40, app.includes("card.hidden = !hasMap") && app.includes("invalid_or_missing_home_life_map") && app.includes("missing_formal_lesson_or_unit"), "data mismatch or missing unit map hides the card");
check(41, runtimeProbe.loaded && runtimeProbe.knownMap?.unitId === "basic-expressions" && runtimeProbe.shownCount === 4 && runtimeProbe.hiddenAfterKnown === false, "runtime probe can render the formal basic-expressions map");
check(42, runtimeProbe.loaded && runtimeProbe.unknownMap === null && runtimeProbe.hiddenAfterUnknown === true, "unknown Hero lessonId hides the map");
check(43, runtimeProbe.loaded && runtimeProbe.childrenAfterUnknown === 0, "switching to unknown course clears the previous map DOM");
check(44, runtimeProbe.loaded && runtimeProbe.summaryWithoutTitle?.lessonId === "" && runtimeProbe.summaryWithoutTitle?.source === "no_formal_hero_lesson_id", "summary lessonId alone cannot default the map to the first formal lesson");
check(45, runtimeProbe.loaded && runtimeProbe.summaryWithTitle?.lessonId === "pre-a1-001", "formal summary title and lessonId can still resolve the intended map");
check(46, !/stages\s*\[\s*0\s*\]|units\s*\[\s*0\s*\]|lessons\s*\[\s*0\s*\]/.test(app), "map does not default to first stage, unit, or lesson");
check(47, !/buildHomeUnitLifeMap[\s\S]{0,600}(last|cache|previous)/i.test(app), "map does not cache or reuse the last valid map");

passed.forEach((line) => console.log(line));
failed.forEach((line) => console.error(line));
console.log(`\nPassed: ${passed.length}`);
console.log(`Failed: ${failed.length}`);
if (failed.length) process.exit(1);
console.log("All home unit life map checks passed");
