(function () {
  "use strict";

  var ADAPTER_TYPE = "learning_flow_adapter_placeholder";
  var ADAPTER_NAME = "LearningFlowAdapterPlaceholder";
  var eventCounter = 0;

  function isPlainObject(value) {
    return value !== null && typeof value === "object" && !Array.isArray(value);
  }

  function clone(value) {
    return value === null || value === undefined ? value : JSON.parse(JSON.stringify(value));
  }

  function createLearningFlowAdapterPlaceholder() {
    function createEvent(flowType, sourceSystem, targetSystem, sourceId, payload, metadata) {
      eventCounter += 1;
      return {
        eventId: "integration_event_" + flowType + "_" + Date.now() + "_" + eventCounter,
        flowType: flowType,
        sourceSystem: sourceSystem,
        targetSystem: targetSystem,
        sourceId: sourceId || "",
        payload: isPlainObject(payload) ? clone(payload) : {},
        metadata: isPlainObject(metadata) ? clone(metadata) : {},
        createdAt: Date.now(),
      };
    }

    function mapLessonStartToEvent(input) {
      var value = isPlainObject(input) ? input : {};
      return Promise.resolve(createEvent("lesson_start", "course_content", "seven_step_runner", value.lessonId, { userId: value.userId || "", lessonId: value.lessonId || "" }, { adapterStatus: "placeholder" }));
    }

    function mapLessonStepCompletedToEvent(input) {
      var value = isPlainObject(input) ? input : {};
      return Promise.resolve(createEvent("lesson_step_completed", "seven_step_runner", "speech_capability", value.stepId, { userId: value.userId || "", lessonId: value.lessonId || "", stepId: value.stepId || "", stepType: value.stepType || "" }, { adapterStatus: "placeholder" }));
    }

    function mapSpeechAssessmentToEvent(input) {
      var value = isPlainObject(input) ? input : {};
      var assessment = isPlainObject(value.assessment) ? clone(value.assessment) : {};
      return Promise.resolve(createEvent("speech_assessment_completed", "speech_capability", "learning_decision", assessment.assessmentId || value.lessonId, { userId: value.userId || "", lessonId: value.lessonId || "", assessment: assessment }, { adapterStatus: "placeholder" }));
    }

    function mapLessonCompletedToEvent(input) {
      var value = isPlainObject(input) ? input : {};
      return Promise.resolve(createEvent("lesson_completed", "learning_decision", "user_data", value.lessonId, { userId: value.userId || "", lessonId: value.lessonId || "", lessonResult: clone(value.lessonResult || {}) }, { adapterStatus: "placeholder" }));
    }

    function mapReviewCompletedToEvent(input) {
      var value = isPlainObject(input) ? input : {};
      return Promise.resolve(createEvent("review_completed", "learning_decision", "user_data", value.reviewId, { userId: value.userId || "", reviewId: value.reviewId || "", reviewResult: clone(value.reviewResult || {}) }, { adapterStatus: "placeholder" }));
    }

    function mapStageCompletedToEvent(input) {
      var value = isPlainObject(input) ? input : {};
      return Promise.resolve(createEvent("stage_completed", "learning_decision", "user_data", value.stageId, { userId: value.userId || "", stageId: value.stageId || "", stageResult: clone(value.stageResult || {}) }, { adapterStatus: "placeholder" }));
    }

    return {
      adapterType: ADAPTER_TYPE,
      adapterName: ADAPTER_NAME,
      mapLessonStartToEvent: mapLessonStartToEvent,
      mapLessonStepCompletedToEvent: mapLessonStepCompletedToEvent,
      mapSpeechAssessmentToEvent: mapSpeechAssessmentToEvent,
      mapLessonCompletedToEvent: mapLessonCompletedToEvent,
      mapReviewCompletedToEvent: mapReviewCompletedToEvent,
      mapStageCompletedToEvent: mapStageCompletedToEvent,
    };
  }

  var api = { createLearningFlowAdapterPlaceholder: createLearningFlowAdapterPlaceholder };

  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (typeof window !== "undefined") window.LearningFlowAdapterPlaceholder = api;
})();
