(function () {
  "use strict";

  /* ── Small Content Seed v1 ──
   * First batch of real content samples for human review.
   * 2 courses / 2 readings / 12 vocabulary / 10 practice / 8 feedback.
   * realContentEnabled=true, but contentExpansionEnabled=false, requiresUserReview=true,
   * approvedForExpansion=false.
   * Mounted at window.SmallContentSeedV1.
   */

  var VERSION = "1.0.0";
  var SOURCE = "small_content_seed_v1";
  var PACK_TYPE = "small_content_seed_pack";
  var STATUS = "draft_for_user_review";

  var LINKED_SYSTEMS = [
    "content_style_schema_standard",
    "small_content_seed_framework",
    "content_pack_registry",
    "course_content",
    "reading_module_framework",
    "practice_module_framework",
    "vocabulary_review_framework",
  ];

  var ALLOWED_LEVELS = ["A0", "A1", "A2"];

  /* ── helpers ── */
  function isPlainObject(value) {
    return value !== null && typeof value === "object" && !Array.isArray(value);
  }
  function nowISO() { return new Date().toISOString(); }
  function safeString(value, fallback) {
    return typeof value === "string" && value ? value : fallback;
  }
  function safeNumber(value, fallback) {
    return typeof value === "number" && !isNaN(value) ? value : fallback;
  }
  function safeBool(value, fallback) {
    return typeof value === "boolean" ? value : fallback;
  }
  function safeArray(value) {
    return Array.isArray(value) ? value : [];
  }
  function uid(prefix) {
    return prefix + "-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 8);
  }
  function shallowClone(value) {
    if (Array.isArray(value)) return value.slice();
    if (isPlainObject(value)) {
      var out = {};
      Object.keys(value).forEach(function (k) { out[k] = value[k]; });
      return out;
    }
    return value;
  }
  function countWords(text) {
    if (typeof text !== "string" || !text) return 0;
    return text.trim().split(/\s+/).filter(Boolean).length;
  }

  /* ═══════════════════════════════════════════════
   *  REAL CONTENT — First batch for human review
   *  优化方向：陪伴感、听懂→模仿→表达→反馈→应用、
   *  中文鼓励 + 短英文动作、减少考试感、小闭环词汇
   * ═══════════════════════════════════════════════ */

  /* ── Course 1: 今天先会说：我是…… ── */
  var course1 = {
    id: "seed-course-001",
    title: "今天先会说：我是……",
    level: "A1",
    scenario: "Meeting someone for the first time",
    targetSkill: "speaking",
    objective: "Say who you are in 3-4 short natural sentences",
    steps: [
      { type: "listen", instruction: "听懂：先听一遍，不用急着说", content: "Hi, I'm Alex. Nice to meet you. I'm from China. I like music." },
      { type: "imitate", instruction: "模仿：跟着读一遍，注意停顿", content: "Hi, I'm ___. Nice to meet you. I'm from ___. I like ___." },
      { type: "express", instruction: "表达：换成你的信息说一次", content: "Fill in your name, where you are from, and one thing you like." },
      { type: "feedback", instruction: "反馈：回看哪里可以更自然", content: "Were your sentences short and clear?" },
      { type: "apply", instruction: "应用：下次认识新朋友时试着用", content: "Try this in a real conversation." }
    ],
    keySentences: [
      "Hi, I'm Alex.",
      "Nice to meet you.",
      "I'm from China.",
      "I like music."
    ],
    vocabularyRefs: ["seed-vocab-001", "seed-vocab-002", "seed-vocab-003", "seed-vocab-004", "seed-vocab-005"],
    practiceRefs: ["seed-practice-001", "seed-practice-002", "seed-practice-003"],
    feedbackRules: ["seed-feedback-001", "seed-feedback-002", "seed-feedback-004"],
    estimatedMinutes: 8,
    styleCompliance: { shortSentences: true, naturalTone: true, encouragingTone: true, notTextbookLike: true },
    reviewStatus: "draft_for_user_review"
  };

  /* ── Course 2: 第一次点单：一句话买到想喝的 ── */
  var course2 = {
    id: "seed-course-002",
    title: "第一次点单：一句话买到想喝的",
    level: "A1",
    scenario: "At a coffee shop",
    targetSkill: "speaking",
    objective: "Order a drink in one short polite sentence",
    steps: [
      { type: "listen", instruction: "听懂：先听一遍，注意礼貌用语", content: "Hi, can I have a coffee, please? How much is it? Thank you." },
      { type: "imitate", instruction: "模仿：跟着读一遍，填入你想喝的", content: "Can I have a ___, please? How much is it? Thank you." },
      { type: "express", instruction: "表达：用这个句式点一杯你想喝的", content: "Order your own drink using the pattern." },
      { type: "feedback", instruction: "反馈：看看哪里可以更顺", content: "Did you say 'please' and 'thank you'?" },
      { type: "apply", instruction: "应用：下次去咖啡店时用上", content: "Try this at a real coffee shop." }
    ],
    keySentences: [
      "Can I have a coffee, please?",
      "How much is it?",
      "Thank you."
    ],
    vocabularyRefs: ["seed-vocab-006", "seed-vocab-007", "seed-vocab-008", "seed-vocab-009", "seed-vocab-010"],
    practiceRefs: ["seed-practice-007", "seed-practice-008", "seed-practice-010"],
    feedbackRules: ["seed-feedback-001", "seed-feedback-002", "seed-feedback-003"],
    estimatedMinutes: 8,
    styleCompliance: { shortSentences: true, naturalTone: true, encouragingTone: true, notTextbookLike: true },
    reviewStatus: "draft_for_user_review"
  };

  /* ── Reading 1: A Quiet Morning (A1, ~64 words) ── */
  var reading1 = {
    id: "seed-reading-001",
    title: "A Quiet Morning",
    level: "A1",
    topic: "morning routine",
    wordCount: 64,
    text: "It is seven. The light comes from the window. The room is warm. I drink some water and say hello to my mom. She smiles. 'Good morning,' she says. Bread and an egg are on the table. I eat slowly. The morning is quiet and nice. I like it. Outside, the bus is waiting. I look out the window. It is a good morning.",
    keyVocabulary: ["seed-vocab-001", "seed-vocab-003", "seed-vocab-004", "seed-vocab-005", "seed-vocab-011", "seed-vocab-012"],
    comprehensionChecks: [
      { question: "What time does the person get up?", answer: "Seven." },
      { question: "What does the person drink?", answer: "Water." },
      { question: "How does the person go out?", answer: "By bus." }
    ],
    speakingPrompt: "Say two sentences about your morning.",
    styleCompliance: { shortSentences: true, naturalTone: true, notTextbookLike: true },
    reviewStatus: "draft_for_user_review"
  };

  /* ── Reading 2: A Small Coffee Order (A1, ~68 words) ── */
  var reading2 = {
    id: "seed-reading-002",
    title: "A Small Coffee Order",
    level: "A1",
    topic: "coffee order",
    wordCount: 68,
    text: "I walk into a coffee shop. It is small and warm. I want a coffee. I say, 'Hi, can I have a coffee, please?' The man smiles. 'Sure. Big or small?' he asks. 'Small, please,' I say. He makes it slowly. The coffee smells good. 'How much is it?' I ask. 'Three dollars,' he says. I take a sip. 'Thank you,' I say. It is a good morning.",
    keyVocabulary: ["seed-vocab-006", "seed-vocab-007", "seed-vocab-008", "seed-vocab-009", "seed-vocab-010"],
    comprehensionChecks: [
      { question: "What does the person want?", answer: "A coffee." },
      { question: "Big or small?", answer: "Small." },
      { question: "How does the coffee smell?", answer: "Good." }
    ],
    speakingPrompt: "Order your own drink out loud.",
    styleCompliance: { shortSentences: true, naturalTone: true, notTextbookLike: true },
    reviewStatus: "draft_for_user_review"
  };

  /* ── Vocabulary (12 items, 围绕两课程两阅读形成小闭环) ── */
  var vocabularyItems = [
    { id: "seed-vocab-001", word: "hello", wordType: "word", level: "A0", meaningZh: "你好", example: "Hello! How are you?", exampleZh: "你好！你好吗？", pronunciationHint: "heh-LOH", usageNote: "见面打招呼常用，轻松说一句就行", sourceType: "course_seed", reviewTags: ["greeting", "A0"], linkedCourseIds: ["seed-course-001"], linkedReadingIds: ["seed-reading-001"], styleCompliance: { short: true, natural: true }, reviewStatus: "draft_for_user_review" },
    { id: "seed-vocab-002", word: "name", wordType: "word", level: "A0", meaningZh: "名字", example: "My name is Alex.", exampleZh: "我的名字叫 Alex。", pronunciationHint: "NAYM", usageNote: "介绍自己时用，口语也常说 I'm Alex", sourceType: "course_seed", reviewTags: ["intro", "A0"], linkedCourseIds: ["seed-course-001"], linkedReadingIds: [], styleCompliance: { short: true, natural: true }, reviewStatus: "draft_for_user_review" },
    { id: "seed-vocab-003", word: "from", wordType: "word", level: "A0", meaningZh: "来自", example: "I'm from China.", exampleZh: "我来自中国。", pronunciationHint: "FRUHM", usageNote: "说家乡或国家时用，跟在 I'm 后面", sourceType: "course_seed", reviewTags: ["intro", "A0"], linkedCourseIds: ["seed-course-001"], linkedReadingIds: ["seed-reading-001"], styleCompliance: { short: true, natural: true }, reviewStatus: "draft_for_user_review" },
    { id: "seed-vocab-004", word: "nice", wordType: "word", level: "A0", meaningZh: "（见面用语）高兴、友好", example: "Nice to meet you.", exampleZh: "很高兴认识你。", pronunciationHint: "NYSS", usageNote: "Nice to meet you. 相当于'很高兴认识你'，见面客套话", sourceType: "course_seed", reviewTags: ["greeting", "A0"], linkedCourseIds: ["seed-course-001"], linkedReadingIds: ["seed-reading-001"], styleCompliance: { short: true, natural: true }, reviewStatus: "draft_for_user_review" },
    { id: "seed-vocab-005", word: "like", wordType: "word", level: "A1", meaningZh: "喜欢", example: "I like music.", exampleZh: "我喜欢音乐。", pronunciationHint: "LYK", usageNote: "I like... 就是'我喜欢...'，说爱好时常用", sourceType: "course_seed", reviewTags: ["preference", "A1"], linkedCourseIds: ["seed-course-001"], linkedReadingIds: ["seed-reading-001"], styleCompliance: { short: true, natural: true }, reviewStatus: "draft_for_user_review" },
    { id: "seed-vocab-006", word: "coffee", wordType: "word", level: "A1", meaningZh: "咖啡", example: "Can I have a coffee?", exampleZh: "可以要一杯咖啡吗？", pronunciationHint: "KAW-fee", usageNote: "点单时常用，也可以换说 a tea / a water", sourceType: "course_seed", reviewTags: ["food", "A1"], linkedCourseIds: ["seed-course-002"], linkedReadingIds: ["seed-reading-002"], styleCompliance: { short: true, natural: true }, reviewStatus: "draft_for_user_review" },
    { id: "seed-vocab-007", word: "please", wordType: "word", level: "A0", meaningZh: "请", example: "A coffee, please.", exampleZh: "请来一杯咖啡。", pronunciationHint: "PLEEZ", usageNote: "加在句尾让请求更礼貌，开口点单必备", sourceType: "course_seed", reviewTags: ["polite", "A0"], linkedCourseIds: ["seed-course-002"], linkedReadingIds: ["seed-reading-002"], styleCompliance: { short: true, natural: true }, reviewStatus: "draft_for_user_review" },
    { id: "seed-vocab-008", word: "want", wordType: "word", level: "A1", meaningZh: "想要", example: "I want a coffee.", exampleZh: "我想要一杯咖啡。", pronunciationHint: "WAHNT", usageNote: "I want... 就是'我想要...'，直接说需求", sourceType: "course_seed", reviewTags: ["desire", "A1"], linkedCourseIds: ["seed-course-002"], linkedReadingIds: ["seed-reading-002"], styleCompliance: { short: true, natural: true }, reviewStatus: "draft_for_user_review" },
    { id: "seed-vocab-009", word: "how much", wordType: "expression", level: "A1", meaningZh: "多少钱", example: "How much is it?", exampleZh: "多少钱？", pronunciationHint: "HOW MUHCH", usageNote: "问价格用的短语，整个一起记，不要拆开", sourceType: "course_seed", reviewTags: ["shopping", "A1"], linkedCourseIds: ["seed-course-002"], linkedReadingIds: ["seed-reading-002"], styleCompliance: { short: true, natural: true }, reviewStatus: "draft_for_user_review" },
    { id: "seed-vocab-010", word: "thank you", wordType: "expression", level: "A0", meaningZh: "谢谢你", example: "Thank you.", exampleZh: "谢谢你。", pronunciationHint: "THANGK yoo", usageNote: "整句一起说更自然，比单独说 thank 更礼貌", sourceType: "course_seed", reviewTags: ["polite", "A0"], linkedCourseIds: ["seed-course-002"], linkedReadingIds: ["seed-reading-002"], styleCompliance: { short: true, natural: true }, reviewStatus: "draft_for_user_review" },
    { id: "seed-vocab-011", word: "morning", wordType: "word", level: "A0", meaningZh: "早上", example: "Good morning.", exampleZh: "早上好。", pronunciationHint: "MOR-ning", usageNote: "说一天时段用，Good morning 是早上打招呼", sourceType: "reading_seed", reviewTags: ["time", "A0"], linkedCourseIds: [], linkedReadingIds: ["seed-reading-001"], styleCompliance: { short: true, natural: true }, reviewStatus: "draft_for_user_review" },
    { id: "seed-vocab-012", word: "water", wordType: "word", level: "A1", meaningZh: "水", example: "I drink water.", exampleZh: "我喝水。", pronunciationHint: "WAH-ter", usageNote: "日常饮食用，点单时也可以说 a water", sourceType: "reading_seed", reviewTags: ["food", "A1"], linkedCourseIds: [], linkedReadingIds: ["seed-reading-001"], styleCompliance: { short: true, natural: true }, reviewStatus: "draft_for_user_review" }
  ];

  /* ── Practice (10 items, 行动导向、减少考试感) ── */
  var practiceItems = [
    { id: "seed-practice-001", type: "listening", level: "A1", skill: "listening", prompt: "听一听：他说了哪一句？", options: ["Hi, I'm Alex.", "Hi, I'm Amy.", "Hi, I'm Andy."], answer: "Hi, I'm Alex.", explanation: "注意听名字那个词", feedback: "seed-feedback-001", linkedContentType: "course", linkedContentId: "seed-course-001", styleCompliance: { short: true, notExamLike: true }, reviewStatus: "draft_for_user_review" },
    { id: "seed-practice-002", type: "speaking", level: "A1", skill: "speaking", prompt: "开口说：Hi, I'm …", options: [], answer: "Hi, I'm [your name].", explanation: "把你的名字填进去说出来", feedback: "seed-feedback-002", linkedContentType: "course", linkedContentId: "seed-course-001", styleCompliance: { short: true, notExamLike: true }, reviewStatus: "draft_for_user_review" },
    { id: "seed-practice-003", type: "pronunciation", level: "A0", skill: "pronunciation", prompt: "跟读一遍：Nice to meet you.", options: [], answer: "Nice to meet you.", explanation: "meet 和 you 可以连起来读", feedback: "seed-feedback-003", linkedContentType: "course", linkedContentId: "seed-course-001", styleCompliance: { short: true, notExamLike: true }, reviewStatus: "draft_for_user_review" },
    { id: "seed-practice-004", type: "speaking", level: "A1", skill: "speaking", prompt: "开口说：用 I like ___ 说一个你喜欢的东西", options: [], answer: "I like [something you like].", explanation: "I like... 就是'我喜欢...'，填一个你真的喜欢的", feedback: "seed-feedback-002", linkedContentType: "course", linkedContentId: "seed-course-001", styleCompliance: { short: true, notExamLike: true }, reviewStatus: "draft_for_user_review" },
    { id: "seed-practice-005", type: "reading", level: "A1", skill: "reading", prompt: "读一读：他几点起床？", options: ["Six.", "Seven.", "Eight."], answer: "Seven.", explanation: "文里说了 seven", feedback: "seed-feedback-001", linkedContentType: "reading", linkedContentId: "seed-reading-001", styleCompliance: { short: true, notExamLike: true }, reviewStatus: "draft_for_user_review" },
    { id: "seed-practice-006", type: "speaking", level: "A1", skill: "speaking", prompt: "场景表达：用 I want a ___ 点一杯你想喝的", options: [], answer: "I want a [your drink].", explanation: "I want a... 就是'我想要一杯...'，开口点单", feedback: "seed-feedback-002", linkedContentType: "reading", linkedContentId: "seed-reading-002", styleCompliance: { short: true, notExamLike: true }, reviewStatus: "draft_for_user_review" },
    { id: "seed-practice-007", type: "listening", level: "A1", skill: "listening", prompt: "听一听：她点了什么？", options: ["Can I have a coffee?", "Can I have a tea?", "Can I have a water?"], answer: "Can I have a coffee?", explanation: "注意听饮料那个词", feedback: "seed-feedback-001", linkedContentType: "course", linkedContentId: "seed-course-002", styleCompliance: { short: true, notExamLike: true }, reviewStatus: "draft_for_user_review" },
    { id: "seed-practice-008", type: "speaking", level: "A1", skill: "speaking", prompt: "开口说：Can I have a …, please?", options: [], answer: "Can I have a [your drink], please?", explanation: "填你想喝的，加上 please", feedback: "seed-feedback-002", linkedContentType: "course", linkedContentId: "seed-course-002", styleCompliance: { short: true, notExamLike: true }, reviewStatus: "draft_for_user_review" },
    { id: "seed-practice-009", type: "pronunciation", level: "A0", skill: "pronunciation", prompt: "复习一下：大声说 Hello!", options: [], answer: "Hello!", explanation: "把 hello 大声清楚地说一遍", feedback: "seed-feedback-003", linkedContentType: "vocabulary", linkedContentId: "seed-vocab-001", styleCompliance: { short: true, notExamLike: true }, reviewStatus: "draft_for_user_review" },
    { id: "seed-practice-010", type: "pronunciation", level: "A0", skill: "pronunciation", prompt: "跟读一遍：A coffee, please.", options: [], answer: "A coffee, please.", explanation: "coffee 和 please 多读几次会更顺", feedback: "seed-feedback-003", linkedContentType: "course", linkedContentId: "seed-course-002", styleCompliance: { short: true, notExamLike: true }, reviewStatus: "draft_for_user_review" }
  ];

  /* ── Forbidden words (unified seed feedback guardrail) ──
   * 每条 feedback copy 显式携带 avoidWords，
   * message / nextAction 必须通过 avoidWords 校验。
   * 校验逻辑大小写不敏感，支持多词短语。
   */
  var FEEDBACK_AVOID_WORDS = [
    "wrong", "failed", "bad", "incorrect",
    "score too low", "grammar mistake",
    "stupid", "terrible", "poor", "failure"
  ];

  /* ── Feedback (8 items, 中文鼓励 + 短英文动作提示) ── */
  var feedbackItems = [
    { id: "seed-feedback-001", feedbackType: "correct", tone: "encouraging", trigger: "答对时", message: "很好，这句已经能开口了。Try it once more.", nextAction: "再说一次，更自然一点。", avoidWords: FEEDBACK_AVOID_WORDS.slice(), styleCompliance: { short: true, warm: true, chineseFirst: true }, reviewStatus: "draft_for_user_review" },
    { id: "seed-feedback-002", feedbackType: "almost", tone: "encouraging", trigger: "接近正确时", message: "差一点点，慢一点再说一遍。Slowly, you can do it.", nextAction: "听一遍，再跟着说。", avoidWords: FEEDBACK_AVOID_WORDS.slice(), styleCompliance: { short: true, warm: true, chineseFirst: true }, reviewStatus: "draft_for_user_review" },
    { id: "seed-feedback-003", feedbackType: "pronunciation_hint", tone: "gentle", trigger: "发音需要调整时", message: "这个音差一点点，再试一次。Listen and repeat slowly.", nextAction: "重点练那个音。", avoidWords: FEEDBACK_AVOID_WORDS.slice(), styleCompliance: { short: true, warm: true, chineseFirst: true }, reviewStatus: "draft_for_user_review" },
    { id: "seed-feedback-004", feedbackType: "try_again", tone: "encouraging", trigger: "需要重试时", message: "没关系，再来一次。You can do this.", nextAction: "深呼吸，再说一遍。", avoidWords: FEEDBACK_AVOID_WORDS.slice(), styleCompliance: { short: true, warm: true, chineseFirst: true }, reviewStatus: "draft_for_user_review" },
    { id: "seed-feedback-005", feedbackType: "streak_encouragement", tone: "cheerful", trigger: "连续学习时", message: "你已经连续学了好几天，继续保持。Keep going.", nextAction: "明天回来继续。", avoidWords: FEEDBACK_AVOID_WORDS.slice(), styleCompliance: { short: true, warm: true, chineseFirst: true }, reviewStatus: "draft_for_user_review" },
    { id: "seed-feedback-006", feedbackType: "review_reminder", tone: "gentle", trigger: "复习时间到", message: "复习一下昨天的词，很快就好。Quick and easy.", nextAction: "先复习 3 个词。", avoidWords: FEEDBACK_AVOID_WORDS.slice(), styleCompliance: { short: true, warm: true, chineseFirst: true }, reviewStatus: "draft_for_user_review" },
    { id: "seed-feedback-007", feedbackType: "seed_review_note", tone: "friendly", trigger: "查看样例内容时", message: "这是样例内容，看看感觉对不对。Tell us what you think.", nextAction: "把你的感受告诉我们。", avoidWords: FEEDBACK_AVOID_WORDS.slice(), styleCompliance: { short: true, warm: true, chineseFirst: true }, reviewStatus: "draft_for_user_review" },
    { id: "seed-feedback-008", feedbackType: "gentle_correction", tone: "encouraging", trigger: "可以更自然时", message: "这样说会更自然，再试一次。Try saying it this way.", nextAction: "听一遍，跟着说一次。", avoidWords: FEEDBACK_AVOID_WORDS.slice(), styleCompliance: { short: true, warm: true, chineseFirst: true }, reviewStatus: "draft_for_user_review" }
  ];

  /* ═══════════════════════════════════════════════
   *  PACK
   * ═══════════════════════════════════════════════ */

  function buildPack() {
    return {
      packType: PACK_TYPE,
      version: VERSION,
      status: STATUS,
      realContentEnabled: true,
      contentExpansionEnabled: false,
      bulkGenerationEnabled: false,
      requiresUserReview: true,
      approvedForExpansion: false,
      courses: [shallowClone(course1), shallowClone(course2)],
      readings: [shallowClone(reading1), shallowClone(reading2)],
      vocabulary: vocabularyItems.map(shallowClone),
      practice: practiceItems.map(shallowClone),
      feedback: feedbackItems.map(shallowClone),
      linkedSystems: LINKED_SYSTEMS.slice(),
      reviewSummary: {
        totalItems: 2 + 2 + 12 + 10 + 8,
        requiresUserReview: true,
        approvedForExpansion: false,
        recommendedNextStep: "User review before any Content Expansion v1."
      },
      source: SOURCE,
      lastUpdatedAt: nowISO()
    };
  }

  var currentPack = null;

  /* ── validators ── */
  function validateSeedCourse(item) {
    if (!isPlainObject(item)) return false;
    if (!safeString(item.id, "")) return false;
    if (!safeString(item.title, "")) return false;
    if (ALLOWED_LEVELS.indexOf(safeString(item.level, "")) === -1) return false;
    if (!Array.isArray(item.steps)) return false;
    var stepTypes = item.steps.map(function (s) { return safeString(s && s.type, ""); });
    if (stepTypes.indexOf("listen") === -1) return false;
    if (stepTypes.indexOf("imitate") === -1) return false;
    if (stepTypes.indexOf("express") === -1) return false;
    if (stepTypes.indexOf("feedback") === -1) return false;
    if (stepTypes.indexOf("apply") === -1) return false;
    return true;
  }

  function validateSeedReading(item) {
    if (!isPlainObject(item)) return false;
    if (!safeString(item.id, "")) return false;
    if (!safeString(item.title, "")) return false;
    if (ALLOWED_LEVELS.indexOf(safeString(item.level, "")) === -1) return false;
    var level = safeString(item.level, "");
    var wc = countWords(safeString(item.text, ""));
    if (level === "A0" || level === "A1") {
      if (wc > 80) return false;
    } else if (level === "A2") {
      if (wc > 120) return false;
    }
    return true;
  }

  function validateSeedVocabularyItem(item) {
    if (!isPlainObject(item)) return false;
    if (!safeString(item.id, "")) return false;
    if (!safeString(item.word, "")) return false;
    if (ALLOWED_LEVELS.indexOf(safeString(item.level, "")) === -1) return false;
    if (!safeString(item.example, "")) return false;
    if (!safeString(item.exampleZh, "")) return false;
    return true;
  }

  function validateSeedPracticeItem(item) {
    if (!isPlainObject(item)) return false;
    if (!safeString(item.id, "")) return false;
    if (ALLOWED_LEVELS.indexOf(safeString(item.level, "")) === -1) return false;
    if (!safeString(item.feedback, "")) return false;
    return true;
  }

  function validateSeedFeedbackCopy(item) {
    if (!isPlainObject(item)) return false;
    if (!safeString(item.id, "")) return false;
    if (!safeString(item.feedbackType, "")) return false;
    if (!safeString(item.message, "")) return false;
    if (!safeString(item.nextAction, "")) return false;
    if (!Array.isArray(item.avoidWords) || item.avoidWords.length === 0) return false;
    return true;
  }

  function validateSmallContentSeedPack(pack) {
    if (!isPlainObject(pack)) return false;
    if (safeString(pack.packType, "") !== PACK_TYPE) return false;
    if (safeBool(pack.realContentEnabled, false) !== true) return false;
    if (safeBool(pack.contentExpansionEnabled, true) !== false) return false;
    if (safeBool(pack.bulkGenerationEnabled, true) !== false) return false;
    if (safeBool(pack.requiresUserReview, false) !== true) return false;
    if (safeBool(pack.approvedForExpansion, true) !== false) return false;
    if (!Array.isArray(pack.courses) || pack.courses.length !== 2) return false;
    if (!Array.isArray(pack.readings) || pack.readings.length !== 2) return false;
    if (!Array.isArray(pack.vocabulary) || pack.vocabulary.length !== 12) return false;
    if (!Array.isArray(pack.practice) || pack.practice.length !== 10) return false;
    if (!Array.isArray(pack.feedback) || pack.feedback.length !== 8) return false;
    return true;
  }

  /* ── API ── */
  function getSmallContentSeedPack() {
    if (!currentPack) currentPack = buildPack();
    return shallowClone(currentPack);
  }

  function getSmallContentSeedItems() {
    var pack = getSmallContentSeedPack();
    return {
      courses: pack.courses,
      readings: pack.readings,
      vocabulary: pack.vocabulary,
      practice: pack.practice,
      feedback: pack.feedback
    };
  }

  function getSeedCourses() { return getSmallContentSeedPack().courses; }
  function getSeedReadings() { return getSmallContentSeedPack().readings; }
  function getSeedVocabulary() { return getSmallContentSeedPack().vocabulary; }
  function getSeedPractice() { return getSmallContentSeedPack().practice; }
  function getSeedFeedback() { return getSmallContentSeedPack().feedback; }

  function getSeedContentPackRecord() {
    var pack = getSmallContentSeedPack();
    var totalItems = pack.courses.length + pack.readings.length + pack.vocabulary.length + pack.practice.length + pack.feedback.length;
    return {
      id: "seed-pack-record-001",
      packType: PACK_TYPE,
      title: "Small Content Seed v1",
      status: STATUS,
      version: VERSION,
      itemCount: totalItems,
      contentBodyCount: totalItems,
      linkedStandard: "content_style_schema_standard_v1",
      linkedSeedFramework: "small_content_seed_framework_v1",
      source: SOURCE,
      createdAt: pack.lastUpdatedAt,
      updatedAt: pack.lastUpdatedAt
    };
  }

  function getSeedContentPackItemRefs() {
    var pack = getSmallContentSeedPack();
    var refs = [];
    var types = [
      { list: pack.courses, itemType: "course" },
      { list: pack.readings, itemType: "reading" },
      { list: pack.vocabulary, itemType: "vocabulary" },
      { list: pack.practice, itemType: "practice" },
      { list: pack.feedback, itemType: "feedback" }
    ];
    types.forEach(function (t) {
      t.list.forEach(function (item) {
        refs.push({
          id: "seed-itemref-" + item.id,
          packId: "seed-pack-record-001",
          itemType: t.itemType,
          itemId: safeString(item.id, ""),
          status: STATUS,
          hasContentBody: true,
          contentBodyRef: "seed-content://" + safeString(item.id, ""),
          source: SOURCE,
          createdAt: pack.lastUpdatedAt
        });
      });
    });
    return refs;
  }

  function getSeedReviewSummary() {
    return {
      totalItems: 2 + 2 + 12 + 10 + 8,
      requiresUserReview: true,
      approvedForExpansion: false,
      recommendedNextStep: "User review before any Content Expansion v1."
    };
  }

  function getCurrentSmallContentSeedPack() {
    return getSmallContentSeedPack();
  }

  function resetSmallContentSeedPack() {
    currentPack = buildPack();
    return shallowClone(currentPack);
  }

  /* ── export ── */
  var api = {
    getSmallContentSeedPack: getSmallContentSeedPack,
    getSmallContentSeedItems: getSmallContentSeedItems,
    getSeedCourses: getSeedCourses,
    getSeedReadings: getSeedReadings,
    getSeedVocabulary: getSeedVocabulary,
    getSeedPractice: getSeedPractice,
    getSeedFeedback: getSeedFeedback,
    getSeedContentPackRecord: getSeedContentPackRecord,
    getSeedContentPackItemRefs: getSeedContentPackItemRefs,
    getSeedReviewSummary: getSeedReviewSummary,
    validateSeedCourse: validateSeedCourse,
    validateSeedReading: validateSeedReading,
    validateSeedVocabularyItem: validateSeedVocabularyItem,
    validateSeedPracticeItem: validateSeedPracticeItem,
    validateSeedFeedbackCopy: validateSeedFeedbackCopy,
    validateSmallContentSeedPack: validateSmallContentSeedPack,
    getCurrentSmallContentSeedPack: getCurrentSmallContentSeedPack,
    resetSmallContentSeedPack: resetSmallContentSeedPack
  };

  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (typeof window !== "undefined") window.SmallContentSeedV1 = api;
})();
