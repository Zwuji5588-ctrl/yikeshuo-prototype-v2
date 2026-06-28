(function () {
  "use strict";

  var LESSON_SESSION_SHELL_VERSION = "1.0.0";

  /* ── stepType → 展示内容映射 ──
   * 纯静态占位，不访问麦克风 / 音频 / 网络
   */
  var STEP_SHELL_MAP = {
    scene_intro: {
      stepTitle: "进入场景",
      stepSubtitle: "先看看今天要学的场景",
      primaryText: "",
      secondaryText: "",
      helperText: "放松，看一下场景说明就好",
      actionLabel: "开始",
    },
    listening_input: {
      stepTitle: "先听一句",
      stepSubtitle: "先听懂这句话",
      primaryText: "",
      secondaryText: "播放标准音（占位）",
      helperText: "这里只显示占位，不会播放真实音频",
      actionLabel: "我听懂了",
    },
    key_breakdown: {
      stepTitle: "重点表达",
      stepSubtitle: "拆解核心表达",
      primaryText: "",
      secondaryText: "",
      helperText: "看一下中文意思和使用场景",
      actionLabel: "继续",
    },
    imitation: {
      stepTitle: "跟读模仿",
      stepSubtitle: "跟着读一遍",
      primaryText: "",
      secondaryText: "录音占位",
      helperText: "这里只显示占位，不会访问麦克风",
      actionLabel: "我说完了",
    },
    substitution: {
      stepTitle: "换一种说法",
      stepSubtitle: "试试替换表达",
      primaryText: "",
      secondaryText: "",
      helperText: "静态展示，不需要输入",
      actionLabel: "继续",
    },
    speaking_output: {
      stepTitle: "自己说出来",
      stepSubtitle: "开口输出",
      primaryText: "",
      secondaryText: "开口输出占位",
      helperText: "这里只显示占位，不会访问麦克风",
      actionLabel: "完成表达",
    },
    feedback_review: {
      stepTitle: "本节复盘",
      stepSubtitle: "回顾一下",
      primaryText: "完成占位反馈",
      secondaryText: "",
      helperText: "本节复盘只做展示，不写入任何状态",
      actionLabel: "完成",
    },
  };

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
      primaryText: extracted.primaryText || base.primaryText,
      secondaryText: extracted.secondaryText || base.secondaryText,
      helperText: base.helperText,
      actionLabel: base.actionLabel,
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
        primaryText: "",
        secondaryText: "",
        helperText: "",
        actionLabel: "继续",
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
      primaryText: mapped.primaryText,
      secondaryText: mapped.secondaryText,
      helperText: mapped.helperText,
      actionLabel: mapped.actionLabel,
      canGoBack: !snapshot.isFirstStep,
      isLastStep: snapshot.isLastStep,
      progressPercent: progress.progressPercent,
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

  function renderViewModel(container, viewModel, shellState, options) {
    clearContainer(container);

    var root = el("div", "lesson-session");
    root.setAttribute("data-lesson-id", viewModel.lessonId || "");

    /* 顶部进度条 */
    var topbar = el("div", "lesson-session__topbar");
    var backBtn = el("button", "lesson-session__back", "返回");
    backBtn.type = "button";
    backBtn.setAttribute("aria-label", "返回");
    if (!viewModel.canGoBack) {
      backBtn.classList.add("lesson-session__back--disabled");
    }
    var stepCount = el("span", "lesson-session__step-count",
      (viewModel.currentStepIndex + 1) + "/" + viewModel.totalSteps);
    var progress = el("div", "lesson-session__progress");
    var progressFill = el("div", "lesson-session__progress-fill");
    progressFill.style.width = viewModel.progressPercent + "%";
    progress.appendChild(progressFill);
    topbar.appendChild(backBtn);
    topbar.appendChild(stepCount);
    topbar.appendChild(progress);
    root.appendChild(topbar);

    /* 中间任务卡 */
    var body = el("div", "lesson-session__body");
    var card = el("div", "lesson-session__card");

    card.appendChild(el("h2", "lesson-session__step-title", viewModel.stepTitle));
    if (viewModel.stepSubtitle) {
      card.appendChild(el("p", "lesson-session__step-subtitle", viewModel.stepSubtitle));
    }
    if (viewModel.primaryText) {
      card.appendChild(el("div", "lesson-session__primary-text", viewModel.primaryText));
    }
    if (viewModel.secondaryText) {
      card.appendChild(el("div", "lesson-session__secondary-text", viewModel.secondaryText));
    }
    if (viewModel.helperText) {
      card.appendChild(el("div", "lesson-session__helper", viewModel.helperText));
    }
    body.appendChild(card);
    root.appendChild(body);

    /* 底部主按钮 */
    var actions = el("div", "lesson-session__actions");
    var primaryBtn = el("button", "lesson-session__primary-button", viewModel.actionLabel);
    primaryBtn.type = "button";
    actions.appendChild(primaryBtn);
    root.appendChild(actions);

    container.appendChild(root);

    /* 事件绑定 */
    var runner = getRunnerModule();
    backBtn.addEventListener("click", function () {
      if (!currentShellState || !runner) return;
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
        if (typeof options.onComplete === "function") {
          options.onComplete();
        }
        return;
      }
      currentShellState.runnerState = runner.goToNextStep(
        currentShellState.lesson,
        currentShellState.runnerState
      );
      rerender();
    });
  }

  function rerender() {
    if (!currentContainer || !currentShellState) return;
    var vm = getLessonSessionStepViewModel({
      lesson: currentShellState.lesson,
      runnerState: currentShellState.runnerState,
    });
    renderViewModel(currentContainer, vm, currentShellState, currentOptions || {});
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
    renderViewModel(container, vm, currentShellState, opts);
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
