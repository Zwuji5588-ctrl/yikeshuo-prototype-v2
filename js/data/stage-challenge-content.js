/* ── Pre-A1 阶段挑战题目库与评分逻辑 ──
 * 题目来源：Pre-A1 5 节核心课程内容（pre-a1-001 ~ pre-a1-005）
 * 不使用下一阶段（A1）的内容；不使用随机发音分数判定通过
 * 评分：总分 100，通过线 75，分项最低 60%
 */
(function () {
  "use strict";

  // ── 挑战题目（12 题，覆盖 6 种题型）──
  // dimension: vocabulary / grammar / comprehension
  // comprehension 包含 listening / expression / reading / scenario
  const CHALLENGE_QUESTIONS = [
    // 词汇理解（3 题，共 30 分）
    {
      id: "q01",
      type: "vocabulary",
      dimension: "vocabulary",
      question: "“Hello” 是什么意思？",
      options: ["你好", "再见", "谢谢", "对不起"],
      correctAnswer: 0,
      explanation: "Hello 用于打招呼，表示“你好”。",
      sourceLesson: "pre-a1-001",
      points: 10
    },
    {
      id: "q02",
      type: "vocabulary",
      dimension: "vocabulary",
      question: "“coffee” 是什么意思？",
      options: ["茶", "咖啡", "牛奶", "水"],
      correctAnswer: 1,
      explanation: "coffee 表示“咖啡”。",
      sourceLesson: "pre-a1-003",
      points: 10
    },
    {
      id: "q03",
      type: "vocabulary",
      dimension: "vocabulary",
      question: "“Thank you” 是什么意思？",
      options: ["不客气", "对不起", "谢谢你", "没关系"],
      correctAnswer: 2,
      explanation: "Thank you 表示“谢谢你”。",
      sourceLesson: "pre-a1-005",
      points: 10
    },
    // 基础语法（3 题，共 30 分）
    {
      id: "q04",
      type: "grammar",
      dimension: "grammar",
      question: "选择正确的句子：表达“我喜欢咖啡”。",
      options: ["I like coffee.", "I likes coffee.", "I am like coffee.", "Me like coffee."],
      correctAnswer: 0,
      explanation: "主语 I 后用动词原形 like。",
      sourceLesson: "pre-a1-003",
      points: 10
    },
    {
      id: "q05",
      type: "grammar",
      dimension: "grammar",
      question: "选择正确的句子：表达“我想要咖啡”。",
      options: ["I wants coffee.", "I want coffee.", "I wanting coffee.", "Me want coffee."],
      correctAnswer: 1,
      explanation: "主语 I 后用动词原形 want。",
      sourceLesson: "pre-a1-004",
      points: 10
    },
    {
      id: "q06",
      type: "grammar",
      dimension: "grammar",
      question: "“I'm” 是什么的缩写？",
      options: ["I am", "I will", "I have", "I do"],
      correctAnswer: 0,
      explanation: "I'm = I am，用于自我介绍。",
      sourceLesson: "pre-a1-001",
      points: 10
    },
    // 简短听力理解（2 题，共 20 分）
    {
      id: "q07",
      type: "listening",
      dimension: "comprehension",
      question: "听到 “Nice to meet you.”，对方在做什么？",
      options: ["在告别", "在介绍自己", "在表达很高兴认识你", "在点咖啡"],
      correctAnswer: 2,
      explanation: "Nice to meet you. 表示“很高兴认识你”，是礼貌回应。",
      sourceLesson: "pre-a1-002",
      points: 10
    },
    {
      id: "q08",
      type: "listening",
      dimension: "comprehension",
      question: "听到 “I want coffee.”，说话人想要什么？",
      options: ["茶", "咖啡", "牛奶", "水"],
      correctAnswer: 1,
      explanation: "want 表示“想要”，coffee 表示“咖啡”。",
      sourceLesson: "pre-a1-004",
      points: 10
    },
    // 基础表达选择（2 题，共 10 分）
    {
      id: "q09",
      type: "expression",
      dimension: "comprehension",
      question: "别人说 “Hello, I'm Zhang.”，你应该怎么回应？",
      options: ["Thank you.", "Nice to meet you.", "I like coffee.", "Sorry."],
      correctAnswer: 1,
      explanation: "别人介绍自己后，礼貌回应用 Nice to meet you.",
      sourceLesson: "pre-a1-002",
      points: 5
    },
    {
      id: "q10",
      type: "expression",
      dimension: "comprehension",
      question: "完成句子：“Hello, I'm ___.”（你的名字）",
      options: ["Zhang", "like", "want", "coffee"],
      correctAnswer: 0,
      explanation: "I'm 后接名字，用于自我介绍。",
      sourceLesson: "pre-a1-001",
      points: 5
    },
    // 简短阅读理解（1 题，共 5 分）
    {
      id: "q11",
      type: "reading",
      dimension: "comprehension",
      question: "阅读：A: “Hello, I'm Li. I like coffee.” B: “Nice to meet you.” A 喜欢什么？",
      options: ["茶", "咖啡", "牛奶", "不知道"],
      correctAnswer: 1,
      explanation: "A 说 I like coffee，表示喜欢咖啡。",
      sourceLesson: "pre-a1-003",
      points: 5
    },
    // 课程核心场景应用（1 题，共 5 分）
    {
      id: "q12",
      type: "scenario",
      dimension: "comprehension",
      question: "在咖啡店，你想点一杯咖啡，应该说？",
      options: ["Hello, I'm coffee.", "I want coffee.", "Nice to meet you.", "Thank you, coffee."],
      correctAnswer: 1,
      explanation: "用 I want coffee. 表达想要咖啡。",
      sourceLesson: "pre-a1-004",
      points: 5
    }
  ];

  // 发音题：mock / 不计分（当前无真实 ASR）
  const PRONUNCIATION_DEMO = {
    id: "pronunciation_demo",
    type: "pronunciation",
    dimension: "non_scoring",
    question: "请朗读：“Hello, I'm Zhang.”",
    instructions: "此题为体验项，不计入挑战评分。当前原型未接入真实 ASR。",
    isMock: true,
    scored: false,
    explanation: "当前发音评估为 mock 边界，不影响挑战通过判定。"
  };

  // ── 评分常量 ──
  const TOTAL_QUESTIONS = CHALLENGE_QUESTIONS.length;
  const TOTAL_SCORE = 100;
  const PASS_SCORE = 75;
  const VOCAB_MIN_RATIO = 0.60;
  const GRAMMAR_MIN_RATIO = 0.60;
  const COMPREHENSION_MIN_RATIO = 0.60;

  // 维度满分
  const DIMENSION_MAX = {
    vocabulary: 30,   // q01-q03
    grammar: 30,      // q04-q06
    comprehension: 40  // q07-q12
  };

  // 获取挑战题目（含发音体验题，但发音不计分）
  function getChallengeQuestions() {
    return {
      questions: CHALLENGE_QUESTIONS.map((q) => ({ ...q })),
      pronunciationDemo: { ...PRONUNCIATION_DEMO },
      totalQuestions: TOTAL_QUESTIONS,
      totalScore: TOTAL_SCORE,
      passScore: PASS_SCORE,
      estimatedMinutes: "5–8 分钟",
      dimensionMax: { ...DIMENSION_MAX }
    };
  }

  // 评分：接收答案数组，返回结构化结果
  // answers: [{ questionId, selectedIndex }] 或 { questionId: selectedIndex }
  function scoreChallenge(answers) {
    if (!answers) return null;

    // 归一化答案为数组
    let answerList;
    if (Array.isArray(answers)) {
      answerList = answers;
    } else if (typeof answers === "object") {
      answerList = Object.keys(answers).map((qid) => ({
        questionId: qid,
        selectedIndex: answers[qid]
      }));
    } else {
      return null;
    }

    // 构建答案映射
    const answerMap = {};
    for (const a of answerList) {
      if (a && a.questionId) {
        answerMap[a.questionId] = a.selectedIndex;
      }
    }

    // 逐题评分
    let totalScore = 0;
    let correctCount = 0;
    const dimensionScores = {
      vocabulary: { score: 0, max: 0, correct: 0, total: 0 },
      grammar: { score: 0, max: 0, correct: 0, total: 0 },
      comprehension: { score: 0, max: 0, correct: 0, total: 0 }
    };
    const weakItems = [];
    const questionResults = [];

    for (const q of CHALLENGE_QUESTIONS) {
      const userAnswer = answerMap[q.id];
      const isCorrect = userAnswer === q.correctAnswer;
      const dimension = q.dimension || "comprehension";

      dimensionScores[dimension].max += q.points;
      dimensionScores[dimension].total += 1;

      if (isCorrect) {
        totalScore += q.points;
        correctCount += 1;
        dimensionScores[dimension].score += q.points;
        dimensionScores[dimension].correct += 1;
      } else {
        weakItems.push({
          questionId: q.id,
          type: q.type,
          dimension,
          sourceLesson: q.sourceLesson,
          userAnswer,
          correctAnswer: q.correctAnswer,
          explanation: q.explanation
        });
      }

      questionResults.push({
        questionId: q.id,
        type: q.type,
        dimension,
        isCorrect,
        userAnswer,
        correctAnswer: q.correctAnswer,
        points: q.points,
        earnedPoints: isCorrect ? q.points : 0
      });
    }

    // 计算维度正确率
    const vocabRatio = dimensionScores.vocabulary.total > 0
      ? dimensionScores.vocabulary.correct / dimensionScores.vocabulary.total : 0;
    const grammarRatio = dimensionScores.grammar.total > 0
      ? dimensionScores.grammar.correct / dimensionScores.grammar.total : 0;
    const comprehensionRatio = dimensionScores.comprehension.total > 0
      ? dimensionScores.comprehension.correct / dimensionScores.comprehension.total : 0;

    // 判定通过条件
    const scorePassed = totalScore >= PASS_SCORE;
    const vocabPassed = vocabRatio >= VOCAB_MIN_RATIO;
    const grammarPassed = grammarRatio >= GRAMMAR_MIN_RATIO;
    const comprehensionPassed = comprehensionRatio >= COMPREHENSION_MIN_RATIO;
    const passed = scorePassed && vocabPassed && grammarPassed && comprehensionPassed;

    // 未达标维度
    const weakDimensions = [];
    if (!vocabPassed) weakDimensions.push("vocabulary");
    if (!grammarPassed) weakDimensions.push("grammar");
    if (!comprehensionPassed) weakDimensions.push("comprehension");

    return {
      score: totalScore,
      maxScore: TOTAL_SCORE,
      passScore: PASS_SCORE,
      passed,
      correctCount,
      totalQuestions: TOTAL_QUESTIONS,
      dimensionScores: {
        vocabulary: { ...dimensionScores.vocabulary, ratio: vocabRatio, passed: vocabPassed },
        grammar: { ...dimensionScores.grammar, ratio: grammarRatio, passed: grammarPassed },
        comprehension: { ...dimensionScores.comprehension, ratio: comprehensionRatio, passed: comprehensionPassed }
      },
      weakDimensions,
      weakItems,
      questionResults,
      scorePassed,
      vocabPassed,
      grammarPassed,
      comprehensionPassed,
      pronunciationExcluded: true,  // mock 发音不计分
      boundary: "mock_pronunciation_excluded_from_scoring"
    };
  }

  // 获取挑战说明（开始页展示）
  function getChallengeIntro() {
    return {
      title: "Pre-A1 阶段挑战",
      purpose: "确认你是否具备进入 A1 的基础能力",
      estimatedMinutes: "5–8 分钟",
      totalQuestions: TOTAL_QUESTIONS,
      totalScore: TOTAL_SCORE,
      passScore: PASS_SCORE,
      canExitMidway: true,
      failureDoesNotClearProgress: true,
      canRetry: true,
      scoringRules: [
        "总分 ≥ " + PASS_SCORE + " 分",
        "词汇正确率 ≥ " + Math.round(VOCAB_MIN_RATIO * 100) + "%",
        "语法正确率 ≥ " + Math.round(GRAMMAR_MIN_RATIO * 100) + "%",
        "理解类正确率 ≥ " + Math.round(COMPREHENSION_MIN_RATIO * 100) + "%"
      ],
      pronunciationNote: "发音部分为体验项，不计入评分（当前未接入真实 ASR）"
    };
  }

  var api = {
    getChallengeQuestions,
    scoreChallenge,
    getChallengeIntro,
    CHALLENGE_QUESTIONS,
    TOTAL_QUESTIONS,
    TOTAL_SCORE,
    PASS_SCORE,
    VOCAB_MIN_RATIO,
    GRAMMAR_MIN_RATIO,
    COMPREHENSION_MIN_RATIO,
    DIMENSION_MAX
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }

  if (typeof window !== "undefined") {
    window.StageChallengeContent = api;
  }
})();
