/* ── 统一 localStorage 封装 & key 常量 ── */
const STORE = {
  /* key 常量（唯一来源，消除字面量散布）
   * 统一使用 yks_ 前缀，旧 key 用于数据迁移
   */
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
    READER_PROGRESS:        "yks_reader_progress",
    WP_PROGRESS:            "yks_wp_progress",
    /* 统一前缀的新 key */
    ONBOARDING_COMPLETE:    "yks_onboarding_complete",
    USER_LEVEL:             "yks_user_level",
    FONT_SIZE:              "yks_font_size",
    REPLAY_UNLOCKED:       "yks_replay_unlocked",
    DARK_THEME:            "yks_dark_theme",
    WEAK_POINTS:           "yks_weak_points",
    GRAMMAR_TRAINING:      "yks_grammar_training",
    LEARNED_ROOTS:         "yks_learned_roots",
    LESSON_XP:             "yks_lesson_xp",
    GROWTH_RECORD:         "yks_growth_record",
    USER_ID:               "yks_user_id",
    INVITE_RECORDS:        "yks_invite_records",
    MEMBERSHIP:            "yks_membership",
    MEMBERSHIP_SOURCE:     "yks_membership_source",
    LOGIN_STATE:           "yks_login_state",
    DAILY_LESSONS:         "yks_daily_lessons",
    DAILY_AI_CONVERSATIONS: "yks_daily_ai_conv",
    DAILY_TIME:            "yks_daily_time",
    DAILY_GOAL:            "yks_daily_goal",
    PHONEME_SCORES:        "yks_phoneme_scores",
    LEARNING_PATH:         "yks_learning_path",
    REINFORCEMENT_QUEUE:   "yks_reinforcement_queue",
    ACTIVITY_LEDGER:       "yks_learning_activity_ledger_v1",
  }),

  /* 旧 key 映射到新 key（用于数据迁移） */
  LEGACY_KEYS: Object.freeze({
    "yikeshouOnboardingComplete": "yks_onboarding_complete",
    "yikeshouUserLevel":          "yks_user_level",
    "yikeshouFontSize":           "yks_font_size",
    "yikeshouReplayUnlocked":     "yks_replay_unlocked",
    "yikeshuo-theme":             "yks_dark_theme",
  }),

  /** 初始化时迁移旧数据 */
  migrate() {
    for (const [legacyKey, newKey] of Object.entries(this.LEGACY_KEYS)) {
      const oldValue = localStorage.getItem(legacyKey);
      if (oldValue !== null) {
        const newValue = localStorage.getItem(newKey);
        if (newValue === null) {
          // 新 key 不存在，迁移旧数据
          localStorage.setItem(newKey, oldValue);
        }
        // 可选：删除旧 key
        // localStorage.removeItem(legacyKey);
      }
    }
  },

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

  /** 清除所有 yks_ 前缀的学习数据 */
  clear() {
    try {
      const keysToRemove = [];
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (key && key.startsWith("yks_")) {
          keysToRemove.push(key);
        }
      }
      keysToRemove.forEach(k => localStorage.removeItem(k));
      return true;
    } catch {
      return false;
    }
  },
};
/* 显式暴露为全局变量 */
window.STORE = STORE;