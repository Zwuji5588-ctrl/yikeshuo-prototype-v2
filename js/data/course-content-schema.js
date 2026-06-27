(function () {
  "use strict";

  const COURSE_CONTENT_VERSION = "1.0.0";

  const LESSON_STEP_TYPES = [
    "scene_intro",
    "listening_input",
    "key_breakdown",
    "imitation",
    "substitution",
    "speaking_output",
    "feedback_review",
  ];

  const REQUIRED_LESSON_FIELDS = [
    "lessonId",
    "stageId",
    "unitId",
    "title",
    "goal",
    "scene",
    "targetChunks",
    "steps",
    "assessmentRules",
    "reviewMaterial",
    "practiceLinks",
  ];

  function makeError(path, message) {
    return { path: path, message: message };
  }

  function validateLessonSteps(lesson) {
    var errors = [];
    var steps = lesson.steps;
    var lessonPath = "lesson:" + (lesson.lessonId || "unknown");

    if (!Array.isArray(steps)) {
      errors.push(makeError(lessonPath + ".steps", "steps must be an array"));
      return { valid: false, errors: errors };
    }

    if (steps.length !== LESSON_STEP_TYPES.length) {
      errors.push(
        makeError(
          lessonPath + ".steps",
          "steps must have exactly " + LESSON_STEP_TYPES.length + " items, got " + steps.length
        )
      );
    }

    for (var i = 0; i < steps.length && i < LESSON_STEP_TYPES.length; i++) {
      if (steps[i].stepType !== LESSON_STEP_TYPES[i]) {
        errors.push(
          makeError(
            lessonPath + ".steps[" + i + "].stepType",
            "expected '" + LESSON_STEP_TYPES[i] + "', got '" + steps[i].stepType + "'"
          )
        );
      }
    }

    return { valid: errors.length === 0, errors: errors };
  }

  function validateLesson(lesson) {
    var errors = [];
    var lessonPath = "lesson:" + (lesson.lessonId || "unknown");

    if (!lesson || typeof lesson !== "object") {
      return { valid: false, errors: [makeError("lesson", "lesson must be an object")] };
    }

    for (var i = 0; i < REQUIRED_LESSON_FIELDS.length; i++) {
      var field = REQUIRED_LESSON_FIELDS[i];
      if (lesson[field] === undefined || lesson[field] === null) {
        errors.push(makeError(lessonPath + "." + field, "missing required field: " + field));
      }
    }

    if (lesson.targetChunks !== undefined && !Array.isArray(lesson.targetChunks)) {
      errors.push(makeError(lessonPath + ".targetChunks", "targetChunks must be an array"));
    }

    if (lesson.assessmentRules !== undefined && typeof lesson.assessmentRules !== "object") {
      errors.push(makeError(lessonPath + ".assessmentRules", "assessmentRules must be an object"));
    }

    if (lesson.reviewMaterial !== undefined && typeof lesson.reviewMaterial !== "object") {
      errors.push(makeError(lessonPath + ".reviewMaterial", "reviewMaterial must be an object"));
    }

    if (lesson.practiceLinks !== undefined && typeof lesson.practiceLinks !== "object") {
      errors.push(makeError(lessonPath + ".practiceLinks", "practiceLinks must be an object"));
    }

    if (lesson.steps !== undefined) {
      var stepResult = validateLessonSteps(lesson);
      errors = errors.concat(stepResult.errors);
    }

    return { valid: errors.length === 0, errors: errors };
  }

  function validateUnit(unit) {
    var errors = [];
    var unitPath = "unit:" + (unit.unitId || "unknown");

    if (!unit || typeof unit !== "object") {
      return { valid: false, errors: [makeError("unit", "unit must be an object")] };
    }

    if (!unit.unitId) {
      errors.push(makeError(unitPath + ".unitId", "missing unitId"));
    }

    if (!unit.unitName) {
      errors.push(makeError(unitPath + ".unitName", "missing unitName"));
    }

    if (!Array.isArray(unit.lessons)) {
      errors.push(makeError(unitPath + ".lessons", "lessons must be an array"));
      return { valid: false, errors: errors };
    }

    if (unit.lessons.length === 0) {
      errors.push(makeError(unitPath + ".lessons", "lessons cannot be empty"));
    }

    for (var i = 0; i < unit.lessons.length; i++) {
      var lessonResult = validateLesson(unit.lessons[i]);
      errors = errors.concat(lessonResult.errors);
    }

    return { valid: errors.length === 0, errors: errors };
  }

  function validateStage(stage) {
    var errors = [];
    var stagePath = "stage:" + (stage.stageId || "unknown");

    if (!stage || typeof stage !== "object") {
      return { valid: false, errors: [makeError("stage", "stage must be an object")] };
    }

    if (!stage.stageId) {
      errors.push(makeError(stagePath + ".stageId", "missing stageId"));
    }

    if (!stage.stageName) {
      errors.push(makeError(stagePath + ".stageName", "missing stageName"));
    }

    if (!Array.isArray(stage.units)) {
      errors.push(makeError(stagePath + ".units", "units must be an array"));
      return { valid: false, errors: errors };
    }

    if (stage.units.length === 0) {
      errors.push(makeError(stagePath + ".units", "units cannot be empty"));
    }

    for (var i = 0; i < stage.units.length; i++) {
      var unitResult = validateUnit(stage.units[i]);
      errors = errors.concat(unitResult.errors);
    }

    return { valid: errors.length === 0, errors: errors };
  }

  function validateCourseContent(courseContent) {
    var errors = [];

    if (!courseContent || typeof courseContent !== "object") {
      return { valid: false, errors: [makeError("root", "courseContent must be an object")] };
    }

    if (!courseContent.version) {
      errors.push(makeError("version", "missing version"));
    }

    if (!Array.isArray(courseContent.stages)) {
      errors.push(makeError("stages", "stages must be an array"));
      return { valid: false, errors: errors };
    }

    if (courseContent.stages.length === 0) {
      errors.push(makeError("stages", "stages cannot be empty"));
    }

    for (var i = 0; i < courseContent.stages.length; i++) {
      var stageResult = validateStage(courseContent.stages[i]);
      errors = errors.concat(stageResult.errors);
    }

    return { valid: errors.length === 0, errors: errors };
  }

  if (typeof module !== "undefined" && module.exports) {
    module.exports = {
      COURSE_CONTENT_VERSION: COURSE_CONTENT_VERSION,
      LESSON_STEP_TYPES: LESSON_STEP_TYPES,
      REQUIRED_LESSON_FIELDS: REQUIRED_LESSON_FIELDS,
      validateCourseContent: validateCourseContent,
      validateStage: validateStage,
      validateUnit: validateUnit,
      validateLesson: validateLesson,
      validateLessonSteps: validateLessonSteps,
    };
  }

  if (typeof window !== "undefined") {
    window.CourseContentSchema = {
      COURSE_CONTENT_VERSION: COURSE_CONTENT_VERSION,
      LESSON_STEP_TYPES: LESSON_STEP_TYPES,
      REQUIRED_LESSON_FIELDS: REQUIRED_LESSON_FIELDS,
      validateCourseContent: validateCourseContent,
      validateStage: validateStage,
      validateUnit: validateUnit,
      validateLesson: validateLesson,
      validateLessonSteps: validateLessonSteps,
    };
  }
})();
