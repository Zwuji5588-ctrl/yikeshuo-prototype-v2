(function () {
  "use strict";

  var TARGET = "I'd like a coffee, please.";

  function makeTask(value) {
    return Object.assign({
      options: [],
      requiresSpeechMock: false,
      feedbackType: "success"
    }, value);
  }

  function buildCoffeeOrderMicroTasks() {
    var tasks = [
      makeTask({ id: "goal", type: "intro", prompt: "今天会说", targetText: TARGET, buttonLabel: "开始", completionCondition: "primary_action", internalLearningPhase: "scene", estimatedSeconds: 20, learningObjective: "core_expression" }),
      makeTask({ id: "enter_scene", type: "scene", prompt: "你在咖啡店，店员问你想喝什么。", dialogue: ["Staff: What would you like?", "You: " + TARGET], buttonLabel: "进入场景", completionCondition: "primary_action", internalLearningPhase: "scene", estimatedSeconds: 25, learningObjective: "scenario_output" }),
      makeTask({ id: "listen_staff", type: "listen", prompt: "先听店员怎么问", targetText: "What would you like?", buttonLabel: "听店员怎么说", completionCondition: "playback_action", internalLearningPhase: "listening", estimatedSeconds: 25, learningObjective: "listening" }),
      makeTask({ id: "listen_answer", type: "listen", prompt: "听听你可以怎么回答", targetText: TARGET, buttonLabel: "听完了，继续", completionCondition: "playback_action", internalLearningPhase: "listening", estimatedSeconds: 25, learningObjective: "listening" }),
      makeTask({ id: "listen_choice", type: "listen_choice", prompt: "你听到的是哪一句？", rounds: [
        { options: [TARGET, "I'd like a tea, please."], correctAnswer: TARGET },
        { options: [TARGET, "I'd like an iced coffee, please."], correctAnswer: TARGET },
        { options: [TARGET, "I'd like water, please."], correctAnswer: TARGET }
      ], buttonLabel: "继续", completionCondition: "all_listening_rounds_correct", internalLearningPhase: "listening", feedbackType: "retry", estimatedSeconds: 45, learningObjective: "listening" }),
      makeTask({ id: "tap_understand", type: "tap_to_understand", prompt: "点一下核心表达", targetText: TARGET, tapTargets: [
        { text: "I'd like", translation: "我想要 / 我想来一份" },
        { text: "please", translation: "请" }
      ], buttonLabel: "继续", completionCondition: "all_tap_targets_completed", internalLearningPhase: "comprehension", feedbackType: "hint", estimatedSeconds: 30, learningObjective: "comprehension" }),
      makeTask({ id: "politeness", type: "politeness_choice", prompt: "哪一句更适合在咖啡店礼貌点单？", options: ["I want coffee.", TARGET], correctAnswer: TARGET, successMessage: "很好，这句更自然、更礼貌。", buttonLabel: "继续", completionCondition: "correct_option_selected", internalLearningPhase: "comprehension", estimatedSeconds: 25, learningObjective: "politeness" }),
      makeTask({ id: "repeat_like", type: "repeat_chunk", prompt: "跟我说一遍", targetText: "I'd like", buttonLabel: "按住跟读", requiresSpeechMock: true, minimumSpeechDurationMs: 1000, completionCondition: "speech_mock_over_one_second", internalLearningPhase: "imitation", estimatedSeconds: 25, learningObjective: "pronunciation" }),
      makeTask({ id: "repeat_coffee", type: "repeat_chunk", prompt: "再说一小段", targetText: "a coffee", buttonLabel: "按住跟读", requiresSpeechMock: true, minimumSpeechDurationMs: 1000, completionCondition: "speech_mock_over_one_second", internalLearningPhase: "imitation", estimatedSeconds: 25, learningObjective: "pronunciation" }),
      makeTask({ id: "repeat_please", type: "repeat_chunk", prompt: "把礼貌结尾说出来", targetText: "please", buttonLabel: "按住跟读", requiresSpeechMock: true, minimumSpeechDurationMs: 1000, completionCondition: "speech_mock_over_one_second", internalLearningPhase: "imitation", estimatedSeconds: 20, learningObjective: "pronunciation" }),
      makeTask({ id: "repeat_slow", type: "repeat_sentence", prompt: "先慢慢说一遍", targetText: TARGET, buttonLabel: "按住跟读", requiresSpeechMock: true, minimumSpeechDurationMs: 1000, completionCondition: "speech_mock_over_one_second", internalLearningPhase: "imitation", estimatedSeconds: 30, learningObjective: "pronunciation" }),
      makeTask({ id: "repeat_natural", type: "repeat_sentence", prompt: "像真实点单一样说一遍", targetText: TARGET, buttonLabel: "按住跟读", requiresSpeechMock: true, minimumSpeechDurationMs: 1000, completionCondition: "speech_mock_over_one_second", internalLearningPhase: "imitation", estimatedSeconds: 35, learningObjective: "pronunciation" }),
      makeTask({ id: "recall", type: "recall_prompt", prompt: "你来说", dialogue: ["Staff: What would you like?", "You: I'd like a ______, please."], buttonLabel: "按住说", requiresSpeechMock: true, minimumSpeechDurationMs: 1000, completionCondition: "speech_mock_over_one_second", internalLearningPhase: "recall", estimatedSeconds: 35, learningObjective: "recall" }),
      makeTask({ id: "substitution_one", type: "substitution", prompt: "换一种饮品", targetTemplate: "I'd like a ______, please.", options: [
        { label: "coffee", targetText: TARGET }, { label: "tea", targetText: "I'd like a tea, please." }, { label: "water", targetText: "I'd like water, please." }
      ], buttonLabel: "按住说", requiresSpeechMock: true, minimumSpeechDurationMs: 1000, completionCondition: "option_selected_and_speech_mock_over_one_second", internalLearningPhase: "substitution", estimatedSeconds: 35, learningObjective: "substitution" }),
      makeTask({ id: "substitution_two", type: "substitution", prompt: "再换一种说法", targetTemplate: "I'd like a ______, please.", options: [
        { label: "coffee", targetText: TARGET }, { label: "iced coffee", targetText: "I'd like an iced coffee, please." }, { label: "water", targetText: "I'd like water, please." }
      ], buttonLabel: "按住说", requiresSpeechMock: true, minimumSpeechDurationMs: 1000, completionCondition: "option_selected_and_speech_mock_over_one_second", internalLearningPhase: "substitution", estimatedSeconds: 35, learningObjective: "substitution" }),
      makeTask({ id: "scenario_fixed", type: "scenario_output", prompt: "你来回答", dialogue: ["Staff: What would you like?", "You: ________"], hintText: "可以说：" + TARGET, revealAnswerByDefault: false, buttonLabel: "按住回答", requiresSpeechMock: true, minimumSpeechDurationMs: 1000, completionCondition: "speech_mock_over_one_second", internalLearningPhase: "output", feedbackType: "hint", estimatedSeconds: 40, learningObjective: "scenario_output" }),
      makeTask({ id: "scenario_choice", type: "scenario_output", prompt: "这次你自己选", dialogue: ["Staff: What would you like?", "You: ________"], options: [
        { label: "coffee", targetText: TARGET }, { label: "tea", targetText: "I'd like a tea, please." }, { label: "iced coffee", targetText: "I'd like an iced coffee, please." }, { label: "water", targetText: "I'd like water, please." }
      ], revealAnswerByDefault: false, buttonLabel: "按住回答", requiresSpeechMock: true, minimumSpeechDurationMs: 1000, completionCondition: "option_selected_and_speech_mock_over_one_second", internalLearningPhase: "output", estimatedSeconds: 40, learningObjective: "scenario_output" }),
      makeTask({ id: "completion", type: "completion_summary", prompt: "你完成了一次咖啡店点单", masteredText: TARGET, transferTexts: ["I'd like a tea, please.", "I'd like an iced coffee, please.", "I'd like water, please."], migrationHint: "这个表达还能用于餐厅、酒吧等点单场景。", buttonLabel: "完成本课", completionCondition: "primary_action_after_all_tasks", internalLearningPhase: "review", estimatedSeconds: 25, learningObjective: "review" })
    ];
    var speechTaskCount = tasks.filter(function (task) { return task.requiresSpeechMock === true; }).length;
    tasks[tasks.length - 1].evidence = { speechTaskCount: speechTaskCount, listeningRounds: 3, substitutions: 2, scenarioOutputs: 2 };
    return tasks;
  }

  function attachToCourseContent(courseContent) {
    if (!courseContent || !Array.isArray(courseContent.stages)) return null;
    var lesson = null;
    courseContent.stages.some(function (stage) {
      return (stage.units || []).some(function (unit) {
        lesson = (unit.lessons || []).find(function (item) { return item.lessonId === "pre-a1-001"; }) || null;
        return !!lesson;
      });
    });
    if (!lesson) return null;
    lesson.title = "咖啡店 1：点一杯咖啡";
    lesson.goal = "能在咖啡店礼貌地说出 " + TARGET;
    lesson.scene = { title: "在咖啡店点单", description: "你走进咖啡店，店员问你想喝什么。" };
    lesson.microTasks = buildCoffeeOrderMicroTasks();
    return lesson;
  }

  var api = { TARGET_EXPRESSION: TARGET, buildCoffeeOrderMicroTasks: buildCoffeeOrderMicroTasks, attachToCourseContent: attachToCourseContent };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (typeof window !== "undefined") {
    window.PreA1001MicrotaskLesson = api;
    attachToCourseContent(window.CourseContentV1);
  }
})();
