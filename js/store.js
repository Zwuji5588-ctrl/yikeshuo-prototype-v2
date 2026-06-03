/* ── 统一 localStorage 封装 & key 常量 ── */
const STORE = {
  /* key 常量（唯一来源，消除字面量散布） */
  KEYS: Object.freeze({
    STREAK:                 "yks_streak",
    WORDS:                  "yks_words",
    PHASE:                  "yks_phase",
    CURRENT_THEME:          "yks_current_theme",
    THEME_PROGRESS:         "yks_theme_progress",
    ERRORBOOK:              "yks_errorbook",
    FAVORITES:              "yks_favorites",
    SETTINGS:               "yks_settings",
    LISTENING_DAILY:        "yks_listening_daily",
    DAILY_CHALLENGE:        "yks_daily_challenge",
    WORD_MATCH:             "yks_word_match",
    NOTIFICATIONS:          "yks_notifications",
    ONBOARDING_COMPLETE:    "yikeshouOnboardingComplete",
    USER_LEVEL:             "yikeshouUserLevel",
    FONT_SIZE:              "yikeshouFontSize",
    REPLAY_UNLOCKED:        "yikeshouReplayUnlocked",
    DARK_THEME:             "yikeshuo-theme",
    READER_PROGRESS:        "yks_reader_progress",
    WP_PROGRESS:            "yks_wp_progress",
  }),

  /** 读 JSON，失败返回 fallback */
  getJSON(key, fallback = {}) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch {
      return fallback;
    }
  },

  /** 写 JSON */
  setJSON(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch {
      return false;
    }
  },

  /** 读字符串 */
  get(key) {
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  },

  /** 写字符串 */
  set(key, value) {
    try {
      localStorage.setItem(key, value);
      return true;
    } catch {
      return false;
    }
  },

  /** 删除 */
  remove(key) {
    try {
      localStorage.removeItem(key);
      return true;
    } catch {
      return false;
    }
  },
};
