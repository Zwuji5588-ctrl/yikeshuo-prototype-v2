(function () {
  "use strict";

  /* ── Content Style & Schema Standard v1 ──
   * Draft Standard / Reviewable Schema for course / reading / vocabulary / practice / feedback content.
   * This standard is a draft baseline and must be validated by Small Content Seed v1 before any bulk Content Expansion v1.
   * contentExpansionEnabled=false by default, bulkGenerationEnabled=false by default.
   * Mounted at window.ContentStyleSchemaStandard.
   */

  var VERSION = "1.0.0";
  var STATE_TYPE = "content_style_schema_standard";
  var SOURCE = "content_style_schema_standard_v1";
  var STATUS = "standard_draft";

  var SUPPORTED_CONTENT_TYPES = [
    "course_lesson",
    "reading_article",
    "vocabulary_item",
    "practice_item",
    "feedback_copy",
    "phonics_item",
    "pronunciation_item",
    "review_item",
  ];

  var SUPPORTED_LEVELS = ["A0", "A1", "A2", "B1", "B2"];

  var SUPPORTED_SKILLS = [
    "listening",
    "speaking",
    "pronunciation",
    "vocabulary",
    "grammar",
    "reading",
    "review",
    "fluency",
  ];

  var LINKED_SYSTEMS = [
    "course_content",
    "reading_module_framework",
    "practice_module_framework",
    "vocabulary_review_framework",
    "profile_growth_summary",
    "user_data_binding",
  ];

  var LOOP_STAGES = ["听懂", "模仿", "表达", "反馈", "应用"];

  /* ── default config ── */
  function getDefaultContentStyleConfig() {
    return {
      version: VERSION,
      stateType: STATE_TYPE,
      status: STATUS,
      contentExpansionEnabled: false,
      bulkGenerationEnabled: false,
      localStorageEnabled: false,
      indexedDBEnabled: false,
      realBackendEnabled: false,
      realApiEnabled: false,
      realAiEnabled: false,
      supportedContentTypes: SUPPORTED_CONTENT_TYPES.slice(),
      supportedLevels: SUPPORTED_LEVELS.slice(),
      supportedSkills: SUPPORTED_SKILLS.slice(),
      productName: "陪伴式英语成长 App",
      targetUser: "国内零基础到 B2",
      examOriented: false,
      loopStages: LOOP_STAGES.slice(),
      source: SOURCE,
    };
  }

  function getSupportedContentTypes() {
    return SUPPORTED_CONTENT_TYPES.slice();
  }

  function getSupportedLearningLevels() {
    return SUPPORTED_LEVELS.slice();
  }

  function getSupportedSkillTypes() {
    return SUPPORTED_SKILLS.slice();
  }

  /* ── tone guide ── */
  function getDefaultToneGuide() {
    return {
      id: "tone-guide-default-v1",
      name: "default-tone-guide",
      audience: "国内零基础到 B2",
      productName: "陪伴式英语成长 App",
      examOriented: false,
      principles: [
        "中文解释要短、清楚、鼓励型",
        "英文句子要自然、可说出口",
        "不要过度学术化",
        "不要考试培训口吻",
        "不要堆太多语法术语",
        "不要自由对话型高消耗 AI 内容",
      ],
      zhExplanationStyle: "短、清楚、鼓励型",
      enSentenceStyle: "自然、可说出口",
      avoid: ["过度学术化", "考试培训口吻", "堆砌语法术语", "高消耗自由对话"],
      loopStages: LOOP_STAGES.slice(),
    };
  }

  /* ── difficulty guide ── */
  function getDefaultDifficultyGuide() {
    return {
      id: "difficulty-guide-default-v1",
      name: "default-difficulty-guide",
      levels: SUPPORTED_LEVELS.slice(),
      levelDescriptors: {
        A0: "完全零基础，认识字母与少量高频词",
        A1: "能听懂并说出少量日常短句",
        A2: "能完成简单日常交流短对话",
        B1: "能就熟悉话题表达观点",
        B2: "能就较复杂话题较流利表达",
      },
      rules: [
        "每个内容都要服务听懂→模仿→表达→反馈→应用的闭环",
        "每个内容都要能被验证难度",
        "每个内容都要能映射到练习、复习、错题或成长摘要",
        "难度只能落在 A0 到 B2 区间",
      ],
      mappingTargets: ["practice", "review", "mistake", "growth_summary"],
    };
  }

  /* ── schemas ── */
  function getCourseContentSchema() {
    return {
      type: "course_lesson",
      requiredFields: [
        "id",
        "title",
        "level",
        "scenario",
        "targetSkill",
        "objective",
        "steps",
        "keySentences",
        "vocabularyRefs",
        "practiceRefs",
        "feedbackRules",
        "estimatedMinutes",
        "styleCompliance",
      ],
      fieldTypes: {
        id: "string",
        title: "string",
        level: "string",
        scenario: "string",
        targetSkill: "string",
        objective: "string",
        steps: "array",
        keySentences: "array",
        vocabularyRefs: "array",
        practiceRefs: "array",
        feedbackRules: "array",
        estimatedMinutes: "number",
        styleCompliance: "object",
      },
    };
  }

  function getReadingContentSchema() {
    return {
      type: "reading_article",
      requiredFields: [
        "id",
        "title",
        "level",
        "topic",
        "wordCountRange",
        "text",
        "keyVocabulary",
        "comprehensionChecks",
        "speakingPrompt",
        "styleCompliance",
      ],
      fieldTypes: {
        id: "string",
        title: "string",
        level: "string",
        topic: "string",
        wordCountRange: "string",
        text: "string",
        keyVocabulary: "array",
        comprehensionChecks: "array",
        speakingPrompt: "string",
        styleCompliance: "object",
      },
    };
  }

  function getVocabularyItemSchema() {
    return {
      type: "vocabulary_item",
      requiredFields: [
        "id",
        "word",
        "level",
        "meaningZh",
        "example",
        "exampleZh",
        "pronunciationHint",
        "usageNote",
        "sourceType",
        "reviewTags",
        "styleCompliance",
      ],
      fieldTypes: {
        id: "string",
        word: "string",
        level: "string",
        meaningZh: "string",
        example: "string",
        exampleZh: "string",
        pronunciationHint: "string",
        usageNote: "string",
        sourceType: "string",
        reviewTags: "array",
        styleCompliance: "object",
      },
    };
  }

  function getPracticeItemSchema() {
    return {
      type: "practice_item",
      requiredFields: [
        "id",
        "type",
        "level",
        "skill",
        "prompt",
        "options",
        "answer",
        "explanation",
        "feedback",
        "linkedContentType",
        "linkedContentId",
        "styleCompliance",
      ],
      fieldTypes: {
        id: "string",
        type: "string",
        level: "string",
        skill: "string",
        prompt: "string",
        options: "array",
        answer: "string",
        explanation: "string",
        feedback: "string",
        linkedContentType: "string",
        linkedContentId: "string",
        styleCompliance: "object",
      },
    };
  }

  function getFeedbackCopySchema() {
    return {
      type: "feedback_copy",
      requiredFields: [
        "id",
        "feedbackType",
        "tone",
        "trigger",
        "message",
        "nextAction",
        "avoidWords",
        "styleCompliance",
      ],
      fieldTypes: {
        id: "string",
        feedbackType: "string",
        tone: "string",
        trigger: "string",
        message: "string",
        nextAction: "string",
        avoidWords: "array",
        styleCompliance: "object",
      },
    };
  }

  /* ── helpers ── */
  function isString(v) {
    return typeof v === "string" && v.length > 0;
  }
  function isNonEmptyArray(v) {
    return Array.isArray(v) && v.length > 0;
  }
  function isObject(v) {
    return v !== null && typeof v === "object" && !Array.isArray(v);
  }
  function styleComplianceOk(v) {
    return isObject(v);
  }

  /* ── sample builders ── */
  function defaultStyleCompliance() {
    return {
      toneGuide: "default-tone-guide",
      difficultyGuide: "default-difficulty-guide",
      examOriented: false,
      zhStyle: "短、清楚、鼓励型",
      enStyle: "自然、可说出口",
    };
  }

  function createCourseContentSample(input) {
    var base = {
      id: "course-sample-default",
      title: "打招呼：第一次见面",
      level: "A0",
      scenario: "和新朋友第一次见面",
      targetSkill: "speaking",
      objective: "能用一句话打招呼并回应对方",
      steps: [
        "听一句打招呼",
        "模仿跟读",
        "自己说出来",
        "得到反馈",
        "应用到新场景",
      ],
      keySentences: ["Hi, I'm Li. Nice to meet you."],
      vocabularyRefs: ["v-Hello", "v-NiceToMeetYou"],
      practiceRefs: ["p-greeting-choice-1"],
      feedbackRules: ["鼓励先开口，不纠细节"],
      estimatedMinutes: 6,
      styleCompliance: defaultStyleCompliance(),
    };
    if (isObject(input)) {
      Object.keys(input).forEach(function (k) {
        base[k] = input[k];
      });
    }
    return base;
  }

  function createReadingContentSample(input) {
    var base = {
      id: "reading-sample-default",
      title: "早安日常",
      level: "A1",
      topic: "daily-morning",
      wordCountRange: "40-60",
      text: "Every morning, I get up at seven. I say hi to my mom. I eat an apple. Then I go out.",
      keyVocabulary: ["get up", "morning", "apple"],
      comprehensionChecks: [
        { q: "What time does she get up?", a: "Seven." },
      ],
      speakingPrompt: "说一说你今早做了什么。",
      styleCompliance: defaultStyleCompliance(),
    };
    if (isObject(input)) {
      Object.keys(input).forEach(function (k) {
        base[k] = input[k];
      });
    }
    return base;
  }

  function createVocabularyItemSample(input) {
    var base = {
      id: "vocab-sample-default",
      word: "morning",
      level: "A0",
      meaningZh: "早上",
      example: "Good morning.",
      exampleZh: "早上好。",
      pronunciationHint: "/ˈmɔːrnɪŋ/",
      usageNote: "打招呼常用，搭配 good/morning",
      sourceType: "course_lesson",
      reviewTags: ["greeting", "daily"],
      styleCompliance: defaultStyleCompliance(),
    };
    if (isObject(input)) {
      Object.keys(input).forEach(function (k) {
        base[k] = input[k];
      });
    }
    return base;
  }

  function createPracticeItemSample(input) {
    var base = {
      id: "practice-sample-default",
      type: "choice",
      level: "A0",
      skill: "speaking",
      prompt: "对方说 Good morning，你怎么回应？",
      options: ["Good morning.", "Good night.", "Goodbye.", "Sorry."],
      answer: "Good morning.",
      explanation: "早上见面互说 Good morning。",
      feedback: "鼓励开口，回应自然即可。",
      linkedContentType: "course_lesson",
      linkedContentId: "course-sample-default",
      styleCompliance: defaultStyleCompliance(),
    };
    if (isObject(input)) {
      Object.keys(input).forEach(function (k) {
        base[k] = input[k];
      });
    }
    return base;
  }

  function createFeedbackCopySample(input) {
    var base = {
      id: "feedback-sample-default",
      feedbackType: "encourage",
      tone: "鼓励型",
      trigger: "用户第一次开口完成跟读",
      message: "你开口了，这已经是最大的进步。",
      nextAction: "再试一次，说得自然一点。",
      avoidWords: ["错误", "不及格", "太差"],
      styleCompliance: defaultStyleCompliance(),
    };
    if (isObject(input)) {
      Object.keys(input).forEach(function (k) {
        base[k] = input[k];
      });
    }
    return base;
  }

  /* ── default samples (within limits) ── */
  function getDefaultSamples() {
    return {
      courses: [
        createCourseContentSample({
          id: "course-greeting-a0",
          title: "打招呼：第一次见面",
          scenario: "和新朋友第一次见面",
          keySentences: ["Hi, I'm Li. Nice to meet you."],
        }),
        createCourseContentSample({
          id: "course-coffee-a1",
          title: "点咖啡：简单一句",
          level: "A1",
          scenario: "在咖啡店点单",
          targetSkill: "speaking",
          objective: "能点一杯自己想喝的咖啡",
          steps: ["听店员问", "说出要的咖啡", "得到反馈", "应用到早餐场景"],
          keySentences: ["A coffee, please."],
          vocabularyRefs: ["v-coffee", "v-please"],
          practiceRefs: ["p-coffee-choice-1"],
          feedbackRules: ["鼓励直接说出需求"],
          estimatedMinutes: 5,
        }),
      ],
      readings: [
        createReadingContentSample({ id: "reading-morning-a1" }),
        createReadingContentSample({
          id: "reading-evening-a2",
          title: "夜晚收尾",
          level: "A2",
          topic: "daily-evening",
          wordCountRange: "60-90",
          text: "At night, I read a little. I turn off the light. I say good night to my mom.",
          keyVocabulary: ["at night", "turn off", "good night"],
          comprehensionChecks: [
            { q: "What does she do at night?", a: "Reads a little." },
          ],
          speakingPrompt: "说一说你睡前常做的一件事。",
        }),
      ],
      vocabulary: [
        createVocabularyItemSample({ id: "vocab-morning", word: "morning", meaningZh: "早上", example: "Good morning.", exampleZh: "早上好。" }),
        createVocabularyItemSample({ id: "vocab-coffee", word: "coffee", level: "A1", meaningZh: "咖啡", example: "A coffee, please.", exampleZh: "请给我一杯咖啡。", sourceType: "course_lesson", reviewTags: ["food", "order"] }),
        createVocabularyItemSample({ id: "vocab-please", word: "please", level: "A0", meaningZh: "请", example: "A coffee, please.", exampleZh: "请来一杯咖啡。", sourceType: "course_lesson", reviewTags: ["polite"] }),
        createVocabularyItemSample({ id: "vocab-evening", word: "evening", level: "A1", meaningZh: "傍晚", example: "Good evening.", exampleZh: "晚上好。", sourceType: "reading_article", reviewTags: ["greeting"] }),
        createVocabularyItemSample({ id: "vocab-night", word: "night", level: "A1", meaningZh: "夜晚", example: "Good night.", exampleZh: "晚安。", sourceType: "reading_article", reviewTags: ["greeting"] }),
        createVocabularyItemSample({ id: "vocab-apple", word: "apple", level: "A0", meaningZh: "苹果", example: "I eat an apple.", exampleZh: "我吃一个苹果。", sourceType: "reading_article", reviewTags: ["food"] }),
        createVocabularyItemSample({ id: "vocab-light", word: "light", level: "A2", meaningZh: "灯", example: "Turn off the light.", exampleZh: "把灯关掉。", sourceType: "reading_article", reviewTags: ["home"] }),
        createVocabularyItemSample({ id: "vocab-meet", word: "meet", level: "A1", meaningZh: "遇见", example: "Nice to meet you.", exampleZh: "很高兴认识你。", sourceType: "course_lesson", reviewTags: ["greeting"] }),
      ],
      practice: [
        createPracticeItemSample({ id: "p-greeting-choice-1", prompt: "对方说 Good morning，你怎么回应？", options: ["Good morning.", "Good night.", "Goodbye.", "Sorry."], answer: "Good morning.", linkedContentId: "course-greeting-a0" }),
        createPracticeItemSample({ id: "p-greeting-choice-2", type: "choice", level: "A1", skill: "listening", prompt: "听到 Nice to meet you，选最自然的回应。", options: ["Nice to meet you, too.", "I'm fine.", "Goodbye.", "Sorry."], answer: "Nice to meet you, too.", explanation: "对方表达认识你很高兴，回应 too 表示同样。", feedback: "回应自然，鼓励继续。", linkedContentId: "course-greeting-a0" }),
        createPracticeItemSample({ id: "p-coffee-choice-1", type: "choice", level: "A1", skill: "speaking", prompt: "在咖啡店想点一杯咖啡，怎么说？", options: ["A coffee, please.", "Coffee good.", "Me coffee.", "Give coffee."], answer: "A coffee, please.", explanation: "加 please 更礼貌自然。", feedback: "鼓励加 please。", linkedContentId: "course-coffee-a1" }),
        createPracticeItemSample({ id: "p-morning-fill-1", type: "fill", level: "A0", skill: "vocabulary", prompt: "Good _____. (早上)", options: ["morning", "night", "evening", "bye"], answer: "morning", explanation: "早上见面说 Good morning。", feedback: "记住 morning 是早上。", linkedContentId: "course-greeting-a0" }),
        createPracticeItemSample({ id: "p-night-choice-1", type: "choice", level: "A1", skill: "reading", prompt: "睡前互道什么？", options: ["Good night.", "Good morning.", "Goodbye.", "Sorry."], answer: "Good night.", explanation: "晚安说 Good night。", feedback: "鼓励记住睡前用语。", linkedContentId: "reading-morning-a1", linkedContentType: "reading_article" }),
        createPracticeItemSample({ id: "p-light-fill-1", type: "fill", level: "A2", skill: "grammar", prompt: "Turn _____ the light. (关)", options: ["off", "on", "in", "at"], answer: "off", explanation: "turn off 表示关掉。", feedback: "鼓励记住 turn off。", linkedContentId: "reading-evening-a2", linkedContentType: "reading_article" }),
      ],
      feedback: [
        createFeedbackCopySample({ id: "fb-encourage-1", trigger: "用户第一次开口完成跟读", message: "你开口了，这已经是最大的进步。", nextAction: "再试一次，说得自然一点。" }),
        createFeedbackCopySample({ id: "fb-encourage-2", feedbackType: "encourage", tone: "鼓励型", trigger: "用户答错但愿意再试", message: "没关系，再来一次很正常。", nextAction: "听一遍范例再说。", avoidWords: ["错误", "不及格"] }),
        createFeedbackCopySample({ id: "fb-correct-1", feedbackType: "correct", tone: "温和型", trigger: "用户发音被识别为不准确", message: "再慢一点说一遍会更清楚。", nextAction: "试着放慢半拍。", avoidWords: ["太差", "不及格"] }),
        createFeedbackCopySample({ id: "fb-praise-1", feedbackType: "praise", tone: "鼓励型", trigger: "用户连续答对两题", message: "稳了，节奏很自然。", nextAction: "挑战一句更长一点的。", avoidWords: ["满分", "天才"] }),
        createFeedbackCopySample({ id: "fb-review-1", feedbackType: "review", tone: "陪伴型", trigger: "进入复习环节", message: "这些词你之前见过，再来一遍会更熟。", nextAction: "从 morning 开始。", avoidWords: ["考试", "测验"] }),
        createFeedbackCopySample({ id: "fb-stuck-1", feedbackType: "stuck", tone: "陪伴型", trigger: "用户连续两次没完成", message: "先休息一下也行，明天再来一句。", nextAction: "明天从最简单的一句开始。", avoidWords: ["放弃", "差"] }),
      ],
    };
  }

  /* ── state ── */
  function createContentStyleState(initialData) {
    var samples = getDefaultSamples();
    var state = {
      stateType: STATE_TYPE,
      version: VERSION,
      status: STATUS,
      contentExpansionEnabled: false,
      bulkGenerationEnabled: false,
      supportedContentTypes: SUPPORTED_CONTENT_TYPES.slice(),
      supportedLevels: SUPPORTED_LEVELS.slice(),
      supportedSkills: SUPPORTED_SKILLS.slice(),
      toneGuide: getDefaultToneGuide(),
      difficultyGuide: getDefaultDifficultyGuide(),
      schemas: [
        getCourseContentSchema(),
        getReadingContentSchema(),
        getVocabularyItemSchema(),
        getPracticeItemSchema(),
        getFeedbackCopySchema(),
      ],
      styleRules: [],
      qualityChecklists: [],
      samples: samples,
      linkedSystems: LINKED_SYSTEMS.slice(),
      summary: {
        totalSchemas: 5,
        totalRules: 0,
        totalChecklists: 0,
        totalSamples:
          samples.courses.length +
          samples.readings.length +
          samples.vocabulary.length +
          samples.practice.length +
          samples.feedback.length,
        contentExpansionEnabled: false,
        bulkGenerationEnabled: false,
      },
      source: SOURCE,
      lastUpdatedAt: new Date().toISOString(),
    };
    if (isObject(initialData)) {
      Object.keys(initialData).forEach(function (k) {
        state[k] = initialData[k];
      });
    }
    return state;
  }

  function createContentStyleRule(input) {
    var rule = {
      id: "rule-default",
      name: "default-rule",
      scope: "course_lesson",
      description: "默认内容风格规则",
      severity: "must",
      enabled: true,
    };
    if (isObject(input)) {
      Object.keys(input).forEach(function (k) {
        rule[k] = input[k];
      });
    }
    return rule;
  }

  function createContentSchemaRecord(input) {
    var record = {
      id: "schema-record-default",
      contentType: "course_lesson",
      version: VERSION,
      status: "standard_draft",
      fields: [],
    };
    if (isObject(input)) {
      Object.keys(input).forEach(function (k) {
        record[k] = input[k];
      });
    }
    return record;
  }

  function createContentQualityChecklist(input) {
    var checklist = {
      id: "checklist-default",
      name: "default-quality-checklist",
      contentType: "course_lesson",
      items: [
        "中文解释短、清楚、鼓励型",
        "英文句子自然、可说出口",
        "难度落在 A0-B2",
        "可映射到练习或复习",
        "服务听懂→模仿→表达→反馈→应用闭环",
      ],
      enabled: true,
    };
    if (isObject(input)) {
      Object.keys(input).forEach(function (k) {
        checklist[k] = input[k];
      });
    }
    return checklist;
  }

  /* ── validators ── */
  function validateContentStyleConfig(config) {
    if (!isObject(config)) return false;
    if (config.contentExpansionEnabled !== false) return false;
    if (config.bulkGenerationEnabled !== false) return false;
    if (config.realBackendEnabled) return false;
    if (config.realApiEnabled) return false;
    if (config.realAiEnabled) return false;
    if (config.localStorageEnabled) return false;
    if (config.indexedDBEnabled) return false;
    return true;
  }

  function validateCourseContentItem(item) {
    if (!isObject(item)) return false;
    var required = getCourseContentSchema().requiredFields;
    for (var i = 0; i < required.length; i++) {
      if (item[required[i]] === undefined || item[required[i]] === null) return false;
    }
    if (!isString(item.id) || !isString(item.title) || !isString(item.level)) return false;
    if (SUPPORTED_LEVELS.indexOf(item.level) === -1) return false;
    if (SUPPORTED_SKILLS.indexOf(item.targetSkill) === -1) return false;
    if (!isNonEmptyArray(item.steps)) return false;
    if (!isNonEmptyArray(item.keySentences)) return false;
    if (!Array.isArray(item.vocabularyRefs)) return false;
    if (!Array.isArray(item.practiceRefs)) return false;
    if (!Array.isArray(item.feedbackRules)) return false;
    if (typeof item.estimatedMinutes !== "number") return false;
    if (!styleComplianceOk(item.styleCompliance)) return false;
    return true;
  }

  function validateReadingContentItem(item) {
    if (!isObject(item)) return false;
    var required = getReadingContentSchema().requiredFields;
    for (var i = 0; i < required.length; i++) {
      if (item[required[i]] === undefined || item[required[i]] === null) return false;
    }
    if (!isString(item.id) || !isString(item.title) || !isString(item.level)) return false;
    if (SUPPORTED_LEVELS.indexOf(item.level) === -1) return false;
    if (!isString(item.text)) return false;
    if (!isNonEmptyArray(item.keyVocabulary)) return false;
    if (!Array.isArray(item.comprehensionChecks)) return false;
    if (!isString(item.speakingPrompt)) return false;
    if (!styleComplianceOk(item.styleCompliance)) return false;
    return true;
  }

  function validateVocabularyItem(item) {
    if (!isObject(item)) return false;
    var required = getVocabularyItemSchema().requiredFields;
    for (var i = 0; i < required.length; i++) {
      if (item[required[i]] === undefined || item[required[i]] === null) return false;
    }
    if (!isString(item.word) || !isString(item.level)) return false;
    if (SUPPORTED_LEVELS.indexOf(item.level) === -1) return false;
    if (!isString(item.meaningZh)) return false;
    if (!isString(item.example)) return false;
    if (!Array.isArray(item.reviewTags)) return false;
    if (!styleComplianceOk(item.styleCompliance)) return false;
    return true;
  }

  function validatePracticeItem(item) {
    if (!isObject(item)) return false;
    var required = getPracticeItemSchema().requiredFields;
    for (var i = 0; i < required.length; i++) {
      if (item[required[i]] === undefined || item[required[i]] === null) return false;
    }
    if (!isString(item.id) || !isString(item.type) || !isString(item.level)) return false;
    if (SUPPORTED_LEVELS.indexOf(item.level) === -1) return false;
    if (SUPPORTED_SKILLS.indexOf(item.skill) === -1) return false;
    if (!Array.isArray(item.options)) return false;
    if (!isString(item.answer)) return false;
    if (!styleComplianceOk(item.styleCompliance)) return false;
    return true;
  }

  function validateFeedbackCopy(item) {
    if (!isObject(item)) return false;
    var required = getFeedbackCopySchema().requiredFields;
    for (var i = 0; i < required.length; i++) {
      if (item[required[i]] === undefined || item[required[i]] === null) return false;
    }
    if (!isString(item.id) || !isString(item.feedbackType) || !isString(item.tone)) return false;
    if (!isString(item.message)) return false;
    if (!Array.isArray(item.avoidWords)) return false;
    if (!styleComplianceOk(item.styleCompliance)) return false;
    return true;
  }

  function validateContentStyleRule(rule) {
    if (!isObject(rule)) return false;
    if (!isString(rule.id) || !isString(rule.name) || !isString(rule.scope)) return false;
    if (typeof rule.enabled !== "boolean") return false;
    return true;
  }

  function validateContentSchemaRecord(record) {
    if (!isObject(record)) return false;
    if (!isString(record.id) || !isString(record.contentType)) return false;
    if (SUPPORTED_CONTENT_TYPES.indexOf(record.contentType) === -1) return false;
    if (!Array.isArray(record.fields)) return false;
    return true;
  }

  function validateContentQualityChecklist(checklist) {
    if (!isObject(checklist)) return false;
    if (!isString(checklist.id) || !isString(checklist.name)) return false;
    if (!isNonEmptyArray(checklist.items)) return false;
    if (typeof checklist.enabled !== "boolean") return false;
    return true;
  }

  function validateContentStyleState(state) {
    if (!isObject(state)) return false;
    if (state.stateType !== STATE_TYPE) return false;
    if (state.version !== VERSION) return false;
    if (state.status !== STATUS) return false;
    if (state.contentExpansionEnabled !== false) return false;
    if (state.bulkGenerationEnabled !== false) return false;
    if (state.source !== SOURCE) return false;
    if (!Array.isArray(state.schemas)) return false;
    if (!isObject(state.samples)) return false;
    if (!Array.isArray(state.linkedSystems)) return false;
    if (!isObject(state.summary)) return false;
    if (state.summary.contentExpansionEnabled !== false) return false;
    if (state.summary.bulkGenerationEnabled !== false) return false;
    return true;
  }

  function getContentStyleSummary(state) {
    var s = isObject(state) ? state : getCurrentContentStyleStateInternal();
    var samples = (s && s.samples) || {};
    return {
      stateType: s.stateType,
      version: s.version,
      status: s.status,
      contentExpansionEnabled: s.contentExpansionEnabled,
      bulkGenerationEnabled: s.bulkGenerationEnabled,
      totalSchemas: (s.schemas || []).length,
      totalRules: (s.styleRules || []).length,
      totalChecklists: (s.qualityChecklists || []).length,
      totalSamples:
        ((samples.courses || []).length) +
        ((samples.readings || []).length) +
        ((samples.vocabulary || []).length) +
        ((samples.practice || []).length) +
        ((samples.feedback || []).length),
      linkedSystems: (s.linkedSystems || []).length,
    };
  }

  /* ── runtime state holder ── */
  var currentState = null;

  function getCurrentContentStyleStateInternal() {
    if (!currentState) currentState = createContentStyleState();
    return currentState;
  }

  function getCurrentContentStyleState() {
    return getCurrentContentStyleStateInternal();
  }

  function resetContentStyleState() {
    currentState = createContentStyleState();
    return currentState;
  }

  /* ── export ── */
  var api = {
    getDefaultContentStyleConfig: getDefaultContentStyleConfig,
    getSupportedContentTypes: getSupportedContentTypes,
    getSupportedLearningLevels: getSupportedLearningLevels,
    getSupportedSkillTypes: getSupportedSkillTypes,
    getDefaultToneGuide: getDefaultToneGuide,
    getDefaultDifficultyGuide: getDefaultDifficultyGuide,
    getCourseContentSchema: getCourseContentSchema,
    getReadingContentSchema: getReadingContentSchema,
    getVocabularyItemSchema: getVocabularyItemSchema,
    getPracticeItemSchema: getPracticeItemSchema,
    getFeedbackCopySchema: getFeedbackCopySchema,
    createCourseContentSample: createCourseContentSample,
    createReadingContentSample: createReadingContentSample,
    createVocabularyItemSample: createVocabularyItemSample,
    createPracticeItemSample: createPracticeItemSample,
    createFeedbackCopySample: createFeedbackCopySample,
    createContentStyleState: createContentStyleState,
    createContentStyleRule: createContentStyleRule,
    createContentSchemaRecord: createContentSchemaRecord,
    createContentQualityChecklist: createContentQualityChecklist,
    validateContentStyleConfig: validateContentStyleConfig,
    validateCourseContentItem: validateCourseContentItem,
    validateReadingContentItem: validateReadingContentItem,
    validateVocabularyItem: validateVocabularyItem,
    validatePracticeItem: validatePracticeItem,
    validateFeedbackCopy: validateFeedbackCopy,
    validateContentStyleRule: validateContentStyleRule,
    validateContentSchemaRecord: validateContentSchemaRecord,
    validateContentQualityChecklist: validateContentQualityChecklist,
    validateContentStyleState: validateContentStyleState,
    getContentStyleSummary: getContentStyleSummary,
    getCurrentContentStyleState: getCurrentContentStyleState,
    resetContentStyleState: resetContentStyleState,
  };

  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (typeof window !== "undefined") window.ContentStyleSchemaStandard = api;
})();
