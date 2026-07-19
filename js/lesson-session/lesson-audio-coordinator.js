(function () {
  "use strict";

  var LESSON_AUDIO_COORDINATOR_VERSION = "1.0.0";
  var SLOW_REPLAY_RATE = 0.8;
  var root = typeof window !== "undefined" ? window : (typeof globalThis !== "undefined" ? globalThis : null);
  var active = null;
  var recording = false;

  function getSpeechApi() {
    var scope = root || {};
    var synth = scope.speechSynthesis || (typeof speechSynthesis !== "undefined" ? speechSynthesis : null);
    var Utterance = scope.SpeechSynthesisUtterance || (typeof SpeechSynthesisUtterance !== "undefined" ? SpeechSynthesisUtterance : null);
    if (!synth || !Utterance || typeof synth.speak !== "function" || typeof synth.cancel !== "function") return null;
    return { synth: synth, Utterance: Utterance };
  }

  function getAudioConstructor() {
    var scope = root || {};
    return scope.Audio || (typeof Audio !== "undefined" ? Audio : null);
  }

  function canPreservePitch(audio) {
    if (!audio) return false;
    return ("preservesPitch" in audio) || ("webkitPreservesPitch" in audio) || ("mozPreservesPitch" in audio);
  }

  function setPitchPreservation(audio) {
    if (!audio) return false;
    var ok = false;
    if ("preservesPitch" in audio) { audio.preservesPitch = true; ok = true; }
    if ("webkitPreservesPitch" in audio) { audio.webkitPreservesPitch = true; ok = true; }
    if ("mozPreservesPitch" in audio) { audio.mozPreservesPitch = true; ok = true; }
    return ok;
  }

  function resolveText(input) {
    if (!input || typeof input !== "object") return "";
    return String(input.text || input.audioScript || input.targetText || "").trim();
  }

  function canPlay(input) {
    var opts = input || {};
    if (recording) return false;
    if (opts.audioUrl || opts.audioSrc) {
      var AudioCtor = getAudioConstructor();
      if (!AudioCtor) return false;
      if (Number(opts.rate || 1) !== 1) {
        try {
          return canPreservePitch(new AudioCtor(opts.audioUrl || opts.audioSrc));
        } catch (e) {
          return false;
        }
      }
      return true;
    }
    return !!resolveText(opts) && !!getSpeechApi();
  }

  function canUseSlow(input) {
    var opts = Object.assign({}, input || {}, { rate: SLOW_REPLAY_RATE });
    if (opts.audioUrl || opts.audioSrc) {
      var AudioCtor = getAudioConstructor();
      if (!AudioCtor) return false;
      try {
        return canPreservePitch(new AudioCtor(opts.audioUrl || opts.audioSrc));
      } catch (e) {
        return false;
      }
    }
    return !!resolveText(opts) && !!getSpeechApi();
  }

  function notify(record, phase) {
    if (record && typeof record.onStateChange === "function") {
      try { record.onStateChange(getSnapshot(), phase); } catch (e) {}
    }
  }

  function clearActive(record, phase) {
    if (active !== record) return;
    active = null;
    notify(record, phase || "ended");
  }

  function stop(reason) {
    var previous = active;
    if (!previous) return;
    active = null;
    if (previous.kind === "speech") {
      try { previous.synth.cancel(); } catch (e) {}
    } else if (previous.kind === "audio") {
      try {
        previous.audio.pause();
        previous.audio.currentTime = 0;
      } catch (e) {}
    }
    notify(previous, reason || "stopped");
  }

  function play(input) {
    var opts = input || {};
    var rate = Number(opts.rate || 1);
    if (!Number.isFinite(rate) || rate <= 0) rate = 1;
    stop("interrupted");
    if (recording || !canPlay(opts)) {
      if (typeof opts.onStateChange === "function") {
        try { opts.onStateChange(getSnapshot(), "unavailable"); } catch (e) {}
      }
      return { ok: false, reason: recording ? "recording" : "unavailable" };
    }

    if (opts.audioUrl || opts.audioSrc) {
      var AudioCtor = getAudioConstructor();
      var audio = new AudioCtor(opts.audioUrl || opts.audioSrc);
      if (rate !== 1 && !setPitchPreservation(audio)) return { ok: false, reason: "pitch_preservation_unavailable" };
      audio.playbackRate = rate;
      var audioRecord = {
        kind: "audio",
        source: opts.source || "lesson_audio",
        taskId: opts.taskId || null,
        rate: rate,
        provider: "html_audio",
        audio: audio,
        onStateChange: opts.onStateChange || null
      };
      audio.onended = function () { clearActive(audioRecord, "ended"); };
      audio.onerror = function () { clearActive(audioRecord, "error"); };
      active = audioRecord;
      notify(audioRecord, "playing");
      var result = audio.play && audio.play();
      if (result && typeof result.catch === "function") result.catch(function () { clearActive(audioRecord, "error"); });
      return { ok: true, provider: "html_audio", rate: rate };
    }

    var speech = getSpeechApi();
    var utterance = new speech.Utterance(resolveText(opts));
    utterance.rate = rate;
    utterance.pitch = 1;
    var speechRecord = {
      kind: "speech",
      source: opts.source || "lesson_speech",
      taskId: opts.taskId || null,
      rate: rate,
      provider: "browser_speech_synthesis_mock",
      synth: speech.synth,
      utterance: utterance,
      onStateChange: opts.onStateChange || null
    };
    utterance.onend = function () { clearActive(speechRecord, "ended"); };
    utterance.onerror = function () { clearActive(speechRecord, "error"); };
    active = speechRecord;
    notify(speechRecord, "playing");
    speech.synth.speak(utterance);
    return { ok: true, provider: "browser_speech_synthesis_mock", rate: rate };
  }

  function toggleSlow(input) {
    return play(Object.assign({}, input || {}, {
      source: "lesson_slow_replay",
      rate: SLOW_REPLAY_RATE
    }));
  }

  function resetForTask(taskId) {
    if (active && (!taskId || active.taskId !== taskId)) stop("task_reset");
  }

  function beginRecording() {
    stop("recording");
    recording = true;
  }

  function endRecording() {
    recording = false;
  }

  function getSnapshot() {
    return active ? {
      status: "playing",
      source: active.source,
      taskId: active.taskId,
      rate: active.rate,
      provider: active.provider,
      recording: recording
    } : {
      status: "idle",
      source: null,
      taskId: null,
      rate: 1,
      provider: null,
      recording: recording
    };
  }

  var api = {
    LESSON_AUDIO_COORDINATOR_VERSION: LESSON_AUDIO_COORDINATOR_VERSION,
    SLOW_REPLAY_RATE: SLOW_REPLAY_RATE,
    play: play,
    stop: stop,
    toggleSlow: toggleSlow,
    resetForTask: resetForTask,
    beginRecording: beginRecording,
    endRecording: endRecording,
    getSnapshot: getSnapshot,
    canPlay: canPlay,
    canUseSlow: canUseSlow
  };

  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (root) root.LessonAudioCoordinator = api;
})();
