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
  var progressKey = "yks_reader_progress";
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
    var pageHeight = readerPage?.scrollHeight || readerContent.scrollHeight;
    var clientHeight = readerPage?.clientHeight || window.innerHeight;
    var maxScroll = Math.max(0, pageHeight - clientHeight);
    (readerPage || readerContent).scrollTop = pct * maxScroll;
    saveProgress();
  }

  function updateProgressBar(pct) {
    if (progressFill) progressFill.style.width = (pct * 100) + "%";
  }

  /* ── 3. 选中文字 → 划线 + 加入生词本 ── */
  function initTextHighlight() {
    if (!readerContent) return;

    /* 选中后弹操作按钮 */
    readerContent.addEventListener("pointerup", function(e) {
      setTimeout(function() {
        var sel = window.getSelection();
        var text = (sel?.toString() || "").trim();
        if (!text || text.length < 2) {
          removeHighlightMenu();
          return;
        }
        var range = sel.getRangeAt(0);
        var rect = range.getBoundingClientRect();
        showHighlightMenu(rect.left + rect.width / 2, rect.top - 8, text);
      }, 50);
    });

    /* 点击其他地方收起 —— 只注册一次 */
    if (!document._hlMenuListenerAdded) {
      document._hlMenuListenerAdded = true;
      document.addEventListener("pointerdown", function(e) {
        if (!e.target.closest(".highlight-menu")) removeHighlightMenu();
      });
    }
  }

  function showHighlightMenu(x, y, text) {
    removeHighlightMenu();
    var menu = document.createElement("div");
    menu.className = "highlight-menu";
    menu.innerHTML = '<button data-hl-act="underline">划线</button><button data-hl-act="vocab">加入生词本</button>';
    menu.style.left = x + "px";
    menu.style.top = y + "px";
    document.body.appendChild(menu);
    requestAnimationFrame(function() { menu.classList.add("show"); });

    menu.addEventListener("click", function(e) {
      var act = e.target.dataset?.hlAct;
      if (!act) return;
      var sel = window.getSelection();
      var range = sel?.rangeCount > 0 ? sel.getRangeAt(0) : null;

      if (act === "underline") {
        if (range) {
          var span = document.createElement("span");
          span.className = "reader-highlight";
          span.textContent = range.toString();
          range.deleteContents();
          range.insertNode(span);
        }
      }
      if (act === "vocab") {
        if (typeof wordTrack === "function") {
          wordTrack(text, "", "reading", false);
        }
      }
      sel?.removeAllRanges();
      removeHighlightMenu();
    });
  }

  function removeHighlightMenu() {
    document.querySelectorAll(".highlight-menu").forEach(function(m) { m.remove(); });
  }

  /* ── 4. 阅读时长 → 预计剩余 ── */
  var readStartTime = 0, lastKnownProgress = 0, etaEl;

  function initReadingTime() {
    if (!readerContent) return;
    etaEl = document.createElement("div");
    etaEl.className = "reader-eta";
    etaEl.textContent = "预计 3 分钟";
    readerContent.parentNode?.insertBefore(etaEl, readerContent.nextSibling);

    /* 滚动 → 更新进度 + 算速度 */
    readerPage?.addEventListener("scroll", updateETA, { passive: true });
  }

  function updateETA() {
    var pageHeight = readerPage?.scrollHeight || readerContent?.scrollHeight || 1;
    var clientHeight = readerPage?.clientHeight || window.innerHeight;
    var scrollTop = (readerPage || readerContent).scrollTop;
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
  var progressKey = "yks_reader_progress";

  function saveProgress() {
    var pageHeight = readerPage?.scrollHeight || readerContent?.scrollHeight || 1;
    var clientHeight = readerPage?.clientHeight || window.innerHeight;
    var scrollTop = (readerPage || readerContent).scrollTop;
    var maxScroll = Math.max(1, pageHeight - clientHeight);
    var pct = Math.round(Math.min(100, (scrollTop / maxScroll) * 100));
    var articleTitle = document.querySelector(".page-reader .sub-nav strong")?.textContent || "";
    var data = (typeof STORE !== "undefined") ? STORE.getJSON(progressKey, {}) : {};
    data[articleTitle] = pct;
    if (typeof STORE !== "undefined") STORE.setJSON(progressKey, data);
    updateContinueReadingCard(articleTitle, pct);
    if (typeof AppState !== "undefined") AppState.set("readingProgress", pct);
  }

  function updateContinueReadingCard(title, pct) {
    if (!title) return;
    var titleEl = document.querySelector(".continue-reading .cr-body h2");
    var progEl = document.querySelector(".continue-reading .cr-progress");
    if (titleEl) titleEl.textContent = title;
    if (progEl) progEl.textContent = "读到 " + pct + "%";
    /* update reading-stats */
    var statPct = document.querySelector(".reading-stats article:first-child strong");
    if (statPct) statPct.textContent = pct + "%";
  }

  function loadStoredProgress() {
    var articleTitle = document.querySelector(".page-reader .sub-nav strong")?.textContent || "";
    var data = (typeof STORE !== "undefined") ? STORE.getJSON(progressKey, {}) : {};
    var pct = data[articleTitle] || 22;
    updateProgressBar(pct / 100);
    delay.delay(300).then(function() {
      var pageHeight = readerPage?.scrollHeight || readerContent?.scrollHeight || 1;
      var clientHeight = readerPage?.clientHeight || window.innerHeight;
      var maxScroll = Math.max(0, pageHeight - clientHeight);
      if (maxScroll > 0) (readerPage || readerContent).scrollTop = (pct / 100) * maxScroll;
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
    
    /* 点击文章中间位置显示/隐藏导航栏 */
    readerContent.addEventListener("click", function(e) {
      /* 排除按钮、链接、单词、面板等元素 */
      if (e.target.closest("button, a, .word, #readerAaPanel, #longpress-menu")) return;
      if (typeof toggleReaderUIVisibility === "function") {
        toggleReaderUIVisibility(e);
      } else {
        /* 备用方案：直接切换 UI 可见性 */
        if (readerPage.classList.contains("reader-ui-visible")) {
          readerPage.classList.remove("reader-ui-visible");
        } else {
          readerPage.classList.add("reader-ui-visible");
        }
      }
    });

    /* 滚动时更新进度条 + 存进度 */
    readerPage.addEventListener("scroll", function() {
      var pageHeight = readerPage.scrollHeight - readerPage.clientHeight;
      if (pageHeight > 0) {
        updateProgressBar(readerPage.scrollTop / pageHeight);
      }
      updateETA();
      scheduleSave();
    }, { passive: true });

    /* 章节切换时存旧进度 */
    chapterNav.prev?.addEventListener("click", scheduleSave);
    chapterNav.next?.addEventListener("click", scheduleSave);
    document.querySelector(".page-reader .back-button")?.addEventListener("click", scheduleSave);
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
