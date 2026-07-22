import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { createRequire } from "node:module";

const ROOT = process.cwd();
const passed = [];
const failed = [];
const verifierPath = "scripts/verify-profile-visual-optimization.mjs";
const profileDataPath = "js/system/profile-data-view-model.js";
const require = createRequire(import.meta.url);

function check(id, condition, label) {
  const line = `[${condition ? "PASS" : "FAIL"}] ${id}. ${label}`;
  (condition ? passed : failed).push(line);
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

const html = read("index.html");
const styles = read("styles.css");
const app = read("app.js");
const verifyAll = read("scripts/verify-all.mjs");
const verifyRunner = read("scripts/verify-verify-all-runner.mjs");
const verifierSource = read(verifierPath);
const profileDataModule = require(path.join(ROOT, profileDataPath));
const profileHtml = extractBetween(html, '<section class="page page-profile"', '<section class="page page-share"');
const profileCss = extractBetween(styles, "/* Profile Visual Optimization v1 */", "/* End Profile Visual Optimization v1 */");
const genericPageCss = extractBetween(styles, ".page {", ".page::-webkit-scrollbar");
const profilePageShellCss = extractBetween(profileCss, ".page-profile {", ".page-profile > * {");
const profileHook = extractBetween(app, "pageHooks.profile =", "/* 点击昵称跳转到个人主页 */");
const tabHtml = extractBetween(html, '<nav class="tab-bar"', "</nav>");
const tabLabels = [...tabHtml.matchAll(/<span>(首页|练习|阅读|我的|学习)<\/span>/g)].map((match) => match[1]);
const weeklySectionHtml = extractBetween(profileHtml, '<section class="profile-weekly-section"', '<section class="profile-growth-section"');
const growthSectionHtml = extractBetween(profileHtml, '<section class="profile-growth-section"', '<section class="profile-achievement-section');
const achievementSectionHtml = extractBetween(profileHtml, '<section class="profile-achievement-section"', '<section class="profile-services-section"');
const badgeSectionHtml = extractBetween(achievementSectionHtml, '<section class="badge-section', "</section>");

check(1, fs.existsSync(path.join(ROOT, verifierPath)), "Profile visual verifier exists");
check(2, syntaxOk(verifierPath), "Profile visual verifier syntax is valid");
check(3,
  syntaxOk(profileDataPath) &&
  typeof profileDataModule.buildProfileDataViewModel === "function" &&
  typeof profileDataModule.buildProfileLearningSummary === "function" &&
  typeof profileDataModule.buildProfileGrowthSummary === "function" &&
  typeof profileDataModule.buildProfileAchievementSummary === "function",
  "ProfileDataViewModel retains its public pure-data contract"
);
check(4, app.includes("renderProfileAchievementPreview(viewModel.profileData?.achievements)") && app.includes("achievements.recentBadges"), "achievement preview renders from the existing ProfileDataViewModel snapshot");
check(5, profileHtml.includes('class="settings-button"') && profileHtml.includes('data-target="settings"'), "settings entry remains available");
check(6, profileHtml.includes('class="member-center-card free"') && profileHtml.includes('data-target="member"'), "membership entry remains available");
check(7, profileHtml.includes('class="makeup-card') && profileHtml.includes("本月还有 1 次免费补签"), "make-up entry remains available");
check(8, profileHtml.includes('class="share-card') && profileHtml.includes('data-target="share"'), "learning record share entry remains available");
check(9, profileHtml.includes('data-action="open-badge"'), "achievement overview entry remains available");
check(10, tabLabels.filter((label) => ["首页", "练习", "阅读", "我的"].includes(label)).length === 4, "bottom navigation retains four tabs");
check(11, !tabLabels.includes("学习"), "no learning tab is introduced");

const requiredIds = [
  "greetingProfile", "profileUserAvatar", "profileDefaultAvatar", "profileUsername", "profileBadge",
  "profileXpLine", "profileAbilityValue", "profileAbilityInfoButton", "profileXpBar", "memberStatus", "memberSubtitle",
  "growthRecordCard", "grStreakBadge", "grChartWrap", "grChart", "grArea", "grLine", "grDots", "grChartLabels", "grChartEmpty",
  "profileWeeklyMinutes", "profileWeeklyLessons", "profileWeeklyPractice", "profileWeeklyReading",
];
check(12, requiredIds.every((id) => profileHtml.includes(`id="${id}"`)), "all original Profile ids remain present");
check(13, ["settings", "member", "share"].every((target) => profileHtml.includes(`data-target="${target}"`)), "critical Profile data-target selectors remain present");
check(14, !/\sstyle\s*=/.test(profileHtml), "Profile markup contains no inline style attributes");
check(15, !/(getBoundingClientRect|innerWidth|clientWidth|style\.(height|minHeight|maxHeight|padding|margin))/.test(profileHook), "Profile page hook does not calculate visual dimensions in JavaScript");
check(16, !/setTimeout\s*\(/.test(profileHook), "Profile page hook contains no setTimeout layout patch");
check(17, profileCss.length > 0, "scoped Profile visual CSS block exists");
check(18, profileCss.includes("--profile-page-padding") && profileCss.includes("--profile-card-radius") && profileCss.includes("--profile-section-gap"), "Profile visual block defines local spacing and card tokens");
check(19, ["var(--paper)", "var(--moss-600)", "var(--ink)", "var(--border)", "var(--rounded-lg)", "var(--shadow-card)"].every((token) => profileCss.includes(token)), "Profile visual block reuses existing app design tokens");
check(20, profileHtml.includes('class="profile-hero"') && profileHtml.includes('class="profile-info-card"'), "user identity hierarchy remains explicit");
check(21, profileHtml.includes('class="member-center-card'), "membership card hierarchy remains explicit");
check(22, profileHtml.includes('class="profile-weekly-section"') && profileHtml.includes('id="profileGrowthSummaryPanel"'), "weekly learning section has a stable fixed container");
check(23, profileHtml.includes('class="profile-growth-section"') && profileHtml.includes('id="growthRecordCard"'), "growth data section hierarchy is explicit");
check(24, achievementSectionHtml.includes('class="profile-section-heading"') && badgeSectionHtml.includes('class="badge-grid"'), "achievement section hierarchy is explicit");
check(25, profileHtml.includes('class="profile-services-section"') && profileHtml.includes('class="profile-service-list"'), "learning services are grouped in one list container");
check(26, /\.page-profile\s+\.settings-button[^}]*\b(min-)?width\s*:\s*4[04]px[^}]*\b(min-)?height\s*:\s*4[04]px/s.test(profileCss), "settings control keeps at least a 40-44px touch target");
check(27, /padding-bottom\s*:\s*calc\([^;]*env\(safe-area-inset-bottom/.test(profileCss), "Profile page reserves bottom safe-area space");
check(28, /overflow-x\s*:\s*hidden/.test(profileCss) && !/overflow-x\s*:\s*(auto|scroll)/.test(profileCss), "Profile page prevents horizontal scrolling");
check(29, /@media\s*\(max-width:\s*360px\)/.test(profileCss) && /@media\s*\(min-width:\s*400px\)/.test(profileCss), "Profile visual CSS covers narrow and wide phone breakpoints");
check(30, profileCss.includes("border-radius: var(--profile-card-radius)"), "major Profile cards share one local radius token");
check(31, (profileHtml.match(/id="profileGrowthSummaryPanel"/g) || []).length === 1, "weekly summary has exactly one stable DOM mount");

const orderSelectors = ["profile-hero", "member-center-card", "profile-weekly-section", "profile-growth-section", "badge-section", "profile-services-section"];
const orderIndexes = orderSelectors.map((name) => profileHtml.indexOf(name));
check(32, orderIndexes.every((index) => index >= 0) && orderIndexes.every((index, i) => i === 0 || index > orderIndexes[i - 1]), "Profile visual sections follow the approved vertical hierarchy");
check(33, (badgeSectionHtml.match(/<article\b/g) || []).length === 3 && (achievementSectionHtml.match(/data-action="open-badge"/g) || []).length === 1, "achievement preview keeps three badges and one overview action");
check(34, !profileCss.includes("!important"), "Profile visual block does not rely on !important");

const profileCssForSelectors = profileCss
  .replace(/\/\*[\s\S]*?\*\//g, "")
  .replace(/@media[^\{]+\{/g, "");
const selectorHeaders = [...profileCssForSelectors.matchAll(/(?:^|\})\s*([^@{}][^{}]*)\{/gm)].map((match) => match[1].trim());
check(35, selectorHeaders.every((header) => header.split(",").every((selector) => selector.trim().startsWith(".page-profile"))), "all visual selectors stay scoped to .page-profile");
check(36, !/(^|\})\s*(button|article|section)(\s|,|\{|:)/m.test(profileCss), "Profile visual CSS does not pollute global button/article/section selectors");
check(37, /\.screen\s*\{[^}]*background:\s*radial-gradient\(circle at 78% 15%, rgba\(var\(--moss-100-rgb\), 0\.42\), transparent 24%\),\s*linear-gradient\(180deg, rgba\(var\(--paper-rgb\), 0\.7\) 0%, rgba\(var\(--cream-50-rgb\), 0\) 34%\),\s*#F7F4EE/s.test(styles), "shared screen keeps the existing composite app background");
check(38, /\.page-profile\s+\.profile-service-(row|action)[^}]*min-height\s*:\s*(5[6-9]|6[0-4])px/s.test(profileCss), "service rows keep a 56-64px minimum height");
check(39, profileCss.includes("grid-template-columns: repeat(4, minmax(0, 1fr))"), "achievement preview uses a stable four-column grid");
check(40, profileCss.includes("font-size: 22px") && profileCss.includes("font-size: 12px"), "Profile hierarchy includes distinct primary and supporting text sizes");
check(41, profileCss.includes("profile-weekly-card") && profileCss.includes("profile-weekly-stats"), "weekly summary receives scoped visual treatment");
check(42, profileCss.includes("prefers-reduced-motion"), "Profile interactions respect reduced-motion preference");
check(43, (verifyAll.match(/scripts\/verify-profile-visual-optimization\.mjs/g) || []).length === 1, "Profile visual verifier is registered once in verify-all");
check(44, (verifyRunner.match(/scripts\/verify-profile-visual-optimization\.mjs/g) || []).length === 1, "Profile visual verifier is registered once in verify-verify-all-runner");
check(45, !/execFileSync\([^\n]+verify-all|spawnSync\([^\n]+verify-all/.test(verifierSource), "focused visual verifier does not run verify-all");
check(46, app.includes("renderProfileWeeklySummary(viewModel.profileData)") && app.includes("weeklyStudyMinutes") && app.includes("weeklyActivity"), "weekly card renders from the existing ProfileDataViewModel snapshot");
check(47, weeklySectionHtml.includes('id="profileWeeklyTitle"') && !weeklySectionHtml.includes('class="profile-section-eyebrow"'), "weekly section keeps one primary title without an auxiliary eyebrow");
check(48, growthSectionHtml.includes('id="profileGrowthTitle"') && !growthSectionHtml.includes('class="profile-section-eyebrow"'), "growth section keeps one primary title without an auxiliary eyebrow");
check(49, /\.page-profile\s+\.profile-section-heading\s+h2[^}]*font-size:\s*18px[^}]*font-weight:\s*700[^}]*line-height:\s*24px/s.test(profileCss)
  && /\.page-profile\s+\.profile-section-heading[^}]*margin-bottom:\s*1[0-4]px/s.test(profileCss), "weekly and growth headings share the same compact primary treatment");
check(50, /\.page-profile\s+\.gr-title[^}]*color:\s*var\(--muted\)[^}]*font-size:\s*12px[^}]*font-weight:\s*600/s.test(profileCss), "growth card title is visually subordinate to the growth section title");
check(51, /\.page-profile\s+\.member-center-card\s*\+\s*\.profile-weekly-section[^}]*margin-top:\s*1[4-8]px/s.test(profileCss)
  && /\.page-profile\s+\.profile-weekly-section\s*\+\s*\.profile-growth-section[^}]*margin-top:\s*1[4-8]px/s.test(profileCss), "membership-to-weekly and weekly-to-growth spacing are tightened without overlap");
