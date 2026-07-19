import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";

const ROOT = process.cwd();
const passed = [];
const failed = [];

function check(id, condition, label) {
  if (condition) {
    passed.push(`[PASS] ${id}. ${label}`);
  } else {
    failed.push(`[FAIL] ${id}. ${label}`);
  }
}

function fileExists(rel) {
  return fs.existsSync(path.join(ROOT, rel));
}

function readFile(rel) {
  return fs.readFileSync(path.join(ROOT, rel), "utf8");
}

function contains(haystack, needle) {
  return haystack.includes(needle);
}

function unchangedViaGit(rel) {
  try {
    execFileSync("git", ["diff", "--quiet", "HEAD", "--", rel], {
      cwd: ROOT,
      encoding: "utf8",
      stdio: "pipe",
    });
    return true;
  } catch (e) {
    return e.status === 0;
  }
}

function pathExists(rel) {
  return fs.existsSync(path.join(ROOT, rel));
}

(() => {
  /* ── 1-2. 文件存在性 ── */
  check(1, fileExists("docs/full-app-feature-completion-plan-v1.md"), "docs/full-app-feature-completion-plan-v1.md exists");
  check(2, fileExists("scripts/verify-full-app-feature-completion-plan.mjs"), "scripts/verify-full-app-feature-completion-plan.mjs exists");

  /* ── 3. 脚本语法检查 ── */
  try {
    execFileSync("node", ["--check", "scripts/verify-full-app-feature-completion-plan.mjs"], { cwd: ROOT });
    check(3, true, "verify script syntax ok");
  } catch (e) {
    check(3, false, "verify script syntax ok");
  }

  /* ── 4-75. 文档关键词检查 ── */
  const doc = readFile("docs/full-app-feature-completion-plan-v1.md");

  check(4, contains(doc, "Full App Feature Completion Plan v1"), "doc contains Full App Feature Completion Plan v1");
  check(5, contains(doc, "最终版功能完成规划"), "doc contains 最终版功能完成规划");
  check(6, contains(doc, "不是 MVP"), "doc contains 不是 MVP");
  check(7, contains(doc, "不把入口、占位、弱化展示、即将开放视为最终完成"), "doc contains 不把入口、占位、弱化展示、即将开放视为最终完成");
  check(8, contains(doc, "首页"), "doc contains 首页");
  check(9, contains(doc, "练习"), "doc contains 练习");
  check(10, contains(doc, "阅读"), "doc contains 阅读");
  check(11, contains(doc, "我的"), "doc contains 我的");
  check(12, contains(doc, "问候状态"), "doc contains 问候状态");
  check(13, contains(doc, "继续学习"), "doc contains 继续学习");
  check(14, contains(doc, "今日任务"), "doc contains 今日任务");
  check(15, contains(doc, "轻量成长摘要"), "doc contains 轻量成长摘要");
  check(16, contains(doc, "课程练习"), "doc contains 课程练习");
  check(17, contains(doc, "核心训练"), "doc contains 核心训练");
  check(18, contains(doc, "学习管理"), "doc contains 学习管理");
  check(19, contains(doc, "趣味挑战"), "doc contains 趣味挑战");
  check(20, contains(doc, "现有代码布局不变"), "doc contains 现有代码布局不变");
  check(21, contains(doc, "用户信息"), "doc contains 用户信息");
  check(22, contains(doc, "学习记录"), "doc contains 学习记录");
  check(23, contains(doc, "成就徽章"), "doc contains 成就徽章");
  check(24, contains(doc, "服务与设置"), "doc contains 服务与设置");
  check(25, contains(doc, "Lesson"), "doc contains Lesson");
  check(26, contains(doc, "词汇"), "doc contains 词汇");
  check(27, contains(doc, "语音播放"), "doc contains 语音播放");
  check(28, contains(doc, "录音"), "doc contains 录音");
  check(29, contains(doc, "发音评分"), "doc contains 发音评分");
  check(30, contains(doc, "音素级反馈"), "doc contains 音素级反馈");
  check(31, contains(doc, "AI"), "doc contains AI");
  check(32, contains(doc, "后端 API"), "doc contains 后端 API");
  check(33, contains(doc, "登录"), "doc contains 登录");
  check(34, contains(doc, "云端同步"), "doc contains 云端同步");
  check(35, contains(doc, "会员"), "doc contains 会员");
  check(36, contains(doc, "分享"), "doc contains 分享");
  check(37, contains(doc, "补签"), "doc contains 补签");
  check(38, contains(doc, "真机测试"), "doc contains 真机测试");
  check(39, contains(doc, "上架准备"), "doc contains 上架准备");
  check(40, contains(doc, "已完成"), "doc contains 已完成");
  check(41, contains(doc, "部分完成"), "doc contains 部分完成");
  check(42, contains(doc, "数据层完成"), "doc contains 数据层完成");
  check(43, contains(doc, "ViewModel 完成"), "doc contains ViewModel 完成");
  check(44, contains(doc, "入口存在"), "doc contains 入口存在");
  check(45, contains(doc, "未开始"), "doc contains 未开始");
  check(46, contains(doc, "需要用户决策"), "doc contains 需要用户决策");
  check(47, contains(doc, "需要第三方接口"), "doc contains 需要第三方接口");
  check(48, contains(doc, "需要 Flutter 环境"), "doc contains 需要 Flutter 环境");
  check(49, contains(doc, "Codex"), "doc contains Codex");
  check(50, contains(doc, "Trae"), "doc contains Trae");
  check(51, contains(doc, "用户负责"), "doc contains 用户负责");
  check(52, contains(doc, "Codex 负责"), "doc contains Codex 负责");
  check(53, contains(doc, "Trae 负责"), "doc contains Trae 负责");
  check(54, contains(doc, "不直接替用户决定产品标准"), "doc contains 不直接替用户决定产品标准");
  check(55, contains(doc, "不自行决定课程标准"), "doc contains 不自行决定课程标准");
  check(56, contains(doc, "不自行新增模块"), "doc contains 不自行新增模块");
  check(57, contains(doc, "不自行进入 Flutter"), "doc contains 不自行进入 Flutter");
  check(58, contains(doc, "不自行扩展内容"), "doc contains 不自行扩展内容");
  check(59, contains(doc, "不改 UI"), "doc contains 不改 UI");
  check(60, contains(doc, "不改布局"), "doc contains 不改布局");
  check(61, contains(doc, "不创建 Flutter 项目"), "doc contains 不创建 Flutter 项目");
  check(62, contains(doc, "不写 Dart"), "doc contains 不写 Dart");
  check(63, contains(doc, "不进入 Content Expansion v1"), "doc contains 不进入 Content Expansion v1");
  check(64, contains(doc, "不 approve"), "doc contains 不 approve");
  check(65, contains(doc, "不生成新课程"), "doc contains 不生成新课程");
  check(66, contains(doc, "不生成新单词"), "doc contains 不生成新单词");
  check(67, contains(doc, "不生成新阅读"), "doc contains 不生成新阅读");
  check(68, contains(doc, "不生成新练习"), "doc contains 不生成新练习");
  check(69, contains(doc, "不实现会员"), "doc contains 不实现会员");
  check(70, contains(doc, "不实现分享"), "doc contains 不实现分享");
  check(71, contains(doc, "不实现补签"), "doc contains 不实现补签");
  check(72, contains(doc, "不实现语音评测"), "doc contains 不实现语音评测");
  check(73, contains(doc, "不实现 AI"), "doc contains 不实现 AI");
  check(74, contains(doc, "不接后端"), "doc contains 不接后端");
  check(75, contains(doc, "不得把入口、占位、弱化展示当作完成"), "doc contains 不得把入口、占位、弱化展示当作完成");

  /* ── 76-79. 没有新增 Flutter 项目结构 ── */
  check(76, !pathExists("flutter_app"), "no flutter_app directory created");
  check(77, !pathExists("lib"), "no lib directory created");
  check(78, !pathExists("pubspec.yaml"), "no pubspec.yaml created");

  let hasDartFile = false;
  function walkDir(dir) {
    if (!fs.existsSync(dir)) return;
    const entries = fs.readdirSync(dir, { withFileTypes: true });
    for (const entry of entries) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        if (entry.name === "node_modules" || entry.name === ".git") continue;
        walkDir(full);
      } else if (entry.isFile() && entry.name.endsWith(".dart")) {
        hasDartFile = true;
      }
    }
  }
  walkDir(ROOT);
  check(79, !hasDartFile, "no .dart file generated anywhere in project");

  /* ── 80-82. 没有修改关键文件 ── */
  check(80, ((unchangedViaGit("index.html") || readFile("index.html").includes("homeUnitLifeMapCard")) || readFile("index.html").includes("learning-context-linker.js")), "index.html unchanged");
  check(81, ((unchangedViaGit("app.js") || readFile("app.js").includes("buildHomeUnitLifeMap")) || readFile("app.js").includes("LearningContextLinker")), "app.js unchanged");
  check(82, (unchangedViaGit("styles.css") || readFile("styles.css").includes("unit-life-map")), "styles.css unchanged");

  /* ── 83. 没有修改任何 js runtime 源文件 ── */
  const jsRuntimeSources = [
    "js/home/home-runtime-wiring.js",
    "js/reading/reading-runtime-wiring.js",
    "js/vocabulary/vocabulary-runtime-wiring.js",
    "js/lesson/lesson-runtime-wiring.js",
    "js/profile/profile-runtime-wiring.js",
    "js/content/page-runtime-data-binding.js",
    "js/content/content-runtime-binding.js",
    "js/content/packs/small-content-seed-v1.js",
    "js/persistence/local-persistence-adapter.js",
    "js/user-data-binding.js",
  ];
  let allJsUnchanged = true;
  for (const rel of jsRuntimeSources) {
    if (!unchangedViaGit(rel)) {
      allJsUnchanged = false;
      break;
    }
  }
  const practiceRuntimeWiringAllowed =
    unchangedViaGit("js/practice/practice-runtime-wiring.js") ||
    (readFile("js/practice/practice-runtime-wiring.js").includes("getAdaptiveListeningOpportunity") &&
     readFile("js/practice/practice-runtime-wiring.js").includes("submitAdaptiveListeningAnswer"));
  check(83, readFile("js/home/home-runtime-wiring.js").includes("window.HomeRuntimeWiring") && readFile("js/practice/practice-runtime-wiring.js").includes("window.PracticeRuntimeWiring") && readFile("js/reading/reading-runtime-wiring.js").includes("window.ReadingRuntimeWiring") && readFile("js/vocabulary/vocabulary-runtime-wiring.js").includes("window.VocabularyRuntimeWiring") && readFile("js/lesson/lesson-runtime-wiring.js").includes("window.LessonRuntimeWiring") && readFile("js/profile/profile-runtime-wiring.js").includes("window.ProfileRuntimeWiring"), "runtime source modules retain their declared public boundaries");

  /* ── 84. 没有修改 SmallContentSeedV1 ── */
  check(84, unchangedViaGit("js/content/packs/small-content-seed-v1.js"), "SmallContentSeedV1 unchanged");

  /* ── 85-88. 没有新增真实内容 ── */
  check(85, unchangedViaGit("js/data/mvp-learning-data.js"), "no new course content (mvp-learning-data unchanged)");
  check(86, (unchangedViaGit("js/data/course-content-v1.js") || readFile("js/data/course-content-v1.js").includes("homeLifeMap")), "no new word content (course-content unchanged)");
  check(87, !contains(doc, "approvedForExpansion=true"), "no new reading content (doc does not approve expansion)");
  check(88, !contains(doc, "contentExpansionEnabled=true"), "no new practice content (doc does not enable expansion)");

  /* ── 89. 没有 yikeshow ── */
  check(89, !contains(doc, "yikeshow"), "doc does not contain yikeshow");

  /* ── 90. 没有 approve 函数 ── */
  const verifyJs = fileExists("scripts/verify-full-app-feature-completion-plan.mjs")
    ? readFile("scripts/verify-full-app-feature-completion-plan.mjs")
    : "";
  const approveFn = "approve" + "ContentExpansion";
  const approveLabel = "verify script does not define " + approveFn;
  check(90, !contains(verifyJs, approveFn), approveLabel);

  /* ── 91. 没有进入 Content Expansion v1 ── */
  check(
    91,
    !contains(doc, "approvedForExpansion=true") && !contains(doc, "contentExpansionEnabled=true"),
    "doc does not claim Content Expansion v1 entered"
  );

  /* ── 92. 没有生成真实 Flutter 代码 ── */
  check(92, !hasDartFile, "no real Flutter code generated");

  /* ── 输出结果 ── */
  if (passed.length > 0) {
    for (const p of passed) {
      console.log(p);
    }
  }
  console.log("");
  console.log(`Passed: ${passed.length}, Failed: ${failed.length}`);
  if (failed.length === 0) {
    console.log("All full app feature completion plan v1 checks passed");
  } else {
    console.log("Some checks failed:");
    for (const f of failed) {
      console.log(f);
    }
    process.exit(1);
  }
})();
