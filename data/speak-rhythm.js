/* ── Falou 式等级节奏 ──
   stages 按渐进顺序定义，每个 stage 在 speakSequence 中按等级重复：
     Pre-A1: 每条 3 遍（逐词磨嘴）  A1: 每条 2 遍（巩固）  A2+: 每条 1 遍
────────────────────────────────────── */

var LEVEL_RHYTHM = { "Pre-A1": { repeat: 2 }, "A1": { repeat: 1 }, "A2": { repeat: 0 }, "B1": { repeat: 0 }, "B2": { repeat: 0 } };

function getCurrentLevelRhythm() {
  var lv = (typeof STORE !== "undefined") ? STORE.get(STORE.KEYS.USER_LEVEL) : null;
  return LEVEL_RHYTHM[lv || "A1"] || LEVEL_RHYTHM.A1;
}

function buildSpeakSequence(theme) {
  var rhythm = getCurrentLevelRhythm();
  var stages = theme.stages || [];
  var seq = [];
  var labels = { word: "跟读单词", phrase: "跟读词组", sentence: "跟读句子", full: "完整表达", natural: "自然说出" };

  for (var i = 0; i < stages.length; i++) {
    var s = stages[i];
    for (var r = 0; r <= rhythm.repeat; r++) {
      seq.push({
        type: s.type, text: s.text,
        label: r === 0 ? (labels[s.type] || "跟读") : "再来一次",
        hint: s.hint || s.trans || ""
      });
    }
  }
  return seq;
}

(function() {
  var _poll = setInterval(function() {
    try {
      if (typeof resetSpeakFlow === "function" && typeof speakSequence !== "undefined" && speakSequence) {
        clearInterval(_poll);
        var _orig = resetSpeakFlow;
        resetSpeakFlow = function() {
          try {
            var saved = (typeof STORE !== "undefined" && STORE)
              ? STORE.getJSON(STORE.KEYS.CURRENT_THEME)
              : JSON.parse(localStorage.getItem("yks_current_theme") || "{}");
            var themes = window._lessonThemes || [];
            if (saved && saved.theme && themes.length > 0) {
              var theme = themes.find(function(t) { return t.theme === saved.theme; });
              if (theme && theme.stages && theme.stages.length > 0) {
                var seq = buildSpeakSequence(theme);
                speakSequence.length = 0;
                for (var i = 0; i < seq.length; i++) speakSequence.push(seq[i]);
              }
            }
          } catch(e) {}
          return _orig();
        };
      }
    } catch(e) {
      // 静默忽略，避免刷屏
    }
  }, 100);
  
  /* 最多轮询 30 秒，防止无限报错 */
  setTimeout(function() { clearInterval(_poll); }, 30000);
})();