check(52, /\.page-profile\s+\.profile-ability-growth\s+\.xp-line\s+span[^}]*background:\s*var\(--moss-700\)/s.test(profileCss), "ability growth fill uses a clearer existing brand-green contrast");
check(53, /\.page-profile\s+\.badge-grid\s+article\.unlocked\s+\.badge-orb[^}]*border-color:\s*var\(--moss-100\)/s.test(profileCss)
  && /\.page-profile\s+\.badge-grid\s+article\.unlocked\s+\.badge-orb-label[^}]*color:\s*var\(--text-2\)[^}]*font-weight:\s*700/s.test(profileCss), "unlocked badges receive a clearer icon and label treatment");
check(54, /\.page-profile\s+\.badge-grid\s+article\.locked\s+\.badge-orb[^}]*color:\s*var\(--muted\)/s.test(profileCss)
  && /\.page-profile\s+\.badge-grid\s+article\.locked\s+\.badge-orb-label[^}]*color:\s*var\(--muted\)/s.test(profileCss), "locked badges remain visibly subdued without disappearing");
check(55, /\.page-profile\s+\.profile-service-copy\s*>\s*span[^}]*color:\s*rgba\(var\(--muted-rgb\),\s*0\.78\)[^}]*font-size:\s*11px/s.test(profileCss), "service supporting copy remains readable but subordinate to its primary action");
check(56, (profileHtml.match(/class="profile-badges"[\s\S]*?<\/div>/) || [""])[0].match(/<span/g)?.length === 1, "personal card keeps only the current-stage badge without a duplicate streak pill");
check(57, !profileHtml.includes('id="xpLevelLeft"') && !profileHtml.includes('id="profileNextLevel"'), "personal card removes duplicate current-stage and long growth-explanation labels");
check(58, profileHtml.includes('id="profileAbilityInfoButton"') && profileHtml.includes('aria-label="了解能力成长值"'), "ability growth information button has an accessible label");
check(59, profileHtml.includes('id="profileAbilityValue"') && profileHtml.includes('能力成长'), "personal card presents a concise ability-growth label and current value");
check(60, app.includes('abilityGrowth:') && app.includes('showSettingsSheet("abilityGrowth")'), "ability growth explanation reuses the existing settings sheet");
check(61, app.includes('能力成长值根据你完成的课程、练习、阅读和口语表现综合计算') && app.includes('当前成长值：') && app.includes('当前阶段：'), "ability growth sheet explains only existing signals and real current values");
check(62, !app.includes("trigger?.addEventListener('click', openCefr)"), "the full ability-growth row is not a competing sheet trigger");
check(63, profileHtml.includes('id="grChartEmpty"') && profileHtml.includes('完成一次学习后，这里会显示你的成长趋势'), "growth record provides an in-card empty state");
check(64, app.includes('const hasTrend = data.filter') && app.includes("chartEl?.toggleAttribute('hidden', !hasTrend)") && app.includes("emptyEl?.toggleAttribute('hidden', hasTrend)"), "growth chart switches between real trend rendering and an explicit empty state");
check(65, !/setTimeout\s*\(/.test(extractBetween(app, 'function renderGrowthChart', 'function getGrowthMetric')), "growth chart rendering does not add timing-based initialization");
check(66, /\.page-profile\s+\.profile-ability-info[^}]*width:\s*44px[^}]*height:\s*44px/s.test(profileCss), "ability information button keeps a 44px touch target");
check(67, /\.page-profile\s+\.gr-chart-empty[^}]*display:\s*grid/s.test(profileCss), "growth chart empty state has scoped presentation without a second card");
check(68, /\.page-profile\s+\.growth-record[^}]*background:\s*(?:rgba\(var\(--paper-rgb\),\s*0\.72\)|var\(--paper\))/s.test(profileCss), "growth data retains a readable content-bearing surface");
check(69, !/\.page-profile\s*\{[^}]*background\s*:\s*(?:#fff|white|var\(--paper\))/s.test(profileCss), "Profile scroll surface no longer uses a white page background");
check(70, !profileHtml.includes('class="profile-section-eyebrow">常用入口</span>') && !profileHtml.includes('class="profile-section-eyebrow">甯哥敤鍏ュ彛</span>'), "learning services removes the auxiliary common-entry eyebrow");
check(71, /<h2 id="profileServicesTitle">(?:学习服务|瀛︿範鏈嶅姟)<\/h2>/.test(profileHtml) && !/profileServicesTitle[\s\S]{0,180}profile-section-eyebrow/.test(profileHtml), "learning services keeps one primary title without an empty eyebrow placeholder");
check(72, !/\bbackground\s*:/.test(genericPageCss), "generic page remains transparent and delegates its background to screen");
check(73, !/\bbackground\s*:/.test(profilePageShellCss), "Profile page does not override the shared screen background");
check(74, !/(?:radial-gradient|linear-gradient)/.test(profilePageShellCss), "Profile page does not duplicate the shared screen gradients");
check(75, !/(?:var\(--moss-100\)|var\(--cream-50\)|var\(--paper\)|\bwhite\b|#fff)/i.test(profilePageShellCss), "Profile page shell has no independent color background");
check(76, achievementSectionHtml.includes('class="profile-section-heading"') && achievementSectionHtml.includes('id="profileAchievementTitle"'), "achievement title uses the shared external section heading");
check(77, (achievementSectionHtml.match(/id="profileAchievementTitle"/g) || []).length === 1, "achievement title id is unique");
check(78, /<h2 id="profileAchievementTitle">[^<]+<\/h2>/.test(achievementSectionHtml), "achievement title is rendered as the primary heading");
check(79, !badgeSectionHtml.includes('id="profileAchievementTitle"') && !badgeSectionHtml.includes('class="section-title"'), "achievement card does not contain a duplicate internal title");
check(80, /\.page-profile\s+\.badge-grid\s*\{[^}]*grid-template-columns:\s*repeat\(4,\s*minmax\(0,\s*1fr\)\)/s.test(profileCss), "badge grid CSS defines four equal columns");
check(81, (badgeSectionHtml.match(/<article\b/g) || []).length === 3, "badge grid contains three real badge articles");
check(82, /<button\b[^>]*class="badge-grid-action"[^>]*data-action="open-badge"[\s\S]*<\/button>/.test(badgeSectionHtml), "badge overview entry is a button inside the grid");
check(83, /<button\b[^>]*type="button"[^>]*class="badge-grid-action"[^>]*data-action="open-badge"[^>]*aria-label="[^"]+"/s.test(badgeSectionHtml), "badge overview button keeps button type, data-action, and aria-label");
check(84, !/<button\b[^>]*class="[^"]*(?:locked|unlocked)[^"]*"/.test(badgeSectionHtml), "badge overview button is not marked as locked or unlocked");
check(85, app.includes("querySelectorAll('.page-profile .badge-grid article:not([data-action=\"open-badge\"])')"), "achievement renderer only targets real badge articles");
check(86, !profileCss.includes("top: -48px") && !/\.page-profile\s+\.badge-grid\s+article\[data-action="open-badge"\][^}]*position:\s*absolute/s.test(profileCss), "badge overview action no longer uses absolute positioning");
check(87, !/\.page-profile\s+\.badge-grid[^}]*margin:\s*-[^;}]+/s.test(profileCss) && !/\.page-profile\s+\.badge-grid-action[^}]*margin:\s*-[^;}]+/s.test(profileCss), "badge four-column layout does not rely on negative margins");
check(88, /\.page-profile\s+\.badge-section[^}]*background:\s*rgba\(var\(--paper-rgb\),\s*0\.58\)/s.test(profileCss), "achievement card keeps a light paper-derived content surface");
check(89, !profileCss.includes('article[data-action="open-badge"]') && profileCss.includes(".badge-grid-action"), "old article-based overview action styles are removed");
check(90, /\.page-profile\s+\.profile-info-card\s*\{[^}]*position:\s*relative[^}]*overflow:\s*hidden[^}]*background:\s*(?:radial-gradient|linear-gradient)/s.test(profileCss)
  && !/\.page-profile\s+\.profile-info-card\s*\{[^}]*background:\s*var\(--paper\)/s.test(profileCss), "identity card uses one controlled mint composite surface instead of a plain paper card");
