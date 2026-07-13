(function () {
  "use strict";

  var SCHEMA_VERSION = 1;
  var CONTENT_VERSION = "pre-a1-listening-practice-v1";
  var KNOWLEDGE_POINT_ID = "kp-pre-a1-001-listening-variants";
  var TARGET_TEXT = "I'd like a coffee, please.";
  var VARIANT_GROUP_ID = "vg-pre-a1-001-listening-variants-coffee-order";

  // legacy runtime remains active; registry is not yet wired into live PracticeEngine.
  var LISTENING_PRACTICE_RESOURCES = Object.freeze([
    Object.freeze({
      resourceId: "practice-listen-pre-a1-001-coffee-order-reinforce-1",
      schemaVersion: SCHEMA_VERSION,
      contentVersion: CONTENT_VERSION,
      knowledgePointIds: Object.freeze([KNOWLEDGE_POINT_ID]),
      sourceLessonIds: Object.freeze(["pre-a1-001"]),
      sourceTaskIds: Object.freeze(["listen-choice-2", "listen-choice-3"]),
      modality: "listening",
      practiceType: "listen_choice",
      purpose: "reinforcement",
      targetText: TARGET_TEXT,
      prompt: "Which sentence did you hear?",
      instruction: "Listen again and separate coffee from iced coffee and water.",
      options: Object.freeze([
        TARGET_TEXT,
        "I'd like an iced coffee, please.",
        "I'd like water, please."
      ]),
      correctAnswer: TARGET_TEXT,
      difficulty: 2,
      estimatedSeconds: 25,
      evidenceRule: Object.freeze({ correct: "listen_choice_correct", wrong: "listen_choice_wrong" }),
      completionRule: Object.freeze({ type: "correct_option_selected", requiredCorrectCount: 1 }),
      scorable: true,
      reassessmentEligible: false,
      variantGroupId: VARIANT_GROUP_ID,
      surfaceVariantId: "surface-reinforce-coffee-vs-iced-water",
      status: "active"
    }),
    Object.freeze({
      resourceId: "practice-listen-pre-a1-001-coffee-order-reassess-1",
      schemaVersion: SCHEMA_VERSION,
      contentVersion: CONTENT_VERSION,
      knowledgePointIds: Object.freeze([KNOWLEDGE_POINT_ID]),
      sourceLessonIds: Object.freeze(["pre-a1-001"]),
      sourceTaskIds: Object.freeze(["listen-choice-2"]),
      modality: "listening",
      practiceType: "listen_choice",
      purpose: "reassessment",
      targetText: TARGET_TEXT,
      prompt: "This time, which sentence did you hear?",
      instruction: "Choose the order response without looking back at the original line.",
      options: Object.freeze([
        "I'd like an iced coffee, please.",
        TARGET_TEXT,
        "I'd like a tea, please."
      ]),
      correctAnswer: TARGET_TEXT,
      difficulty: 3,
      estimatedSeconds: 30,
      evidenceRule: Object.freeze({ correct: "listen_choice_correct", wrong: "listen_choice_wrong" }),
      completionRule: Object.freeze({ type: "correct_option_selected", requiredCorrectCount: 1 }),
      scorable: true,
      reassessmentEligible: true,
      variantGroupId: VARIANT_GROUP_ID,
      surfaceVariantId: "surface-reassess-iced-tea-order",
      status: "active"
    }),
    Object.freeze({
      resourceId: "practice-listen-pre-a1-001-coffee-order-reassess-2",
      schemaVersion: SCHEMA_VERSION,
      contentVersion: CONTENT_VERSION,
      knowledgePointIds: Object.freeze([KNOWLEDGE_POINT_ID]),
      sourceLessonIds: Object.freeze(["pre-a1-001"]),
      sourceTaskIds: Object.freeze(["listen-choice-3"]),
      modality: "listening",
      practiceType: "listen_choice",
      purpose: "reassessment",
      targetText: TARGET_TEXT,
      prompt: "After listening, choose the natural coffee order.",
      instruction: "Pay attention to a coffee and the polite ending please.",
      options: Object.freeze([
        "I'd like water, please.",
        "I'd like a coffee.",
        TARGET_TEXT
      ]),
      correctAnswer: TARGET_TEXT,
      difficulty: 4,
      estimatedSeconds: 30,
      evidenceRule: Object.freeze({ correct: "listen_choice_correct", wrong: "listen_choice_wrong" }),
      completionRule: Object.freeze({ type: "correct_option_selected", requiredCorrectCount: 1 }),
      scorable: true,
      reassessmentEligible: true,
      variantGroupId: VARIANT_GROUP_ID,
      surfaceVariantId: "surface-reassess-water-short-form",
      status: "active"
    })
  ]);

  var api = {
    LISTENING_PRACTICE_RESOURCES: LISTENING_PRACTICE_RESOURCES
  };

  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (typeof window !== "undefined") window.ListeningPracticeResources = api;
})();
