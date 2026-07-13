(function () {
  "use strict";

  /* ── Course Content Domain v1 ──
   * 统一课程内容领域模型，把 Course / Unit / Lesson / LessonTask / Sentence / Word /
   * PhonemeFocus / DialogueLine / PracticeItem / ReadingItem 抽象为独立 domain 层。
   *
   * 设计目标：
   * 1. 不依赖 DOM / 不接真实后端 / 不接真实 ASR / AI / TTS。
   * 2. LessonTask 兼容第 8 步 Lesson Task Model（taskId / lessonId / taskType /
   *    completionRule / evidenceRule）。
   * 3. 能关联第 9 步 Evidence Event Pipeline（lessonId / taskId / practiceItemId /
   *    evidenceRule / completionRule）。
   * 4. 不替代 course-content-v1.js / course-content-schema.js / pre-a1-001-microtasks.js，
   *    只做领域抽象与最小 seed，供后续步骤（Scenario Series / Memory Scheduling /
   *    Curriculum-aware Reinforcement / Cross-Lesson Recall / Practice Resource Pool /
   *    Flutter-ready Model Extraction）使用。
   */

  var DOMAIN_VERSION = "1.0.0";

  /* ── 模型字段规范（仅用于文档与校验，不强制运行时检查） ──
   * Course:          courseId / title / description / level / unitIds
   * Unit:            unitId / courseId / title / order / lessonIds / scenarioId?
   * Lesson:          lessonId / unitId / title / order / level / goal /
   *                  taskIds / sentenceIds / wordIds / phonemeFocusIds /
   *                  practiceItemIds / readingItemIds?
   *                  --- Scenario Series Metadata (v1.1) ---
   *                  seriesId? / seriesOrder? / scenarioId? /
   *                  coreExpressionIds? / prerequisiteLessonIds? /
   *                  unlocksLessonIds? / reviewHookIds? / reusedChunkIds?
   * LessonTask:      taskId / lessonId / taskType / title / instruction /
   *                  expectedAction / completionRule / evidenceRule / order
   * Sentence:        sentenceId / text / translation / audioKey? /
   *                  phonemeFocusIds? / wordIds?
   * Word:            wordId / text / translation / partOfSpeech? / level? /
   *                  exampleSentenceIds?
   * PhonemeFocus:    phonemeId / symbol / label / examples
   * DialogueLine:    lineId / speaker / text / translation / sentenceId?
   * PracticeItem:    practiceItemId / lessonId / practiceType / prompt / answer /
   *                  choices? / evidenceRule?
   * ReadingItem:     readingItemId / title / level / text /
   *                  linkedLessonIds? / wordIds?
   * --- Scenario Series v1.1 ---
   * ScenarioSeries:  seriesId / title / description / scenarioId / cefrLevel /
   *                  lessonIds / coreExpressionIds / targetOutcome /
   *                  estimatedTotalMinutes / order / metadata?
   * Scenario:        scenarioId / title / description / domain /
   *                  commonRoles / commonIntents / relatedSeriesIds
   * Expression:      expressionId / text / translation / usage / cefrLevel /
   *                  pattern / slots? / exampleSentenceIds /
   *                  relatedLessonIds / relatedSeriesIds
   * ReviewHook:      reviewHookId / sourceLessonId / targetExpressionId /
   *                  targetWordIds / hookType / recommendedContext /
   *                  difficultyWeight
   */

  /* ── PhonemeFocus seed ── */
  var phonemeFocuses = [
    { phonemeId: "ph_ae", symbol: "/æ/", label: "前元音 /æ/", examples: ["cat", "bag", "thank"] },
    { phonemeId: "ph_iy", symbol: "/iː/", label: "长元音 /iː/", examples: ["please", "tea", "coffee"] },
    { phonemeId: "ph_ai", symbol: "/aɪ/", label: "双元音 /aɪ/", examples: ["I", "like", "ice"] },
  ];

  /* ── Word seed ── */
  var words = [
    { wordId: "w_hello", text: "Hello", translation: "你好", partOfSpeech: "interjection", level: "pre-a1", exampleSentenceIds: ["s_hello_im_zhang"] },
    { wordId: "w_im", text: "I'm", translation: "我是", partOfSpeech: "contraction", level: "pre-a1", exampleSentenceIds: ["s_hello_im_zhang"] },
    { wordId: "w_thank_you", text: "Thank you", translation: "谢谢你", partOfSpeech: "expression", level: "pre-a1", exampleSentenceIds: ["s_thank_you"] },
    { wordId: "w_coffee", text: "coffee", translation: "咖啡", partOfSpeech: "noun", level: "pre-a1", exampleSentenceIds: ["s_id_like_coffee"] },
    { wordId: "w_please", text: "please", translation: "请", partOfSpeech: "adverb", level: "pre-a1", exampleSentenceIds: ["s_id_like_coffee"] },
    { wordId: "w_tea", text: "tea", translation: "茶", partOfSpeech: "noun", level: "pre-a1", exampleSentenceIds: [] },
  ];

  /* ── Sentence seed ── */
  var sentences = [
    { sentenceId: "s_hello_im_zhang", text: "Hello, I'm Zhang.", translation: "你好，我是张。", audioKey: null, phonemeFocusIds: ["ph_ae"], wordIds: ["w_hello", "w_im"] },
    { sentenceId: "s_thank_you", text: "Thank you.", translation: "谢谢你。", audioKey: null, phonemeFocusIds: ["ph_ae"], wordIds: ["w_thank_you"] },
    { sentenceId: "s_id_like_coffee", text: "I'd like a coffee, please.", translation: "我想要一杯咖啡，谢谢。", audioKey: null, phonemeFocusIds: ["ph_ai", "ph_iy"], wordIds: ["w_coffee", "w_please"] },
  ];

  /* ── DialogueLine seed ── */
  var dialogueLines = [
    { lineId: "dl_meet_1", speaker: "Staff", text: "What would you like?", translation: "您想要什么？", sentenceId: null },
    { lineId: "dl_meet_2", speaker: "You", text: "I'd like a coffee, please.", translation: "我想要一杯咖啡，谢谢。", sentenceId: "s_id_like_coffee" },
  ];

  /* ── PracticeItem seed ── */
  var practiceItems = [
    {
      practiceItemId: "pi_a1_001_listen_choice",
      lessonId: "pre-a1-001",
      practiceType: "listen_choice",
      prompt: "你听到的是哪一句？",
      answer: "I'd like a coffee, please.",
      choices: ["I'd like a coffee, please.", "I'd like a tea, please.", "I'd like water, please."],
      evidenceRule: "listen_choice_correct",
    },
    {
      practiceItemId: "pi_a1_001_substitution",
      lessonId: "pre-a1-001",
      practiceType: "substitution",
      prompt: "换一种饮品",
      answer: "I'd like a tea, please.",
      choices: ["coffee", "tea", "water"],
      evidenceRule: "substitution_completed",
    },
    {
      practiceItemId: "pi_a1_005_politeness",
      lessonId: "pre-a1-005",
      practiceType: "politeness_choice",
      prompt: "哪一句更礼貌？",
      answer: "Thank you.",
      choices: ["Thanks.", "Thank you.", "Ty."],
      evidenceRule: "politeness_choice_completed",
    },
  ];

  /* ── LessonTask seed（兼容第 8 步 Lesson Task Model） ──
   * taskId / lessonId / taskType / title / instruction / expectedAction /
   * completionRule / evidenceRule / order
   */
  var lessonTasks = [
    {
      taskId: "lt_a1_001_intro",
      lessonId: "pre-a1-001",
      taskType: "intro",
      title: "今天会说",
      instruction: "展示本课目标表达",
      expectedAction: "primary_action",
      completionRule: "primary_action",
      evidenceRule: "task_completed",
      order: 1,
    },
    {
      taskId: "lt_a1_001_listen_choice",
      lessonId: "pre-a1-001",
      taskType: "listen_choice",
      title: "听辨选择",
      instruction: "听店员提问并选择正确回答",
      expectedAction: "all_listening_rounds_correct",
      completionRule: "all_listening_rounds_correct",
      evidenceRule: "listen_choice_correct",
      order: 2,
    },
    {
      taskId: "lt_a1_001_substitution",
      lessonId: "pre-a1-001",
      taskType: "substitution",
      title: "替换表达",
      instruction: "替换饮品词汇完成点单",
      expectedAction: "option_selected_and_speech_mock_over_one_second",
      completionRule: "option_selected_and_speech_mock_over_one_second",
      evidenceRule: "substitution_completed",
      order: 3,
    },
    {
      taskId: "lt_a1_001_scenario",
      lessonId: "pre-a1-001",
      taskType: "scenario_output",
      title: "场景输出",
      instruction: "在咖啡店场景中自主完成点单",
      expectedAction: "speech_mock_over_one_second",
      completionRule: "speech_mock_over_one_second",
      evidenceRule: "scenario_completed",
      order: 4,
    },
    {
      taskId: "lt_a1_005_intro",
      lessonId: "pre-a1-005",
      taskType: "intro",
      title: "今天会说",
      instruction: "展示本课目标表达",
      expectedAction: "primary_action",
      completionRule: "primary_action",
      evidenceRule: "task_completed",
      order: 1,
    },
    {
      taskId: "lt_a1_005_listen",
      lessonId: "pre-a1-005",
      taskType: "listen",
      title: "听懂输入",
      instruction: "听 Thank you 的标准发音",
      expectedAction: "playback_action",
      completionRule: "playback_action",
      evidenceRule: "task_completed",
      order: 2,
    },
    {
      taskId: "lt_a1_005_speech",
      lessonId: "pre-a1-005",
      taskType: "repeat_sentence",
      title: "跟读模仿",
      instruction: "跟读 Thank you",
      expectedAction: "speech_mock_over_one_second",
      completionRule: "speech_mock_over_one_second",
      evidenceRule: "speech_completed",
      order: 3,
    },
  ];

  /* ── Lesson seed ── */
  var lessons = [
    {
      lessonId: "pre-a1-001",
      unitId: "basic-expressions",
      title: "咖啡店 1：点一杯咖啡",
      order: 1,
      level: "pre-a1",
      goal: "能在咖啡店礼貌地说出 I'd like a coffee, please.",
      taskIds: ["lt_a1_001_intro", "lt_a1_001_listen_choice", "lt_a1_001_substitution", "lt_a1_001_scenario"],
      sentenceIds: ["s_hello_im_zhang", "s_id_like_coffee"],
      wordIds: ["w_hello", "w_im", "w_coffee", "w_please"],
      phonemeFocusIds: ["ph_ae", "ph_ai", "ph_iy"],
      practiceItemIds: ["pi_a1_001_listen_choice", "pi_a1_001_substitution"],
      readingItemIds: [],
      /* Scenario Series Metadata */
      seriesId: "coffee-shop-a1",
      seriesOrder: 1,
      scenarioId: "coffee_shop",
      coreExpressionIds: ["expr_id_like"],
      prerequisiteLessonIds: [],
      unlocksLessonIds: ["pre-a1-002"],
      reviewHookIds: ["rh_001_id_like_reuse"],
      reusedChunkIds: [],
    },
    {
      lessonId: "pre-a1-002",
      unitId: "basic-expressions",
      title: "咖啡店 2：加糖加奶",
      order: 2,
      level: "pre-a1",
      goal: "能在点单时要求加牛奶或不要糖",
      taskIds: [],
      sentenceIds: [],
      wordIds: [],
      phonemeFocusIds: [],
      practiceItemIds: [],
      readingItemIds: [],
      /* Scenario Series Metadata — metadata-only lesson */
      seriesId: "coffee-shop-a1",
      seriesOrder: 2,
      scenarioId: "coffee_shop",
      coreExpressionIds: ["expr_with_milk", "expr_no_sugar"],
      prerequisiteLessonIds: ["pre-a1-001"],
      unlocksLessonIds: ["pre-a1-003"],
      reviewHookIds: [],
      reusedChunkIds: [],
      metadataOnly: true,
    },
    {
      lessonId: "pre-a1-003",
      unitId: "basic-expressions",
      title: "咖啡店 3：问价格",
      order: 3,
      level: "pre-a1",
      goal: "能在咖啡店询问价格",
      taskIds: [],
      sentenceIds: [],
      wordIds: [],
      phonemeFocusIds: [],
      practiceItemIds: [],
      readingItemIds: [],
      /* Scenario Series Metadata — metadata-only lesson */
      seriesId: "coffee-shop-a1",
      seriesOrder: 3,
      scenarioId: "coffee_shop",
      coreExpressionIds: ["expr_how_much"],
      prerequisiteLessonIds: ["pre-a1-002"],
      unlocksLessonIds: ["pre-a1-004"],
      reviewHookIds: [],
      reusedChunkIds: [],
      metadataOnly: true,
    },
    {
      lessonId: "pre-a1-004",
      unitId: "basic-expressions",
      title: "咖啡店 4：完整点单",
      order: 4,
      level: "pre-a1",
      goal: "能完成完整咖啡店点单对话",
      taskIds: [],
      sentenceIds: [],
      wordIds: [],
      phonemeFocusIds: [],
      practiceItemIds: [],
      readingItemIds: [],
      /* Scenario Series Metadata — metadata-only lesson */
      seriesId: "coffee-shop-a1",
      seriesOrder: 4,
      scenarioId: "coffee_shop",
      coreExpressionIds: ["expr_id_like", "expr_with_milk", "expr_how_much", "expr_no_thanks"],
      prerequisiteLessonIds: ["pre-a1-003"],
      unlocksLessonIds: [],
      reviewHookIds: [],
      reusedChunkIds: ["chunk_hello", "chunk_im"],
      metadataOnly: true,
    },
    {
      lessonId: "pre-a1-005",
      unitId: "basic-expressions",
      title: "Thank you",
      order: 5,
      level: "pre-a1",
      goal: "能在日常场景中表达感谢",
      taskIds: ["lt_a1_005_intro", "lt_a1_005_listen", "lt_a1_005_speech"],
      sentenceIds: ["s_thank_you"],
      wordIds: ["w_thank_you"],
      phonemeFocusIds: ["ph_ae"],
      practiceItemIds: ["pi_a1_005_politeness"],
      readingItemIds: [],
    },
    {
      lessonId: "pre-a1-010",
      unitId: "basic-expressions",
      title: "Numbers 1-10",
      order: 6,
      level: "pre-a1",
      goal: "能说出 1-10 的英文数字",
      taskIds: [],
      sentenceIds: [],
      wordIds: [],
      phonemeFocusIds: [],
      practiceItemIds: [],
      readingItemIds: [],
    },
  ];

  /* ── Unit seed ── */
  var units = [
    {
      unitId: "basic-expressions",
      courseId: "pre-a1",
      title: "基础表达",
      order: 1,
      lessonIds: ["pre-a1-001", "pre-a1-005", "pre-a1-010"],
      scenarioId: null,
    },
  ];

  /* ── Course seed ── */
  var courses = [
    {
      courseId: "pre-a1",
      title: "Pre-A1 入门阶段",
      description: "入门级英语表达，覆盖打招呼、感谢、点单等基础场景。",
      level: "pre-a1",
      unitIds: ["basic-expressions"],
    },
  ];

  /* ── ReadingItem seed（最小占位，留待后续步骤扩展） ── */
  var readingItems = [];

  /* ── Scenario seed (v1.1) ── */
  var scenarios = [
    {
      scenarioId: "coffee_shop",
      title: "咖啡店",
      description: "在咖啡店与店员完成点单、加料、询价、结束对话等基础交流。",
      domain: "daily_life",
      commonRoles: ["staff", "customer"],
      commonIntents: ["order_drink", "customize_order", "ask_price", "finish_order"],
      relatedSeriesIds: ["coffee-shop-a1"],
    },
  ];

  /* ── Expression seed (v1.1) ──
   * 核心表达模型。pattern 表示可替换模板，slots 表示可替换槽位。
   * 严格保证冠词正确：
   *   coffee     -> a coffee
   *   tea        -> a tea
   *   iced coffee -> an iced coffee （禁止 "a iced"）
   *   water      -> water （禁止 "a water"）
   */
  var expressions = [
    {
      expressionId: "expr_id_like",
      text: "I'd like ...",
      translation: "我想要……",
      usage: "礼貌点单",
      cefrLevel: "pre-a1",
      pattern: "I'd like {article} {item}, please.",
      slots: [
        { slotName: "item", values: ["coffee", "tea", "iced coffee", "water"] },
        { slotName: "article", values: ["a", "an", ""], rule: "auto_by_item" },
      ],
      exampleSentenceIds: ["s_id_like_coffee"],
      relatedLessonIds: ["pre-a1-001", "pre-a1-004"],
      relatedSeriesIds: ["coffee-shop-a1"],
      /* 冠词规则明示，验证脚本会检查 */
      articleRules: {
        coffee: "a",
        tea: "a",
        "iced coffee": "an",
        water: "",
      },
    },
    {
      expressionId: "expr_with_milk",
      text: "With milk, please.",
      translation: "加牛奶，谢谢。",
      usage: "加牛奶",
      cefrLevel: "pre-a1",
      pattern: "With {topping}, please.",
      slots: [{ slotName: "topping", values: ["milk", "sugar", "cream"] }],
      exampleSentenceIds: [],
      relatedLessonIds: ["pre-a1-002", "pre-a1-004"],
      relatedSeriesIds: ["coffee-shop-a1"],
    },
    {
      expressionId: "expr_no_sugar",
      text: "No sugar, please.",
      translation: "不要糖，谢谢。",
      usage: "不要糖",
      cefrLevel: "pre-a1",
      pattern: "No {topping}, please.",
      slots: [{ slotName: "topping", values: ["sugar", "ice", "cream"] }],
      exampleSentenceIds: [],
      relatedLessonIds: ["pre-a1-002"],
      relatedSeriesIds: ["coffee-shop-a1"],
    },
    {
      expressionId: "expr_how_much",
      text: "How much is it?",
      translation: "多少钱？",
      usage: "询问价格",
      cefrLevel: "pre-a1",
      pattern: "How much is it?",
      slots: [],
      exampleSentenceIds: [],
      relatedLessonIds: ["pre-a1-003", "pre-a1-004"],
      relatedSeriesIds: ["coffee-shop-a1"],
    },
    {
      expressionId: "expr_no_thanks",
      text: "No, thanks.",
      translation: "不了，谢谢。",
      usage: "结束对话 / 不需要其他东西",
      cefrLevel: "pre-a1",
      pattern: "No, thanks.",
      slots: [],
      exampleSentenceIds: [],
      relatedLessonIds: ["pre-a1-004"],
      relatedSeriesIds: ["coffee-shop-a1"],
    },
  ];

  /* ── ScenarioSeries seed (v1.1) ── */
  var scenarioSeries = [
    {
      seriesId: "coffee-shop-a1",
      title: "咖啡店点单",
      description: "学会在咖啡店完成基础点单",
      scenarioId: "coffee_shop",
      cefrLevel: "pre-a1",
      lessonIds: ["pre-a1-001", "pre-a1-002", "pre-a1-003", "pre-a1-004"],
      coreExpressionIds: ["expr_id_like", "expr_with_milk", "expr_no_sugar", "expr_how_much", "expr_no_thanks"],
      targetOutcome: "能在咖啡店完成基础点单、加糖加奶、询问价格和结束对话。",
      estimatedTotalMinutes: 40,
      order: 1,
      metadata: {
        author: "seed",
        createdAt: "2026-07-05",
      },
    },
  ];

  /* ── ReviewHook seed (v1.1) ──
   * ReviewHooks 只是内容关系标签，不做调度、不计算 dueReview、不做 review budget。
   * 调度逻辑属于第 13 步 Memory Scheduling。
   */
  var reviewHooks = [
    {
      reviewHookId: "rh_001_id_like_reuse",
      sourceLessonId: "pre-a1-001",
      targetExpressionId: "expr_id_like",
      targetWordIds: ["w_coffee", "w_please"],
      hookType: "expression_reuse",
      recommendedContext: "coffee_shop",
      difficultyWeight: 0.3,
    },
    {
      reviewHookId: "rh_002_with_milk_reuse",
      sourceLessonId: "pre-a1-002",
      targetExpressionId: "expr_with_milk",
      targetWordIds: [],
      hookType: "expression_reuse",
      recommendedContext: "coffee_shop",
      difficultyWeight: 0.4,
    },
    {
      reviewHookId: "rh_003_how_much_grammar",
      sourceLessonId: "pre-a1-003",
      targetExpressionId: "expr_how_much",
      targetWordIds: [],
      hookType: "grammar_pattern",
      recommendedContext: "coffee_shop",
      difficultyWeight: 0.5,
    },
  ];

  /* Cross-Lesson Recall Network v1: content relationships only, no scheduling. */
  var RECALL_NODE_TYPES = [
    "expression", "word", "grammar_pattern", "scenario_skill", "phoneme", "microtask_skill"
  ];
  var RECALL_RELATION_TYPES = [
    "expression_reuse", "word_reuse", "grammar_pattern_reuse", "scenario_transfer",
    "skill_reinforcement", "pronunciation_reuse", "communicative_function_reuse",
    "scenario_flow_reuse", "politeness_strategy_reuse", "grammar_transformation", "intent_transfer"
  ];
  var RECALL_REASONS = [
    "same_pattern", "same_expression", "same_scenario", "near_scenario",
    "weakness_reinforcement", "high_value_reuse"
  ];

  var recallNodes = [
    {
      nodeId: "recall-node-id-like-coffee",
      nodeType: "expression",
      targetId: "expr_id_like",
      label: "I'd like a coffee, please.",
      cefrLevel: "pre-a1",
      relatedLessonIds: ["pre-a1-001"],
      relatedSeriesIds: ["coffee-shop-a1"],
      metadata: { variant: "coffee" },
    },
    {
      nodeId: "recall-node-id-like-iced-coffee",
      nodeType: "expression",
      targetId: "expr_id_like",
      label: "I'd like an iced coffee, please.",
      cefrLevel: "pre-a1",
      relatedLessonIds: ["pre-a1-004"],
      relatedSeriesIds: ["coffee-shop-a1"],
      metadata: { variant: "iced coffee" },
    },
    {
      nodeId: "recall-node-with-milk",
      nodeType: "expression",
      targetId: "expr_with_milk",
      label: "With milk, please.",
      cefrLevel: "pre-a1",
      relatedLessonIds: ["pre-a1-002", "pre-a1-004"],
      relatedSeriesIds: ["coffee-shop-a1"],
    },
    {
      nodeId: "recall-node-word-coffee",
      nodeType: "word",
      targetId: "w_coffee",
      label: "coffee",
      cefrLevel: "pre-a1",
      relatedLessonIds: ["pre-a1-001", "pre-a1-004"],
      relatedSeriesIds: ["coffee-shop-a1"],
    },
    {
      nodeId: "recall-node-word-iced-coffee",
      nodeType: "word",
      targetId: "lex_iced_coffee",
      label: "iced coffee",
      cefrLevel: "pre-a1",
      relatedLessonIds: ["pre-a1-004"],
      relatedSeriesIds: ["coffee-shop-a1"],
    },
    {
      nodeId: "recall-node-word-water",
      nodeType: "word",
      targetId: "lex_water",
      label: "water",
      cefrLevel: "pre-a1",
      relatedLessonIds: ["pre-a1-001", "pre-a1-004"],
      relatedSeriesIds: ["coffee-shop-a1"],
    },
    {
      nodeId: "recall-node-word-please",
      nodeType: "word",
      targetId: "w_please",
      label: "please",
      cefrLevel: "pre-a1",
      relatedLessonIds: ["pre-a1-001", "pre-a1-002", "pre-a1-004"],
      relatedSeriesIds: ["coffee-shop-a1"],
    },
    {
      nodeId: "recall-node-grammar-id-like-item",
      nodeType: "grammar_pattern",
      targetId: "grammar_id_like_item_please",
      label: "I'd like {item}, please.",
      cefrLevel: "pre-a1",
      relatedLessonIds: ["pre-a1-001", "pre-a1-004"],
      relatedSeriesIds: ["coffee-shop-a1"],
    },
    {
      nodeId: "recall-node-skill-polite-ordering",
      nodeType: "scenario_skill",
      targetId: "polite_ordering",
      label: "polite_ordering",
      cefrLevel: "pre-a1",
      relatedLessonIds: ["pre-a1-001", "pre-a1-002", "pre-a1-004"],
      relatedSeriesIds: ["coffee-shop-a1"],
    },
    {
      nodeId: "recall-node-skill-customize-order",
      nodeType: "scenario_skill",
      targetId: "customize_order",
      label: "customize_order",
      cefrLevel: "pre-a1",
      relatedLessonIds: ["pre-a1-002", "pre-a1-004"],
      relatedSeriesIds: ["coffee-shop-a1"],
    },
  ];

  var recallEdges = [
    { edgeId: "recall-edge-expression-pattern", fromNodeId: "recall-node-id-like-coffee", toNodeId: "recall-node-id-like-iced-coffee", relationType: "expression_reuse", sourceLessonId: "pre-a1-001", targetLessonId: "pre-a1-004", strength: 1, reason: "same_pattern" },
    { edgeId: "recall-edge-word-coffee-iced", fromNodeId: "recall-node-word-coffee", toNodeId: "recall-node-word-iced-coffee", relationType: "word_reuse", sourceLessonId: "pre-a1-001", targetLessonId: "pre-a1-004", strength: 0.8, reason: "same_scenario" },
    { edgeId: "recall-edge-word-coffee-water", fromNodeId: "recall-node-word-coffee", toNodeId: "recall-node-word-water", relationType: "word_reuse", sourceLessonId: "pre-a1-001", targetLessonId: "pre-a1-004", strength: 0.7, reason: "near_scenario" },
    { edgeId: "recall-edge-grammar-reuse", fromNodeId: "recall-node-grammar-id-like-item", toNodeId: "recall-node-id-like-iced-coffee", relationType: "grammar_pattern_reuse", sourceLessonId: "pre-a1-001", targetLessonId: "pre-a1-004", strength: 1, reason: "same_pattern" },
    { edgeId: "recall-edge-scenario-transfer", fromNodeId: "recall-node-id-like-coffee", toNodeId: "recall-node-skill-polite-ordering", relationType: "scenario_transfer", sourceLessonId: "pre-a1-001", targetLessonId: "pre-a1-004", strength: 0.9, reason: "same_scenario" },
    { edgeId: "recall-edge-communicative-function", fromNodeId: "recall-node-id-like-coffee", toNodeId: "recall-node-with-milk", relationType: "communicative_function_reuse", sourceLessonId: "pre-a1-001", targetLessonId: "pre-a1-002", strength: 0.8, reason: "high_value_reuse" },
    { edgeId: "recall-edge-scenario-flow", fromNodeId: "recall-node-skill-polite-ordering", toNodeId: "recall-node-skill-customize-order", relationType: "scenario_flow_reuse", sourceLessonId: "pre-a1-001", targetLessonId: "pre-a1-002", strength: 0.8, reason: "same_scenario" },
    { edgeId: "recall-edge-politeness", fromNodeId: "recall-node-word-please", toNodeId: "recall-node-skill-polite-ordering", relationType: "politeness_strategy_reuse", sourceLessonId: "pre-a1-001", targetLessonId: "pre-a1-004", strength: 0.9, reason: "high_value_reuse" },
    { edgeId: "recall-edge-grammar-transform", fromNodeId: "recall-node-grammar-id-like-item", toNodeId: "recall-node-with-milk", relationType: "grammar_transformation", sourceLessonId: "pre-a1-001", targetLessonId: "pre-a1-002", strength: 0.6, reason: "near_scenario" },
    { edgeId: "recall-edge-intent-transfer", fromNodeId: "recall-node-id-like-coffee", toNodeId: "recall-node-with-milk", relationType: "intent_transfer", sourceLessonId: "pre-a1-001", targetLessonId: "pre-a1-004", strength: 0.7, reason: "same_scenario" },
    { edgeId: "recall-edge-skill-reinforcement", fromNodeId: "recall-node-skill-polite-ordering", toNodeId: "recall-node-word-please", relationType: "skill_reinforcement", sourceLessonId: "pre-a1-002", targetLessonId: "pre-a1-004", strength: 0.8, reason: "weakness_reinforcement" },
  ];

  /* ── 索引与查询 API ── */
  function indexBy(list, key) {
    var map = {};
    for (var i = 0; i < list.length; i++) {
      map[list[i][key]] = list[i];
    }
    return map;
  }

  var courseById = indexBy(courses, "courseId");
  var unitById = indexBy(units, "unitId");
  var lessonById = indexBy(lessons, "lessonId");
  var taskById = indexBy(lessonTasks, "taskId");
  var sentenceById = indexBy(sentences, "sentenceId");
  var wordById = indexBy(words, "wordId");
  var phonemeById = indexBy(phonemeFocuses, "phonemeId");
  var practiceItemById = indexBy(practiceItems, "practiceItemId");
  var readingItemById = indexBy(readingItems, "readingItemId");
  /* v1.1 indices */
  var scenarioById = indexBy(scenarios, "scenarioId");
  var seriesById = indexBy(scenarioSeries, "seriesId");
  var expressionById = indexBy(expressions, "expressionId");
  var reviewHookById = indexBy(reviewHooks, "reviewHookId");
  var recallNodeById = indexBy(recallNodes, "nodeId");

  function getCourse(courseId) { return courseById[courseId] || null; }
  function getUnit(unitId) { return unitById[unitId] || null; }
  function getLesson(lessonId) { return lessonById[lessonId] || null; }
  function getLessonTask(taskId) { return taskById[taskId] || null; }
  function getSentence(sentenceId) { return sentenceById[sentenceId] || null; }
  function getWord(wordId) { return wordById[wordId] || null; }
  function getPhonemeFocus(phonemeId) { return phonemeById[phonemeId] || null; }
  function getPracticeItem(practiceItemId) { return practiceItemById[practiceItemId] || null; }
  function getReadingItem(readingItemId) { return readingItemById[readingItemId] || null; }
  /* v1.1 query functions */
  function getScenario(scenarioId) { return scenarioById[scenarioId] || null; }
  function getScenarioSeries(seriesId) { return seriesById[seriesId] || null; }
  function getExpression(expressionId) { return expressionById[expressionId] || null; }
  function getReviewHook(reviewHookId) { return reviewHookById[reviewHookId] || null; }
  function getRecallNodes() { return recallNodes.slice(); }
  function getRecallEdges() { return recallEdges.slice(); }

  function buildRecallLinks(nodeFilter, edgeFilter) {
    var matchedNodes = recallNodes.filter(nodeFilter);
    var nodeIds = new Set(matchedNodes.map(function (node) { return node.nodeId; }));
    var matchedEdges = recallEdges.filter(function (edge) {
      return edgeFilter(edge) || nodeIds.has(edge.fromNodeId) || nodeIds.has(edge.toNodeId);
    });
    matchedEdges.forEach(function (edge) {
      nodeIds.add(edge.fromNodeId);
      nodeIds.add(edge.toNodeId);
    });
    return {
      nodes: recallNodes.filter(function (node) { return nodeIds.has(node.nodeId); }),
      edges: matchedEdges.slice(),
    };
  }

  function getRecallLinksForLesson(lessonId) {
    return buildRecallLinks(
      function (node) { return node.relatedLessonIds.indexOf(lessonId) !== -1; },
      function (edge) { return edge.sourceLessonId === lessonId || edge.targetLessonId === lessonId; }
    );
  }

  function getRecallLinksForExpression(expressionId) {
    return buildRecallLinks(
      function (node) { return node.nodeType === "expression" && node.targetId === expressionId; },
      function () { return false; }
    );
  }

  function getRecallLinksForSeries(seriesId) {
    return buildRecallLinks(
      function (node) { return node.relatedSeriesIds.indexOf(seriesId) !== -1; },
      function () { return false; }
    );
  }

  function getTasksByLesson(lessonId) {
    return lessonTasks.filter(function (t) { return t.lessonId === lessonId; });
  }

  function getPracticeItemsByLesson(lessonId) {
    return practiceItems.filter(function (p) { return p.lessonId === lessonId; });
  }

  function getLessonsByUnit(unitId) {
    return lessons.filter(function (l) { return l.unitId === unitId; });
  }

  function getUnitsByCourse(courseId) {
    return units.filter(function (u) { return u.courseId === courseId; });
  }

  /* v1.1 series query functions */
  function getLessonsBySeries(seriesId) {
    return lessons.filter(function (l) { return l.seriesId === seriesId; });
  }

  function getExpressionsBySeries(seriesId) {
    return expressions.filter(function (e) { return e.relatedSeriesIds.indexOf(seriesId) !== -1; });
  }

  function getReviewHooksByLesson(lessonId) {
    return reviewHooks.filter(function (h) { return h.sourceLessonId === lessonId; });
  }

  /* ── 关系完整性校验 ── */
  function validateRelations() {
    var errors = [];

    for (var i = 0; i < lessons.length; i++) {
      var lesson = lessons[i];
      var lessonLabel = "lesson:" + lesson.lessonId;

      for (var j = 0; j < lesson.taskIds.length; j++) {
        var task = taskById[lesson.taskIds[j]];
        if (!task) {
          errors.push(lessonLabel + ".taskIds[" + j + "] -> " + lesson.taskIds[j] + " not found");
        } else if (task.lessonId !== lesson.lessonId) {
          errors.push(lessonLabel + ".taskIds[" + j + "] -> task.lessonId mismatch (" + task.lessonId + ")");
        }
      }

      for (var k = 0; k < lesson.sentenceIds.length; k++) {
        if (!sentenceById[lesson.sentenceIds[k]]) {
          errors.push(lessonLabel + ".sentenceIds[" + k + "] -> " + lesson.sentenceIds[k] + " not found");
        }
      }

      for (var m = 0; m < lesson.wordIds.length; m++) {
        if (!wordById[lesson.wordIds[m]]) {
          errors.push(lessonLabel + ".wordIds[" + m + "] -> " + lesson.wordIds[m] + " not found");
        }
      }

      for (var n = 0; n < lesson.phonemeFocusIds.length; n++) {
        if (!phonemeById[lesson.phonemeFocusIds[n]]) {
          errors.push(lessonLabel + ".phonemeFocusIds[" + n + "] -> " + lesson.phonemeFocusIds[n] + " not found");
        }
      }

      for (var p = 0; p < lesson.practiceItemIds.length; p++) {
        var pi = practiceItemById[lesson.practiceItemIds[p]];
        if (!pi) {
          errors.push(lessonLabel + ".practiceItemIds[" + p + "] -> " + lesson.practiceItemIds[p] + " not found");
        } else if (pi.lessonId !== lesson.lessonId) {
          errors.push(lessonLabel + ".practiceItemIds[" + p + "] -> practiceItem.lessonId mismatch (" + pi.lessonId + ")");
        }
      }
    }

    for (var t = 0; t < lessonTasks.length; t++) {
      if (!lessonById[lessonTasks[t].lessonId]) {
        errors.push("task:" + lessonTasks[t].taskId + " -> lessonId " + lessonTasks[t].lessonId + " not found");
      }
    }

    for (var u = 0; u < units.length; u++) {
      var unit = units[u];
      if (!courseById[unit.courseId]) {
        errors.push("unit:" + unit.unitId + " -> courseId " + unit.courseId + " not found");
      }
      for (var ul = 0; ul < unit.lessonIds.length; ul++) {
        if (!lessonById[unit.lessonIds[ul]]) {
          errors.push("unit:" + unit.unitId + ".lessonIds[" + ul + "] -> " + unit.lessonIds[ul] + " not found");
        }
      }
    }

    /* v1.1: ScenarioSeries relation checks */
    for (var s = 0; s < scenarioSeries.length; s++) {
      var series = scenarioSeries[s];
      var seriesLabel = "series:" + series.seriesId;
      if (!scenarioById[series.scenarioId]) {
        errors.push(seriesLabel + " -> scenarioId " + series.scenarioId + " not found");
      }
      for (var sl = 0; sl < series.lessonIds.length; sl++) {
        if (!lessonById[series.lessonIds[sl]]) {
          errors.push(seriesLabel + ".lessonIds[" + sl + "] -> " + series.lessonIds[sl] + " not found");
        }
      }
      for (var se = 0; se < series.coreExpressionIds.length; se++) {
        if (!expressionById[series.coreExpressionIds[se]]) {
          errors.push(seriesLabel + ".coreExpressionIds[" + se + "] -> " + series.coreExpressionIds[se] + " not found");
        }
      }
    }

    /* v1.1: Lesson series metadata relation checks */
    for (var lm = 0; lm < lessons.length; lm++) {
      var lsn = lessons[lm];
      if (!lsn.seriesId) continue;
      var lsnLabel = "lesson:" + lsn.lessonId;
      if (!seriesById[lsn.seriesId]) {
        errors.push(lsnLabel + " -> seriesId " + lsn.seriesId + " not found");
      }
      for (var pr = 0; pr < lsn.prerequisiteLessonIds.length; pr++) {
        if (!lessonById[lsn.prerequisiteLessonIds[pr]]) {
          errors.push(lsnLabel + ".prerequisiteLessonIds[" + pr + "] -> " + lsn.prerequisiteLessonIds[pr] + " not found");
        }
      }
      for (var ul2 = 0; ul2 < lsn.unlocksLessonIds.length; ul2++) {
        if (!lessonById[lsn.unlocksLessonIds[ul2]]) {
          errors.push(lsnLabel + ".unlocksLessonIds[" + ul2 + "] -> " + lsn.unlocksLessonIds[ul2] + " not found");
        }
      }
      for (var ce = 0; ce < lsn.coreExpressionIds.length; ce++) {
        if (!expressionById[lsn.coreExpressionIds[ce]]) {
          errors.push(lsnLabel + ".coreExpressionIds[" + ce + "] -> " + lsn.coreExpressionIds[ce] + " not found");
        }
      }
    }

    /* v1.1: Expression relation checks */
    for (var ex = 0; ex < expressions.length; ex++) {
      var expr = expressions[ex];
      var exprLabel = "expression:" + expr.expressionId;
      for (var erl = 0; erl < expr.relatedLessonIds.length; erl++) {
        if (!lessonById[expr.relatedLessonIds[erl]]) {
          errors.push(exprLabel + ".relatedLessonIds[" + erl + "] -> " + expr.relatedLessonIds[erl] + " not found");
        }
      }
      for (var ers = 0; ers < expr.relatedSeriesIds.length; ers++) {
        if (!seriesById[expr.relatedSeriesIds[ers]]) {
          errors.push(exprLabel + ".relatedSeriesIds[" + ers + "] -> " + expr.relatedSeriesIds[ers] + " not found");
        }
      }
    }

    /* v1.1: ReviewHook relation checks */
    for (var rh = 0; rh < reviewHooks.length; rh++) {
      var hook = reviewHooks[rh];
      var hookLabel = "reviewHook:" + hook.reviewHookId;
      if (!lessonById[hook.sourceLessonId]) {
        errors.push(hookLabel + " -> sourceLessonId " + hook.sourceLessonId + " not found");
      }
      if (!expressionById[hook.targetExpressionId]) {
        errors.push(hookLabel + " -> targetExpressionId " + hook.targetExpressionId + " not found");
      }
    }

    for (var rn = 0; rn < recallNodes.length; rn++) {
      var recallNode = recallNodes[rn];
      if (RECALL_NODE_TYPES.indexOf(recallNode.nodeType) === -1) {
        errors.push("recallNode:" + recallNode.nodeId + " -> invalid nodeType " + recallNode.nodeType);
      }
    }
    for (var re = 0; re < recallEdges.length; re++) {
      var recallEdge = recallEdges[re];
      if (!recallNodeById[recallEdge.fromNodeId] || !recallNodeById[recallEdge.toNodeId]) {
        errors.push("recallEdge:" + recallEdge.edgeId + " -> unresolved node");
      }
      if (RECALL_RELATION_TYPES.indexOf(recallEdge.relationType) === -1) {
        errors.push("recallEdge:" + recallEdge.edgeId + " -> invalid relationType " + recallEdge.relationType);
      }
      if (RECALL_REASONS.indexOf(recallEdge.reason) === -1) {
        errors.push("recallEdge:" + recallEdge.edgeId + " -> invalid reason " + recallEdge.reason);
      }
    }

    return { valid: errors.length === 0, errors: errors };
  }

  var api = {
    DOMAIN_VERSION: DOMAIN_VERSION,
    courses: courses,
    units: units,
    lessons: lessons,
    lessonTasks: lessonTasks,
    sentences: sentences,
    words: words,
    phonemeFocuses: phonemeFocuses,
    dialogueLines: dialogueLines,
    practiceItems: practiceItems,
    readingItems: readingItems,
    /* v1.1 models */
    scenarios: scenarios,
    scenarioSeries: scenarioSeries,
    expressions: expressions,
    reviewHooks: reviewHooks,
    recallNodes: recallNodes,
    recallEdges: recallEdges,
    RECALL_NODE_TYPES: RECALL_NODE_TYPES,
    RECALL_RELATION_TYPES: RECALL_RELATION_TYPES,
    RECALL_REASONS: RECALL_REASONS,
    getCourse: getCourse,
    getUnit: getUnit,
    getLesson: getLesson,
    getLessonTask: getLessonTask,
    getSentence: getSentence,
    getWord: getWord,
    getPhonemeFocus: getPhonemeFocus,
    getPracticeItem: getPracticeItem,
    getReadingItem: getReadingItem,
    /* v1.1 query functions */
    getScenario: getScenario,
    getScenarioSeries: getScenarioSeries,
    getExpression: getExpression,
    getReviewHook: getReviewHook,
    getRecallNodes: getRecallNodes,
    getRecallEdges: getRecallEdges,
    getRecallLinksForLesson: getRecallLinksForLesson,
    getRecallLinksForExpression: getRecallLinksForExpression,
    getRecallLinksForSeries: getRecallLinksForSeries,
    getTasksByLesson: getTasksByLesson,
    getPracticeItemsByLesson: getPracticeItemsByLesson,
    getLessonsByUnit: getLessonsByUnit,
    getUnitsByCourse: getUnitsByCourse,
    /* v1.1 series query functions */
    getLessonsBySeries: getLessonsBySeries,
    getExpressionsBySeries: getExpressionsBySeries,
    getReviewHooksByLesson: getReviewHooksByLesson,
    validateRelations: validateRelations,
  };

  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (typeof window !== "undefined") window.CourseContentDomain = api;
})();
