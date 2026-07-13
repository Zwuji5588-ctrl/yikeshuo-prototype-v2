(function () {
  "use strict";

  var SPEECH_MOCK_VERSION = "1.0.0";
  var SOURCE = "lesson_session_speech_mock";

  function isPlainObject(value) {
    return value !== null && typeof value === "object" && !Array.isArray(value);
  }

  function nowISO() {
    return new Date().toISOString();
  }

  /* ── State ── */
  function createLessonSpeechMockState() {
    return {
      results: [],
      playbackCompleted: false,
      imitationCompleted: false,
      speakingCompleted: false,
    };
  }

  /* ── Mock Result Creators ── */
  function createMockPlaybackResult(options) {
    var opts = isPlainObject(options) ? options : {};
    var step = opts.step;
    var stepIndex = typeof opts.stepIndex === "number" ? opts.stepIndex : 1;
    return {
      resultType: "lesson_speech_mock_result",
      speechMode: "playback",
      stepType: "listening_input",
      stepIndex: stepIndex,
      status: "mock_completed",
      score: null,
      label: "标准音已播放",
      message: "已完成一次标准音播放占位",
      detail: "真实音频播放将在后续接入",
      createdAt: nowISO(),
      source: SOURCE,
      version: SPEECH_MOCK_VERSION,
    };
  }

  function createMockImitationResult(options) {
    var opts = isPlainObject(options) ? options : {};
    var step = opts.step;
    var stepIndex = typeof opts.stepIndex === "number" ? opts.stepIndex : 3;
    return {
      resultType: "lesson_speech_mock_result",
      speechMode: "imitation",
      stepType: "imitation",
      stepIndex: stepIndex,
      status: "mock_completed",
      score: 86,
      label: "跟读完成",
      message: "节奏不错，继续保持",
      detail: "这是 mock 发音反馈，没有调用真实评分",
      createdAt: nowISO(),
      source: SOURCE,
      version: SPEECH_MOCK_VERSION,
    };
  }

  function createMockSpeakingResult(options) {
    var opts = isPlainObject(options) ? options : {};
    var step = opts.step;
    var stepIndex = typeof opts.stepIndex === "number" ? opts.stepIndex : 5;
    return {
      resultType: "lesson_speech_mock_result",
      speechMode: "speaking",
      stepType: "speaking_output",
      stepIndex: stepIndex,
      status: "mock_completed",
      score: 82,
      label: "表达完成",
      message: "你已经完成一次开口输出",
      detail: "这是 mock 输出反馈，没有调用真实 ASR",
      createdAt: nowISO(),
      source: SOURCE,
      version: SPEECH_MOCK_VERSION,
    };
  }

  /* ── Validation ── */
  function validateSpeechMockResult(result) {
    if (!isPlainObject(result)) return false;
    if (result.resultType !== "lesson_speech_mock_result") return false;
    if (typeof result.speechMode !== "string" || !result.speechMode) return false;
    if (typeof result.stepType !== "string" || !result.stepType) return false;
    if (typeof result.status !== "string" || !result.status) return false;
    if (typeof result.label !== "string" || !result.label) return false;
    if (typeof result.message !== "string" || !result.message) return false;
    if (typeof result.createdAt !== "string" || !result.createdAt) return false;
    if (result.source !== SOURCE) return false;
    return true;
  }

  function validateSpeechMockSummary(summary) {
    if (!isPlainObject(summary)) return false;
    if (summary.summaryType !== "lesson_speech_mock_summary") return false;
    if (typeof summary.status !== "string" || !summary.status) return false;
    if (typeof summary.completedCount !== "number") return false;
    if (typeof summary.averageScore !== "number") return false;
    if (typeof summary.playbackCompleted !== "boolean") return false;
    if (typeof summary.imitationCompleted !== "boolean") return false;
    if (typeof summary.speakingCompleted !== "boolean") return false;
    return true;
  }

  /* ── Record & Query ── */
  function recordSpeechMockResult(options) {
    var opts = isPlainObject(options) ? options : {};
    var state = opts.state;
    var result = opts.result;
    if (!isPlainObject(state) || !isPlainObject(result)) return state;
    /* 去重：同 stepType 只保留最新 */
    state.results = state.results.filter(function (r) {
      return r.stepType !== result.stepType;
    });
    state.results.push(result);
    if (result.stepType === "listening_input") state.playbackCompleted = true;
    if (result.stepType === "imitation") state.imitationCompleted = true;
    if (result.stepType === "speaking_output") state.speakingCompleted = true;
    return state;
  }

  function getSpeechMockResultForStep(options) {
    var opts = isPlainObject(options) ? options : {};
    var state = opts.state;
    var stepType = opts.stepType;
    if (!isPlainObject(state) || !Array.isArray(state.results)) return null;
    for (var i = 0; i < state.results.length; i++) {
      if (state.results[i].stepType === stepType) return state.results[i];
    }
    return null;
  }

  /* ── Summary ── */
  function getSpeechMockSummary(state) {
    if (!isPlainObject(state) || !Array.isArray(state.results)) return null;
    var results = state.results;
    var completedCount = results.length;
    var scores = results
      .map(function (r) { return r.score; })
      .filter(function (s) { return typeof s === "number"; });
    var averageScore = scores.length > 0
      ? Math.round(scores.reduce(function (a, b) { return a + b; }, 0) / scores.length)
      : 0;

    var highlight = "";
    var suggestion = "";

    if (completedCount === 0) {
      highlight = "尚未完成语音练习";
      suggestion = "先完成听力、跟读和开口输出步骤。";
    } else if (completedCount === 3) {
      highlight = "完成全部语音练习";
      suggestion = "表现不错，继续保持日常练习。";
    } else {
      highlight = "已完成 " + completedCount + " 项语音练习";
      suggestion = "继续完成剩余语音步骤。";
    }

    return {
      summaryType: "lesson_speech_mock_summary",
      status: "mock_ready",
      playbackCompleted: !!state.playbackCompleted,
      imitationCompleted: !!state.imitationCompleted,
      speakingCompleted: !!state.speakingCompleted,
      completedCount: completedCount,
      averageScore: averageScore,
      highlight: highlight,
      suggestion: suggestion,
      results: results.slice(),
    };
  }

  var api = {
    SPEECH_MOCK_VERSION: SPEECH_MOCK_VERSION,
    SOURCE: SOURCE,
    createLessonSpeechMockState: createLessonSpeechMockState,
    createMockPlaybackResult: createMockPlaybackResult,
    createMockImitationResult: createMockImitationResult,
    createMockSpeakingResult: createMockSpeakingResult,
    recordSpeechMockResult: recordSpeechMockResult,
    getSpeechMockResultForStep: getSpeechMockResultForStep,
    getSpeechMockSummary: getSpeechMockSummary,
    validateSpeechMockResult: validateSpeechMockResult,
    validateSpeechMockSummary: validateSpeechMockSummary,
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }

  if (typeof window !== "undefined") {
    window.LessonSpeechMock = api;
  }
})();
