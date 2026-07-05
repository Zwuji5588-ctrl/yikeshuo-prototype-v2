(function () {
  "use strict";

  /* ── Flutter-ready Model Contract v1 ──
   * 把当前 Web 原型中已稳定的业务模型、内容模型、学习状态模型、练习资源模型、
   * mock 边界模型，整理成 Flutter 可以直接参考和迁移的数据模型契约。
   *
   * 设计目标：
   * 1. 不生成 Flutter 项目 / Dart 文件。
   * 2. 不改 UI / 不改业务运行逻辑。
   * 3. 只输出模型契约，供第 19 步 Flutter Scaffold 使用。
   */

  var CONTRACT_VERSION = "1.0.0";

  /* ── Enums ── */
  var ENUMS = Object.freeze({
    /* Lesson Task */
    taskType: ["scene_intro", "listening_input", "key_breakdown", "imitation", "substitution", "speaking_output", "feedback_review"],
    feedbackType: ["immediate", "delayed", "none"],
    internalLearningPhase: ["perception", "recognition", "reproduction", "production", "reinforcement"],

    /* Learning Evidence */
    evidenceEventType: ["lesson_started", "task_started", "speech_completed", "listen_choice_correct", "listen_choice_wrong", "substitution_completed", "scenario_completed", "lesson_completed"],

    /* Course Content */
    partOfSpeech: ["noun", "verb", "adjective", "adverb", "pronoun", "preposition", "conjunction", "interjection", "contraction", "expression"],
    cefrLevel: ["pre-a1", "a1", "a2", "b1", "b2", "c1", "c2"],
    scenarioRole: ["staff", "customer", "student", "teacher", "friend", "stranger"],
    hookType: ["expression_review", "vocabulary_review", "grammar_review", "pronunciation_review", "scenario_recall", "dialogue_recall"],

    /* Learning State */
    weaknessType: ["pronunciation", "vocabulary", "grammar", "expression", "listening", "speaking"],
    severityLevel: ["low", "medium", "high", "critical"],
    recommendationType: ["rescue_pack", "light_review", "targeted_practice", "expression_drill", "scenario_replay", "chunk_recall"],
    scoreLevel: ["excellent", "good", "fair", "poor"],
    completionStatus: ["mastered", "passed", "partial", "failed"],
    reviewStatus: ["due", "completed", "skipped", "expired"],

    /* Reinforcement */
    sourceType: ["learning_event", "weak_chunk", "review_hook", "expression", "lesson"],
    targetType: ["expression", "word", "grammar_pattern", "scenario", "phoneme", "microtask_skill"],
    suggestedSurface: ["practice", "in_lesson", "light_review"],
    schedulingReason: ["recent_wrong", "weak_chunk", "due_review", "high_value_expression", "scenario_related", "review_hook", "not_due"],
    reinforcementStrategy: ["inline_hint", "pre_task_warmup", "post_task_reinforce", "scenario_recall", "expression_drill", "chunk_recall", "cross_lesson_bridge", "targeted_practice"],

    /* Practice Resource */
    practiceResourceType: ["rescue_pack", "light_review", "expression_drill", "pronunciation_practice", "vocabulary_quiz", "grammar_exercise", "scenario_replay", "chunk_recall", "listen_choice", "substitution"],
    practiceSourceType: ["weakness", "rescue_pack", "light_review", "completed_due", "learning_event", "review_hook", "expression", "scenario", "recall_node"],
    practiceType: ["listen_choice", "substitution", "imitation", "speaking", "fill_blank", "choice", "record", "text"],

    /* Mock Capability */
    mockCategory: ["speech_mock", "ai_mock", "learning_data_mock", "practice_mock", "content_seed_mock", "entitlement_mock", "reading_mock", "backend_mock", "payment_mock", "storage_mock"],
    mockStatus: ["mock", "seed", "placeholder", "local_only", "future_integration_required"],
    mockOwner: ["client", "backend", "asr_provider", "ai_provider", "payment_provider", "content_team"],
    riskLevel: ["low", "medium", "high", "critical"],
  });

  /* ── Model Definitions ── */
  var MODELS = Object.freeze([
    /* ═══════════════════════════════════════════════════════════════
     * 1. Lesson Task Model
     * ═══════════════════════════════════════════════════════════════ */
    {
      name: "LessonTask",
      group: "lesson_task",
      fields: {
        taskId: { type: "String", required: true, description: "Unique task identifier" },
        lessonId: { type: "String", required: true, description: "Parent lesson identifier" },
        taskType: { type: "String", required: true, enum: "taskType", description: "Seven-step lesson task type" },
        title: { type: "String", required: true, description: "User-facing task title" },
        instruction: { type: "String", required: true, description: "Task instruction text" },
        expectedAction: { type: "String", required: true, description: "Expected user action (e.g. listen, speak, choose)" },
        completionRule: { type: "String", required: true, description: "Rule for determining task completion" },
        evidenceRule: { type: "String", required: true, description: "Rule for mapping to evidence event type" },
        order: { type: "int", required: true, description: "Task order within lesson" },
        microTask: { type: "String?", required: false, description: "Micro-task identifier (18 micro-tasks)" },
        requiresSpeechMock: { type: "bool", required: false, description: "Whether task requires speech mock capability" },
        feedbackType: { type: "String", required: false, enum: "feedbackType", description: "Feedback delivery timing" },
        estimatedSeconds: { type: "int", required: false, description: "Estimated completion time in seconds" },
        learningObjective: { type: "String", required: false, description: "Learning objective description" },
        internalLearningPhase: { type: "String", required: false, enum: "internalLearningPhase", description: "Internal learning phase (hidden from user)" },
      },
      sample: {
        taskId: "t001",
        lessonId: "pre-a1-001",
        taskType: "listening_input",
        title: "听听看",
        instruction: "请仔细听，然后选择你听到的句子。",
        expectedAction: "listen_choice",
        completionRule: "listen_choice_completed",
        evidenceRule: "listen_choice_correct",
        order: 1,
        microTask: null,
        requiresSpeechMock: false,
        feedbackType: "immediate",
        estimatedSeconds: 60,
        learningObjective: "识别问候语",
        internalLearningPhase: "perception",
      },
      flutterNotes: "In Flutter, map to a sealed class or freezed union per taskType. Each taskType can have its own widget builder. completionRule and evidenceRule are strings for flexibility; Flutter can use enum or sealed class.",
    },

    /* ═══════════════════════════════════════════════════════════════
     * 2. Learning Evidence Model
     * ═══════════════════════════════════════════════════════════════ */
    {
      name: "LearningEvidenceEvent",
      group: "learning_evidence",
      fields: {
        id: { type: "String", required: true, description: "Unique event identifier (UUID)" },
        type: { type: "String", required: true, enum: "evidenceEventType", description: "Evidence event type" },
        timestamp: { type: "String", required: true, description: "ISO 8601 timestamp" },
        source: { type: "String", required: true, description: "Source module (e.g. lesson-session-shell)" },
        lessonId: { type: "String", required: true, description: "Related lesson identifier" },
        taskId: { type: "String?", required: false, description: "Related task identifier" },
        taskType: { type: "String?", required: false, description: "Task type when event occurred" },
        targetText: { type: "String?", required: false, description: "Target text for speech events" },
        learningObjective: { type: "String?", required: false, description: "Learning objective context" },
        internalLearningPhase: { type: "String?", required: false, enum: "internalLearningPhase", description: "Internal learning phase" },
        result: { type: "String?", required: false, description: "Event result (correct, wrong, completed)" },
        metadata: { type: "Map?", required: false, description: "Additional event metadata" },
        createdAt: { type: "String", required: true, description: "Creation timestamp" },
      },
      sample: {
        id: "evt_abc123",
        type: "speech_completed",
        timestamp: "2026-07-05T12:00:00.000Z",
        source: "lesson-session-shell",
        lessonId: "pre-a1-001",
        taskId: "t004",
        taskType: "imitation",
        targetText: "I'd like a coffee, please.",
        learningObjective: "点餐表达",
        internalLearningPhase: "reproduction",
        result: "correct",
        metadata: { score: 85, durationMs: 3200 },
        createdAt: "2026-07-05T12:00:00.000Z",
      },
      flutterNotes: "In Flutter, use a data class with JSON serialization. Events are append-only; store in a local database (e.g. drift/sqflite). The event pipeline is read-only for analytics and scheduling engines.",
    },

    /* ═══════════════════════════════════════════════════════════════
     * 3. Course Content Domain Model
     * ═══════════════════════════════════════════════════════════════ */
    {
      name: "Course",
      group: "course_content",
      fields: {
        courseId: { type: "String", required: true },
        title: { type: "String", required: true },
        description: { type: "String", required: true },
        level: { type: "String", required: true, enum: "cefrLevel" },
        unitIds: { type: "List<String>", required: true },
      },
      sample: { courseId: "pre-a1-course", title: "Pre-A1 Starter", description: "入门课程", level: "pre-a1", unitIds: ["unit-001"] },
      flutterNotes: "Top-level course model. Flutter can use a data class. Courses contain Units; Units contain Lessons.",
    },
    {
      name: "Unit",
      group: "course_content",
      fields: {
        unitId: { type: "String", required: true },
        courseId: { type: "String", required: true },
        title: { type: "String", required: true },
        order: { type: "int", required: true },
        lessonIds: { type: "List<String>", required: true },
        scenarioId: { type: "String?", required: false },
      },
      sample: { unitId: "unit-001", courseId: "pre-a1-course", title: "Unit 1: Greetings", order: 1, lessonIds: ["pre-a1-001", "pre-a1-002"], scenarioId: null },
      flutterNotes: "Intermediate grouping entity. order drives UI sequencing.",
    },
    {
      name: "Lesson",
      group: "course_content",
      fields: {
        lessonId: { type: "String", required: true },
        unitId: { type: "String", required: true },
        title: { type: "String", required: true },
        order: { type: "int", required: true },
        level: { type: "String", required: true, enum: "cefrLevel" },
        goal: { type: "String", required: true },
        taskIds: { type: "List<String>", required: true },
        sentenceIds: { type: "List<String>", required: false },
        wordIds: { type: "List<String>", required: false },
        phonemeFocusIds: { type: "List<String>", required: false },
        practiceItemIds: { type: "List<String>", required: false },
        readingItemIds: { type: "List<String>", required: false },
        seriesId: { type: "String?", required: false },
        seriesOrder: { type: "int?", required: false },
        scenarioId: { type: "String?", required: false },
        coreExpressionIds: { type: "List<String>?", required: false },
        prerequisiteLessonIds: { type: "List<String>?", required: false },
        unlocksLessonIds: { type: "List<String>?", required: false },
        reviewHookIds: { type: "List<String>?", required: false },
        reusedChunkIds: { type: "List<String>?", required: false },
      },
      sample: {
        lessonId: "pre-a1-001", unitId: "unit-001", title: "Greetings", order: 1, level: "pre-a1",
        goal: "学会打招呼和自我介绍", taskIds: ["t001", "t002", "t003", "t004"],
        sentenceIds: ["s_hello_im_zhang"], wordIds: ["w_hello", "w_im"],
        seriesId: "coffee-shop-a1", seriesOrder: 1, scenarioId: "coffee_shop",
        coreExpressionIds: ["ex_id_like"], prerequisiteLessonIds: [], unlocksLessonIds: ["pre-a1-002"],
      },
      flutterNotes: "Central entity. Contains metadata for scenario series, prerequisites, and review hooks. taskIds reference LessonTask entities.",
    },
    {
      name: "LessonTaskContent",
      group: "course_content",
      fields: {
        taskId: { type: "String", required: true },
        lessonId: { type: "String", required: true },
        taskType: { type: "String", required: true, enum: "taskType" },
        title: { type: "String", required: true },
        instruction: { type: "String", required: true },
        expectedAction: { type: "String", required: true },
        completionRule: { type: "String", required: true },
        evidenceRule: { type: "String", required: true },
        order: { type: "int", required: true },
      },
      sample: { taskId: "t001", lessonId: "pre-a1-001", taskType: "listening_input", title: "听听看", instruction: "请仔细听，然后选择你听到的句子。", expectedAction: "listen_choice", completionRule: "listen_choice_completed", evidenceRule: "listen_choice_correct", order: 1 },
      flutterNotes: "Cross-reference with Lesson Task Model group. This is the minimal course-content version. The separate LessonTask model in lesson_task group has richer fields (microTask, requiresSpeechMock, etc.).",
    },
    {
      name: "Sentence",
      group: "course_content",
      fields: {
        sentenceId: { type: "String", required: true },
        text: { type: "String", required: true },
        translation: { type: "String", required: true },
        audioKey: { type: "String?", required: false },
        phonemeFocusIds: { type: "List<String>?", required: false },
        wordIds: { type: "List<String>?", required: false },
      },
      sample: { sentenceId: "s_hello_im_zhang", text: "Hello, I'm Zhang.", translation: "你好，我是张。", audioKey: null, phonemeFocusIds: ["ph_ae"], wordIds: ["w_hello", "w_im"] },
      flutterNotes: "Sentence data for lesson content. audioKey is null in mock mode; maps to TTS or audio asset in production.",
    },
    {
      name: "Word",
      group: "course_content",
      fields: {
        wordId: { type: "String", required: true },
        text: { type: "String", required: true },
        translation: { type: "String", required: true },
        partOfSpeech: { type: "String?", required: false, enum: "partOfSpeech" },
        level: { type: "String?", required: false, enum: "cefrLevel" },
        exampleSentenceIds: { type: "List<String>?", required: false },
      },
      sample: { wordId: "w_coffee", text: "coffee", translation: "咖啡", partOfSpeech: "noun", level: "pre-a1", exampleSentenceIds: [] },
      flutterNotes: "Vocabulary item. Links to example sentences. Flutter can use for vocabulary list and flashcard features.",
    },
    {
      name: "Expression",
      group: "course_content",
      fields: {
        expressionId: { type: "String", required: true },
        text: { type: "String", required: true },
        translation: { type: "String", required: true },
        usage: { type: "String", required: true },
        cefrLevel: { type: "String", required: true, enum: "cefrLevel" },
        pattern: { type: "String?", required: false },
        slots: { type: "List<String>?", required: false },
        exampleSentenceIds: { type: "List<String>?", required: false },
        relatedLessonIds: { type: "List<String>?", required: false },
        relatedSeriesIds: { type: "List<String>?", required: false },
      },
      sample: { expressionId: "ex_id_like", text: "I'd like ...", translation: "我想要...", usage: "在咖啡店点餐", cefrLevel: "pre-a1", pattern: "I'd like {item}, please.", slots: ["item"], relatedLessonIds: ["pre-a1-001"], relatedSeriesIds: ["coffee-shop-a1"] },
      flutterNotes: "Key expression for scenario-based learning. pattern and slots support template-based substitution drills.",
    },
    {
      name: "Scenario",
      group: "course_content",
      fields: {
        scenarioId: { type: "String", required: true },
        title: { type: "String", required: true },
        description: { type: "String", required: true },
        domain: { type: "String", required: true },
        commonRoles: { type: "List<String>", required: true, enum: "scenarioRole" },
        commonIntents: { type: "List<String>", required: true },
        relatedSeriesIds: { type: "List<String>?", required: false },
      },
      sample: { scenarioId: "coffee_shop", title: "Coffee Shop", description: "咖啡店点餐场景", domain: "daily_life", commonRoles: ["staff", "customer"], commonIntents: ["order_drink", "customize_order", "ask_price", "finish_order"], relatedSeriesIds: ["coffee-shop-a1"] },
      flutterNotes: "Scenario defines domain context. Flutter can use for scenario selection UI and dialogue generation.",
    },
    {
      name: "ScenarioSeries",
      group: "course_content",
      fields: {
        seriesId: { type: "String", required: true },
        title: { type: "String", required: true },
        description: { type: "String", required: true },
        scenarioId: { type: "String", required: true },
        cefrLevel: { type: "String", required: true, enum: "cefrLevel" },
        lessonIds: { type: "List<String>", required: true },
        coreExpressionIds: { type: "List<String>", required: true },
        targetOutcome: { type: "String", required: true },
        estimatedTotalMinutes: { type: "int", required: false },
        order: { type: "int", required: false },
        metadata: { type: "Map?", required: false },
      },
      sample: { seriesId: "coffee-shop-a1", title: "Coffee Shop A1", description: "咖啡店点餐系列", scenarioId: "coffee_shop", cefrLevel: "pre-a1", lessonIds: ["pre-a1-001", "pre-a1-002", "pre-a1-003", "pre-a1-004"], coreExpressionIds: ["ex_id_like"], targetOutcome: "能在咖啡店用英语点餐", estimatedTotalMinutes: 40, order: 1 },
      flutterNotes: "Groups lessons into a thematic series. lessonIds drive sequential unlock. Flutter can use for series progress UI.",
    },
    {
      name: "ReviewHook",
      group: "course_content",
      fields: {
        reviewHookId: { type: "String", required: true },
        sourceLessonId: { type: "String", required: true },
        targetExpressionId: { type: "String?", required: false },
        targetWordIds: { type: "List<String>?", required: false },
        hookType: { type: "String", required: true, enum: "hookType" },
        recommendedContext: { type: "String?", required: false },
        difficultyWeight: { type: "double", required: false },
      },
      sample: { reviewHookId: "rh_coffee_001", sourceLessonId: "pre-a1-001", targetExpressionId: "ex_id_like", hookType: "expression_review", recommendedContext: "在咖啡店点餐时回顾", difficultyWeight: 0.5 },
      flutterNotes: "Content tags for review scheduling. No scheduling fields; scheduling is handled by ReinforcementEngine.",
    },
    {
      name: "RecallNode",
      group: "course_content",
      fields: {
        nodeId: { type: "String", required: true },
        sourceLessonId: { type: "String", required: true },
        targetLessonId: { type: "String", required: true },
        sharedExpressionIds: { type: "List<String>", required: false },
        sharedWordIds: { type: "List<String>", required: false },
        sharedChunkIds: { type: "List<String>", required: false },
        recallType: { type: "String", required: true },
        strength: { type: "double", required: false },
      },
      sample: { nodeId: "rn_coffee_im", sourceLessonId: "pre-a1-001", targetLessonId: "pre-a1-002", sharedExpressionIds: ["ex_id_like"], recallType: "expression_reuse", strength: 0.8 },
      flutterNotes: "Cross-lesson recall network node. Links lessons that share expressions or chunks.",
    },
    {
      name: "RecallEdge",
      group: "course_content",
      fields: {
        edgeId: { type: "String", required: true },
        fromNodeId: { type: "String", required: true },
        toNodeId: { type: "String", required: true },
        edgeType: { type: "String", required: true },
        weight: { type: "double", required: false },
        sharedItemIds: { type: "List<String>?", required: false },
      },
      sample: { edgeId: "re_coffee_001", fromNodeId: "rn_coffee_im", toNodeId: "rn_coffee_want", edgeType: "expression_chain", weight: 0.6, sharedItemIds: ["ex_id_like"] },
      flutterNotes: "Edge in the cross-lesson recall graph. Flutter can use for spaced repetition graph visualization.",
    },

    /* ═══════════════════════════════════════════════════════════════
     * 4. Learning State Model
     * ═══════════════════════════════════════════════════════════════ */
    {
      name: "LearningState",
      group: "learning_state",
      fields: {
        completedLessons: { type: "List<CompletedLesson>", required: true },
        weakChunks: { type: "List<WeakChunk>", required: true },
        pendingRescuePacks: { type: "List<RescuePack>", required: true },
        reviewHistory: { type: "List<ReviewRecord>", required: true },
        evidenceEvents: { type: "List<LearningEvidenceEvent>", required: true },
        progressSummary: { type: "ProgressSummary", required: true },
      },
      sample: {
        completedLessons: [{ lessonId: "pre-a1-001", status: "mastered", scoreLevel: "excellent", completedAt: "2026-07-05T12:00:00.000Z" }],
        weakChunks: [{ id: "chunk_im", label: "I'm...", type: "expression", severity: "medium", source: "pre-a1-001", recommendationType: "light_review", status: "active", createdAt: "2026-07-05T12:00:00.000Z", updatedAt: "2026-07-05T12:00:00.000Z" }],
        pendingRescuePacks: [{ taskId: "rescue_pack_pre_a1_001_im", sourceLessonId: "pre-a1-001", type: "rescue_pack", title: "再练一次 I'm...", targetChunkIds: ["chunk_im"], createdAt: "2026-07-05T12:00:00.000Z" }],
        reviewHistory: [{ lessonId: "pre-a1-001", reviewType: "light_review", status: "completed", completedAt: "2026-07-05T12:00:00.000Z", attemptCount: 0 }],
        evidenceEvents: [],
        progressSummary: { totalLessonsCompleted: 1, totalRescuePacksPending: 1, activeWeaknesses: 1, reviewDueCount: 0, streak: 1, xp: 100 },
      },
      flutterNotes: "Central learning state. Flutter should use a state management solution (Riverpod/Bloc) with local persistence. This is the single source of truth for learning progress.",
    },
    {
      name: "CompletedLesson",
      group: "learning_state",
      fields: {
        lessonId: { type: "String", required: true },
        status: { type: "String", required: true, enum: "completionStatus" },
        scoreLevel: { type: "String", required: true, enum: "scoreLevel" },
        completedAt: { type: "String", required: true },
        score: { type: "int?", required: false },
        weakChunks: { type: "List<String>?", required: false },
        rescueTaskId: { type: "String?", required: false },
        nextLessonId: { type: "String?", required: false },
        nextReviewAt: { type: "String?", required: false },
        attemptCount: { type: "int?", required: false },
      },
      sample: { lessonId: "pre-a1-001", status: "mastered", scoreLevel: "excellent", score: 95, completedAt: "2026-07-05T12:00:00.000Z", weakChunks: [], rescueTaskId: null, nextLessonId: "pre-a1-002", nextReviewAt: "2026-07-08T12:00:00.000Z", attemptCount: 1 },
      flutterNotes: "Record of completed lessons. nextReviewAt drives scheduling.",
    },
    {
      name: "WeakChunk",
      group: "learning_state",
      fields: {
        id: { type: "String", required: true },
        type: { type: "String", required: true, enum: "weaknessType" },
        label: { type: "String", required: true },
        severity: { type: "String", required: true, enum: "severityLevel" },
        source: { type: "String", required: true },
        relatedLessonId: { type: "String?", required: false },
        relatedChunkId: { type: "String?", required: false },
        recommendationType: { type: "String", required: true, enum: "recommendationType" },
        status: { type: "String", required: true },
        createdAt: { type: "String", required: true },
        updatedAt: { type: "String", required: true },
      },
      sample: { id: "chunk_im", type: "expression", label: "I'm...", severity: "medium", source: "pre-a1-001", relatedLessonId: "pre-a1-001", relatedChunkId: "chunk_im", recommendationType: "light_review", status: "active", createdAt: "2026-07-05T12:00:00.000Z", updatedAt: "2026-07-05T12:00:00.000Z" },
      flutterNotes: "Weakness tracking. severity drives priority. recommendationType maps to PracticeEngine recommendation logic.",
    },
    {
      name: "RescuePack",
      group: "learning_state",
      fields: {
        taskId: { type: "String", required: true },
        sourceLessonId: { type: "String", required: true },
        type: { type: "String", required: true },
        title: { type: "String", required: true },
        targetChunkIds: { type: "List<String>", required: true },
        createdAt: { type: "String", required: true },
        status: { type: "String?", required: false },
        completedAt: { type: "String?", required: false },
        dueAt: { type: "String?", required: false },
        nextReviewAt: { type: "String?", required: false },
        attemptCount: { type: "int?", required: false },
      },
      sample: { taskId: "rescue_pack_pre_a1_001_im", sourceLessonId: "pre-a1-001", type: "rescue_pack", title: "再练一次 I'm...", targetChunkIds: ["chunk_im"], createdAt: "2026-07-05T12:00:00.000Z", status: "pending", dueAt: "2026-07-05T12:00:00.000Z", nextReviewAt: "2026-07-05T12:00:00.000Z", attemptCount: 0 },
      flutterNotes: "Immediate reinforcement after lesson with weak chunks. 3-step practice. Due immediately.",
    },
    {
      name: "ReviewRecord",
      group: "learning_state",
      fields: {
        lessonId: { type: "String", required: true },
        reviewType: { type: "String", required: true },
        status: { type: "String", required: true, enum: "reviewStatus" },
        completedAt: { type: "String?", required: false },
        attemptCount: { type: "int", required: false },
        lastPracticedAt: { type: "String?", required: false },
        nextReviewAt: { type: "String?", required: false },
        dueAt: { type: "String?", required: false },
        reviewIntervalMs: { type: "int?", required: false },
      },
      sample: { lessonId: "pre-a1-001", reviewType: "light_review", status: "completed", completedAt: "2026-07-05T12:00:00.000Z", attemptCount: 1, lastPracticedAt: "2026-07-05T12:00:00.000Z", nextReviewAt: "2026-07-08T12:00:00.000Z", reviewIntervalMs: 259200000 },
      flutterNotes: "Review scheduling record. reviewIntervalMs increases with successful reviews (spaced repetition).",
    },
    {
      name: "ProgressSummary",
      group: "learning_state",
      fields: {
        totalLessonsCompleted: { type: "int", required: true },
        totalRescuePacksPending: { type: "int", required: true },
        activeWeaknesses: { type: "int", required: true },
        reviewDueCount: { type: "int", required: true },
        streak: { type: "int", required: true },
        xp: { type: "int", required: true },
        totalPracticeItemsCompleted: { type: "int?", required: false },
        averageScore: { type: "double?", required: false },
        lastActivityAt: { type: "String?", required: false },
      },
      sample: { totalLessonsCompleted: 3, totalRescuePacksPending: 1, activeWeaknesses: 2, reviewDueCount: 1, streak: 5, xp: 350, totalPracticeItemsCompleted: 9, averageScore: 87.5, lastActivityAt: "2026-07-05T12:00:00.000Z" },
      flutterNotes: "Aggregated progress for home page and profile. Flutter can compute from LearningState or cache locally.",
    },

    /* ═══════════════════════════════════════════════════════════════
     * 5. Reinforcement Model
     * ═══════════════════════════════════════════════════════════════ */
    {
      name: "MemoryScheduleCandidate",
      group: "reinforcement",
      fields: {
        id: { type: "String", required: true },
        sourceType: { type: "String", required: true, enum: "sourceType" },
        sourceId: { type: "String", required: true },
        targetType: { type: "String", required: true, enum: "targetType" },
        targetId: { type: "String", required: true },
        lessonId: { type: "String?", required: false },
        seriesId: { type: "String?", required: false },
        scenarioId: { type: "String?", required: false },
        expressionId: { type: "String?", required: false },
        wordIds: { type: "List<String>?", required: false },
        weakChunkId: { type: "String?", required: false },
        reviewHookId: { type: "String?", required: false },
        priority: { type: "int", required: true },
        reason: { type: "String", required: true, enum: "schedulingReason" },
        suggestedSurface: { type: "String", required: true, enum: "suggestedSurface" },
        difficultyWeight: { type: "double", required: false },
        lastSeenAt: { type: "String?", required: false },
        dueAt: { type: "String?", required: false },
        metadata: { type: "Map?", required: false },
      },
      sample: {
        id: "cand_abc123",
        sourceType: "weak_chunk", sourceId: "chunk_im",
        targetType: "expression", targetId: "chunk_im",
        lessonId: "pre-a1-001", weakChunkId: "chunk_im",
        priority: 80, reason: "weak_chunk",
        suggestedSurface: "light_review", difficultyWeight: 0.5,
        lastSeenAt: "2026-07-04T12:00:00.000Z", dueAt: "2026-07-05T12:00:00.000Z",
      },
      flutterNotes: "Memory scheduling candidate. Priority drives ordering. Budget limits per surface. Flutter can use for review queue UI.",
    },
    {
      name: "MemoryScheduleBudget",
      group: "reinforcement",
      fields: {
        maxPracticeItems: { type: "int", required: true },
        maxInLessonItems: { type: "int", required: true },
        maxLightReviewItems: { type: "int", required: true },
      },
      sample: { maxPracticeItems: 5, maxInLessonItems: 2, maxLightReviewItems: 3 },
      flutterNotes: "Budget limits for memory scheduling. Default: practice≤5, in_lesson≤2, light_review≤3.",
    },
    {
      name: "CurriculumReinforcementPlan",
      group: "reinforcement",
      fields: {
        planId: { type: "String", required: true },
        lessonId: { type: "String", required: true },
        enhancements: { type: "List<ReinforcementEnhancement>", required: true },
        insertions: { type: "List<ReinforcementInsertion>", required: true },
        summary: { type: "CurriculumPlanSummary", required: true },
        generatedAt: { type: "String", required: true },
      },
      sample: {
        planId: "plan_abc123",
        lessonId: "pre-a1-002",
        enhancements: [],
        insertions: [],
        summary: { totalEnhancements: 0, totalInsertions: 0, targetExpressions: [], strategiesUsed: [], isSafe: true },
        generatedAt: "2026-07-05T12:00:00.000Z",
      },
      flutterNotes: "Curriculum-aware reinforcement plan. enhancements modify existing tasks; insertions add new tasks. isSafe flag prevents breaking lesson structure.",
    },
    {
      name: "CrossLessonRecallLink",
      group: "reinforcement",
      fields: {
        linkId: { type: "String", required: true },
        fromLessonId: { type: "String", required: true },
        toLessonId: { type: "String", required: true },
        sharedExpressionIds: { type: "List<String>", required: false },
        sharedWordIds: { type: "List<String>", required: false },
        sharedChunkIds: { type: "List<String>", required: false },
        recallType: { type: "String", required: true },
        strength: { type: "double", required: false },
        suggestedRecallAction: { type: "String?", required: false },
      },
      sample: { linkId: "cl_coffee_001", fromLessonId: "pre-a1-001", toLessonId: "pre-a1-002", sharedExpressionIds: ["ex_id_like"], recallType: "expression_reuse", strength: 0.8, suggestedRecallAction: "Pre-task warmup: review I'd like..." },
      flutterNotes: "Cross-lesson recall link. Flutter can use for warmup prompts before starting a new lesson.",
    },

    /* ═══════════════════════════════════════════════════════════════
     * 6. Practice Resource Pool Model
     * ═══════════════════════════════════════════════════════════════ */
    {
      name: "PracticeResource",
      group: "practice_resource_pool",
      fields: {
        id: { type: "String", required: true },
        sourceType: { type: "String", required: true, enum: "practiceSourceType" },
        sourceId: { type: "String", required: true },
        resourceType: { type: "String", required: true, enum: "practiceResourceType" },
        targetType: { type: "String", required: true, enum: "targetType" },
        targetId: { type: "String", required: true },
        lessonId: { type: "String?", required: false },
        seriesId: { type: "String?", required: false },
        scenarioId: { type: "String?", required: false },
        priority: { type: "int", required: true },
        reason: { type: "String", required: true, enum: "schedulingReason" },
        suggestedPracticeType: { type: "String", required: true, enum: "practiceType" },
        difficultyWeight: { type: "double", required: false },
        metadata: { type: "Map?", required: false },
      },
      sample: {
        id: "pr_abc123",
        sourceType: "weakness", sourceId: "chunk_im",
        resourceType: "light_review", targetType: "expression", targetId: "chunk_im",
        lessonId: "pre-a1-001", priority: 80,
        reason: "weak_chunk", suggestedPracticeType: "fill_blank",
        difficultyWeight: 0.5,
      },
      flutterNotes: "Practice resource from the resource pool. Flutter can use for practice recommendation list.",
    },
    {
      name: "PracticeResourcePool",
      group: "practice_resource_pool",
      fields: {
        resources: { type: "List<PracticeResource>", required: true },
        budget: { type: "ResourceBudget", required: true },
        summary: { type: "ResourceSummary", required: true },
        generatedAt: { type: "String", required: true },
      },
      sample: {
        resources: [],
        budget: { maxTotalResources: 10, maxPerType: { rescue_pack: 3, light_review: 5, expression_drill: 3, pronunciation_practice: 2, vocabulary_quiz: 3, grammar_exercise: 2, scenario_replay: 2, chunk_recall: 3, listen_choice: 3, substitution: 3 } },
        summary: { totalResources: 0, byType: {}, byReason: {}, bySourceType: {}, coverageRatio: 0 },
        generatedAt: "2026-07-05T12:00:00.000Z",
      },
      flutterNotes: "Aggregated practice resource pool. Flutter can use budget for UI limits (e.g. show max 10 recommendations).",
    },
    {
      name: "ResourceBudget",
      group: "practice_resource_pool",
      fields: {
        maxTotalResources: { type: "int", required: true },
        maxPerType: { type: "Map<String,int>", required: true },
      },
      sample: { maxTotalResources: 10, maxPerType: { rescue_pack: 3, light_review: 5, expression_drill: 3 } },
      flutterNotes: "Budget limits for practice resources. maxPerType keys are practiceResourceType values.",
    },
    {
      name: "ResourceSummary",
      group: "practice_resource_pool",
      fields: {
        totalResources: { type: "int", required: true },
        byType: { type: "Map<String,int>", required: true },
        byReason: { type: "Map<String,int>", required: true },
        bySourceType: { type: "Map<String,int>", required: true },
        coverageRatio: { type: "double", required: true },
      },
      sample: { totalResources: 5, byType: { light_review: 3, rescue_pack: 2 }, byReason: { weak_chunk: 3, recent_wrong: 2 }, bySourceType: { weakness: 3, rescue_pack: 2 }, coverageRatio: 0.5 },
      flutterNotes: "Summary statistics for the practice resource pool. Flutter can use for debugging and analytics.",
    },

    /* ═══════════════════════════════════════════════════════════════
     * 7. Mock Capability Boundary Model
     * ═══════════════════════════════════════════════════════════════ */
    {
      name: "MockCapability",
      group: "mock_capability_boundary",
      fields: {
        id: { type: "String", required: true },
        category: { type: "String", required: true, enum: "mockCategory" },
        name: { type: "String", required: true },
        status: { type: "String", required: true, enum: "mockStatus" },
        owner: { type: "String", required: true, enum: "mockOwner" },
        usedBy: { type: "List<String>", required: true },
        replacement: { type: "String", required: true },
        riskLevel: { type: "String", required: true, enum: "riskLevel" },
        allowedInPrototype: { type: "bool", required: true },
        blocksProduction: { type: "bool", required: true },
        notes: { type: "String?", required: false },
        metadata: { type: "Map?", required: false },
      },
      sample: {
        id: "lesson-speech-recording",
        category: "speech_mock", name: "Lesson speech recording and pronunciation feedback",
        status: "mock", owner: "asr_provider",
        usedBy: ["LessonSessionShell"], replacement: "real_asr",
        riskLevel: "critical", allowedInPrototype: true, blocksProduction: true,
      },
      flutterNotes: "Mock capability boundary. Flutter migration should replace each mock with real implementation. blocksProduction=true means must be replaced before production launch.",
    },
  ]);

  /* ── API ── */
  function getFlutterReadyModels() {
    return MODELS.map(function (m) { return Object.assign({}, m); });
  }

  function getFlutterModelByName(name) {
    for (var i = 0; i < MODELS.length; i++) {
      if (MODELS[i].name === name) return Object.assign({}, MODELS[i]);
    }
    return null;
  }

  function getFlutterModelEnums() {
    return Object.assign({}, ENUMS);
  }

  function getFlutterModelSamples() {
    var samples = {};
    for (var i = 0; i < MODELS.length; i++) {
      var m = MODELS[i];
      if (m.sample) samples[m.name] = m.sample;
    }
    return samples;
  }

  function validateFlutterModelContract() {
    var errors = [];
    var names = {};
    var modelGroups = {};
    var enumCount = 0;
    var sampleCount = 0;

    for (var i = 0; i < MODELS.length; i++) {
      var m = MODELS[i];
      if (!m.name || typeof m.name !== "string") { errors.push("Model[" + i + "]: missing or invalid name"); continue; }
      if (names[m.name]) { errors.push("Model[" + i + "]: duplicate name '" + m.name + "'"); }
      names[m.name] = true;
      if (!m.group || typeof m.group !== "string") errors.push(m.name + ": missing or invalid group");
      if (!m.fields || typeof m.fields !== "object") errors.push(m.name + ": missing or invalid fields");
      if (!m.flutterNotes || typeof m.flutterNotes !== "string") errors.push(m.name + ": missing or invalid flutterNotes");
      if (m.group) modelGroups[m.group] = true;
      if (m.sample) sampleCount++;
    }

    var enumKeys = Object.keys(ENUMS);
    for (var k = 0; k < enumKeys.length; k++) {
      var key = enumKeys[k];
      var values = ENUMS[key];
      if (!Array.isArray(values) || values.length === 0) {
        errors.push("Enum '" + key + "': must be non-empty array");
      } else {
        enumCount++;
      }
    }

    var summary = {
      totalModels: MODELS.length,
      modelGroups: Object.keys(modelGroups),
      enumCount: enumCount,
      sampleCount: sampleCount,
      readyForFlutterScaffold: errors.length === 0,
      blockedByMockCapabilities: errors.length > 0 ? [] : [],
      errors: errors,
    };

    return summary;
  }

  function getFlutterMigrationSummary() {
    var validation = validateFlutterModelContract();
    var mockBlockers = [];
    // Check mock capabilities from MockCapabilityBoundary if available
    if (typeof window !== "undefined" && window.MockCapabilityBoundary) {
      var blockers = window.MockCapabilityBoundary.getProductionBlockers();
      for (var i = 0; i < blockers.length; i++) {
        mockBlockers.push({
          id: blockers[i].id,
          category: blockers[i].category,
          riskLevel: blockers[i].riskLevel,
          replacement: blockers[i].replacement,
        });
      }
    }
    return {
      totalModels: validation.totalModels,
      modelGroups: validation.modelGroups,
      enumCount: validation.enumCount,
      sampleCount: validation.sampleCount,
      readyForFlutterScaffold: validation.readyForFlutterScaffold,
      blockedByMockCapabilities: mockBlockers,
      contractVersion: CONTRACT_VERSION,
      generatedAt: new Date().toISOString(),
    };
  }

  var api = Object.freeze({
    CONTRACT_VERSION: CONTRACT_VERSION,
    getFlutterReadyModels: getFlutterReadyModels,
    getFlutterModelByName: getFlutterModelByName,
    getFlutterModelEnums: getFlutterModelEnums,
    getFlutterModelSamples: getFlutterModelSamples,
    validateFlutterModelContract: validateFlutterModelContract,
    getFlutterMigrationSummary: getFlutterMigrationSummary,
  });

  if (typeof window !== "undefined") window.FlutterReadyModelContract = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})();