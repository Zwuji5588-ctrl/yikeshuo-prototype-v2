(function () {
  "use strict";

  var VOCABULARY_PRACTICE_VERTICAL_SLICE_VERSION = "vocabulary-practice-vertical-slice-v1";
  var STYLE_ID = "adaptiveVocabularyPracticeStyles";

  function escapeHtml(value) {
    return String(value == null ? "" : value).replace(/[&<>]/g, function (ch) {
      return ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[ch];
    });
  }

  function ensureStyles(doc) {
    if (!doc || doc.getElementById(STYLE_ID)) return;
    var style = doc.createElement("style");
    style.id = STYLE_ID;
    style.textContent = [
      ".adaptive-vocabulary-host{margin:14px 0 18px;}",
      ".adaptive-vocabulary-card{border:1px solid rgba(91,141,239,.22);background:rgba(255,255,255,.88);border-radius:8px;padding:14px;box-shadow:0 8px 24px rgba(15,23,42,.06);}",
      ".adaptive-vocabulary-title{font-weight:800;color:#17233d;font-size:16px;}",
      ".adaptive-vocabulary-subtitle{margin:4px 0 0;color:#58708f;font-size:13px;line-height:1.45;}",
      ".adaptive-vocabulary-actions{display:flex;gap:8px;flex-wrap:wrap;margin-top:10px;}",
      ".adaptive-vocabulary-btn{border:0;border-radius:999px;padding:9px 14px;font-weight:800;background:#5b8def;color:white;}",
      ".adaptive-vocabulary-options{display:grid;gap:8px;margin-top:12px;}",
      ".adaptive-vocabulary-option{border:1px solid rgba(91,141,239,.32);background:#fff;border-radius:8px;padding:10px;text-align:left;color:#14213d;}",
      ".adaptive-vocabulary-option:disabled{opacity:.58;}",
      ".adaptive-vocabulary-feedback{min-height:20px;margin-top:10px;color:#58708f;font-weight:700;font-size:13px;}",
      ".adaptive-vocabulary-feedback.correct{color:#139a7f;}",
      ".adaptive-vocabulary-feedback.wrong{color:#d46b4d;}"
    ].join("\n");
    doc.head.appendChild(style);
  }

  function createDefaultAdapter(root) {
    var w = root || (typeof window !== "undefined" ? window : null);
    if (!w || !w.PracticeRuntimeAdapter || typeof w.PracticeRuntimeAdapter.createBrowserPracticeRuntimeAdapter !== "function") return null;
    if (!w.__adaptiveVocabularyPracticeAdapter) {
      try {
        w.__adaptiveVocabularyPracticeAdapter = w.__adaptiveListeningPracticeAdapter ||
          w.PracticeRuntimeAdapter.createBrowserPracticeRuntimeAdapter(w);
      } catch (error) {
        w.__adaptiveVocabularyPracticeAdapter = null;
        if (w.console && typeof w.console.warn === "function") {
          w.console.warn("Adaptive vocabulary practice unavailable:", error && error.message || error);
        }
      }
    }
    return w.__adaptiveVocabularyPracticeAdapter;
  }

  function createRawVocabularyEvidence(root, selected) {
    var w = root || (typeof window !== "undefined" ? window : null);
    if (!w || !w.LearningState || typeof w.LearningState.recordLearningEvidenceEvent !== "function") return null;
    var expectedMeaning = "\u4f60\u597d";
    var correct = selected === expectedMeaning;
    return w.LearningState.recordLearningEvidenceEvent({
      id: "word-training-vocabulary-choice-hello-" + encodeURIComponent(selected) + "-" + new Date().toISOString(),
      type: correct ? "vocabulary_choice_correct" : "vocabulary_choice_wrong",
      timestamp: new Date().toISOString(),
      source: "word_training_runtime_v1",
      lessonId: "pre-a1-001",
      taskId: "vocabulary-choice-hello-meaning",
      taskType: "vocabulary_choice",
      targetText: "hello",
      knowledgePointIds: ["kp-pre-a1-001-vocabulary-hello-meaning"],
      suggestedPracticeType: "vocabulary",
      result: {
        selected: selected,
        correct: expectedMeaning,
        isCorrect: correct,
        score: correct ? 1 : 0,
        outcome: correct ? "correct" : "wrong",
        completed: correct
      },
      metadata: {
        targetId: "seed-vocab-001",
        purpose: "diagnostic"
      }
    });
  }

  function createVocabularyPracticeVerticalSlice(config) {
    var raw = config || {};
    var root = raw.root || (typeof window !== "undefined" ? window : null);
    var doc = raw.document || (root && root.document) || null;
    var adapter = raw.adapter || createDefaultAdapter(root);
    var host = raw.host || null;

    function getHost() {
      if (host) return host;
      if (!doc) return null;
      host = doc.getElementById("adaptiveVocabularyPracticeHost");
      if (!host) {
        var practicePage = doc.querySelector(".page-practice[data-page='practice']");
        if (!practicePage) return null;
        host = doc.createElement("section");
        host.id = "adaptiveVocabularyPracticeHost";
        host.className = "adaptive-vocabulary-host";
        var listeningHost = doc.getElementById("adaptiveListeningPracticeHost");
        if (listeningHost && listeningHost.parentNode) listeningHost.parentNode.insertBefore(host, listeningHost.nextSibling);
        else practicePage.appendChild(host);
      }
      return host;
    }

    function isPracticeHomeHost(el) {
      return !!(el && el.closest && el.closest(".page-practice"));
    }

    function showHost(el) {
      if (isPracticeHomeHost(el)) {
        renderUnavailable();
        return false;
      }
      el.hidden = false;
      return true;
    }

    function getTask() {
      var state = adapter && adapter.getRuntimeState ? adapter.getRuntimeState() : null;
      return state && state.session && Array.isArray(state.session.tasks) ? state.session.tasks[0] : null;
    }

    function renderUnavailable() {
      var el = getHost();
      if (!el) return { rendered: false, reason: "missing_host" };
      el.hidden = true;
      el.innerHTML = "";
      return { rendered: true, visible: false };
    }

    function renderEntry(el) {
      if (!showHost(el)) return { rendered: true, visible: false };
      el.innerHTML = [
        '<article class="adaptive-vocabulary-card" data-adaptive-vocabulary-card>',
        '<div class="adaptive-vocabulary-title">单词强化</div>',
        '<p class="adaptive-vocabulary-subtitle">把刚才选错的词义再巩固一次。</p>',
        '<div class="adaptive-vocabulary-actions">',
        '<button class="adaptive-vocabulary-btn" type="button" data-adaptive-vocabulary-start>开始</button>',
        '</div></article>'
      ].join("");
      return { rendered: true, visible: true, mode: "entry" };
    }

    function render() {
      var el = getHost();
      if (!el || !adapter) return { rendered: false, reason: "missing_host_or_adapter" };
      ensureStyles(doc);
      var viewModel = adapter.getVocabularyViewModel();
      if (!viewModel.visible) {
        var opportunity = adapter.inspectVocabularyOpportunity();
        viewModel = adapter.getVocabularyViewModel();
        if (!viewModel.visible && (!opportunity || opportunity.available !== true)) return renderUnavailable();
      }
      if (viewModel.completed) return renderUnavailable();
      if (!viewModel.visible || viewModel.status === "available") return renderEntry(el);
      if (viewModel.deferred) {
        if (!showHost(el)) return { rendered: true, visible: false };
        el.innerHTML = '<article class="adaptive-vocabulary-card"><div class="adaptive-vocabulary-title">' +
          escapeHtml(viewModel.title) + '</div><p class="adaptive-vocabulary-subtitle">' +
          escapeHtml(viewModel.subtitle) + '</p></article>';
        return { rendered: true, visible: true, mode: "deferred" };
      }
      if (viewModel.completed && viewModel.nextActionLabel) {
        if (!showHost(el)) return { rendered: true, visible: false };
        el.innerHTML = [
          '<article class="adaptive-vocabulary-card">',
          '<div class="adaptive-vocabulary-title">', escapeHtml(viewModel.title), '</div>',
          '<p class="adaptive-vocabulary-subtitle">', escapeHtml(viewModel.subtitle), '</p>',
          '<div class="adaptive-vocabulary-feedback ', escapeHtml(viewModel.feedback && viewModel.feedback.type || ""), '">',
          escapeHtml(viewModel.feedback && viewModel.feedback.message || ""), '</div>',
          '<div class="adaptive-vocabulary-actions"><button class="adaptive-vocabulary-btn" type="button" data-adaptive-vocabulary-start>',
          escapeHtml(viewModel.nextActionLabel), '</button></div></article>'
        ].join("");
        return { rendered: true, visible: true, mode: "next" };
      }
      var feedback = viewModel.feedback || {};
      var options = (viewModel.options || []).map(function (option) {
        return '<button class="adaptive-vocabulary-option" type="button" data-adaptive-vocabulary-option="' +
          encodeURIComponent(option) + '"' + (viewModel.completed ? " disabled" : "") + '>' +
          escapeHtml(option) + '</button>';
      }).join("");
      if (!showHost(el)) return { rendered: true, visible: false };
      el.innerHTML = [
        '<article class="adaptive-vocabulary-card">',
        '<div class="adaptive-vocabulary-title">', escapeHtml(viewModel.title), '</div>',
        '<p class="adaptive-vocabulary-subtitle">', escapeHtml(viewModel.prompt || viewModel.instruction || ""), '</p>',
        '<div class="adaptive-vocabulary-options">', options, '</div>',
        '<div class="adaptive-vocabulary-feedback ', escapeHtml(feedback.type || ""), '">', escapeHtml(feedback.message || ""), '</div>',
        '</article>'
      ].join("");
      return { rendered: true, visible: true, mode: "session" };
    }

    function start() {
      var result = adapter ? adapter.startVocabularyPractice() : { started: false, reason: "missing_adapter" };
      render();
      return result;
    }

    function submit(option) {
      var task = getTask();
      if (!adapter || !task) return { submitted: false, reason: "session_not_active" };
      var result = adapter.submitVocabularyAnswer({ sessionId: task.sessionId, taskId: task.taskId, selectedAnswer: option });
      render();
      return result;
    }

    function prepareWordPracticeProbe() {
      if (!doc) return;
      var panel = doc.querySelector('[data-wp-panel="listen"]');
      if (!panel || panel.dataset.vocabChoiceBound === "1") return;
      panel.dataset.vocabChoiceBound = "1";
      var word = panel.querySelector(".wp-word");
      var hint = panel.querySelector(".wp-listen-hint");
      var options = panel.querySelector(".wp-listen-opts");
      if (word) word.textContent = "hello";
      if (hint) hint.textContent = "选择 hello 的中文意思";
      if (options) {
        options.innerHTML = ["你好", "再见", "谢谢", "咖啡"].map(function (item) {
          return '<button type="button" data-vocab-choice-option="' + encodeURIComponent(item) + '">' + escapeHtml(item) + '</button>';
        }).join("");
      }
      panel.addEventListener("click", function (event) {
        var button = event.target.closest && event.target.closest("[data-vocab-choice-option]");
        if (!button) return;
        var selected = decodeURIComponent(button.getAttribute("data-vocab-choice-option") || "");
        createRawVocabularyEvidence(root, selected);
      });
    }

    function bind() {
      var el = getHost();
      if (el && el.dataset.adaptiveVocabularyBound !== "1") {
        el.dataset.adaptiveVocabularyBound = "1";
        el.addEventListener("click", function (event) {
          var startButton = event.target.closest("[data-adaptive-vocabulary-start]");
          if (startButton) {
            event.preventDefault();
            start();
            return;
          }
          var optionButton = event.target.closest("[data-adaptive-vocabulary-option]");
          if (optionButton) {
            event.preventDefault();
            submit(decodeURIComponent(optionButton.getAttribute("data-adaptive-vocabulary-option") || ""));
          }
        });
      }
      if (doc && !doc.__adaptiveVocabularyPageBound) {
        doc.__adaptiveVocabularyPageBound = true;
        doc.addEventListener("click", function (event) {
          var entry = event.target.closest && event.target.closest("[data-target='practice']");
          if (entry) setTimeout(render, 0);
          var vocab = event.target.closest && event.target.closest("[data-target='word-practice'],[data-target='vocab']");
          if (vocab) setTimeout(prepareWordPracticeProbe, 0);
        }, true);
      }
      prepareWordPracticeProbe();
    }

    function mount() {
      bind();
      return render();
    }

    return {
      VOCABULARY_PRACTICE_VERTICAL_SLICE_VERSION: VOCABULARY_PRACTICE_VERTICAL_SLICE_VERSION,
      createVocabularyPracticeVerticalSlice: createVocabularyPracticeVerticalSlice,
      mount: mount,
      render: render,
      start: start,
      submit: submit
    };
  }

  function autoMount() {
    if (typeof window === "undefined" || !window.document) return;
    try {
      var controller = createVocabularyPracticeVerticalSlice({ root: window, document: window.document });
      window.__adaptiveVocabularyPracticeVerticalSlice = controller;
      controller.mount();
    } catch (error) {
      if (window.console && typeof window.console.warn === "function") {
        window.console.warn("Vocabulary practice vertical slice unavailable:", error && error.message || error);
      }
    }
  }

  var api = {
    VOCABULARY_PRACTICE_VERTICAL_SLICE_VERSION: VOCABULARY_PRACTICE_VERTICAL_SLICE_VERSION,
    createVocabularyPracticeVerticalSlice: createVocabularyPracticeVerticalSlice,
    createRawVocabularyEvidence: createRawVocabularyEvidence
  };

  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (typeof window !== "undefined") {
    window.VocabularyPracticeVerticalSlice = api;
    if (window.document && window.document.readyState === "loading") {
      window.document.addEventListener("DOMContentLoaded", autoMount);
    } else {
      autoMount();
    }
  }
})();
