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
      primaryText: extracted.primaryText || base.primaryText,
      secondaryText: extracted.secondaryText || base.secondaryText,
      helperText: base.helperText,
      microHint: base.microHint,
      actionLabel: base.actionLabel,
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
      actionLabel: mapped.actionLabel,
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

  function renderStepView(container, viewModel, options) {
    var root = el("div", "lesson-session");
    root.setAttribute("data-lesson-id", viewModel.lessonId || "");
    root.setAttribute("data-visual-type", viewModel.visualType || "");

    /* 顶部进度条 */
    var topbar = el("div", "lesson-session__topbar");
    var backBtn = el("button", "lesson-session__back", "返回");
    backBtn.type = "button";
    backBtn.setAttribute("aria-label", "返回");
    var canExitLesson = options && typeof options.onExit === "function";
    if (!viewModel.canGoBack && !canExitLesson) {
      backBtn.classList.add("lesson-session__back--disabled");
    }
    var courseTitle = el("span", "lesson-session__course-title", viewModel.lessonTitle || "课程");
    var stepCount = el("span", "lesson-session__step-count",
      (viewModel.currentStepIndex + 1) + "/" + viewModel.totalSteps);
    var progress = el("div", "lesson-session__progress");
    var progressFill = el("div", "lesson-session__progress-fill");
    progressFill.style.width = viewModel.progressPercent + "%";
    progress.appendChild(progressFill);
    topbar.appendChild(backBtn);
    topbar.appendChild(courseTitle);
    topbar.appendChild(stepCount);
    topbar.appendChild(progress);
    root.appendChild(topbar);

    /* 中间任务卡 */
    var body = el("div", "lesson-session__body");
    var card = el("div", "lesson-session__card");

    if (viewModel.taskLabel) {
      card.appendChild(el("span", "lesson-session__task-label", viewModel.taskLabel));
    }
    card.appendChild(el("h2", "lesson-session__step-title", viewModel.stepTitle));
    if (viewModel.stepSubtitle) {
      card.appendChild(el("p", "lesson-session__step-subtitle", viewModel.stepSubtitle));
    }
    renderChips(card, viewModel.chips);
    if (viewModel.primaryText) {
      card.appendChild(el("div", "lesson-session__primary-text", viewModel.primaryText));
    }
    if (viewModel.secondaryText) {
      card.appendChild(el("div", "lesson-session__secondary-text", viewModel.secondaryText));
    }
    renderPlaceholderAction(card, viewModel.placeholderAction, viewModel.stepType, viewModel.currentStepIndex);
    if (viewModel.helperText) {
      card.appendChild(el("div", "lesson-session__helper", viewModel.helperText));
    }
    if (viewModel.microHint) {
      card.appendChild(el("div", "lesson-session__micro-hint", viewModel.microHint));
    }
    /* feedback_review 显示 mock speech summary */
    if (viewModel.stepType === "feedback_review" && currentShellState && currentShellState.speechMockState) {
      renderSpeechSummary(card, currentShellState.speechMockState);
    }
    body.appendChild(card);
    root.appendChild(body);

    /* 底部主按钮 */
    var actions = el("div", "lesson-session__actions");
    if (viewModel.canGoBack) {
      var secondaryBtn = el("button", "lesson-session__secondary-button", "上一步");
      secondaryBtn.type = "button";
      actions.appendChild(secondaryBtn);
      secondaryBtn.addEventListener("click", function () {
        if (!currentShellState) return;
        var runner = getRunnerModule();
        if (!runner) return;
        currentShellState.runnerState = runner.goToPreviousStep(
          currentShellState.lesson,
          currentShellState.runnerState
        );
        rerender();
      });
    }
    var primaryBtn = el("button", "lesson-session__primary-button", viewModel.actionLabel);
    primaryBtn.type = "button";
    actions.appendChild(primaryBtn);
    root.appendChild(actions);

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
      currentShellState.runnerState = runner.completeCurrentStep(
        currentShellState.lesson,
        currentShellState.runnerState
      );
      if (isLast) {
        /* 调用 Lesson Completion Pipeline 生成完成结果 */
        var pipeline = getPipelineModule();
        if (pipeline && typeof pipeline.runLessonCompletionPipeline === "function") {
          try {
            currentShellState.completionResult = pipeline.runLessonCompletionPipeline({
              runtime: (currentOptions && currentOptions.runtime) || null,
              lesson: currentShellState.lesson,
              runnerState: currentShellState.runnerState,
              userId: (currentOptions && currentOptions.userId) || "mock-user",
            });
          } catch (e) {
            currentShellState.completionResult = null;
          }
        }
        currentShellState.completed = true;
        rerender();
        return;
      }
      currentShellState.runnerState = runner.goToNextStep(
        currentShellState.lesson,
        currentShellState.runnerState
      );
      rerender();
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
    var xpDelta = summary ? summary.xpDelta : 10;
    var recordStatus = (result && result.userDataResult && result.userDataResult.status) || "mock_recorded";
    var growthStatus = (result && result.growthResult && result.growthResult.status) || "mock_growth_event_created";

    var body = el("div", "lesson-session__body");
    var card = el("div", "lesson-session__card lesson-session__completed");

    var icon = el("div", "lesson-session__completed-icon", "✓");
    card.appendChild(icon);
    card.appendChild(el("h2", "lesson-session__completed-title", COMPLETED_VIEW.stepTitle));
    if (lessonTitle) {
      card.appendChild(el("p", "lesson-session__step-subtitle", lessonTitle));
    }

    /* 完成结果摘要 */
    var summaryDiv = el("div", "lesson-session__completion-summary");

    var row1 = el("div", "lesson-session__completion-row");
    row1.appendChild(el("span", "lesson-session__completion-label", "学习动作"));
    row1.appendChild(el("span", "lesson-session__completion-value", completedStepCount + "/" + totalStepCount));
    summaryDiv.appendChild(row1);

    var row2 = el("div", "lesson-session__completion-row");
    row2.appendChild(el("span", "lesson-session__completion-label", "本次 XP"));
    var xpSpan = el("span", "lesson-session__completion-value lesson-session__completion-xp", "+" + xpDelta);
    row2.appendChild(xpSpan);
    summaryDiv.appendChild(row2);

    var row3 = el("div", "lesson-session__completion-row");
    row3.appendChild(el("span", "lesson-session__completion-label", "完成记录"));
    var recordSpan = el("span", "lesson-session__completion-value lesson-session__completion-record", "已写入 mock memory");
    row3.appendChild(recordSpan);
    summaryDiv.appendChild(row3);

    card.appendChild(summaryDiv);

    /* 完成页显示 mock speech summary */
    if (currentShellState && currentShellState.speechMockState) {
      renderSpeechSummary(card, currentShellState.speechMockState);
    }

    card.appendChild(el("div", "lesson-session__completed-text", "你已经完成 " + completedStepCount + "/" + totalStepCount + " 个学习动作"));
    card.appendChild(el("div", "lesson-session__completion-next", "真实进度保存将在后续接入"));
    card.appendChild(el("div", "lesson-session__completed-note", COMPLETED_VIEW.noteText));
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
      lesson = findLessonById(courseContent, lessonId);
    }
    if (!lesson) {
      throw new Error("Lesson Session Shell: lesson not found");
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
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }

  if (typeof window !== "undefined") {
    window.LessonSessionShell = api;
  }
})();
