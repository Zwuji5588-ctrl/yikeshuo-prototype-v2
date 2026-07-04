(function () {
  "use strict";

  /* ── Course Content Domain v1 ──
   * 统一课程内容领域模型，把 Course / Unit / Lesson / LessonTask / Sentence / Word /
   * PhonemeFocus / DialogueLine / PracticeItem / ReadingItem 抽象为独立 domain 层。
   *
   * 设计目标：
   * 1. 不依赖 DOM / 不接真实后端 / 不接真实 ASR / AI / TTS。
   * 2. LessonTask 兼容第 8 步 Lesson Task Model（taskId / lessonId / taskType /
   *    completionRule / evidenceRule）。
   * 3. 能关联第 9 步 Evidence Event Pipeline（lessonId / taskId / practiceItemId /
   *    evidenceRule / completionRule）。
   * 4. 不替代 course-content-v1.js / course-content-schema.js / pre-a1-001-microtasks.js，
   *    只做领域抽象与最小 seed，供后续步骤（Scenario Series / Memory Scheduling /
   *    Curriculum-aware Reinforcement / Cross-Lesson Recall / Practice Resource Pool /
   *    Flutter-ready Model Extraction）使用。
   */

  var DOMAIN_VERSION = "1.0.0";

  /* ── 模型字段规范（仅用于文档与校验，不强制运行时检查） ──
   * Course:        courseId / title / description / level / unitIds
   * Unit:          unitId / courseId / title / order / lessonIds / scenarioId?
   * Lesson:        lessonId / unitId / title / order / level / goal /
   *                taskIds / sentenceIds / wordIds / phonemeFocusIds /
   *                practiceItemIds / readingItemIds?
   * LessonTask:    taskId / lessonId / taskType / title / instruction /
   *                expectedAction / completionRule / evidenceRule / order
   * Sentence:      sentenceId / text / translation / audioKey? /
   *                phonemeFocusIds? / wordIds?
   * Word:          wordId / text / translation / partOfSpeech? / level? /
   *                exampleSentenceIds?
   * PhonemeFocus:  phonemeId / symbol / label / examples
   * DialogueLine:  lineId / speaker / text / translation / sentenceId?
   * PracticeItem:  practiceItemId / lessonId / practiceType / prompt / answer /
   *                choices? / evidenceRule?
   * ReadingItem:   readingItemId / title / level / text /
   *                linkedLessonIds? / wordIds?
   */

  /* ── PhonemeFocus seed ── */
  var phonemeFocuses = [
    { phonemeId: "ph_ae", symbol: "/æ/", label: "前元音 /æ/", examples: ["cat", "bag", "thank"] },
    { phonemeId: "ph_iy", symbol: "/iː/", label: "长元音 /iː/", examples: ["please", "tea", "coffee"] },
    { phonemeId: "ph_ai", symbol: "/aɪ/", label: "双元音 /aɪ/", examples: ["I", "like", "ice"] },
  ];

  /* ── Word seed ── */
  var words = [
    { wordId: "w_hello", text: "Hello", translation: "你好", partOfSpeech: "interjection", level: "pre-a1", exampleSentenceIds: ["s_hello_im_zhang"] },
    { wordId: "w_im", text: "I'm", translation: "我是", partOfSpeech: "contraction", level: "pre-a1", exampleSentenceIds: ["s_hello_im_zhang"] },
    { wordId: "w_thank_you", text: "Thank you", translation: "谢谢你", partOfSpeech: "expression", level: "pre-a1", exampleSentenceIds: ["s_thank_you"] },
    { wordId: "w_coffee", text: "coffee", translation: "咖啡", partOfSpeech: "noun", level: "pre-a1", exampleSentenceIds: ["s_id_like_coffee"] },
    { wordId: "w_please", text: "please", translation: "请", partOfSpeech: "adverb", level: "pre-a1", exampleSentenceIds: ["s_id_like_coffee"] },
    { wordId: "w_tea", text: "tea", translation: "茶", partOfSpeech: "noun", level: "pre-a1", exampleSentenceIds: [] },
  ];

  /* ── Sentence seed ── */
  var sentences = [
    { sentenceId: "s_hello_im_zhang", text: "Hello, I'm Zhang.", translation: "你好，我是张。", audioKey: null, phonemeFocusIds: ["ph_ae"], wordIds: ["w_hello", "w_im"] },
    { sentenceId: "s_thank_you", text: "Thank you.", translation: "谢谢你。", audioKey: null, phonemeFocusIds: ["ph_ae"], wordIds: ["w_thank_you"] },
    { sentenceId: "s_id_like_coffee", text: "I'd like a coffee, please.", translation: "我想要一杯咖啡，谢谢。", audioKey: null, phonemeFocusIds: ["ph_ai", "ph_iy"], wordIds: ["w_coffee", "w_please"] },
  ];

  /* ── DialogueLine seed ── */
  var dialogueLines = [
    { lineId: "dl_meet_1", speaker: "Staff", text: "What would you like?", translation: "您想要什么？", sentenceId: null },
    { lineId: "dl_meet_2", speaker: "You", text: "I'd like a coffee, please.", translation: "我想要一杯咖啡，谢谢。", sentenceId: "s_id_like_coffee" },
  ];

  /* ── PracticeItem seed ── */
  var practiceItems = [
    {
      practiceItemId: "pi_a1_001_listen_choice",
      lessonId: "pre-a1-001",
      practiceType: "listen_choice",
      prompt: "你听到的是哪一句？",
      answer: "I'd like a coffee, please.",
      choices: ["I'd like a coffee, please.", "I'd like a tea, please.", "I'd like water, please."],
      evidenceRule: "listen_choice_correct",
    },
    {
      practiceItemId: "pi_a1_001_substitution",
      lessonId: "pre-a1-001",
      practiceType: "substitution",
      prompt: "换一种饮品",
      answer: "I'd like a tea, please.",
      choices: ["coffee", "tea", "water"],
      evidenceRule: "substitution_completed",
    },
    {
      practiceItemId: "pi_a1_005_politeness",
      lessonId: "pre-a1-005",
      practiceType: "politeness_choice",
      prompt: "哪一句更礼貌？",
      answer: "Thank you.",
      choices: ["Thanks.", "Thank you.", "Ty."],
      evidenceRule: "politeness_choice_completed",
    },
  ];

  /* ── LessonTask seed（兼容第 8 步 Lesson Task Model） ──
   * taskId / lessonId / taskType / title / instruction / expectedAction /
   * completionRule / evidenceRule / order
   */
  var lessonTasks = [
    {
      taskId: "lt_a1_001_intro",
      lessonId: "pre-a1-001",
      taskType: "intro",
      title: "今天会说",
      instruction: "展示本课目标表达",
      expectedAction: "primary_action",
      completionRule: "primary_action",
      evidenceRule: "task_completed",
      order: 1,
    },
    {
      taskId: "lt_a1_001_listen_choice",
      lessonId: "pre-a1-001",
      taskType: "listen_choice",
      title: "听辨选择",
      instruction: "听店员提问并选择正确回答",
      expectedAction: "all_listening_rounds_correct",
      completionRule: "all_listening_rounds_correct",
      evidenceRule: "listen_choice_correct",
      order: 2,
    },
    {
      taskId: "lt_a1_001_substitution",
      lessonId: "pre-a1-001",
      taskType: "substitution",
      title: "替换表达",
      instruction: "替换饮品词汇完成点单",
      expectedAction: "option_selected_and_speech_mock_over_one_second",
      completionRule: "option_selected_and_speech_mock_over_one_second",
      evidenceRule: "substitution_completed",
      order: 3,
    },
    {
      taskId: "lt_a1_001_scenario",
      lessonId: "pre-a1-001",
      taskType: "scenario_output",
      title: "场景输出",
      instruction: "在咖啡店场景中自主完成点单",
      expectedAction: "speech_mock_over_one_second",
      completionRule: "speech_mock_over_one_second",
      evidenceRule: "scenario_completed",
      order: 4,
    },
    {
      taskId: "lt_a1_005_intro",
      lessonId: "pre-a1-005",
      taskType: "intro",
      title: "今天会说",
      instruction: "展示本课目标表达",
      expectedAction: "primary_action",
      completionRule: "primary_action",
      evidenceRule: "task_completed",
      order: 1,
    },
    {
      taskId: "lt_a1_005_listen",
      lessonId: "pre-a1-005",
      taskType: "listen",
      title: "听懂输入",
      instruction: "听 Thank you 的标准发音",
      expectedAction: "playback_action",
      completionRule: "playback_action",
      evidenceRule: "task_completed",
      order: 2,
    },
    {
      taskId: "lt_a1_005_speech",
      lessonId: "pre-a1-005",
      taskType: "repeat_sentence",
      title: "跟读模仿",
      instruction: "跟读 Thank you",
      expectedAction: "speech_mock_over_one_second",
      completionRule: "speech_mock_over_one_second",
      evidenceRule: "speech_completed",
      order: 3,
    },
  ];

  /* ── Lesson seed ── */
  var lessons = [
    {
      lessonId: "pre-a1-001",
      unitId: "basic-expressions",
      title: "Hello, I'm... / 咖啡店点单",
      order: 1,
      level: "pre-a1",
      goal: "能在咖啡店礼貌地说出 I'd like a coffee, please.",
      taskIds: ["lt_a1_001_intro", "lt_a1_001_listen_choice", "lt_a1_001_substitution", "lt_a1_001_scenario"],
      sentenceIds: ["s_hello_im_zhang", "s_id_like_coffee"],
      wordIds: ["w_hello", "w_im", "w_coffee", "w_please"],
      phonemeFocusIds: ["ph_ae", "ph_ai", "ph_iy"],
      practiceItemIds: ["pi_a1_001_listen_choice", "pi_a1_001_substitution"],
      readingItemIds: [],
    },
    {
      lessonId: "pre-a1-005",
      unitId: "basic-expressions",
      title: "Thank you",
      order: 2,
      level: "pre-a1",
      goal: "能在日常场景中表达感谢",
      taskIds: ["lt_a1_005_intro", "lt_a1_005_listen", "lt_a1_005_speech"],
      sentenceIds: ["s_thank_you"],
      wordIds: ["w_thank_you"],
      phonemeFocusIds: ["ph_ae"],
      practiceItemIds: ["pi_a1_005_politeness"],
      readingItemIds: [],
    },
    {
      lessonId: "pre-a1-010",
      unitId: "basic-expressions",
      title: "Numbers 1-10",
      order: 3,
      level: "pre-a1",
      goal: "能说出 1-10 的英文数字",
      taskIds: [],
      sentenceIds: [],
      wordIds: [],
      phonemeFocusIds: [],
      practiceItemIds: [],
      readingItemIds: [],
    },
  ];

  /* ── Unit seed ── */
  var units = [
    {
      unitId: "basic-expressions",
      courseId: "pre-a1",
      title: "基础表达",
      order: 1,
      lessonIds: ["pre-a1-001", "pre-a1-005", "pre-a1-010"],
      scenarioId: null,
    },
  ];

  /* ── Course seed ── */
  var courses = [
    {
      courseId: "pre-a1",
      title: "Pre-A1 入门阶段",
      description: "入门级英语表达，覆盖打招呼、感谢、点单等基础场景。",
      level: "pre-a1",
      unitIds: ["basic-expressions"],
    },
  ];

  /* ── ReadingItem seed（最小占位，留待后续步骤扩展） ── */
  var readingItems = [];

  /* ── 索引与查询 API ── */
  function indexBy(list, key) {
    var map = {};
    for (var i = 0; i < list.length; i++) {
      map[list[i][key]] = list[i];
    }
    return map;
  }

  var courseById = indexBy(courses, "courseId");
  var unitById = indexBy(units, "unitId");
  var lessonById = indexBy(lessons, "lessonId");
  var taskById = indexBy(lessonTasks, "taskId");
  var sentenceById = indexBy(sentences, "sentenceId");
  var wordById = indexBy(words, "wordId");
  var phonemeById = indexBy(phonemeFocuses, "phonemeId");
  var practiceItemById = indexBy(practiceItems, "practiceItemId");
  var readingItemById = indexBy(readingItems, "readingItemId");

  function getCourse(courseId) { return courseById[courseId] || null; }
  function getUnit(unitId) { return unitById[unitId] || null; }
  function getLesson(lessonId) { return lessonById[lessonId] || null; }
  function getLessonTask(taskId) { return taskById[taskId] || null; }
  function getSentence(sentenceId) { return sentenceById[sentenceId] || null; }
  function getWord(wordId) { return wordById[wordId] || null; }
  function getPhonemeFocus(phonemeId) { return phonemeById[phonemeId] || null; }
  function getPracticeItem(practiceItemId) { return practiceItemById[practiceItemId] || null; }
  function getReadingItem(readingItemId) { return readingItemById[readingItemId] || null; }

  function getTasksByLesson(lessonId) {
    return lessonTasks.filter(function (t) { return t.lessonId === lessonId; });
  }

  function getPracticeItemsByLesson(lessonId) {
    return practiceItems.filter(function (p) { return p.lessonId === lessonId; });
  }

  function getLessonsByUnit(unitId) {
    return lessons.filter(function (l) { return l.unitId === unitId; });
  }

  function getUnitsByCourse(courseId) {
    return units.filter(function (u) { return u.courseId === courseId; });
  }

  /* ── 关系完整性校验 ── */
  function validateRelations() {
    var errors = [];

    for (var i = 0; i < lessons.length; i++) {
      var lesson = lessons[i];
      var lessonLabel = "lesson:" + lesson.lessonId;

      for (var j = 0; j < lesson.taskIds.length; j++) {
        var task = taskById[lesson.taskIds[j]];
        if (!task) {
          errors.push(lessonLabel + ".taskIds[" + j + "] -> " + lesson.taskIds[j] + " not found");
        } else if (task.lessonId !== lesson.lessonId) {
          errors.push(lessonLabel + ".taskIds[" + j + "] -> task.lessonId mismatch (" + task.lessonId + ")");
        }
      }

      for (var k = 0; k < lesson.sentenceIds.length; k++) {
        if (!sentenceById[lesson.sentenceIds[k]]) {
          errors.push(lessonLabel + ".sentenceIds[" + k + "] -> " + lesson.sentenceIds[k] + " not found");
        }
      }

      for (var m = 0; m < lesson.wordIds.length; m++) {
        if (!wordById[lesson.wordIds[m]]) {
          errors.push(lessonLabel + ".wordIds[" + m + "] -> " + lesson.wordIds[m] + " not found");
        }
      }

      for (var n = 0; n < lesson.phonemeFocusIds.length; n++) {
        if (!phonemeById[lesson.phonemeFocusIds[n]]) {
          errors.push(lessonLabel + ".phonemeFocusIds[" + n + "] -> " + lesson.phonemeFocusIds[n] + " not found");
        }
      }

      for (var p = 0; p < lesson.practiceItemIds.length; p++) {
        var pi = practiceItemById[lesson.practiceItemIds[p]];
        if (!pi) {
          errors.push(lessonLabel + ".practiceItemIds[" + p + "] -> " + lesson.practiceItemIds[p] + " not found");
        } else if (pi.lessonId !== lesson.lessonId) {
          errors.push(lessonLabel + ".practiceItemIds[" + p + "] -> practiceItem.lessonId mismatch (" + pi.lessonId + ")");
        }
      }
    }

    for (var t = 0; t < lessonTasks.length; t++) {
      if (!lessonById[lessonTasks[t].lessonId]) {
        errors.push("task:" + lessonTasks[t].taskId + " -> lessonId " + lessonTasks[t].lessonId + " not found");
      }
    }

    for (var u = 0; u < units.length; u++) {
      var unit = units[u];
      if (!courseById[unit.courseId]) {
        errors.push("unit:" + unit.unitId + " -> courseId " + unit.courseId + " not found");
      }
      for (var ul = 0; ul < unit.lessonIds.length; ul++) {
        if (!lessonById[unit.lessonIds[ul]]) {
          errors.push("unit:" + unit.unitId + ".lessonIds[" + ul + "] -> " + unit.lessonIds[ul] + " not found");
        }
      }
    }

    return { valid: errors.length === 0, errors: errors };
  }

  var api = {
    DOMAIN_VERSION: DOMAIN_VERSION,
    courses: courses,
    units: units,
    lessons: lessons,
    lessonTasks: lessonTasks,
    sentences: sentences,
    words: words,
    phonemeFocuses: phonemeFocuses,
    dialogueLines: dialogueLines,
    practiceItems: practiceItems,
    readingItems: readingItems,
    getCourse: getCourse,
    getUnit: getUnit,
    getLesson: getLesson,
    getLessonTask: getLessonTask,
    getSentence: getSentence,
    getWord: getWord,
    getPhonemeFocus: getPhonemeFocus,
    getPracticeItem: getPracticeItem,
    getReadingItem: getReadingItem,
    getTasksByLesson: getTasksByLesson,
    getPracticeItemsByLesson: getPracticeItemsByLesson,
    getLessonsByUnit: getLessonsByUnit,
    getUnitsByCourse: getUnitsByCourse,
    validateRelations: validateRelations,
  };

  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (typeof window !== "undefined") window.CourseContentDomain = api;
})();
