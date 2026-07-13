(function () {
  "use strict";

  var LISTENING_PRACTICE_VERTICAL_SLICE_VERSION = "listening-practice-vertical-slice-v1";
  var STYLE_ID = "adaptiveListeningPracticeStyles";

  function clone(value) {
    return value == null ? value : JSON.parse(JSON.stringify(value));
  }

  function createSpeechSynthesisAudioProvider(root) {
    return {
      play: function (text) {
        return new Promise(function (resolve, reject) {
          var w = root || (typeof window !== "undefined" ? window : null);
          if (!w || !w.speechSynthesis || !w.SpeechSynthesisUtterance || !text) {
            reject(new Error("speech_synthesis_unavailable"));
            return;
          }
          try {
            w.speechSynthesis.cancel();
            var utterance = new w.SpeechSynthesisUtterance(text);
            utterance.lang = "en-US";
            utterance.rate = 0.9;
            utterance.onend = function () { resolve({ played: true }); };
            utterance.onerror = function () { reject(new Error("playback_failed")); };
            w.speechSynthesis.speak(utterance);
          } catch (error) {
            reject(error);
          }
        });
      }
    };
  }

  function ensureStyles(doc) {
    if (!doc || doc.getElementById(STYLE_ID)) return;
    var style = doc.createElement("style");
    style.id = STYLE_ID;
    style.textContent = [
      ".adaptive-listening-host{margin:14px 0 18px;}",
      ".adaptive-listening-card{border:1px solid rgba(35,197,178,.22);background:rgba(255,255,255,.86);border-radius:8px;padding:14px;box-shadow:0 8px 24px rgba(15,23,42,.06);}",
      ".adaptive-listening-head{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:10px;}",
      ".adaptive-listening-title{font-weight:800;color:#17233d;font-size:16px;}",
      ".adaptive-listening-subtitle{margin:4px 0 0;color:#58708f;font-size:13px;line-height:1.45;}",
      ".adaptive-listening-actions{display:flex;gap:8px;flex-wrap:wrap;margin-top:10px;}",
      ".adaptive-listening-btn{border:0;border-radius:999px;padding:9px 14px;font-weight:800;background:#2cc6b7;color:white;}",
      ".adaptive-listening-btn.secondary{background:#eef7f5;color:#2a5261;}",
      ".adaptive-listening-options{display:grid;gap:8px;margin-top:12px;}",
      ".adaptive-listening-option{border:1px solid rgba(44,198,183,.32);background:#fff;border-radius:8px;padding:10px;text-align:left;color:#14213d;}",
      ".adaptive-listening-option:disabled{opacity:.58;}",
      ".adaptive-listening-feedback{min-height:20px;margin-top:10px;color:#58708f;font-weight:700;font-size:13px;}",
      ".adaptive-listening-feedback.correct{color:#139a7f;}",
      ".adaptive-listening-feedback.wrong{color:#d46b4d;}"
    ].join("\n");
    doc.head.appendChild(style);
  }

  function createDefaultAdapter(root) {
    var w = root || (typeof window !== "undefined" ? window : null);
    if (!w || !w.PracticeRuntimeAdapter || typeof w.PracticeRuntimeAdapter.createBrowserPracticeRuntimeAdapter !== "function") {
      return null;
    }
    if (!w.__adaptiveListeningPracticeAdapter) {
      try {
        w.__adaptiveListeningPracticeAdapter = w.PracticeRuntimeAdapter.createBrowserPracticeRuntimeAdapter(w);
      } catch (error) {
        w.__adaptiveListeningPracticeAdapter = null;
        if (w.console && typeof w.console.warn === "function") {
          w.console.warn("Adaptive listening practice unavailable:", error && error.message || error);
        }
      }
    }
    return w.__adaptiveListeningPracticeAdapter;
  }

  function createListeningPracticeVerticalSlice(config) {
    var raw = config || {};
    var root = raw.root || (typeof window !== "undefined" ? window : null);
    var doc = raw.document || (root && root.document) || null;
    var adapter = raw.adapter || createDefaultAdapter(root);
    var audioProvider = raw.audioProvider || createSpeechSynthesisAudioProvider(root);
    var host = raw.host || null;

    function getAdapter() {
      return adapter;
    }

    function getHost() {
      if (host) return host;
      if (!doc) return null;
      host = doc.getElementById("adaptiveListeningPracticeHost");
      if (!host) {
        var practicePage = doc.querySelector(".page-practice[data-page='practice']");
        if (!practicePage) return null;
        host = doc.createElement("section");
        host.id = "adaptiveListeningPracticeHost";
        host.className = "adaptive-listening-host";
        var after = practicePage.querySelector(".ai-buddy-card");
        if (after && after.parentNode) {
          after.parentNode.insertBefore(host, after.nextSibling);
        } else {
          practicePage.appendChild(host);
        }
      }
      return host;
    }

    function getCurrentTask() {
      if (!adapter || typeof adapter.getRuntimeState !== "function") return null;
      var state = adapter.getRuntimeState();
      return state && state.session && Array.isArray(state.session.tasks) ? state.session.tasks[0] : null;
    }

    function renderUnavailable() {
      var el = getHost();
      if (!el) return null;
      el.hidden = true;
      el.innerHTML = "";
      return { rendered: true, visible: false };
    }

    function render() {
      var el = getHost();
      if (!el || !adapter) return { rendered: false, reason: "missing_host_or_adapter" };
      ensureStyles(doc);

      var viewModel = adapter.getListeningViewModel();
      var opportunity = null;
      if (!viewModel.visible) {
        opportunity = adapter.inspectListeningOpportunity();
        if (!opportunity || opportunity.available !== true) return renderUnavailable();
        viewModel = adapter.getListeningViewModel();
      }

      if (!viewModel.visible || viewModel.status === "available") {
        el.hidden = false;
        el.innerHTML = [
          '<article class="adaptive-listening-card" data-adaptive-listening-card>',
          '<div class="adaptive-listening-head">',
          '<div><div class="adaptive-listening-title">听辨强化</div>',
          '<p class="adaptive-listening-subtitle">根据刚才容易混淆的句子，再听一次。</p></div>',
          '<button class="adaptive-listening-btn" type="button" data-adaptive-listening-start>开始</button>',
          '</div>',
          '</article>'
        ].join("");
        return { rendered: true, visible: true, mode: "entry" };
      }

      var feedback = viewModel.feedback || {};
      var playLabel = viewModel.playbackCount > 0 ? "重听一次" : "播放句子";
      var options = (viewModel.options || []).map(function (option) {
        return '<button class="adaptive-listening-option" type="button" data-adaptive-listening-option="' +
          encodeURIComponent(option) + '"' + (viewModel.completed ? " disabled" : "") + '>' +
          option.replace(/[&<>]/g, function (ch) { return ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[ch]; }) +
          '</button>';
      }).join("");

      el.hidden = false;
      el.innerHTML = [
        '<article class="adaptive-listening-card" data-adaptive-listening-card>',
        '<div class="adaptive-listening-title">', viewModel.title, '</div>',
        '<p class="adaptive-listening-subtitle">', viewModel.subtitle, '</p>',
        '<p class="adaptive-listening-subtitle">', viewModel.prompt || viewModel.instruction || "", '</p>',
        '<div class="adaptive-listening-actions">',
        '<button class="adaptive-listening-btn secondary" type="button" data-adaptive-listening-play ',
        viewModel.canPlay ? "" : "disabled", '>', playLabel, '</button>',
        '</div>',
        '<div class="adaptive-listening-options">', options, '</div>',
        '<div class="adaptive-listening-feedback ', feedback.type || "", '">', feedback.message || "", '</div>',
        '</article>'
      ].join("");
      return { rendered: true, visible: true, mode: "session" };
    }

    function start() {
      if (!adapter) return { started: false, reason: "missing_adapter" };
      var result = adapter.startListeningPractice();
      render();
      return result;
    }

    function playCurrent() {
      if (!adapter) return Promise.resolve({ played: false, reason: "missing_adapter" });
      var task = getCurrentTask();
      if (!task) return Promise.resolve({ played: false, reason: "session_not_active" });
      return audioProvider.play(task.targetText).then(function () {
        var result = adapter.markPlaybackCompleted({ sessionId: task.sessionId, taskId: task.taskId });
        render();
        return result;
      }).catch(function () {
        var result = adapter.markPlaybackCompleted({ sessionId: task.sessionId, taskId: task.taskId, playbackFailed: true });
        render();
        return result;
      });
    }

    function submit(option) {
      if (!adapter) return { submitted: false, reason: "missing_adapter" };
      var task = getCurrentTask();
      if (!task) return { submitted: false, reason: "session_not_active" };
      var result = adapter.submitListeningAnswer({
        sessionId: task.sessionId,
        taskId: task.taskId,
        selectedAnswer: option
      });
      render();
      return result;
    }

    function bind() {
      var el = getHost();
      if (!el || el.dataset.adaptiveListeningBound === "1") return;
      el.dataset.adaptiveListeningBound = "1";
      el.addEventListener("click", function (event) {
        var startButton = event.target.closest("[data-adaptive-listening-start]");
        if (startButton) {
          event.preventDefault();
          start();
          return;
        }
        var playButton = event.target.closest("[data-adaptive-listening-play]");
        if (playButton) {
          event.preventDefault();
          playCurrent();
          return;
        }
        var optionButton = event.target.closest("[data-adaptive-listening-option]");
        if (optionButton) {
          event.preventDefault();
          submit(decodeURIComponent(optionButton.getAttribute("data-adaptive-listening-option") || ""));
        }
      });
      if (doc) {
        doc.addEventListener("click", function (event) {
          var entry = event.target.closest && event.target.closest("[data-target='practice']");
          if (entry) setTimeout(render, 0);
        }, true);
      }
    }

    function mount() {
      bind();
      return render();
    }

    return {
      LISTENING_PRACTICE_VERTICAL_SLICE_VERSION: LISTENING_PRACTICE_VERTICAL_SLICE_VERSION,
      createListeningPracticeVerticalSlice: createListeningPracticeVerticalSlice,
      createSpeechSynthesisAudioProvider: createSpeechSynthesisAudioProvider,
      mount: mount,
      render: render,
      start: start,
      playCurrent: playCurrent,
      submit: submit,
      getAdapter: getAdapter
    };
  }

  function autoMount() {
    if (typeof window === "undefined" || !window.document) return;
    try {
      var controller = createListeningPracticeVerticalSlice({ root: window, document: window.document });
      window.__adaptiveListeningPracticeVerticalSlice = controller;
      controller.mount();
    } catch (error) {
      if (window.console && typeof window.console.warn === "function") {
        window.console.warn("Listening practice vertical slice unavailable:", error && error.message || error);
      }
    }
  }

  var api = {
    LISTENING_PRACTICE_VERTICAL_SLICE_VERSION: LISTENING_PRACTICE_VERTICAL_SLICE_VERSION,
    createSpeechSynthesisAudioProvider: createSpeechSynthesisAudioProvider,
    createListeningPracticeVerticalSlice: createListeningPracticeVerticalSlice
  };

  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (typeof window !== "undefined") {
    window.ListeningPracticeVerticalSlice = api;
    if (window.document && window.document.readyState === "loading") {
      window.document.addEventListener("DOMContentLoaded", autoMount);
    } else {
      autoMount();
    }
  }
})();
