(function () {
  "use strict";

  var SCHEMA_VERSION = 1;
  var CONTENT_VERSION = "pre-a1-vocabulary-practice-v1";
  var TARGET_ID = "seed-vocab-001";
  var TARGET_KIND = "word";
  var WORD = "hello";
  var MEANING = "你好";
  var LESSON_ID = "pre-a1-001";
  var SOURCE_TASK_ID = "vocabulary-choice-hello-meaning";
  var KNOWLEDGE_POINT_ID = "kp-pre-a1-001-vocabulary-hello-meaning";
  var VARIANT_GROUP_ID = "vg-pre-a1-001-vocabulary-hello-meaning";

  var EVIDENCE_RULE = Object.freeze({
    correct: "vocabulary_choice_correct",
    wrong: "vocabulary_choice_wrong"
  });
  var COMPLETION_RULE = Object.freeze({
    type: "correct_option_selected",
    requiredCorrectCount: 1
  });

  var VOCABULARY_PRACTICE_RESOURCES = Object.freeze([
    Object.freeze({
      resourceId: "practice-vocab-pre-a1-001-hello-meaning-reinforce-1",
      schemaVersion: SCHEMA_VERSION,
      contentVersion: CONTENT_VERSION,
      targetId: TARGET_ID,
      targetKind: TARGET_KIND,
      knowledgePointIds: Object.freeze([KNOWLEDGE_POINT_ID]),
      sourceLessonIds: Object.freeze([LESSON_ID]),
      sourceTaskIds: Object.freeze([SOURCE_TASK_ID]),
      modality: "vocabulary",
      practiceType: "vocabulary_choice",
      purpose: "reinforcement",
      targetText: WORD,
      prompt: "What does hello mean?",
      instruction: "Choose the Chinese meaning of the word.",
      options: Object.freeze([MEANING, "再见", "谢谢"]),
      correctAnswer: MEANING,
      difficulty: 1,
      estimatedSeconds: 20,
      evidenceRule: EVIDENCE_RULE,
      completionRule: COMPLETION_RULE,
      scorable: true,
      reassessmentEligible: false,
      variantGroupId: VARIANT_GROUP_ID,
      surfaceVariantId: "surface-vocab-hello-en-to-zh",
      status: "active"
    }),
    Object.freeze({
      resourceId: "practice-vocab-pre-a1-001-hello-meaning-reassess-1",
      schemaVersion: SCHEMA_VERSION,
      contentVersion: CONTENT_VERSION,
      targetId: TARGET_ID,
      targetKind: TARGET_KIND,
      knowledgePointIds: Object.freeze([KNOWLEDGE_POINT_ID]),
      sourceLessonIds: Object.freeze([LESSON_ID]),
      sourceTaskIds: Object.freeze([SOURCE_TASK_ID]),
      modality: "vocabulary",
      practiceType: "vocabulary_choice",
      purpose: "reassessment",
      targetText: MEANING,
      prompt: "Which English word means 你好?",
      instruction: "Choose a different surface to check the meaning.",
      options: Object.freeze([WORD, "please", "coffee"]),
      correctAnswer: WORD,
      difficulty: 2,
      estimatedSeconds: 20,
      evidenceRule: EVIDENCE_RULE,
      completionRule: COMPLETION_RULE,
      scorable: true,
      reassessmentEligible: true,
      variantGroupId: VARIANT_GROUP_ID,
      surfaceVariantId: "surface-vocab-hello-zh-to-en",
      status: "active"
    }),
    Object.freeze({
      resourceId: "practice-vocab-pre-a1-001-hello-meaning-reassess-2",
      schemaVersion: SCHEMA_VERSION,
      contentVersion: CONTENT_VERSION,
      targetId: TARGET_ID,
      targetKind: TARGET_KIND,
      knowledgePointIds: Object.freeze([KNOWLEDGE_POINT_ID]),
      sourceLessonIds: Object.freeze([LESSON_ID]),
      sourceTaskIds: Object.freeze([SOURCE_TASK_ID]),
      modality: "vocabulary",
      practiceType: "vocabulary_choice",
      purpose: "reassessment",
      targetText: "___, I'm Zhang.",
      prompt: "Choose the word that completes the greeting.",
      instruction: "Use the word in a short greeting sentence.",
      options: Object.freeze(["Coffee", "Hello", "Water"]),
      correctAnswer: "Hello",
      difficulty: 3,
      estimatedSeconds: 25,
      evidenceRule: EVIDENCE_RULE,
      completionRule: COMPLETION_RULE,
      scorable: true,
      reassessmentEligible: true,
      variantGroupId: VARIANT_GROUP_ID,
      surfaceVariantId: "surface-vocab-hello-context-gap",
      status: "active"
    })
  ]);

  var api = {
    VOCABULARY_PRACTICE_RESOURCES: VOCABULARY_PRACTICE_RESOURCES
  };

  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (typeof window !== "undefined") window.VocabularyPracticeResources = api;
})();
