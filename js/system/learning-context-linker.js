(function () {
  "use strict";

  var ACTIVITY_KEY = "yikeshuo_learning_activity_stats_v1";
  var memoryStats = null;
  var FALLBACK_WORDS = ["coffee", "please", "tea", "water", "hello", "name"];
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
  function getLevel() { try { return window.UserState?.build?.().level || window.STORE?.get?.(window.STORE.KEYS.LEVEL) || "A1"; } catch (e) { return "A1"; } }

  function buildCurrentLearningContext(options) {
    var opts = options || {}; var state = opts.learningState || learningState(); var completed = array(state.completedLessons);
    var currentLessonId = opts.currentLessonId || state.lastRecommendedLesson || completed[completed.length - 1] || "pre-a1-001";
    var currentLesson = lessonById(currentLessonId) || lessonById("pre-a1-001") || {};
    var recentLessonIds = unique(completed.slice(-3).reverse()); var recentLessons = recentLessonIds.map(lessonById).filter(Boolean);
    var nearbyLessonIds = array(domain()?.lessons).filter(function (lesson) { return lesson.seriesId && lesson.seriesId === currentLesson.seriesId && lesson.lessonId !== currentLesson.lessonId; }).sort(function (a, b) { return (a.seriesOrder || 0) - (b.seriesOrder || 0); }).slice(0, 3).map(function (lesson) { return lesson.lessonId; });
    var currentWords = wordsForLesson(currentLesson); var recentWords = recentLessons.flatMap(wordsForLesson);
    var mistakes = enrichMistakeItems(opts.mistakeItems || readErrorbook(), { currentLessonId: currentLessonId });
    return {
      currentLessonId: currentLessonId, currentStage: currentLesson.stageId || "pre-a1", currentLevel: opts.currentLevel || getLevel(), currentTopic: currentLesson.scenarioId || currentLesson.seriesId || "daily",
      recentLessonIds: recentLessonIds, nearbyLessonIds: nearbyLessonIds, currentCourseWords: currentWords, recentCourseWords: recentWords,
      currentCourseSentences: sentencesForLesson(currentLesson), recentCourseSentences: recentLessons.flatMap(sentencesForLesson),
      currentGrammarPoints: grammarForLesson(currentLesson), recentGrammarPoints: recentLessons.flatMap(grammarForLesson),
      currentPhonemeTargets: phonemesForLesson(currentLesson), recentPhonemeTargets: recentLessons.flatMap(phonemesForLesson),
      currentCollocations: collocationsForWords(currentWords), recentCollocations: collocationsForWords(recentWords),
      weakChunks: array(state.weakChunks).slice(), mistakeItems: mistakes, reviewTargets: array(state.reviewHistory).slice(-10),
      recommendedPracticeTargets: window.PracticeEngine?.getRecommendations?.(state) || [], readingLevel: opts.readingLevel || getLevel(),
      activityStats: getActivityStats(), pendingRescuePacks: array(state.pendingRescuePacks).slice(),
      sourcePriority: ["current_course", "recent_courses", "current_stage", "weaknesses", "fallback"]
    };
  }

  function inferTarget(item, context) {
    var kind = item.cat || item.type; var lessonId = item.sourceLessonId || context?.currentLessonId || "pre-a1-001";
    if (["pronounce", "pronunciation", "phoneme"].includes(kind)) { var sound = item.phonemeId || ((item.mistake || "").match(/[θðfvszʃʒ]|iː|ɪ|æ|ə|ʌ/) || [])[0] || "θ"; return { from: "mistake_book", targetFeature: "pronunciation_practice", targetId: sound, phonemeId: sound, targetSound: "/" + sound + "/", targetWord: item.targetWord || (item.correct || "").split(/[ ·]/)[0], sourceLessonId: lessonId, practiceTarget: "phonetics" }; }
    if (kind === "grammar") { var grammarId = item.grammarPointId || (/yesterday|went|past/i.test((item.mistake || "") + (item.correct || "")) ? "simple_past" : "sentence_pattern_repair"); return { from: "mistake_book", targetFeature: "grammar_practice", targetId: grammarId, grammarPointId: grammarId, grammarLabel: item.grammarLabel || item.note || "同句型修复", exampleSentence: item.correct, sourceLessonId: lessonId, practiceTarget: "grammar-training" }; }
    if (["spell", "spelling"].includes(kind)) { var word = item.correctWord || item.correct || ""; return { from: "mistake_book", targetFeature: "spelling_practice", targetId: item.wordId || word.toLowerCase(), wordId: item.wordId || word.toLowerCase(), correctWord: word, userAnswer: item.userAnswer || item.mistake, sourceLessonId: lessonId, practiceTarget: "word-practice" }; }
    var phrase = item.correctPhrase || (item.correct || "").split("·")[0].trim(); return { from: "mistake_book", targetFeature: "collocation_practice", targetId: item.phraseId || phrase.toLowerCase().replace(/\s+/g, "_"), phraseId: item.phraseId || phrase.toLowerCase().replace(/\s+/g, "_"), correctPhrase: phrase, wrongPhrase: item.wrongPhrase || item.mistake, exampleSentence: item.exampleSentence || item.correct, sourceLessonId: lessonId, practiceTarget: "word-practice" };
  }
  function enrichMistakeItems(items, context) { return array(items).map(function (item) { return Object.assign({}, item, inferTarget(item, context)); }); }
  function getFeatureLink(from, targetFeature, targetId, extra) { return Object.assign({ from: from, targetFeature: targetFeature, targetId: targetId }, extra || {}); }
  function getCoreTrainingPlan(context) { var ctx = context || buildCurrentLearningContext(); var words = unique(ctx.currentCourseWords.concat(ctx.recentCourseWords).map(function (item) { return item.word || item.text; }).concat(FALLBACK_WORDS)).slice(0, 12); return { speaking: { source: ctx.currentTopic, lessonIds: [ctx.currentLessonId].concat(ctx.recentLessonIds), weakChunks: ctx.weakChunks }, vocabulary: { words: words, source: ctx.currentCourseWords.length ? "current_course" : "fallback" }, listening: { sentences: ctx.currentCourseSentences.concat(ctx.recentCourseSentences), level: ctx.currentLevel }, pronunciation: { phonemes: ctx.mistakeItems.filter(function (m) { return m.targetFeature === "pronunciation_practice"; }).map(function (m) { return m.phonemeId; }).concat(ctx.currentPhonemeTargets.map(function (p) { return p.phonemeId; })) }, grammar: { points: ctx.currentGrammarPoints.concat(ctx.mistakeItems.filter(function (m) { return m.targetFeature === "grammar_practice"; })), fallbackTarget: "practice" } }; }
  function getFunTrainingPlan(context) { var ctx = context || buildCurrentLearningContext(); var core = getCoreTrainingPlan(ctx); return { dailyChallenge: { targetLevel: ctx.currentLevel, lessonIds: [ctx.currentLessonId].concat(ctx.recentLessonIds), mix: { currentRecent: 60, oldWeakness: 30, sameLevelExpansion: 10 } }, wordMatch: { words: core.vocabulary.words, source: core.vocabulary.source }, listeningChoice: { level: ctx.currentLevel, lessonIds: ctx.recentLessonIds }, pairing: { words: core.vocabulary.words, weakChunks: ctx.weakChunks }, timedChallenge: { level: ctx.currentLevel, currentStage: ctx.currentStage }, checkpoint: { nearbyLessonIds: ctx.nearbyLessonIds, fallback: "same_level_content" } }; }
  function levelDistance(a, b) { var levels = ["A0", "Pre-A1", "A1", "A2", "B1", "B2", "C1", "C2"]; return Math.abs(Math.max(0, levels.indexOf(a)) - Math.max(0, levels.indexOf(b))); }
  function getReadingRecommendations(articles, context) { var ctx = context || buildCurrentLearningContext(); var words = unique(ctx.currentCourseWords.concat(ctx.recentCourseWords).map(function (item) { return String(item.word || item.text || "").toLowerCase(); })); return array(articles).map(function (article) { var vocab = array(article.vocab || article.vocabulary).map(function (word) { return String(word).toLowerCase(); }); var topicMatch = [article.cat, article.category, article.sub, article.cover].filter(Boolean).some(function (value) { return String(ctx.currentTopic).includes(String(value)) || String(value).includes(String(ctx.currentTopic)); }); var wordMatches = vocab.filter(function (word) { return words.includes(word); }).length; return Object.assign({}, article, { linkageScore: Math.max(0, 40 - levelDistance(article.level, ctx.readingLevel) * 20) + (topicMatch ? 40 : 0) + wordMatches * 5, linkageTarget: getFeatureLink("reading_recommendation", "reading_article", article.id, { targetLevel: article.level }) }); }).filter(function (article) { return levelDistance(article.level, ctx.readingLevel) <= 1; }).sort(function (a, b) { return b.linkageScore - a.linkageScore; }); }
  function defaultStats() { return { readingMinutes: 0, articlesRead: 0, wordsLookedUp: 0, readingCompleted: 0, readingStreak: 0, coursesCompleted: 0, practicesCompleted: 0, mistakesRepaired: 0, pronunciationPractices: 0, listeningPractices: 0, vocabularyReviews: 0, dailyChallenges: 0, funTrainings: 0, streakDays: 0, updatedAt: null }; }
  function loadStats() { try { return Object.assign(defaultStats(), window.STORE?.getJSON?.(ACTIVITY_KEY, {}) || memoryStats || {}); } catch (e) { return Object.assign(defaultStats(), memoryStats || {}); } }
  function saveStats(stats) { memoryStats = stats; try { window.STORE?.setJSON?.(ACTIVITY_KEY, stats); } catch (e) {} return clone(stats); }
  function recordActivity(type, payload) { var stats = loadStats(); var data = payload || {}; var map = { reading_completed: "readingCompleted", article_read: "articlesRead", word_looked_up: "wordsLookedUp", course_completed: "coursesCompleted", practice_completed: "practicesCompleted", mistake_repaired: "mistakesRepaired", pronunciation_practice: "pronunciationPractices", listening_practice: "listeningPractices", vocabulary_review: "vocabularyReviews", daily_challenge: "dailyChallenges", fun_training: "funTrainings" }; if (type === "reading_minutes") stats.readingMinutes += Number(data.minutes || 0); else if (map[type]) stats[map[type]] += Number(data.count || 1); if (type === "article_read" || type === "reading_completed") stats.readingStreak = Math.max(stats.readingStreak, Number(data.streak || 1)); stats.updatedAt = new Date().toISOString(); return saveStats(stats); }
  function getActivityStats() { return loadStats(); }
  function getBadgeProgress() { var s = loadStats(); return { reading: { current: s.readingMinutes, target: 10 }, streak: { current: Math.max(s.streakDays, s.readingStreak), target: 3 }, mistakeRepair: { current: s.mistakesRepaired, target: 5 }, pronunciation: { current: s.pronunciationPractices, target: 3 }, challenge: { current: s.dailyChallenges, target: 1 }, funTraining: { current: s.funTrainings, target: 1 } }; }
  window.LearningContextLinker = { buildCurrentLearningContext: buildCurrentLearningContext, enrichMistakeItems: enrichMistakeItems, getFeatureLink: getFeatureLink, getCoreTrainingPlan: getCoreTrainingPlan, getFunTrainingPlan: getFunTrainingPlan, getReadingRecommendations: getReadingRecommendations, recordActivity: recordActivity, getActivityStats: getActivityStats, getBadgeProgress: getBadgeProgress };
})();
