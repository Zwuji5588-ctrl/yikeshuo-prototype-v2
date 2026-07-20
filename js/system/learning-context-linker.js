(function () {
  "use strict";

  /* Runtime linkage helper. It owns neither curriculum nor scoring: it only
     resolves one shared learning context and persists user activity evidence. */
  var ACTIVITY_KEY = "yikeshuo_learning_activity_stats_v1";
  var ACTIVE_TARGET_KEY = "yikeshuo_active_learning_target_v1";
  var memoryStats = null;
  var FALLBACK_WORDS = ["coffee", "please", "tea", "water", "hello", "name"];
  var FEATURE_PAGES = {
    pronunciation_practice: "phonetics",
    vocabulary_practice: "word-practice",
    spelling_practice: "word-practice",
    grammar_practice: "grammar-training",
    listening_practice: "listening-daily",
    collocation_practice: "expression-pass",
    expression_practice: "expression-pass",
    scenario_practice: "situation-speak",
    accent_practice: "accent-challenge",
    challenge_session: "daily-challenge",
    word_match: "word-match",
    root_practice: "root-learn",
    reading_article: "reader"
  };

  function array(value) { return Array.isArray(value) ? value : []; }
  function unique(values) { return Array.from(new Set(array(values).filter(Boolean))); }
  function clone(value) { return value == null ? value : JSON.parse(JSON.stringify(value)); }
  function domain() { return window.CourseContentDomain || null; }
  function learningState() { return window.LearningState?.getLearningState?.() || {}; }
  function lessonById(id) { return array(domain()?.lessons).find(function (item) { return item.lessonId === id; }) || null; }
  function wordsForLesson(lesson) { return array(lesson?.wordIds).map(function (id) { return array(domain()?.words).find(function (word) { return word.wordId === id; }); }).filter(Boolean); }
  function sentencesForLesson(lesson) { return array(lesson?.sentenceIds).map(function (id) { return array(domain()?.sentences).find(function (item) { return item.sentenceId === id; }); }).filter(Boolean); }
  function phonemesForLesson(lesson) { return array(lesson?.phonemeFocusIds).map(function (id) { return domain()?.getPhonemeFocus?.(id) || array(domain()?.phonemeFocuses).find(function (item) { return item.phonemeId === id; }); }).filter(Boolean); }
  function grammarForLesson(lesson) { var ids = array(lesson?.coreExpressionIds); return array(domain()?.recallNodes).filter(function (node) { return node.nodeType === "grammar_pattern" && (!ids.length || ids.includes(node.targetId)); }).map(function (node) { return { grammarPointId: node.targetId, grammarLabel: node.label || node.targetId }; }); }
  function collocationsForWords(words) { return array(words).filter(function (item) { return /\s/.test(item.word || item.text || ""); }).map(function (item) { return { phraseId: item.wordId || item.id, phrase: item.word || item.text }; }); }
  function readErrorbook() { try { return window.STORE?.getJSON?.(window.STORE.KEYS.ERRORBOOK, {})?.errors || []; } catch (e) { return []; } }
  function getLevel() { try { return window.UserState?.build?.().level || window.StageEngine?.getCurrentStage?.(learningState())?.stageId || window.STORE?.get?.(window.STORE.KEYS.LEVEL) || "A1"; } catch (e) { return "A1"; } }

  function normalisePhoneme(value) {
    var raw = String(value || "").replace(/^\/+|\/+$/g, "");
    var aliases = { theta: "θ", th: "θ", "ð": "ð", eth: "ð", "i:": "iː" };
    return aliases[raw.toLowerCase()] || raw || "θ";
  }

  function inferTarget(item, context) {
    var source = item || {};
    var kind = source.cat || source.type || source.mistakeType || "colloc";
    var lessonId = source.sourceLessonId || context?.currentLessonId || "pre-a1-001";
    if (["pronounce", "pronunciation", "phoneme"].includes(kind)) {
      var match = String(source.mistake || source.correct || "").match(/θ|ð|ʃ|ʒ|iː|ɪ|æ|ə|ʌ|[fvsz]/);
      var sound = normalisePhoneme(source.phonemeId || (match && match[0]));
      return { from: "mistake_book", targetFeature: "pronunciation_practice", targetId: sound, phonemeId: sound, targetSound: "/" + sound + "/", targetWord: source.targetWord || String(source.correct || "").split(/[ ·]/)[0], sourceLessonId: lessonId, practiceTarget: "phonetics" };
    }
    if (kind === "grammar") {
      var grammarId = source.grammarPointId || (/yesterday|went|past/i.test(String(source.mistake || "") + String(source.correct || "")) ? "simple_past" : "sentence_pattern_repair");
      return { from: "mistake_book", targetFeature: "grammar_practice", targetId: grammarId, grammarPointId: grammarId, grammarLabel: source.grammarLabel || source.note || "同句型修复", exampleSentence: source.correct || "", sourceLessonId: lessonId, practiceTarget: "grammar-training" };
    }
    if (["spell", "spelling", "vocabulary"].includes(kind)) {
      var word = source.correctWord || source.correct || source.word || "";
      return { from: "mistake_book", targetFeature: "spelling_practice", targetId: source.wordId || String(word).toLowerCase(), wordId: source.wordId || String(word).toLowerCase(), correctWord: word, userAnswer: source.userAnswer || source.mistake || "", sourceLessonId: lessonId, practiceTarget: "word-practice" };
    }
    if (kind === "listening") {
      var listeningId = source.listeningTargetId || source.targetId || source.sentenceId || "current_listening";
      return { from: "mistake_book", targetFeature: "listening_practice", targetId: listeningId, listeningTargetId: listeningId, sourceLessonId: lessonId, practiceTarget: "listening-daily" };
    }
    var phrase = source.correctPhrase || String(source.correct || "").split("·")[0].trim();
    return { from: "mistake_book", targetFeature: "collocation_practice", targetId: source.phraseId || String(phrase).toLowerCase().replace(/\s+/g, "_"), phraseId: source.phraseId || String(phrase).toLowerCase().replace(/\s+/g, "_"), correctPhrase: phrase, wrongPhrase: source.wrongPhrase || source.mistake || "", exampleSentence: source.exampleSentence || source.correct || "", sourceLessonId: lessonId, practiceTarget: "expression-pass" };
  }

  function enrichMistakeItems(items, context) {
    return array(items).map(function (item) {
      var target = inferTarget(item, context);
      return Object.assign({}, item, target, {
        mistakeId: item.mistakeId || item.id || ("mistake-" + target.targetId),
        mistakeType: item.mistakeType || item.cat || item.type || "collocation",
        status: item.mastered ? "resolved" : (item.status || "active"),
        createdAt: item.createdAt || item.date || null
      });
    });
  }

  function getFeatureLink(from, targetFeature, targetId, extra) { return Object.assign({ from: from, targetFeature: targetFeature, targetId: targetId }, extra || {}); }
  function resolveFeatureTarget(link) {
    var item = link || {};
    return Object.assign({}, item, { targetPage: item.targetPage || FEATURE_PAGES[item.targetFeature] || item.practiceTarget || "practice" });
  }
  function setActiveLearningTarget(link) {
    var target = resolveFeatureTarget(link);
    try { window.STORE?.setJSON?.(ACTIVE_TARGET_KEY, target); } catch (e) {}
    return target;
  }
  function getActiveLearningTarget() { try { return window.STORE?.getJSON?.(ACTIVE_TARGET_KEY, null); } catch (e) { return null; } }
  function clearActiveLearningTarget() { try { window.STORE?.setJSON?.(ACTIVE_TARGET_KEY, null); } catch (e) {} }
  function buildVocabularyMemoryProjection(state, now) {
    try {
      var api = window.VocabularyMemoryConsumerProjection;
      if (!api || typeof api.buildVocabularyMemoryConsumerProjection !== "function") return null;
      return api.buildVocabularyMemoryConsumerProjection({
        memoryItems: state && state.memoryItems || {},
        legacyWords: window.STORE?.getJSON?.(window.STORE.KEYS.WORDS, {}) || {},
        now: now || new Date().toISOString()
      });
    } catch (e) {
      return null;
    }
  }

  function buildCurrentLearningContext(options) {
    var opts = options || {}; var state = opts.learningState || learningState(); var completed = array(state.completedLessons);
    var vocabularyMemoryProjection = opts.vocabularyMemoryProjection || buildVocabularyMemoryProjection(state, opts.now);
    var currentLessonId = opts.currentLessonId || state.lastRecommendedLessonId || completed[completed.length - 1] || "pre-a1-001";
    var currentLesson = lessonById(currentLessonId) || lessonById("pre-a1-001") || {};
    var recentLessonIds = unique(completed.slice(-3).reverse()); var recentLessons = recentLessonIds.map(lessonById).filter(Boolean);
    var nearbyLessonIds = array(domain()?.lessons).filter(function (lesson) { return lesson.seriesId && lesson.seriesId === currentLesson.seriesId && lesson.lessonId !== currentLesson.lessonId; }).sort(function (a, b) { return (a.seriesOrder || 0) - (b.seriesOrder || 0); }).slice(0, 3).map(function (lesson) { return lesson.lessonId; });
    var currentWords = wordsForLesson(currentLesson); var recentWords = recentLessons.flatMap(wordsForLesson);
    var mistakes = enrichMistakeItems(opts.mistakeItems || readErrorbook(), { currentLessonId: currentLessonId });
    var resourcePool = window.PracticeEngine?.getPracticeResourcePool?.(state, { lessonId: currentLessonId, vocabularyMemoryProjection: vocabularyMemoryProjection, now: opts.now }) || { resources: [] };
    return {
      currentLessonId: currentLessonId, currentStage: currentLesson.stageId || "pre-a1", currentLevel: opts.currentLevel || getLevel(), currentTopic: currentLesson.scenarioId || currentLesson.seriesId || "daily",
      recentLessonIds: recentLessonIds, nearbyLessonIds: nearbyLessonIds, currentCourseWords: currentWords, recentCourseWords: recentWords,
      currentCourseSentences: sentencesForLesson(currentLesson), recentCourseSentences: recentLessons.flatMap(sentencesForLesson),
      currentGrammarPoints: grammarForLesson(currentLesson), recentGrammarPoints: recentLessons.flatMap(grammarForLesson),
      currentPhonemeTargets: phonemesForLesson(currentLesson), recentPhonemeTargets: recentLessons.flatMap(phonemesForLesson),
      currentCollocations: collocationsForWords(currentWords), recentCollocations: collocationsForWords(recentWords),
      weakChunks: array(state.weakChunks).slice(), mistakeItems: mistakes,
      reviewTargets: array(vocabularyMemoryProjection?.contextItems).concat(array(state.reviewHistory).slice(-10)),
      vocabularyMemory: vocabularyMemoryProjection,
      vocabularyContextItems: array(vocabularyMemoryProjection?.contextItems),
      recommendedPracticeTargets: array(resourcePool.resources).length ? resourcePool.resources : (window.PracticeEngine?.getRecommendations?.(state) || []),
      readingLevel: opts.readingLevel || getLevel(), activityStats: getActivityStats(), pendingRescuePacks: array(state.pendingRescuePacks).slice(),
      activeTarget: getActiveLearningTarget(), sourcePriority: ["current_course", "recent_courses", "current_stage", "weaknesses", "fallback"]
    };
  }

  function getCoreTrainingPlan(context) {
    var ctx = context || buildCurrentLearningContext();
    var memoryWords = array(ctx.vocabularyContextItems).map(function (item) { return item.text || item.targetId; });
    var words = unique(memoryWords.concat(ctx.currentCourseWords.concat(ctx.recentCourseWords).map(function (item) { return item.word || item.text; }).concat(ctx.mistakeItems.filter(function (m) { return m.wordId; }).map(function (m) { return m.correctWord; })).concat(FALLBACK_WORDS))).slice(0, 12);
    var pronunciation = ctx.mistakeItems.filter(function (m) { return m.targetFeature === "pronunciation_practice"; }).map(function (m) { return m.phonemeId; }).concat(ctx.currentPhonemeTargets.map(function (p) { return p.phonemeId || p.symbol; }));
    var grammar = ctx.mistakeItems.filter(function (m) { return m.targetFeature === "grammar_practice"; }).concat(ctx.currentGrammarPoints);
    return {
      pronunciation: resolveFeatureTarget(getFeatureLink("core_training", "pronunciation_practice", unique(pronunciation)[0] || "θ", { phonemes: unique(pronunciation), sourceLessonId: ctx.currentLessonId })),
      vocabulary: resolveFeatureTarget(getFeatureLink("core_training", "vocabulary_practice", words[0] || "coffee", { words: words, sourceLessonId: ctx.currentLessonId })),
      grammar: resolveFeatureTarget(getFeatureLink("core_training", "grammar_practice", grammar[0]?.grammarPointId || grammar[0]?.targetId || "sentence_pattern_repair", { points: grammar, sourceLessonId: ctx.currentLessonId })),
      listening: resolveFeatureTarget(getFeatureLink("core_training", "listening_practice", ctx.currentCourseSentences[0]?.sentenceId || "current_listening", { sentences: ctx.currentCourseSentences.concat(ctx.recentCourseSentences), targetLevel: ctx.currentLevel, sourceLessonId: ctx.currentLessonId })),
      mistakeBook: resolveFeatureTarget(getFeatureLink("core_training", "mistake_book", ctx.mistakeItems[0]?.mistakeId || "errorbook", { items: ctx.mistakeItems }))
    };
  }

  function getFunTrainingPlan(context) {
    var ctx = context || buildCurrentLearningContext(); var core = getCoreTrainingPlan(ctx); var lessonIds = unique([ctx.currentLessonId].concat(ctx.recentLessonIds));
    return {
      dailyChallenge: resolveFeatureTarget(getFeatureLink("fun_training", "challenge_session", lessonIds[0], { targetLevel: ctx.currentLevel, lessonIds: lessonIds, mix: { currentRecent: 60, oldWeakness: 30, sameLevelExpansion: 10 } })),
      wordMatch: resolveFeatureTarget(getFeatureLink("fun_training", "word_match", core.vocabulary.targetId, { words: core.vocabulary.words, sourceLessonId: ctx.currentLessonId })),
      expressionPass: resolveFeatureTarget(getFeatureLink("fun_training", "expression_practice", ctx.currentCollocations[0]?.phraseId || ctx.weakChunks[0] || "current_expression", { expressionIds: ctx.currentCollocations.map(function (x) { return x.phraseId; }), sourceLessonId: ctx.currentLessonId })),
      rootLearn: resolveFeatureTarget(getFeatureLink("fun_training", "root_practice", core.vocabulary.targetId, { words: core.vocabulary.words, targetLevel: ctx.currentLevel })),
      situationSpeak: resolveFeatureTarget(getFeatureLink("fun_training", "scenario_practice", ctx.currentTopic, { scenarioId: ctx.currentTopic, targetExpressionIds: ctx.currentCollocations.map(function (x) { return x.phraseId; }), sourceLessonId: ctx.currentLessonId, targetLevel: ctx.currentLevel })),
      accentChallenge: resolveFeatureTarget(getFeatureLink("fun_training", "accent_practice", core.pronunciation.targetId, { phonemeIds: core.pronunciation.phonemes, sentences: ctx.currentCourseSentences, sourceLessonId: ctx.currentLessonId }))
    };
  }

  function normaliseReadingLevel(level) { var value = String(level || "").trim().toLowerCase().replace(/\s+/g, ""); var aliases = { "a0": "Pre-A1", "prea1": "Pre-A1", "pre-a1": "Pre-A1", "a1": "A1", "a2": "A2", "b1": "B1", "b2": "B2", "c1": "C1", "c2": "C2" }; return aliases[value] || "A1"; }
  function levelDistance(a, b) { var levels = ["A0", "Pre-A1", "A1", "A2", "B1", "B2", "C1", "C2"]; return Math.abs(Math.max(0, levels.indexOf(normaliseReadingLevel(a))) - Math.max(0, levels.indexOf(normaliseReadingLevel(b)))); }
  function getReadingRecommendations(articles, context) {
    var ctx = context || buildCurrentLearningContext(); var readingLevel = normaliseReadingLevel(ctx.readingLevel); var words = unique(ctx.currentCourseWords.concat(ctx.recentCourseWords).map(function (item) { return String(item.word || item.text || "").toLowerCase(); }));
    return array(articles).map(function (article) {
      var vocab = array(article.vocab || article.vocabulary).map(function (word) { return String(word).toLowerCase(); });
      var topicMatch = [article.cat, article.category, article.sub, article.cover].filter(Boolean).some(function (value) { return String(ctx.currentTopic).includes(String(value)) || String(value).includes(String(ctx.currentTopic)); });
      var wordMatches = vocab.filter(function (word) { return words.includes(word); }).length;
      return Object.assign({}, article, { linkageScore: Math.max(0, 40 - levelDistance(article.level, readingLevel) * 20) + (topicMatch ? 40 : 0) + wordMatches * 5, linkageTarget: resolveFeatureTarget(getFeatureLink("reading_recommendation", "reading_article", article.id, { targetLevel: article.level })) });
    }).filter(function (article) { return levelDistance(article.level, readingLevel) <= 1; }).sort(function (a, b) { return b.linkageScore - a.linkageScore; });
  }

  function defaultStats() { return { readingMinutes: 0, articlesRead: 0, wordsLookedUp: 0, readingCompleted: 0, readingStreak: 0, coursesCompleted: 0, practicesCompleted: 0, mistakesRepaired: 0, pronunciationPractices: 0, listeningPractices: 0, vocabularyReviews: 0, dailyChallenges: 0, funTrainings: 0, dailyChallengeCompletedCount: 0, wordMatchCompletedCount: 0, expressionChallengeCompletedCount: 0, wordRootPracticeCount: 0, scenarioSpeakingCompletedCount: 0, accentChallengeCompletedCount: 0, todayMinutes: 0, xp: 0, streakDays: 0, updatedAt: null, activityHistory: [] }; }
  function loadStats() { try { return Object.assign(defaultStats(), window.STORE?.getJSON?.(ACTIVITY_KEY, {}) || memoryStats || {}); } catch (e) { return Object.assign(defaultStats(), memoryStats || {}); } }
  function saveStats(stats) { memoryStats = stats; try { window.STORE?.setJSON?.(ACTIVITY_KEY, stats); } catch (e) {} return clone(stats); }
  function recordActivity(type, payload) {
    var stats = loadStats(); var data = payload || {};
    var map = { reading_completed: "readingCompleted", article_read: "articlesRead", word_looked_up: "wordsLookedUp", course_completed: "coursesCompleted", practice_completed: "practicesCompleted", mistake_repaired: "mistakesRepaired", pronunciation_practice: "pronunciationPractices", listening_practice: "listeningPractices", vocabulary_review: "vocabularyReviews", daily_challenge: "dailyChallenges", fun_training: "funTrainings", daily_challenge_completed: "dailyChallengeCompletedCount", word_match_completed: "wordMatchCompletedCount", expression_challenge_completed: "expressionChallengeCompletedCount", word_root_practice_completed: "wordRootPracticeCount", scenario_speaking_completed: "scenarioSpeakingCompletedCount", accent_challenge_completed: "accentChallengeCompletedCount" };
    if (type === "reading_minutes") stats.readingMinutes += Number(data.minutes || 0); else if (map[type]) stats[map[type]] += Number(data.count || 1);
    stats.todayMinutes += Number(data.minutes || 0);
    stats.xp += Number(data.xp || 0);
    if (type === "article_read" || type === "reading_completed") stats.readingStreak = Math.max(stats.readingStreak, Number(data.streak || 1));
    var event = { id: "runtime-" + type + "-" + Date.now(), type: type, targetFeature: data.targetFeature || null, targetId: data.targetId || null, sourceLessonId: data.sourceLessonId || null, articleId: data.articleId || data.targetId || null, progressPercent: Number(data.progressPercent || 0), completion: data.completion === true, source: data.source || "learning_context_linker_v1", completedAt: new Date().toISOString() };
    stats.activityHistory = array(stats.activityHistory).concat([event]).slice(-100); stats.updatedAt = event.completedAt;
    try { window.LearningState?.recordLearningEvidenceEvent?.({ type: "runtime_" + type, lessonId: data.sourceLessonId || null, taskId: data.targetId || null, source: event.source, timestamp: event.completedAt, metadata: event }); } catch (e) {}
    /* ── 桥接基础完成事件到 LearningActivityLedger ──
     * 只桥接 course_completed / practice_completed / reading_completed 三个基础事件，
     * 不把 fun_training / word_match_completed 等子事件视为独立完成。
     * 同一次业务完成必须只有一个稳定 completionId：
     *   优先 data.idempotencyKey → data.completionId → data.attemptId → data.sessionId
     *   → Ledger 当前/最近匹配 type+targetId 的 sessionId。
     * 不再使用 targetId + "|" + event.completedAt 作为伪稳定键。 */
    try {
      var ledger = window.LearningActivityLedger;
      if (ledger && typeof ledger.recordCompletion === "function") {
        if (type === "course_completed") {
          var lessonId = data.sourceLessonId || data.targetId || "";
          if (lessonId) {
            ledger.recordCompletion({
              type: "lesson",
              targetId: lessonId,
              idempotencyKey: data.idempotencyKey,
              completionId: data.completionId,
              attemptId: data.attemptId,
              sessionId: data.sessionId
            });
          }
        } else if (type === "practice_completed") {
          var practiceTargetId = data.targetId || data.targetFeature || "practice";
          ledger.recordCompletion({
            type: "practice",
            targetId: practiceTargetId,
            idempotencyKey: data.idempotencyKey,
            completionId: data.completionId,
            attemptId: data.attemptId,
            sessionId: data.sessionId
          });
        } else if (type === "reading_completed") {
          var articleId = data.articleId || data.targetId || "";
          if (articleId) {
            ledger.recordCompletion({
              type: "reading",
              targetId: articleId,
              idempotencyKey: data.idempotencyKey,
              completionId: data.completionId,
              attemptId: data.attemptId,
              sessionId: data.sessionId
            });
          }
        }
      }
    } catch (e) {}
    return saveStats(stats);
  }
  function completeTrainingTarget(link, activityType) { var target = setActiveLearningTarget(link); recordActivity(activityType || "practice_completed", target); return target; }
  function completeFunTraining(kind, link) {
    var target = setActiveLearningTarget(link || {});
    var activityByKind = { daily_challenge: "daily_challenge_completed", word_match: "word_match_completed", expression_challenge: "expression_challenge_completed", word_root_practice: "word_root_practice_completed", scenario_speaking: "scenario_speaking_completed", accent_challenge: "accent_challenge_completed" };
    var activityType = activityByKind[kind];
    if (!activityType) return target;
    recordActivity("practice_completed", target);
    recordActivity("fun_training", target);
    recordActivity(activityType, Object.assign({}, target, { minutes: 1, xp: 10 }));
    return target;
  }
  function getActivityStats() { return loadStats(); }
  function getBadgeProgress() { var s = loadStats(); return { reading: { current: s.readingMinutes, target: 10 }, streak: { current: Math.max(s.streakDays, s.readingStreak), target: 3 }, mistakeRepair: { current: s.mistakesRepaired, target: 5 }, pronunciation: { current: s.pronunciationPractices, target: 3 }, challenge: { current: s.dailyChallengeCompletedCount, target: 1 }, wordMatch: { current: s.wordMatchCompletedCount, target: 1 }, expressionChallenge: { current: s.expressionChallengeCompletedCount, target: 1 }, wordRoot: { current: s.wordRootPracticeCount, target: 1 }, scenarioSpeaking: { current: s.scenarioSpeakingCompletedCount, target: 1 }, accentChallenge: { current: s.accentChallengeCompletedCount, target: 1 }, funTraining: { current: s.funTrainings, target: 1 } }; }

  window.LearningContextLinker = { buildCurrentLearningContext: buildCurrentLearningContext, enrichMistakeItems: enrichMistakeItems, getFeatureLink: getFeatureLink, resolveFeatureTarget: resolveFeatureTarget, setActiveLearningTarget: setActiveLearningTarget, getActiveLearningTarget: getActiveLearningTarget, clearActiveLearningTarget: clearActiveLearningTarget, getCoreTrainingPlan: getCoreTrainingPlan, getFunTrainingPlan: getFunTrainingPlan, getReadingRecommendations: getReadingRecommendations, recordActivity: recordActivity, completeTrainingTarget: completeTrainingTarget, completeFunTraining: completeFunTraining, getActivityStats: getActivityStats, getBadgeProgress: getBadgeProgress };
})();
