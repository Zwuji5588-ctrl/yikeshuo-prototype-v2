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

  function buildPreA1001MicroTasks() {
    var microtaskModule = getMicrotaskModule();
    if (microtaskModule && typeof microtaskModule.buildCoffeeOrderMicroTasks === "function") {
      return microtaskModule.buildCoffeeOrderMicroTasks();
    }
    return [];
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
    return ["kp-pre-a1-001-order-drink"];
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
      var id = "listen-choice-" + (index + 1);
      var targetText = round.correctAnswer || TARGET;
      var knowledgePointIds = index === 0
        ? ["kp-pre-a1-001-order-drink"]
        : ["kp-pre-a1-001-listening-variants"];
      return {
        id: id,
        lessonId: "pre-a1-001",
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
    return {
      id: task.id,
      taskId: task.id,
      lessonId: "pre-a1-001",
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
      source: "pre-a1-001-microtasks"
    };
  }

  function buildTasks() {
    return buildPreA1001MicroTasks().map(makeDomainTask);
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
      { id: "kp-pre-a1-003-like-coffee", stageId: "Pre-A1", lessonId: "pre-a1-003", type: "expression", targetText: "I like coffee.", meaning: "express preference", tags: ["preference"] },
      { id: "kp-pre-a1-004-want-coffee", stageId: "Pre-A1", lessonId: "pre-a1-004", type: "expression", targetText: "I want coffee.", meaning: "express want", tags: ["want"] },
      { id: "kp-pre-a1-005-thank-you", stageId: "Pre-A1", lessonId: "pre-a1-005", type: "expression", targetText: "Thank you.", meaning: "thanks", tags: ["politeness"] }
    ];
  }

  function buildContent() {
    var tasks = buildTasks();
    var lesson001TaskIds = tasks.map(function (task) { return task.id; });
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
        taskIds: lesson001TaskIds,
        microTasks: buildPreA1001MicroTasks(),
        goal: "能在咖啡店礼貌地点一杯咖啡",
        scene: { title: "在咖啡店点单", description: "你走进咖啡店，店员问你想喝什么。" }
      },
      { id: "pre-a1-002", lessonId: "pre-a1-002", stageId: "Pre-A1", unitId: "pre-a1-daily-foundations", order: 2, title: "Nice to meet you.", shortTitle: "初次见面", pathTitle: "初次见面", scenarioId: "first-meeting", objectives: ["Greet someone politely."], knowledgePointIds: ["kp-pre-a1-002-nice-to-meet-you"], taskIds: [], metadataOnly: true },
      { id: "pre-a1-003", lessonId: "pre-a1-003", stageId: "Pre-A1", unitId: "pre-a1-daily-foundations", order: 3, title: "I like coffee.", shortTitle: "表达喜好", pathTitle: "表达喜好", scenarioId: "preference", objectives: ["Say a simple preference."], knowledgePointIds: ["kp-pre-a1-003-like-coffee"], taskIds: [], metadataOnly: true },
      { id: "pre-a1-004", lessonId: "pre-a1-004", stageId: "Pre-A1", unitId: "pre-a1-daily-foundations", order: 4, title: "I want coffee.", shortTitle: "表达需求", pathTitle: "表达需求", scenarioId: "want", objectives: ["Say a simple want."], knowledgePointIds: ["kp-pre-a1-004-want-coffee"], taskIds: [], metadataOnly: true },
      { id: "pre-a1-005", lessonId: "pre-a1-005", stageId: "Pre-A1", unitId: "pre-a1-daily-foundations", order: 5, title: "Thank you.", shortTitle: "表达感谢", pathTitle: "表达感谢", scenarioId: "thanks", objectives: ["Thank someone politely."], knowledgePointIds: ["kp-pre-a1-005-thank-you"], taskIds: [], metadataOnly: true }
    ];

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
