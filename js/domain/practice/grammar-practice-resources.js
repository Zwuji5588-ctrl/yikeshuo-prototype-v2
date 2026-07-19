(function () {
  "use strict";

  var SCHEMA_VERSION = 1;
  var CONTENT_VERSION = "grammar-practice-v1";
  var TARGET_ID = "grammar-present-simple-third-person-singular";
  var TARGET_KIND = "grammar_point";
  var LESSON_ID = "practice-grammar-training";
  var SOURCE_TASK_ID = "grammar-diagnostic-present-simple-third-person-singular";
  var KNOWLEDGE_POINT_ID = "grammar-present-simple-third-person-singular";
  var VARIANT_GROUP_ID = "vg-grammar-present-simple-third-person-singular";

  var EVIDENCE_RULE = Object.freeze({
    correct: "grammar_choice_correct",
    wrong: "grammar_choice_wrong"
  });
  var COMPLETION_RULE = Object.freeze({
    type: "correct_option_selected",
    requiredCorrectCount: 1
  });

  var GRAMMAR_PRACTICE_RESOURCES = Object.freeze([
    Object.freeze({
      resourceId: "practice-grammar-3ps-reinforce-1",
      schemaVersion: SCHEMA_VERSION,
      contentVersion: CONTENT_VERSION,
      targetId: TARGET_ID,
      targetKind: TARGET_KIND,
      knowledgePointIds: Object.freeze([KNOWLEDGE_POINT_ID]),
      sourceLessonIds: Object.freeze([LESSON_ID]),
      sourceTaskIds: Object.freeze([SOURCE_TASK_ID]),
      modality: "grammar",
      practiceType: "grammar_choice",
      purpose: "reinforcement",
      targetText: "He ___ (drink) coffee every morning.",
      prompt: "He ___ (drink) coffee every morning.",
      instruction: "Choose the correct present simple verb form.",
      options: Object.freeze(["drink", "drinks", "drank", "drinking"]),
      correctAnswer: "drinks",
      difficulty: 1,
      estimatedSeconds: 20,
      evidenceRule: EVIDENCE_RULE,
      completionRule: COMPLETION_RULE,
      scorable: true,
      reassessmentEligible: false,
      variantGroupId: VARIANT_GROUP_ID,
      surfaceVariantId: "surface-grammar-3ps-drinks-reinforce",
      status: "active"
    }),
    Object.freeze({
      resourceId: "practice-grammar-3ps-reassess-1",
      schemaVersion: SCHEMA_VERSION,
      contentVersion: CONTENT_VERSION,
      targetId: TARGET_ID,
      targetKind: TARGET_KIND,
      knowledgePointIds: Object.freeze([KNOWLEDGE_POINT_ID]),
      sourceLessonIds: Object.freeze([LESSON_ID]),
      sourceTaskIds: Object.freeze([SOURCE_TASK_ID]),
      modality: "grammar",
      practiceType: "grammar_choice",
      purpose: "reassessment",
      targetText: "My brother ___ (like) tea.",
      prompt: "My brother ___ (like) tea.",
      instruction: "Use a different sentence to check the same grammar point.",
      options: Object.freeze(["like", "likes", "liked", "liking"]),
      correctAnswer: "likes",
      difficulty: 2,
      estimatedSeconds: 20,
      evidenceRule: EVIDENCE_RULE,
      completionRule: COMPLETION_RULE,
      scorable: true,
      reassessmentEligible: true,
      variantGroupId: VARIANT_GROUP_ID,
      surfaceVariantId: "surface-grammar-3ps-likes-reassess",
      status: "active"
    }),
    Object.freeze({
      resourceId: "practice-grammar-3ps-reassess-2",
      schemaVersion: SCHEMA_VERSION,
      contentVersion: CONTENT_VERSION,
      targetId: TARGET_ID,
      targetKind: TARGET_KIND,
      knowledgePointIds: Object.freeze([KNOWLEDGE_POINT_ID]),
      sourceLessonIds: Object.freeze([LESSON_ID]),
      sourceTaskIds: Object.freeze([SOURCE_TASK_ID]),
      modality: "grammar",
      practiceType: "grammar_choice",
      purpose: "reassessment",
      targetText: "Anna ___ (study) English every night.",
      prompt: "Anna ___ (study) English every night.",
      instruction: "Choose the form that fits a third-person singular subject.",
      options: Object.freeze(["study", "studies", "studied", "studying"]),
      correctAnswer: "studies",
      difficulty: 3,
      estimatedSeconds: 25,
      evidenceRule: EVIDENCE_RULE,
      completionRule: COMPLETION_RULE,
      scorable: true,
      reassessmentEligible: true,
      variantGroupId: VARIANT_GROUP_ID,
      surfaceVariantId: "surface-grammar-3ps-studies-reassess",
      status: "active"
    })
  ]);

  var api = {
    GRAMMAR_PRACTICE_RESOURCES: GRAMMAR_PRACTICE_RESOURCES
  };

  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (typeof window !== "undefined") window.GrammarPracticeResources = api;
})();
