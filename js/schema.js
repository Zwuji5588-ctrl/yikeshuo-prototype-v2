/* ════════════════════════════════════════════════════════════
   统一学习数据 Schema 定义
   ──────────────────────────────────────
   这是整个 App 数据层的「单一真相来源」。
   所有学习相关数据结构在此用 JSDoc @typedef 声明，
   Flutter 生成时可直接翻译成 Dart class。

   命名规范：PascalCase + Item/Task/Result 后缀
   字段规范：英文 camelCase，语义明确，不缩写
   ════════════════════════════════════════════════════════════ */

/* ──────────────────────────────────────
   1. 基础枚举类型
   ────────────────────────────────────── */

/**
 * 学习流程步骤枚举
 * @readonly
 * @enum {number}
 * @property {number} LISTEN=1     - 听音输入
 * @property {number} SPEAK=2      - 跟读发音
 * @property {number} WRITE=3      - 拼写输入
 * @property {number} CHALLENGE=4  - 综合挑战
 * @property {number} DONE=5       - 完成结算
 */
const LessonStep = Object.freeze({
  LISTEN:    1,
  SPEAK:     2,
  WRITE:     3,
  CHALLENGE: 4,
  DONE:      5,
});

/**
 * 跟读序列项类型
 * @readonly
 * @enum {string}
 * @property {string} WORD="word"       - 单词
 * @property {string} PHRASE="phrase"   - 短语
 * @property {string} SENTENCE="sentence" - 完整句子
 */
const SpeakItemType = Object.freeze({
  WORD:     "word",
  PHRASE:   "phrase",
  SENTENCE: "sentence",
});

/**
 * 语法训练模式枚举
 * @readonly
 * @enum {string}
 * @property {string} FILL="fill"       - 填空
 * @property {string} ORDER="order"     - 语序
 * @property {string} CORRECT="correct" - 修正
 * @property {string} IMITATE="imitate" - 模仿
 */
const GrammarMode = Object.freeze({
  FILL:     "fill",
  ORDER:    "order",
  CORRECT:  "correct",
  IMITATE:  "imitate",
});

/**
 * 语法分类枚举
 * @readonly
 * @enum {string}
 * @property {string} TENSE="tense"         - 时态
 * @property {string} SENTENCE="sentence"   - 句型
 * @property {string} AGREEMENT="agreement" - 主谓一致
 * @property {string} VOICE="voice"         - 语态
 */
const GrammarCategory = Object.freeze({
  TENSE:     "tense",
  SENTENCE:  "sentence",
  AGREEMENT: "agreement",
  VOICE:     "voice",
});

/**
 * 薄弱点类型枚举
 * @readonly
 * @enum {string}
 * @property {string} PHONEME="phoneme" - 音标
 * @property {string} WORD="word"       - 单词
 * @property {string} GRAMMAR="grammar" - 语法
 */
const WeakPointType = Object.freeze({
  PHONEME: "phoneme",
  WORD:    "word",
  GRAMMAR: "grammar",
});

/* ──────────────────────────────────────
   2. 核心数据模型
   ────────────────────────────────────── */

/**
 * 单词项
 * @typedef {Object} WordItem
 * @property {string} word       - 单词文本（小写）
 * @property {string} meaning    - 中文释义
 * @property {string} [phoneme]  - 音标，如 "/æpl/"
 * @property {string} [example]  - 例句
 * @property {string} [exampleTranslation] - 例句翻译
 * @property {number} [mastery]  - 掌握度 0-100
 * @property {number} [reviewCount] - 复习次数
 * @property {string} [rootId]   - 所属词根ID（如有）
 */

/**
 * 音标项
 * @typedef {Object} PhoneticItem
 * @property {string} symbol     - 音标符号，如 "æ"
 * @property {string} type       - 类型: "vowel" | "consonant"
 * @property {string} desc       - 发音描述
 * @property {string} [exampleWord] - 示例单词
 * @property {string} [hint]     - 发音提示
 * @property {number} [mastery]  - 掌握度 0-100
 */

/**
 * 句子项（用于跟读/听力/阅读）
 * @typedef {Object} SentenceItem
 * @property {string} text       - 句子原文
 * @property {string} [translation] - 中文翻译
 * @property {string} [phoneme]  - 相关音标提示
 * @property {string} [hint]     - 发音/理解提示
 * @property {string} [audioUrl] - 音频地址（如有）
 * @property {string} [type]     - 句子类型: "word" | "phrase" | "sentence"
 */

