(function () {
  "use strict";

  var LESSON_SESSION_SHELL_VERSION = "1.4.0";

  /* ── stepType → 展示内容映射（UX Polish v1） ──
   * 纯静态占位，不访问麦克风 / 音频 / 网络
   */
  var STEP_SHELL_MAP = {
    scene_intro: {
      stepTitle: "今天学会一句真实表达",
      stepSubtitle: "先进入场景，知道什么时候用这句话",
      taskLabel: "场景",
      microHint: "不用背，先理解这句话在什么场景出现。",
      primaryText: "",
      secondaryText: "",
      helperText: "放松，看一下场景说明就好",
      actionLabel: "进入学习",
      secondaryActionLabel: "",
      visualType: "scene",
      chips: ["今日表达"],
      placeholderAction: "",
    },
    listening_input: {
      stepTitle: "先听懂这一句",
      stepSubtitle: "像真实对话一样，先听一遍完整表达",
      taskLabel: "听懂",
      microHint: "这一版只展示标准音占位，不播放真实音频。",
      primaryText: "",
      secondaryText: "",
      helperText: "先听懂意思，不急着说",
      actionLabel: "我听懂了",
      secondaryActionLabel: "",
      visualType: "listening",
      chips: ["标准音占位"],
      placeholderAction: "播放标准音占位",
    },
    key_breakdown: {
      stepTitle: "抓住关键表达",
      stepSubtitle: "只看最重要的一点，不讲复杂语法",
      taskLabel: "理解",
      microHint: "今天先记住这一种说法就够了。",
      primaryText: "",
      secondaryText: "",
      helperText: "看一下中文意思和使用场景",
      actionLabel: "继续练",
      secondaryActionLabel: "",
      visualType: "breakdown",
      chips: ["核心表达"],
      placeholderAction: "",
    },
    imitation: {
      stepTitle: "跟着模仿一遍",
      stepSubtitle: "先模仿语气和节奏，不追求完美",
      taskLabel: "跟读",
      microHint: "这里是录音占位，不会打开麦克风。",
      primaryText: "",
      secondaryText: "",
      helperText: "大胆跟读，发音不准也没关系",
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
      microHint: "会替换，才是真的会用。",
      primaryText: "",
      secondaryText: "",
      helperText: "静态展示，不需要输入",
      actionLabel: "继续",
      secondaryActionLabel: "",
      visualType: "substitution",
      chips: ["替换表达"],
      placeholderAction: "",
    },
    speaking_output: {
      stepTitle: "现在自己说出来",
      stepSubtitle: "看中文/场景提示，自己组织英文",
      taskLabel: "输出",
      microHint: "先敢说出来，再慢慢说准确。",
      primaryText: "",
      secondaryText: "",
      helperText: "说错也没关系，先开口",
      actionLabel: "完成表达",
      secondaryActionLabel: "",
      visualType: "speaking",
      chips: ["开口输出占位"],
      placeholderAction: "开口输出占位",
    },
    feedback_review: {
      stepTitle: "本节复盘",
      stepSubtitle: "你已经完成了一次完整表达练习",
      taskLabel: "复盘",
      microHint: "完成后会生成 mock 完成记录和 mock 成长事件。",
      primaryText: "完成占位反馈",
      secondaryText: "",
      helperText: "本节复盘只做展示，不写入任何状态",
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
    stepSubtitle: "你已经走完一次完整的听懂 → 模仿 → 输出流程",
    noteText: "真实进度保存将在后续 Pipeline 接入",
    actionLabel: "回到首页",
    visualType: "completed",
  };

  var SINGLE_ACTION_STEP_COPY = {
    scene_intro: {
      stepTitle: "在咖啡店开口",
      stepSubtitle: "在咖啡店开口",
      taskLabel: "",
      primaryText: "在咖啡店开口",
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
      stepTitle: "听懂这一句",
      stepSubtitle: "听懂这一句",
      taskLabel: "",
      primaryText: "听懂这一句",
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
      placeholderAction: "播放标准音",
    },
    key_breakdown: {
      stepTitle: "看懂这一句",
      stepSubtitle: "看懂这一句",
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
      stepTitle: "跟着说",
      stepSubtitle: "跟着说",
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
        { text: "张同学", translation: "你的名字", suffix: "." },
      ],
      actionLabel: "换我试试",
      feedbackLabel: "换得很好",
      visualType: "substitution",
      chips: [],
      placeholderAction: "",
    },
    speaking_output: {
      stepTitle: "完整说出来",
      stepSubtitle: "完整说出来",
      taskLabel: "",
      primaryText: "完整说出来",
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
      placeholderAction: "开口说话",
    },
    feedback_review: {
      stepTitle: "本课完成",
      stepSubtitle: "本课完成",
      taskLabel: "",
      primaryText: "本课完成",
      secondaryText: "你已经会介绍自己了。",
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
    stepSubtitle: "你已经会介绍自己了。",
    noteText: "完成记录已生成",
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

  /* 从 step.content 提取展示文本（只读，不改 Course Content 结构） */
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
      completionResult: null,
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
    return {
      lessonId: lesson && lesson.lessonId ? lesson.lessonId : null,
      lessonTitle: lesson && lesson.title ? lesson.title : "",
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
      visualType: mapped.visualType,
      chips: mapped.chips,
      placeholderAction: mapped.placeholderAction,
    };
  }

  /* ── 渲染 ──
   * 纯 DOM 操作，不访问本地存储 / 网络 / 麦克风
   */
  var currentContainer = null;
  var currentShellState = null;
  var currentOptions = null;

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
    button.addEventListener("click", function () {
      var active = !button.classList.contains("active");
      button.classList.toggle("active", active);
      button.setAttribute("aria-pressed", active ? "true" : "false");
    });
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
      token.setAttribute("aria-label", part.text + "，点击查看中文");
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

    /* 检查是否已有 mock 结果 */
    var speechMock = getSpeechMockModule();
    var existingResult = null;
    if (speechMock && currentShellState && currentShellState.speechMockState && stepType) {
      existingResult = speechMock.getSpeechMockResultForStep({
        state: currentShellState.speechMockState,
        stepType: stepType,
      });
    }

    if (existingResult) {
      /* 已有 mock 结果，显示结果 */
      renderSpeechMockResult(wrap, existingResult);
    } else if (stepType === "listening_input" || stepType === "imitation" || stepType === "speaking_output") {
      /* 可交互 mock 按钮 */
      var mockBtn = el("button", "lesson-session__speech-mock-button", placeholderAction);
      mockBtn.type = "button";
      mockBtn.setAttribute("data-speech-mock", stepType);
      wrap.appendChild(mockBtn);
      mockBtn.addEventListener("click", function () {
        handleSpeechMockClick(stepType, stepIndex);
      });
    } else {
      /* 静态占位 */
      var mockControl = el("div", "lesson-session__mock-control", placeholderAction);
      wrap.appendChild(mockControl);
    }

    container.appendChild(wrap);
  }

  function renderSpeechMockResult(container, result) {
    var statusDiv = el("div", "lesson-session__speech-mock-status");
    statusDiv.appendChild(el("span", "lesson-session__speech-mock-label", result.label));
    if (typeof result.score === "number") {
      statusDiv.appendChild(el("span", "lesson-session__speech-mock-score", result.score + " 分"));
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
    row1.appendChild(el("span", "lesson-session__completion-label", "标准音"));
    row1.appendChild(el("span", "lesson-session__speech-mock-label", summary.playbackCompleted ? "已完成" : "未完成"));
    wrap.appendChild(row1);

    var row2 = el("div", "lesson-session__speech-summary-row");
    row2.appendChild(el("span", "lesson-session__completion-label", "跟读"));
    row2.appendChild(el("span", "lesson-session__speech-mock-label", summary.imitationCompleted ? "已完成" : "未完成"));
    wrap.appendChild(row2);

    var row3 = el("div", "lesson-session__speech-summary-row");
    row3.appendChild(el("span", "lesson-session__completion-label", "开口输出"));
    row3.appendChild(el("span", "lesson-session__speech-mock-label", summary.speakingCompleted ? "已完成" : "未完成"));
    wrap.appendChild(row3);

    if (summary.completedCount > 0 && summary.averageScore > 0) {
      var row4 = el("div", "lesson-session__speech-summary-row");
      row4.appendChild(el("span", "lesson-session__completion-label", "平均分"));
      row4.appendChild(el("span", "lesson-session__speech-summary-score", summary.averageScore + " 分"));
      wrap.appendChild(row4);
    }

    wrap.appendChild(el("div", "lesson-session__speech-summary-note", summary.suggestion));
    container.appendChild(wrap);
  }


  function createMicroTaskLessonState(lesson) {
    return {
      currentTaskIndex: 0,
      completedTaskIds: [],
      startedTaskIds: [],
      taskProgress: {},
      speechCompletedTaskIds: [],
      selectedOptionByTask: {},
      feedback: "",
      /* 课程学习页上一步、历史回顾与重练证据 v1
       * interactionMode: first_learning | history_review | history_retry | history_retry_completed
       * reviewTaskIndex: 回顾/重练时展示的任务下标（不改 currentTaskIndex）
       * resumeTaskIndex / resumeTaskId / resumeSnapshot: 进入回顾时保存的当前任务快照
       * retryStateByTask: 每个任务的重练状态（retryCycleId/retryOrdinalInCycle/retryCountTotal/originAttemptId/firstAttemptResult/lastAttemptResult）
       */
      interactionMode: "first_learning",
      reviewTaskIndex: null,
      resumeTaskIndex: null,
      resumeTaskId: null,
      resumeSnapshot: null,
      retryStateByTask: {}
    };
  }

  function readMicroTaskLessonDraft(lesson) {
    if (typeof window === "undefined" || !window.LearningState || !lesson || !lesson.lessonId) return null;
    if (typeof window.LearningState["getLessonSessionDraft"] !== "function") return null;
    try {
      var parsed = window.LearningState["getLessonSessionDraft"](lesson.lessonId);
      if (!parsed || parsed.lessonId !== lesson.lessonId) return null;
      if (!Number.isInteger(parsed.currentTaskIndex) || parsed.currentTaskIndex < 0 || parsed.currentTaskIndex >= lesson.microTasks.length) return null;
      return Object.assign(createMicroTaskLessonState(lesson), parsed, { feedback: "" });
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
        completedTaskIds: state.completedTaskIds || [],
        startedTaskIds: state.startedTaskIds || [],
        taskProgress: taskProgress,
        speechCompletedTaskIds: state.speechCompletedTaskIds || [],
        selectedOptionByTask: state.selectedOptionByTask || {},
        interactionMode: state.interactionMode || "first_learning",
        reviewTaskIndex: state.reviewTaskIndex,
        resumeTaskIndex: state.resumeTaskIndex,
        resumeTaskId: state.resumeTaskId,
        resumeSnapshot: state.resumeSnapshot,
        retryStateByTask: state.retryStateByTask || {}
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

  function getMicroTaskViewModel(lesson, state) {
    var total = lesson && Array.isArray(lesson.microTasks) ? lesson.microTasks.length : 0;
    var interactionMode = state.interactionMode || "first_learning";
    var inReviewMode = interactionMode === "history_review" || interactionMode === "history_retry" || interactionMode === "history_retry_completed";
    var effectiveIndex = state.currentTaskIndex;
    if (inReviewMode && Number.isInteger(state.reviewTaskIndex)) {
      effectiveIndex = state.reviewTaskIndex;
    }
    var task = lesson && Array.isArray(lesson.microTasks) ? lesson.microTasks[effectiveIndex] : null;
    return task ? {
      lessonId: lesson.lessonId,
      lessonTitle: lesson.title,
      task: task,
      currentTaskIndex: state.currentTaskIndex,
      effectiveTaskIndex: effectiveIndex,
      totalTasks: total,
      progressPercent: total ? Math.round((state.currentTaskIndex / total) * 100) : 0,
      canGoBack: state.currentTaskIndex > 0,
      feedback: state.feedback || "",
      evidence: getMicroTaskEvidence(lesson, state),
      interactionMode: interactionMode,
      reviewTaskIndex: Number.isInteger(state.reviewTaskIndex) ? state.reviewTaskIndex : null,
      isReadOnly: interactionMode === "history_review"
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
    currentShellState.runnerState = completeLegacyRunnerForPipeline(currentShellState.lesson);
    if (pipeline && typeof pipeline.runLessonCompletionPipeline === "function") {
      try {
        currentShellState.completionResult = pipeline.runLessonCompletionPipeline({
          runtime: (currentOptions && currentOptions.runtime) || null,
          lesson: currentShellState.lesson,
          runnerState: currentShellState.runnerState,
          userId: (currentOptions && currentOptions.userId) || "lesson-user"
        });
      } catch (e) {
        currentShellState.completionResult = null;
      }
    }
    currentShellState.completed = true;
    recordEvidenceEvent("lesson_completed", {
      lessonId: currentShellState.lessonId,
      learningObjective: currentShellState.lesson && currentShellState.lesson.goal || null,
      result: {
        completedTaskCount: currentShellState.microTaskState && currentShellState.microTaskState.completedTaskIds ? currentShellState.microTaskState.completedTaskIds.length : 0,
        totalTaskCount: currentShellState.lesson && currentShellState.lesson.microTasks ? currentShellState.lesson.microTasks.length : 0
      }
    });
    try {
      if (typeof window !== "undefined" && typeof window.CustomEvent === "function") {
        window.dispatchEvent(new CustomEvent("yikeshuo:lesson-completed", {
          detail: { completionResult: currentShellState.completionResult, speechSummary: getMicroTaskEvidence(currentShellState.lesson, currentShellState.microTaskState) }
        }));
      }
    } catch (e) {}
    clearMicroTaskLessonDraft(currentShellState.lessonId);
    /* 渲染完成总结视图（不直接调用 onComplete，让 MutationObserver 检测并增强后再由用户点击触发 onComplete） */
    rerender();
  }

  function advanceMicroTask(options) {
    var lesson = currentShellState.lesson;
    var state = currentShellState.microTaskState;
    var task = getCurrentMicroTask(lesson, state);
    if (!task) return;
    if (state.completedTaskIds.indexOf(task.id) < 0) state.completedTaskIds.push(task.id);
    recordEvidenceEvent("task_completed", {
      taskId: task.id,
      taskType: task.type,
      internalLearningPhase: task.internalLearningPhase,
      learningObjective: task.learningObjective,
      targetText: task.targetText
    });
    if (task.type === "substitution") {
      recordEvidenceEvent("substitution_completed", {
        taskId: task.id,
        taskType: task.type,
        internalLearningPhase: task.internalLearningPhase,
        learningObjective: task.learningObjective,
        targetText: task.targetText,
        result: { selectedOption: state.selectedOptionByTask[task.id], displayedSentence: state.taskProgress[task.id] && state.taskProgress[task.id].displayedSentence }
      });
    } else if (task.type === "scenario_output") {
      recordEvidenceEvent("scenario_completed", {
        taskId: task.id,
        taskType: task.type,
        internalLearningPhase: task.internalLearningPhase,
        learningObjective: task.learningObjective,
        targetText: task.targetText,
        result: { selectedOption: state.selectedOptionByTask[task.id], displayedSentence: state.taskProgress[task.id] && state.taskProgress[task.id].displayedSentence }
      });
    } else if (task.type === "politeness_choice") {
      recordEvidenceEvent("politeness_choice_completed", {
        taskId: task.id,
        taskType: task.type,
        internalLearningPhase: task.internalLearningPhase,
        learningObjective: task.learningObjective,
        targetText: task.targetText,
        result: { selected: state.selectedOptionByTask[task.id], correct: task.correctAnswer }
      });
    }
    state.feedback = "";
    if (state.currentTaskIndex >= lesson.microTasks.length - 1) {
      finishMicroTaskLesson(options);
      return;
    }
    state.currentTaskIndex += 1;
    saveMicroTaskLessonDraft(lesson, state);
    recordCurrentTaskStarted(lesson, state);
    rerender();
  }

  /* ── 课程学习页上一步、历史回顾与重练证据 v1
   * 回顾 / 重练状态转换：所有快照复用 LearningState 正式 draft，
   * 不引入独立 retry store，不写随机 lessonSessionId。
   * 重练证据统一通过 recordEvidenceEvent → recordLearningEvidenceEvent 写入。
   */
  function enterHistoryReview() {
    if (!currentShellState || !currentShellState.microTaskState) return;
    var state = currentShellState.microTaskState;
    if (state.currentTaskIndex <= 0) return;
    if (state.interactionMode === "history_review" || state.interactionMode === "history_retry") return;
    state.resumeTaskIndex = state.currentTaskIndex;
    var currentTask = getCurrentMicroTask(currentShellState.lesson, state);
    state.resumeTaskId = currentTask ? currentTask.id : null;
    state.resumeSnapshot = {
      taskProgress: JSON.parse(JSON.stringify(state.taskProgress || {})),
      feedback: state.feedback || "",
      selectedOptionByTask: JSON.parse(JSON.stringify(state.selectedOptionByTask || {})),
      speechCompletedTaskIds: (state.speechCompletedTaskIds || []).slice()
    };
    state.reviewTaskIndex = state.currentTaskIndex - 1;
    state.interactionMode = "history_review";
    state.feedback = "";
    saveMicroTaskLessonDraft(currentShellState.lesson, state);
    rerender();
  }

  function returnToCurrentTask() {
    if (!currentShellState || !currentShellState.microTaskState) return;
    var state = currentShellState.microTaskState;
    if (state.resumeSnapshot) {
      state.taskProgress = JSON.parse(JSON.stringify(state.resumeSnapshot.taskProgress || {}));
      state.feedback = state.resumeSnapshot.feedback || "";
      state.selectedOptionByTask = JSON.parse(JSON.stringify(state.resumeSnapshot.selectedOptionByTask || {}));
      state.speechCompletedTaskIds = (state.resumeSnapshot.speechCompletedTaskIds || []).slice();
    }
    state.resumeTaskIndex = null;
    state.resumeTaskId = null;
    state.resumeSnapshot = null;
    state.reviewTaskIndex = null;
    state.interactionMode = "first_learning";
    saveMicroTaskLessonDraft(currentShellState.lesson, state);
    rerender();
  }

  function enterHistoryRetry() {
    if (!currentShellState || !currentShellState.microTaskState) return;
    var state = currentShellState.microTaskState;
    if (!Number.isInteger(state.reviewTaskIndex)) return;
    var task = currentShellState.lesson.microTasks[state.reviewTaskIndex];
    if (!task) return;
    if (!state.retryStateByTask) state.retryStateByTask = {};
    if (!state.retryStateByTask[task.id]) {
      state.retryStateByTask[task.id] = {
        retryCycleId: "rc-" + Date.now() + "-" + Math.random().toString(36).slice(2, 8),
        retryOrdinalInCycle: 0,
        retryCountTotal: 0,
        originAttemptId: "att-" + Date.now() + "-" + Math.random().toString(36).slice(2, 8),
        firstAttemptResult: null,
        lastAttemptResult: null
      };
    }
    state.interactionMode = "history_retry";
    state.feedback = "";
    saveMicroTaskLessonDraft(currentShellState.lesson, state);
    rerender();
  }

  function exitHistoryRetry() {
    if (!currentShellState || !currentShellState.microTaskState) return;
    var state = currentShellState.microTaskState;
    state.interactionMode = "history_review";
    state.feedback = "";
    saveMicroTaskLessonDraft(currentShellState.lesson, state);
    rerender();
  }

  function submitRetryAttempt() {
    if (!currentShellState || !currentShellState.microTaskState) return;
    var state = currentShellState.microTaskState;
    if (state.interactionMode !== "history_retry") return;
    if (!Number.isInteger(state.reviewTaskIndex)) return;
    var task = currentShellState.lesson.microTasks[state.reviewTaskIndex];
    if (!task) return;
    if (!state.retryStateByTask || !state.retryStateByTask[task.id]) return;
    var rs = state.retryStateByTask[task.id];
    /* 重复回调不重复写 evidence：一旦本周期已提交则进入 completed 状态 */
    if (rs.submittedThisCycle) {
      state.interactionMode = "history_retry_completed";
      saveMicroTaskLessonDraft(currentShellState.lesson, state);
      rerender();
      return;
    }
    rs.retryOrdinalInCycle = (rs.retryOrdinalInCycle || 0) + 1;
    rs.retryCountTotal = (rs.retryCountTotal || 0) + 1;
    var weight = Math.max(0.125, Math.pow(0.5, rs.retryOrdinalInCycle));
    var attemptResult = { score: 1, isCorrect: true, submittedAt: new Date().toISOString() };
    if (!rs.firstAttemptResult) rs.firstAttemptResult = attemptResult;
    rs.lastAttemptResult = attemptResult;
    rs.submittedThisCycle = true;
    recordEvidenceEvent("task_retry_submitted", {
      taskId: task.id,
      taskType: task.type,
      targetText: task.targetText,
      internalLearningPhase: task.internalLearningPhase,
      learningObjective: task.learningObjective,
      attemptKind: "retry",
      retryCycleId: rs.retryCycleId,
      retryOrdinalInCycle: rs.retryOrdinalInCycle,
      retryCountTotal: rs.retryCountTotal,
      originAttemptId: rs.originAttemptId,
      evidenceWeight: weight,
      affectsCourseProgress: false,
      affectsCourseReward: false,
      result: attemptResult,
      metadata: {
        attemptKind: "retry",
        retryCycleId: rs.retryCycleId,
        retryOrdinalInCycle: rs.retryOrdinalInCycle,
        retryCountTotal: rs.retryCountTotal,
        originAttemptId: rs.originAttemptId,
        evidenceWeight: weight,
        affectsCourseProgress: false,
        affectsCourseReward: false
      }
    });
    state.interactionMode = "history_retry_completed";
    saveMicroTaskLessonDraft(currentShellState.lesson, state);
    rerender();
  }

  function returnFromRetryCompleted() {
    if (!currentShellState || !currentShellState.microTaskState) return;
    var state = currentShellState.microTaskState;
    if (state.interactionMode !== "history_retry_completed") return;
    if (Number.isInteger(state.reviewTaskIndex)) {
      var task = currentShellState.lesson.microTasks[state.reviewTaskIndex];
      if (task && state.retryStateByTask && state.retryStateByTask[task.id]) {
        state.retryStateByTask[task.id].submittedThisCycle = false;
      }
    }
    state.interactionMode = "history_review";
    state.feedback = "";
    saveMicroTaskLessonDraft(currentShellState.lesson, state);
    rerender();
  }

  function renderMicroTaskOptions(card, task, state, onReady) {
    var options = Array.isArray(task.options) ? task.options : [];
    if (!options.length) return;
    var wrap = el("div", "lesson-session__micro-options");
    options.forEach(function (option) {
      var value = typeof option === "string" ? option : option.targetText;
      var label = typeof option === "string" ? option : option.label;
      var button = el("button", "lesson-session__micro-option", label);
      button.type = "button";
      if (state.selectedOptionByTask[task.id] === value) button.classList.add("active");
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
    var progress = state.taskProgress[task.id] || { roundIndex: 0, correctRounds: 0, ready: false };
    state.taskProgress[task.id] = progress;
    var round = task.rounds[progress.roundIndex] || task.rounds[task.rounds.length - 1];
    card.appendChild(el("div", "lesson-session__round-label", "听辨 " + (progress.roundIndex + 1) + "/" + task.rounds.length));
    var wrap = el("div", "lesson-session__micro-options");
    round.options.forEach(function (option, index) {
      var button = el("button", "lesson-session__micro-option", String.fromCharCode(65 + index) + ". " + option);
      button.type = "button";
      if (progress.selectedCorrect === option) button.classList.add("correct");
      if (progress.advancing) button.disabled = true;
      button.addEventListener("click", function () {
        if (progress.advancing) return;
        if (option !== round.correctAnswer) {
          recordEvidenceEvent("listen_choice_wrong", {
            taskId: task.id,
            taskType: task.type,
            internalLearningPhase: task.internalLearningPhase,
            learningObjective: task.learningObjective,
            targetText: task.targetText,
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
          result: { selected: option, correct: round.correctAnswer, round: progress.roundIndex + 1 }
        });
        progress.selectedCorrect = option;
        progress.advancing = true;
        state.feedback = "很好";
        saveMicroTaskLessonDraft(currentShellState.lesson, state);
        rerender();
        setTimeout(function () {
          progress.correctRounds += 1;
          progress.selectedCorrect = "";
          progress.advancing = false;
          if (progress.correctRounds >= task.rounds.length) {
            progress.ready = true;
            state.feedback = "很好";
            onReady();
          } else {
            progress.roundIndex += 1;
            state.feedback = "";
          }
          saveMicroTaskLessonDraft(currentShellState.lesson, state);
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
    state.taskProgress[task.id] = progress;
    var targetCount = task.tapTargets.length;
    var remainingTargets = task.tapTargets.filter(function (target) { return progress.tapped.indexOf(target.text) < 0; });
    var sentence = el("div", "lesson-session__sentence lesson-session__tap-sentence");
    var source = task.targetText;
    var cursor = 0;
    task.tapTargets.forEach(function (target) {
      var index = source.indexOf(target.text, cursor);
      if (index > cursor) sentence.appendChild(document.createTextNode(source.slice(cursor, index)));
      var token = el("button", "lesson-session__sentence-token", target.text);
      token.type = "button";
      var bubble = el("span", "lesson-session__translation-bubble", target.translation);
      bubble.hidden = true;
      token.appendChild(bubble);
      if (progress.tapped.indexOf(target.text) >= 0) token.classList.add("done");
      token.addEventListener("click", function () {
        if (progress.tapped.indexOf(target.text) < 0) progress.tapped.push(target.text);
        saveMicroTaskLessonDraft(currentShellState.lesson, state);
        bubble.hidden = false;
        token.classList.add("active");
        setTimeout(function () { bubble.hidden = true; token.classList.remove("active"); }, 1100);
        if (progress.tapped.length === task.tapTargets.length) {
          recordEvidenceEvent("tap_understanding_completed", {
            taskId: task.id,
            taskType: task.type,
            internalLearningPhase: task.internalLearningPhase,
            learningObjective: task.learningObjective,
            targetText: task.targetText,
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
      var guidance = nextTarget ? "还差一步：点一下 “" + nextTarget + "”" : "点完高亮词后继续";
      card.appendChild(el("div", "lesson-session__tap-guidance", guidance));
    } else {
      card.appendChild(el("div", "lesson-session__tap-guidance lesson-session__tap-guidance--ready", "都点到了，可以继续"));
    }
  }

  function renderMicroTaskView(container, viewModel, options) {
    var task = viewModel.task;
    var isCompletionSummary = task.type === "completion_summary";
    var state = currentShellState.microTaskState;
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
    fill.style.width = viewModel.progressPercent + "%";
    progress.setAttribute("aria-label", "课程进度 " + (viewModel.currentTaskIndex + 1) + "/" + viewModel.totalTasks);
    progress.appendChild(fill);
    var energy = el("div", "lesson-session__xp ls-energy");
    var energyCount = (viewModel.currentTaskIndex ?? viewModel.currentStepIndex ?? 0) + 1;
    energy.setAttribute("aria-label", "剩余爱心 " + energyCount);
    energy.appendChild(svgIcon(["M12 21s-7.5-4.5-9.7-9.2C.7 8.4 2.6 4.5 6.2 4.5c2 0 3.4 1 4.2 2.1.8-1.1 2.2-2.1 4.2-2.1 3.6 0 5.5 3.9 3.9 7.3C19.5 16.5 12 21 12 21Z"]));
    energy.appendChild(el("span", "lesson-session__energy-count", String(energyCount)));
    topbar.appendChild(closeBtn); topbar.appendChild(progress); topbar.appendChild(energy); root.appendChild(topbar);

    var courseCopy = el("section", "lesson-session__course-copy lesson-copy");
    courseCopy.appendChild(el("h1", "lesson-session__course-title", viewModel.lessonTitle));
    root.appendChild(courseCopy);

    var body = el("section", "lesson-session__body lesson-visual");
    var card = el("div", "lesson-session__card lesson-session__focus ls-card");
    card.appendChild(el("h2", "lesson-session__step-title lesson-session__primary-text", task.prompt));
    if (task.dialogue) task.dialogue.forEach(function (line) { card.appendChild(el("div", "lesson-session__dialogue-line", line)); });
    if (task.targetText && task.type !== "tap_to_understand") card.appendChild(el("div", "lesson-session__micro-target", task.targetText));

    var ready = ["intro", "scene", "listen", "completion_summary"].indexOf(task.type) >= 0;
    var markReady = function () { ready = true; state.taskProgress[task.id] = Object.assign({}, state.taskProgress[task.id], { ready: true }); };
    if (state.taskProgress[task.id] && state.taskProgress[task.id].ready) ready = true;

    if (task.type === "listen_choice") renderListeningChoice(card, task, state, markReady);
    if (task.type === "tap_to_understand") renderTapUnderstanding(card, task, state, markReady);
    if (task.type === "politeness_choice" || task.type === "substitution" || (task.type === "scenario_output" && task.options.length)) {
      renderMicroTaskOptions(card, task, state, function (value) {
        markReady();
        if (task.type !== "politeness_choice") state.taskProgress[task.id].displayedSentence = value;
        saveMicroTaskLessonDraft(currentShellState.lesson, state);
      });
    }
    var displayedSentence = state.taskProgress[task.id] && state.taskProgress[task.id].displayedSentence;
    if (displayedSentence) card.appendChild(el("div", "lesson-session__micro-target lesson-session__selected-sentence", displayedSentence));

    if (isCompletionSummary) {
      var evidence = viewModel.evidence;
      card.appendChild(el("div", "lesson-session__completion-label", "今天掌握："));
      card.appendChild(el("div", "lesson-session__micro-target", task.masteredText));
      card.appendChild(el("div", "lesson-session__completion-label", "你还能说："));
      task.transferTexts.forEach(function (line) { card.appendChild(el("div", "lesson-session__transfer-text", line)); });
      card.appendChild(el("div", "lesson-session__micro-evidence", "开口次数：" + evidence.speechTaskCount + " 次 · 听辨：" + evidence.listeningRounds + " 轮 · 替换：" + evidence.substitutions + " 次 · 场景回答：" + evidence.scenarioOutputs + " 次"));
      card.appendChild(el("div", "lesson-session__micro-hint", task.migrationHint));
    }
    if (state.feedback) card.appendChild(el("div", "lesson-session__micro-feedback", state.feedback));
    body.appendChild(card);
    if (!isCompletionSummary) renderPracticeShellIllustration(body);
    root.appendChild(body);

    var bottom = el("div", "lesson-session__bottom ls-bottom");
    var interactionMode = state.interactionMode || "first_learning";
    var inReviewMode = interactionMode === "history_review";
    var inRetryMode = interactionMode === "history_retry";
    var inRetryCompletedMode = interactionMode === "history_retry_completed";
    var inNormalMode = !inReviewMode && !inRetryMode && !inRetryCompletedMode;
    if (!isCompletionSummary) {
      var helpers = el("section", "lesson-session__helpers ls-actions");

      /* 上一步按钮：普通模式显示"上一步"，重练模式显示"退出重练" */
      var prevLabel = inRetryMode ? "退出重练" : "上一步";
      var prevBtn = createLessonHelperButton("ls-prev", prevLabel, ["M15 18l-6-6 6-6"]);
      prevBtn.type = "button";
      if (inNormalMode && state.currentTaskIndex <= 0) {
        prevBtn.disabled = true;
      }
      if (inReviewMode) {
        prevBtn.disabled = true;
      }
      prevBtn.addEventListener("click", function () {
        if (inRetryMode) {
          exitHistoryRetry();
        } else if (inNormalMode && state.currentTaskIndex > 0) {
          enterHistoryReview();
        }
      });

      var slow = createLessonHelperButton("ls-listen", "慢速", ["M4 12a8 8 0 1 0 16 0 8 8 0 0 0-16 0Z", "M12 8v4l3 2"]);
      var hintLabel = inReviewMode ? "解析" : "提示";
      var hint = createLessonHelperButton("ls-follow", hintLabel, ["M12 3a7 7 0 0 0-4 12.74V18h8v-2.26A7 7 0 0 0 12 3Z", "M9 22h6"]);
      if (task.hintText && inNormalMode) hint.addEventListener("click", function () {
        state.feedback = task.hintText;
        rerender();
        setTimeout(function () { if (currentShellState && currentShellState.microTaskState) { currentShellState.microTaskState.feedback = ""; rerender(); } }, 1800);
      });
      helpers.appendChild(prevBtn); helpers.appendChild(slow); helpers.appendChild(hint); bottom.appendChild(helpers);

      /* history_review 提供独立的"重新练习本步骤"入口 */
      if (inReviewMode) {
        var retryEntry = el("button", "lesson-session__retry-entry ls-retry-step", "重新练习本步骤");
        retryEntry.type = "button";
        retryEntry.setAttribute("aria-label", "重新练习本步骤");
        retryEntry.addEventListener("click", function () {
          enterHistoryRetry();
        });
        bottom.appendChild(retryEntry);
      }
    }
    var actions = el("div", "lesson-session__actions");
    var primaryLabel = task.buttonLabel;
    if (inReviewMode) {
      primaryLabel = "返回当前步骤";
    } else if (inRetryMode) {
      primaryLabel = "提交本步重练";
    } else if (inRetryCompletedMode) {
      primaryLabel = "返回回顾";
    }
    var primary = el("button", "lesson-session__primary-button ls-mic");
    primary.type = "button";
    primary.appendChild(el("span", "", primaryLabel));
    /* 仅普通学习模式遵循 ready/disabled 规则；回顾/重练模式主按钮始终可用 */
    if (inNormalMode) {
      if (!task.requiresSpeechMock && !ready) primary.disabled = true;
      if (task.requiresSpeechMock && task.options.length && !ready) primary.disabled = true;
    }
    actions.appendChild(primary); bottom.appendChild(actions); root.appendChild(bottom); container.appendChild(root);

    closeBtn.addEventListener("click", function () { if (options && typeof options.onExit === "function") options.onExit(); });
    if (inReviewMode) {
      primary.addEventListener("click", function () { returnToCurrentTask(); });
    } else if (inRetryMode) {
      primary.addEventListener("click", function () { submitRetryAttempt(); });
    } else if (inRetryCompletedMode) {
      primary.addEventListener("click", function () { returnFromRetryCompleted(); });
    } else if (task.requiresSpeechMock) {
      var holdStartedAt = 0;
      primary.addEventListener("pointerdown", function (event) { event.preventDefault(); holdStartedAt = Date.now(); primary.textContent = "正在听你说…"; primary.setPointerCapture && primary.setPointerCapture(event.pointerId); });
      primary.addEventListener("pointerup", function (event) {
        event.preventDefault();
        var duration = Date.now() - holdStartedAt;
        if (duration < (task.minimumSpeechDurationMs || 1000)) {
          state.feedback = "差一点，再试一次";
          primary.textContent = task.buttonLabel;
          rerender();
          return;
        }
        if (state.speechCompletedTaskIds.indexOf(task.id) < 0) state.speechCompletedTaskIds.push(task.id);
        recordEvidenceEvent("speech_completed", {
          taskId: task.id,
          taskType: task.type,
          internalLearningPhase: task.internalLearningPhase,
          learningObjective: task.learningObjective,
          targetText: task.targetText,
          result: { durationMs: duration }
        });
        state.feedback = "很好";
        advanceMicroTask(options);
      });
    } else {
      primary.addEventListener("click", function () { if (ready) advanceMicroTask(options); });
    }
  }

  function renderStepView(container, viewModel, options) {
    var root = el("div", "lesson-session lesson-session--practice-shell lesson-shell");
    root.setAttribute("data-lesson-id", viewModel.lessonId || "");
    root.setAttribute("data-visual-type", viewModel.visualType || "");

    /* 顶部进度条 */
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
    progressFill.style.width = viewModel.progressPercent + "%";
    progress.setAttribute("aria-label", "课程进度 " + (viewModel.currentStepIndex + 1) + "/" + viewModel.totalSteps);
    progress.appendChild(progressFill);
    var energy = el("div", "lesson-session__xp ls-energy");
    var energyCount = (viewModel.currentStepIndex ?? viewModel.currentTaskIndex ?? 0) + 1;
    energy.setAttribute("aria-label", "剩余爱心 " + energyCount);
    energy.appendChild(svgIcon(["M12 21s-7.5-4.5-9.7-9.2C.7 8.4 2.6 4.5 6.2 4.5c2 0 3.4 1 4.2 2.1.8-1.1 2.2-2.1 4.2-2.1 3.6 0 5.5 3.9 3.9 7.3C19.5 16.5 12 21 12 21Z"]));
    energy.appendChild(el("span", "lesson-session__energy-count", String(energyCount)));
    topbar.appendChild(backBtn);
    topbar.appendChild(progress);
    topbar.appendChild(energy);
    root.appendChild(topbar);

    var courseCopy = el("section", "lesson-session__course-copy lesson-copy");
    courseCopy.appendChild(el("h1", "lesson-session__course-title", viewModel.lessonTitle || "课程"));
    root.appendChild(courseCopy);

    /* 中间任务卡 */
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

    /* 复用继续练习页的底部辅助入口与主按钮布局。 */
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
          try {
            if (typeof window !== "undefined" && typeof window.CustomEvent === "function") {
              window.dispatchEvent(new CustomEvent("yikeshuo:lesson-completed", {
                detail: { completionResult: currentShellState.completionResult, speechSummary: null },
              }));
            }
          } catch (e) {}
          /* 渲染完成总结视图（不直接调用 onComplete，让 MutationObserver 检测并增强后再由用户点击触发 onComplete） */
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

    var result = (currentShellState && currentShellState.completionResult) || null;
    var summary = (result && result.summary) || null;
    var event = (result && result.event) || null;
    var lessonTitle = event ? event.lessonTitle : (currentShellState && currentShellState.lesson ? currentShellState.lesson.title : "");
    var completedStepCount = summary ? summary.completedStepCount : 7;
    var totalStepCount = event ? event.totalStepCount : 7;
    var body = el("div", "lesson-session__body");
    var card = el("div", "lesson-session__card lesson-session__completed");

    var icon = el("div", "lesson-session__completed-icon", "✓");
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
    var recordSpan = el("span", "lesson-session__completion-value lesson-session__completion-record", "已保存");
    row3.appendChild(recordSpan);
    summaryDiv.appendChild(row3);

    card.appendChild(summaryDiv);

    /* 完成页显示 mock speech summary */
    if (currentShellState && currentShellState.speechMockState) {
      renderSpeechSummary(card, currentShellState.speechMockState);
    }

    body.appendChild(card);
    root.appendChild(body);

    var actions = el("div", "lesson-session__actions");
    var homeBtn = el("button", "lesson-session__primary-button", COMPLETED_VIEW.actionLabel);
    homeBtn.type = "button";
    actions.appendChild(homeBtn);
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
      if (typeof options.onComplete === "function") {
        options.onComplete();
      }
    });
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
    if (Array.isArray(lesson.microTasks) && lesson.microTasks.length) {
      currentContainer = container;
      currentOptions = opts;
      currentShellState = {
        lessonId: lesson.lessonId,
        lesson: lesson,
        runnerState: null,
        microTaskState: readMicroTaskLessonDraft(lesson) || createMicroTaskLessonState(lesson),
        completed: false,
        completionResult: null,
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
    if (currentContainer) {
      clearContainer(currentContainer);
    }
    currentContainer = null;
    currentShellState = null;
    currentOptions = null;
  }

  var api = {
    LESSON_SESSION_SHELL_VERSION: LESSON_SESSION_SHELL_VERSION,
    STEP_SHELL_MAP: STEP_SHELL_MAP,
    COMPLETED_VIEW: COMPLETED_VIEW,
    createLessonSessionShellState: createLessonSessionShellState,
    getLessonSessionStepViewModel: getLessonSessionStepViewModel,
    getLessonSessionProgress: getLessonSessionProgress,
    renderLessonSessionShell: renderLessonSessionShell,
    destroyLessonSessionShell: destroyLessonSessionShell,
    mapStepTypeToShellContent: mapStepTypeToShellContent,
    createMicroTaskLessonState: createMicroTaskLessonState,
    getMicroTaskViewModel: getMicroTaskViewModel,
    getMicroTaskEvidence: getMicroTaskEvidence,
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }

  if (typeof window !== "undefined") {
    window.LessonSessionShell = api;
  }
})();
