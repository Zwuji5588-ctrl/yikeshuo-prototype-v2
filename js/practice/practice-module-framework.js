(function () {
  "use strict";

  var PRACTICE_FRAMEWORK_VERSION = "1.0.0";
  var STATE_TYPE = "practice_module_framework";
  var DEFAULT_USER_ID = "mock-user";
  var SOURCE = "practice_module_framework_v1";

  /* ── 工具 ── */
  function isPlainObject(value) {
    return value !== null && typeof value === "object" && !Array.isArray(value);
  }

  function nowISO() {
    try {
      return new Date().toISOString();
    } catch (e) {
      return "";
    }
  }

  function safeString(value, fallback) {
    if (typeof value === "string") return value;
    if (value === undefined || value === null) return fallback || "";
    return String(value);
  }

  function safeNumber(value, fallback) {
    if (typeof value === "number" && isFinite(value)) return value;
    if (typeof value === "string" && value.trim() !== "" && isFinite(Number(value))) return Number(value);
    return typeof fallback === "number" ? fallback : 0;
  }

  function safeArray(value) {
    return Array.isArray(value) ? value.slice() : [];
  }

  /* ── 默认练习模块 ──
   * 以实际代码扫描结果为基础（index.html 中练习页 data-target 入口）
   * 同时保留产品目标中可能未发现同名模块的功能
   */
  function getDefaultPracticeModules() {
    return [
      /* 实际代码已有模块（核心训练） */
      {
        id: "phonetics",
        title: "音标专项",
        codeStatus: "exists",
        productStatus: "exists",
        category: "pronunciation",
        priority: "P0",
        route: "phonetics",
        targetPage: "phonetics",
        description: "针对性强化发音，覆盖核心元音/辅音。",
        currentCapability: "可进入音标专项页面，展示推荐音标。",
        futureCapability: "真实发音评分、音素级反馈、与课程联动。",
        dependsOn: ["speech-capability"],
        linkedSystems: ["speech", "review", "vocabulary"],
        isExistingInCode: true,
        isProductTarget: true,
        isPlaceholder: false,
        source: SOURCE,
      },
      {
        id: "word-training",
        title: "单词训练",
        codeStatus: "exists",
        productStatus: "exists",
        category: "vocabulary",
        priority: "P0",
        route: "vocab",
        targetPage: "word-practice",
        description: "巩固核心词汇，配合课程词库。",
        currentCapability: "可进入单词训练页面，展示单词卡片。",
        futureCapability: "词库联动、错题联动、复习队列、与单词记忆目标合并确认。",
        dependsOn: ["vocabulary-store"],
        linkedSystems: ["vocabulary", "review", "mistakes"],
        isExistingInCode: true,
        isProductTarget: true,
        isPlaceholder: false,
        source: SOURCE,
        note: "后续确认是否承载产品目标中的“单词记忆”。",
      },
      {
        id: "listening-training",
        title: "听力训练",
        codeStatus: "exists",
        productStatus: "exists",
        category: "listening",
        priority: "P0",
        route: "listening-daily",
        targetPage: "listening-practice",
        description: "提升听力理解，每日一听。",
        currentCapability: "可进入每日一听练习页。",
        futureCapability: "真实标准音播放、听力练习记录、与课程联动。",
        dependsOn: ["speech-capability"],
        linkedSystems: ["speech", "review"],
        isExistingInCode: true,
        isProductTarget: true,
        isPlaceholder: false,
        source: SOURCE,
      },
      {
        id: "grammar-training",
        title: "语法训练",
        codeStatus: "exists",
        productStatus: "exists",
        category: "grammar",
        priority: "P0",
        route: "grammar-training",
        targetPage: "grammar-training",
        description: "系统性强化语法。",
        currentCapability: "可进入语法训练页面。",
        futureCapability: "语法错题、语法复习队列、与课程联动。",
        dependsOn: [],
        linkedSystems: ["review", "mistakes"],
        isExistingInCode: true,
        isProductTarget: true,
        isPlaceholder: false,
        source: SOURCE,
      },
      {
        id: "error-book",
        title: "错题本",
        codeStatus: "exists",
        productStatus: "exists",
        category: "review",
        priority: "P0",
        route: "errorbook",
        targetPage: "errorbook",
        description: "记录练习与课程中的错题，支持复习。",
        currentCapability: "可进入错题本入口。",
        futureCapability: "真实错题写入、复习队列联动、弱点推荐来源。",
        dependsOn: ["mistake-store"],
        linkedSystems: ["mistakes", "review", "weakness"],
        isExistingInCode: true,
        isProductTarget: true,
        isPlaceholder: false,
        source: SOURCE,
      },
      /* 实际代码已有模块（趣味训练） */
      {
        id: "daily-challenge",
        title: "每日挑战",
        codeStatus: "exists",
        productStatus: "exists",
        category: "challenge",
        priority: "P1",
        route: "daily-challenge",
        targetPage: "daily-challenge",
        description: "每日一句场景挑战。",
        currentCapability: "可进入每日挑战入口。",
        futureCapability: "挑战记录、连续打卡、与 Growth 联动。",
        dependsOn: [],
        linkedSystems: ["growth", "review"],
        isExistingInCode: true,
        isProductTarget: true,
        isPlaceholder: false,
        source: SOURCE,
      },
      {
        id: "word-match",
        title: "单词消消乐",
        codeStatus: "exists",
        productStatus: "exists",
        category: "game",
        priority: "P1",
        route: "word-match",
        targetPage: "word-match",
        description: "用今天的核心词玩游戏巩固。",
        currentCapability: "可进入单词消消乐入口。",
        futureCapability: "词库联动、游戏记录、与单词训练联动。",
        dependsOn: ["vocabulary-store"],
        linkedSystems: ["vocabulary", "review"],
        isExistingInCode: true,
        isProductTarget: true,
        isPlaceholder: false,
        source: SOURCE,
      },
      {
        id: "expression-challenge",
        title: "表达闯关",
        codeStatus: "exists",
        productStatus: "exists",
        category: "speaking",
        priority: "P0",
        route: "expression-pass",
        targetPage: "expression-pass",
        description: "用英语表达各种情绪与场景。",
        currentCapability: "可进入表达闯关入口。",
        futureCapability: "真实语音评分、与口语闯关目标合并确认。",
        dependsOn: ["speech-capability"],
        linkedSystems: ["speech", "review", "weakness"],
        isExistingInCode: true,
        isProductTarget: true,
        isPlaceholder: false,
        source: SOURCE,
        note: "后续确认是否承载产品目标中的“口语闯关”。",
      },
      {
        id: "root-memory",
        title: "词根速记",
        codeStatus: "exists",
        productStatus: "exists",
        category: "vocabulary",
        priority: "P1",
        route: "root-learn",
        targetPage: "root-learn",
        description: "看一眼就忘不掉的词根记忆。",
        currentCapability: "可进入词根速记入口。",
        futureCapability: "词库联动、复习联动、练习记录联动。",
        dependsOn: ["vocabulary-store", "review-queue"],
        linkedSystems: ["vocabulary", "review", "mistakes"],
        isExistingInCode: true,
        isProductTarget: true,
        isPlaceholder: false,
        source: SOURCE,
        note: "已存在，后续需要完善内容、交互、记录与复习联动。",
      },
      {
        id: "quick-situation-speaking",
        title: "情境急说",
        codeStatus: "exists",
        productStatus: "exists",
        category: "speaking",
        priority: "P0",
        route: "situation-speak",
        targetPage: "situation-speak",
        description: "突发场景 10 秒开口。",
        currentCapability: "可进入情境急说入口。",
        futureCapability: "真实语音评分、与口语闯关目标合并确认。",
        dependsOn: ["speech-capability"],
        linkedSystems: ["speech", "review", "weakness"],
        isExistingInCode: true,
        isProductTarget: true,
        isPlaceholder: false,
        source: SOURCE,
        note: "后续确认是否承载产品目标中的“口语闯关”。",
      },
      {
        id: "accent-challenge",
        title: "口音挑战",
        codeStatus: "exists",
        productStatus: "exists",
        category: "pronunciation",
        priority: "P1",
        route: "accent-challenge",
        targetPage: "accent-challenge",
        description: "模仿英美澳三种口音。",
        currentCapability: "可进入口音挑战入口。",
        futureCapability: "真实语音评分、音素级反馈、与音标专项联动。",
        dependsOn: ["speech-capability"],
        linkedSystems: ["speech", "review"],
        isExistingInCode: true,
        isProductTarget: true,
        isPlaceholder: false,
        source: SOURCE,
      },
      /* 产品目标中未发现同名代码模块的功能 */
      {
        id: "speaking-checkpoint",
        title: "口语闯关",
        codeStatus: "no_same_name_module_found",
        possibleCarriers: ["expression-challenge", "quick-situation-speaking"],
        productStatus: "product_target_only",
        category: "speaking",
        priority: "P0",
        route: "",
        targetPage: "",
        description: "产品目标中的口语闯关，当前代码未发现同名模块。",
        currentCapability: "未发现同名模块；可能由“表达闯关 / 情境急说”承载。",
        futureCapability: "后续确认是否由现有模块承载；如果没有完整覆盖则新增或合并。",
        dependsOn: ["speech-capability"],
        linkedSystems: ["speech", "review", "weakness"],
        isExistingInCode: false,
        isProductTarget: true,
        isPlaceholder: true,
        source: SOURCE,
        note: "当前未发现同名模块；可能由现有近似模块承载；后续需要确认命名、入口与功能归属；若确认未覆盖，则作为待新增或待完善功能进入后续任务。",
      },
      {
        id: "word-memory",
        title: "单词记忆",
        codeStatus: "no_same_name_module_found",
        possibleCarriers: ["word-training"],
        productStatus: "product_target_only",
        category: "vocabulary",
        priority: "P0",
        route: "",
        targetPage: "",
        description: "产品目标中的单词记忆，当前代码未发现同名模块。",
        currentCapability: "未发现同名模块；可能由“单词训练”承载。",
        futureCapability: "后续确认是否由单词训练承载；如果没有完整覆盖则新增或合并。",
        dependsOn: ["vocabulary-store"],
        linkedSystems: ["vocabulary", "review", "mistakes"],
        isExistingInCode: false,
        isProductTarget: true,
        isPlaceholder: true,
        source: SOURCE,
        note: "当前未发现同名模块；可能由现有近似模块承载；后续需要确认命名、入口与功能归属；若确认未覆盖，则作为待新增或待完善功能进入后续任务。",
      },
      {
        id: "ai-weakness-recommendation",
        title: "AI 推荐 / 弱点推荐",
        codeStatus: "placeholder",
        possibleCarriers: [],
        productStatus: "product_target_only",
        category: "recommendation",
        priority: "P1",
        route: "",
        targetPage: "",
        description: "基于 Learning Decision / Weakness 的练习推荐占位。",
        currentCapability: "当前只做 mock recommendation placeholder。",
        futureCapability: "后续接 Learning Decision / Weakness 真实推荐。",
        dependsOn: ["learning-decision", "weakness-store"],
        linkedSystems: ["weakness", "review", "mistakes"],
        isExistingInCode: false,
        isProductTarget: true,
        isPlaceholder: true,
        source: SOURCE,
        note: "当前只做 mock recommendation placeholder，后续接 Learning Decision / Weakness。",
      },
    ];
  }

  /* ── Registry ── */
  function createPracticeModuleRegistry(modules) {
    var list = safeArray(modules).filter(isPlainObject);
    var registry = {};
    for (var i = 0; i < list.length; i++) {
      var m = list[i];
      var id = safeString(m.id, "");
      if (!id) continue;
      registry[id] = m;
    }
    return registry;
  }

  function getPracticeModuleById(registry, moduleId) {
    if (!isPlainObject(registry) || typeof moduleId !== "string") return null;
    return registry[moduleId] || null;
  }

  function getPracticeModulesByCategory(registry, category) {
    if (!isPlainObject(registry) || typeof category !== "string") return [];
    var result = [];
    var keys = Object.keys(registry);
    for (var i = 0; i < keys.length; i++) {
      var m = registry[keys[i]];
      if (m && m.category === category) result.push(m);
    }
    return result;
  }

  /* ── State ── */
  function getDefaultRecommendation() {
    return {
      status: "placeholder",
      source: "mock_weakness_recommendation",
      title: "今日推荐练习",
      reason: "根据课程表现，建议先练习发音和听力。",
      moduleIds: ["phonetics", "listening-training"],
    };
  }

  function getDefaultWeaknessPlaceholder() {
    return {
      status: "mock",
      focusAreas: ["pronunciation", "listening"],
    };
  }

  function getDefaultReviewLinks() {
    return {
      vocabulary: "placeholder",
      mistakes: "placeholder",
      reviewQueue: "placeholder",
    };
  }

  function getDefaultPracticeModuleFrameworkState() {
    var modules = getDefaultPracticeModules();
    return {
      stateType: STATE_TYPE,
      version: PRACTICE_FRAMEWORK_VERSION,
      userId: DEFAULT_USER_ID,
      modules: modules,
      registry: createPracticeModuleRegistry(modules),
      today: {
        completedPracticeCount: 0,
        practiceMinutes: 0,
        mockXp: 0,
        weaknessFocusCount: 0,
      },
      recommendation: getDefaultRecommendation(),
      recentActivities: [],
      weaknessPlaceholder: getDefaultWeaknessPlaceholder(),
      reviewLinks: getDefaultReviewLinks(),
      lastUpdatedAt: nowISO(),
    };
  }

  function createPracticeModuleFrameworkState(initialData) {
    var base = getDefaultPracticeModuleFrameworkState();
    if (!isPlainObject(initialData)) return base;
    if (Array.isArray(initialData.modules) && initialData.modules.length > 0) {
      base.modules = initialData.modules.slice();
      base.registry = createPracticeModuleRegistry(base.modules);
    }
    if (isPlainObject(initialData.today)) {
      base.today = {
        completedPracticeCount: safeNumber(initialData.today.completedPracticeCount, 0),
        practiceMinutes: safeNumber(initialData.today.practiceMinutes, 0),
        mockXp: safeNumber(initialData.today.mockXp, 0),
        weaknessFocusCount: safeNumber(initialData.today.weaknessFocusCount, 0),
      };
    }
    if (isPlainObject(initialData.recommendation)) {
      base.recommendation = {
        status: safeString(initialData.recommendation.status, "placeholder"),
        source: safeString(initialData.recommendation.source, "mock_weakness_recommendation"),
        title: safeString(initialData.recommendation.title, "今日推荐练习"),
        reason: safeString(initialData.recommendation.reason, ""),
        moduleIds: safeArray(initialData.recommendation.moduleIds),
      };
    }
    if (Array.isArray(initialData.recentActivities)) {
      base.recentActivities = initialData.recentActivities.slice();
    }
    base.lastUpdatedAt = nowISO();
    return base;
  }

  /* ── Validators ── */
  function validatePracticeModule(module) {
    if (!isPlainObject(module)) return false;
    if (typeof module.id !== "string" || module.id === "") return false;
    if (typeof module.title !== "string" || module.title === "") return false;
    if (typeof module.category !== "string" || module.category === "") return false;
    if (typeof module.source !== "string" || module.source === "") return false;
    return true;
  }

  function validatePracticeModuleRegistry(registry) {
    if (!isPlainObject(registry)) return false;
    var keys = Object.keys(registry);
    if (keys.length === 0) return false;
    for (var i = 0; i < keys.length; i++) {
      if (!validatePracticeModule(registry[keys[i]])) return false;
    }
    return true;
  }

  function validatePracticeFrameworkState(state) {
    if (!isPlainObject(state)) return false;
    if (state.stateType !== STATE_TYPE) return false;
    if (!Array.isArray(state.modules) || state.modules.length === 0) return false;
    if (!isPlainObject(state.registry)) return false;
    if (!isPlainObject(state.today)) return false;
    if (!isPlainObject(state.recommendation)) return false;
    if (!isPlainObject(state.weaknessPlaceholder)) return false;
    if (!isPlainObject(state.reviewLinks)) return false;
    return validatePracticeModuleRegistry(state.registry);
  }

  /* ── Summary / Recommendation ── */
  function getPracticeModuleSummary(state) {
    if (!isPlainObject(state)) return { totalModules: 0, existingInCode: 0, productTargetOnly: 0, placeholder: 0 };
    var modules = Array.isArray(state.modules) ? state.modules : [];
    var existingInCode = 0;
    var productTargetOnly = 0;
    var placeholder = 0;
    for (var i = 0; i < modules.length; i++) {
      if (modules[i] && modules[i].isExistingInCode) existingInCode++;
      if (modules[i] && modules[i].isProductTarget && !modules[i].isExistingInCode) productTargetOnly++;
      if (modules[i] && modules[i].isPlaceholder) placeholder++;
    }
    return {
      totalModules: modules.length,
      existingInCode: existingInCode,
      productTargetOnly: productTargetOnly,
      placeholder: placeholder,
    };
  }

  function getRecommendedPracticeModules(state, context) {
    if (!isPlainObject(state)) return [];
    var recommendation = isPlainObject(state.recommendation) ? state.recommendation : getDefaultRecommendation();
    var moduleIds = safeArray(recommendation.moduleIds);
    var registry = isPlainObject(state.registry) ? state.registry : {};
    var result = [];
    for (var i = 0; i < moduleIds.length; i++) {
      var m = registry[moduleIds[i]];
      if (m) result.push(m);
    }
    /* 如果 context 中有 averageSpeechScore 低于阈值，补充发音模块 */
    if (isPlainObject(context) && typeof context.averageSpeechScore === "number" && context.averageSpeechScore < 80) {
      var phonetics = registry["phonetics"];
      if (phonetics && result.indexOf(phonetics) === -1) result.push(phonetics);
    }
    return result;
  }

  function createPracticeRecommendationPlaceholder(context) {
    var base = getDefaultRecommendation();
    if (isPlainObject(context)) {
      if (typeof context.currentLessonId === "string" && context.currentLessonId) {
        base.reason = "根据最近课程 " + context.currentLessonId + "，建议先练习发音和听力。";
      }
      if (typeof context.averageSpeechScore === "number" && context.averageSpeechScore < 80) {
        base.moduleIds = ["phonetics", "listening-training"];
        base.reason = "检测到语音平均分较低，建议先强化音标和听力。";
      }
    }
    return base;
  }

  /* ── Activity Record ── */
  function createPracticeActivityRecord(input) {
    if (!isPlainObject(input)) input = {};
    return {
      recordType: "practice_activity_record",
      activityId: "activity-" + Date.now() + "-" + Math.floor(Math.random() * 1000),
      moduleId: safeString(input.moduleId, "unknown"),
      moduleTitle: safeString(input.moduleTitle, ""),
      category: safeString(input.category, ""),
      status: safeString(input.status, "mock_completed"),
      score: typeof input.score === "number" ? input.score : null,
      mockXp: safeNumber(input.mockXp, 10),
      durationSeconds: safeNumber(input.durationSeconds, 0),
      createdAt: nowISO(),
      source: SOURCE,
    };
  }

  function applyPracticeActivityToState(options) {
    if (!isPlainObject(options)) return null;
    var state = options.state;
    var activityRecord = options.activityRecord;
    if (!isPlainObject(state) || !isPlainObject(activityRecord)) return state;
    if (!isPlainObject(state.today)) state.today = {};
    state.today.completedPracticeCount = safeNumber(state.today.completedPracticeCount, 0) + 1;
    state.today.mockXp = safeNumber(state.today.mockXp, 0) + safeNumber(activityRecord.mockXp, 0);
    if (typeof activityRecord.durationSeconds === "number" && activityRecord.durationSeconds > 0) {
      state.today.practiceMinutes = safeNumber(state.today.practiceMinutes, 0) + Math.round(activityRecord.durationSeconds / 60);
    }
    if (!Array.isArray(state.recentActivities)) state.recentActivities = [];
    state.recentActivities.unshift(activityRecord);
    if (state.recentActivities.length > 20) state.recentActivities = state.recentActivities.slice(0, 20);
    state.lastUpdatedAt = nowISO();
    return state;
  }

  /* ── Weakness / Review Links ── */
  function getPracticeWeaknessPlaceholder(state) {
    if (!isPlainObject(state) || !isPlainObject(state.weaknessPlaceholder)) {
      return getDefaultWeaknessPlaceholder();
    }
    return state.weaknessPlaceholder;
  }

  function getPracticeReviewLinks(state) {
    if (!isPlainObject(state) || !isPlainObject(state.reviewLinks)) {
      return getDefaultReviewLinks();
    }
    return state.reviewLinks;
  }

  /* ── 全局 memory state（类似 HomeLearningState）── */
  var _currentFrameworkState = null;

  function getCurrentPracticeModuleFrameworkState() {
    if (_currentFrameworkState === null) {
      _currentFrameworkState = getDefaultPracticeModuleFrameworkState();
    }
    return _currentFrameworkState;
  }

  function updatePracticeModuleFrameworkState(partial) {
    var current = getCurrentPracticeModuleFrameworkState();
    if (!isPlainObject(partial)) return current;
    if (Array.isArray(partial.modules) && partial.modules.length > 0) {
      current.modules = partial.modules.slice();
      current.registry = createPracticeModuleRegistry(current.modules);
    }
    if (isPlainObject(partial.today)) {
      current.today = {
        completedPracticeCount: safeNumber(partial.today.completedPracticeCount, current.today.completedPracticeCount),
        practiceMinutes: safeNumber(partial.today.practiceMinutes, current.today.practiceMinutes),
        mockXp: safeNumber(partial.today.mockXp, current.today.mockXp),
        weaknessFocusCount: safeNumber(partial.today.weaknessFocusCount, current.today.weaknessFocusCount),
      };
    }
    if (isPlainObject(partial.recommendation)) {
      current.recommendation = {
        status: safeString(partial.recommendation.status, current.recommendation.status),
        source: safeString(partial.recommendation.source, current.recommendation.source),
        title: safeString(partial.recommendation.title, current.recommendation.title),
        reason: safeString(partial.recommendation.reason, current.recommendation.reason),
        moduleIds: safeArray(partial.recommendation.moduleIds),
      };
    }
    if (Array.isArray(partial.recentActivities)) {
      current.recentActivities = partial.recentActivities.slice();
    }
    if (isPlainObject(partial.weaknessPlaceholder)) {
      current.weaknessPlaceholder = {
        status: safeString(partial.weaknessPlaceholder.status, "mock"),
        focusAreas: safeArray(partial.weaknessPlaceholder.focusAreas),
      };
    }
    if (isPlainObject(partial.reviewLinks)) {
      current.reviewLinks = {
        vocabulary: safeString(partial.reviewLinks.vocabulary, "placeholder"),
        mistakes: safeString(partial.reviewLinks.mistakes, "placeholder"),
        reviewQueue: safeString(partial.reviewLinks.reviewQueue, "placeholder"),
      };
    }
    current.lastUpdatedAt = nowISO();
    return current;
  }

  function resetPracticeModuleFrameworkState() {
    _currentFrameworkState = getDefaultPracticeModuleFrameworkState();
    return _currentFrameworkState;
  }

  /* ── Render ──
   * 纯 DOM 操作，不访问本地存储 / 网络 / 麦克风
   * 只在练习页顶部插入轻量 framework 摘要区域，不重做练习页结构
   */
  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text != null) node.textContent = text;
    return node;
  }

  function renderPracticeModuleFramework(container, state) {
    if (!container) return null;
    var s = isPlainObject(state) ? state : getCurrentPracticeModuleFrameworkState();
    var summary = getPracticeModuleSummary(s);
    var recommendation = isPlainObject(s.recommendation) ? s.recommendation : getDefaultRecommendation();
    var weakness = getPracticeWeaknessPlaceholder(s);
    var reviewLinks = getPracticeReviewLinks(s);
    var today = isPlainObject(s.today) ? s.today : {};

    var root = el("div", "practice-framework");

    /* 今日推荐练习 */
    var recDiv = el("div", "practice-framework__recommendation");
    recDiv.appendChild(el("div", "practice-framework__title", recommendation.title || "今日推荐练习"));
    recDiv.appendChild(el("div", "practice-framework__hint", recommendation.reason || ""));
    var recBadge = el("span", "practice-framework__badge", "mock");
    recDiv.appendChild(recBadge);
    root.appendChild(recDiv);

    /* 今日练习状态 */
    var todayDiv = el("div", "practice-framework__card");
    todayDiv.appendChild(el("div", "practice-framework__title", "今日练习状态"));
    todayDiv.appendChild(el("div", "practice-framework__meta",
      "完成：" + safeNumber(today.completedPracticeCount, 0) + " 个 | " +
      "时长：" + safeNumber(today.practiceMinutes, 0) + " 分钟 | " +
      "mock XP：" + safeNumber(today.mockXp, 0)));
    root.appendChild(todayDiv);

    /* 模块数量 */
    var modulesDiv = el("div", "practice-framework__card");
    modulesDiv.appendChild(el("div", "practice-framework__title", "练习模块"));
    modulesDiv.appendChild(el("div", "practice-framework__meta",
      "共 " + safeNumber(summary.totalModules, 0) + " 个模块 | " +
      "已存在 " + safeNumber(summary.existingInCode, 0) + " | " +
      "产品目标 " + safeNumber(summary.productTargetOnly, 0)));
    root.appendChild(modulesDiv);

    /* 弱点占位 */
    var weaknessDiv = el("div", "practice-framework__card");
    weaknessDiv.appendChild(el("div", "practice-framework__title", "弱点占位"));
    var focusAreas = Array.isArray(weakness.focusAreas) ? weakness.focusAreas : [];
    weaknessDiv.appendChild(el("div", "practice-framework__hint",
      "状态：" + safeString(weakness.status, "mock") + " | 关注：" + (focusAreas.join("、") || "无")));
    root.appendChild(weaknessDiv);

    /* 复习联动占位 */
    var linksDiv = el("div", "practice-framework__card practice-framework__links");
    linksDiv.appendChild(el("div", "practice-framework__title", "复习联动占位"));
    linksDiv.appendChild(el("div", "practice-framework__hint",
      "词库：" + safeString(reviewLinks.vocabulary, "placeholder") + " | " +
      "错题：" + safeString(reviewLinks.mistakes, "placeholder") + " | " +
      "复习队列：" + safeString(reviewLinks.reviewQueue, "placeholder")));
    root.appendChild(linksDiv);

    root.appendChild(el("div", "practice-framework__meta",
      "更新时间：" + safeString(s.lastUpdatedAt, "")));

    container.appendChild(root);
    return root;
  }

  var api = {
    PRACTICE_FRAMEWORK_VERSION: PRACTICE_FRAMEWORK_VERSION,
    STATE_TYPE: STATE_TYPE,
    DEFAULT_USER_ID: DEFAULT_USER_ID,
    SOURCE: SOURCE,
    getDefaultPracticeModules: getDefaultPracticeModules,
    createPracticeModuleFrameworkState: createPracticeModuleFrameworkState,
    getDefaultPracticeModuleFrameworkState: getDefaultPracticeModuleFrameworkState,
    createPracticeModuleRegistry: createPracticeModuleRegistry,
    getPracticeModuleById: getPracticeModuleById,
    getPracticeModulesByCategory: getPracticeModulesByCategory,
    getPracticeModuleSummary: getPracticeModuleSummary,
    getRecommendedPracticeModules: getRecommendedPracticeModules,
    createPracticeRecommendationPlaceholder: createPracticeRecommendationPlaceholder,
    createPracticeActivityRecord: createPracticeActivityRecord,
    applyPracticeActivityToState: applyPracticeActivityToState,
    getPracticeWeaknessPlaceholder: getPracticeWeaknessPlaceholder,
    getPracticeReviewLinks: getPracticeReviewLinks,
    validatePracticeModule: validatePracticeModule,
    validatePracticeModuleRegistry: validatePracticeModuleRegistry,
    validatePracticeFrameworkState: validatePracticeFrameworkState,
    renderPracticeModuleFramework: renderPracticeModuleFramework,
    updatePracticeModuleFrameworkState: updatePracticeModuleFrameworkState,
    getCurrentPracticeModuleFrameworkState: getCurrentPracticeModuleFrameworkState,
    resetPracticeModuleFrameworkState: resetPracticeModuleFrameworkState,
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }

  if (typeof window !== "undefined") {
    window.PracticeModuleFramework = api;
  }
})();