/**
 * 跟读序列项（speakSequence 的元素）
 * @typedef {Object} SpeakItem
 * @property {("word"|"phrase"|"sentence")} type - 项类型
 * @property {string} text       - 文本内容
 * @property {string} label      - 引导标签，如"跟读这个词"
 * @property {string} hint       - 发音提示
 */

/**
 * 对话场景项
 * @typedef {Object} DialogueItem
 * @property {string} speaker    - 说话人，如 "A" / "B"
 * @property {string} text       - 台词
 * @property {string} [translation] - 中文翻译
 * @property {string} [audioUrl] - 音频地址
 */

/**
 * 语法题目项（统一结构，4种模式共用）
 * @typedef {Object} GrammarQuestion
 * @property {string} tag        - 分类标签: "时态" | "句型" | "主谓一致" | "语态"
 * @property {string} question   - 题干
 * @property {string[]} [options] - 填空题选项
 * @property {string} answer     - 正确答案
 * @property {string} explain    - 解析说明
 * @property {string} example    - 例句
 * @property {string[]} [words]  - 排序题打乱的单词
 * @property {number[]} [correctOrder] - 排序题正确顺序索引
 * @property {string} [wrongWord] - 修正题错误单词
 * @property {string} [hint]     - 模仿题提示
 */

/**
 * 薄弱点项
 * @typedef {Object} WeakPointItem
 * @property {("phoneme"|"word"|"grammar")} type - 薄弱点类型
 * @property {string} value      - 薄弱点值（音标符号/单词/语法点名称）
 * @property {string} [category] - 语法分类值（仅 type=grammar 时）
 * @property {number} [count]    - 出错次数
 * @property {string} [lastSeen] - 最后出错日期 YYYY-MM-DD
 */

/**
 * 复习任务项
 * @typedef {Object} ReviewTask
 * @property {string} id         - 任务唯一ID
 * @property {("phoneme"|"word"|"grammar"|"sentence")} type - 复习类型
 * @property {string} content    - 复习内容
 * @property {number} [priority] - 优先级 1-5（5最高）
 * @property {string} [dueDate]  - 到期日期 YYYY-MM-DD
 * @property {boolean} [completed] - 是否已完成
 */

/**
 * 学习统计项
 * @typedef {Object} LearningStats
 * @property {number} total      - 总练习数
 * @property {number} correct    - 正确数
 * @property {number} todayCount - 今日练习数
 * @property {string} todayDate  - 今日日期 YYYY-MM-DD
 * @property {string[]} [weakPoints] - 薄弱分类列表
 */

/**
 * 连续打卡项
 * @typedef {Object} StreakData
 * @property {number} days       - 连续天数
 * @property {string} lastDate   - 最后打卡日期 YYYY-MM-DD
 */

/* ──────────────────────────────────────
   3. 语法分类映射表（统一命名转换）
   ────────────────────────────────────── */

/** 题目标签 → 分类值 */
const GRAMMAR_TAG_TO_CAT = Object.freeze({
  "时态":   GrammarCategory.TENSE,
  "句型":   GrammarCategory.SENTENCE,
  "主谓一致": GrammarCategory.AGREEMENT,
  "主谓":   GrammarCategory.AGREEMENT,
  "语态":   GrammarCategory.VOICE,
});

/** 分类值 → 题目标签 */
const GRAMMAR_CAT_TO_TAG = Object.freeze({
  [GrammarCategory.TENSE]:     "时态",
  [GrammarCategory.SENTENCE]:  "句型",
  [GrammarCategory.AGREEMENT]: "主谓一致",
  [GrammarCategory.VOICE]:     "语态",
});

/** 薄弱语法点名称 → 分类值（含 extractGrammar 产生的） */
const WEAK_GRAMMAR_TO_CAT = Object.freeze({
  "动词时态":   GrammarCategory.TENSE,     "时态":   GrammarCategory.TENSE,
  "be动词":    GrammarCategory.AGREEMENT, "主谓一致": GrammarCategory.AGREEMENT, "主谓": GrammarCategory.AGREEMENT,
  "代词":      GrammarCategory.SENTENCE,  "所有格":  GrammarCategory.SENTENCE, "冠词": GrammarCategory.SENTENCE,
  "介词":      GrammarCategory.SENTENCE,  "连词":    GrammarCategory.SENTENCE, "句型": GrammarCategory.SENTENCE, "比较级": GrammarCategory.SENTENCE,
  "被动语态":   GrammarCategory.VOICE,     "语态":    GrammarCategory.VOICE,
});

/** 题目标签 → 薄弱语法点名称（用于写入 weakGrammar） */
const GRAMMAR_TAG_TO_WEAK = Object.freeze({
  "时态":   "动词时态",
  "句型":   "句型",
  "主谓一致": "主谓一致",
  "语态":   "被动语态",
});

