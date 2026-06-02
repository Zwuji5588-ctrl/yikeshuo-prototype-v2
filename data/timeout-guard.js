/* ── 消除高风险 setTimeout 链 + 全面接入 AppState ──
   只 monkey-patch，不动 app.js 本体
──────────────────────────────────────────────── */

(function() {
  "use strict";

  /* ═══════════════ Toast 安全封装 ═══════════════ */
  function safeToast(msg, duration) {
    if (typeof duration !== "number") duration = 2200;
    var toast = document.createElement("div");
    toast.className = "makeup-toast";
    toast.textContent = msg;
    toast.setAttribute("role", "status");
    document.querySelector(".screen")?.appendChild(toast);
    requestAnimationFrame(function() {
      toast.classList.add("show");
      delay.delay(duration).then(function() {
        toast.classList.remove("show");
        delay.delay(400).then(function() { toast.remove(); });
      });
    });
  }
  window._safeToast = safeToast;

  /* ═══════════════ 替换 app.js 中 showToast 的嵌套链 ═══════════════ */
  function patchToast() {
    if (typeof showToast === "function" && !showToast._patched) {
      var _st = showToast;
      showToast = function(msg, dur) {
        if (typeof delay !== "undefined" && typeof STORE !== "undefined") {
          /* 用 delay 驱动的安全版本替代嵌套 setTimeout */
          var toast = document.createElement("div");
          toast.className = "makeup-toast";
          toast.textContent = msg;
          toast.setAttribute("role", "status");
          document.querySelector(".screen")?.appendChild(toast);
          requestAnimationFrame(function() {
            toast.classList.add("show");
            delay.delay(dur || 2200).then(function() {
              toast.classList.remove("show");
              delay.delay(400).then(function() { toast.remove(); });
            });
          });
          return;
        }
        return _st(msg, dur);
      };
      showToast._patched = true;
    }
  }

  /* ═══════════════ AppState 全变量同步 ═══════════════ */
  function syncAllState() {
    if (typeof AppState === "undefined") return;

    /* switchPage → 同步当前页 + lesson 状态 + vocab 状态 */
    if (typeof switchPage === "function" && !switchPage._patched) {
      try {
        var _sp = switchPage;
        var switchPagePatched = function(target, opts) {
          if (typeof AppState !== "undefined") {
            var snapshot = {
              currentPage: target,
              lessonStep:       (typeof lessonStep       !== "undefined") ? lessonStep       : AppState.get("lessonStep"),
              lessonLowScoreCount: (typeof lessonLowScoreCount !== "undefined") ? lessonLowScoreCount : AppState.get("lessonLowScoreCount"),
              speakIndex:       (typeof speakIndex       !== "undefined") ? speakIndex       : AppState.get("speakIndex"),
              step2Complete:    (typeof step2Complete    !== "undefined") ? step2Complete    : AppState.get("step2Complete"),
              coachBaseScore:   (typeof coachBaseScore   !== "undefined") ? coachBaseScore   : AppState.get("coachBaseScore"),
              vocabReviewIndex: (typeof vocabReviewIndex !== "undefined") ? vocabReviewIndex : AppState.get("vocabReviewIndex"),
              vocabKnown:       (typeof vocabKnown       !== "undefined") ? vocabKnown       : AppState.get("vocabKnown"),
              vocabUnknown:     (typeof vocabUnknown     !== "undefined") ? vocabUnknown     : AppState.get("vocabUnknown"),
              onboardingIndex:  (typeof onboardingIndex  !== "undefined") ? onboardingIndex  : AppState.get("onboardingIndex"),
              quizIndex:        (typeof quizIndex        !== "undefined") ? quizIndex        : AppState.get("quizIndex"),
              quizResultLevel:  (typeof quizResultLevel  !== "undefined") ? quizResultLevel  : AppState.get("quizResultLevel"),
              listenActive:     (typeof listenActive     !== "undefined") ? listenActive     : AppState.get("listenActive"),
              currentChapter:   (typeof currentChapter   !== "undefined") ? currentChapter   : AppState.get("currentChapter"),
            };
            AppState.batch(snapshot);
          }
          return _sp(target, opts);
        };
        window.switchPage = switchPagePatched;
        switchPage._patched = true;
      } catch (e) {
        console.warn("Cannot patch switchPage (const declared), skipping:", e);
      }
    }

    /* advanceLessonStep → 同步 lessonStep */
    if (typeof advanceLessonStep === "function" && !advanceLessonStep._patched) {
      try {
        var _als = advanceLessonStep;
        var advanceLessonStepPatched = function() {
          var step = (typeof lessonStep !== "undefined") ? lessonStep : AppState.get("lessonStep");
          if (typeof AppState !== "undefined") AppState.set("lessonStep", step);
          var result = _als();
          /* 调用后重新同步 */
          if (typeof lessonStep !== "undefined") AppState.set("lessonStep", lessonStep);
          return result;
        };
        window.advanceLessonStep = advanceLessonStepPatched;
        advanceLessonStep._patched = true;
      } catch (e) {
        console.warn("Cannot patch advanceLessonStep (const declared), skipping:", e);
      }
    }

    /* advanceWP → 同步 vocabKnown/vocabUnknown */
    if (typeof advanceWP === "function" && !advanceWP._patched) {
      try {
        var _awp = advanceWP;
        var advanceWPPatched = function() {
          if (typeof AppState !== "undefined") {
            AppState.batch({
              vocabKnown:   (typeof vocabKnown   !== "undefined") ? vocabKnown   : AppState.get("vocabKnown"),
              vocabUnknown: (typeof vocabUnknown !== "undefined") ? vocabUnknown : AppState.get("vocabUnknown"),
              vocabReviewIndex: (typeof vocabReviewIndex !== "undefined") ? vocabReviewIndex : AppState.get("vocabReviewIndex"),
            });
          }
          return _awp();
        };
        window.advanceWP = advanceWPPatched;
        advanceWP._patched = true;
      } catch (e) {
        console.warn("Cannot patch advanceWP (const declared), skipping:", e);
      }
    }

    /* setOnboardingStep → 同步 onboardingIndex */
    if (typeof setOnboardingStep === "function" && !setOnboardingStep._patched) {
      try {
        var _sos = setOnboardingStep;
        var setOnboardingStepPatched = function(idx) {
          if (typeof AppState !== "undefined") AppState.set("onboardingIndex", idx);
          return _sos(idx);
        };
        window.setOnboardingStep = setOnboardingStepPatched;
        setOnboardingStep._patched = true;
      } catch (e) {
        console.warn("Cannot patch setOnboardingStep (const declared), skipping:", e);
      }
    }

    /* finishOnboarding → 同步 quizResultLevel */
    if (typeof finishOnboarding === "function" && !finishOnboarding._patched) {
      try {
        var _fo = finishOnboarding;
        var finishOnboardingPatched = function() {
          if (typeof AppState !== "undefined") AppState.set("quizResultLevel", (typeof quizResultLevel !== "undefined") ? quizResultLevel : AppState.get("quizResultLevel"));
          return _fo();
        };
        window.finishOnboarding = finishOnboardingPatched;
        finishOnboarding._patched = true;
      } catch (e) {
        console.warn("Cannot patch finishOnboarding (const declared), skipping:", e);
      }
    }

    /* updateFlashCard → 同步 vocabReviewIndex */
    if (typeof updateFlashCard === "function" && !updateFlashCard._patched) {
      try {
        var _ufc = updateFlashCard;
        var updateFlashCardPatched = function() {
          if (typeof AppState !== "undefined") {
            AppState.batch({
              vocabReviewIndex: (typeof vocabReviewIndex !== "undefined") ? vocabReviewIndex : AppState.get("vocabReviewIndex"),
              vocabKnown:       (typeof vocabKnown       !== "undefined") ? vocabKnown       : AppState.get("vocabKnown"),
              vocabUnknown:     (typeof vocabUnknown     !== "undefined") ? vocabUnknown     : AppState.get("vocabUnknown"),
            });
          }
          return _ufc();
        };
        window.updateFlashCard = updateFlashCardPatched;
        updateFlashCard._patched = true;
      } catch (e) {
        console.warn("Cannot patch updateFlashCard (const declared), skipping:", e);
      }
    }
  }

  /* ═══════════════ 语音合成节流 ═══════════════ */
  function throttleSpeak() {
    if (typeof speechSynthesis === "undefined") return;
    var lastSpeak = 0;
    if (!SpeechSynthesisUtterance.prototype._patched) {
      var orig = speechSynthesis.speak;
      speechSynthesis.speak = function(utterance) {
        var now = Date.now();
        var gap = 800;
        if (now - lastSpeak < gap) {
          speechSynthesis.cancel();
          delay.delay(gap - (now - lastSpeak)).then(function() {
            lastSpeak = Date.now();
            orig.call(speechSynthesis, utterance);
          });
          return;
        }
        lastSpeak = now;
        speechSynthesis.cancel();
        orig.call(speechSynthesis, utterance);
      };
      SpeechSynthesisUtterance.prototype._patched = true;
    }
  }

  /* ═══════════════ 入口 ═══════════════ */
  var _poll = setInterval(function() {
    if (typeof switchPage === "function" && typeof delay !== "undefined") {
      clearInterval(_poll);
      syncAllState();
      patchToast();
      throttleSpeak();

      /* 注册 AppState 初始快照 */
      if (typeof AppState !== "undefined") {
        AppState.batch({
          currentPage:   (typeof currentPage   !== "undefined") ? currentPage   : AppState.get("currentPage"),
          lessonStep:    (typeof lessonStep    !== "undefined") ? lessonStep    : AppState.get("lessonStep"),
          speakIndex:    (typeof speakIndex    !== "undefined") ? speakIndex    : AppState.get("speakIndex"),
          quizIndex:     (typeof quizIndex     !== "undefined") ? quizIndex     : AppState.get("quizIndex"),
          onboardingIndex: (typeof onboardingIndex !== "undefined") ? onboardingIndex : AppState.get("onboardingIndex"),
          vocabReviewIndex: (typeof vocabReviewIndex !== "undefined") ? vocabReviewIndex : AppState.get("vocabReviewIndex"),
          currentChapter: (typeof currentChapter !== "undefined") ? currentChapter : AppState.get("currentChapter"),
          listenActive:  (typeof listenActive  !== "undefined") ? listenActive  : AppState.get("listenActive"),
          coachBaseScore: (typeof coachBaseScore !== "undefined") ? coachBaseScore : AppState.get("coachBaseScore"),
        });
      }
    }
  }, 100);
})();
