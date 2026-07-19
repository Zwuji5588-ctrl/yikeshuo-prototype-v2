(function () {
  "use strict";

  var TARGET = "I'd like a coffee, please.";
  var PRE_A1_LESSON_IDS = ["pre-a1-001", "pre-a1-002", "pre-a1-003", "pre-a1-004", "pre-a1-005"];

  function getMicrotaskModule() {
    if (typeof window !== "undefined" && window.PreA1001MicrotaskLesson) {
      return window.PreA1001MicrotaskLesson;
    }
    if (typeof require === "function") {
      try {
        return require("../../data/pre-a1-001-microtasks.js");
      } catch (e) {
        return null;
      }
    }
    return null;
  }

  function clone(value) {
    return value == null ? value : JSON.parse(JSON.stringify(value));
  }

  function normalizeMicroTasks(lessonId, tasks) {
    return (Array.isArray(tasks) ? tasks : []).map(function (task, taskIndex) {
      var normalized = Object.assign({}, clone(task), {
        id: task.id || lessonId + "-task-" + (taskIndex + 1),
        lessonId: lessonId
      });
      normalized.options = Array.isArray(task.options) ? clone(task.options) : [];
      if (Array.isArray(task.tapTargets)) normalized.tapTargets = clone(task.tapTargets);
      if (Array.isArray(task.dialogue)) normalized.dialogue = task.dialogue.slice();
      if (Array.isArray(task.transferTexts)) normalized.transferTexts = task.transferTexts.slice();
      if (Array.isArray(task.rounds)) {
        normalized.rounds = task.rounds.map(function (round, roundIndex) {
          var legacyCoffeeRoundId = lessonId === "pre-a1-001" && normalized.id === "listen_choice"
            ? "listen-choice-" + (roundIndex + 1)
            : null;
          return Object.assign({}, clone(round), {
            id: round.id || legacyCoffeeRoundId || normalized.id + "-round-" + (roundIndex + 1),
            lessonId: lessonId,
            parentTaskId: normalized.id,
            targetText: round.targetText || round.correctAnswer || normalized.targetText || ""
          });
        });
      }
      return normalized;
    });
  }

  function buildPreA1001MicroTasks() {
    var microtaskModule = getMicrotaskModule();
    if (microtaskModule && typeof microtaskModule.buildCoffeeOrderMicroTasks === "function") {
      return normalizeMicroTasks("pre-a1-001", microtaskModule.buildCoffeeOrderMicroTasks());
    }
    return [];
  }

  function buildGuidedExpressionMicroTasks(config) {
    var lessonId = config.id;
    var taskPrefix = lessonId + "-";
    var targetText = config.targetText;
    var alternatives = config.alternatives.slice();
    var substitutionOptions = config.substitutionOptions.map(function (option) {
      return { label: option.label, targetText: option.targetText };
    });
    var tasks = [
      {
        id: taskPrefix + "goal",
        type: "intro",
        prompt: "今天会说",
        targetText: targetText,
        buttonLabel: "开始",
        completionCondition: "primary_action",
        internalLearningPhase: "orientation",
        learningObjective: config.objective,
        estimatedSeconds: 8
      },
      {
        id: taskPrefix + "scene",
        type: "scene",
        prompt: config.sceneDescription,
        dialogue: ["Partner: " + config.partnerPrompt, "You: " + targetText],
        buttonLabel: "开始听",
        completionCondition: "primary_action",
        internalLearningPhase: "scene_entry",
        learningObjective: config.objective,
        estimatedSeconds: 10
      },
      {
        id: taskPrefix + "listen",
        type: "listen",
        prompt: "先听完整表达",
        targetText: targetText,
        audioScript: targetText,
        buttonLabel: "播放语音",
        completionCondition: "playback_completed",
        internalLearningPhase: "listening_input",
        learningObjective: config.objective,
        estimatedSeconds: 12
      },
      {
        id: taskPrefix + "tap",
        type: "tap_to_understand",
        prompt: "点一下核心表达",
        targetText: targetText,
        tapTargets: clone(config.tapTargets),
        buttonLabel: "继续",
        completionCondition: "all_tap_targets_completed",
        internalLearningPhase: "meaning_check",
        learningObjective: config.objective,
        estimatedSeconds: 18
      },
      {
        id: taskPrefix + "listen-choice",
        type: "listen_choice",
        prompt: "你听到的是哪一句？",
        targetText: targetText,
        rounds: [
          { options: [targetText, alternatives[0]], correctAnswer: targetText },
          { options: [alternatives[1], targetText], correctAnswer: targetText }
        ],
        buttonLabel: "继续",
        completionCondition: "all_listening_rounds_correct",
        internalLearningPhase: "listening_discrimination",
        learningObjective: config.objective,
        estimatedSeconds: 30
      },
      {
        id: taskPrefix + "repeat",
        type: "repeat_sentence",
        prompt: "跟着标准音说一遍",
        targetText: targetText,
        audioScript: targetText,
        buttonLabel: "开始跟读",
        completionCondition: "confirmed_recording",
        requiresSpeechMock: true,
        minimumSpeechDurationMs: 1000,
        internalLearningPhase: "imitation",
        learningObjective: config.objective,
        estimatedSeconds: 25
      },
      {
        id: taskPrefix + "substitution",
        type: "substitution",
        prompt: config.substitutionPrompt,
        targetText: targetText,
        targetTemplate: config.targetTemplate,
        options: substitutionOptions,
        buttonLabel: "开始表达",
        completionCondition: "option_selected_and_recording",
        requiresSpeechMock: true,
        minimumSpeechDurationMs: 1000,
        internalLearningPhase: "controlled_output",
        learningObjective: config.objective,
        estimatedSeconds: 30
      },
      {
        id: taskPrefix + "scenario",
        type: "scenario_output",
        prompt: "现在你来回应",
        targetText: targetText,
        dialogue: ["Staff: " + config.partnerPrompt, "You: ________"],
        hintText: config.scenarioHint,
        revealAnswerByDefault: false,
        buttonLabel: "开始回答",
        completionCondition: "prompt_played_and_confirmed_recording",
        requiresSpeechMock: true,
        minimumSpeechDurationMs: 1000,
        internalLearningPhase: "scenario_output",
        learningObjective: config.objective,
        estimatedSeconds: 35
      },
      {
        id: taskPrefix + "completion",
        type: "completion_summary",
        prompt: config.completionPrompt,
        masteredText: targetText,
        transferTexts: config.transferTexts.slice(),
        migrationHint: config.migrationHint,
        buttonLabel: "完成本课",
        completionCondition: "primary_action_after_all_tasks",
        internalLearningPhase: "completion",
        learningObjective: config.objective,
        estimatedSeconds: 8
      }
    ];
    tasks.forEach(function (task) {
      task.knowledgePointIds = task.type === "listen" || task.type === "listen_choice"
        ? [config.knowledgePointId, config.listeningKnowledgePointId]
        : [config.knowledgePointId];
    });
    return normalizeMicroTasks(lessonId, tasks);
  }

  function compactOptions(options) {
    if (!Array.isArray(options)) return [];
    return options.map(function (option) {
      if (option && typeof option === "object") {
        return {
          label: option.label || option.text || option.targetText || "",
          targetText: option.targetText || option.text || option.label || ""
        };
      }
      return String(option);
    });
  }

  function inferKnowledgePointIds(task) {
    if (!task) return [];
    if (Array.isArray(task.knowledgePointIds) && task.knowledgePointIds.length) return task.knowledgePointIds.slice();
    if (task.id === "listen_staff") return ["kp-pre-a1-001-listen-question"];
    if (task.id === "tap_understand") return ["kp-pre-a1-001-order-drink", "kp-pre-a1-001-politeness"];
    if (task.id === "politeness") return ["kp-pre-a1-001-politeness"];
    if (task.id === "repeat_like") return ["kp-pre-a1-001-order-drink"];
    if (task.id === "repeat_coffee") return ["kp-pre-a1-001-coffee"];
    if (task.id === "repeat_please") return ["kp-pre-a1-001-politeness"];
    if (task.id === "substitution_one" || task.id === "substitution_two" || task.id === "scenario_choice") {
      return ["kp-pre-a1-001-order-drink", "kp-pre-a1-001-tea", "kp-pre-a1-001-iced-coffee", "kp-pre-a1-001-water"];
    }
    if (task.type === "listen_choice") return ["kp-pre-a1-001-order-drink", "kp-pre-a1-001-listening-variants"];
    if (task.type === "listen") return ["kp-pre-a1-001-order-drink"];
    if (task.type === "scenario_output" || task.type === "recall_prompt") return ["kp-pre-a1-001-order-drink"];
    if (task.type === "repeat_sentence" || task.type === "repeat_chunk") return ["kp-pre-a1-001-order-drink"];
    var lessonId = task.lessonId || "pre-a1-001";
    var defaultKnowledgePointByLesson = {
      "pre-a1-001": "kp-pre-a1-001-order-drink",
      "pre-a1-002": "kp-pre-a1-002-nice-to-meet-you",
      "pre-a1-003": "kp-pre-a1-003-like-coffee",
      "pre-a1-004": "kp-pre-a1-004-want-coffee",
      "pre-a1-005": "kp-pre-a1-005-thank-you"
    };
    return defaultKnowledgePointByLesson[lessonId] ? [defaultKnowledgePointByLesson[lessonId]] : [];
  }

  function inferSuggestedPracticeType(task) {
    if (!task) return "light_review";
    if (task.type === "listen" || task.type === "listen_choice") return "listening";
    if (task.type === "repeat_chunk" || task.type === "repeat_sentence" || task.type === "recall_prompt" || task.type === "scenario_output") return "speaking";
    if (task.type === "substitution") return "substitution";
    if (task.type === "politeness_choice" || task.type === "tap_to_understand") return "choice";
    return "light_review";
  }

  function inferEvidenceMapping(task) {
    if (!task) return {};
    if (task.type === "listen_choice") return { wrong: "listen_choice_wrong", correct: "listen_choice_correct" };
    if (task.requiresSpeechMock) return { correct: "speech_mock_completed" };
    if (task.type === "substitution") return { correct: "substitution_completed" };
    if (task.type === "politeness_choice") return { wrong: "choice_wrong", correct: "choice_correct" };
    if (task.type === "tap_to_understand") return { correct: "tap_understanding_completed" };
    return { correct: "task_completed" };
  }

  function makeListeningRounds(task) {
    if (!task || task.type !== "listen_choice" || !Array.isArray(task.rounds)) return [];
    return task.rounds.map(function (round, index) {
      var lessonId = task.lessonId || "pre-a1-001";
      var id = round.id || task.id + "-round-" + (index + 1);
      var targetText = round.correctAnswer || TARGET;
      var knowledgePointIds = inferKnowledgePointIds(task);
      if (lessonId === "pre-a1-001" && index > 0) knowledgePointIds = ["kp-pre-a1-001-listening-variants"];
      return {
        id: id,
        lessonId: lessonId,
        parentTaskId: task.id,
        order: index + 1,
        type: "listening_choice_round",
        knowledgePointIds: knowledgePointIds,
        prompt: task.prompt || "",
        options: compactOptions(round.options),
        correctAnswer: targetText,
        targetText: targetText,
        evidenceMapping: { wrong: "listen_choice_wrong", correct: "listen_choice_correct" },
        suggestedPracticeType: "listening"
      };
    });
  }

  function makeDomainTask(task, index) {
    var rounds = makeListeningRounds(task);
    var lessonId = task.lessonId || "pre-a1-001";
    return {
      id: task.id,
      taskId: task.id,
      lessonId: lessonId,
      order: index + 1,
      type: task.type,
      taskType: task.type,
      microTask: true,
      knowledgePointIds: inferKnowledgePointIds(task),
      prompt: task.prompt || "",
      options: compactOptions(task.options),
      correctAnswer: task.correctAnswer || null,
      targetText: task.targetText || task.masteredText || task.correctAnswer || TARGET,
      evidenceMapping: inferEvidenceMapping(task),
      suggestedPracticeType: inferSuggestedPracticeType(task),
      completionCondition: task.completionCondition || "primary_action",
      requiresSpeechMock: task.requiresSpeechMock === true,
      internalLearningPhase: task.internalLearningPhase || null,
      learningObjective: task.learningObjective || null,
      estimatedSeconds: typeof task.estimatedSeconds === "number" ? task.estimatedSeconds : null,
      rounds: rounds,
      source: lessonId === "pre-a1-001" ? "pre-a1-001-microtasks" : "pre-a1-guided-expression-v1"
    };
  }

  function buildTasks(lessons) {
    var tasks = [];
    (Array.isArray(lessons) ? lessons : []).forEach(function (lesson) {
      (lesson.microTasks || []).forEach(function (task, index) {
        tasks.push(makeDomainTask(task, index));
      });
    });
    return tasks;
  }

  function buildKnowledgePoints() {
    return [
      { id: "kp-pre-a1-001-order-drink", stageId: "Pre-A1", lessonId: "pre-a1-001", type: "expression", targetText: TARGET, meaning: "polite coffee shop order", tags: ["coffee_shop", "ordering"] },
      { id: "kp-pre-a1-001-listen-question", stageId: "Pre-A1", lessonId: "pre-a1-001", type: "listening", targetText: "What would you like?", meaning: "staff order question", tags: ["coffee_shop", "question"] },
      { id: "kp-pre-a1-001-listening-variants", stageId: "Pre-A1", lessonId: "pre-a1-001", type: "listening", targetText: TARGET, meaning: "distinguish coffee order variants", tags: ["listening_choice"] },
      { id: "kp-pre-a1-001-politeness", stageId: "Pre-A1", lessonId: "pre-a1-001", type: "expression", targetText: "please", meaning: "polite ending", tags: ["politeness"] },
      { id: "kp-pre-a1-001-coffee", stageId: "Pre-A1", lessonId: "pre-a1-001", type: "vocabulary", targetText: "coffee", meaning: "coffee", tags: ["drink"] },
      { id: "kp-pre-a1-001-tea", stageId: "Pre-A1", lessonId: "pre-a1-001", type: "vocabulary", targetText: "tea", meaning: "tea", tags: ["drink"] },
      { id: "kp-pre-a1-001-iced-coffee", stageId: "Pre-A1", lessonId: "pre-a1-001", type: "vocabulary", targetText: "iced coffee", meaning: "iced coffee", tags: ["drink"] },
      { id: "kp-pre-a1-001-water", stageId: "Pre-A1", lessonId: "pre-a1-001", type: "vocabulary", targetText: "water", meaning: "water", tags: ["drink"] },
      { id: "kp-pre-a1-002-nice-to-meet-you", stageId: "Pre-A1", lessonId: "pre-a1-002", type: "expression", targetText: "Nice to meet you.", meaning: "greeting response", tags: ["greeting"] },
      { id: "kp-pre-a1-002-listening", stageId: "Pre-A1", lessonId: "pre-a1-002", type: "listening", targetText: "Nice to meet you.", meaning: "recognize a greeting response", tags: ["greeting", "listening"] },
      { id: "kp-pre-a1-003-like-coffee", stageId: "Pre-A1", lessonId: "pre-a1-003", type: "expression", targetText: "I like coffee.", meaning: "express preference", tags: ["preference"] },
      { id: "kp-pre-a1-003-listening", stageId: "Pre-A1", lessonId: "pre-a1-003", type: "listening", targetText: "I like coffee.", meaning: "recognize a preference", tags: ["preference", "listening"] },
      { id: "kp-pre-a1-004-want-coffee", stageId: "Pre-A1", lessonId: "pre-a1-004", type: "expression", targetText: "I want coffee.", meaning: "express want", tags: ["want"] },
      { id: "kp-pre-a1-004-listening", stageId: "Pre-A1", lessonId: "pre-a1-004", type: "listening", targetText: "I want coffee.", meaning: "recognize a simple want", tags: ["want", "listening"] },
      { id: "kp-pre-a1-005-thank-you", stageId: "Pre-A1", lessonId: "pre-a1-005", type: "expression", targetText: "Thank you.", meaning: "thanks", tags: ["politeness"] }
      ,{ id: "kp-pre-a1-005-listening", stageId: "Pre-A1", lessonId: "pre-a1-005", type: "listening", targetText: "Thank you.", meaning: "recognize thanks", tags: ["politeness", "listening"] }
    ];
  }

  function buildGuidedLesson(config) {
    var microTasks = buildGuidedExpressionMicroTasks(config);
    return {
      id: config.id,
      lessonId: config.id,
      stageId: "Pre-A1",
      unitId: "pre-a1-daily-foundations",
      order: config.order,
      title: config.title,
      shortTitle: config.shortTitle,
      pathTitle: config.pathTitle,
      shortDescription: config.shortDescription,
      scenarioId: config.scenarioId,
      objectives: [config.objective],
      knowledgePointIds: [config.knowledgePointId, config.listeningKnowledgePointId],
      taskIds: microTasks.map(function (task) { return task.id; }),
      microTasks: microTasks,
      goal: config.goal,
      scene: { title: config.sceneTitle, description: config.sceneDescription },
      nextLessonId: config.nextLessonId || null,
      contentVersion: "guided_expression_v1"
    };
  }

  function buildGuidedLessons() {
    return [
      {
        id: "pre-a1-002",
        order: 2,
        title: "初次见面 1：礼貌回应",
        shortTitle: "初次见面",
        pathTitle: "初次见面",
        shortDescription: "学会见面回应",
        scenarioId: "first-meeting",
        objective: "Greet someone politely after an introduction.",
        knowledgePointId: "kp-pre-a1-002-nice-to-meet-you",
        listeningKnowledgePointId: "kp-pre-a1-002-listening",
        goal: "听到别人介绍自己后，用英语礼貌回应",
        sceneTitle: "认识新朋友",
        sceneDescription: "你第一次见到新朋友，对方先介绍了自己。",
        partnerPrompt: "Hi, I'm Alex.",
        targetText: "Nice to meet you.",
        tapTargets: [{ text: "Nice to meet you", translation: "很高兴认识你" }],
        alternatives: ["Good night.", "See you later."],
        substitutionPrompt: "换一种礼貌回应",
        targetTemplate: "Nice to meet you, ____.",
        substitutionOptions: [
          { label: "礼貌回应", targetText: "Nice to meet you." },
          { label: "回应对方", targetText: "Nice to meet you, too." }
        ],
        scenarioHint: "可以从 Nice to meet you 开始",
        completionPrompt: "你完成了一次初次见面回应",
        transferTexts: ["Nice to meet you, too.", "It's nice to meet you."],
        migrationHint: "见到新同学或新同事时，也可以用这句回应。",
        nextLessonId: "pre-a1-003"
      },
      {
        id: "pre-a1-003",
        order: 3,
        title: "表达喜好 1：说出喜欢",
        shortTitle: "表达喜好",
        pathTitle: "表达喜好",
        shortDescription: "学会表达喜好",
        scenarioId: "preference",
        objective: "Say a simple preference.",
        knowledgePointId: "kp-pre-a1-003-like-coffee",
        listeningKnowledgePointId: "kp-pre-a1-003-listening",
        goal: "用 I like... 说出自己喜欢的东西",
        sceneTitle: "聊聊喜欢的东西",
        sceneDescription: "新朋友问你平时喜欢什么。",
        partnerPrompt: "What do you like?",
        targetText: "I like coffee.",
        tapTargets: [{ text: "I like", translation: "我喜欢" }, { text: "coffee", translation: "咖啡" }],
        alternatives: ["I want coffee.", "I don't know."],
        substitutionPrompt: "换一个你喜欢的东西",
        targetTemplate: "I like ____.",
        substitutionOptions: [
          { label: "coffee", targetText: "I like coffee." },
          { label: "tea", targetText: "I like tea." },
          { label: "music", targetText: "I like music." }
        ],
        scenarioHint: "可以从 I like 开始",
        completionPrompt: "你完成了一次喜好表达",
        transferTexts: ["I like tea.", "I like music."],
        migrationHint: "聊天时可以替换最后一个词，说出自己的喜好。",
        nextLessonId: "pre-a1-004"
      },
      {
        id: "pre-a1-004",
        order: 4,
        title: "表达需求 1：说出想要",
        shortTitle: "表达需求",
        pathTitle: "表达需求",
        shortDescription: "学会表达需求",
        scenarioId: "want",
        objective: "Say a simple want.",
        knowledgePointId: "kp-pre-a1-004-want-coffee",
        listeningKnowledgePointId: "kp-pre-a1-004-listening",
        goal: "用 I want... 说出自己想要的东西",
        sceneTitle: "说出自己的需求",
        sceneDescription: "店员询问你现在想要什么。",
        partnerPrompt: "What do you want?",
        targetText: "I want coffee.",
        tapTargets: [{ text: "I want", translation: "我想要" }, { text: "coffee", translation: "咖啡" }],
        alternatives: ["I like coffee.", "Thank you."],
        substitutionPrompt: "换一个你想要的东西",
        targetTemplate: "I want ____.",
        substitutionOptions: [
          { label: "coffee", targetText: "I want coffee." },
          { label: "tea", targetText: "I want tea." },
          { label: "water", targetText: "I want water." }
        ],
        scenarioHint: "可以从 I want 开始",
        completionPrompt: "你完成了一次需求表达",
        transferTexts: ["I want tea.", "I want water."],
        migrationHint: "需要物品时可以替换最后一个词，表达自己的需求。",
        nextLessonId: "pre-a1-005"
      },
      {
        id: "pre-a1-005",
        order: 5,
        title: "表达感谢 1：礼貌致谢",
        shortTitle: "表达感谢",
        pathTitle: "表达感谢",
        shortDescription: "学会礼貌致谢",
        scenarioId: "thanks",
        objective: "Thank someone politely.",
        knowledgePointId: "kp-pre-a1-005-thank-you",
        listeningKnowledgePointId: "kp-pre-a1-005-listening",
        goal: "在别人提供帮助后，用英语表达感谢",
        sceneTitle: "收到帮助后致谢",
        sceneDescription: "店员把饮品递给你，你需要礼貌回应。",
        partnerPrompt: "Here is your coffee.",
        targetText: "Thank you.",
        tapTargets: [{ text: "Thank you", translation: "谢谢你" }],
        alternatives: ["You're welcome.", "Excuse me."],
        substitutionPrompt: "换一种感谢表达",
        targetTemplate: "Thank you ____.",
        substitutionOptions: [
          { label: "简短感谢", targetText: "Thanks." },
          { label: "礼貌感谢", targetText: "Thank you." },
          { label: "加强感谢", targetText: "Thank you very much." }
        ],
        scenarioHint: "可以说 Thank you",
        completionPrompt: "你完成了一次礼貌致谢",
        transferTexts: ["Thanks.", "Thank you very much."],
        migrationHint: "收到帮助、物品或信息后，都可以用这类表达致谢。",
        nextLessonId: null
      }
    ].map(buildGuidedLesson);
  }

  function buildContent() {
    var lesson001MicroTasks = buildPreA1001MicroTasks();
    var lessons = [
      {
        id: "pre-a1-001",
        lessonId: "pre-a1-001",
        stageId: "Pre-A1",
        unitId: "pre-a1-daily-foundations",
        order: 1,
        title: "咖啡店 1：点一杯咖啡",
        shortTitle: "点杯咖啡",
        pathTitle: "咖啡点单",
        shortDescription: "学会一句点单表达",
        scenarioId: "coffee-shop-order",
        objectives: ["Say a polite coffee order in a real coffee shop scene."],
        knowledgePointIds: ["kp-pre-a1-001-order-drink", "kp-pre-a1-001-listen-question", "kp-pre-a1-001-listening-variants", "kp-pre-a1-001-politeness", "kp-pre-a1-001-coffee", "kp-pre-a1-001-tea", "kp-pre-a1-001-iced-coffee", "kp-pre-a1-001-water"],
        taskIds: lesson001MicroTasks.map(function (task) { return task.id; }),
        microTasks: lesson001MicroTasks,
        goal: "能在咖啡店礼貌地点一杯咖啡",
        scene: { title: "在咖啡店点单", description: "你走进咖啡店，店员问你想喝什么。" },
        nextLessonId: "pre-a1-002",
        contentVersion: "coffee_order_microtasks_v1"
      }
    ].concat(buildGuidedLessons());
    var tasks = buildTasks(lessons);

    var units = [
      {
        unitId: "pre-a1-daily-foundations",
        unitName: "Pre-A1 基础生活",
        stageId: "Pre-A1",
        lessonIds: PRE_A1_LESSON_IDS.slice(),
        homeLifeMap: {
          nodes: [
            { id: "coffee-order", label: "咖啡点单", iconKey: "coffee" },
            { id: "first-meeting", label: "认识朋友", iconKey: "people" },
            { id: "express-thoughts", label: "表达想法", iconKey: "person" },
            { id: "polite-response", label: "礼貌回应", iconKey: "thanks" }
          ],
          lessonSceneMap: {
            "pre-a1-001": "coffee-order",
            "pre-a1-002": "first-meeting",
            "pre-a1-003": "express-thoughts",
            "pre-a1-004": "express-thoughts",
            "pre-a1-005": "polite-response"
          }
        }
      }
    ];

    return {
      schemaVersion: 1,
      stages: [{ id: "Pre-A1", order: 1, lessonIds: PRE_A1_LESSON_IDS.slice(), nextStageId: "A1" }],
      units: units,
      lessons: lessons,
      knowledgePoints: buildKnowledgePoints(),
      tasks: tasks
    };
  }

  var api = {
    PRE_A1_LESSON_IDS: PRE_A1_LESSON_IDS.slice(),
    buildContent: buildContent,
    buildPreA1001MicroTasks: buildPreA1001MicroTasks
  };

  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (typeof window !== "undefined") window.PreA1CourseContent = api;
})();