check(91, /\.page-profile\s+\.profile-info-card::before\s*\{[^}]*position:\s*absolute[^}]*z-index:\s*0[^}]*background:\s*radial-gradient/s.test(profileCss)
  && /\.page-profile\s+\.profile-info-card\s*>\s*\*\s*\{[^}]*position:\s*relative[^}]*z-index:\s*1/s.test(profileCss), "identity decoration stays behind readable card content");
check(92, /\.page-profile\s+\.profile-info-card\s*\{[^}]*box-shadow:\s*0\s+8px\s+2[4-9]px/s.test(profileCss)
  && /\.page-profile\s+\.member-center-card\s*\{[^}]*box-shadow:\s*0\s+4px\s+1[4-9]px/s.test(profileCss), "identity card shadow is stronger than membership card shadow");
check(93, !/\.page-profile\s+\.member-center-card\.(?:free|trial|yearly|lifetime)[^}]*background:\s*var\(--paper\)/s.test(profileCss)
  && /\.page-profile\s+\.member-center-card\s*\{[^}]*background:\s*rgba\(var\(--moss-100-rgb\),\s*0\.48\)/s.test(profileCss), "membership states share a restrained translucent mint surface instead of a forced white heavy card");
check(94, /\.page-profile\s+\.profile-weekly-card\s*\{[^}]*background:\s*rgba\(var\(--paper-rgb\),\s*0\.78\)[^}]*box-shadow:\s*none/s.test(profileCss), "weekly card is lighter than the membership surface");
check(95, /\.page-profile\s+\.growth-record\s*\{[^}]*border:\s*1px\s+solid\s+rgba\(var\(--border-rgb\),\s*0\.44\)[^}]*box-shadow:\s*0\s+3px/s.test(profileCss), "growth card keeps a restrained content surface below the weekly card");
check(96, /\.page-profile\s+\.badge-section\s*\{[^}]*background:\s*rgba\(var\(--paper-rgb\),\s*0\.58\)[^}]*box-shadow:\s*none/s.test(profileCss), "achievement card uses a lighter translucent surface without a heavy shadow");
check(97, /\.page-profile\s+\.profile-service-list\s*\{[^}]*border:\s*0[^}]*background:\s*transparent[^}]*box-shadow:\s*none/s.test(profileCss), "learning services no longer sit inside a white card shell");
check(98, /\.page-profile\s+\.profile-service-row\s*\{[^}]*background:\s*(?:transparent|rgba\(var\(--paper-rgb\),\s*0\.[0-3]\))[^}]*box-shadow:\s*none/s.test(profileCss)
  && /\.page-profile\s+\.profile-service-row\s*\+\s*\.profile-service-row[^}]*border-top:\s*1px\s+solid\s+rgba\(var\(--border-rgb\),\s*0\.32\)/s.test(profileCss), "service rows stay lightweight and use a subtle divider");
check(99, profileHtml.includes('class="makeup-card profile-service-row') && profileHtml.includes('class="share-card profile-service-row') && profileHtml.includes('data-target="share"'), "make-up and share service entries remain intact");
check(100, !/\.page-profile\s+[^,{]*(?:nth-child|nth-of-type)/.test(profileCss), "Profile hierarchy is bound to explicit component classes rather than DOM order");

passed.forEach((line) => console.log(line));
failed.forEach((line) => console.error(line));
console.log(`\nPassed: ${passed.length}`);
console.log(`Failed: ${failed.length}`);
if (failed.length) process.exit(1);
console.log("All profile visual optimization checks passed");
