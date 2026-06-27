(function () {
  "use strict";

  var SPEECH_CAPABILITY_VERSION = "1.0.0";

  var SPEECH_TASK_TYPES = [
    "standard_audio_playback",
    "recording",
    "asr_recognition",
    "pronunciation_assessment",
    "phoneme_feedback",
    "recording_playback",
  ];

  var SPEECH_PROVIDER_TYPES = ["mock", "xunfei_placeholder"];

  var ASSESSMENT_LEVELS = [
    "excellent",
    "good",
    "needs_practice",
    "retry_needed",
  ];

  var PHONEME_SEVERITY = ["low", "medium", "high"];

  function makeError(path, message) {
    return { path: path, message: message };
  }

  function isPlainObject(value) {
    return value !== null && typeof value === "object" && !Array.isArray(value);
  }

  function isString(value) {
    return typeof value === "string";
  }

  function isNumber(value) {
    return typeof value === "number" && !isNaN(value);
  }

  function isBoolean(value) {
    return typeof value === "boolean";
  }

  function includes(list, value) {
    return list.indexOf(value) >= 0;
  }

  function validatePhonemeFeedback(item, path, errors) {
    if (!isPlainObject(item)) {
      errors.push(makeError(path, "phonemeFeedback item must be an object"));
      return;
    }
    if (!isString(item.phoneme)) {
      errors.push(makeError(path + ".phoneme", "phoneme must be a string"));
    }
    if (item.target !== undefined && !isString(item.target)) {
      errors.push(makeError(path + ".target", "target must be a string"));
    }
    if (item.actual !== undefined && !isString(item.actual)) {
      errors.push(makeError(path + ".actual", "actual must be a string"));
    }
    if (item.severity !== undefined && !includes(PHONEME_SEVERITY, item.severity)) {
      errors.push(
        makeError(
          path + ".severity",
          "severity must be one of " + PHONEME_SEVERITY.join(", ") +
            ", got " + item.severity
        )
      );
    }
    if (item.message !== undefined && !isString(item.message)) {
      errors.push(makeError(path + ".message", "message must be a string"));
    }
  }

  function validateSpeechAssessmentResult(result) {
    var errors = [];
    var path = "speechAssessmentResult";

    if (!isPlainObject(result)) {
      return { valid: false, errors: [makeError(path, "result must be an object")] };
    }

    if (!isString(result.provider)) {
      errors.push(makeError(path + ".provider", "provider must be a string"));
    }
    if (result.taskType !== "pronunciation_assessment" && result.taskType !== "phoneme_feedback") {
      errors.push(
        makeError(
          path + ".taskType",
          "taskType must be pronunciation_assessment or phoneme_feedback, got " + result.taskType
        )
      );
    }
    if (!isString(result.targetText)) {
      errors.push(makeError(path + ".targetText", "targetText must be a string"));
    }
    if (result.recognizedText !== undefined && !isString(result.recognizedText)) {
      errors.push(makeError(path + ".recognizedText", "recognizedText must be a string"));
    }
    if (!isNumber(result.score)) {
      errors.push(makeError(path + ".score", "score must be a number"));
    } else if (result.score < 0 || result.score > 1) {
      errors.push(makeError(path + ".score", "score must be between 0 and 1"));
    }
    if (!includes(ASSESSMENT_LEVELS, result.level)) {
      errors.push(
        makeError(
          path + ".level",
          "level must be one of " + ASSESSMENT_LEVELS.join(", ") + ", got " + result.level
        )
      );
    }
    if (!isBoolean(result.passed)) {
      errors.push(makeError(path + ".passed", "passed must be a boolean"));
    }
    if (result.phonemeFeedback !== undefined) {
      if (!Array.isArray(result.phonemeFeedback)) {
        errors.push(makeError(path + ".phonemeFeedback", "phonemeFeedback must be an array"));
      } else {
        for (var i = 0; i < result.phonemeFeedback.length; i++) {
          validatePhonemeFeedback(result.phonemeFeedback[i], path + ".phonemeFeedback[" + i + "]", errors);
        }
      }
    }
    if (result.suggestions !== undefined) {
      if (!Array.isArray(result.suggestions)) {
        errors.push(makeError(path + ".suggestions", "suggestions must be an array"));
      } else {
        for (var j = 0; j < result.suggestions.length; j++) {
          if (!isString(result.suggestions[j])) {
            errors.push(makeError(path + ".suggestions[" + j + "]", "suggestion must be a string"));
          }
        }
      }
    }

    return { valid: errors.length === 0, errors: errors };
  }

  function validateAsrResult(result) {
    var errors = [];
    var path = "asrResult";

    if (!isPlainObject(result)) {
      return { valid: false, errors: [makeError(path, "result must be an object")] };
    }

    if (!isString(result.provider)) {
      errors.push(makeError(path + ".provider", "provider must be a string"));
    }
    if (result.taskType !== "asr_recognition") {
      errors.push(
        makeError(
          path + ".taskType",
          "taskType must be asr_recognition, got " + result.taskType
        )
      );
    }
    if (result.audioUrl !== undefined && !isString(result.audioUrl)) {
      errors.push(makeError(path + ".audioUrl", "audioUrl must be a string"));
    }
    if (result.locale !== undefined && !isString(result.locale)) {
      errors.push(makeError(path + ".locale", "locale must be a string"));
    }
    if (!isString(result.recognizedText)) {
      errors.push(makeError(path + ".recognizedText", "recognizedText must be a string"));
    }
    if (result.confidence !== undefined && !isNumber(result.confidence)) {
      errors.push(makeError(path + ".confidence", "confidence must be a number"));
    } else if (isNumber(result.confidence) && (result.confidence < 0 || result.confidence > 1)) {
      errors.push(makeError(path + ".confidence", "confidence must be between 0 and 1"));
    }

    return { valid: errors.length === 0, errors: errors };
  }

  function validateRecordingResult(result) {
    var errors = [];
    var path = "recordingResult";

    if (!isPlainObject(result)) {
      return { valid: false, errors: [makeError(path, "result must be an object")] };
    }

    if (!isString(result.provider)) {
      errors.push(makeError(path + ".provider", "provider must be a string"));
    }
    if (result.taskType !== "recording" && result.taskType !== "recording_playback") {
      errors.push(
        makeError(
          path + ".taskType",
          "taskType must be recording or recording_playback, got " + result.taskType
        )
      );
    }
    if (result.recordingId !== undefined && !isString(result.recordingId)) {
      errors.push(makeError(path + ".recordingId", "recordingId must be a string"));
    }
    if (result.status !== undefined && !isString(result.status)) {
      errors.push(makeError(path + ".status", "status must be a string"));
    }
    if (result.audioUrl !== undefined && !isString(result.audioUrl)) {
      errors.push(makeError(path + ".audioUrl", "audioUrl must be a string"));
    }
    if (result.durationMs !== undefined && !isNumber(result.durationMs)) {
      errors.push(makeError(path + ".durationMs", "durationMs must be a number"));
    }

    return { valid: errors.length === 0, errors: errors };
  }

  var REQUIRED_PROVIDER_METHODS = [
    "playStandardAudio",
    "startRecording",
    "stopRecording",
    "recognizeSpeech",
    "assessPronunciation",
    "playRecording",
  ];

  function validateSpeechProvider(provider) {
    var errors = [];
    var path = "speechProvider";

    if (!isPlainObject(provider)) {
      return { valid: false, errors: [makeError(path, "provider must be an object")] };
    }

    if (!isString(provider.providerType)) {
      errors.push(makeError(path + ".providerType", "providerType must be a string"));
    } else if (!includes(SPEECH_PROVIDER_TYPES, provider.providerType)) {
      errors.push(
        makeError(
          path + ".providerType",
          "providerType must be one of " + SPEECH_PROVIDER_TYPES.join(", ") +
            ", got " + provider.providerType
        )
      );
    }

    if (!isString(provider.providerName)) {
      errors.push(makeError(path + ".providerName", "providerName must be a string"));
    }

    for (var i = 0; i < REQUIRED_PROVIDER_METHODS.length; i++) {
      var method = REQUIRED_PROVIDER_METHODS[i];
      if (typeof provider[method] !== "function") {
        errors.push(makeError(path + "." + method, method + " must be a function"));
      }
    }

    return { valid: errors.length === 0, errors: errors };
  }

  var api = {
    SPEECH_CAPABILITY_VERSION: SPEECH_CAPABILITY_VERSION,
    SPEECH_TASK_TYPES: SPEECH_TASK_TYPES,
    SPEECH_PROVIDER_TYPES: SPEECH_PROVIDER_TYPES,
    ASSESSMENT_LEVELS: ASSESSMENT_LEVELS,
    PHONEME_SEVERITY: PHONEME_SEVERITY,
    REQUIRED_PROVIDER_METHODS: REQUIRED_PROVIDER_METHODS,
    validateSpeechAssessmentResult: validateSpeechAssessmentResult,
    validateAsrResult: validateAsrResult,
    validateRecordingResult: validateRecordingResult,
    validateSpeechProvider: validateSpeechProvider,
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }

  if (typeof window !== "undefined") {
    window.SpeechCapabilitySchema = api;
  }
})();
