(function () {
  "use strict";

  var HOST_ID = "adaptiveGrammarPracticeHost";

  function escapeHtml(value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function getWiring() {
    return typeof window !== "undefined" ? window.PracticeRuntimeWiring : null;
  }

  function ensureHost() {
    var host = document.getElementById(HOST_ID);
    if (host) return host;
    var vocabularyHost = document.getElementById("adaptiveVocabularyPracticeHost");
    var listeningHost = document.getElementById("adaptiveListeningPracticeHost");
    host = document.createElement("section");
    host.id = HOST_ID;
    host.className = "practice-card adaptive-grammar-practice";
    host.hidden = true;
    if (vocabularyHost && vocabularyHost.parentNode) {
      vocabularyHost.parentNode.insertBefore(host, vocabularyHost.nextSibling);
    } else if (listeningHost && listeningHost.parentNode) {
      listeningHost.parentNode.insertBefore(host, listeningHost.nextSibling);
    } else {
      document.body.appendChild(host);
    }
    return host;
  }

  function getViewModel() {
    var wiring = getWiring();
    if (!wiring || typeof wiring.getAdaptiveGrammarViewModel !== "function") {
      return { visible: false, status: "unavailable" };
    }
    return wiring.getAdaptiveGrammarViewModel();
  }

  function inspect() {
    var wiring = getWiring();
    if (!wiring || typeof wiring.getAdaptiveGrammarOpportunity !== "function") {
      return { available: false, reason: "adaptive_grammar_unavailable" };
    }
    return wiring.getAdaptiveGrammarOpportunity();
  }

  function renderOptions(vm) {
    return (vm.options || []).map(function (option) {
      return '<button type="button" class="adaptive-grammar-option" data-grammar-option="' + escapeHtml(option) + '">' +
        escapeHtml(option) +
        "</button>";
    }).join("");
  }

  function renderUnavailable(host) {
    var el = host || ensureHost();
    el.hidden = true;
    el.innerHTML = "";
  }

  function isPracticeHomeHost(el) {
    return !!(el && el.closest && el.closest(".page-practice"));
  }

  function showHost(el) {
    if (isPracticeHomeHost(el)) {
      renderUnavailable(el);
      return false;
    }
    el.hidden = false;
    return true;
  }

  function render(vm) {
    var host = ensureHost();
    if (!vm || vm.visible === false) {
      renderUnavailable(host);
      return;
    }
    if (vm.completed || vm.status === "completed") {
      renderUnavailable(host);
      return;
    }
    if (!showHost(host)) return;
    var feedback = vm.feedback || {};
    var action = "";
    if (vm.flowState === "reassessment_ready" && vm.status === "completed") {
      action = '<button type="button" class="adaptive-grammar-action" data-grammar-action="start">开始复测</button>';
    } else if (vm.flowState === "reinforcement_required" && vm.status === "completed") {
      action = '<button type="button" class="adaptive-grammar-action" data-grammar-action="start">重新强化</button>';
    } else if (vm.status === "idle" || vm.status === "unavailable") {
      action = '<button type="button" class="adaptive-grammar-action" data-grammar-action="start">开始</button>';
    }
    host.innerHTML = [
      '<div class="adaptive-practice-panel">',
      '<div class="adaptive-practice-head">',
      '<h3>' + escapeHtml(vm.title || "语法强化") + '</h3>',
      '<p>' + escapeHtml(vm.subtitle || "") + '</p>',
      '</div>',
      vm.prompt ? '<p class="adaptive-practice-prompt">' + escapeHtml(vm.prompt) + '</p>' : "",
      vm.instruction ? '<p class="adaptive-practice-instruction">' + escapeHtml(vm.instruction) + '</p>' : "",
      vm.options && vm.options.length ? '<div class="adaptive-practice-options">' + renderOptions(vm) + '</div>' : "",
      feedback.message ? '<p class="adaptive-practice-feedback ' + escapeHtml(feedback.type || "") + '">' + escapeHtml(feedback.message) + '</p>' : "",
      '<div class="adaptive-practice-actions">',
      vm.canSubmit ? '<button type="button" class="adaptive-grammar-action" data-grammar-action="submit">提交</button>' : "",
      action,
      '</div>',
      '</div>'
    ].join("");
  }

  function refresh() {
    inspect();
    render(getViewModel());
  }

  function start() {
    var wiring = getWiring();
    if (!wiring || typeof wiring.startAdaptiveGrammarPractice !== "function") return;
    wiring.startAdaptiveGrammarPractice();
    render(getViewModel());
  }

  function submit(host) {
    var selected = host.querySelector(".adaptive-grammar-option.selected");
    var vm = getViewModel();
    if (!selected || !vm.taskId) return;
    var wiring = getWiring();
    if (!wiring || typeof wiring.submitAdaptiveGrammarAnswer !== "function") return;
    wiring.submitAdaptiveGrammarAnswer({
      sessionId: vm.sessionId,
      taskId: vm.taskId,
      selectedAnswer: selected.getAttribute("data-grammar-option")
    });
    render(getViewModel());
  }

  function bind() {
    var host = ensureHost();
    host.addEventListener("click", function (event) {
      var option = event.target.closest(".adaptive-grammar-option");
      if (option) {
        host.querySelectorAll(".adaptive-grammar-option").forEach(function (item) {
          item.classList.remove("selected");
        });
        option.classList.add("selected");
        return;
      }
      var action = event.target.closest("[data-grammar-action]");
      if (!action) return;
      if (action.getAttribute("data-grammar-action") === "start") start();
      if (action.getAttribute("data-grammar-action") === "submit") submit(host);
    });
  }

  function init() {
    if (typeof document === "undefined") return;
    bind();
    refresh();
  }

  var api = {
    init: init,
    refresh: refresh,
    getViewModel: getViewModel
  };

  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (typeof window !== "undefined") {
    window.__adaptiveGrammarPracticeVerticalSlice = api;
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", init);
    } else {
      init();
    }
  }
})();
