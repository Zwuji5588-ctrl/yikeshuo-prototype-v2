(function () {
  "use strict";

  var PROVIDER_TYPE = "mock";
  var PROVIDER_NAME = "MockSpeechProvider";

  var DEFAULT_VOICE = "mock-voice-1";
  var DEFAULT_LOCALE = "en-US";
  var DEFAULT_MAX_DURATION_MS = 6000;
  var DEFAULT_SCORE = 0.86;
  var DEFAULT_CONFIDENCE = 0.92;

  var recordingCounter = 0;
  var activeRecordings = {};

  function isPlainObject(value) {
    return value !== null && typeof value === "object" && !Array.isArray(value);
  }

  function generateRecordingId() {
    recordingCounter += 1;
    return "mock_rec_" + Date.now() + "_" + recordingCounter;
  }

  function resolveText(input) {
    if (isPlainObject(input) && typeof input.text === "string") {
      return input.text;
    }
    if (typeof input === "string") {
      return input;
    }
    return "";
  }

  function resolveExpectedText(input) {
    if (isPlainObject(input)) {
      if (typeof input.expectedText === "string") return input.expectedText;
      if (typeof input.targetText === "string") return input.targetText;
    }
    return "";
  }

  function buildPhonemeFeedback(targetText) {
    if (!targetText) return [];
    var lower = targetText.toLowerCase();
    var feedback = [];
    if (lower.indexOf("th") >= 0) {
      feedback.push({
        phoneme: "th",
        target: "θ",
        actual: "t",
        severity: "medium",
        message: "注意 th 的舌尖位置",
      });
    }
    return feedback;
  }

  function buildSuggestions(targetText) {
    var suggestions = [];
    if (targetText) {
      suggestions.push("放慢速度，再清楚说出 " + targetText + "。");
    }
    return suggestions;
  }

  function createMockSpeechProvider(options) {
    var opts = isPlainObject(options) ? options : {};
    var voice = opts.voice || DEFAULT_VOICE;
    var locale = opts.locale || DEFAULT_LOCALE;
    var defaultScore = typeof opts.defaultScore === "number" ? opts.defaultScore : DEFAULT_SCORE;
    var defaultConfidence =
      typeof opts.defaultConfidence === "number" ? opts.defaultConfidence : DEFAULT_CONFIDENCE;

    function playStandardAudio(input) {
      return new Promise(function (resolve) {
        var payload = isPlainObject(input) ? input : {};
        var text = payload.text !== undefined ? payload.text : resolveText(input);
        var usedVoice = payload.voice || voice;
        var usedLocale = payload.locale || locale;
        var durationMs = Math.max(300, (text ? text.length : 0) * 120);
        resolve({
          provider: PROVIDER_TYPE,
          taskType: "standard_audio_playback",
          text: text,
          voice: usedVoice,
          locale: usedLocale,
          status: "played_mock",
          durationMs: durationMs,
        });
      });
    }

    function startRecording(input) {
      return new Promise(function (resolve) {
        var payload = isPlainObject(input) ? input : {};
        var recordingId = generateRecordingId();
        var maxDurationMs =
          typeof payload.maxDurationMs === "number"
            ? payload.maxDurationMs
            : DEFAULT_MAX_DURATION_MS;
        var startedAt = Date.now();
        activeRecordings[recordingId] = {
          recordingId: recordingId,
          maxDurationMs: maxDurationMs,
          startedAt: startedAt,
        };
        resolve({
          provider: PROVIDER_TYPE,
          taskType: "recording",
          recordingId: recordingId,
          status: "recording_started",
          maxDurationMs: maxDurationMs,
          startedAt: startedAt,
        });
      });
    }

    function stopRecording(input) {
      return new Promise(function (resolve) {
        var payload = isPlainObject(input) ? input : {};
        var recordingId = payload.recordingId || "";
        var record = activeRecordings[recordingId];
        var startedAt = record ? record.startedAt : Date.now();
        var stoppedAt = Date.now();
        var durationMs = Math.max(200, stoppedAt - startedAt);
        if (record) {
          delete activeRecordings[recordingId];
        }
        resolve({
          provider: PROVIDER_TYPE,
          taskType: "recording",
          recordingId: recordingId,
          status: "recording_stopped",
          audioUrl: "mock://recordings/" + recordingId,
          durationMs: durationMs,
          stoppedAt: stoppedAt,
        });
      });
    }

    function recognizeSpeech(input) {
      return new Promise(function (resolve) {
        var payload = isPlainObject(input) ? input : {};
        var audioUrl = payload.audioUrl || "";
        var usedLocale = payload.locale || locale;
        var expectedText = resolveExpectedText(payload);
        var recognizedText = expectedText || "Thank you";
        resolve({
          provider: PROVIDER_TYPE,
          taskType: "asr_recognition",
          audioUrl: audioUrl,
          locale: usedLocale,
          recognizedText: recognizedText,
          confidence: defaultConfidence,
          raw: null,
        });
      });
    }

    function assessPronunciation(input) {
      return new Promise(function (resolve) {
        var payload = isPlainObject(input) ? input : {};
        var audioUrl = payload.audioUrl || "";
        var targetText = payload.targetText || "";
        var usedLocale = payload.locale || locale;
        var score = defaultScore;
        var level;
        var passed;
        if (score >= 0.9) {
          level = "excellent";
          passed = true;
        } else if (score >= 0.75) {
          level = "good";
          passed = true;
        } else if (score >= 0.5) {
          level = "needs_practice";
          passed = false;
        } else {
          level = "retry_needed";
          passed = false;
        }
        resolve({
          provider: PROVIDER_TYPE,
          taskType: "pronunciation_assessment",
          targetText: targetText,
          recognizedText: targetText,
          audioUrl: audioUrl,
          locale: usedLocale,
          score: score,
          level: level,
          passed: passed,
          phonemeFeedback: buildPhonemeFeedback(targetText),
          suggestions: buildSuggestions(targetText),
          raw: null,
        });
      });
    }

    function playRecording(input) {
      return new Promise(function (resolve) {
        var payload = isPlainObject(input) ? input : {};
        var audioUrl = payload.audioUrl || "";
        resolve({
          provider: PROVIDER_TYPE,
          taskType: "recording_playback",
          audioUrl: audioUrl,
          status: "played_mock",
        });
      });
    }

    return {
      providerType: PROVIDER_TYPE,
      providerName: PROVIDER_NAME,
      playStandardAudio: playStandardAudio,
      startRecording: startRecording,
      stopRecording: stopRecording,
      recognizeSpeech: recognizeSpeech,
      assessPronunciation: assessPronunciation,
      playRecording: playRecording,
    };
  }

  var api = {
    createMockSpeechProvider: createMockSpeechProvider,
    PROVIDER_TYPE: PROVIDER_TYPE,
    PROVIDER_NAME: PROVIDER_NAME,
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }

  if (typeof window !== "undefined") {
    window.MockSpeechProvider = api;
  }
})();
