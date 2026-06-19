/* ════════════════════════════════════════════════════════════
   学习流程引擎（LessonFlowEngine）
   ──────────────────────────────────────
   这是英语学习 App 的「灵魂」——流程编排。
   管理学习步骤的流转、状态转换、条件判断。

   当前流程：听音输入 → 跟读发音 → 拼写输入 → 综合挑战 → 完成结算

   Flutter 生成时映射为：
   - LessonFlowEngine → State Machine / Bloc
   - steps 数组 → List<LessonStep> 配置
   - onEnter/onLeave → Step Widget 生命周期

   核心设计原则：
   1. 流程定义与 UI 操作分离（引擎只管状态，不管 DOM）
   2. 每个步骤有明确的进入条件和离开动作
   3. 支持前进、后退、跳转（到已解锁步骤）
   4. 流程可配置（未来可扩展不同课程类型）
   ════════════════════════════════════════════════════════════ */

const LessonFlowEngine = (() => {
  /* ── 流程步骤定义 ── */
  const steps = Object.freeze([
    {
      id: LessonStep.LISTEN,
      name: "listen",
      label: "听音输入",
      canSkip: false,
      onEnter: "resetSpeakFlow",
    },
    {
      id: LessonStep.SPEAK,
      name: "speak",
      label: "跟读发音",
      canSkip: false,
      onEnter: "resetSpeakFlow",
      onEnterExtra: "speakIndex=0",
    },
    {
      id: LessonStep.WRITE,
      name: "write",
      label: "拼写输入",
      canSkip: false,
      onEnter: "focusWriteInput",
    },
    {
      id: LessonStep.CHALLENGE,
      name: "challenge",
      label: "综合挑战",
      canSkip: false,
    },
    {
      id: LessonStep.DONE,
      name: "done",
      label: "完成结算",
      canSkip: false,
      onEnter: "revealSummary",
    },
  ]);

  /* ── 内部状态 ── */
  let _currentStep = LessonStep.LISTEN;
  let _maxUnlockedStep = LessonStep.LISTEN;
  let _speakIndex = 0;
  let _step2Complete = false;

  /* ── 订阅者 ── */
  const _listeners = [];

  function _notify() {
    _listeners.forEach(fn => {
      try { fn({ currentStep: _currentStep, speakIndex: _speakIndex }); } catch {}
    });
  }

  /* ── 获取当前步骤对象 ── */
  function getCurrentStep() {
    return steps.find(s => s.id === _currentStep);
  }

  /* ── 获取步骤索引 ── */
  function getStepIndex(stepId) {
    return steps.findIndex(s => s.id === stepId);
  }

  /* ── 是否可以前进到下一步 ── */
  function canAdvance() {
    return _currentStep < LessonStep.DONE;
  }

  /* ── 是否可以跳转到目标步骤 ── */
  function canJumpTo(targetStep) {
    return targetStep <= _maxUnlockedStep + 1 && targetStep <= LessonStep.CHALLENGE;
  }

  /* ── 前进一步 ── */
  function advance() {
    if (!canAdvance()) return false;

    const prevStep = _currentStep;
    _currentStep++;

    /* 解锁新步骤 */
    if (_currentStep > _maxUnlockedStep) {
      _maxUnlockedStep = _currentStep;
    }

    /* 进入 SPEAK 步骤时重置跟读索引 */
    if (_currentStep === LessonStep.SPEAK) {
      _speakIndex = 0;
      _step2Complete = false;
    }

    _notify();
    return { prevStep, currentStep: _currentStep };
  }

  /* ── 跳转到指定步骤（仅限已解锁） ── */
  function jumpTo(targetStep) {
    if (!canJumpTo(targetStep)) return false;

    const prevStep = _currentStep;
    _currentStep = targetStep;

    if (_currentStep === LessonStep.SPEAK) {
      _speakIndex = 0;
      _step2Complete = false;
    }

    _notify();
    return { prevStep, currentStep: _currentStep };
  }

  /* ── 重置流程 ── */
  function reset() {
    _currentStep = LessonStep.LISTEN;
    _maxUnlockedStep = LessonStep.LISTEN;
    _speakIndex = 0;
    _step2Complete = false;
    _notify();
  }

  /* ── 标记步骤2完成 ── */
  function markStep2Complete() {
    _step2Complete = true;
  }

  /* ── 跟读索引操作 ── */
  function nextSpeakItem() {
    _speakIndex++;
    _notify();
    return _speakIndex;
  }

  function setSpeakIndex(idx) {
    _speakIndex = idx;
    _notify();
  }

  /* ── 订阅 ── */
  function on(fn) {
    _listeners.push(fn);
    return () => {
      const idx = _listeners.indexOf(fn);
      if (idx >= 0) _listeners.splice(idx, 1);
    };
  }

  /* ── 快照 ── */
  function snapshot() {
    return {
      currentStep: _currentStep,
      maxUnlockedStep: _maxUnlockedStep,
      speakIndex: _speakIndex,
      step2Complete: _step2Complete,
      currentStepName: getCurrentStep()?.name || "",
      steps: steps.map(s => ({
        id: s.id,
        name: s.name,
        label: s.label,
        isDone: s.id < _currentStep,
        isActive: s.id === _currentStep,
        isLocked: s.id > _maxUnlockedStep,
      })),
    };
  }

  /* ── 同步到全局变量（兼容 app.js） ── */
  function syncToGlobals() {
    if (typeof lessonStep !== "undefined") lessonStep = _currentStep;
    if (typeof speakIndex !== "undefined") speakIndex = _speakIndex;
    if (typeof step2Complete !== "undefined") step2Complete = _step2Complete;
  }

  /* ── 从全局变量同步回 ── */
  function syncFromGlobals() {
    if (typeof lessonStep !== "undefined") _currentStep = lessonStep;
    if (typeof speakIndex !== "undefined") _speakIndex = speakIndex;
    if (typeof step2Complete !== "undefined") _step2Complete = step2Complete;
  }

  return {
    steps,
    advance,
    jumpTo,
    reset,
    markStep2Complete,
    nextSpeakItem,
    setSpeakIndex,
    canAdvance,
    canJumpTo,
    getCurrentStep,
    getStepIndex,
    on,
    snapshot,
    syncToGlobals,
    syncFromGlobals,
    get currentStep() { return _currentStep; },
    get speakIndex() { return _speakIndex; },
    get step2Complete() { return _step2Complete; },
    get maxUnlockedStep() { return _maxUnlockedStep; },
  };
})();
/* 显式暴露为全局变量 */
window.LessonFlowEngine = LessonFlowEngine;
