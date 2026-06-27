(function () {
  "use strict";

  function isPlainObject(value) {
    return value !== null && typeof value === "object" && !Array.isArray(value);
  }

  function ensureProvider(provider) {
    if (!isPlainObject(provider)) {
      throw new Error("SpeechCapabilityService requires a provider object");
    }
    if (typeof provider.playStandardAudio !== "function") {
      throw new Error("Provider missing playStandardAudio method");
    }
    return provider;
  }

  function createSpeechCapabilityService(provider) {
    var internalProvider = ensureProvider(provider);

    function getProviderInfo() {
      return {
        providerType: internalProvider.providerType,
        providerName: internalProvider.providerName,
      };
    }

    function playStandardAudio(input) {
      return Promise.resolve(internalProvider.playStandardAudio(input));
    }

    function startRecording(input) {
      return Promise.resolve(internalProvider.startRecording(input));
    }

    function stopRecording(input) {
      return Promise.resolve(internalProvider.stopRecording(input));
    }

    function recognizeSpeech(input) {
      return Promise.resolve(internalProvider.recognizeSpeech(input));
    }

    function assessPronunciation(input) {
      return Promise.resolve(internalProvider.assessPronunciation(input));
    }

    function playRecording(input) {
      return Promise.resolve(internalProvider.playRecording(input));
    }

    function runMockAssessmentFlow(input) {
      var payload = isPlainObject(input) ? input : {};
      var targetText = payload.targetText || "";
      var locale = payload.locale || "en-US";

      var playback, recordingStart, recordingStop, asr, assessment;

      return playStandardAudio({ text: targetText, locale: locale })
        .then(function (pb) {
          playback = pb;
          return startRecording({ maxDurationMs: 6000 });
        })
        .then(function (rs) {
          recordingStart = rs;
          return stopRecording({ recordingId: rs.recordingId });
        })
        .then(function (rst) {
          recordingStop = rst;
          return recognizeSpeech({
            audioUrl: rst.audioUrl,
            locale: locale,
            expectedText: targetText,
          });
        })
        .then(function (a) {
          asr = a;
          return assessPronunciation({
            audioUrl: recordingStop.audioUrl,
            targetText: targetText,
            locale: locale,
          });
        })
        .then(function (asm) {
          assessment = asm;
          return {
            provider: internalProvider.providerType,
            targetText: targetText,
            locale: locale,
            playback: playback,
            recordingStart: recordingStart,
            recordingStop: recordingStop,
            asr: asr,
            assessment: assessment,
            completed: true,
          };
        });
    }

    return {
      getProviderInfo: getProviderInfo,
      playStandardAudio: playStandardAudio,
      startRecording: startRecording,
      stopRecording: stopRecording,
      recognizeSpeech: recognizeSpeech,
      assessPronunciation: assessPronunciation,
      playRecording: playRecording,
      runMockAssessmentFlow: runMockAssessmentFlow,
    };
  }

  var api = {
    createSpeechCapabilityService: createSpeechCapabilityService,
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }

  if (typeof window !== "undefined") {
    window.SpeechCapabilityService = api;
  }
})();
