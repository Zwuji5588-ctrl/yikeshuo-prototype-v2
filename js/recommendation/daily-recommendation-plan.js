(function () {
  "use strict";

  var PLAN_VERSION = "daily-recommendation-plan-lite-v1";
  var SUPPORTED_MODALITIES = ["listening", "vocabulary", "grammar"];

  function clone(value) {
    return value == null ? value : JSON.parse(JSON.stringify(value));
  }

  function isNonEmptyString(value) {
    return typeof value === "string" && value.trim() !== "";
  }

  function isStrictIso(value) {
    if (!isNonEmptyString(value)) return false;
    var time = Date.parse(value);
    return Number.isFinite(time) && new Date(time).toISOString() === value;
  }

  function localDayKey(iso, timezoneOffsetMinutes) {
    var offset = Number.isInteger(timezoneOffsetMinutes) ? timezoneOffsetMinutes : 0;
    var localMs = Date.parse(iso) - offset * 60 * 1000;
    return new Date(localMs).toISOString().slice(0, 10);
  }

  function encodePart(value) {
    return encodeURIComponent(value == null ? "" : String(value));
  }

  function normalizeLearningPath(learningPath) {
    var source = learningPath && typeof learningPath === "object" ? learningPath : {};
    return {
      taskType: "course",
      targetPage: isNonEmptyString(source.targetPage) ? source.targetPage : "lesson",
      title: isNonEmptyString(source.title) ? source.title : "今日课程",
      description: isNonEmptyString(source.desc) ? source.desc : (isNonEmptyString(source.description) ? source.description : "继续推进当前课程"),
      estimatedMinutes: 10,
      sourcePlanId: isNonEmptyString(source.id) ? source.id : null
    };
  }

  function isLegalNextItem(item) {
    if (!item || typeof item !== "object") return false;
    if (!isNonEmptyString(item.scheduleItemId)) return false;
    if (!isNonEmptyString(item.weaknessKey)) return false;
    if (SUPPORTED_MODALITIES.indexOf(item.modality) === -1) return false;
    if (!isNonEmptyString(item.practiceType)) return false;
    if (item.purpose !== "reinforcement" && item.purpose !== "reassessment") return false;
    if (item.status !== "eligible") return false;
    if (item.rank !== 1) return false;
    if (!Number.isFinite(item.priorityScore)) return false;
    if (!isNonEmptyString(item.lessonId)) return false;
    if (!isNonEmptyString(item.sourceTaskId)) return false;
    if (!Array.isArray(item.knowledgePointIds) || !item.knowledgePointIds.some(isNonEmptyString)) return false;
    if ((item.modality === "vocabulary" || item.modality === "grammar") && !isNonEmptyString(item.targetId)) return false;
    return true;
  }

  function buildSecondaryTask(item) {
    if (!isLegalNextItem(item)) return null;
    return {
      taskType: "adaptive_practice",
      modality: item.modality,
      practiceType: item.practiceType,
      purpose: item.purpose,
      scheduleItemId: item.scheduleItemId,
      weaknessKey: item.weaknessKey,
      targetId: isNonEmptyString(item.targetId) ? item.targetId : null,
      lessonId: item.lessonId,
      sourceTaskId: item.sourceTaskId,
      estimatedMinutes: 5,
      reason: item.purpose === "reassessment" ? "scheduled_reassessment" : "scheduled_reinforcement"
    };
  }

  function buildVocabularySecondaryTask(signals, existingTask) {
    if (!signals || signals.hasVocabularyWork !== true) return null;
    var reason = signals.primaryReason || "none";
    if (reason === "new" && existingTask) return null;
    if (reason !== "focus" && reason !== "due" && reason !== "new") return null;
    var item = Array.isArray(signals.recommendedItems) ? signals.recommendedItems[0] : null;
    var itemKey = Array.isArray(signals.recommendedItemKeys) ? signals.recommendedItemKeys[0] : null;
    var targetId = item && (item.text || item.targetId) || (itemKey ? String(itemKey).replace(/^word:/, "") : "");
    if (!isNonEmptyString(itemKey) && item && isNonEmptyString(item.itemKey)) itemKey = item.itemKey;
    if (!isNonEmptyString(targetId)) return null;
    return {
      taskType: "adaptive_practice",
      modality: "vocabulary",
      practiceType: "vocabulary_choice",
      purpose: reason === "due" ? "reassessment" : "reinforcement",
      scheduleItemId: "vocabulary-memory:" + reason + ":" + encodePart(itemKey || targetId),
      weaknessKey: "vocabulary-memory:" + (itemKey || targetId),
      targetId: targetId,
      lessonId: item && item.lessonId || "memory-vocabulary",
      sourceTaskId: "vocabulary-memory-consumer-projection",
      estimatedMinutes: 5,
      reason: "vocabulary_memory_" + reason
    };
  }

  function buildPlanId(date, learningPath, secondaryTask) {
    var primaryId = learningPath && learningPath.id || "course";
    var secondaryId = secondaryTask && secondaryTask.scheduleItemId || "course-only";
    return [
      "daily-plan:v1",
      "date=" + encodePart(date),
      "primary=" + encodePart(primaryId),
      "secondary=" + encodePart(secondaryId)
    ].join(":");
  }

  function createDailyRecommendationPlan(input) {
    var safeInput = input && typeof input === "object" ? input : {};
    var now = isStrictIso(safeInput.now) ? safeInput.now : null;
    var timezoneOffsetMinutes = Number.isInteger(safeInput.timezoneOffsetMinutes) ? safeInput.timezoneOffsetMinutes : 0;
    var generatedAt = now || null;
    var date = now ? localDayKey(now, timezoneOffsetMinutes) : null;
    var learningPath = safeInput.learningPath && typeof safeInput.learningPath === "object" ? clone(safeInput.learningPath) : {};
    var primaryTask = normalizeLearningPath(learningPath);
    var nextItem = safeInput.adaptiveSchedule && safeInput.adaptiveSchedule.nextItem || null;
    var secondaryTask = buildSecondaryTask(nextItem);
    var vocabularyTask = buildVocabularySecondaryTask(safeInput.vocabularyRecommendationSignals, secondaryTask);
    if (vocabularyTask && (!secondaryTask || safeInput.vocabularyRecommendationSignals.primaryReason === "focus" || safeInput.vocabularyRecommendationSignals.primaryReason === "due")) {
      secondaryTask = vocabularyTask;
    }

    if (!secondaryTask) {
      primaryTask.estimatedMinutes = 15;
    }

    var total = primaryTask.estimatedMinutes + (secondaryTask ? secondaryTask.estimatedMinutes : 0);
    if (total > 15) {
      primaryTask.estimatedMinutes = Math.max(0, 15 - (secondaryTask ? secondaryTask.estimatedMinutes : 0));
      total = primaryTask.estimatedMinutes + (secondaryTask ? secondaryTask.estimatedMinutes : 0);
    }

    var plan = {
      planVersion: PLAN_VERSION,
      planId: buildPlanId(date || "unknown", learningPath, secondaryTask),
      date: date,
      budgetMinutes: 15,
      primaryTask: primaryTask,
      secondaryTask: secondaryTask,
      estimatedMinutes: {
        total: total,
        primary: primaryTask.estimatedMinutes,
        secondary: secondaryTask ? secondaryTask.estimatedMinutes : 0
      },
      reason: secondaryTask ? "course_with_adaptive_next_item" : "course_only",
      generatedAt: generatedAt
    };
    return clone(plan);
  }

  function validateDailyRecommendationPlan(plan) {
    var errors = [];
    if (!plan || typeof plan !== "object") errors.push("plan_invalid");
    if (plan && plan.planVersion !== PLAN_VERSION) errors.push("plan_version_invalid");
    if (plan && plan.budgetMinutes !== 15) errors.push("budget_invalid");
    if (plan && (!plan.primaryTask || plan.primaryTask.taskType !== "course")) errors.push("primary_task_invalid");
    if (plan && plan.secondaryTask) {
      if (plan.secondaryTask.taskType !== "adaptive_practice") errors.push("secondary_task_invalid");
      if (SUPPORTED_MODALITIES.indexOf(plan.secondaryTask.modality) === -1) errors.push("secondary_modality_invalid");
      if (plan.secondaryTask.purpose !== "reinforcement" && plan.secondaryTask.purpose !== "reassessment") errors.push("secondary_purpose_invalid");
    }
    if (plan && (!plan.estimatedMinutes || Number(plan.estimatedMinutes.total) > 15)) errors.push("estimated_minutes_invalid");
    return { valid: errors.length === 0, errors: errors };
  }

  var api = {
    DAILY_RECOMMENDATION_PLAN_VERSION: PLAN_VERSION,
    createDailyRecommendationPlan: createDailyRecommendationPlan,
    validateDailyRecommendationPlan: validateDailyRecommendationPlan
  };

  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (typeof window !== "undefined") window.DailyRecommendationPlan = api;
})();
