(function () {
  "use strict";

  var PROVIDER_TYPE = "xunfei_placeholder";
  var PROVIDER_NAME = "XunfeiSpeechAdapterPlaceholder";

  var NOT_IMPLEMENTED_MESSAGE =
    "Xunfei speech adapter is a placeholder and is not connected yet.";

  function notImplemented(taskType) {
    return {
      provider: PROVIDER_TYPE,
      taskType: taskType,
      status: "not_implemented",
      message: NOT_IMPLEMENTED_MESSAGE,
    };
  }

  function createXunfeiSpeechAdapterPlaceholder() {
    function playStandardAudio() {
      return Promise.resolve(notImplemented("standard_audio_playback"));
    }

    function startRecording() {
      return Promise.resolve(notImplemented("recording"));
    }

    function stopRecording() {
      return Promise.resolve(notImplemented("recording"));
    }

    function recognizeSpeech() {
      return Promise.resolve(notImplemented("asr_recognition"));
    }

    function assessPronunciation() {
      return Promise.resolve(notImplemented("pronunciation_assessment"));
    }

    function playRecording() {
      return Promise.resolve(notImplemented("recording_playback"));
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
    createXunfeiSpeechAdapterPlaceholder: createXunfeiSpeechAdapterPlaceholder,
    PROVIDER_TYPE: PROVIDER_TYPE,
    PROVIDER_NAME: PROVIDER_NAME,
    NOT_IMPLEMENTED_MESSAGE: NOT_IMPLEMENTED_MESSAGE,
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }

  if (typeof window !== "undefined") {
    window.XunfeiSpeechAdapterPlaceholder = api;
  }
})();