/* ──────────────────────────────────────
   4. 路由表（集中管理页面路由名）
   ────────────────────────────────────── */

/** 页面路由常量 */
const ROUTES = Object.freeze({
  HOME:           "home",
  LESSON:         "lesson",
  PHONETICS:      "phonetics",
  VOCAB:          "vocab",
  LISTENING_DAILY:"listening-daily",
  GRAMMAR_TRAINING:"grammar-training",
  ERRORBOOK:      "errorbook",
  AI_BUDDY:       "ai-buddy",
  WORD_PRACTICE:  "word-practice",
  WORD_MATCH:     "word-match",
  READER:         "reader",
  READER_DETAIL:  "reader-detail",
  ROOT_DETAIL:    "root-detail",
  PROFILE:        "profile",
  EDIT_PROFILE:   "edit-profile",
  SETTINGS:       "settings",
  ONBOARDING:     "onboarding",
  QUIZ:           "quiz",
  EVALUATION:     "evaluation",
});

/* ──────────────────────────────────────
   5. localStorage Schema 集中定义
   ────────────────────────────────────── */

/**
 * 存储键 schema 定义
 * 每个条目包含: key(存储键名), defaultValue(默认值), version(schema版本)
 * Flutter 生成时映射为 SharedPreferences/Hive 的 key 枚举
 */
const STORAGE_SCHEMA = Object.freeze({
  streak:           { key: "yks_streak",           defaultValue: { days: 0, lastDate: "" },           version: 1 },
  words:            { key: "yks_words",            defaultValue: {},                                  version: 1 },
  phase:            { key: "yks_phase",            defaultValue: "",                                  version: 1 },
  currentTheme:     { key: "yks_current_theme",    defaultValue: "",                                  version: 1 },
  themeProgress:    { key: "yks_theme_progress",   defaultValue: {},                                  version: 1 },
  errorbook:        { key: "yks_errorbook",        defaultValue: [],                                  version: 1 },
  favorites:        { key: "yks_favorites",        defaultValue: [],                                  version: 1 },
  settings:         { key: "yks_settings",         defaultValue: { fontSize: 0, darkTheme: false },   version: 1 },
  listeningDaily:   { key: "yks_listening_daily",  defaultValue: {},                                  version: 1 },
  dailyChallenge:   { key: "yks_daily_challenge",  defaultValue: {},                                  version: 1 },
  wordMatch:        { key: "yks_word_match",       defaultValue: {},                                  version: 1 },
  notifications:    { key: "yks_notifications",    defaultValue: [],                                  version: 1 },
  readerProgress:   { key: "yks_reader_progress",  defaultValue: {},                                  version: 1 },
  wpProgress:       { key: "yks_wp_progress",      defaultValue: {},                                  version: 1 },
  onboardingComplete:{ key: "yks_onboarding_complete", defaultValue: false,                           version: 1 },
  userLevel:        { key: "yks_user_level",       defaultValue: "Pre-A1",                            version: 1 },
  fontSize:         { key: "yks_font_size",        defaultValue: 0,                                   version: 1 },
  replayUnlocked:   { key: "yks_replay_unlocked",  defaultValue: false,                               version: 1 },
  darkTheme:        { key: "yks_dark_theme",       defaultValue: false,                               version: 1 },
  weakPoints:       { key: "yks_weak_points",      defaultValue: { lowScoreCount: 0, weakPhonemes: [], weakWords: [], weakGrammar: [], lastUpdate: "" }, version: 1 },
  grammarTraining:  { key: "yks_grammar_training", defaultValue: { history: [], todayDate: "", todayCount: 0, total: 0, correct: 0, weakPoints: [] }, version: 1 },
  learnedRoots:     { key: "yks_learned_roots",    defaultValue: [],                                  version: 1 },
});

/* ──────────────────────────────────────
   显式暴露为全局变量（确保跨脚本可访问）
   ────────────────────────────────────── */
window.LessonStep = LessonStep;
window.GRAMMAR_TAG_TO_CAT = GRAMMAR_TAG_TO_CAT;
window.GRAMMAR_CAT_TO_TAG = GRAMMAR_CAT_TO_TAG;
window.WEAK_GRAMMAR_TO_CAT = WEAK_GRAMMAR_TO_CAT;
window.GRAMMAR_TAG_TO_WEAK = GRAMMAR_TAG_TO_WEAK;
window.ROUTES = ROUTES;
window.STORAGE_SCHEMA = STORAGE_SCHEMA;
