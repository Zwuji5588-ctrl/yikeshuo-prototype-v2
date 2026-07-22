(function () {
  const VERSION = "1.0.0";
  const DIMENSION_IDS = Object.freeze(["listening", "speaking", "expression", "vocabulary", "grammar", "pronunciation"]);
  const SEVERITY_SCORE = Object.freeze({ low: 12, medium: 28, high: 48, critical: 70 });

  function clone(value) {
    return value == null ? value : JSON.parse(JSON.stringify(value));
  }

  function normalizeNow(value) {
    if (value instanceof Date && !Number.isNaN(value.getTime())) return value;
    const parsed = value ? new Date(value) : new Date();
    return Number.isNaN(parsed.getTime()) ? new Date() : parsed;
  }

  function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
  }

  function createDimension(id) {
    return {
      id,
      attempts: 0,
      successes: 0,
      failures: 0,
      weaknessCount: 0,
      highSeverityWeaknessCount: 0,
      evidenceEventIds: [],
      knowledgePointIds: [],
      masteryEstimate: 0,
      riskScore: 0,
      riskLevel: "low"
    };
  }

  function dimensionFromEvent(event) {
    const type = event && event.type;
    if (type === "listen_choice_correct" || type === "listen_choice_wrong") return "listening";
    if (type === "speech_completed" || type === "scenario_completed") return "speaking";
    if (type === "substitution_completed" || type === "tap_understanding_completed" || type === "politeness_choice_completed") return "expression";
    if (type === "vocabulary_practice_completed" || type === "vocabulary_review_completed") return "vocabulary";
    if (type === "grammar_practice_completed") return "grammar";
    if (type === "pronunciation_assessment_completed") return "pronunciation";
    if (type === "practice_completed") {
      const practiceType = event.practiceType || event.modality || event.payload?.practiceType;
      if (practiceType === "listening") return "listening";
      if (practiceType === "speaking") return "speaking";
      if (practiceType === "vocabulary") return "vocabulary";
      if (practiceType === "grammar") return "grammar";
      if (practiceType === "pronunciation") return "pronunciation";
    }
    return null;
  }

  function eventSucceeded(event) {
    if (!event) return false;
    if (event.type === "listen_choice_wrong") return false;
    const status = event.result?.status || event.payload?.status || event.status;
    if (status === "failed" || status === "incorrect") return false;
    return true;
  }

  function normalizeWeaknessDimension(type) {
    if (DIMENSION_IDS.includes(type)) return type;
    if (type === "microtask_skill") return "listening";
    return "expression";
  }

  function addUnique(target, values) {
    (Array.isArray(values) ? values : []).forEach(function (value) {
      if (typeof value === "string" && value && target.indexOf(value) === -1) target.push(value);
    });
  }

  function computeRiskLevel(score) {
    if (score >= 70) return "high";
    if (score >= 35) return "medium";
    return "low";
  }

  function scoreDimensions(dimensions) {
    DIMENSION_IDS.forEach(function (id) {
      const dimension = dimensions[id];
      const successRatio = dimension.attempts > 0 ? dimension.successes / dimension.attempts : 0;
      const failureRatio = dimension.attempts > 0 ? dimension.failures / dimension.attempts : 0;
      dimension.masteryEstimate = Math.round(clamp(successRatio * 100 - dimension.weaknessCount * 10, 0, 100));
      dimension.riskScore = clamp(
        Math.round(failureRatio * 45) +
        dimension.weaknessCount * 22 +
        dimension.highSeverityWeaknessCount * 24,
        0,
        100
      );
      dimension.riskLevel = computeRiskLevel(dimension.riskScore);
    });
  }

  function buildActiveWeaknesses(state, dimensions) {
    const weaknesses = Array.isArray(state.weaknesses) ? state.weaknesses : [];
    return weaknesses.filter(Boolean).map(function (weakness) {
      const dimensionId = normalizeWeaknessDimension(weakness.type);
      const dimension = dimensions[dimensionId] || dimensions.expression;
      const severity = weakness.severity || "medium";
      dimension.weaknessCount += 1;
      if (severity === "high" || severity === "critical") dimension.highSeverityWeaknessCount += 1;
      addUnique(dimension.knowledgePointIds, weakness.knowledgePointIds);
      if (weakness.knowledgePointId) addUnique(dimension.knowledgePointIds, [weakness.knowledgePointId]);
      return {
        key: `${dimensionId}:${weakness.id || weakness.relatedChunkId || "unknown"}`,
        dimension: dimensionId,
        type: weakness.type || dimensionId,
        id: weakness.id || null,
        label: weakness.label || weakness.id || weakness.relatedChunkId || dimensionId,
        severity,
        priority: SEVERITY_SCORE[severity] || SEVERITY_SCORE.medium,
        source: weakness.source || null,
        relatedLessonId: weakness.relatedLessonId || null,
        relatedChunkId: weakness.relatedChunkId || null,
        knowledgePointIds: Array.isArray(weakness.knowledgePointIds) ? weakness.knowledgePointIds.slice() : []
      };
    }).sort(function (a, b) {
      return b.priority - a.priority;
    });
  }

  function projectEvidence(state, dimensions) {
    const events = Array.isArray(state.learningEvidenceEvents) ? state.learningEvidenceEvents : [];
    events.forEach(function (event) {
      const dimensionId = dimensionFromEvent(event);
      if (!dimensionId || !dimensions[dimensionId]) return;
      const dimension = dimensions[dimensionId];
      dimension.attempts += 1;
      if (eventSucceeded(event)) dimension.successes += 1;
      else dimension.failures += 1;
      const eventId = event.eventId || event.id;
      if (eventId) addUnique(dimension.evidenceEventIds, [eventId]);
      addUnique(dimension.knowledgePointIds, event.knowledgePointIds || event.payload?.knowledgePointIds);
    });
  }

  function buildMemoryRisk(state, now) {
    const items = state.memoryItems && typeof state.memoryItems === "object" ? state.memoryItems : {};
    const projectionCandidates = Array.isArray(state.memoryProjection?.reinforcementCandidates)
      ? state.memoryProjection.reinforcementCandidates
      : [];
    const dueItemKeys = [];
    const overdueItemKeys = [];
    const focusItemKeys = [];
    Object.keys(items).forEach(function (key) {
      const item = items[key] || {};
      const dueAt = item.nextReviewAt || item.dueAt;
      const dueTime = dueAt ? Date.parse(dueAt) : NaN;
      if (!Number.isNaN(dueTime) && dueTime <= now.getTime()) {
        dueItemKeys.push(key);
        if (now.getTime() - dueTime > 24 * 60 * 60 * 1000) overdueItemKeys.push(key);
      }
      if ((Number(item.lapse) || 0) > 0 || (Number(item.difficulty) || 0) >= 0.75) focusItemKeys.push(key);
    });
    projectionCandidates.forEach(function (candidate) {
      if (candidate && (candidate.memoryReason === "focus" || candidate.reason === "due_review")) {
        addUnique(focusItemKeys, [candidate.itemKey || candidate.sourceId || candidate.text]);
      }
    });
    const riskScore = clamp(dueItemKeys.length * 30 + overdueItemKeys.length * 15 + focusItemKeys.length * 25, 0, 100);
    return {
      dueCount: dueItemKeys.length,
      overdueCount: overdueItemKeys.length,
      focusCount: focusItemKeys.length,
      dueItemKeys,
      overdueItemKeys,
      focusItemKeys,
      riskScore,
      riskLevel: computeRiskLevel(riskScore)
    };
  }

  function buildRecommendedFocus(dimensions, activeWeaknesses, memoryRisk) {
    const weaknessReasonsByDimension = {};
    activeWeaknesses.forEach(function (weakness) {
      weaknessReasonsByDimension[weakness.dimension] = weaknessReasonsByDimension[weakness.dimension] || [];
      weaknessReasonsByDimension[weakness.dimension].push(weakness.key);
    });
    const focus = DIMENSION_IDS.map(function (dimensionId) {
      const dimension = dimensions[dimensionId];
      const reasonCodes = [];
      if (dimension.weaknessCount > 0) reasonCodes.push("active_weakness");
      if (dimension.failures > 0) reasonCodes.push("recent_error_evidence");
      if (dimension.masteryEstimate < 50 && dimension.attempts > 0) reasonCodes.push("low_mastery_estimate");
      return {
        dimension: dimensionId,
        priority: dimension.riskScore,
        riskLevel: dimension.riskLevel,
        reasonCodes,
        weaknessKeys: weaknessReasonsByDimension[dimensionId] || [],
        evidenceEventIds: dimension.evidenceEventIds.slice(0, 6),
        knowledgePointIds: dimension.knowledgePointIds.slice(0, 8)
      };
    }).filter(function (item) {
      return item.priority > 0 || item.reasonCodes.length > 0;
    });
    if (memoryRisk.riskScore > 0) {
      focus.push({
        dimension: "memory",
        priority: memoryRisk.riskScore,
        riskLevel: memoryRisk.riskLevel,
        reasonCodes: ["due_memory"],
        weaknessKeys: [],
        evidenceEventIds: [],
        knowledgePointIds: memoryRisk.focusItemKeys.slice(0, 8)
      });
    }
    return focus.sort(function (a, b) {
      return b.priority - a.priority;
    });
  }

  function createLearnerModelSnapshot(state, options) {
    const safeState = state && typeof state === "object" ? state : {};
    const now = normalizeNow(options && options.now);
    const dimensions = {};
    DIMENSION_IDS.forEach(function (id) { dimensions[id] = createDimension(id); });
    projectEvidence(safeState, dimensions);
    const activeWeaknesses = buildActiveWeaknesses(safeState, dimensions);
    scoreDimensions(dimensions);
    const memoryRisk = buildMemoryRisk(safeState, now);
    const recommendedFocus = buildRecommendedFocus(dimensions, activeWeaknesses, memoryRisk);
    return {
      version: VERSION,
      generatedAt: now.toISOString(),
      dimensions,
      activeWeaknesses,
      memoryRisk,
      recommendedFocus,
      safety: {
        readOnlyProjection: true,
        mutatesLearningState: false,
        createsNewScoreAccount: false
      }
    };
  }

  const api = Object.freeze({
    VERSION,
    DIMENSION_IDS,
    createLearnerModelSnapshot
  });

  if (typeof window !== "undefined") window.LearnerModelEngine = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})();
