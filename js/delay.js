/* ── 可取消的异步延迟 ── */
const delay = (() => {
  /** 基础延迟（可被 AbortController 取消） */
  function delay(ms, controller = null) {
    return new Promise((resolve, reject) => {
      let timer;
      if (controller) {
        controller.signal.addEventListener("abort", () => {
          clearTimeout(timer);
          reject(new DOMException("Aborted", "AbortError"));
        }, { once: true });
      }
      timer = setTimeout(resolve, ms);
    });
  }

  /** 包装 fn 为防抖版本 */
  function debounce(fn, ms) {
    let timer;
    return function(...args) {
      clearTimeout(timer);
      timer = setTimeout(() => fn.apply(this, args), ms);
    };
  }

  /** 包装 fn 为节流版本 */
  function throttle(fn, ms) {
    let last = 0;
    return function(...args) {
      const now = Date.now();
      if (now - last >= ms) { last = now; fn.apply(this, args); }
    };
  }

  return { delay, debounce, throttle };
})();
