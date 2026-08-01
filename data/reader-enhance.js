/* ── 阅读器五项增强 ──
   1. 左右滑边 → 章节切换
   2. 底部进度条可拖拽
   3. 长按/选中 → 划线 + "加入生词本"
   4. 阅读时长/剩余时间
   5. 真实进度持久化（替换随机数）
──────────────────────────────────────── */

(function() {
  "use strict";

  var readerPage, readerContent;
  var progressBar, progressFill, progressThumb;
  var dragging = false;
  var chapterNav = { prev: null, next: null, label: null };
  var lastActiveTick = 0;
  function getScrollTarget() { return readerContent || readerPage; }
  var touchStartX = 0, touchStartY = 0, touchActive = false;

  /* ── 1. 滑边切换章节 ── */
  function initSwipeChapter() {
    readerContent?.addEventListener("touchstart", function(e) {
      if (e.touches.length !== 1) return;
      touchStartX = e.touches[0].clientX;
      touchStartY = e.touches[0].clientY;
      touchActive = true;
    }, { passive: true });

    readerContent?.addEventListener("touchend", function(e) {
      if (!touchActive) return;
      touchActive = false;
      var dx = (e.changedTouches[0]?.clientX || touchStartX) - touchStartX;
      var dy = Math.abs((e.changedTouches[0]?.clientY || touchStartY) - touchStartY);
      var absDx = Math.abs(dx);
      /* 水平不小于垂直，且水平 > 60px，且从屏幕边缘开始 */
      if (absDx > dy && absDx > 60) {
        if (dx < 0 && touchStartX < window.innerWidth * 0.3) {
          /* 从左边向左滑 → 下一章 */
          chapterNav.next?.click();
        } else if (dx > 0 && touchStartX > window.innerWidth * 0.7) {
          /* 从右边向右滑 → 上一章 */
          chapterNav.prev?.click();
        }
      }
    });
  }

  /* ── 2. 进度条可拖拽 ── */
  function initDraggableProgress() {
    progressBar = document.getElementById("readerProgressBar");
    progressFill = document.getElementById("readerProgressFill");
    progressThumb = document.getElementById("readerProgressThumb");
    if (!progressBar || !readerContent) return;

    /* PC */
    progressBar.addEventListener("mousedown", function(e) {
      jumpToPosition(e.clientX);
      dragging = true;
    });
    document.addEventListener("mousemove", function(e) {
      if (!dragging) return;
      jumpToPosition(e.clientX);
    });
    document.addEventListener("mouseup", function() { dragging = false; });

    /* Mobile */
    progressBar.addEventListener("touchstart", function(e) {
      dragging = true;
      jumpToPosition(e.touches[0].clientX);
    }, { passive: true });
    progressBar.addEventListener("touchmove", function(e) {
      if (!dragging) return;
      jumpToPosition(e.touches[0].clientX);
    }, { passive: true });
    progressBar.addEventListener("touchend", function() { dragging = false; });
  }

  function jumpToPosition(clientX) {
    if (!readerContent || !progressBar) return;
    var barRect = progressBar.getBoundingClientRect();
    var pct = Math.max(0, Math.min(1, (clientX - barRect.left) / barRect.width));
    updateProgressBar(pct);
    var scrollTarget = readerContent || readerPage;
    var pageHeight = scrollTarget.scrollHeight;
    var clientHeight = scrollTarget.clientHeight || window.innerHeight;
    var maxScroll = Math.max(0, pageHeight - clientHeight);
    scrollTarget.scrollTop = pct * maxScroll;
    saveProgress();
  }

  function updateProgressBar(pct) {
    if (progressFill) progressFill.style.width = (pct * 100) + "%";
  }

  /* ── 3. 长按 / 选中 → 听发音 / 划线 / 翻译 / 加入生词本（统一一套逻辑） ── */
  function initTextHighlight() {
    if (!readerContent) return;

    /* 长按：任何单词/文字长按 420ms 后弹统一菜单 */
    var pressTimer = null, pressTarget = null, pressCoords = { x: 0, y: 0 };
    readerContent.addEventListener("pointerdown", function(e) {
      pressTarget = e.target;
      pressCoords = { x: e.clientX, y: e.clientY };
      clearTimeout(pressTimer);
      pressTimer = setTimeout(function() {
        var target = pressTarget;
        /* 已有划线 → 删除划线 + 听发音 + 翻译 + 生词本 */
        var hlEl = target.closest ? target.closest(".reader-highlight") : null;
        if (hlEl) {
          var hlRect = hlEl.getBoundingClientRect();
          showHighlightMenu(hlRect.left + hlRect.width / 2, hlRect.top - 8, hlEl.textContent, null, hlEl);
          return;
        }
        /* .word 重点单词 → 听发音 + 划线 + 翻译 + 生词本 */
        var wordEl = target.closest ? target.closest(".word") : null;
        if (wordEl) {
          var wRect = wordEl.getBoundingClientRect();
          showHighlightMenu(wRect.left + wRect.width / 2, wRect.top - 8, wordEl.textContent, null, null, wordEl);
          return;
        }
        /* 普通文字：优先用已有选区，否则用 caretPosition 在按压点取词 */
        var sel = window.getSelection();
        var text = (sel?.toString() || "").trim();
        if (text && text.length >= 2) {
          var range = sel.getRangeAt(0);
          var rect = range.getBoundingClientRect();
          showHighlightMenu(rect.left + rect.width / 2, rect.top - 8, text, range, null, null);
          return;
        }
        /* 长按普通文字时主动取按压点所在单词 */
        var wordInfo = getWordAtPoint(pressCoords.x, pressCoords.y);
        if (wordInfo && wordInfo.text && wordInfo.text.length >= 1) {
          showHighlightMenu(wordInfo.rect.left + wordInfo.rect.width / 2, wordInfo.rect.top - 8, wordInfo.text, wordInfo.range, null, null);
        }
      }, 420);
    });

    /* pointerup：仅用于取消长按计时（长按已处理则不再弹菜单） */
    readerContent.addEventListener("pointerup", function() {
      clearTimeout(pressTimer);
    });
    readerContent.addEventListener("pointercancel", function() { clearTimeout(pressTimer); });
    readerContent.addEventListener("pointerleave", function() { clearTimeout(pressTimer); });
    /* 滚动时取消长按 */
    readerContent.addEventListener("scroll", function() {
      clearTimeout(pressTimer);
      removeHighlightMenu();
      removeTranslateBubble();
    }, { passive: true });

    /* 点击其他地方收起 —— 只注册一次 */
    if (!document._hlMenuListenerAdded) {
      document._hlMenuListenerAdded = true;
      document.addEventListener("pointerdown", function(e) {
        if (!e.target.closest(".highlight-menu") && !e.target.closest(".reader-translate-bubble")) {
          removeHighlightMenu();
          removeTranslateBubble();
        }
      });
    }
  }

  function showHighlightMenu(x, y, text, savedRange, highlightEl, wordEl) {
    removeHighlightMenu();
    var menu = document.createElement("div");
    menu.className = "highlight-menu";
    /* 统一菜单：听发音 + 划线/删除划线 + 翻译 + 加入生词本 */
    var html = '<button data-hl-act="speak">听发音</button>';
    if (highlightEl) {
      html += '<button data-hl-act="remove">删除划线</button>';
    } else {
      html += '<button data-hl-act="underline">划线</button>';
    }
    html += '<button data-hl-act="translate">翻译</button><button data-hl-act="vocab">加入生词本</button>';
    menu.innerHTML = html;
    menu.style.left = x + "px";
    menu.style.top = y + "px";
    document.body.appendChild(menu);

    /* 边界约束：菜单不超出屏幕左右边缘，且保证在 phone 容器内 */
    var mw = menu.offsetWidth;
    var phoneRect = document.querySelector(".phone")?.getBoundingClientRect();
    var minLeft = phoneRect ? phoneRect.left + 8 : 8;
    var maxLeft = (phoneRect ? phoneRect.right : window.innerWidth) - mw - 8;
    var cx = x + 0; /* x 就是菜单的中心点 */
    /* 将中心点约束到 [minLeft + mw/2, maxLeft + mw/2] */
    var clampedCx = Math.max(minLeft + mw / 2, Math.min(cx, maxLeft + mw / 2));
    menu.style.left = clampedCx + "px";

    requestAnimationFrame(function() { menu.classList.add("show"); });

    /* 阻止点击菜单时折叠文本选区 */
    menu.addEventListener("pointerdown", function(e) { e.preventDefault(); });

    menu.addEventListener("click", function(e) {
      var act = e.target.dataset?.hlAct;
      if (!act) return;
      var range = savedRange;

      if (act === "speak") {
        speakWord(text);
      } else if (act === "underline") {
        /* 划线：优先用 range，其次用 wordEl */
        if (range && !range.collapsed) {
          var span = document.createElement("span");
          span.className = "reader-highlight";
          span.textContent = range.toString();
          range.deleteContents();
          range.insertNode(span);
        } else if (wordEl && wordEl.parentNode) {
          var wSpan = document.createElement("span");
          wSpan.className = "reader-highlight";
          wSpan.textContent = wordEl.textContent;
          wordEl.parentNode.replaceChild(wSpan, wordEl);
        }
      } else if (act === "remove") {
        /* 删除划线：把 span 还原为纯文本 */
        if (highlightEl && highlightEl.parentNode) {
          var parent = highlightEl.parentNode;
          parent.replaceChild(document.createTextNode(highlightEl.textContent), highlightEl);
          parent.normalize();
        }
      } else if (act === "translate") {
        translateWord(text, x, y);
      }
      if (act === "vocab") {
        if (typeof window.recordReadingNewWord === "function") {
          var result = window.recordReadingNewWord({ word: text, translation: "" });
          var feedbackMsg = "";
          if (result && result.added) {
            feedbackMsg = "已加入生词本";
          } else if (result && result.duplicate) {
            feedbackMsg = "已在生词本";
          } else if (result && result.reason === "missing_article_id") {
            feedbackMsg = "暂时无法识别当前文章，请重新打开后再试";
          } else {
            feedbackMsg = "加入失败，请重试";
          }
          if (typeof window.showToast === "function" && feedbackMsg) {
            window.showToast(feedbackMsg, 2000);
          }
        }
      }
      var sel = window.getSelection();
      sel?.removeAllRanges();
      removeHighlightMenu();
    });
  }

  function removeHighlightMenu() {
    document.querySelectorAll(".highlight-menu").forEach(function(m) { m.remove(); });
  }

  /* ── 根据坐标取按压点所在单词及其 Range ── */
  function getWordAtPoint(x, y) {
    /* 兼容标准 API 与 webkit 前缀 */
    var pos = null;
    if (document.caretPositionFromPoint) {
      pos = document.caretPositionFromPoint(x, y);
    } else if (document.caretRangeFromPoint) {
      var r = document.caretRangeFromPoint(x, y);
      if (r) pos = { offsetNode: r.startContainer, offset: r.startOffset };
    }
    if (!pos || !pos.offsetNode || pos.offsetNode.nodeType !== 3) return null;

    var node = pos.offsetNode;
    var offset = pos.offset;
    var data = node.data || "";
    /* 单词边界：非字母数字撇号 */
    var isWordChar = function(c) { return /[A-Za-z0-9'\-]/.test(c); };
    var start = offset;
    while (start > 0 && isWordChar(data[start - 1])) start--;
    var end = offset;
    while (end < data.length && isWordChar(data[end])) end++;
    if (end <= start) return null;

    var word = data.slice(start, end);
    var range = document.createRange();
    range.setStart(node, start);
    range.setEnd(node, end);
    var rect = range.getBoundingClientRect();
    return { text: word, range: range, rect: rect };
  }

  /* ── 听发音：使用浏览器内置语音合成 ── */
  function speakWord(text) {
    if (typeof window.speechSynthesis === "undefined") {
      if (typeof showToast === "function") showToast("当前环境不支持发音", 2000);
      return;
    }
    var word = (text || "").trim();
    if (!word) return;
    window.speechSynthesis.cancel();
    var utter = new SpeechSynthesisUtterance(word);
    utter.lang = "en-US";
    utter.rate = 0.9;
    window.speechSynthesis.speak(utter);
  }

  /* ── 翻译：查 mockDictionary 并弹气泡 ── */
  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, function(c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  function translateWord(text, x, y) {
    var dict = (typeof mockDictionary !== "undefined") ? mockDictionary : null;
    if (!dict) {
      if (typeof showToast === "function") showToast("翻译服务暂不可用", 2000);
      return;
    }
    var key = text.toLowerCase().trim();
    var entry = dict[key];
    /* 整段查不到时，退而取第一个单词 */
    if (!entry) {
      var firstWord = key.replace(/[^a-z'\s]/gi, "").trim().split(/\s+/)[0];
      if (firstWord && firstWord !== key) entry = dict[firstWord];
    }
    if (entry) {
      showTranslateBubble(x, y, text, entry);
    } else if (typeof showToast === "function") {
      showToast("暂无「" + text + "」的翻译", 2500);
    }
  }

  function showTranslateBubble(x, y, word, entry) {
    removeTranslateBubble();
    var bubble = document.createElement("div");
    bubble.className = "reader-translate-bubble";
    var html = '<div class="rtb-head">' + escapeHtml(word) + '</div>';
    if (entry.phonetic) html += '<div class="rtb-phonetic">' + escapeHtml(entry.phonetic) + '</div>';
    html += '<div class="rtb-meaning">' + escapeHtml(entry.meaning || entry.zh || "暂无释义") + '</div>';
    bubble.innerHTML = html;
    document.body.appendChild(bubble);
    /* 边界约束：以 phone 容器或屏幕为边界 */
    var bw = bubble.offsetWidth || 200;
    var phoneRect = document.querySelector(".phone")?.getBoundingClientRect();
    var minLeft = phoneRect ? phoneRect.left + 8 : 8;
    var maxLeft = (phoneRect ? phoneRect.right : window.innerWidth) - bw - 8;
    var left = Math.max(minLeft, Math.min(x - bw / 2, maxLeft));
    bubble.style.left = left + "px";
    bubble.style.top = y + "px";
    requestAnimationFrame(function() { bubble.classList.add("show"); });
  }

  function removeTranslateBubble() {
    document.querySelectorAll(".reader-translate-bubble").forEach(function(b) { b.remove(); });
  }

  /* ── 4. 阅读时长 → 预计剩余 ── */
  var readStartTime = 0, lastKnownProgress = 0, etaEl;

  function initReadingTime() {
    if (!readerContent) return;
    readerContent.querySelector(".reader-eta")?.remove();
    etaEl = document.createElement("div");
    etaEl.className = "reader-eta";
    etaEl.textContent = "预计 3 分钟";
    readerContent.appendChild(etaEl);

    /* 滚动 → 更新进度 + 算速度 */
    getScrollTarget()?.addEventListener("scroll", updateETA, { passive: true });
  }

  function updateETA() {
    var scrollTarget = getScrollTarget();
    var pageHeight = scrollTarget?.scrollHeight || 1;
    var clientHeight = scrollTarget?.clientHeight || window.innerHeight;
    var scrollTop = scrollTarget?.scrollTop || 0;
    var maxScroll = Math.max(1, pageHeight - clientHeight);
    var pct = Math.min(1, scrollTop / maxScroll);

    if (readStartTime === 0 && pct > 0) readStartTime = Date.now();
    var elapsed = Math.max(1, (Date.now() - readStartTime) / 60000);
    var speed = pct / elapsed; /* percent per minute */
    var remaining = speed > 0.001 ? (1 - pct) / speed : 0;
    if (etaEl) {
      if (remaining < 0.5) etaEl.textContent = "已读完";
      else if (remaining < 1) etaEl.textContent = "不到 1 分钟";
      else etaEl.textContent = "预计 " + Math.ceil(remaining) + " 分钟";
    }
    lastKnownProgress = pct;
  }

  /* ── 5. 真实进度 → STORE + 继续阅读卡片 ── */
  function getScrollTarget() { return readerContent || readerPage; }

  function getCurrentArticleId() {
    var title = document.querySelector(".page-reader .sub-nav strong")?.textContent || "";
    var articles = window.ReadingContentRegistry?.getAllReadingArticles?.() || [];
    var current = articles.find(function(article) { return article.title === title; });
    return current?.id || "";
  }

  function saveProgress() {
    var scrollTarget = getScrollTarget();
    var pageHeight = scrollTarget?.scrollHeight || 1;
    var clientHeight = scrollTarget?.clientHeight || window.innerHeight;
    var scrollTop = scrollTarget?.scrollTop || 0;
    var maxScroll = Math.max(1, pageHeight - clientHeight);
    var pct = Math.round(Math.min(100, (scrollTop / maxScroll) * 100));
    var articleId = getCurrentArticleId();
    var stateApi = window.ReadingUserState;
    if (articleId && stateApi) {
      var previous = stateApi.loadReadingUserState();
      var wasCompleted = !!previous.articles?.[articleId]?.completedAt;
      var timestamp = new Date().toISOString();
      var next = stateApi.recordReadingProgress({ state: previous, articleId: articleId, progressPercent: pct, timestamp: timestamp });
      stateApi.saveReadingUserState(next);
      window.LearningContextLinker?.recordActivity?.("reading_progress", { targetId: articleId, progressPercent: pct, source: "reader_runtime_v1" });
      if (pct >= 95 && !wasCompleted) window.LearningContextLinker?.recordActivity?.("reading_completed", { targetId: articleId, progressPercent: 100, completion: true, source: "reader_runtime_v1" });
    }
    updateContinueReadingCard(document.querySelector(".page-reader .sub-nav strong")?.textContent || "", pct);
    if (typeof AppState !== "undefined") AppState.set("readingProgress", pct);
  }

  function recordActiveReadingTime() {
    if (!readerPage?.classList.contains("active") || document.hidden) { lastActiveTick = 0; return; }
    var articleId = getCurrentArticleId();
    var now = Date.now();
    if (!articleId) { lastActiveTick = now; return; }
    if (lastActiveTick) {
      var seconds = Math.floor((now - lastActiveTick) / 1000);
      if (seconds > 0 && window.ReadingUserState) {
        var api = window.ReadingUserState;
        api.saveReadingUserState(api.recordReadingSeconds({ state: api.loadReadingUserState(), articleId: articleId, seconds: seconds, timestamp: new Date(now).toISOString() }));
      }
    }
    lastActiveTick = now;
  }

  function updateContinueReadingCard(title, pct) {
    if (!title) return;
    var titleEl = document.querySelector(".continue-reading .cr-body h2");
    var progEl = document.querySelector(".continue-reading .cr-progress");
    var labelEl = document.querySelector(".continue-reading .cr-label");
    if (titleEl) titleEl.textContent = title;
    if (progEl) progEl.textContent = "读到 " + pct + "%";
    if (labelEl) labelEl.textContent = "继续阅读";
    /* update reading-stats */
    var statPct = document.querySelector(".reading-stats article:first-child strong");
    if (statPct) statPct.textContent = pct + "%";
  }

  function loadStoredProgress() {
    var articleId = getCurrentArticleId();
    var state = window.ReadingUserState?.loadReadingUserState?.() || {};
    var pct = Number(state.articles?.[articleId]?.progressPercent || 0);
    updateProgressBar(pct / 100);
    delay.delay(300).then(function() {
      var scrollTarget = getScrollTarget();
      var pageHeight = scrollTarget?.scrollHeight || 1;
      var clientHeight = scrollTarget?.clientHeight || window.innerHeight;
      var maxScroll = Math.max(0, pageHeight - clientHeight);
      if (maxScroll > 0 && scrollTarget) scrollTarget.scrollTop = (pct / 100) * maxScroll;
    });
    return pct;
  }

  /* ── 定期存进度（用 delay.debounce） ── */
  var scheduleSave = (typeof delay !== "undefined")
    ? delay.debounce(saveProgress, 1000)
    : function() { clearTimeout(this._t); this._t = setTimeout(saveProgress, 1000); };

  /* ── 入口：在 app.js 加载后初始化 ── */
  function init() {
    readerPage = document.querySelector(".page-reader");
    readerContent = document.getElementById("reader-text");
    if (!readerPage || !readerContent) return;

    chapterNav.prev = document.getElementById("prevChapterBtn");
    chapterNav.next = document.getElementById("nextChapterBtn");
    chapterNav.label = document.getElementById("chapterLabel");

    loadStoredProgress();
    initSwipeChapter();
    initDraggableProgress();
    initTextHighlight();
    initReadingTime();
    /* 滚动时更新进度条 + 存进度 */
    getScrollTarget().addEventListener("scroll", function() {
      var scrollTarget = readerContent || readerPage;
      var pageHeight = scrollTarget.scrollHeight - scrollTarget.clientHeight;
      if (pageHeight > 0) {
        updateProgressBar(scrollTarget.scrollTop / pageHeight);
      }
      updateETA();
      scheduleSave();
      recordActiveReadingTime();
    }, { passive: true });

    /* 章节切换时存旧进度 */
    chapterNav.prev?.addEventListener("click", scheduleSave);
    chapterNav.next?.addEventListener("click", scheduleSave);
    document.querySelector(".page-reader .back-button")?.addEventListener("click", scheduleSave);
    document.addEventListener("visibilitychange", recordActiveReadingTime);
    setInterval(recordActiveReadingTime, 15000);
  }

  /* 等待 app.js 加载完毕 */
  var _poll = setInterval(function() {
    try {
      if (typeof switchPage === "function") {
        clearInterval(_poll);
        init();

        /* hook into pageHooks.reader.onEnter for page re-entry */
        if (pageHooks && pageHooks.reader) {
          var orig = pageHooks.reader.onEnter;
          pageHooks.reader.onEnter = function() {
            if (orig) orig();
            readerPage = document.querySelector(".page-reader");
            readerContent = document.getElementById("reader-text");
            if (readerPage && readerContent) {
              loadStoredProgress();
              updateETA();
              /* 不重复调用 initSwipeChapter / initDraggableProgress / initTextHighlight */
            }
          };
        }
      }
    } catch(e) {
      // 静默忽略，避免刷屏
    }
  }, 100);
  
  /* 最多轮询 30 秒，防止无限报错 */
  setTimeout(function() { clearInterval(_poll); }, 30000);
})();
