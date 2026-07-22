(function () {
  "use strict";

  var LESSON_SESSION_SHELL_VERSION = "1.4.0";

  /* Step type display copy mapping (UX Polish v1).
   * 纯静态占位，不访问麦克风 / 音频 / 网络
   */
  var STEP_SHELL_MAP = {
    scene_intro: {
      stepTitle: "进入真实场景",
      stepSubtitle: "先知道今天要在哪个情境里开口",
      taskLabel: "场景",
      microHint: "看一眼场景，再开始听第一句",
      primaryText: "",
      secondaryText: "",
      helperText: "准备好后进入学习",
      actionLabel: "进入学习",
      secondaryActionLabel: "",
      visualType: "scene",
      chips: ["今日表达"],
      placeholderAction: "",
    },
    listening_input: {
      stepTitle: "先听懂",
      stepSubtitle: "听清对方在问什么，再准备回答",
      taskLabel: "听懂",
      microHint: "先完整听一遍，不急着开口",
      primaryText: "",
      secondaryText: "",
      helperText: "听完后确认你理解了",
      actionLabel: "我听懂了",
      secondaryActionLabel: "",
      visualType: "listening",
      chips: ["听力输入"],
      placeholderAction: "播放语音",
    },
    key_breakdown: {
      stepTitle: "抓住关键表达",
      stepSubtitle: "只看最重要的一点，不讲复杂语法",
      taskLabel: "理解",
      microHint: "点开核心词块，看看中文含义",
      primaryText: "",
      secondaryText: "",
      helperText: "看一下中文意思和使用场景",
      actionLabel: "继续",
      secondaryActionLabel: "",
      visualType: "breakdown",
      chips: ["核心表达"],
      placeholderAction: "",
    },
    imitation: {
      stepTitle: "跟着说一遍",
      stepSubtitle: "先模仿语气和节奏，不追求完美",
      taskLabel: "跟读",
      microHint: "听完示范后，再完整说一遍",
      primaryText: "",
      secondaryText: "",
      helperText: "说完后可以继续下一步",
      actionLabel: "我说完了",
      secondaryActionLabel: "",
      visualType: "imitation",
      chips: ["录音占位", "无需录音"],
      placeholderAction: "录音按钮占位",
    },
    substitution: {
      stepTitle: "换个词也会说",
      stepSubtitle: "把同一个句型换成自己的内容",
      taskLabel: "替换",
      microHint: "选择一个替换内容",
      primaryText: "",
      secondaryText: "",
      helperText: "换好后再继续",
      actionLabel: "继续",
      secondaryActionLabel: "",
      visualType: "substitution",
      chips: ["替换表达"],
      placeholderAction: "",
    },
    speaking_output: {
      stepTitle: "自己说出来",
      stepSubtitle: "把刚学的表达用在当前情境里",
      taskLabel: "输出",
      microHint: "想好后说出完整回答",
      primaryText: "",
      secondaryText: "",
      helperText: "说完后提交表达",
      actionLabel: "完成表达",
      secondaryActionLabel: "",
      visualType: "speaking",
      chips: ["情境表达"],
      placeholderAction: "开始回答",
    },
    feedback_review: {
      stepTitle: "本节复盘",
      stepSubtitle: "看看今天完成了哪些动作",
      taskLabel: "复盘",
      microHint: "当前反馈为原型能力，不包含真实发音评分",
      primaryText: "完成占位反馈",
      secondaryText: "",
      helperText: "学习记录保存后即可完成",
      actionLabel: "完成本节",
      secondaryActionLabel: "",
      visualType: "review",
      chips: ["复盘"],
      placeholderAction: "",
    },
  };

  /* 完成占位视图文案 */
  var COMPLETED_VIEW = {
    stepTitle: "本节完成",
    stepSubtitle: "你已经走完一次完整的听懂、模仿、输出流程",
    noteText: "真实进度保存将在后续 Pipeline 接入",
    actionLabel: "回到首页",
    visualType: "completed",
  };

  var SINGLE_ACTION_STEP_COPY = {
    scene_intro: {
      stepTitle: "进入场景",
      stepSubtitle: "先听一遍今天要学的表达",
      taskLabel: "",
      primaryText: "今天会说",
      secondaryText: "",
      microHint: "",
      sentenceParts: [
        { text: "Hi", translation: "你好", suffix: ", " },
        { text: "I'm", translation: "我是", suffix: " " },
        { text: "Coco", translation: "可可", suffix: "." },
      ],
      actionLabel: "开始听",
      feedbackLabel: "正在播放",
      visualType: "scene",
      chips: [],
      placeholderAction: "",
    },
    listening_input: {
      stepTitle: "听懂表达",
      stepSubtitle: "听清句子，再继续",
      taskLabel: "",
      primaryText: "先听这一句",
      secondaryText: "",
      microHint: "",
      sentenceParts: [
        { text: "Hi", translation: "你好", suffix: ", " },
        { text: "I'm", translation: "我是", suffix: " " },
        { text: "Coco", translation: "可可", suffix: "." },
      ],
      actionLabel: "听完了，继续",
      feedbackLabel: "听懂了",
      visualType: "listening",
      chips: [],
      placeholderAction: "播放语音",
    },
    key_breakdown: {
      stepTitle: "拆开理解",
      stepSubtitle: "点开词块看含义",
      taskLabel: "",
      primaryText: "看懂这一句",
      secondaryText: "",
      microHint: "",
      sentenceParts: [
        { text: "Hi", translation: "你好", suffix: ", " },
        { text: "I'm", translation: "我是", suffix: " " },
        { text: "Coco", translation: "可可", suffix: "." },
      ],
      actionLabel: "开始模仿",
      feedbackLabel: "明白了",
      visualType: "breakdown",
      chips: [],
      placeholderAction: "",
    },
    imitation: {
      stepTitle: "跟读",
      stepSubtitle: "听完后模仿说一遍",
      taskLabel: "",
      primaryText: "跟着说",
      secondaryText: "",
      microHint: "",
      sentenceParts: [
        { text: "Hi", translation: "你好", suffix: ", " },
        { text: "I'm", translation: "我是", suffix: " " },
        { text: "Coco", translation: "可可", suffix: "." },
      ],
      actionLabel: "按住跟读",
      feedbackLabel: "不错，继续",
      visualType: "imitation",
      chips: [],
      placeholderAction: "录音跟读",
    },
    substitution: {
      stepTitle: "换成你的名字",
      stepSubtitle: "换成你的名字",
      taskLabel: "",
      primaryText: "换成你的名字",
      secondaryText: "",
      microHint: "",
      sentenceParts: [
        { text: "Hi", translation: "你好", suffix: ", " },
        { text: "I'm", translation: "我是", suffix: " " },
        { text: "your name", translation: "你的名字", suffix: "." },
      ],
      actionLabel: "换我试试",
      feedbackLabel: "换得很好",
      visualType: "substitution",
      chips: [],
      placeholderAction: "",
    },
    speaking_output: {
      stepTitle: "完整表达",
      stepSubtitle: "把句子完整说出来",
      taskLabel: "",
      primaryText: "现在自己说",
      secondaryText: "",
      microHint: "",
      sentenceParts: [
        { text: "Hi", translation: "你好", suffix: ", " },
        { text: "I'm", translation: "我是", suffix: " " },
        { text: "Coco", translation: "可可", suffix: ". " },
        { text: "Nice to meet you", translation: "很高兴认识你", suffix: "." },
      ],
      actionLabel: "按住说话",
      feedbackLabel: "已完成，查看结果",
      visualType: "speaking",
      chips: [],
      placeholderAction: "开始说",
    },
    feedback_review: {
      stepTitle: "本课完成",
      stepSubtitle: "本课完成",
      taskLabel: "",
      primaryText: "本课完成",
      secondaryText: "学习记录已保存",
      microHint: "",
      sentenceParts: [],
      actionLabel: "完成本课",
      feedbackLabel: "完成",
      visualType: "review",
      chips: [],
      placeholderAction: "",
    },
  };

  Object.keys(SINGLE_ACTION_STEP_COPY).forEach(function (stepType) {
    STEP_SHELL_MAP[stepType] = SINGLE_ACTION_STEP_COPY[stepType];
  });

  COMPLETED_VIEW = {
    stepTitle: "本节完成",
    stepSubtitle: "学习记录已保存",
    noteText: "可以回到首页继续学习",
    actionLabel: "完成本课",
    visualType: "completed",
  };

  function getPipelineModule() {
    if (typeof window !== "undefined" && window.LessonCompletionPipeline) {
      return window.LessonCompletionPipeline;
    }
    if (typeof require !== "undefined") {
      try {
        return require("./lesson-completion-pipeline.js");
      } catch (e) {
        return null;
      }
    }
    return null;
  }

  function getSpeechMockModule() {
    if (typeof window !== "undefined" && window.LessonSpeechMock) {
      return window.LessonSpeechMock;
    }
    if (typeof require !== "undefined") {
      try {
        return require("./lesson-speech-mock.js");
      } catch (e) {
        return null;
      }
    }
    return null;
  }

  function getAudioCoordinator() {
    if (typeof window !== "undefined" && window.LessonAudioCoordinator) {
      return window.LessonAudioCoordinator;
    }
    if (typeof require !== "undefined") {
      try {
        return require("./lesson-audio-coordinator.js");
      } catch (e) {
        return null;
      }
    }
    return null;
  }

  function stopLessonResources(reason) {
    var audio = getAudioCoordinator();
    if (!audio) return;
    if (typeof audio.stop === "function") audio.stop(reason || "lesson_resource_cleanup");
    if (typeof audio.endRecording === "function") audio.endRecording();
  }

  function isPlainObject(value) {
    return value !== null && typeof value === "object" && !Array.isArray(value);
  }

  function getRunnerModule() {
    if (typeof window !== "undefined" && window.SevenStepLessonRunner) {
      return window.SevenStepLessonRunner;
    }
    if (typeof require !== "undefined") {
      try {
        return require("../runners/seven-step-lesson-runner.js");
      } catch (e) {
        return null;
      }
    }
    return null;
  }

  function getCourseContentModule() {
    if (typeof window !== "undefined" && window.CourseContentV1) {
      return window.CourseContentV1;
    }
    if (typeof require !== "undefined") {
      try {
        return require("../data/course-content-v1.js");
      } catch (e) {
        return null;
      }
    }
    return null;
  }

  function getCourseContentDomain() {
    if (typeof window !== "undefined" && window.CourseContentDomain) {
      return window.CourseContentDomain;
    }
    if (typeof require !== "undefined") {
      try {
        return require("../domain/course-content/course-content-domain.js");
      } catch (e) {
        return null;
      }
    }
    return null;
  }

  function findDomainLessonById(lessonId) {
    var domain = getCourseContentDomain();
    if (!domain || typeof domain.getLesson !== "function") return null;
    return domain.getLesson(lessonId);
  }

  function findLessonById(courseContent, lessonId) {
    if (!isPlainObject(courseContent) || !Array.isArray(courseContent.stages)) {
      return null;
    }
    for (var i = 0; i < courseContent.stages.length; i++) {
      var stage = courseContent.stages[i];
      if (!stage || !Array.isArray(stage.units)) continue;
      for (var j = 0; j < stage.units.length; j++) {
        var unit = stage.units[j];
        if (!unit || !Array.isArray(unit.lessons)) continue;
        for (var k = 0; k < unit.lessons.length; k++) {
          if (unit.lessons[k] && unit.lessons[k].lessonId === lessonId) {
            return unit.lessons[k];
          }
        }
      }
    }
    return null;
  }

  /* Extract display text from step.content without changing Course Content. */
  function extractStepText(step) {
    if (!isPlainObject(step) || !isPlainObject(step.content)) {
      return { primaryText: "", secondaryText: "" };
    }
    var c = step.content;
    var primary = "";
    var secondary = "";

    if (typeof c.audioScript === "string") primary = c.audioScript;
    else if (typeof c.targetText === "string") primary = c.targetText;
    else if (typeof c.template === "string") primary = c.template;
    else if (typeof c.task === "string") primary = c.task;
    else if (typeof c.description === "string") primary = c.description;
    else if (typeof c.summary === "string") primary = c.summary;

    if (typeof c.translation === "string") secondary = c.translation;
    else if (typeof c.notes === "string") secondary = c.notes;
    else if (typeof c.instruction === "string") secondary = c.instruction;
    else if (typeof c.expectedOutput === "string") secondary = c.expectedOutput;
    else if (Array.isArray(c.slots)) secondary = c.slots.join(" / ");

    return { primaryText: primary, secondaryText: secondary };
  }

  function mapStepTypeToShellContent(step) {
    if (!isPlainObject(step) || typeof step.stepType !== "string") {
      return null;
    }
    var base = STEP_SHELL_MAP[step.stepType];
    if (!base) return null;
    var extracted = extractStepText(step);
    return {
      stepTitle: base.stepTitle,
      stepSubtitle: base.stepSubtitle,
      taskLabel: base.taskLabel,
      primaryText: base.primaryText || extracted.primaryText,
      secondaryText: Object.prototype.hasOwnProperty.call(base, "secondaryText")
        ? base.secondaryText
        : extracted.secondaryText,
      helperText: base.helperText,
      microHint: base.microHint,
      sentenceParts: Array.isArray(base.sentenceParts) ? base.sentenceParts.map(function (part) {
        return {
          text: part.text,
          translation: part.translation,
          suffix: part.suffix || "",
        };
      }) : [],
      actionLabel: base.actionLabel,
      feedbackLabel: base.feedbackLabel || "继续",
      secondaryActionLabel: base.secondaryActionLabel,
      visualType: base.visualType,
      chips: base.chips,
      placeholderAction: base.placeholderAction,
    };
  }

  /* ── Shell State ── */
  function createLessonSessionShellState(options) {
    var opts = isPlainObject(options) ? options : {};
    var lesson = opts.lesson;
    var runnerState = opts.runnerState;
    var runner = getRunnerModule();
    if (!runner) {
      throw new Error("SevenStepLessonRunner not available");
    }
    var resolvedRunnerState = runnerState || runner.createLessonRunState(lesson);
    return {
      lessonId: lesson && lesson.lessonId ? lesson.lessonId : null,
      lesson: lesson,
      runnerState: resolvedRunnerState,
      completed: false,
      pageMode: "task",
      completionResult: null,
      completionFinalization: null,
      speechMockState: null,
    };
  }

  function getLessonSessionProgress(options) {
    var opts = isPlainObject(options) ? options : {};
    var runner = getRunnerModule();
    if (!runner) {
      return { totalSteps: 0, progressPercent: 0 };
    }
    var lesson = opts.lesson;
    var runnerState = opts.runnerState || runner.createLessonRunState(lesson);
    var snapshot = runner.getRunnerSnapshot(lesson, runnerState);
    var totalSteps = snapshot.totalSteps;
    var completedCount = snapshot.completedCount;
    var progressPercent = totalSteps === 0 ? 0 : Math.round((completedCount / totalSteps) * 100);
    if (progressPercent < 0) progressPercent = 0;
    if (progressPercent > 100) progressPercent = 100;
    return { totalSteps: totalSteps, progressPercent: progressPercent };
  }

  function getLessonDisplayTitle(lesson) {
    if (!lesson) return "";
    return String(lesson.shortTitle || lesson.title || "").trim();
  }

  function getLessonSessionStepViewModel(options) {
    var opts = isPlainObject(options) ? options : {};
    var runner = getRunnerModule();
    if (!runner) return null;
    var lesson = opts.lesson;
    var runnerState = opts.runnerState || runner.createLessonRunState(lesson);
    var snapshot = runner.getRunnerSnapshot(lesson, runnerState);
    var currentStep = runner.getCurrentStep(lesson, runnerState);
    var mapped = mapStepTypeToShellContent(currentStep);
    if (!mapped) {
      mapped = {
        stepTitle: "",
        stepSubtitle: "",
        taskLabel: "",
        primaryText: "",
        secondaryText: "",
        helperText: "",
        microHint: "",
        sentenceParts: [],
        actionLabel: "继续",
        secondaryActionLabel: "",
        visualType: "",
        chips: [],
        placeholderAction: "",
      };
    }
    var progress = getLessonSessionProgress({ lesson: lesson, runnerState: runnerState });
    var stageAbilityGrowth = getCurrentAbilityGrowthSnapshot();
    return {
      lessonId: lesson && lesson.lessonId ? lesson.lessonId : null,
      lessonTitle: getLessonDisplayTitle(lesson),
      currentStepIndex: snapshot.currentStepIndex,
      totalSteps: snapshot.totalSteps,
      stepType: snapshot.currentStepType,
      stepTitle: mapped.stepTitle,
      stepSubtitle: mapped.stepSubtitle,
      taskLabel: mapped.taskLabel,
      primaryText: mapped.primaryText,
      secondaryText: mapped.secondaryText,
      helperText: mapped.helperText,
      microHint: mapped.microHint,
      sentenceParts: mapped.sentenceParts,
      actionLabel: mapped.actionLabel,
      feedbackLabel: mapped.feedbackLabel,
      secondaryActionLabel: mapped.secondaryActionLabel,
      canGoBack: !snapshot.isFirstStep,
      isLastStep: snapshot.isLastStep,
      progressPercent: progress.progressPercent,
      courseProgressPercent: progress.progressPercent,
      stageAbilityGrowth: stageAbilityGrowth,
      stageAbilityProgressPercent: stageAbilityGrowth.progressPercent,
      currentExecutableTask: snapshot.currentStepIndex + 1,
      totalExecutableTasks: snapshot.totalSteps,
      visualType: mapped.visualType,
      chips: mapped.chips,
      placeholderAction: mapped.placeholderAction,
    };
  }

  /* ── 渲染 ──
   * DOM only: no local storage, network, or microphone access.
   */
  var currentContainer = null;
  var currentShellState = null;
  var currentOptions = null;
  var currentRenderedMicroTaskId = null;

  function clearContainer(container) {
    if (!container) return;
    while (container.firstChild) {
      container.removeChild(container.firstChild);
    }
  }

  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text != null) node.textContent = text;
    return node;
  }

  function svgIcon(paths) {
    var svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("aria-hidden", "true");
    for (var i = 0; i < paths.length; i++) {
      var path = document.createElementNS("http://www.w3.org/2000/svg", "path");
      path.setAttribute("d", paths[i]);
      svg.appendChild(path);
    }
    return svg;
  }

  var HINT_FACTOR_BY_LEVEL = Object.freeze({
    0: 1,
    1: 0.85,
    2: 0.65,
    3: 0.4
  });

  var VALID_HINT_POLICIES = Object.freeze(["none", "single", "progressive"]);

  var DEFAULT_HINT_POLICY_BY_TASK_TYPE = Object.freeze({
    intro: "none",
    scene: "none",
    listen: "none",
    listening_input: "none",
    completion_summary: "none",
    feedback_review: "none",
    tap_to_understand: "single",
    listen_choice: "progressive",
    repeat_chunk: "progressive",
    repeat_sentence: "progressive",
    recall_prompt: "progressive",
    imitation: "progressive",
    speaking: "progressive",
    speaking_output: "progressive",
    substitution: "progressive",
    scenario_output: "progressive",
    politeness_choice: "progressive"
  });

  function resolveHintPolicy(task, cefrStage) {
    if (!task || !task.type) return "none";
    if (task.hintPolicyOverride && VALID_HINT_POLICIES.indexOf(task.hintPolicyOverride) >= 0) {
      return task.hintPolicyOverride;
    }
    return DEFAULT_HINT_POLICY_BY_TASK_TYPE[task.type] || "none";
  }

  function validateHintPolicyOverride(task) {
    if (!task || !task.hintPolicyOverride) return { ok: true, errors: [] };
    var policy = task.hintPolicyOverride;
    var errors = [];
    if (VALID_HINT_POLICIES.indexOf(policy) < 0) {
      errors.push("hintPolicyOverride must be none, single, or progressive");
    }
    if (policy === "none" && (task.hintText || task.hints || task.hintLevels)) {
      errors.push("none hintPolicyOverride cannot carry executable hint content");
    }
    return { ok: errors.length === 0, errors: errors };
  }

  function getTaskAudioInput(task) {
    if (!task) return null;
    var text = "";
    if (task.type === "scenario_output" && Array.isArray(task.dialogue)) {
      var staffLine = task.dialogue.find(function (line) { return /^Staff\s*:/i.test(String(line || "")); });
      text = String(staffLine || task.dialogue[0] || "").replace(/^Staff\s*:\s*/i, "").trim();
    }
    if (!text && typeof task.audioScript === "string") text = task.audioScript;
    else if (typeof task.targetText === "string") text = task.targetText;
    else if (Array.isArray(task.dialogue) && task.dialogue.length) text = task.dialogue.join(" ");
    else if (typeof task.prompt === "string") text = task.prompt;
    return {
      taskId: task.id || task.taskId || null,
      text: text,
      audioUrl: task.audioUrl || task.audioSrc || null,
      source: "lesson_task_audio"
    };
  }

  function getTaskAnalysisText(task) {
    if (!task) return "";
    var explicit = String(task.explanation || task.analysisText || task.explanationText || "").trim();
    if (explicit) return explicit;
    if (task.type === "intro" || task.type === "scene" || task.type === "listen" || task.type === "completion_summary") return "";
    var expression = task.targetText || task.correctAnswer || "";
    if (!expression && Array.isArray(task.options)) {
      for (var i = 0; i < task.options.length; i++) {
        if (task.options[i] && task.options[i].targetText) {
          expression = task.options[i].targetText;
          break;
        }
      }
    }
    if (!expression && task.targetTemplate) expression = task.targetTemplate;
    if (!expression && Array.isArray(task.tapTargets)) expression = task.tapTargets.map(function (item) { return item.text; }).filter(Boolean).join(" ... ");
    if (!expression) return "";
    if (task.type === "tap_to_understand") return expression + " 是这一题要理解的核心表达";
    if (task.type === "listen_choice") return "先听清饮品和修饰词，再选择听到的表达";
    if (task.type === "politeness_choice") return expression + " 更适合礼貌点单";
    if (task.type === "repeat_chunk" || task.type === "repeat_sentence" || task.type === "recall_prompt") return "跟着标准音，把 " + expression + " 说完整";
    if (task.type === "substitution") return "先选替换内容，再组成完整表达";
    if (task.type === "scenario_output") return "根据店员提问，说出自己的点单表达";
    return expression + " 是当前任务的关键表达";
  }

  function getHintAttempt(state, task, lessonId) {
    if (!state || !task) return null;
    if (!state.hintAttemptsByTask) state.hintAttemptsByTask = {};
    if (!state.hintAttemptCounters) state.hintAttemptCounters = {};
    var taskId = task.id || task.taskId;
    var completed = Array.isArray(state.completedTaskIds) && state.completedTaskIds.indexOf(taskId) >= 0;
    var attemptKind = completed ? "revisit" : "initial";
    var existing = state.hintAttemptsByTask[taskId];
    if (existing && existing.attemptKind === attemptKind) return existing;
    var countKey = taskId + ":" + attemptKind;
    var nextCount = (Number(state.hintAttemptCounters[countKey]) || 0) + 1;
    state.hintAttemptCounters[countKey] = nextCount;
    var policy = resolveHintPolicy(task);
    var attempt = {
      taskId: taskId,
      attemptId: [lessonId || "lesson", taskId, attemptKind, nextCount].join(":"),
      attemptKind: attemptKind,
      hintPolicy: policy,
      highestHintLevel: 0,
      hintFactor: HINT_FACTOR_BY_LEVEL[0],
      usedHint: false,
      recordedHintLevels: []
    };
    state.hintAttemptsByTask[taskId] = attempt;
    return attempt;
  }

  function getCurrentHintAttemptPayload(task) {
    if (!currentShellState || !currentShellState.microTaskState || !task) return {};
    var attempt = getHintAttempt(currentShellState.microTaskState, task, currentShellState.lessonId);
    if (!attempt) return {};
    return {
      attemptId: attempt.attemptId,
      attemptKind: attempt.attemptKind,
      hintUsed: !!attempt.usedHint,
      hintPolicy: attempt.hintPolicy,
      highestHintLevel: Number(attempt.highestHintLevel) || 0,
      hintFactor: Number(attempt.hintFactor) || 1
    };
  }

  function buildHintMessage(task, level) {
    if (!task) return "";
    if (task.type === "tap_to_understand") return "提示：选择这句核心表达";
    if (task.type === "listen_choice") {
      var listenState = currentShellState && currentShellState.microTaskState;
      var roundState = listenState ? getListenChoiceRuntimeState(listenState, task) : null;
      return buildListenChoiceHintMessage(task, roundState && roundState.round, level);
    }
    if (task.type === "substitution") {
      if (level === 1) return "提示：先看要替换的关键词";
      if (level === 2) return "提示：保留句子开头和礼貌结尾";
      return "提示：组合成一句完整点单表达";
    }
    if (task.type === "scenario_output") {
      if (level === 1) return "提示：先回应店员的问题";
      if (level === 2) return "提示：可以从 I'd like 开始";
      return task.hintText || "提示：说出完整点单句";
    }
    if (task.type === "politeness_choice") {
      if (level === 1) return "提示：注意礼貌语气";
      if (level === 2) return "提示：please 常放在句尾";
      return "提示：选择更自然礼貌的一句";
    }
    if (task.requiresSpeechMock) {
      if (level === 1) return "提示：先分清停顿位置";
      if (level === 2) return "提示：重读核心词";
      return "提示：分段说完整句子";
    }
    return task.hintText || "提示：先抓住这一题的核心表达";
  }

  function buildListenChoiceHintMessage(task, round, level) {
    if (level <= 1) return "注意听饮品名称";
    if (level === 2) return "留意是否出现 iced、hot、large 等修饰词";
    var correct = round && round.correctAnswer ? String(round.correctAnswer) : String(task && (task.correctAnswer || task.targetText) || "");
    var options = round && Array.isArray(round.options) ? round.options : (task && Array.isArray(task.options) ? task.options : []);
    var stopWords = { i: true, d: true, id: true, like: true, a: true, an: true, the: true, please: true, would: true, you: true };
    var correctWords = correct.toLowerCase().match(/[a-z]+/g) || [];
    var otherWords = {};
    options.forEach(function (option) {
      if (option === correct) return;
      (String(option).toLowerCase().match(/[a-z]+/g) || []).forEach(function (word) { otherWords[word] = true; });
    });
    var distinct = correctWords.filter(function (word) { return !stopWords[word] && !otherWords[word]; });
    if (!distinct.length) distinct = correctWords.filter(function (word) { return !stopWords[word]; });
    if (distinct.length) return "留意是否听到了 " + distinct.slice(0, 2).join(" ");
    return "留意正确表达里的关键饮品词";
  }

  function recordHintUse(task, attempt, level) {
    if (!task || !attempt || level <= 0) return;
    if (attempt.recordedHintLevels.indexOf(level) >= 0) return;
    attempt.recordedHintLevels.push(level);
    recordEvidenceEvent("task_hint_used", {
      taskId: task.id,
      taskType: task.type,
      attemptId: attempt.attemptId,
      attemptKind: attempt.attemptKind,
      hintPolicy: attempt.hintPolicy,
      hintLevel: level,
      hintFactor: HINT_FACTOR_BY_LEVEL[level],
      source: "lesson_session_shell"
    });
  }

  function applyHintForCurrentTask(task) {
    if (!currentShellState || !currentShellState.microTaskState || !task) return;
    var state = currentShellState.microTaskState;
    var attempt = getHintAttempt(state, task, currentShellState.lessonId);
    if (!attempt || attempt.hintPolicy === "none") return;
    var nextLevel = attempt.hintPolicy === "single" ? 3 : Math.min(3, (Number(attempt.highestHintLevel) || 0) + 1);
    if (nextLevel > attempt.highestHintLevel) {
      attempt.highestHintLevel = nextLevel;
      attempt.hintFactor = HINT_FACTOR_BY_LEVEL[nextLevel];
      attempt.usedHint = true;
      recordHintUse(task, attempt, nextLevel);
    } else if (attempt.hintPolicy === "single") {
      attempt.highestHintLevel = 3;
      attempt.hintFactor = HINT_FACTOR_BY_LEVEL[3];
      attempt.usedHint = true;
    }
    state.feedback = buildHintMessage(task, attempt.highestHintLevel);
    saveMicroTaskLessonDraft(currentShellState.lesson, state);
    rerender();
  }

  function renderPracticeShellIllustration(container) {
    var scene = el("div", "ls-bird lesson-session__illustration");
    scene.setAttribute("aria-hidden", "true");
    scene.appendChild(el("span", "", "🙂"));
    scene.appendChild(el("div", "lesson-sun"));
    scene.appendChild(el("div", "lesson-cloud lesson-cloud-a"));
    scene.appendChild(el("div", "lesson-cloud lesson-cloud-b"));
    scene.appendChild(el("div", "lesson-spark lesson-spark-a"));
    scene.appendChild(el("div", "lesson-spark lesson-spark-b"));

    var kid = el("div", "lesson-kid");
    kid.appendChild(el("div", "kid-hair kid-hair-a"));
    kid.appendChild(el("div", "kid-hair kid-hair-b"));
    var head = el("div", "kid-head");
    head.appendChild(el("i", "kid-ear kid-ear-left"));
    head.appendChild(el("i", "kid-ear kid-ear-right"));
    head.appendChild(el("i", "kid-eye kid-eye-left"));
    head.appendChild(el("i", "kid-eye kid-eye-right"));
    head.appendChild(el("i", "kid-mouth"));
    kid.appendChild(head);
    kid.appendChild(el("div", "kid-arm kid-arm-left"));
    kid.appendChild(el("div", "kid-arm kid-arm-right"));
    kid.appendChild(el("div", "kid-body"));
    kid.appendChild(el("div", "kid-leg kid-leg-left"));
    kid.appendChild(el("div", "kid-leg kid-leg-right"));
    kid.appendChild(el("div", "kid-shoe kid-shoe-left"));
    kid.appendChild(el("div", "kid-shoe kid-shoe-right"));
    scene.appendChild(kid);
    scene.appendChild(el("div", "lesson-ground"));
    scene.appendChild(el("div", "lesson-shrub lesson-shrub-left"));
    scene.appendChild(el("div", "lesson-shrub lesson-shrub-right"));
    container.appendChild(scene);
  }

  function createLessonHelperButton(className, label, paths) {
    var button = el("button", "ls-act-btn " + className);
    button.type = "button";
    button.setAttribute("aria-label", label);
    button.setAttribute("aria-pressed", "false");
    button.appendChild(svgIcon(paths));
    button.appendChild(el("span", "", label));
    return button;
  }

  function renderInteractiveSentence(container, sentenceParts) {
    if (!Array.isArray(sentenceParts) || !sentenceParts.length) return;
    var sentence = el("div", "lesson-session__sentence");
    var fullSentence = sentenceParts.map(function (part) {
      return (part.text || "") + (part.suffix || "");
    }).join("");
    sentence.setAttribute("aria-label", fullSentence);

    var activeBubble = null;
    var activeToken = null;
    var hideTimer = null;
    sentenceParts.forEach(function (part) {
      var token = el("button", "lesson-session__sentence-token");
      token.type = "button";
      token.setAttribute("data-translation", part.translation || "");
      token.setAttribute("aria-label", part.text + "，点击查看含义");
      token.appendChild(el("span", "lesson-session__sentence-token-text", part.text));
      var bubble = el("span", "lesson-session__translation-bubble", part.translation || "");
      bubble.hidden = true;
      token.appendChild(bubble);
      token.addEventListener("click", function () {
        if (activeBubble && activeBubble !== bubble) activeBubble.hidden = true;
        if (activeToken && activeToken !== token) activeToken.classList.remove("active");
        if (hideTimer) clearTimeout(hideTimer);
        bubble.hidden = false;
        token.classList.add("active");
        activeBubble = bubble;
        activeToken = token;
        hideTimer = setTimeout(function () {
          bubble.hidden = true;
          token.classList.remove("active");
          if (activeBubble === bubble) activeBubble = null;
          if (activeToken === token) activeToken = null;
        }, 1100);
      });
      sentence.appendChild(token);
      if (part.suffix) sentence.appendChild(document.createTextNode(part.suffix));
    });
    container.appendChild(sentence);
  }

  function renderChips(container, chips) {
    if (!chips || !chips.length) return;
    var chipWrap = el("div", "lesson-session__chips");
    for (var i = 0; i < chips.length; i++) {
      chipWrap.appendChild(el("span", "lesson-session__chip", chips[i]));
    }
    container.appendChild(chipWrap);
  }

  function renderPlaceholderAction(container, placeholderAction, stepType, stepIndex) {
    if (!placeholderAction) return;
    var wrap = el("div", "lesson-session__placeholder-action");

    /* Check whether a mock result already exists. */
    var speechMock = getSpeechMockModule();
    var existingResult = null;
    if (speechMock && currentShellState && currentShellState.speechMockState && stepType) {
      existingResult = speechMock.getSpeechMockResultForStep({
        state: currentShellState.speechMockState,
        stepType: stepType,
      });
    }

    if (existingResult) {
      /* Existing mock result: show the result. */
      renderSpeechMockResult(wrap, existingResult);
    } else if (stepType === "listening_input" || stepType === "imitation" || stepType === "speaking_output") {
      /* Interactive mock button. */
      var mockBtn = el("button", "lesson-session__speech-mock-button", placeholderAction);
      mockBtn.type = "button";
      mockBtn.setAttribute("data-speech-mock", stepType);
      wrap.appendChild(mockBtn);
      mockBtn.addEventListener("click", function () {
        handleSpeechMockClick(stepType, stepIndex);
      });
    } else {
      /* Static placeholder. */
      var mockControl = el("div", "lesson-session__mock-control", placeholderAction);
      wrap.appendChild(mockControl);
    }

    container.appendChild(wrap);
  }

  function renderSpeechMockResult(container, result) {
    var statusDiv = el("div", "lesson-session__speech-mock-status");
    statusDiv.appendChild(el("span", "lesson-session__speech-mock-label", result.label));
    if (typeof result.score === "number") {
      statusDiv.appendChild(el("span", "lesson-session__speech-mock-score", result.score + " ?"));
    }
    statusDiv.appendChild(el("div", "lesson-session__speech-mock-message", result.message));
    container.appendChild(statusDiv);
  }

  function handleSpeechMockClick(stepType, stepIndex) {
    var speechMock = getSpeechMockModule();
    if (!speechMock || !currentShellState) return;
    if (!currentShellState.speechMockState) {
      currentShellState.speechMockState = speechMock.createLessonSpeechMockState();
    }
    var lesson = currentShellState.lesson;
    var step = null;
    if (lesson && Array.isArray(lesson.steps)) {
      step = lesson.steps[stepIndex] || null;
    }
    var result;
    if (stepType === "listening_input") {
      result = speechMock.createMockPlaybackResult({ lesson: lesson, step: step, stepIndex: stepIndex });
    } else if (stepType === "imitation") {
      result = speechMock.createMockImitationResult({ lesson: lesson, step: step, stepIndex: stepIndex });
    } else if (stepType === "speaking_output") {
      result = speechMock.createMockSpeakingResult({ lesson: lesson, step: step, stepIndex: stepIndex });
    } else {
      return;
    }
    speechMock.recordSpeechMockResult({ state: currentShellState.speechMockState, result: result });
    rerender();
  }

  function renderSpeechSummary(container, state) {
    var speechMock = getSpeechMockModule();
    if (!speechMock || !state) return;
    var summary = speechMock.getSpeechMockSummary(state);
    if (!summary) return;
    var wrap = el("div", "lesson-session__speech-summary");

    var row1 = el("div", "lesson-session__speech-summary-row");
    row1.appendChild(el("span", "lesson-session__completion-label", "standard audio"));
    row1.appendChild(el("span", "lesson-session__speech-mock-label", summary.playbackCompleted ? "done" : "pending"));
    wrap.appendChild(row1);

    var row2 = el("div", "lesson-session__speech-summary-row");
    row2.appendChild(el("span", "lesson-session__completion-label", "跟读"));
    row2.appendChild(el("span", "lesson-session__speech-mock-label", summary.imitationCompleted ? "done" : "pending"));
    wrap.appendChild(row2);

    var row3 = el("div", "lesson-session__speech-summary-row");
    row3.appendChild(el("span", "lesson-session__completion-label", "speaking output"));
    row3.appendChild(el("span", "lesson-session__speech-mock-label", summary.outputCompleted ? "done" : "pending"));
    wrap.appendChild(row3);

    if (summary.completedCount > 0 && summary.averageScore > 0) {
      var row4 = el("div", "lesson-session__speech-summary-row");
      row4.appendChild(el("span", "lesson-session__completion-label", "average score"));
      row4.appendChild(el("span", "lesson-session__speech-summary-score", summary.averageScore + " pts"));
      wrap.appendChild(row4);
    }

    wrap.appendChild(el("div", "lesson-session__speech-summary-note", summary.suggestion));
    container.appendChild(wrap);
  }


  function createMicroTaskLessonState(lesson) {
    /* Bidirectional normal lesson navigation v1.
     * currentTaskIndex: current task shown on screen.
     * highestReachedTaskIndex: farthest task reached in this lesson; non-decreasing.
     * Progress and settlement use highestReachedTaskIndex.
     */
    return {
      currentTaskIndex: 0,
      highestReachedTaskIndex: 0,
      completedTaskIds: [],
      startedTaskIds: [],
      taskProgress: {},
      speechCompletedTaskIds: [],
      selectedOptionByTask: {},
      taskExecutionByTask: {},
      taskPlaybackByTask: {},
      recordingByTask: {},
      listenChoiceByTask: {},
      tapTargetsByTask: {},
      hintAttemptsByTask: {},
      hintAttemptCounters: {},
      lessonGrowthByTask: {},
      lessonGrowthValue: 0,
      analysisByTask: {},
      feedback: ""
    };
  }

  function normalizeTaskExecutionState(state) {
    if (!state) return state;
    if (!state.taskExecutionByTask || typeof state.taskExecutionByTask !== "object" || Array.isArray(state.taskExecutionByTask)) state.taskExecutionByTask = {};
    if (!state.taskPlaybackByTask || typeof state.taskPlaybackByTask !== "object" || Array.isArray(state.taskPlaybackByTask)) state.taskPlaybackByTask = {};
    if (!state.recordingByTask || typeof state.recordingByTask !== "object" || Array.isArray(state.recordingByTask)) state.recordingByTask = {};
    if (!state.listenChoiceByTask || typeof state.listenChoiceByTask !== "object" || Array.isArray(state.listenChoiceByTask)) state.listenChoiceByTask = {};
    if (!state.tapTargetsByTask || typeof state.tapTargetsByTask !== "object" || Array.isArray(state.tapTargetsByTask)) state.tapTargetsByTask = {};
    return state;
  }

  var TASK_EXECUTION_DEFINITION_BY_TYPE = Object.freeze({
    intro: { type: "intro", executableAction: "primary_action", completionCondition: "primary_action", evidenceEvent: "task_completed", growthSettlement: "none" },
    scene: { type: "scene", executableAction: "primary_action", completionCondition: "primary_action", evidenceEvent: "task_completed", growthSettlement: "none" },
    scene_intro: { type: "scene_intro", executableAction: "primary_action", completionCondition: "primary_action", evidenceEvent: "task_completed", growthSettlement: "none" },
    listen: { type: "listen", executableAction: "play_lesson_audio", completionCondition: "playback_completed", evidenceEvent: "task_completed", growthSettlement: "none" },
    listen_choice: { type: "listen_choice", executableAction: "play_and_choose_all_rounds", completionCondition: "all_listening_rounds_correct", evidenceEvent: "listen_choice_correct", growthSettlement: "task_completed" },
    tap_to_understand: { type: "tap_to_understand", executableAction: "tap_all_targets", completionCondition: "all_tap_targets_completed", evidenceEvent: "tap_understanding_completed", growthSettlement: "task_completed" },
    politeness_choice: { type: "politeness_choice", executableAction: "select_correct_option", completionCondition: "correct_option_selected", evidenceEvent: "politeness_choice_completed", growthSettlement: "task_completed" },
    repeat_chunk: { type: "repeat_chunk", executableAction: "play_then_record_confirm", completionCondition: "confirmed_recording", evidenceEvent: "speech_completed", growthSettlement: "task_completed" },
    repeat_sentence: { type: "repeat_sentence", executableAction: "play_then_record_confirm", completionCondition: "confirmed_recording", evidenceEvent: "speech_completed", growthSettlement: "task_completed" },
    recall_prompt: { type: "recall_prompt", executableAction: "record_confirm", completionCondition: "confirmed_recording", evidenceEvent: "speech_completed", growthSettlement: "task_completed" },
    imitation: { type: "imitation", executableAction: "play_then_record_confirm", completionCondition: "confirmed_recording", evidenceEvent: "speech_completed", growthSettlement: "task_completed" },
    speaking: { type: "speaking", executableAction: "record_confirm", completionCondition: "confirmed_recording", evidenceEvent: "speech_completed", growthSettlement: "task_completed" },
    speaking_output: { type: "speaking_output", executableAction: "record_confirm", completionCondition: "confirmed_recording", evidenceEvent: "speech_completed", growthSettlement: "task_completed" },
    substitution: { type: "substitution", executableAction: "select_and_record_if_required", completionCondition: "option_selected_and_recording_if_required", evidenceEvent: "substitution_completed", growthSettlement: "task_completed" },
    scenario_output: { type: "scenario_output", executableAction: "play_prompt_record_confirm", completionCondition: "prompt_played_and_confirmed_recording", evidenceEvent: "scenario_completed", growthSettlement: "task_completed" },
    completion_summary: { type: "completion_summary", executableAction: "finish_lesson", completionCondition: "primary_action_after_all_tasks", evidenceEvent: "lesson_completed", growthSettlement: "none" }
  });

  function getTaskExecutionDefinition(task) {
    var type = task && task.type;
    var def = type ? TASK_EXECUTION_DEFINITION_BY_TYPE[type] : null;
    if (!def) return { type: type || "unknown", known: false, executableAction: null, completionCondition: null, evidenceEvent: null, growthSettlement: "none" };
    return Object.assign({ known: true }, def);
  }

  function getTaskProgressSlot(state, task) {
    normalizeTaskExecutionState(state);
    if (!state || !task || !task.id) return {};
    if (!state.taskProgress) state.taskProgress = {};
    if (!state.taskProgress[task.id]) state.taskProgress[task.id] = {};
    return state.taskProgress[task.id];
  }

  function getRoundKey(task, round) {
    return round && round.id || (task && task.id ? task.id + ":round" : "round");
  }

  function getSelectedOptionValue(option) {
    if (typeof option === "string") return option;
    return option && (option.targetText || option.value || option.label) || "";
  }

  function isSpeechLikeTask(task) {
    return !!(task && (task.requiresSpeechMock || ["repeat_chunk", "repeat_sentence", "recall_prompt", "imitation", "speaking", "speaking_output", "scenario_output"].indexOf(task.type) >= 0));
  }

  function getRecordingState(state, task) {
    normalizeTaskExecutionState(state);
    if (!state || !task || !task.id) return {};
    if (!state.recordingByTask[task.id]) state.recordingByTask[task.id] = {};
    return state.recordingByTask[task.id];
  }

  function getPlaybackState(state, task) {
    normalizeTaskExecutionState(state);
    if (!state || !task || !task.id) return {};
    if (!state.taskPlaybackByTask[task.id]) state.taskPlaybackByTask[task.id] = {};
    return state.taskPlaybackByTask[task.id];
  }

  function getListenChoiceRuntimeState(state, task) {
    normalizeTaskExecutionState(state);
    var rounds = task && Array.isArray(task.rounds) ? task.rounds : [];
    var progress = getTaskProgressSlot(state, task);
    var lc = state.listenChoiceByTask[task.id] || {};
    if (!Array.isArray(lc.completedRoundIds)) lc.completedRoundIds = [];
    lc.correctRounds = Math.max(0, Number(lc.correctRounds) || 0);
    lc.wrongAttempts = Math.max(0, Number(lc.wrongAttempts) || 0);
    var rawRoundIndex = Number.isFinite(Number(lc.roundIndex)) ? Number(lc.roundIndex) : Number(progress.roundIndex);
    var maxRoundIndex = Math.max(0, rounds.length - 1);
    var roundIndex = Math.min(Math.max(0, Number.isFinite(rawRoundIndex) ? rawRoundIndex : 0), maxRoundIndex);
    lc.roundIndex = roundIndex;
    state.listenChoiceByTask[task.id] = lc;
    progress.roundIndex = roundIndex;
    progress.correctRounds = lc.correctRounds;
    progress.wrongAttempts = lc.wrongAttempts;
    return {
      roundIndex: roundIndex,
      displayIndex: rounds.length ? roundIndex + 1 : 0,
      totalRounds: rounds.length,
      round: rounds[roundIndex] || null,
      progress: progress,
      listenChoice: lc
    };
  }

  function getListenChoiceRoundPlaybackState(state, task, round) {
    var playback = getPlaybackState(state, task);
    if (round && round.id && playback.rounds && playback.rounds[round.id]) {
      return playback.rounds[round.id];
    }
    if (playback.playbackCompleted && (!playback.rounds || !Object.keys(playback.rounds).length)) {
      return {
        playbackStarted: true,
        playbackCompleted: true,
        playbackStatus: "completed",
        inheritedTaskPlayback: true
      };
    }
    return null;
  }

  function getListenChoiceViewState(task, state) {
    var roundState = getListenChoiceRuntimeState(state, task);
    var progress = roundState.progress;
    var totalRounds = roundState.totalRounds;
    var correctRounds = Number(progress.correctRounds) || 0;
    var isComplete = totalRounds > 0 && correctRounds >= totalRounds;
    if (isComplete) {
      progress.ready = true;
      progress.advancing = false;
      progress.roundIndex = Math.max(0, totalRounds - 1);
      var lc = state.listenChoiceByTask && state.listenChoiceByTask[task.id];
      if (lc) {
        lc.correctRounds = Math.max(Number(lc.correctRounds) || 0, totalRounds);
        lc.roundIndex = progress.roundIndex;
      }
    }
    var selectedCorrect = progress.selectedCorrect || "";
    return {
      roundIndex: progress.roundIndex,
      roundNumber: totalRounds ? progress.roundIndex + 1 : 0,
      totalRounds: totalRounds,
      isCurrentRoundCorrect: !!selectedCorrect,
      isComplete: isComplete,
      canAdvance: isComplete,
      actionLabel: isComplete ? "听辨完成，继续" : "选择你听到的内容"
    };
  }

  function applyListenChoiceCorrectAnswer(state, task, selected) {
    normalizeTaskExecutionState(state);
    var rounds = task && Array.isArray(task.rounds) ? task.rounds : [];
    var roundState = getListenChoiceRuntimeState(state, task);
    var round = roundState.round;
    if (!round || selected !== round.correctAnswer) return { changed: false, reason: "incorrect_answer", round: round };
    var lc = roundState.listenChoice;
    if (!Array.isArray(lc.completedRoundIds)) lc.completedRoundIds = [];
    if (lc.completedRoundIds.indexOf(round.id) < 0) lc.completedRoundIds.push(round.id);
    lc.correctRounds = lc.completedRoundIds.length;
    lc.roundIndex = Math.min(lc.correctRounds, Math.max(0, rounds.length - 1));
    state.listenChoiceByTask[task.id] = lc;
    var progress = getTaskProgressSlot(state, task);
    progress.correctRounds = lc.correctRounds;
    progress.roundIndex = lc.roundIndex;
    progress.selectedCorrect = "";
    progress.advancing = false;
    progress.ready = lc.correctRounds >= rounds.length && rounds.length > 0;
    state.taskProgress[task.id] = progress;
    return {
      changed: true,
      evidenceEvent: "listen_choice_correct",
      round: round,
      roundIndex: progress.roundIndex,
      correctRounds: progress.correctRounds,
      ready: progress.ready
    };
  }

  function hasConfirmedRecording(state, task) {
    var rec = getRecordingState(state, task);
    return !!(rec.userConfirmed && rec.valid && Number(rec.durationMs) >= Math.max(800, Number(task && task.minimumSpeechDurationMs) || 800));
  }

  function canCompleteMicroTask(task, state) {
    normalizeTaskExecutionState(state);
    var def = getTaskExecutionDefinition(task);
    if (!def.known) return { canComplete: false, reason: "unknown_task_type" };
    var progress = getTaskProgressSlot(state, task);
    var playback = getPlaybackState(state, task);
    var selected = state && state.selectedOptionByTask ? state.selectedOptionByTask[task.id] : null;
    if (task.type === "intro" || task.type === "scene" || task.type === "scene_intro") {
      return progress.primaryActionDone ? { canComplete: true } : { canComplete: false, reason: "primary_action_required" };
    }
    if (task.type === "listen") {
      return playback.playbackCompleted ? { canComplete: true } : { canComplete: false, reason: "playback_required" };
    }
    if (task.type === "listen_choice") {
      return getListenChoiceViewState(task, state).isComplete ? { canComplete: true } : { canComplete: false, reason: "listening_rounds_required" };
    }
    if (task.type === "tap_to_understand") {
      var taps = state.tapTargetsByTask[task.id] || {};
      var completed = Array.isArray(taps.completedTargets) ? taps.completedTargets : (Array.isArray(progress.tapped) ? progress.tapped : []);
      var required = Array.isArray(task.tapTargets) && task.tapTargets.length ? task.tapTargets.length : (task.targetText ? 1 : 0);
      return required > 0 && completed.length >= required ? { canComplete: true } : { canComplete: false, reason: "tap_targets_required" };
    }
    if (task.type === "politeness_choice") {
      return selected && selected === task.correctAnswer ? { canComplete: true } : { canComplete: false, reason: "correct_option_required" };
    }
    if (task.type === "substitution") {
      if (!selected) return { canComplete: false, reason: "option_required" };
      if (task.requiresSpeechMock && !hasConfirmedRecording(state, task)) return { canComplete: false, reason: "recording_required" };
      return { canComplete: true };
    }
    if (task.type === "scenario_output") {
      if (Array.isArray(task.options) && task.options.length && !selected) return { canComplete: false, reason: "option_required" };
      if (!playback.playbackCompleted) return { canComplete: false, reason: "prompt_playback_required" };
      return hasConfirmedRecording(state, task) ? { canComplete: true } : { canComplete: false, reason: "recording_required" };
    }
    if (isSpeechLikeTask(task)) {
      if (task.type !== "recall_prompt" && !playback.standardPlaybackCompleted) return { canComplete: false, reason: "standard_playback_required" };
      return hasConfirmedRecording(state, task) ? { canComplete: true } : { canComplete: false, reason: "recording_required" };
    }
    if (task.type === "completion_summary") {
      return progress.primaryActionDone ? { canComplete: true } : { canComplete: false, reason: "finish_action_required" };
    }
    return progress.ready ? { canComplete: true } : { canComplete: false, reason: "not_ready" };
  }

  function applyTaskExecutionEvent(state, task, eventType, payload) {
    normalizeTaskExecutionState(state);
    var progress = getTaskProgressSlot(state, task);
    var playback = getPlaybackState(state, task);
    var rec = getRecordingState(state, task);
    var data = payload || {};
    if (!task || !task.id) return { changed: false };
    if (eventType === "primary_action_done") {
      progress.primaryActionDone = true;
      progress.ready = true;
      return { changed: true };
    }
    if (eventType === "playback_started") {
      playback.playbackStarted = true;
      playback.playbackStatus = "playing";
      playback.playbackCompleted = false;
      if (data.standard) playback.standardPlaybackStarted = true;
      if (data.roundId) {
        if (!playback.rounds) playback.rounds = {};
        playback.rounds[data.roundId] = Object.assign({}, playback.rounds[data.roundId], { playbackStarted: true, playbackCompleted: false });
      }
      return { changed: true };
    }
    if (eventType === "playback_completed") {
      playback.playbackStarted = true;
      playback.playbackStatus = "completed";
      playback.playbackCompleted = !(task.type === "listen_choice" && data.roundId);
      if (data.standard || isSpeechLikeTask(task)) playback.standardPlaybackCompleted = true;
      if (data.roundId) {
        if (!playback.rounds) playback.rounds = {};
        playback.rounds[data.roundId] = Object.assign({}, playback.rounds[data.roundId], { playbackStarted: true, playbackCompleted: true });
      }
      progress.ready = canCompleteMicroTask(task, state).canComplete;
      return { changed: true };
    }
    if (eventType === "playback_failed" || eventType === "playback_cancelled") {
      playback.playbackStatus = eventType === "playback_failed" ? "error" : "cancelled";
      playback.playbackCompleted = false;
      return { changed: true };
    }
    if (eventType === "listen_choice_selected") {
      var lc = state.listenChoiceByTask[task.id] || { roundIndex: 0, correctRounds: 0, wrongAttempts: 0, completedRoundIds: [] };
      var rounds = Array.isArray(task.rounds) ? task.rounds : [];
      var round = data.roundId ? rounds.find(function (item) { return item.id === data.roundId; }) : rounds[lc.roundIndex] || rounds[0];
      var selected = data.selected;
      if (selected !== (round && round.correctAnswer)) {
        lc.wrongAttempts = Number(lc.wrongAttempts || 0) + 1;
        lc.lastWrong = selected;
        state.listenChoiceByTask[task.id] = lc;
        progress.wrongAttempts = lc.wrongAttempts;
        return { changed: true, evidenceEvent: "listen_choice_wrong", round: round };
      }
      if (lc.completedRoundIds.indexOf(round.id) < 0) {
        return applyListenChoiceCorrectAnswer(state, task, selected);
      }
      return applyListenChoiceCorrectAnswer(state, task, selected);
    }
    if (eventType === "tap_target_completed") {
      var taps = state.tapTargetsByTask[task.id] || { completedTargets: [] };
      var targetText = data.targetText || data.text;
      if (targetText && taps.completedTargets.indexOf(targetText) < 0) taps.completedTargets.push(targetText);
      state.tapTargetsByTask[task.id] = taps;
      progress.tapped = taps.completedTargets.slice();
      progress.ready = canCompleteMicroTask(task, state).canComplete;
      return { changed: true, evidenceEvent: progress.ready ? "tap_understanding_completed" : null };
    }
    if (eventType === "option_selected") {
      var value = data.value || data.selectedValue || data.targetText || "";
      state.selectedOptionByTask[task.id] = value;
      progress.selectedValue = value;
      progress.displayedSentence = value;
      progress.ready = canCompleteMicroTask(task, state).canComplete;
      return { changed: true };
    }
    if (eventType === "recording_started") {
      rec.recording = true;
      rec.startedAt = Number(data.startedAt) || Date.now();
      rec.mockBoundary = data.mockBoundary || rec.mockBoundary || null;
      return { changed: true };
    }
    if (eventType === "recording_finished") {
      var duration = Number(data.durationMs);
      if (!Number.isFinite(duration)) duration = Math.max(0, Date.now() - (Number(rec.startedAt) || Date.now()));
      rec.recording = false;
      rec.durationMs = duration;
      rec.valid = duration >= Math.max(800, Number(task.minimumSpeechDurationMs) || 800);
      rec.mockBoundary = data.mockBoundary || rec.mockBoundary || "browser_recording_mock";
      rec.blobAvailable = !!data.blob;
      progress.recordingDurationMs = duration;
      progress.recordingCompleted = rec.valid;
      if (!rec.valid) progress.ready = false;
      return { changed: true };
    }
    if (eventType === "recording_confirmed") {
      rec.userConfirmed = !!rec.valid;
      progress.userConfirmedRecording = rec.userConfirmed;
      progress.ready = canCompleteMicroTask(task, state).canComplete;
      return { changed: true };
    }
    return { changed: false };
  }

  function getTaskExecutableAction(task, state) {
    normalizeTaskExecutionState(state);
    var progress = getTaskProgressSlot(state, task);
    var playback = getPlaybackState(state, task);
    var rec = getRecordingState(state, task);
    var completion = canCompleteMicroTask(task, state);
    if (!task) return { label: "", disabled: true, action: "none" };
    if (task.type === "intro" || task.type === "scene" || task.type === "scene_intro") return { label: task.buttonLabel || "开始听", disabled: false, action: "primary_action" };
    if (task.type === "listen") {
      if (playback.playbackStatus === "playing") return { label: "正在播放", disabled: true, action: "wait_playback" };
      if (!playback.playbackCompleted) return { label: "播放店员语音", disabled: false, action: "play_audio" };
      return { label: "听懂了，继续", disabled: false, action: "advance" };
    }
    if (task.type === "listen_choice") {
      var listenChoiceViewState = getListenChoiceViewState(task, state);
      return { label: listenChoiceViewState.actionLabel, disabled: !listenChoiceViewState.canAdvance, action: listenChoiceViewState.canAdvance ? "advance" : "select_choice" };
    }
    if (task.type === "tap_to_understand") return { label: completion.canComplete ? "继续" : "点完核心表达", disabled: !completion.canComplete, action: completion.canComplete ? "advance" : "tap_targets" };
    if (task.type === "politeness_choice") return { label: completion.canComplete ? "继续" : "选择更礼貌的表达", disabled: !completion.canComplete, action: completion.canComplete ? "advance" : "select_choice" };
    if (task.type === "substitution") {
      if (!state.selectedOptionByTask[task.id]) return { label: "选择一个表达", disabled: true, action: "select_option" };
      if (task.requiresSpeechMock && !rec.valid) return { label: rec.recording ? "结束录音" : (rec.durationMs && !rec.valid ? "再完整说一次" : "开始跟读"), disabled: false, action: rec.recording ? "finish_recording" : "start_recording" };
      if (task.requiresSpeechMock && !rec.userConfirmed) return { label: "确认跟读", disabled: false, action: "confirm_recording" };
      return { label: "继续", disabled: false, action: "advance" };
    }
    if (task.type === "scenario_output") {
      if (Array.isArray(task.options) && task.options.length && !state.selectedOptionByTask[task.id]) return { label: "选择一个表达", disabled: true, action: "select_option" };
      if (!playback.playbackCompleted) return { label: playback.playbackStatus === "playing" ? "正在播放" : "听店员提问", disabled: playback.playbackStatus === "playing", action: "play_audio" };
      if (!rec.valid) return { label: rec.recording ? "结束录音" : (rec.durationMs && !rec.valid ? "再完整说一次" : "开始回答"), disabled: false, action: rec.recording ? "finish_recording" : "start_recording" };
      if (!rec.userConfirmed) return { label: "提交表达", disabled: false, action: "confirm_recording" };
      return { label: "继续", disabled: false, action: "advance" };
    }
    if (isSpeechLikeTask(task)) {
      if (task.type !== "recall_prompt" && !playback.standardPlaybackCompleted) return { label: "播放标准音", disabled: false, action: "play_standard_audio" };
      if (!rec.valid) return { label: rec.recording ? "结束录音" : (rec.durationMs && !rec.valid ? "再完整说一次" : "开始回答"), disabled: false, action: rec.recording ? "finish_recording" : "start_recording" };
      if (!rec.userConfirmed) return { label: "确认跟读", disabled: false, action: "confirm_recording" };
      return { label: "继续", disabled: false, action: "advance" };
    }
    if (task.type === "completion_summary") return { label: "", disabled: true, action: "finalization_only" };
    var fallbackTaskLabel = task.buttonLabel || "继续";
    return { label: fallbackTaskLabel, disabled: !completion.canComplete, action: completion.canComplete ? "advance" : "blocked" };
  }

  function startTaskAudioPlayback(state, task, payload) {
    normalizeTaskExecutionState(state);
    var audio = getAudioCoordinator();
    var input = Object.assign({}, getTaskAudioInput(task), payload || {}, {
      taskId: task && task.id,
      source: (payload && payload.source) || "lesson_task_audio",
      onStateChange: function (snapshot, phase) {
        if (phase === "ended") {
          completeTaskAudioPlayback(state, task, payload || {});
          saveMicroTaskLessonDraft(currentShellState && currentShellState.lesson, state);
          rerender();
        } else if (phase === "error" || phase === "unavailable") {
          applyTaskExecutionEvent(state, task, "playback_failed", payload || {});
          saveMicroTaskLessonDraft(currentShellState && currentShellState.lesson, state);
          rerender();
        }
      }
    });
    applyTaskExecutionEvent(state, task, "playback_started", payload || {});
    var result = audio && typeof audio.play === "function" ? audio.play(input) : { ok: false, reason: "audio_unavailable" };
    if (!result || !result.ok) applyTaskExecutionEvent(state, task, "playback_failed", payload || {});
    return result;
  }

  function completeTaskAudioPlayback(state, task, payload) {
    return applyTaskExecutionEvent(state, task, "playback_completed", payload || {});
  }

  function startTaskRecording(state, task) {
    var audio = getAudioCoordinator();
    if (audio && typeof audio.beginRecording === "function") audio.beginRecording();
    var mockBoundary = "browser_recording_mock";
    try {
      var scope = typeof window !== "undefined" ? window : null;
      if (scope && scope.navigator && scope.navigator.mediaDevices && scope.MediaRecorder) mockBoundary = "media_recorder_runtime";
    } catch (e) {}
    return applyTaskExecutionEvent(state, task, "recording_started", { startedAt: Date.now(), mockBoundary: mockBoundary });
  }

  function finishTaskRecording(state, task, payload) {
    var audio = getAudioCoordinator();
    if (audio && typeof audio.endRecording === "function") audio.endRecording();
    return applyTaskExecutionEvent(state, task, "recording_finished", payload || {});
  }

  function confirmTaskRecording(state, task) {
    return applyTaskExecutionEvent(state, task, "recording_confirmed");
  }

  function getLearningEvidenceEventsForCurrentLesson() {
    try {
      if (typeof window === "undefined" || !window.LearningState || typeof window.LearningState.getState !== "function") return [];
      var state = window.LearningState.getState();
      var events = state && Array.isArray(state.learningEvidenceEvents) ? state.learningEvidenceEvents : [];
      return events.filter(function (event) { return event && event.lessonId === currentShellState.lessonId; });
    } catch (e) {
      return [];
    }
  }

  function buildMicroTaskCompletionSummary(state, tasks, evidenceEvents) {
    var events = Array.isArray(evidenceEvents) ? evidenceEvents : getLearningEvidenceEventsForCurrentLesson();
    var progress = state && state.taskProgress || {};
    var recordings = state && state.recordingByTask || {};
    var completedTaskIds = state && Array.isArray(state.completedTaskIds) ? state.completedTaskIds : [];
    var totalDuration = Object.keys(recordings).reduce(function (sum, taskId) {
      var rec = recordings[taskId] || {};
      return sum + (rec.userConfirmed && Number.isFinite(rec.durationMs) ? rec.durationMs : 0);
    }, 0);
    return {
      completedTaskCount: completedTaskIds.length,
      totalTaskCount: Array.isArray(tasks) ? tasks.length : 0,
      listeningCorrectCount: events.filter(function (event) { return event.type === "listen_choice_correct"; }).length || (progress.listen_choice && progress.listen_choice.correctRounds) || 0,
      listeningWrongCount: events.filter(function (event) { return event.type === "listen_choice_wrong"; }).length || (progress.listen_choice && progress.listen_choice.wrongAttempts) || 0,
      speechCompletedCount: events.filter(function (event) { return event.type === "speech_completed"; }).length || (state && Array.isArray(state.speechCompletedTaskIds) ? state.speechCompletedTaskIds.length : 0),
      recordingDurationMs: totalDuration,
      substitutionCompletedCount: events.filter(function (event) { return event.type === "substitution_completed"; }).length,
      scenarioCompletedCount: events.filter(function (event) { return event.type === "scenario_completed"; }).length,
      hintAttemptCount: events.filter(function (event) { return event.type === "task_hint_used"; }).length,
      lessonGrowthValue: getLessonGrowthValue(state)
    };
  }

  function readMicroTaskLessonDraft(lesson) {
    if (typeof window === "undefined" || !window.LearningState || !lesson || !lesson.lessonId) return null;
    if (typeof window.LearningState["getLessonSessionDraft"] !== "function") return null;
    try {
      var parsed = window.LearningState["getLessonSessionDraft"](lesson.lessonId);
      if (!parsed || parsed.lessonId !== lesson.lessonId) return null;
      if (!Number.isInteger(parsed.currentTaskIndex) || parsed.currentTaskIndex < 0 || parsed.currentTaskIndex >= lesson.microTasks.length) return null;
      var merged = Object.assign(createMicroTaskLessonState(lesson), parsed, { feedback: "" });
      /* 旧草稿兼容：若无 highestReachedTaskIndex，从 currentTaskIndex 安全推导 */
      if (!Number.isInteger(merged.highestReachedTaskIndex) || merged.highestReachedTaskIndex < merged.currentTaskIndex) {
        merged.highestReachedTaskIndex = merged.currentTaskIndex;
      }
      normalizeTaskExecutionState(merged);
      normalizeLessonGrowthState(merged);
      /* 新状态模型只保留 currentTaskIndex/highestReachedTaskIndex/completedTaskIds 等正式字段；
       * Deprecated fields left in old drafts are dropped by saveMicroTaskLessonDraft's explicit field list. */
      return merged;
    } catch (e) {
      return null;
    }
  }

  function saveMicroTaskLessonDraft(lesson, state) {
    if (typeof window === "undefined" || !window.LearningState || !lesson || !lesson.lessonId || !state) return;
    if (typeof window.LearningState["saveLessonSessionDraft"] !== "function") return;
    try {
      var taskProgress = JSON.parse(JSON.stringify(state.taskProgress || {}));
      Object.keys(taskProgress).forEach(function (taskId) {
        delete taskProgress[taskId].advancing;
        delete taskProgress[taskId].selectedCorrect;
      });
      window.LearningState["saveLessonSessionDraft"](lesson.lessonId, {
        lessonId: lesson.lessonId,
        currentTaskIndex: state.currentTaskIndex,
        highestReachedTaskIndex: Number.isInteger(state.highestReachedTaskIndex) ? state.highestReachedTaskIndex : state.currentTaskIndex,
        completedTaskIds: state.completedTaskIds || [],
        startedTaskIds: state.startedTaskIds || [],
        taskProgress: taskProgress,
        speechCompletedTaskIds: state.speechCompletedTaskIds || [],
        selectedOptionByTask: state.selectedOptionByTask || {},
        taskExecutionByTask: state.taskExecutionByTask || {},
        taskPlaybackByTask: state.taskPlaybackByTask || {},
        recordingByTask: state.recordingByTask || {},
        listenChoiceByTask: state.listenChoiceByTask || {},
        tapTargetsByTask: state.tapTargetsByTask || {},
        hintAttemptsByTask: state.hintAttemptsByTask || {},
        hintAttemptCounters: state.hintAttemptCounters || {},
        lessonGrowthByTask: state.lessonGrowthByTask || {},
        lessonGrowthValue: getLessonGrowthValue(state)
      });
    } catch (e) {}
  }

  function clearMicroTaskLessonDraft(lessonId) {
    if (typeof window === "undefined" || !window.LearningState || !lessonId) return;
    if (typeof window.LearningState["clearLessonSessionDraft"] !== "function") return;
    try { window.LearningState["clearLessonSessionDraft"](lessonId); } catch (e) {}
  }

  function recordEvidenceEvent(type, options) {
    if (typeof window !== "undefined" && window.LearningState && typeof window.LearningState.recordLearningEvidenceEvent === "function") {
      window.LearningState.recordLearningEvidenceEvent({
        type: type,
        lessonId: currentShellState && currentShellState.lessonId ? currentShellState.lessonId : null,
        source: "lesson_session_shell",
        ...(options || {})
      });
    }
  }

  function getCurrentMicroTask(lesson, state) {
    if (!lesson || !Array.isArray(lesson.microTasks) || !state) return null;
    return lesson.microTasks[state.currentTaskIndex] || null;
  }

  function recordCurrentTaskStarted(lesson, state) {
    var task = getCurrentMicroTask(lesson, state);
    if (!task || !state) return;
    if (!Array.isArray(state.startedTaskIds)) state.startedTaskIds = [];
    if (state.startedTaskIds.indexOf(task.id) >= 0) return;
    state.startedTaskIds.push(task.id);
    recordEvidenceEvent("task_started", {
      taskId: task.id,
      taskType: task.type,
      internalLearningPhase: task.internalLearningPhase,
      learningObjective: task.learningObjective,
      targetText: task.targetText
    });
  }

  function getMicroTaskEvidence(lesson, state) {
    var completed = state && Array.isArray(state.completedTaskIds) ? state.completedTaskIds : [];
    var speech = state && Array.isArray(state.speechCompletedTaskIds) ? state.speechCompletedTaskIds : [];
    var evidenceFromEvents = null;
    if (typeof window !== "undefined" && window.LearningState && typeof window.LearningState.deriveEvidenceFromEvents === "function" && lesson && lesson.lessonId) {
      evidenceFromEvents = window.LearningState.deriveEvidenceFromEvents(lesson.lessonId);
    }
    if (evidenceFromEvents) {
      return {
        speechTaskCount: evidenceFromEvents.speechCompletedCount,
        listeningRounds: evidenceFromEvents.listenChoiceCorrectCount,
        substitutions: evidenceFromEvents.substitutionCompletedCount,
        scenarioOutputs: evidenceFromEvents.scenarioCompletedCount,
        source: "events"
      };
    }
    return {
      speechTaskCount: speech.length,
      listeningRounds: state && state.taskProgress.listen_choice ? state.taskProgress.listen_choice.correctRounds || 0 : 0,
      substitutions: ["substitution_one", "substitution_two"].filter(function (id) { return completed.indexOf(id) >= 0; }).length,
      scenarioOutputs: ["scenario_fixed", "scenario_choice"].filter(function (id) { return completed.indexOf(id) >= 0; }).length,
      source: "state"
    };
  }

  function getCurrentAbilityGrowthSnapshot() {
    var fallback = { score: 0, maxScore: 1000, progressPercent: 0, available: false };
    try {
      var runtimeSummary = typeof window !== "undefined" ? window.RuntimeProgressSummary : null;
      var ability = runtimeSummary && typeof runtimeSummary.getAbilityGrowth === "function"
        ? runtimeSummary.getAbilityGrowth()
        : null;
      var rawScore = ability && typeof ability.score === "number" ? ability.score : Number.NaN;
      var rawMax = ability && typeof ability.maxScore === "number" ? ability.maxScore : Number.NaN;
      if (!Number.isFinite(rawScore) || !Number.isFinite(rawMax) || rawMax <= 0) return fallback;
      var maxScore = Math.round(rawMax);
      var score = Math.min(maxScore, Math.max(0, Math.round(rawScore)));
      return {
        score: score,
        maxScore: maxScore,
        progressPercent: maxScore ? Math.round((score / maxScore) * 100) : 0,
        available: true
      };
    } catch (e) {
      return fallback;
    }
  }

  function renderAbilityGrowthBadge(snapshot) {
    var abilityGrowth = snapshot || { lessonGrowthValue: 0 };
    var lessonGrowthValue = Number.isFinite(abilityGrowth.lessonGrowthValue)
      ? Math.max(0, Math.round(abilityGrowth.lessonGrowthValue))
      : 0;
    var badge = el("div", "lesson-session__ability-growth ls-ability-growth");
    badge.setAttribute("aria-label", "本课成长值 " + lessonGrowthValue);
    badge.appendChild(el("span", "lesson-session__ability-growth-icon", "XP"));
    badge.appendChild(el("span", "lesson-session__ability-growth-value", String(lessonGrowthValue)));
    return badge;
  }

  function renderTaskPositionBadge(position) {
    var data = position || {};
    var total = Math.max(0, Math.round(Number(data.total) || 0));
    var current = total > 0 ? Math.min(total, Math.max(1, Math.round(Number(data.current) || 1))) : 0;
    var badge = el("div", "lesson-session__task-position ls-task-position", current + "/" + total);
    badge.setAttribute("aria-label", "当前任务 " + current + "/" + total);
    return badge;
  }

  function buildGlobalAbilityGrowthResult(beforeSnapshot, afterSnapshot) {
    var before = beforeSnapshot || { score: 0, maxScore: 1000, available: false };
    var after = afterSnapshot || { score: 0, maxScore: before.maxScore || 1000, available: false };
    var maxScore = after.maxScore || before.maxScore || 1000;
    var beforeScore = Number.isFinite(before.score) ? Math.min(maxScore, Math.max(0, Math.round(before.score))) : 0;
    var afterScore = Number.isFinite(after.score) ? Math.min(maxScore, Math.max(0, Math.round(after.score))) : 0;
    return {
      beforeScore: beforeScore,
      afterScore: afterScore,
      delta: Math.max(0, afterScore - beforeScore),
      maxScore: maxScore,
      source: before.available && after.available ? "runtime_progress_summary" : "unavailable"
    };
  }

  function buildAbilityGrowthResult(beforeSnapshot, afterSnapshot) {
    return buildGlobalAbilityGrowthResult(beforeSnapshot, afterSnapshot);
  }

  function normalizeLessonGrowthState(state) {
    if (!state) return { lessonGrowthByTask: {}, lessonGrowthValue: 0 };
    if (!state.lessonGrowthByTask || typeof state.lessonGrowthByTask !== "object" || Array.isArray(state.lessonGrowthByTask)) {
      state.lessonGrowthByTask = {};
    }
    var total = 0;
    Object.keys(state.lessonGrowthByTask).forEach(function (taskId) {
      var entry = state.lessonGrowthByTask[taskId] || {};
      var awarded = Number.isFinite(entry.awarded) ? Math.max(0, Math.round(entry.awarded)) : 0;
      if (awarded <= 0) {
        delete state.lessonGrowthByTask[taskId];
        return;
      }
      entry.awarded = awarded;
      state.lessonGrowthByTask[taskId] = entry;
      total += awarded;
    });
    state.lessonGrowthValue = total;
    return state;
  }

  function getLessonGrowthValue(state) {
    return normalizeLessonGrowthState(state).lessonGrowthValue;
  }

  function getLessonGrowthBaseValue(task) {
    if (!task || !task.type) return 0;
    var weights = {
      tap_to_understand: 1,
      listen_choice: 2,
      repeat_chunk: 2,
      repeat_sentence: 2,
      recall_prompt: 2,
      politeness_choice: 2,
      substitution: 2,
      imitation: 2,
      speaking: 2,
      scenario_output: 3,
      intro: 0,
      scene: 0,
      listen: 0,
      completion_summary: 0
    };
    if (Object.prototype.hasOwnProperty.call(weights, task.type)) return weights[task.type];
    return 1;
  }

  function calculateTaskLessonGrowthAward(task, payload) {
    var baseValue = getLessonGrowthBaseValue(task);
    if (baseValue <= 0) {
      return { awarded: 0, baseValue: 0, hintFactor: 1 };
    }
    var rawFactor = payload && Number.isFinite(payload.hintFactor) ? payload.hintFactor : 1;
    var hintFactor = Math.min(1, Math.max(0, rawFactor));
    var awarded = Math.round(baseValue * hintFactor);
    if (baseValue > 0 && awarded < 1) awarded = 1;
    return { awarded: awarded, baseValue: baseValue, hintFactor: hintFactor };
  }

  function awardLessonGrowthForTask(state, task, payload) {
    normalizeLessonGrowthState(state);
    if (!state || !task || !task.id) return { delta: 0, lessonGrowthValue: state ? state.lessonGrowthValue : 0 };
    var calculated = calculateTaskLessonGrowthAward(task, payload || {});
    var previous = state.lessonGrowthByTask[task.id] || {};
    var previousAwarded = Number.isFinite(previous.awarded) ? Math.max(0, Math.round(previous.awarded)) : 0;
    var delta = Math.max(0, calculated.awarded - previousAwarded);
    if (delta > 0) {
      state.lessonGrowthByTask[task.id] = {
        awarded: calculated.awarded,
        baseValue: calculated.baseValue,
        hintFactor: calculated.hintFactor,
        evidenceType: payload && payload.evidenceType || "task_completed"
      };
      normalizeLessonGrowthState(state);
    }
    return {
      awarded: Math.max(previousAwarded, calculated.awarded),
      previousAwarded: previousAwarded,
      delta: delta,
      lessonGrowthValue: state.lessonGrowthValue
    };
  }

  function buildLessonGrowthResult(state) {
    normalizeLessonGrowthState(state);
    return {
      lessonGrowthValue: state ? state.lessonGrowthValue : 0,
      lessonGrowthByTask: state ? JSON.parse(JSON.stringify(state.lessonGrowthByTask || {})) : {},
      source: "lesson_session_growth"
    };
  }

  function attachGrowthResults(completionResult, lessonGrowthResult, globalAbilityGrowthResult) {
    var result = completionResult && typeof completionResult === "object" ? completionResult : {};
    result.lessonGrowthResult = lessonGrowthResult;
    result.globalAbilityGrowthResult = globalAbilityGrowthResult;
    result.abilityGrowthResult = globalAbilityGrowthResult;
    if (result.summary && typeof result.summary === "object") {
      result.summary.lessonGrowthResult = lessonGrowthResult;
      result.summary.globalAbilityGrowthResult = globalAbilityGrowthResult;
      result.summary.abilityGrowthResult = globalAbilityGrowthResult;
    }
    return result;
  }

  function attachAbilityGrowthResult(completionResult, abilityGrowthResult) {
    return attachGrowthResults(completionResult, null, abilityGrowthResult);
  }

  function formatAbilityGrowthSummaryRows(lessonGrowthResult, globalAbilityGrowthResult) {
    var rows = [];
    var lessonGrowthValue = lessonGrowthResult && Number.isFinite(lessonGrowthResult.lessonGrowthValue)
      ? Math.max(0, Math.round(lessonGrowthResult.lessonGrowthValue))
      : 0;
    if (lessonGrowthValue > 0) {
      rows.push({ label: "本课能力成长", value: "+" + lessonGrowthValue });
    }
    var abilityGrowthResult = globalAbilityGrowthResult || (lessonGrowthResult && lessonGrowthResult.beforeScore != null ? lessonGrowthResult : null);
    if (!abilityGrowthResult || abilityGrowthResult.source === "unavailable") {
      rows.push({ label: "能力成长值", value: "暂未更新" });
      return rows;
    }
    if (arguments.length < 2 && abilityGrowthResult.delta > 0) {
      rows.push({ label: "能力成长值", value: "+" + abilityGrowthResult.delta });
    }
    rows.push({
      label: "当前能力成长值",
      value: abilityGrowthResult.afterScore + " / " + abilityGrowthResult.maxScore
    });
    return rows;
  }

  function formatLegacyAbilityGrowthSummaryRows(abilityGrowthResult) {
    if (!abilityGrowthResult || abilityGrowthResult.source === "unavailable") {
      return [{ label: "能力成长值", value: "暂未更新" }];
    }
    var rows = [];
    if (abilityGrowthResult.delta > 0) {
      rows.push({ label: "能力成长值", value: "+" + abilityGrowthResult.delta });
    }
    rows.push({
      label: "当前能力成长值",
      value: abilityGrowthResult.afterScore + " / " + abilityGrowthResult.maxScore
    });
    return rows;
  }

  function getLearningStateApi() {
    return typeof window !== "undefined" ? window.LearningState : null;
  }

  function cloneJson(value) {
    return value == null ? value : JSON.parse(JSON.stringify(value));
  }

  function normalizeContribution(value) {
    var number = Number(value);
    if (!Number.isFinite(number)) return 0;
    return Math.max(0, Math.round(number));
  }

  function getLessonId(lessonOrId) {
    if (typeof lessonOrId === "string") return lessonOrId;
    return lessonOrId && (lessonOrId.lessonId || lessonOrId.id) || "";
  }

  function getFormalLessonResult(lessonId) {
    var learningState = getLearningStateApi();
    if (!learningState || typeof learningState.getLearningState !== "function") return null;
    var state = learningState.getLearningState() || {};
    return state.lessonResults && state.lessonResults[lessonId] || null;
  }

  function persistLessonAbilityGrowthContribution(options) {
    var opts = options || {};
    var lesson = opts.lesson || {};
    var lessonId = opts.lessonId || getLessonId(lesson);
    var lessonGrowthResult = opts.lessonGrowthResult || { lessonGrowthValue: 0, lessonGrowthByTask: {} };
    var lessonGrowthValue = normalizeContribution(lessonGrowthResult.lessonGrowthValue);
    var learningState = getLearningStateApi();
    if (!learningState || typeof learningState.getLearningState !== "function" || typeof learningState.saveLearningState !== "function") {
      return { ok: false, status: "failed", reason: "learning_state_unavailable" };
    }
    try {
      var state = learningState.getLearningState() || {};
      state.lessonResults = state.lessonResults && typeof state.lessonResults === "object" ? state.lessonResults : {};
      state.completedLessons = Array.isArray(state.completedLessons) ? state.completedLessons : [];
      state.lessonSessionDrafts = state.lessonSessionDrafts && typeof state.lessonSessionDrafts === "object" ? state.lessonSessionDrafts : {};
      var previous = state.lessonResults[lessonId] || {};
      var previousBestContribution = normalizeContribution(previous.abilityGrowthContribution);
      var currentBestContribution = Math.max(previousBestContribution, lessonGrowthValue);
      var creditedDelta = Math.max(0, currentBestContribution - previousBestContribution);
      var completedAt = previous.completedAt || new Date().toISOString();
      var next = resolveNextLesson(lessonId);
      var lessonResult = Object.assign({}, previous, {
        lessonId: lessonId,
        status: "passed",
        scoreLevel: previous.scoreLevel || "passed",
        mastery: Number.isFinite(previous.mastery) ? previous.mastery : 0.8,
        score: Number.isFinite(previous.score) ? previous.score : 80,
        completedAt: completedAt,
        updatedAt: new Date().toISOString(),
        abilityGrowthContribution: currentBestContribution,
        lessonGrowthValue: lessonGrowthValue,
        lessonGrowthByTask: cloneJson(lessonGrowthResult.lessonGrowthByTask || {}),
        abilityGrowthSource: "provisional_course_growth_v1",
        nextLessonId: next && next.lessonId || null,
        targetLessonId: next && next.lessonId || null,
        evidenceSummary: opts.evidenceSummary || null
      });
      state.lessonResults[lessonId] = lessonResult;
      if (state.completedLessons.indexOf(lessonId) < 0) state.completedLessons.push(lessonId);
      delete state.lessonSessionDrafts[lessonId];
      var eventKey = ["lesson_completed", lessonId, currentBestContribution].join(":");
      state.learningEvidenceEvents = Array.isArray(state.learningEvidenceEvents) ? state.learningEvidenceEvents : [];
      if (!state.learningEvidenceEvents.some(function (event) { return event && event.idempotencyKey === eventKey; })) {
        state.learningEvidenceEvents.push({
          eventType: "lesson_completed",
          type: "lesson_completed",
          lessonId: lessonId,
          lessonTitle: getLessonDisplayTitle(lesson),
          lessonGrowthValue: lessonGrowthValue,
          abilityGrowthContribution: currentBestContribution,
          creditedDelta: creditedDelta,
          idempotencyKey: eventKey,
          source: "lesson_completion_finalization_v1",
          timestamp: new Date().toISOString()
        });
      }
      var saved = learningState.saveLearningState(state);
      return {
        ok: true,
        status: "completed",
        lessonResult: saved && saved.lessonResults ? saved.lessonResults[lessonId] : lessonResult,
        previousBestContribution: previousBestContribution,
        currentBestContribution: currentBestContribution,
        creditedDelta: creditedDelta
      };
    } catch (e) {
      return { ok: false, status: "failed", reason: e && e.message || "save_failed" };
    }
  }

  function buildCompletionSummaryViewModel(options) {
    var opts = options || {};
    var lessonGrowthResult = opts.lessonGrowthResult || { lessonGrowthValue: 0 };
    var globalAbilityGrowthResult = opts.globalAbilityGrowthResult || null;
    var summary = opts.summary || null;
    var totalTasks = summary && Number.isFinite(summary.totalTasks) ? summary.totalTasks : 0;
    var completedTasks = summary && Number.isFinite(summary.completedTasks) ? summary.completedTasks : 0;
    var afterScore = globalAbilityGrowthResult && Number.isFinite(globalAbilityGrowthResult.afterScore) ? globalAbilityGrowthResult.afterScore : 0;
    var maxScore = globalAbilityGrowthResult && Number.isFinite(globalAbilityGrowthResult.maxScore) ? globalAbilityGrowthResult.maxScore : 1000;
    return {
      title: "本节完成",
      masteredTitle: "今天掌握",
      transferTitle: "你还能说",
      lessonGrowthValue: normalizeContribution(lessonGrowthResult.lessonGrowthValue),
      globalAbilityGrowth: {
        score: afterScore,
        maxScore: maxScore,
        available: !!(globalAbilityGrowthResult && globalAbilityGrowthResult.source !== "unavailable")
      },
      saveStatusLabel: opts.saveStatusLabel || "已保存",
      stats: {
        completedTasks: completedTasks,
        totalTasks: totalTasks,
        listenCorrect: summary && Number.isFinite(summary.listenCorrect) ? summary.listenCorrect : 0,
        listenWrong: summary && Number.isFinite(summary.listenWrong) ? summary.listenWrong : 0,
        speechCompleted: summary && Number.isFinite(summary.speechCompleted) ? summary.speechCompleted : 0,
        recordingSeconds: summary && Number.isFinite(summary.recordingSeconds) ? summary.recordingSeconds : 0,
        substitutionCompleted: summary && Number.isFinite(summary.substitutionCompleted) ? summary.substitutionCompleted : 0,
        scenarioCompleted: summary && Number.isFinite(summary.scenarioCompleted) ? summary.scenarioCompleted : 0,
        hintAttempts: summary && Number.isFinite(summary.hintAttempts) ? summary.hintAttempts : 0
      }
    };
  }

  function isFinalizationOnlyTask(task) {
    return !!(task && task.type === "completion_summary");
  }

  function getFinalizableMicroTasks(lesson) {
    return lesson && Array.isArray(lesson.microTasks)
      ? lesson.microTasks.filter(function (task) { return !isFinalizationOnlyTask(task); })
      : [];
  }

  function resolveNextLesson(currentLessonId) {
    var currentId = getLessonId(currentLessonId);
    if (!currentId) return null;
    var domain = getCourseContentDomain();
    function valid(lessonId, source) {
      if (typeof lessonId !== "string" || !lessonId.trim() || lessonId === currentId) return null;
      var found = domain && typeof domain.getLesson === "function" ? domain.getLesson(lessonId) : null;
      if (!found && typeof window !== "undefined" && window.MvpLearningData && typeof window.MvpLearningData.getLesson === "function") {
        found = window.MvpLearningData.getLesson(lessonId);
      }
      return found ? { lessonId: lessonId, lesson: found, source: source } : null;
    }
    var currentLesson = domain && typeof domain.getLesson === "function" ? domain.getLesson(currentId) : null;
    var explicit = valid(currentLesson && currentLesson.nextLessonId, "lesson_nextLessonId");
    if (explicit) return explicit;
    var unit = domain && typeof domain.getUnitByLesson === "function" ? domain.getUnitByLesson(currentId) : null;
    var unitIds = unit && Array.isArray(unit.lessonIds) ? unit.lessonIds : [];
    var unitIndex = unitIds.indexOf(currentId);
    if (unitIndex >= 0) {
      for (var i = unitIndex + 1; i < unitIds.length; i += 1) {
        var unitNext = valid(unitIds[i], "unit_order");
        if (unitNext) return unitNext;
      }
    }
    var stageLessons = currentLesson && domain && typeof domain.getLessonsByStage === "function"
      ? domain.getLessonsByStage(currentLesson.stageId)
      : [];
    stageLessons.sort(function (a, b) { return (Number(a.order) || 0) - (Number(b.order) || 0); });
    var stageIndex = stageLessons.findIndex(function (lesson) { return getLessonId(lesson) === currentId; });
    if (stageIndex >= 0) {
      for (var s = stageIndex + 1; s < stageLessons.length; s += 1) {
        var stageNext = valid(getLessonId(stageLessons[s]), "stage_order");
        if (stageNext) return stageNext;
      }
    }
    if (typeof window !== "undefined" && window.MvpLearningData && typeof window.MvpLearningData.getLesson === "function") {
      var legacyLesson = window.MvpLearningData.getLesson(currentId);
      var legacyNext = valid(legacyLesson && legacyLesson.nextLessonId, "legacy_mvp_nextLessonId");
      if (legacyNext) return legacyNext;
    }
    return null;
  }

  function finalizeLessonCompletion(options) {
    var opts = options || {};
    var lesson = opts.lesson || (currentShellState && currentShellState.lesson) || {};
    var lessonId = opts.lessonId || getLessonId(lesson) || (currentShellState && currentShellState.lessonId);
    var microState = opts.microTaskState || (currentShellState && currentShellState.microTaskState) || null;
    var lessonGrowthResult = opts.lessonGrowthResult || buildLessonGrowthResult(microState || { lessonGrowthByTask: {}, lessonGrowthValue: 0 });
    var summary = opts.summary || (lesson && microState ? buildMicroTaskCompletionSummary(lesson, microState) : null);
    var globalBefore = getCurrentAbilityGrowthSnapshot();
    var persisted = persistLessonAbilityGrowthContribution({
      lesson: lesson,
      lessonId: lessonId,
      lessonGrowthResult: lessonGrowthResult,
      evidenceSummary: summary
    });
    if (!persisted.ok) {
      return {
        resultType: "lesson_completion_finalization",
        status: "failed",
        completionFinalization: {
          status: "failed",
          lessonId: lessonId,
          lessonGrowthValue: normalizeContribution(lessonGrowthResult.lessonGrowthValue),
          reason: persisted.reason || "save_failed"
        },
        lessonGrowthResult: lessonGrowthResult,
        globalAbilityGrowthResult: buildGlobalAbilityGrowthResult(globalBefore, globalBefore),
        summaryViewModel: buildCompletionSummaryViewModel({
          lessonGrowthResult: lessonGrowthResult,
          globalAbilityGrowthResult: null,
          summary: summary,
          saveStatusLabel: "保存失败，请重试"
        })
      };
    }
    var globalAfter = getCurrentAbilityGrowthSnapshot();
    var globalResult = buildGlobalAbilityGrowthResult(globalBefore, globalAfter);
    var finalization = {
      status: "completed",
      lessonId: lessonId,
      finalizedAt: new Date().toISOString(),
      lessonGrowthValue: normalizeContribution(lessonGrowthResult.lessonGrowthValue),
      previousBestContribution: persisted.previousBestContribution,
      currentBestContribution: persisted.currentBestContribution,
      creditedDelta: persisted.creditedDelta,
      globalBeforeScore: globalResult.beforeScore,
      globalAfterScore: globalResult.afterScore,
      maxScore: globalResult.maxScore
    };
    var result = attachGrowthResults({
      resultType: "lesson_completion_finalization",
      status: "completed",
      lessonId: lessonId,
      lessonTitle: getLessonDisplayTitle(lesson),
      event: {
        eventType: "lesson_completed",
        lessonId: lessonId,
        lessonTitle: getLessonDisplayTitle(lesson),
        totalStepCount: summary ? summary.totalTasks : 0,
        completedStepCount: summary ? summary.completedTasks : 0
      },
      summary: {
        title: "本节完成",
        completedStepCount: summary ? summary.completedTasks : 0,
        totalStepCount: summary ? summary.totalTasks : 0
      },
      completionFinalization: finalization,
      storedLessonResult: persisted.lessonResult,
      nextLesson: resolveNextLesson(lessonId)
    }, lessonGrowthResult, globalResult);
    result.globalAbilityGrowthResult = globalResult;
    result.completionFinalization = finalization;
    result.summaryViewModel = buildCompletionSummaryViewModel({
      lessonGrowthResult: lessonGrowthResult,
      globalAbilityGrowthResult: globalResult,
      summary: summary,
      saveStatusLabel: "已保存"
    });
    return result;
  }

  function getMicroTaskViewModel(lesson, state) {
    var microTasks = lesson && Array.isArray(lesson.microTasks) ? lesson.microTasks : [];
    var total = microTasks.length;
    var currentIndex = state.currentTaskIndex;
    var highest = Number.isInteger(state.highestReachedTaskIndex) ? state.highestReachedTaskIndex : currentIndex;
    var task = microTasks[currentIndex];
    var executableTasks = microTasks.filter(function (item) { return item && item.type !== "completion_summary"; });
    var currentExecutableTask = 0;
    for (var index = 0; index <= currentIndex && index < microTasks.length; index += 1) {
      if (microTasks[index] && microTasks[index].type !== "completion_summary") currentExecutableTask += 1;
    }
    if (task && task.type === "completion_summary") currentExecutableTask = executableTasks.length;
    var stageAbilityGrowth = getCurrentAbilityGrowthSnapshot();
    return task ? {
      lessonId: lesson.lessonId,
      lessonTitle: getLessonDisplayTitle(lesson),
      task: task,
      currentTaskIndex: currentIndex,
      effectiveTaskIndex: currentIndex,
      highestReachedTaskIndex: highest,
      totalTasks: total,
      progressPercent: total ? Math.round((highest / total) * 100) : 0,
      courseProgressPercent: total ? Math.round((highest / total) * 100) : 0,
      currentExecutableTask: currentExecutableTask,
      totalExecutableTasks: executableTasks.length,
      stageAbilityGrowth: stageAbilityGrowth,
      stageAbilityProgressPercent: stageAbilityGrowth.progressPercent,
      lessonGrowthValue: getLessonGrowthValue(state),
      canGoBack: currentIndex > 0,
      feedback: state.feedback || "",
      evidence: getMicroTaskEvidence(lesson, state)
    } : null;
  }

  function completeLegacyRunnerForPipeline(lesson) {
    var runner = getRunnerModule();
    var state = runner.createLessonRunState(lesson);
    for (var i = 0; i < runner.STEP_TYPES.length; i++) {
      state = runner.completeCurrentStep(lesson, state);
      if (i < runner.STEP_TYPES.length - 1) state = runner.goToNextStep(lesson, state);
    }
    return state;
  }

  function finishMicroTaskLesson(options) {
    var pipeline = getPipelineModule();
    normalizeLessonGrowthState(currentShellState.microTaskState);
    var lessonGrowthResult = buildLessonGrowthResult(currentShellState.microTaskState);
    currentShellState.runnerState = completeLegacyRunnerForPipeline(currentShellState.lesson);
    var legacyCompletionResult = null;
    if (pipeline && typeof pipeline.runLessonCompletionPipeline === "function") {
      try {
        legacyCompletionResult = pipeline.runLessonCompletionPipeline({
          runtime: (currentOptions && currentOptions.runtime) || null,
          lesson: currentShellState.lesson,
          runnerState: currentShellState.runnerState,
          userId: (currentOptions && currentOptions.userId) || "lesson-user"
        });
      } catch (e) {
        legacyCompletionResult = null;
      }
    }
    var finalizationResult = finalizeLessonCompletion({
      lesson: currentShellState.lesson,
      lessonId: currentShellState.lessonId,
      microTaskState: currentShellState.microTaskState,
      lessonGrowthResult: lessonGrowthResult,
      summary: buildMicroTaskCompletionSummary(currentShellState.lesson, currentShellState.microTaskState)
    });
    currentShellState.completionResult = Object.assign({}, legacyCompletionResult || {}, finalizationResult, {
      legacyCompletionResult: legacyCompletionResult
    });
    currentShellState.completionFinalization = finalizationResult.completionFinalization || null;
    currentShellState.completed = true;
    currentShellState.pageMode = "completion";
    try {
      if (typeof window !== "undefined" && typeof window.CustomEvent === "function") {
        window.dispatchEvent(new CustomEvent("yikeshuo:lesson-completed", {
          detail: { completionResult: currentShellState.completionResult, speechSummary: getMicroTaskEvidence(currentShellState.lesson, currentShellState.microTaskState) }
        }));
      }
    } catch (e) {}
    /* Render completion summary; user click triggers onComplete after MutationObserver augmentation. */
    rerender();
  }

  function advanceMicroTask(options) {
    var lesson = currentShellState.lesson;
    var state = currentShellState.microTaskState;
    var task = getCurrentMicroTask(lesson, state);
    if (!task) return;
    var completionCheck = canCompleteMicroTask(task, state);
    if (!completionCheck.canComplete) {
      state.feedback = completionCheck.reason === "playback_required" ? "先听完整语音" :
        completionCheck.reason === "recording_required" ? "先完成一次有效录音" :
        completionCheck.reason === "tap_targets_required" ? "先点完核心表达" :
        completionCheck.reason === "listening_rounds_required" ? "先完成全部听辨" :
        "先完成当前任务";
      saveMicroTaskLessonDraft(lesson, state);
      rerender();
      return;
    }
    var isFirstCompletion = state.completedTaskIds.indexOf(task.id) < 0;
    if (isFirstCompletion) {
      /* First formal completion: write one task_completed event and append completedTaskIds. */
      state.completedTaskIds.push(task.id);
      recordEvidenceEvent("task_completed", {
        taskId: task.id,
        taskType: task.type,
        internalLearningPhase: task.internalLearningPhase,
        learningObjective: task.learningObjective,
        targetText: task.targetText,
        ...getCurrentHintAttemptPayload(task)
      });
      if (task.type === "substitution") {
        recordEvidenceEvent("substitution_completed", {
          taskId: task.id,
          taskType: task.type,
          internalLearningPhase: task.internalLearningPhase,
          learningObjective: task.learningObjective,
          targetText: task.targetText,
          ...getCurrentHintAttemptPayload(task),
          result: { selectedOption: state.selectedOptionByTask[task.id], displayedSentence: state.taskProgress[task.id] && state.taskProgress[task.id].displayedSentence }
        });
      } else if (task.type === "scenario_output") {
        recordEvidenceEvent("scenario_completed", {
          taskId: task.id,
          taskType: task.type,
          internalLearningPhase: task.internalLearningPhase,
          learningObjective: task.learningObjective,
          targetText: task.targetText,
          ...getCurrentHintAttemptPayload(task),
          result: { selectedOption: state.selectedOptionByTask[task.id], displayedSentence: state.taskProgress[task.id] && state.taskProgress[task.id].displayedSentence }
        });
      } else if (task.type === "politeness_choice") {
        recordEvidenceEvent("politeness_choice_completed", {
          taskId: task.id,
          taskType: task.type,
          internalLearningPhase: task.internalLearningPhase,
          learningObjective: task.learningObjective,
          targetText: task.targetText,
          ...getCurrentHintAttemptPayload(task),
          result: { selected: state.selectedOptionByTask[task.id], correct: task.correctAnswer }
        });
      }
      awardLessonGrowthForTask(state, task, Object.assign({}, getCurrentHintAttemptPayload(task), {
        evidenceType: task.requiresSpeechMock ? "speech_completed" : "task_completed"
      }));
    } else {
      /* 情况 B：返回后再次完成
       * Do not write a second task_completed or duplicate lesson/reward settlement.
       * Use the formal evidence pipeline for reassessment events. */
      recordEvidenceEvent("task_reassessment_completed", {
        taskId: task.id,
        taskType: task.type,
        internalLearningPhase: task.internalLearningPhase,
        learningObjective: task.learningObjective,
        targetText: task.targetText,
        ...getCurrentHintAttemptPayload(task),
        attemptKind: "revisit",
        affectsCourseProgress: false,
        affectsCourseReward: false,
        result: {
          selectedOption: state.selectedOptionByTask[task.id],
          displayedSentence: state.taskProgress[task.id] && state.taskProgress[task.id].displayedSentence
        },
        timestamp: new Date().toISOString()
      });
      awardLessonGrowthForTask(state, task, Object.assign({}, getCurrentHintAttemptPayload(task), {
        evidenceType: "task_reassessment_completed"
      }));
    }
    state.feedback = "";
    stopLessonResources("advance_task");
    var nextTask = lesson.microTasks[state.currentTaskIndex + 1] || null;
    if (isFinalizationOnlyTask(nextTask)) {
      if (isFirstCompletion) {
        finishMicroTaskLesson(options);
      } else {
        saveMicroTaskLessonDraft(lesson, state);
        rerender();
      }
      return;
    }
    if (state.currentTaskIndex >= lesson.microTasks.length - 1 || isFinalizationOnlyTask(task)) {
      /* Only first completion of the final task may trigger lesson_completed and final settlement. */
      if (isFirstCompletion) {
        finishMicroTaskLesson(options);
      } else {
        /* 返回后再次完成最后一道任务：不推进、不结算，仅保存并重渲染 */
        saveMicroTaskLessonDraft(lesson, state);
        rerender();
      }
      return;
    }
    state.currentTaskIndex += 1;
    /* highestReachedTaskIndex 只增不减 */
    if (state.currentTaskIndex > (Number.isInteger(state.highestReachedTaskIndex) ? state.highestReachedTaskIndex : 0)) {
      state.highestReachedTaskIndex = state.currentTaskIndex;
    }
    saveMicroTaskLessonDraft(lesson, state);
    /* Do not duplicate task_started; recordCurrentTaskStarted guards internally. */
    recordCurrentTaskStarted(lesson, state);
    rerender();
  }

  /* Bidirectional normal lesson navigation v1.
   * Previous task decrements currentTaskIndex and preserves highestReachedTaskIndex.
   * Reset transient UI state for the target task while preserving formal history and other task drafts.
   */
  function goToPreviousMicroTask() {
    if (!currentShellState || !currentShellState.microTaskState) return;
    var state = currentShellState.microTaskState;
    if (state.currentTaskIndex <= 0) return;
    stopLessonResources("navigate_previous");
    var lesson = currentShellState.lesson;
    var targetIndex = state.currentTaskIndex - 1;
    var targetTask = lesson && Array.isArray(lesson.microTasks) ? lesson.microTasks[targetIndex] : null;
    /* Clear transient UI state for the target task attempt. */
    if (targetTask && state.taskProgress[targetTask.id]) {
      state.taskProgress[targetTask.id].ready = false;
      state.taskProgress[targetTask.id].selectedCorrect = "";
      state.taskProgress[targetTask.id].advancing = false;
    }
    if (targetTask && state.selectedOptionByTask && state.selectedOptionByTask[targetTask.id] != null) {
      delete state.selectedOptionByTask[targetTask.id];
    }
    if (targetTask && state.hintAttemptsByTask) {
      delete state.hintAttemptsByTask[targetTask.id];
    }
    state.feedback = "";
    state.currentTaskIndex = targetIndex;
    /* highestReachedTaskIndex 保持不变 */
    saveMicroTaskLessonDraft(lesson, state);
    /* Do not duplicate task_started; recordCurrentTaskStarted guards internally. */
    recordCurrentTaskStarted(lesson, state);
    rerender();
  }

  function renderMicroTaskOptions(card, task, state, onReady) {
    var options = Array.isArray(task.options) ? task.options : [];
    if (!options.length) return;
    var attempt = getHintAttempt(state, task, currentShellState && currentShellState.lessonId);
    var hintLevel = attempt ? Number(attempt.highestHintLevel) || 0 : 0;
    var wrap = el("div", "lesson-session__micro-options");
    options.forEach(function (option) {
      var value = typeof option === "string" ? option : option.targetText;
      var label = typeof option === "string" ? option : option.label;
      var button = el("button", "lesson-session__micro-option", label);
      button.type = "button";
      if (state.selectedOptionByTask[task.id] === value) button.classList.add("active");
      if (hintLevel >= 3 && value === task.correctAnswer) button.classList.add("lesson-session__hint-target");
      else if (hintLevel >= 2 && task.correctAnswer && value !== task.correctAnswer) button.classList.add("lesson-session__hint-muted");
      button.addEventListener("click", function () {
        state.selectedOptionByTask[task.id] = value;
        if (task.type === "politeness_choice") {
          if (value !== task.correctAnswer) {
            state.feedback = "差一点，再试一次";
            rerender();
            return;
          }
          state.feedback = task.successMessage || "很好";
        }
        onReady(value);
        rerender();
      });
      wrap.appendChild(button);
    });
    card.appendChild(wrap);
  }

  function renderListeningChoice(card, task, state, onReady) {
    var roundState = getListenChoiceRuntimeState(state, task);
    var progress = roundState.progress;
    var attempt = getHintAttempt(state, task, currentShellState && currentShellState.lessonId);
    var hintLevel = attempt ? Number(attempt.highestHintLevel) || 0 : 0;
    var round = roundState.round || task.rounds[0];
    card.appendChild(el("div", "lesson-session__round-label", "听辨 " + roundState.displayIndex + "/" + roundState.totalRounds));
    var roundPlaybackState = getListenChoiceRoundPlaybackState(state, task, round);
    var playRound = el("button", "lesson-session__inline-action", roundPlaybackState && roundPlaybackState.playbackCompleted ? "已播放本轮语音" : "播放本轮语音");
    playRound.type = "button";
    playRound.disabled = !!(roundPlaybackState && roundPlaybackState.playbackStatus === "playing");
    playRound.addEventListener("click", function () {
      startTaskAudioPlayback(state, task, {
        text: round.targetText || round.correctAnswer || task.targetText,
        roundId: round.id,
        source: "lesson_listen_choice_round"
      });
      saveMicroTaskLessonDraft(currentShellState.lesson, state);
      rerender();
    });
    card.appendChild(playRound);
    var wrap = el("div", "lesson-session__micro-options");
    round.options.forEach(function (option, index) {
      var button = el("button", "lesson-session__micro-option", String.fromCharCode(65 + index) + ". " + option);
      button.type = "button";
      if (progress.selectedCorrect === option) button.classList.add("correct");
      if (hintLevel >= 3 && option === round.correctAnswer) button.classList.add("lesson-session__hint-target");
      else if (hintLevel >= 2 && option !== round.correctAnswer) button.classList.add("lesson-session__hint-muted");
      if (progress.advancing) button.disabled = true;
      button.addEventListener("click", function () {
        if (progress.advancing) return;
        var roundPlaybackState = getListenChoiceRoundPlaybackState(state, task, round);
        if (!roundPlaybackState || !roundPlaybackState.playbackCompleted) {
          state.feedback = "先听这一轮语音";
          saveMicroTaskLessonDraft(currentShellState.lesson, state);
          rerender();
          return;
        }
        if (option !== round.correctAnswer) {
          applyTaskExecutionEvent(state, task, "listen_choice_selected", { roundId: round.id, selected: option });
          recordEvidenceEvent("listen_choice_wrong", {
            taskId: task.id,
            taskType: task.type,
            internalLearningPhase: task.internalLearningPhase,
            learningObjective: task.learningObjective,
            targetText: task.targetText,
            ...getCurrentHintAttemptPayload(task),
            result: { selected: option, correct: round.correctAnswer }
          });
          state.feedback = "再听一遍";
          saveMicroTaskLessonDraft(currentShellState.lesson, state);
          rerender();
          return;
        }
        recordEvidenceEvent("listen_choice_correct", {
          taskId: task.id,
          taskType: task.type,
          internalLearningPhase: task.internalLearningPhase,
          learningObjective: task.learningObjective,
          targetText: task.targetText,
          ...getCurrentHintAttemptPayload(task),
          result: { selected: option, correct: round.correctAnswer, round: progress.roundIndex + 1 }
        });
        progress.selectedCorrect = option;
        progress.advancing = true;
        state.feedback = "很好";
        saveMicroTaskLessonDraft(currentShellState.lesson, state);
        rerender();
        setTimeout(function () {
          var authoritativeState = currentShellState && currentShellState.microTaskState ? currentShellState.microTaskState : state;
          var authoritativeProgress = getTaskProgressSlot(authoritativeState, task);
          var result = applyListenChoiceCorrectAnswer(authoritativeState, task, option);
          authoritativeProgress.selectedCorrect = "";
          authoritativeProgress.advancing = false;
          if (result.ready) {
            authoritativeProgress.ready = true;
            authoritativeState.feedback = "很好";
            onReady();
          } else {
            var nextRoundState = getListenChoiceRuntimeState(authoritativeState, task);
            authoritativeProgress.roundIndex = nextRoundState.roundIndex;
            authoritativeProgress.ready = false;
            authoritativeState.feedback = "";
          }
          saveMicroTaskLessonDraft(currentShellState.lesson, authoritativeState);
          rerender();
        }, 800);
        return;
      });
      wrap.appendChild(button);
    });
    card.appendChild(wrap);
  }

  function renderTapUnderstanding(card, task, state, onReady) {
    var progress = state.taskProgress[task.id] || { tapped: [] };
    if (!Array.isArray(progress.tapped)) progress.tapped = [];
    state.taskProgress[task.id] = progress;
    var attempt = getHintAttempt(state, task, currentShellState && currentShellState.lessonId);
    var hintLevel = attempt ? Number(attempt.highestHintLevel) || 0 : 0;
    var tapTargets = Array.isArray(task.tapTargets) && task.tapTargets.length
      ? task.tapTargets
      : [{ text: task.targetText, translation: "核心表达" }].filter(function (target) { return target.text; });
    var targetCount = tapTargets.length;
    var remainingTargets = tapTargets.filter(function (target) { return progress.tapped.indexOf(target.text) < 0; });
    var sentence = el("div", "lesson-session__sentence lesson-session__tap-sentence");
    var source = task.targetText;
    var cursor = 0;
    tapTargets.forEach(function (target) {
      var index = source.indexOf(target.text, cursor);
      if (index > cursor) sentence.appendChild(document.createTextNode(source.slice(cursor, index)));
      var token = el("button", "lesson-session__sentence-token", target.text);
      token.type = "button";
      var bubble = el("span", "lesson-session__translation-bubble", target.translation);
      bubble.hidden = true;
      token.appendChild(bubble);
      if (progress.tapped.indexOf(target.text) >= 0) token.classList.add("done");
      if (hintLevel >= 3 && remainingTargets[0] && remainingTargets[0].text === target.text) {
        token.classList.add("lesson-session__hint-target");
      } else if (hintLevel >= 3 && progress.tapped.indexOf(target.text) < 0) {
        token.classList.add("lesson-session__hint-muted");
      }
      token.addEventListener("click", function () {
        if (progress.tapped.indexOf(target.text) < 0) progress.tapped.push(target.text);
        applyTaskExecutionEvent(state, task, "tap_target_completed", { targetText: target.text });
        saveMicroTaskLessonDraft(currentShellState.lesson, state);
        bubble.hidden = false;
        token.classList.add("active");
        setTimeout(function () { bubble.hidden = true; token.classList.remove("active"); }, 1100);
        if (progress.tapped.length === tapTargets.length) {
          recordEvidenceEvent("tap_understanding_completed", {
            taskId: task.id,
            taskType: task.type,
            internalLearningPhase: task.internalLearningPhase,
            learningObjective: task.learningObjective,
            targetText: task.targetText,
            ...getCurrentHintAttemptPayload(task),
            result: { tappedTargets: progress.tapped }
          });
          onReady(); rerender();
        }
      });
      sentence.appendChild(token);
      cursor = index + target.text.length;
    });
    if (cursor < source.length) sentence.appendChild(document.createTextNode(source.slice(cursor)));
    card.appendChild(sentence);
    if (progress.tapped.length < targetCount) {
      var nextTarget = remainingTargets[0] && remainingTargets[0].text;
      var guidance = nextTarget ? "还差一步：点一下 " + nextTarget : "点完高亮词后继续";
      guidance = hintLevel >= 3 ? "提示：选择这句核心表达" : "还差一步：点一下核心表达";
      card.appendChild(el("div", "lesson-session__tap-guidance", guidance));
    } else {
      card.appendChild(el("div", "lesson-session__tap-guidance lesson-session__tap-guidance--ready", "都点到了，可以继续"));
    }
  }

  function renderMicroTaskView(container, viewModel, options) {
    var task = viewModel.task;
    var isCompletionSummary = task.type === "completion_summary";
    var state = currentShellState.microTaskState;
    var audio = getAudioCoordinator();
    if (task && task.id !== currentRenderedMicroTaskId) {
      if (audio && typeof audio.resetForTask === "function") audio.resetForTask(task.id);
      state.analysisByTask = {};
      currentRenderedMicroTaskId = task.id;
    }
    normalizeTaskExecutionState(state);
    var taskPlaybackState = getPlaybackState(state, task);
    if (task.type === "listen" && !taskPlaybackState.autoAttempted) {
      taskPlaybackState.autoAttempted = true;
      startTaskAudioPlayback(state, task, { source: "lesson_auto_listen" });
      saveMicroTaskLessonDraft(currentShellState.lesson, state);
    }
    if (task.type === "listen_choice") {
      var listenChoiceRoundState = getListenChoiceRuntimeState(state, task);
      var currentRound = listenChoiceRoundState.round;
      var roundPlaybackState = currentRound && currentRound.id && taskPlaybackState.rounds ? taskPlaybackState.rounds[currentRound.id] : null;
      if (currentRound && currentRound.id && !(roundPlaybackState && roundPlaybackState.autoAttempted)) {
        if (!taskPlaybackState.rounds) taskPlaybackState.rounds = {};
        taskPlaybackState.rounds[currentRound.id] = Object.assign({}, roundPlaybackState || {}, { autoAttempted: true });
        startTaskAudioPlayback(state, task, {
          text: currentRound.targetText || currentRound.correctAnswer || task.targetText,
          roundId: currentRound.id,
          source: "lesson_listen_choice_round"
        });
        saveMicroTaskLessonDraft(currentShellState.lesson, state);
      }
    }
    var hintAttempt = task ? getHintAttempt(state, task, currentShellState && currentShellState.lessonId) : null;
    var root = el("div", "lesson-session lesson-session--practice-shell lesson-shell lesson-session--microtasks");
    if (isCompletionSummary) root.classList.add("lesson-session--summary");
    root.setAttribute("data-lesson-id", viewModel.lessonId);
    root.setAttribute("data-task-type", task.type);

    var topbar = el("div", "lesson-session__topbar ls-topbar");
    var closeBtn = el("button", "lesson-session__back ls-close");
    closeBtn.type = "button";
    closeBtn.setAttribute("aria-label", "关闭课程");
    closeBtn.appendChild(svgIcon(["M18.3 5.7 5.7 18.3", "M5.7 5.7l12.6 12.6"]));
    var progress = el("div", "lesson-session__progress ls-progress");
    progress.appendChild(el("div", "lesson-session__progress-track ls-progress-track"));
    var fill = el("div", "lesson-session__progress-fill ls-progress-fill");
    fill.style.width = viewModel.stageAbilityProgressPercent + "%";
    progress.setAttribute("aria-label", "阶段能力成长 " + viewModel.stageAbilityGrowth.score + "/" + viewModel.stageAbilityGrowth.maxScore);
    progress.appendChild(fill);
    var taskPosition = renderTaskPositionBadge({ current: viewModel.currentExecutableTask, total: viewModel.totalExecutableTasks });
    topbar.appendChild(closeBtn); topbar.appendChild(progress); topbar.appendChild(taskPosition); root.appendChild(topbar);

    var courseCopy = el("section", "lesson-session__course-copy lesson-copy");
    courseCopy.appendChild(el("h1", "lesson-session__course-title", viewModel.lessonTitle));
    root.appendChild(courseCopy);

    var body = el("section", "lesson-session__body lesson-visual");
    var card = el("div", "lesson-session__card lesson-session__focus ls-card");
    card.appendChild(el("h2", "lesson-session__step-title lesson-session__primary-text", task.prompt));
    if (task.dialogue) task.dialogue.forEach(function (line) { card.appendChild(el("div", "lesson-session__dialogue-line", line)); });
    var shouldShowTargetText = task.targetText && task.type !== "tap_to_understand" && task.type !== "scenario_output";
    if (shouldShowTargetText) card.appendChild(el("div", "lesson-session__micro-target", task.targetText));

    normalizeTaskExecutionState(state);
    var ready = canCompleteMicroTask(task, state).canComplete;
    var markReady = function () { ready = true; state.taskProgress[task.id] = Object.assign({}, state.taskProgress[task.id], { ready: true }); };
    if (state.taskProgress[task.id] && state.taskProgress[task.id].ready) ready = canCompleteMicroTask(task, state).canComplete || ready;

    if (task.type === "listen_choice") renderListeningChoice(card, task, state, markReady);
    if (task.type === "tap_to_understand") renderTapUnderstanding(card, task, state, markReady);
    if (task.type === "politeness_choice" || task.type === "substitution" || (task.type === "scenario_output" && task.options.length)) {
      renderMicroTaskOptions(card, task, state, function (value) {
        applyTaskExecutionEvent(state, task, "option_selected", { value: value });
        ready = canCompleteMicroTask(task, state).canComplete;
        if (ready) markReady();
        if (task.type !== "politeness_choice") state.taskProgress[task.id].displayedSentence = value;
        saveMicroTaskLessonDraft(currentShellState.lesson, state);
      });
    }
    var displayedSentence = state.taskProgress[task.id] && state.taskProgress[task.id].displayedSentence;
    if (displayedSentence) card.appendChild(el("div", "lesson-session__micro-target lesson-session__selected-sentence", displayedSentence));

    if (isCompletionSummary) {
      var summary = buildMicroTaskCompletionSummary(state, currentShellState.lesson && currentShellState.lesson.microTasks || []);
      card.appendChild(el("div", "lesson-session__completion-label", "今天掌握"));
      card.appendChild(el("div", "lesson-session__micro-target", task.masteredText));
      card.appendChild(el("div", "lesson-session__completion-label", "你还能说"));
      task.transferTexts.forEach(function (line) { card.appendChild(el("div", "lesson-session__transfer-text", line)); });
      card.appendChild(el("div", "lesson-session__micro-evidence", "学习动作 " + summary.completedTaskCount + "/" + summary.totalTaskCount + " ? 听辨正确 " + summary.listeningCorrectCount + " ? 听辨重试 " + summary.listeningWrongCount));
      card.appendChild(el("div", "lesson-session__micro-evidence", "开口次数 " + summary.speechCompletedCount + " ? 有效录音 " + Math.round(summary.recordingDurationMs / 1000) + " 秒 ? 替换 " + summary.substitutionCompletedCount + " ? 场景回答 " + summary.scenarioCompletedCount));
      card.appendChild(el("div", "lesson-session__micro-hint", task.migrationHint));
    }
    var activeAnalysis = state.analysisByTask && task && state.analysisByTask[task.id];
    if (activeAnalysis) card.appendChild(el("div", "lesson-session__analysis", activeAnalysis));
    if (state.feedback) card.appendChild(el("div", "lesson-session__micro-feedback", state.feedback));
    body.appendChild(card);
    if (!isCompletionSummary) renderPracticeShellIllustration(body);
    root.appendChild(body);

    var bottom = el("div", "lesson-session__bottom ls-bottom");
    /* Bidirectional lesson controls: always render previous / slow / hint or analysis. */
    var taskAlreadyCompleted = state.completedTaskIds.indexOf(task.id) >= 0;
    if (!isCompletionSummary) {
      var helpers = el("section", "lesson-session__helpers ls-actions");

      /* Previous is disabled on the first task and otherwise calls goToPreviousMicroTask. */
      var prevBtn = createLessonHelperButton("ls-prev", "上一步", ["M15 18l-6-6 6-6"]);
      prevBtn.type = "button";
      if (state.currentTaskIndex <= 0) {
        prevBtn.disabled = true;
      }
      prevBtn.addEventListener("click", function () {
        if (state.currentTaskIndex > 0) goToPreviousMicroTask();
      });

      var slow = createLessonHelperButton("ls-listen", "慢速", ["M4 12a8 8 0 1 0 16 0 8 8 0 0 0-16 0Z", "M12 8v4l3 2"]);
      /* 任务首次完成后提示按钮文案切换为"解析" */
      var hintLabel = taskAlreadyCompleted ? "解析" : "提示";
      var hint = createLessonHelperButton("ls-follow", hintLabel, ["M12 3a7 7 0 0 0-4 12.74V18h8v-2.26A7 7 0 0 0 12 3Z", "M9 22h6"]);
      if (false && task.hintText) hint.addEventListener("click", function () {
        state.feedback = task.hintText;
        rerender();
        setTimeout(function () { if (currentShellState && currentShellState.microTaskState) { currentShellState.microTaskState.feedback = ""; rerender(); } }, 1800);
      });
      var audioInput = getTaskAudioInput(task);
      var canSlow = !!(audio && typeof audio.canUseSlow === "function" && audio.canUseSlow(audioInput));
      slow.disabled = !canSlow;
      var slowSnapshot = audio && typeof audio.getSnapshot === "function" ? audio.getSnapshot() : null;
      if (slowSnapshot && slowSnapshot.status === "playing" && slowSnapshot.source === "lesson_slow_replay" && slowSnapshot.taskId === task.id) {
        slow.classList.add("active");
        slow.setAttribute("aria-pressed", "true");
      }
      slow.addEventListener("click", function () {
        if (slow.disabled || !audio || typeof audio.toggleSlow !== "function") return;
        audio.toggleSlow(Object.assign({}, audioInput, {
          taskId: task.id,
          onStateChange: function (snapshot) {
            var playing = snapshot && snapshot.status === "playing" && snapshot.source === "lesson_slow_replay" && snapshot.taskId === task.id;
            slow.classList.toggle("active", !!playing);
            slow.setAttribute("aria-pressed", playing ? "true" : "false");
            if (!playing && audio && typeof audio.canUseSlow === "function") slow.disabled = !audio.canUseSlow(audioInput);
          }
        }));
      });
      if (taskAlreadyCompleted) {
        var analysis = getTaskAnalysisText(task);
        hint.disabled = !analysis;
        if (analysis) hint.addEventListener("click", function () {
          if (!state.analysisByTask) state.analysisByTask = {};
          state.analysisByTask[task.id] = analysis;
          rerender();
        });
      } else {
        var hintPolicy = hintAttempt ? hintAttempt.hintPolicy : resolveHintPolicy(task);
        hint.disabled = hintPolicy === "none";
        if (!hint.disabled) hint.addEventListener("click", function () { applyHintForCurrentTask(task); });
      }
      helpers.appendChild(prevBtn); helpers.appendChild(slow); helpers.appendChild(hint); bottom.appendChild(helpers);
    }
    var actions = el("div", "lesson-session__actions");
    var actionModel = getTaskExecutableAction(task, state);
    var primaryLabel = actionModel.label || task.buttonLabel;
    var primary = el("button", "lesson-session__primary-button ls-mic");
    primary.type = "button";
    primary.appendChild(el("span", "", primaryLabel));
    primary.disabled = !!actionModel.disabled;
    actions.appendChild(primary); bottom.appendChild(actions); root.appendChild(bottom); container.appendChild(root);

    closeBtn.addEventListener("click", function () {
      stopLessonResources("lesson_exit");
      if (options && typeof options.onExit === "function") options.onExit();
    });
    primary.addEventListener("click", function () {
      if (primary.disabled) return;
      var currentAction = getTaskExecutableAction(task, state).action;
      if (currentAction === "primary_action") {
        applyTaskExecutionEvent(state, task, "primary_action_done");
        advanceMicroTask(options);
        return;
      }
      if (currentAction === "play_audio" || currentAction === "play_standard_audio") {
        startTaskAudioPlayback(state, task, {
          standard: currentAction === "play_standard_audio",
          source: task.type === "scenario_output" ? "lesson_scenario_prompt" : "lesson_task_audio"
        });
        saveMicroTaskLessonDraft(currentShellState.lesson, state);
        rerender();
        return;
      }
      if (currentAction === "start_recording") {
        startTaskRecording(state, task);
        if (slow) {
          slow.classList.remove("active");
          slow.setAttribute("aria-pressed", "false");
          slow.disabled = true;
        }
        saveMicroTaskLessonDraft(currentShellState.lesson, state);
        rerender();
        return;
      }
      if (currentAction === "finish_recording") {
        var rec = getRecordingState(state, task);
        finishTaskRecording(state, task, { durationMs: Math.max(0, Date.now() - (Number(rec.startedAt) || Date.now())), mockBoundary: rec.mockBoundary || "browser_recording_mock" });
        if (!getRecordingState(state, task).valid) state.feedback = "再完整说一次";
        saveMicroTaskLessonDraft(currentShellState.lesson, state);
        rerender();
        return;
      }
      if (currentAction === "confirm_recording") {
        confirmTaskRecording(state, task);
        if (getRecordingState(state, task).userConfirmed) {
          if (state.speechCompletedTaskIds.indexOf(task.id) < 0) state.speechCompletedTaskIds.push(task.id);
          recordEvidenceEvent("speech_completed", {
            taskId: task.id,
            taskType: task.type,
            internalLearningPhase: task.internalLearningPhase,
            learningObjective: task.learningObjective,
            targetText: task.targetText,
            ...getCurrentHintAttemptPayload(task),
            result: { durationMs: getRecordingState(state, task).durationMs, mockBoundary: getRecordingState(state, task).mockBoundary || null }
          });
          state.feedback = "很好";
          advanceMicroTask(options);
          return;
        }
        saveMicroTaskLessonDraft(currentShellState.lesson, state);
        rerender();
        return;
      }
      if (currentAction === "finish_lesson") {
        applyTaskExecutionEvent(state, task, "primary_action_done");
        advanceMicroTask(options);
        return;
      }
      if (currentAction === "advance") {
        advanceMicroTask(options);
      }
    });
  }

  function renderStepView(container, viewModel, options) {
    var root = el("div", "lesson-session lesson-session--practice-shell lesson-shell");
    root.setAttribute("data-lesson-id", viewModel.lessonId || "");
    root.setAttribute("data-visual-type", viewModel.visualType || "");

    /* Top progress. */
    var topbar = el("div", "lesson-session__topbar ls-topbar");
    var backBtn = el("button", "lesson-session__back ls-close");
    backBtn.type = "button";
    backBtn.setAttribute("aria-label", "关闭课程");
    backBtn.appendChild(svgIcon(["M18.3 5.7 5.7 18.3", "M5.7 5.7l12.6 12.6"]));
    var canExitLesson = options && typeof options.onExit === "function";
    if (!viewModel.canGoBack && !canExitLesson) {
      backBtn.classList.add("lesson-session__back--disabled");
    }
    var progress = el("div", "lesson-session__progress ls-progress");
    progress.appendChild(el("div", "lesson-session__progress-track ls-progress-track"));
    var progressFill = el("div", "lesson-session__progress-fill ls-progress-fill");
    progressFill.style.width = viewModel.stageAbilityProgressPercent + "%";
    progress.setAttribute("aria-label", "阶段能力成长 " + viewModel.stageAbilityGrowth.score + "/" + viewModel.stageAbilityGrowth.maxScore);
    progress.appendChild(progressFill);
    var taskPosition = renderTaskPositionBadge({ current: viewModel.currentExecutableTask, total: viewModel.totalExecutableTasks });
    topbar.appendChild(backBtn);
    topbar.appendChild(progress);
    topbar.appendChild(taskPosition);
    root.appendChild(topbar);

    var courseCopy = el("section", "lesson-session__course-copy lesson-copy");
    courseCopy.appendChild(el("h1", "lesson-session__course-title", viewModel.lessonTitle || "课程"));
    root.appendChild(courseCopy);

    /* Main task body. */
    var body = el("section", "lesson-session__body lesson-visual");
    var card = el("div", "lesson-session__card lesson-session__focus ls-card");

    card.appendChild(el("h2", "lesson-session__step-title lesson-session__primary-text", viewModel.primaryText || viewModel.stepTitle));
    renderInteractiveSentence(card, viewModel.sentenceParts);
    if (viewModel.secondaryText) {
      card.appendChild(el("div", "lesson-session__secondary-text", viewModel.secondaryText));
    }
    if (viewModel.microHint) {
      card.appendChild(el("div", "lesson-session__micro-hint", viewModel.microHint));
    }
    body.appendChild(card);
    renderPracticeShellIllustration(body);
    root.appendChild(body);

    /* Reuse the lesson bottom helper and primary action layout. */
    var bottom = el("div", "lesson-session__bottom ls-bottom");
    var helpers = el("section", "lesson-session__helpers ls-actions");
    helpers.setAttribute("aria-label", "课程辅助操作");
    helpers.appendChild(createLessonHelperButton("ls-listen", "慢速", ["M4 12a8 8 0 1 0 16 0 8 8 0 0 0-16 0Z", "M12 8v4l3 2", "M7 4 5 2M17 4l2-2"]));
    helpers.appendChild(createLessonHelperButton("ls-follow", "提示", ["M12 3a7 7 0 0 0-4 12.74V18h8v-2.26A7 7 0 0 0 12 3Z", "M9 22h6", "M10 18h4", "M9.5 10.5h5", "M12 8v5"]));
    helpers.appendChild(createLessonHelperButton("ls-replay", "收藏", ["M19 21 12 17 5 21V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2Z"]));
    bottom.appendChild(helpers);

    var actions = el("div", "lesson-session__actions");
    var primaryBtn = el("button", "lesson-session__primary-button ls-mic", viewModel.actionLabel);
    primaryBtn.type = "button";
    actions.appendChild(primaryBtn);
    bottom.appendChild(actions);
    root.appendChild(bottom);

    container.appendChild(root);

    /* 事件绑定 */
    var runner = getRunnerModule();
    backBtn.addEventListener("click", function () {
      if (!currentShellState || !runner) return;
      if (canExitLesson) {
        options.onExit();
        return;
      }
      if (!viewModel.canGoBack) {
        return;
      }
      currentShellState.runnerState = runner.goToPreviousStep(
        currentShellState.lesson,
        currentShellState.runnerState
      );
      rerender();
    });

    primaryBtn.addEventListener("click", function () {
      if (!currentShellState || !runner) return;
      var isLast = runner.getRunnerSnapshot(
        currentShellState.lesson,
        currentShellState.runnerState
      ).isLastStep;
      primaryBtn.textContent = viewModel.feedbackLabel || "继续";
      primaryBtn.disabled = true;
      setTimeout(function () {
        if (!currentShellState) return;
        currentShellState.runnerState = runner.completeCurrentStep(
          currentShellState.lesson,
          currentShellState.runnerState
        );
        if (isLast) {
          var pipeline = getPipelineModule();
          var legacyLessonGrowthResult = { lessonGrowthValue: 0, lessonGrowthByTask: {}, source: "lesson_session_growth" };
          var globalAbilityGrowthBefore = getCurrentAbilityGrowthSnapshot();
          if (pipeline && typeof pipeline.runLessonCompletionPipeline === "function") {
            try {
              currentShellState.completionResult = pipeline.runLessonCompletionPipeline({
                runtime: (currentOptions && currentOptions.runtime) || null,
                lesson: currentShellState.lesson,
                runnerState: currentShellState.runnerState,
                userId: (currentOptions && currentOptions.userId) || "lesson-user",
              });
            } catch (e) {
              currentShellState.completionResult = null;
            }
          }
          currentShellState.completed = true;
          currentShellState.pageMode = "completion";
          var globalAbilityGrowthAfter = getCurrentAbilityGrowthSnapshot();
          currentShellState.completionResult = attachGrowthResults(
            currentShellState.completionResult,
            legacyLessonGrowthResult,
            buildGlobalAbilityGrowthResult(globalAbilityGrowthBefore, globalAbilityGrowthAfter)
          );
          try {
            if (typeof window !== "undefined" && typeof window.CustomEvent === "function") {
              window.dispatchEvent(new CustomEvent("yikeshuo:lesson-completed", {
                detail: { completionResult: currentShellState.completionResult, speechSummary: null },
              }));
            }
          } catch (e) {}
          /* Render completion summary; user click triggers onComplete after MutationObserver augmentation. */
          rerender();
          return;
        }
        currentShellState.runnerState = runner.goToNextStep(
          currentShellState.lesson,
          currentShellState.runnerState
        );
        rerender();
      }, 240);
    });
  }

  function renderCompletedView(container, options) {
    var root = el("div", "lesson-session lesson-session--completed");
    root.setAttribute("data-visual-type", "completed");
    root.setAttribute("data-finalization-v1", "1");

    var result = (currentShellState && currentShellState.completionResult) || null;
    var summaryViewModel = result && result.summaryViewModel || null;
    var summary = (result && result.summary) || null;
    var event = (result && result.event) || null;
    var lessonTitle = event ? event.lessonTitle : (currentShellState && currentShellState.lesson ? currentShellState.lesson.title : "");
    var completedStepCount = summary ? summary.completedStepCount : 7;
    var totalStepCount = event ? event.totalStepCount : 7;
    var body = el("div", "lesson-session__body");
    var card = el("div", "lesson-session__card lesson-session__completed");

    var icon = el("div", "lesson-session__completed-icon", "?");
    card.appendChild(icon);
    card.appendChild(el("h2", "lesson-session__completed-title", COMPLETED_VIEW.stepTitle));

    /* 完成结果摘要 */
    var summaryDiv = el("div", "lesson-session__completion-summary");

    var row1 = el("div", "lesson-session__completion-row");
    row1.appendChild(el("span", "lesson-session__completion-label", "学习动作"));
    row1.appendChild(el("span", "lesson-session__completion-value", completedStepCount + "/" + totalStepCount));
    summaryDiv.appendChild(row1);

    var row3 = el("div", "lesson-session__completion-row");
    row3.appendChild(el("span", "lesson-session__completion-label", "今日学习记录"));
    var recordSpan = el("span", "lesson-session__completion-value lesson-session__completion-record", summaryViewModel && summaryViewModel.saveStatusLabel || "已保存");
    row3.appendChild(recordSpan);
    summaryDiv.appendChild(row3);

    formatAbilityGrowthSummaryRows(result && result.lessonGrowthResult, result && result.globalAbilityGrowthResult).forEach(function (row) {
      var abilityRow = el("div", "lesson-session__completion-row lesson-session__completion-row--ability-growth");
      abilityRow.appendChild(el("span", "lesson-session__completion-label", row.label));
      abilityRow.appendChild(el("span", "lesson-session__completion-value", row.value));
      summaryDiv.appendChild(abilityRow);
    });

    card.appendChild(summaryDiv);

    /* Completion page shows mock speech summary. */
    if (currentShellState && currentShellState.speechMockState) {
      renderSpeechSummary(card, currentShellState.speechMockState);
    }

    body.appendChild(card);
    root.appendChild(body);

    var actions = el("div", "lesson-session__actions");
    var homeBtn = el("button", "lesson-session__primary-button", "完成今天学习");
    homeBtn.type = "button";
    homeBtn.disabled = result && result.completionFinalization && result.completionFinalization.status === "failed";
    actions.appendChild(homeBtn);
    var next = result && result.nextLesson || resolveNextLesson(currentShellState && currentShellState.lessonId);
    var nextBtn = el("button", "lesson-session__secondary-button", next ? "继续下一课" : "返回课程路径");
    nextBtn.type = "button";
    nextBtn.disabled = result && result.completionFinalization && result.completionFinalization.status === "failed";
    actions.appendChild(nextBtn);
    root.appendChild(actions);

    container.appendChild(root);

    homeBtn.addEventListener("click", function () {
      /* 派发 yikeshuo:lesson-completed 事件，让 HomeLearningState 接收 */
      try {
        var speechMock = getSpeechMockModule();
        var speechSummary = null;
        if (speechMock && currentShellState && currentShellState.speechMockState) {
          speechSummary = speechMock.getSpeechMockSummary(currentShellState.speechMockState);
        }
        var completionResult = (currentShellState && currentShellState.completionResult) || null;
        if (typeof window !== "undefined" && typeof window.CustomEvent === "function") {
          window.dispatchEvent(new CustomEvent("yikeshuo:lesson-completed", {
            detail: {
              completionResult: completionResult,
              speechSummary: speechSummary,
            },
          }));
        }
      } catch (e) {}
      completeLessonSessionToHome(options);
    });
    nextBtn.addEventListener("click", function () {
      if (result && result.completionFinalization && result.completionFinalization.status === "failed") return;
      var nextLesson = next || resolveNextLesson(currentShellState && currentShellState.lessonId);
      stopLessonResources("next_lesson");
      if (!nextLesson || !nextLesson.lessonId) {
        completeLessonSessionToHome(options);
        return;
      }
      renderLessonSessionShell(container, Object.assign({}, currentOptions || options || {}, {
        lessonId: nextLesson.lessonId,
        lesson: nextLesson.lesson || null
      }));
    });
  }

  function completeLessonSessionToHome(options) {
    if (typeof options.onComplete === "function") {
      options.onComplete();
    }
  }

  function rerender() {
    if (!currentContainer || !currentShellState) return;
    clearContainer(currentContainer);
    if (currentShellState.microTaskState && !currentShellState.completed) {
      renderMicroTaskView(currentContainer, getMicroTaskViewModel(currentShellState.lesson, currentShellState.microTaskState), currentOptions || {});
      return;
    }
    if (currentShellState.completed) {
      renderCompletedView(currentContainer, currentOptions || {});
      return;
    }
    var vm = getLessonSessionStepViewModel({
      lesson: currentShellState.lesson,
      runnerState: currentShellState.runnerState,
    });
    renderStepView(currentContainer, vm, currentOptions || {});
  }

  function renderLessonSessionShell(container, options) {
    if (!container) {
      throw new Error("renderLessonSessionShell: container is required");
    }
    var opts = isPlainObject(options) ? options : {};
    var lesson = opts.lesson;
    if (!lesson) {
      var courseContent = getCourseContentModule();
      var lessonId = opts.lessonId || "pre-a1-001";
      lesson = findDomainLessonById(lessonId) || findLessonById(courseContent, lessonId);
    }
    if (!lesson) {
      // This task model currently ships one engineered sample lesson only.
      // Keep stale/local recommendations from leaving an empty overlay.
      lesson = findDomainLessonById("pre-a1-001") || findLessonById(getCourseContentModule(), "pre-a1-001");
    }
    if (!lesson) {
      throw new Error("Lesson Session Shell: sample lesson not found");
    }
    clearContainer(container);
    if (Array.isArray(lesson.microTasks) && lesson.microTasks.length) {
      currentContainer = container;
      currentOptions = opts;
      currentRenderedMicroTaskId = null;
      currentShellState = {
        lessonId: lesson.lessonId,
        lesson: lesson,
        runnerState: null,
        microTaskState: readMicroTaskLessonDraft(lesson) || createMicroTaskLessonState(lesson),
        completed: false,
        pageMode: "task",
        completionResult: null,
        completionFinalization: null,
        speechMockState: null
      };
      recordEvidenceEvent("lesson_started", {
        lessonId: lesson.lessonId,
        learningObjective: lesson.goal || null
      });
      recordCurrentTaskStarted(lesson, currentShellState.microTaskState);
      renderMicroTaskView(container, getMicroTaskViewModel(lesson, currentShellState.microTaskState), opts);
      return currentShellState;
    }
    var runner = getRunnerModule();
    if (!runner) {
      throw new Error("SevenStepLessonRunner not available");
    }
    var runnerState = opts.runnerState || runner.createLessonRunState(lesson);
    currentContainer = container;
    currentOptions = opts;
    currentShellState = createLessonSessionShellState({
      lesson: lesson,
      runnerState: runnerState,
    });
    var vm = getLessonSessionStepViewModel({
      lesson: lesson,
      runnerState: runnerState,
    });
    renderStepView(container, vm, opts);
    return currentShellState;
  }

  function destroyLessonSessionShell() {
    stopLessonResources("destroy");
    if (currentContainer) {
      clearContainer(currentContainer);
    }
    currentContainer = null;
    currentShellState = null;
    currentOptions = null;
    currentRenderedMicroTaskId = null;
  }

  var api = {
    LESSON_SESSION_SHELL_VERSION: LESSON_SESSION_SHELL_VERSION,
    STEP_SHELL_MAP: STEP_SHELL_MAP,
    COMPLETED_VIEW: COMPLETED_VIEW,
    createLessonSessionShellState: createLessonSessionShellState,
    getLessonSessionStepViewModel: getLessonSessionStepViewModel,
    getLessonSessionProgress: getLessonSessionProgress,
    getLessonDisplayTitle: getLessonDisplayTitle,
    getCurrentAbilityGrowthSnapshot: getCurrentAbilityGrowthSnapshot,
    renderAbilityGrowthBadge: renderAbilityGrowthBadge,
    renderTaskPositionBadge: renderTaskPositionBadge,
    normalizeLessonGrowthState: normalizeLessonGrowthState,
    getLessonGrowthValue: getLessonGrowthValue,
    getLessonGrowthBaseValue: getLessonGrowthBaseValue,
    calculateTaskLessonGrowthAward: calculateTaskLessonGrowthAward,
    awardLessonGrowthForTask: awardLessonGrowthForTask,
    buildLessonGrowthResult: buildLessonGrowthResult,
    buildGlobalAbilityGrowthResult: buildGlobalAbilityGrowthResult,
    buildAbilityGrowthResult: buildAbilityGrowthResult,
    formatAbilityGrowthSummaryRows: formatAbilityGrowthSummaryRows,
    finalizeLessonCompletion: finalizeLessonCompletion,
    resolveNextLesson: resolveNextLesson,
    buildCompletionSummaryViewModel: buildCompletionSummaryViewModel,
    getFinalizableMicroTasks: getFinalizableMicroTasks,
    normalizeTaskExecutionState: normalizeTaskExecutionState,
    getTaskExecutionDefinition: getTaskExecutionDefinition,
    getListenChoiceRuntimeState: getListenChoiceRuntimeState,
    getListenChoiceRoundPlaybackState: getListenChoiceRoundPlaybackState,
    getListenChoiceViewState: getListenChoiceViewState,
    applyListenChoiceCorrectAnswer: applyListenChoiceCorrectAnswer,
    buildListenChoiceHintMessage: buildListenChoiceHintMessage,
    getTaskExecutableAction: getTaskExecutableAction,
    canCompleteMicroTask: canCompleteMicroTask,
    applyTaskExecutionEvent: applyTaskExecutionEvent,
    buildMicroTaskCompletionSummary: buildMicroTaskCompletionSummary,
    startTaskAudioPlayback: startTaskAudioPlayback,
    completeTaskAudioPlayback: completeTaskAudioPlayback,
    startTaskRecording: startTaskRecording,
    finishTaskRecording: finishTaskRecording,
    confirmTaskRecording: confirmTaskRecording,
    renderLessonSessionShell: renderLessonSessionShell,
    destroyLessonSessionShell: destroyLessonSessionShell,
    mapStepTypeToShellContent: mapStepTypeToShellContent,
    createMicroTaskLessonState: createMicroTaskLessonState,
    getMicroTaskViewModel: getMicroTaskViewModel,
    getMicroTaskEvidence: getMicroTaskEvidence,
    HINT_FACTOR_BY_LEVEL: HINT_FACTOR_BY_LEVEL,
    DEFAULT_HINT_POLICY_BY_TASK_TYPE: DEFAULT_HINT_POLICY_BY_TASK_TYPE,
    resolveHintPolicy: resolveHintPolicy,
    validateHintPolicyOverride: validateHintPolicyOverride,
    __getCurrentShellStateForTests: function () { return currentShellState; },
    __rerenderForTests: rerender,
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }

  if (typeof window !== "undefined") {
    window.LessonSessionShell = api;
  }
})();
