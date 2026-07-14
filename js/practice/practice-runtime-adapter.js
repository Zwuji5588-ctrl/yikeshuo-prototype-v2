(function () {
  "use strict";

  var PRACTICE_RUNTIME_ADAPTER_VERSION = "practice-runtime-adapter-v1";
  var VALID_STATUSES = [
    "idle", "available", "active", "awaiting_playback", "awaiting_answer",
    "awaiting_retry", "completed", "unavailable", "error",
    "reinforcement_required", "reassessment_ready", "resolved", "deferred"
  ];

  function PracticeRuntimeAdapterInitializationError(code, message) {
    var error = new Error(message);
    error.name = "PracticeRuntimeAdapterInitializationError";
    error.code = code;
    return error;
  }

  function clone(value) {
    return value == null ? value : JSON.parse(JSON.stringify(value));
  }

  function asArray(value) {
    return Array.isArray(value) ? value : [];
  }

  function isNonEmptyString(value) {
    return typeof value === "string" && value.trim() !== "";
  }

  function encodeIdPart(value) {
    return encodeURIComponent(value == null ? "" : String(value));
  }

  function uniqueStrings(values) {
    return Array.from(new Set(asArray(values).filter(function (value) {
      return typeof value === "string" && value;
    })));
  }

  function intersectStrings(left, right) {
    var rightSet = new Set(uniqueStrings(right));
    return uniqueStrings(left).filter(function (value) { return rightSet.has(value); });
  }

  function parseTimestamp(value) {
    if (typeof value !== "string" || !value) return null;
    var time = Date.parse(value);
    return Number.isNaN(time) ? null : time;
  }

  function defaultContracts() {
    if (typeof window !== "undefined" && window.PracticeModalityContracts) return window.PracticeModalityContracts;
    if (typeof require === "function") {
      try {
        return require("../domain/practice/practice-modality-contracts.js");
      } catch (error) {
        return null;
      }
    }
    return null;
  }

  function defaultEvidenceContracts() {
    if (typeof window !== "undefined" && window.LearningEvidenceContracts) return window.LearningEvidenceContracts;
    if (typeof require === "function") {
      try {
        return require("../domain/evidence/learning-evidence-contracts.js");
      } catch (error) {
        return null;
      }
    }
    return null;
  }

  function requireApi(value, checks, code, label) {
    if (!value) throw PracticeRuntimeAdapterInitializationError(code, label + " is required");
    var missing = checks.filter(function (name) { return typeof value[name] !== "function"; });
    if (missing.length) {
      throw PracticeRuntimeAdapterInitializationError(code, label + " missing API: " + missing.join(", "));
    }
  }

  function getEvidenceEvents(learningState, lessonId) {
    if (lessonId && typeof learningState.getLearningEvidenceEventsForLesson === "function") {
      return asArray(learningState.getLearningEvidenceEventsForLesson(lessonId));
    }
    if (typeof learningState.getLearningEvidenceEvents === "function") {
      return asArray(learningState.getLearningEvidenceEvents()).filter(function (event) {
        return !lessonId || event.lessonId === lessonId;
      });
    }
    return [];
  }

  function newestEvidenceEvent(events, predicate) {
    var filtered = asArray(events).filter(predicate || function () { return true; });
    if (!filtered.length) return null;
    return filtered.slice().sort(function (a, b) {
      var at = parseTimestamp(a && a.timestamp);
      var bt = parseTimestamp(b && b.timestamp);
      if (at == null && bt == null) return 0;
      if (at == null) return 1;
      if (bt == null) return -1;
      return bt - at;
    })[0] || null;
  }

  function buildDefaultState() {
    return {
      status: "idle",
      opportunity: null,
      candidate: null,
      enrichedCandidate: null,
      materialization: null,
      session: null,
      playbackCount: 0,
      attemptCount: 0,
      lastEvaluation: null,
      lastEvidenceEvent: null,
      flowState: null,
      currentPurpose: null,
      activeWeakness: null,
      projectedState: null,
      nextPracticePlan: null,
      resolutionResult: null,
      schedulerSchedule: null,
      schedulerItem: null,
      nextEligibleAt: null,
      deferReason: null,
      dailyUsage: null,
      error: null
    };
  }

  function isListeningWrongCandidate(candidate) {
    return candidate &&
      candidate.sourceType === "learning_event" &&
      candidate.reason === "recent_wrong" &&
      candidate.targetType === "microtask_skill" &&
      isNonEmptyString(candidate.lessonId) &&
      candidate.sourceId === "listen_wrong:" + candidate.lessonId;
  }

  function createPracticeRuntimeAdapter(config) {
    var deps = config || {};
    requireApi(deps.learningState, [
      "getLearningState",
      "recordLearningEvidenceEvent",
      "resolveListeningWeaknessAfterReassessment",
      "resolveVocabularyWeaknessAfterReassessment",
      "getWeaknessResolutionHistory"
    ], "practice_runtime_learning_state_missing", "learningState");
    if (typeof deps.learningState.getLearningEvidenceEvents !== "function" &&
        typeof deps.learningState.getLearningEvidenceEventsForLesson !== "function") {
      throw PracticeRuntimeAdapterInitializationError("practice_runtime_learning_state_missing", "learningState evidence reader is required");
    }
    requireApi(deps.reinforcementEngine, ["getMemorySchedule"], "practice_runtime_reinforcement_engine_missing", "reinforcementEngine");
    requireApi(deps.practiceResourceRegistry, ["getReinforcementResources", "getReassessmentResources"], "practice_runtime_registry_missing", "practiceResourceRegistry");
    requireApi(deps.candidateMaterializer, ["materializeCandidate"], "practice_runtime_materializer_missing", "candidateMaterializer");
    requireApi(deps.practiceSessionGenerator, ["createPracticeSession", "evaluatePracticeTaskResponse"], "practice_runtime_session_generator_missing", "practiceSessionGenerator");
    requireApi(deps.reinforcementReassessmentStateMachine, ["buildNextPracticePlan"], "practice_runtime_state_machine_missing", "reinforcementReassessmentStateMachine");
    requireApi(deps.adaptiveReinforcementScheduler, ["createSchedule", "getNextItem"], "practice_runtime_adaptive_scheduler_missing", "adaptiveReinforcementScheduler");
    if (typeof deps.nowProvider !== "function") throw PracticeRuntimeAdapterInitializationError("practice_runtime_clock_missing", "nowProvider is required");
    if (typeof deps.sessionIdProvider !== "function") throw PracticeRuntimeAdapterInitializationError("practice_runtime_session_id_provider_missing", "sessionIdProvider is required");
    if (typeof deps.timezoneOffsetProvider !== "function") throw PracticeRuntimeAdapterInitializationError("practice_runtime_timezone_provider_missing", "timezoneOffsetProvider is required");
    var modalityContracts = deps.practiceModalityContracts || defaultContracts();
    var evidenceContractsModule = deps.learningEvidenceContracts || defaultEvidenceContracts();
    var evidenceContracts = null;
    try {
      evidenceContracts = evidenceContractsModule && typeof evidenceContractsModule.createLearningEvidenceContracts === "function"
        ? evidenceContractsModule.createLearningEvidenceContracts({ practiceModalityContracts: modalityContracts })
        : evidenceContractsModule;
    } catch (e) {
      evidenceContracts = null;
    }

    function getContract(modality) {
      try {
        if (!evidenceContracts ||
            typeof evidenceContracts.isAvailable !== "function" ||
            evidenceContracts.isAvailable() !== true ||
            typeof evidenceContracts.getEvidencePolicyByWeaknessType !== "function") return null;
        var policy = evidenceContracts.getEvidencePolicyByWeaknessType(modality);
        if (!policy || policy.adaptiveWeaknessCreationEnabled !== true) return null;
        return {
          modality: policy.modality,
          practiceType: policy.adaptiveTaskTypes && policy.adaptiveTaskTypes[0],
          weaknessType: policy.weaknessType,
          correctEvidenceType: policy.correctEvidenceType,
          wrongEvidenceType: policy.wrongEvidenceType,
          suggestedPracticeType: policy.suggestedPracticeType,
          requiresPlayback: modalityContracts && modalityContracts.getPracticeModalityContract
            ? !!(modalityContracts.getPracticeModalityContract(policy.modality) || {}).requiresPlayback
            : false
        };
      } catch (e) {
        return null;
      }
    }

    var state = buildDefaultState();

    function setUnavailable(reason) {
      state.status = "unavailable";
      state.opportunity = { available: false, reason: reason };
      state.error = null;
      return clone(state.opportunity);
    }

    function getScheduleCandidates(learningStateSnapshot, now) {
      var schedule = deps.reinforcementEngine.getMemorySchedule(learningStateSnapshot, {
        domain: deps.courseContentDomain || null,
        now: now
      });
      if (!schedule || !Array.isArray(schedule.candidates)) return null;
      return schedule.candidates;
    }

    function getWeaknessKey(weakness) {
      return weakness && (weakness.relatedChunkId || weakness.id || weakness.weaknessKey) || null;
    }

    function getWeaknessKps(weakness) {
      if (!weakness) return [];
      if (Array.isArray(weakness.knowledgePointIds) && weakness.knowledgePointIds.length) return uniqueStrings(weakness.knowledgePointIds);
      return weakness.knowledgePointId ? [weakness.knowledgePointId] : [];
    }

    function isActiveListeningWeakness(weakness) {
      if (!weakness || weakness.type !== "listening" || weakness.source !== "lesson_listen_choice_wrong") return false;
      if (weakness.status && weakness.status !== "active") return false;
      if (!isNonEmptyString(weakness.relatedLessonId) || !isNonEmptyString(weakness.taskId)) return false;
      if (getWeaknessKey(weakness) !== "listening:" + weakness.relatedLessonId + ":" + weakness.taskId) return false;
      return getWeaknessKps(weakness).length > 0;
    }

    function isActiveVocabularyWeakness(weakness) {
      if (!weakness || weakness.type !== "vocabulary" || weakness.source !== "vocabulary_choice_wrong") return false;
      if (weakness.status && weakness.status !== "active") return false;
      if (!isNonEmptyString(weakness.relatedLessonId) || !isNonEmptyString(weakness.taskId) || !isNonEmptyString(weakness.targetId)) return false;
      var expectedKey = ["vocabulary", "lesson=" + encodeIdPart(weakness.relatedLessonId), "task=" + encodeIdPart(weakness.taskId), "target=" + encodeIdPart(weakness.targetId)].join(":");
      if (getWeaknessKey(weakness) !== expectedKey) return false;
      return getWeaknessKps(weakness).length > 0;
    }

    function isActiveGrammarWeakness(weakness) {
      if (!weakness || weakness.type !== "grammar" || weakness.source !== "grammar_choice_wrong") return false;
      if (weakness.status && weakness.status !== "active") return false;
      if (!isNonEmptyString(weakness.relatedLessonId) || !isNonEmptyString(weakness.taskId) || !isNonEmptyString(weakness.targetId)) return false;
      var expectedKey = ["grammar", "lesson=" + encodeIdPart(weakness.relatedLessonId), "task=" + encodeIdPart(weakness.taskId), "target=" + encodeIdPart(weakness.targetId)].join(":");
      if (getWeaknessKey(weakness) !== expectedKey) return false;
      return getWeaknessKps(weakness).length > 0;
    }

    function isActiveSupportedWeakness(weakness) {
      return isActiveListeningWeakness(weakness) || isActiveVocabularyWeakness(weakness) || isActiveGrammarWeakness(weakness);
    }

    function selectActiveListeningWeakness(learningStateSnapshot) {
      var weaknesses = asArray(learningStateSnapshot && learningStateSnapshot.weaknesses).filter(isActiveListeningWeakness);
      if (!weaknesses.length) return null;
      return weaknesses.slice().sort(function (a, b) {
        var at = parseTimestamp(a.updatedAt) || 0;
        var bt = parseTimestamp(b.updatedAt) || 0;
        if (bt !== at) return bt - at;
        return String(getWeaknessKey(a)).localeCompare(String(getWeaknessKey(b)));
      })[0];
    }

    function getActiveListeningWeaknesses(learningStateSnapshot) {
      return asArray(learningStateSnapshot && learningStateSnapshot.weaknesses)
        .filter(isActiveListeningWeakness)
        .sort(function (a, b) {
          var at = parseTimestamp(a.updatedAt) || 0;
          var bt = parseTimestamp(b.updatedAt) || 0;
          if (bt !== at) return bt - at;
          return String(getWeaknessKey(a)).localeCompare(String(getWeaknessKey(b)));
        });
    }

    function getActiveSupportedWeaknesses(learningStateSnapshot) {
      return asArray(learningStateSnapshot && learningStateSnapshot.weaknesses)
        .filter(isActiveSupportedWeakness)
        .sort(function (a, b) {
          var at = parseTimestamp(a.updatedAt) || 0;
          var bt = parseTimestamp(b.updatedAt) || 0;
          if (bt !== at) return bt - at;
          return String(getWeaknessKey(a)).localeCompare(String(getWeaknessKey(b)));
        });
    }

    function getWeaknessModality(weakness) {
      if (isActiveVocabularyWeakness(weakness)) return "vocabulary";
      if (isActiveGrammarWeakness(weakness)) return "grammar";
      return "listening";
    }

    function findPurposeBackedKnowledgePoints(knowledgePointIds, purpose, modality) {
      var getter = purpose === "reassessment" ? "getReassessmentResources" : "getReinforcementResources";
      var contract = getContract(modality || "listening");
      return uniqueStrings(knowledgePointIds).filter(function (knowledgePointId) {
        var resources = deps.practiceResourceRegistry[getter](knowledgePointId, {
          modality: contract.modality,
          practiceType: contract.practiceType,
          purpose: purpose
        });
        return resources.length > 0;
      });
    }

    function findAvailablePurposeBackedKnowledgePoints(knowledgePointIds, purpose, excludeResourceIds, excludeSurfaceVariantIds, modality) {
      var getter = purpose === "reassessment" ? "getReassessmentResources" : "getReinforcementResources";
      var contract = getContract(modality || "listening");
      var excludedResources = new Set(uniqueStrings(excludeResourceIds));
      var excludedSurfaces = new Set(uniqueStrings(excludeSurfaceVariantIds));
      return uniqueStrings(knowledgePointIds).filter(function (knowledgePointId) {
        var resources = deps.practiceResourceRegistry[getter](knowledgePointId, {
          modality: contract.modality,
          practiceType: contract.practiceType,
          purpose: purpose
        }).filter(function (resource) {
          return !excludedResources.has(resource.resourceId) && !excludedSurfaces.has(resource.surfaceVariantId);
        });
        return resources.length > 0;
      });
    }

    function matchingWrongEvidence(events, lessonId, taskId, modality) {
      var contract = getContract(modality || "listening");
      return newestEvidenceEvent(events, function (event) {
      return event &&
          contract &&
          event.type === contract.wrongEvidenceType &&
          event.lessonId === lessonId &&
          event.taskId === taskId &&
          event.taskType === contract.practiceType &&
          !(event.metadata && (event.metadata.purpose === "reinforcement" || event.metadata.purpose === "reassessment"));
      });
    }

    function findEvidenceById(events, eventId) {
      return asArray(events).find(function (event) { return event && event.id === eventId; }) || null;
    }

    function findWeaknessByKey(weaknesses, weaknessKey) {
      return asArray(weaknesses).find(function (weakness) { return getWeaknessKey(weakness) === weaknessKey; }) || null;
    }

    function getAllEvidenceEvents(learningStateSnapshot, activeWeaknesses) {
      if (typeof deps.learningState.getLearningEvidenceEvents === "function") {
        return asArray(deps.learningState.getLearningEvidenceEvents());
      }
      var seen = new Set();
      var events = [];
      asArray(activeWeaknesses).forEach(function (weakness) {
        getEvidenceEvents(deps.learningState, weakness.relatedLessonId).forEach(function (event) {
          var key = event && event.id || JSON.stringify(event);
          if (!seen.has(key)) {
            seen.add(key);
            events.push(event);
          }
        });
      });
      return events.length ? events : asArray(learningStateSnapshot && learningStateSnapshot.learningEvidenceEvents);
    }

    function hasMatchingListeningCandidate(candidates, activeWeaknesses) {
      return asArray(activeWeaknesses).some(function (weakness) {
        return asArray(candidates).some(function (candidate) {
          return isListeningWrongCandidate(candidate) && candidate.lessonId === weakness.relatedLessonId;
        });
      });
    }

    function hasMatchingSupportedCandidate(candidates, activeWeaknesses) {
      return asArray(activeWeaknesses).some(function (weakness) {
        return asArray(candidates).some(function (candidate) {
          if (isActiveListeningWeakness(weakness)) {
            return isListeningWrongCandidate(candidate) && candidate.lessonId === weakness.relatedLessonId;
          }
          if (!isActiveVocabularyWeakness(weakness) && !isActiveGrammarWeakness(weakness)) return false;
          return candidate.sourceType === "weak_chunk" &&
            candidate.weakChunkId === getWeaknessKey(weakness) &&
            candidate.targetType === (isActiveVocabularyWeakness(weakness) ? "word" : "grammar_pattern") &&
            candidate.targetId === weakness.targetId;
        });
      });
    }

    function preflightEvidenceForWeaknesses(activeWeaknesses, allEvents) {
      var hasEvidence = false;
      var hasIntersectingKp = false;
      asArray(activeWeaknesses).forEach(function (weakness) {
        var evidence = matchingWrongEvidence(allEvents, weakness.relatedLessonId, weakness.taskId, getWeaknessModality(weakness));
        if (!evidence) return;
        hasEvidence = true;
        if (intersectStrings(getWeaknessKps(weakness), evidence.knowledgePointIds).length) {
          hasIntersectingKp = true;
        }
      });
      if (!hasEvidence) return { valid: false, reason: "no_matching_evidence_event" };
      if (!hasIntersectingKp) return { valid: false, reason: "evidence_missing_knowledge_point" };
      return { valid: true };
    }

    function reconcileResolvedListeningWeakness(activeWeakness, projected, allEvents) {
      var reassessmentEvent = findEvidenceById(allEvents, projected && projected.reassessmentEvidenceEventId);
      var modality = getWeaknessModality(activeWeakness);
      var proof = {
        weaknessKey: getWeaknessKey(activeWeakness),
        modality: modality,
        lessonId: activeWeakness.relatedLessonId,
        taskId: activeWeakness.taskId,
        targetId: activeWeakness.targetId || null,
        knowledgePointIds: getWeaknessKps(activeWeakness),
        reinforcementEvidenceEventId: projected && projected.reinforcementEvidenceEventId,
        reassessmentEvidenceEventId: projected && projected.reassessmentEvidenceEventId,
        resolvedAt: reassessmentEvent && reassessmentEvent.timestamp
      };
      try {
        if (modality === "vocabulary" && typeof deps.learningState.resolveVocabularyWeaknessAfterReassessment === "function") {
          return deps.learningState.resolveVocabularyWeaknessAfterReassessment(proof);
        }
        if (modality === "grammar" && typeof deps.learningState.resolveGrammarWeaknessAfterReassessment === "function") {
          return deps.learningState.resolveGrammarWeaknessAfterReassessment(proof);
        }
        if (modality === "grammar") return { resolved: false, reason: "grammar_resolution_api_unavailable" };
        return deps.learningState.resolveListeningWeaknessAfterReassessment(proof);
      } catch (error) {
        return { resolved: false, reason: "weakness_resolution_failed", error: error && error.message || String(error) };
      }
    }

    function setDeferred(reason, schedule, nextEligibleAt) {
      state.status = "deferred";
      state.opportunity = {
        available: false,
        deferred: true,
        reason: reason,
        nextEligibleAt: nextEligibleAt || null,
        scheduleSummary: clone(schedule && schedule.summary || null),
        dailyUsage: clone(schedule && schedule.usage || null)
      };
      state.schedulerSchedule = clone(schedule);
      state.schedulerItem = null;
      state.nextEligibleAt = nextEligibleAt || null;
      state.deferReason = reason;
      state.dailyUsage = clone(schedule && schedule.usage || null);
      state.error = null;
      return clone(state.opportunity);
    }

    function deferredReasonFromSchedule(schedule) {
      var deferredItems = asArray(schedule && schedule.deferredItems);
      var budgetBlocked = deferredItems.find(function (item) { return item.status === "budget_blocked"; });
      if (budgetBlocked) return budgetBlocked.dueReason || "daily_total_budget_exhausted";
      var notDue = deferredItems.find(function (item) { return item.status === "not_due"; });
      if (notDue) return "adaptive_reinforcement_not_due";
      return "adaptive_reinforcement_not_due";
    }

    function earliestNextEligibleAt(schedule) {
      var candidates = asArray(schedule && schedule.deferredItems)
        .filter(function (item) { return item.status === "not_due" && isNonEmptyString(item.dueAt); })
        .map(function (item) { return item.dueAt; })
        .sort();
      return candidates[0] || (schedule && schedule.summary && schedule.summary.earliestNextEligibleAt) || null;
    }

    function buildWeaknessContext(activeWeakness) {
      return {
        weaknessKey: getWeaknessKey(activeWeakness),
        lessonId: activeWeakness.relatedLessonId,
        sourceTaskId: activeWeakness.taskId,
        knowledgePointIds: getWeaknessKps(activeWeakness),
        status: activeWeakness.status || "active",
        modality: "listening",
        practiceType: "listen_choice"
      };
    }

    function reconcilePendingItems(schedule, activeWeaknesses, allEvents) {
      var resolvedAny = false;
      var failures = [];
      asArray(schedule && schedule.resolutionPendingItems).forEach(function (item) {
        var activeWeakness = findWeaknessByKey(activeWeaknesses, item.weaknessKey);
        if (!activeWeakness) return;
        var reconciliation = reconcileResolvedListeningWeakness(activeWeakness, item.projectedState || item.projected, allEvents);
        if (reconciliation && reconciliation.resolved === true) {
          resolvedAny = true;
        } else {
          failures.push({ weaknessKey: item.weaknessKey, reason: reconciliation && reconciliation.reason || "weakness_resolution_failed" });
        }
      });
      return { resolvedAny: resolvedAny, failures: failures };
    }

    function createAdaptiveSchedule(learningStateSnapshot, activeWeaknesses, allEvents, now, timezoneOffsetMinutes) {
      return deps.adaptiveReinforcementScheduler.createSchedule({
        weaknesses: activeWeaknesses,
        evidenceEvents: allEvents,
        resolutionHistory: deps.learningState.getWeaknessResolutionHistory(),
        now: now,
        timezoneOffsetMinutes: timezoneOffsetMinutes
      });
    }

    function findOpportunityForItem(item, activeWeaknesses, candidates, allEvents) {
      var activeWeakness = findWeaknessByKey(activeWeaknesses, item.weaknessKey);
      if (!activeWeakness) return null;
      var modality = getWeaknessModality(activeWeakness);
      var contract = getContract(modality);
      var candidate = candidates.find(function (candidateItem) {
        if (modality === "listening") return isListeningWrongCandidate(candidateItem) && candidateItem.lessonId === activeWeakness.relatedLessonId;
        return candidateItem &&
          candidateItem.sourceType === "weak_chunk" &&
          candidateItem.weakChunkId === getWeaknessKey(activeWeakness) &&
          candidateItem.targetType === (modality === "vocabulary" ? "word" : "grammar_pattern") &&
          candidateItem.targetId === activeWeakness.targetId;
      }) || null;
      if (!candidate) return null;
      var evidence = matchingWrongEvidence(allEvents, activeWeakness.relatedLessonId, activeWeakness.taskId, modality);
      if (!evidence) return null;
      var weaknessKps = getWeaknessKps(activeWeakness);
      var eventKps = uniqueStrings(evidence.knowledgePointIds);
      var knowledgePointIds = intersectStrings(weaknessKps, eventKps);
      if (!knowledgePointIds.length) return null;
      var purpose = item.purpose || (item.nextPracticePlan && item.nextPracticePlan.purpose) || "reinforcement";
      var excludeResourceIds = uniqueStrings(asArray(item.excludeResourceIds).concat(item.nextPracticePlan && item.nextPracticePlan.excludeResourceIds || []));
      var excludeSurfaceVariantIds = uniqueStrings(asArray(item.excludeSurfaceVariantIds).concat(item.nextPracticePlan && item.nextPracticePlan.excludeSurfaceVariantIds || []));
      var resourceBackedKnowledgePointIds = findAvailablePurposeBackedKnowledgePoints(
        knowledgePointIds,
        purpose,
        excludeResourceIds,
        excludeSurfaceVariantIds,
        modality
      );
      if (!resourceBackedKnowledgePointIds.length) return null;
      var getter = purpose === "reassessment" ? "getReassessmentResources" : "getReinforcementResources";
      return {
        available: true,
        reason: modality === "vocabulary" ? "eligible_vocabulary_wrong_evidence" : "eligible_listening_wrong_evidence",
        modality: modality,
        practiceType: contract.practiceType,
        candidate: clone(candidate),
        sourceEvidenceEvent: clone(evidence),
        lessonId: candidate.lessonId,
        sourceTaskId: evidence.taskId || activeWeakness.taskId,
        knowledgePointIds: resourceBackedKnowledgePointIds,
        weaknessKey: getWeaknessKey(activeWeakness),
        activeWeakness: clone(activeWeakness),
        flowState: item.flowState,
        nextPurpose: purpose,
        resolutionEligible: !!(item.projectedState && item.projectedState.resolutionEligible),
        excludeResourceIds: clone(excludeResourceIds),
        excludeSurfaceVariantIds: clone(excludeSurfaceVariantIds),
        projectedState: clone(item.projectedState),
        nextPracticePlan: clone(item.nextPracticePlan),
        schedulerVersion: item.schedulerVersion || (state.schedulerSchedule && state.schedulerSchedule.schedulerVersion) || null,
        scheduleItemId: item.scheduleItemId,
        schedulerRank: item.rank,
        schedulerPriorityScore: item.priorityScore,
        scheduledDueAt: item.dueAt,
        scheduledReason: item.dueReason,
        localDayKey: state.schedulerSchedule && state.schedulerSchedule.localDayKey || null,
        dailyUsage: clone(state.schedulerSchedule && state.schedulerSchedule.usage || null),
        scheduleSummary: clone(state.schedulerSchedule && state.schedulerSchedule.summary || null),
        availableResourceCount: resourceBackedKnowledgePointIds.reduce(function (count, kp) {
          return count + deps.practiceResourceRegistry[getter](kp, {
            modality: contract.modality,
            practiceType: contract.practiceType,
            purpose: purpose
          }).filter(function (resource) {
            return excludeResourceIds.indexOf(resource.resourceId) === -1 &&
              excludeSurfaceVariantIds.indexOf(resource.surfaceVariantId) === -1;
          }).length;
        }, 0)
      };
    }

    function inspectAdaptiveOpportunity(modalityFilter) {
      var learningStateSnapshot;
      var now;
      var timezoneOffsetMinutes;
      try {
        learningStateSnapshot = deps.learningState.getLearningState();
        now = deps.nowProvider();
        timezoneOffsetMinutes = deps.timezoneOffsetProvider();
      } catch (error) {
        return setUnavailable("learning_state_unavailable");
      }
      var candidates;
      try {
        candidates = getScheduleCandidates(learningStateSnapshot, now);
      } catch (error) {
        return setUnavailable("memory_schedule_unavailable");
      }
      if (!Array.isArray(candidates)) return setUnavailable("memory_schedule_unavailable");

      var activeWeaknesses = modalityFilter === "listening"
        ? getActiveListeningWeaknesses(learningStateSnapshot)
        : modalityFilter === "vocabulary"
          ? getActiveSupportedWeaknesses(learningStateSnapshot).filter(isActiveVocabularyWeakness)
          : modalityFilter === "grammar"
            ? getActiveSupportedWeaknesses(learningStateSnapshot).filter(isActiveGrammarWeakness)
          : getActiveSupportedWeaknesses(learningStateSnapshot);
      if (!activeWeaknesses.length) return setUnavailable(modalityFilter === "vocabulary" ? "no_active_vocabulary_weakness" : (modalityFilter === "grammar" ? "no_active_grammar_weakness" : "no_active_listening_weakness"));

      var allEvents = getAllEvidenceEvents(learningStateSnapshot, activeWeaknesses);
      if (!hasMatchingSupportedCandidate(candidates, activeWeaknesses)) return setUnavailable(modalityFilter === "vocabulary" ? "no_vocabulary_wrong_candidate" : (modalityFilter === "grammar" ? "no_grammar_wrong_candidate" : "no_listening_wrong_candidate"));
      var evidencePreflight = preflightEvidenceForWeaknesses(activeWeaknesses, allEvents);
      if (!evidencePreflight.valid) return setUnavailable(evidencePreflight.reason);
      var schedule = createAdaptiveSchedule(learningStateSnapshot, activeWeaknesses, allEvents, now, timezoneOffsetMinutes);
      state.schedulerSchedule = clone(schedule);
      state.dailyUsage = clone(schedule && schedule.usage || null);

      var reconciliationResult = reconcilePendingItems(schedule, activeWeaknesses, allEvents);
      if (reconciliationResult.resolvedAny) {
        learningStateSnapshot = deps.learningState.getLearningState();
        activeWeaknesses = modalityFilter === "vocabulary"
          ? getActiveSupportedWeaknesses(learningStateSnapshot).filter(isActiveVocabularyWeakness)
          : modalityFilter === "grammar" ? getActiveSupportedWeaknesses(learningStateSnapshot).filter(isActiveGrammarWeakness)
            : modalityFilter === "listening" ? getActiveListeningWeaknesses(learningStateSnapshot) : getActiveSupportedWeaknesses(learningStateSnapshot);
        if (!activeWeaknesses.length) return setUnavailable("weakness_resolved");
        allEvents = getAllEvidenceEvents(learningStateSnapshot, activeWeaknesses);
        schedule = createAdaptiveSchedule(learningStateSnapshot, activeWeaknesses, allEvents, now, timezoneOffsetMinutes);
        state.schedulerSchedule = clone(schedule);
        state.dailyUsage = clone(schedule && schedule.usage || null);
      }

      if (asArray(schedule && schedule.resolutionPendingItems).length && !asArray(schedule && schedule.selectedItems).length) {
        if (reconciliationResult.failures.length) {
          state.status = "unavailable";
          state.opportunity = null;
          state.error = {
            reason: "weakness_resolution_pending",
            resolutionFailureReason: reconciliationResult.failures[0].reason
          };
          return {
            available: false,
            reason: "weakness_resolution_pending",
            resolutionFailureReason: reconciliationResult.failures[0].reason
          };
        }
      }

      var opportunity = null;
      asArray(schedule && schedule.selectedItems).some(function (item) {
        state.schedulerItem = clone(item);
        opportunity = findOpportunityForItem(item, activeWeaknesses, candidates, allEvents);
        return !!opportunity;
      });

      if (!opportunity) {
        if (asArray(schedule && schedule.selectedItems).length) return setUnavailable(modalityFilter === "vocabulary" ? "no_registered_vocabulary_resource" : "no_registered_listening_resource");
        return setDeferred(deferredReasonFromSchedule(schedule), schedule, earliestNextEligibleAt(schedule));
      }

      state.status = "available";
      state.opportunity = clone(opportunity);
      state.candidate = clone(opportunity.candidate);
      state.activeWeakness = clone(opportunity.activeWeakness);
      state.flowState = opportunity.flowState;
      state.projectedState = clone(opportunity.projectedState);
      state.nextPracticePlan = clone(opportunity.nextPracticePlan);
      state.schedulerItem = clone(state.schedulerItem);
      state.nextEligibleAt = null;
      state.deferReason = null;
      state.error = null;
      return clone(opportunity);
    }

    function inspectListeningOpportunity() {
      return inspectAdaptiveOpportunity("listening");
    }

    function inspectVocabularyOpportunity() {
      return inspectAdaptiveOpportunity("vocabulary");
    }

    function inspectGrammarOpportunity() {
      return inspectAdaptiveOpportunity("grammar");
    }

    function buildEnrichedCandidate(opportunity) {
      var candidate = clone(opportunity.candidate);
      return {
        id: candidate.id || null,
        sourceType: candidate.sourceType,
        sourceId: candidate.sourceId,
        targetType: candidate.targetType,
        targetId: candidate.targetId,
        lessonId: candidate.lessonId,
        priority: typeof candidate.priority === "number" ? candidate.priority : null,
        reason: candidate.reason,
        purpose: opportunity.nextPurpose,
        knowledgePointIds: clone(opportunity.knowledgePointIds),
        metadata: {
          runtimeAdapterVersion: PRACTICE_RUNTIME_ADAPTER_VERSION,
          sourceEvidenceEventId: opportunity.sourceEvidenceEvent && opportunity.sourceEvidenceEvent.id || null,
          sourceEvidenceTaskId: opportunity.sourceEvidenceEvent && opportunity.sourceEvidenceEvent.taskId || null,
          weaknessKey: opportunity.weaknessKey
        }
      };
    }

    function startAdaptivePractice(modality, options) {
      if (["active", "awaiting_playback", "awaiting_answer", "awaiting_retry"].indexOf(state.status) !== -1) {
        return { started: false, reason: "session_not_active", state: getRuntimeState() };
      }
      var contract = getContract(modality || "listening");
      var opportunity = modality === "vocabulary" ? inspectVocabularyOpportunity() : (modality === "grammar" ? inspectGrammarOpportunity() : inspectListeningOpportunity());
      if (!opportunity.available) return { started: false, reason: opportunity.reason, state: getRuntimeState() };

      var purpose = opportunity.nextPurpose || "reinforcement";
      var enrichedCandidate = buildEnrichedCandidate(opportunity);
      var materialization = deps.candidateMaterializer.materializeCandidate(enrichedCandidate, Object.assign({}, options || {}, {
        purpose: purpose,
        modality: contract.modality,
        practiceType: contract.practiceType,
        excludeResourceIds: uniqueStrings(asArray(options && options.excludeResourceIds).concat(opportunity.excludeResourceIds || [])),
        excludeSurfaceVariantIds: uniqueStrings(asArray(options && options.excludeSurfaceVariantIds).concat(opportunity.excludeSurfaceVariantIds || []))
      }));
      if (!materialization || materialization.materialized !== true || materialization.purpose !== purpose) {
        state.status = "error";
        state.error = { reason: "materialization_failed", materialization: clone(materialization) };
        return { started: false, reason: "materialization_failed", materialization: clone(materialization), state: getRuntimeState() };
      }

      var sessionResult = deps.practiceSessionGenerator.createPracticeSession(materialization, {
        sessionId: deps.sessionIdProvider(),
        generatedAt: deps.nowProvider()
      });
      if (!sessionResult || sessionResult.created !== true) {
        state.status = "error";
        state.error = { reason: "session_creation_failed", sessionResult: clone(sessionResult) };
        return { started: false, reason: "session_creation_failed", sessionResult: clone(sessionResult), state: getRuntimeState() };
      }

      state.status = contract.requiresPlayback ? "awaiting_playback" : "awaiting_answer";
      state.opportunity = clone(opportunity);
      state.candidate = clone(opportunity.candidate);
      state.enrichedCandidate = clone(enrichedCandidate);
      state.materialization = clone(materialization);
      state.session = clone(sessionResult.session);
      state.playbackCount = 0;
      state.attemptCount = 0;
      state.lastEvaluation = null;
      state.lastEvidenceEvent = null;
      state.currentPurpose = purpose;
      state.activeWeakness = clone(opportunity.activeWeakness);
      state.flowState = purpose === "reassessment" ? "reassessment_in_progress" : "reinforcement_in_progress";
      state.nextPracticePlan = clone(opportunity.nextPracticePlan);
      state.projectedState = clone(opportunity.projectedState);
      state.schedulerItem = clone(state.schedulerItem);
      state.schedulerSchedule = clone(state.schedulerSchedule);
      state.nextEligibleAt = null;
      state.deferReason = null;
      state.dailyUsage = clone(opportunity.dailyUsage || state.dailyUsage);
      state.resolutionResult = null;
      state.error = null;
      return { started: true, reason: "started", state: getRuntimeState(), viewModel: getAdaptiveViewModel(modality) };
    }

    function startListeningPractice(options) {
      return startAdaptivePractice("listening", options);
    }

    function startVocabularyPractice(options) {
      return startAdaptivePractice("vocabulary", options);
    }

    function startGrammarPractice(options) {
      return startAdaptivePractice("grammar", options);
    }

    function getCurrentTask() {
      return state.session && Array.isArray(state.session.tasks) ? state.session.tasks[0] : null;
    }

    function validateSessionTask(payload) {
      var task = getCurrentTask();
      if (!state.session || !task) return { valid: false, reason: "session_not_active" };
      if (!payload || payload.sessionId !== state.session.sessionId) return { valid: false, reason: "session_mismatch" };
      if (payload.taskId !== task.taskId) return { valid: false, reason: "task_mismatch" };
      return { valid: true, task: task };
    }

    function markPlaybackCompleted(payload) {
      var validation = validateSessionTask(payload);
      if (!validation.valid) return { played: false, reason: validation.reason, state: getRuntimeState() };
      if (payload && payload.playbackFailed) {
        state.status = state.status === "awaiting_retry" ? "awaiting_retry" : "awaiting_playback";
        return { played: false, reason: "playback_failed", state: getRuntimeState() };
      }
      if (["awaiting_playback", "awaiting_retry", "awaiting_answer"].indexOf(state.status) === -1) {
        return { played: false, reason: "session_not_active", state: getRuntimeState() };
      }
      state.playbackCount += 1;
      state.status = "awaiting_answer";
      return { played: true, reason: "played", state: getRuntimeState(), viewModel: getListeningViewModel() };
    }

    function canSubmitCurrentAttempt() {
      var task = getCurrentTask();
      if (!task) return false;
      var contract = getContract(task.modality || "listening");
      if (contract && contract.requiresPlayback === false) return state.status === "awaiting_answer";
      return state.status === "awaiting_answer" && state.playbackCount > state.attemptCount;
    }

    function chooseStableEvidenceLessonId(taskBlueprint, sourceEvidence) {
      var sourceLessonIds = asArray(taskBlueprint && taskBlueprint.sourceLessonIds);
      if (sourceEvidence && sourceLessonIds.indexOf(sourceEvidence.lessonId) !== -1) return sourceEvidence.lessonId;
      return sourceLessonIds[0] || (sourceEvidence && sourceEvidence.lessonId) || null;
    }

    function chooseStableEvidenceTaskId(taskBlueprint, sourceEvidence) {
      if (state.opportunity && isNonEmptyString(state.opportunity.sourceTaskId)) return state.opportunity.sourceTaskId;
      var sourceTaskIds = asArray(taskBlueprint && taskBlueprint.sourceTaskIds);
      if (sourceEvidence && sourceTaskIds.indexOf(sourceEvidence.taskId) !== -1) return sourceEvidence.taskId;
      return sourceTaskIds[0] || (sourceEvidence && sourceEvidence.taskId) || null;
    }

    function buildEvidenceEvent(evaluation, attemptNumber) {
      var task = getCurrentTask();
      var sourceEvidence = state.opportunity && state.opportunity.sourceEvidenceEvent;
      var taskBlueprint = state.materialization && state.materialization.taskBlueprint;
      var knowledgePointIds = intersectStrings(sourceEvidence && sourceEvidence.knowledgePointIds, task && task.knowledgePointIds);
      if (!knowledgePointIds.length) return null;
      var lessonId = chooseStableEvidenceLessonId(taskBlueprint, sourceEvidence);
      var stableTaskId = chooseStableEvidenceTaskId(taskBlueprint, sourceEvidence);
      if (!lessonId || !stableTaskId) return null;
      var outcome = evaluation.outcome || (evaluation.correct ? "correct" : "wrong");
      return {
        id: [
          "practice-evidence:v1",
          "session=" + encodeIdPart(state.session.sessionId),
          "task=" + encodeIdPart(task.taskId),
          "attempt=" + encodeIdPart(attemptNumber),
          "outcome=" + encodeIdPart(outcome)
        ].join(":"),
        type: evaluation.evidenceEventType,
        timestamp: deps.nowProvider(),
        source: "practice_runtime_adapter_v1",
        lessonId: lessonId,
        taskId: stableTaskId,
        taskType: task.practiceType,
        targetText: task.targetText,
        knowledgePointIds: knowledgePointIds,
        suggestedPracticeType: task.modality,
        result: {
          selected: evaluation.selectedAnswer,
          correct: evaluation.correctAnswer,
          isCorrect: evaluation.correct,
          score: evaluation.score,
          outcome: outcome,
          completed: evaluation.completed,
          targetText: task.targetText
        },
        metadata: {
          runtimeSessionId: state.session.sessionId,
          runtimeTaskId: task.taskId,
          resourceId: task.resourceId,
          targetId: task.targetId || null,
          targetKind: task.targetKind || null,
          candidateId: task.candidateId || null,
          materializationId: task.materializationId,
          attemptNumber: attemptNumber,
          purpose: task.purpose,
          surfaceVariantId: task.surfaceVariantId,
          variantGroupId: task.variantGroupId,
          schedulerVersion: state.opportunity && state.opportunity.schedulerVersion || null,
          scheduleItemId: state.opportunity && state.opportunity.scheduleItemId || null,
          scheduledDueAt: state.opportunity && state.opportunity.scheduledDueAt || null,
          scheduledReason: state.opportunity && state.opportunity.scheduledReason || null,
          localDayKey: state.opportunity && state.opportunity.localDayKey || null
        }
      };
    }

    function resolveIfReassessmentCorrect(evaluation, evidenceEvent) {
      if (state.currentPurpose !== "reassessment" || !evaluation.correct) return null;
      var task = getCurrentTask();
      var proof = {
        weaknessKey: state.opportunity && state.opportunity.weaknessKey,
        lessonId: evidenceEvent.lessonId,
        taskId: evidenceEvent.taskId,
        modality: task && task.modality || null,
        targetId: task && task.targetId || null,
        knowledgePointIds: evidenceEvent.knowledgePointIds,
        reinforcementEvidenceEventId: state.projectedState && state.projectedState.reinforcementEvidenceEventId,
        reassessmentEvidenceEventId: evidenceEvent.id,
        resolvedAt: evidenceEvent.timestamp
      };
      if (task && task.modality === "vocabulary" && typeof deps.learningState.resolveVocabularyWeaknessAfterReassessment === "function") {
        return deps.learningState.resolveVocabularyWeaknessAfterReassessment(proof);
      }
      if (task && task.modality === "grammar" && typeof deps.learningState.resolveGrammarWeaknessAfterReassessment === "function") {
        return deps.learningState.resolveGrammarWeaknessAfterReassessment(proof);
      }
      if (task && task.modality === "grammar") return { resolved: false, reason: "grammar_resolution_api_unavailable" };
      return deps.learningState.resolveListeningWeaknessAfterReassessment(proof);
    }

    function submitAdaptiveAnswer(modality, payload) {
      var validation = validateSessionTask(payload);
      if (!validation.valid) return { submitted: false, reason: validation.reason, state: getRuntimeState() };
      if (state.status === "completed" || state.flowState === "resolved") {
        return { submitted: false, reason: "session_already_completed", state: getRuntimeState() };
      }
      var task = validation.task;
      if (task.modality === "listening" && (state.status === "awaiting_playback" || state.status === "awaiting_retry")) {
        return { submitted: false, reason: "playback_required", state: getRuntimeState() };
      }
      if (state.status !== "awaiting_answer") return { submitted: false, reason: "session_not_active", state: getRuntimeState() };
      if (!canSubmitCurrentAttempt()) return { submitted: false, reason: "playback_required", state: getRuntimeState() };

      var evaluation = deps.practiceSessionGenerator.evaluatePracticeTaskResponse(state.session, payload.taskId, {
        selectedAnswer: payload && payload.selectedAnswer
      });
      if (!evaluation || evaluation.evaluated !== true) {
        return { submitted: false, reason: "answer_evaluation_failed", evaluation: clone(evaluation), state: getRuntimeState() };
      }

      var attemptNumber = state.attemptCount + 1;
      var evidenceEvent = buildEvidenceEvent(evaluation, attemptNumber);
      if (!evidenceEvent) return { submitted: false, reason: "evidence_attribution_failed", evaluation: clone(evaluation), state: getRuntimeState() };

      var recorded;
      try {
        recorded = deps.learningState.recordLearningEvidenceEvent(evidenceEvent);
      } catch (error) {
        return { submitted: false, reason: "evidence_record_failed", error: error && error.message || String(error), state: getRuntimeState() };
      }
      if (!recorded) return { submitted: false, reason: "evidence_record_failed", state: getRuntimeState() };

      state.attemptCount = attemptNumber;
      state.lastEvaluation = clone(evaluation);
      state.lastEvidenceEvent = clone(recorded);

      if (state.currentPurpose === "reinforcement") {
        if (evaluation.correct) {
          state.status = "completed";
        } else {
          state.status = task.modality === "vocabulary" ? "awaiting_answer" : "awaiting_retry";
        }
        state.flowState = evaluation.correct ? "reassessment_ready" : "reinforcement_required";
      } else if (state.currentPurpose === "reassessment") {
        state.status = "completed";
        state.flowState = evaluation.correct ? "resolved" : "reinforcement_required";
        if (evaluation.correct) {
          var resolution = resolveIfReassessmentCorrect(evaluation, recorded);
          state.resolutionResult = clone(resolution);
          if (!resolution || resolution.resolved !== true) {
            state.status = "error";
            state.flowState = "reassessment_ready";
            state.error = { reason: "weakness_resolution_failed", resolution: clone(resolution) };
            return {
              submitted: false,
              reason: "weakness_resolution_failed",
              evaluation: clone(evaluation),
              evidenceEvent: clone(recorded),
              resolution: clone(resolution),
              state: getRuntimeState(),
              viewModel: getAdaptiveViewModel(modality)
            };
          }
        }
      } else {
        state.status = evaluation.correct ? "completed" : ((task && getContract(task.modality || "listening").requiresPlayback === false) ? "awaiting_answer" : "awaiting_retry");
      }

      return {
        submitted: true,
        reason: "submitted",
        evaluation: clone(evaluation),
        evidenceEvent: clone(recorded),
        resolution: clone(state.resolutionResult),
        state: getRuntimeState(),
        viewModel: getAdaptiveViewModel(modality)
      };
    }

    function submitListeningAnswer(payload) {
      return submitAdaptiveAnswer("listening", payload);
    }

    function submitVocabularyAnswer(payload) {
      return submitAdaptiveAnswer("vocabulary", payload);
    }

    function submitGrammarAnswer(payload) {
      return submitAdaptiveAnswer("grammar", payload);
    }

    function getRuntimeState() {
      return clone(state);
    }

    function getFeedback() {
      if (!state.lastEvaluation) return { type: null, message: "" };
      if (state.currentPurpose === "reinforcement" && state.lastEvaluation.correct) {
        return { type: "correct", message: "\u5f3a\u5316\u5b8c\u6210\uff0c\u63a5\u4e0b\u6765\u6362\u4e00\u9053\u9898\u590d\u6d4b\u3002" };
      }
      if (state.currentPurpose === "reassessment" && state.lastEvaluation.correct && state.flowState === "resolved") {
        return { type: "correct", message: "\u590d\u6d4b\u901a\u8fc7\uff0c\u8fd9\u4e2a\u542c\u8fa8\u5f31\u70b9\u5df2\u6062\u590d\u3002" };
      }
      if (state.currentPurpose === "reassessment") {
        return { type: "wrong", message: "\u8fd9\u6b21\u8fd8\u6ca1\u7a33\u5b9a\uff0c\u5148\u91cd\u65b0\u5f3a\u5316\u4e00\u6b21\u3002" };
      }
      return state.lastEvaluation.correct
        ? { type: "correct", message: "\u542c\u5bf9\u4e86\uff0c\u8fd9\u4e00\u53e5\u5df2\u7ecf\u5206\u8fa8\u51fa\u6765\u4e86\u3002" }
        : { type: "wrong", message: "\u8fd8\u5dee\u4e00\u70b9\uff0c\u91cd\u65b0\u542c\u4e00\u904d\u518d\u9009\u3002" };
    }

    function getListeningViewModel() {
      var task = getCurrentTask();
      var visible = state.status !== "idle" && state.status !== "unavailable" && state.status !== "error";
      var isDeferred = state.status === "deferred";
      var budgetDeferred = ["daily_total_budget_exhausted", "daily_reinforcement_budget_exhausted", "daily_reassessment_budget_exhausted", "daily_weakness_budget_exhausted"].indexOf(state.deferReason) !== -1;
      return clone({
        visible: visible,
        status: state.status,
        deferred: isDeferred,
        flowState: state.flowState,
        currentPurpose: state.currentPurpose,
        nextPurpose: state.opportunity && state.opportunity.nextPurpose || null,
        title: isDeferred ? (budgetDeferred ? "\u4eca\u65e5\u542c\u8fa8\u5f3a\u5316\u5df2\u5b8c\u6210" : "\u542c\u8fa8\u5de9\u56fa\u4e2d") :
          state.currentPurpose === "reassessment" ? "\u542c\u8fa8\u590d\u6d4b" : "\u542c\u8fa8\u5f3a\u5316",
        subtitle: isDeferred ? (budgetDeferred ? "\u4eca\u5929\u5df2\u7ecf\u7ec3\u5f97\u591f\u624e\u5b9e\u4e86\uff0c\u660e\u5929\u7ee7\u7eed\u3002" : "\u8fd9\u9879\u7ec3\u4e60\u9700\u8981\u7559\u4e00\u70b9\u95f4\u9694\uff0c\u7a0d\u540e\u518d\u7ee7\u7eed\u3002") :
          state.currentPurpose === "reassessment"
          ? "\u6362\u4e00\u9053\u9898\uff0c\u786e\u8ba4\u8fd9\u53e5\u5df2\u7ecf\u80fd\u5206\u8fa8\u3002"
          : "\u6839\u636e\u521a\u624d\u5bb9\u6613\u6df7\u6dc6\u7684\u53e5\u5b50\uff0c\u518d\u542c\u4e00\u6b21\u3002",
        sessionId: state.session ? state.session.sessionId : null,
        taskId: task ? task.taskId : null,
        prompt: task ? task.prompt : "",
        instruction: task ? task.instruction : "",
        options: task ? clone(task.options || []) : [],
        canPlay: ["awaiting_playback", "awaiting_answer", "awaiting_retry"].indexOf(state.status) !== -1,
        canSubmit: canSubmitCurrentAttempt(),
        canRetry: state.status === "awaiting_retry",
        playbackCount: state.playbackCount,
        attemptCount: state.attemptCount,
        feedback: getFeedback(),
        completed: state.status === "completed",
        nextEligibleAt: state.nextEligibleAt,
        deferReason: state.deferReason,
        dailyUsage: clone(state.dailyUsage),
        nextActionLabel: state.flowState === "reassessment_ready" ? "\u5f00\u59cb\u590d\u6d4b" :
          state.flowState === "reinforcement_required" && state.status === "completed" ? "\u91cd\u65b0\u5f3a\u5316" : ""
      });
    }

    function getVocabularyFeedback() {
      if (!state.lastEvaluation) return { type: null, message: "" };
      if (state.currentPurpose === "reinforcement" && state.lastEvaluation.correct) {
        return { type: "correct", message: "强化完成，接下来换一种方式复测。" };
      }
      if (state.currentPurpose === "reassessment" && state.lastEvaluation.correct && state.flowState === "resolved") {
        return { type: "correct", message: "复测通过，这个单词已恢复。" };
      }
      if (state.currentPurpose === "reassessment") {
        return { type: "wrong", message: "这次还没记牢，稍后再巩固。" };
      }
      return state.lastEvaluation.correct
        ? { type: "correct", message: "选对了，这个词义已经更稳了。" }
        : { type: "wrong", message: "还没选稳，再看一遍这个词。" };
    }

    function getVocabularyViewModel() {
      var task = getCurrentTask();
      var visible = state.status !== "idle" && state.status !== "unavailable" && state.status !== "error";
      var isDeferred = state.status === "deferred";
      var budgetDeferred = ["daily_total_budget_exhausted", "daily_reinforcement_budget_exhausted", "daily_reassessment_budget_exhausted", "daily_weakness_budget_exhausted"].indexOf(state.deferReason) !== -1;
      return clone({
        visible: visible,
        status: state.status,
        deferred: isDeferred,
        flowState: state.flowState,
        currentPurpose: state.currentPurpose,
        nextPurpose: state.opportunity && state.opportunity.nextPurpose || null,
        title: isDeferred ? (budgetDeferred ? "今日单词强化已完成" : "单词巩固中") :
          state.currentPurpose === "reassessment" ? "单词复测" : "单词强化",
        subtitle: isDeferred ? (budgetDeferred ? "今天已经练得够扎实了，明天继续。" : "这项练习需要留一点间隔，稍后再继续。") :
          state.currentPurpose === "reassessment" ? "换一种方式，确认这个词义已经记稳。" : "把刚才选错的词义再巩固一次。",
        sessionId: state.session ? state.session.sessionId : null,
        taskId: task ? task.taskId : null,
        prompt: task ? task.prompt : "",
        instruction: task ? task.instruction : "",
        targetText: task ? task.targetText : "",
        options: task ? clone(task.options || []) : [],
        canPlay: false,
        canSubmit: canSubmitCurrentAttempt(),
        canRetry: state.status === "awaiting_retry",
        playbackCount: state.playbackCount,
        attemptCount: state.attemptCount,
        feedback: getVocabularyFeedback(),
        completed: state.status === "completed",
        nextEligibleAt: state.nextEligibleAt,
        deferReason: state.deferReason,
        dailyUsage: clone(state.dailyUsage),
        nextActionLabel: state.flowState === "reassessment_ready" ? "开始复测" :
          state.flowState === "reinforcement_required" && state.status === "completed" ? "重新强化" : ""
      });
    }

    function getGrammarFeedback() {
      if (!state.lastEvaluation) return { type: null, message: "" };
      if (state.currentPurpose === "reinforcement" && state.lastEvaluation.correct) {
        return { type: "correct", message: "强化完成，接下来换一道题复测。" };
      }
      if (state.currentPurpose === "reassessment" && state.lastEvaluation.correct && state.flowState === "resolved") {
        return { type: "correct", message: "复测通过，这个语法点已恢复。" };
      }
      if (state.currentPurpose === "reassessment") {
        return { type: "wrong", message: "这次还没稳定，先重新强化一次。" };
      }
      return state.lastEvaluation.correct
        ? { type: "correct", message: "选对了，这个语法点更稳了。" }
        : { type: "wrong", message: "还没选稳，再看一遍这个语法点。" };
    }

    function getGrammarViewModel() {
      var task = getCurrentTask();
      var visible = state.status !== "idle" && state.status !== "unavailable" && state.status !== "error";
      var isDeferred = state.status === "deferred";
      var budgetDeferred = ["daily_total_budget_exhausted", "daily_reinforcement_budget_exhausted", "daily_reassessment_budget_exhausted", "daily_weakness_budget_exhausted"].indexOf(state.deferReason) !== -1;
      return clone({
        visible: visible,
        status: state.status,
        deferred: isDeferred,
        flowState: state.flowState,
        currentPurpose: state.currentPurpose,
        nextPurpose: state.opportunity && state.opportunity.nextPurpose || null,
        title: isDeferred ? (budgetDeferred ? "今日语法强化已完成" : "语法巩固中") :
          state.currentPurpose === "reassessment" ? "语法复测" : "语法强化",
        subtitle: isDeferred ? (budgetDeferred ? "今天已经练得够扎实了，明天继续。" : "这项练习需要留一点间隔，稍后再继续。") :
          state.currentPurpose === "reassessment" ? "换一道题，确认这个语法点已经稳定。" : "根据刚才答错的语法点，再巩固一次。",
        sessionId: state.session ? state.session.sessionId : null,
        taskId: task ? task.taskId : null,
        prompt: task ? task.prompt : "",
        instruction: task ? task.instruction : "",
        targetText: task ? task.targetText : "",
        options: task ? clone(task.options || []) : [],
        canPlay: false,
        canSubmit: canSubmitCurrentAttempt(),
        canRetry: state.status === "awaiting_retry",
        playbackCount: state.playbackCount,
        attemptCount: state.attemptCount,
        feedback: getGrammarFeedback(),
        completed: state.status === "completed",
        nextEligibleAt: state.nextEligibleAt,
        deferReason: state.deferReason,
        dailyUsage: clone(state.dailyUsage),
        nextActionLabel: state.flowState === "reassessment_ready" ? "开始复测" :
          state.flowState === "reinforcement_required" && state.status === "completed" ? "重新强化" : ""
      });
    }

    function getAdaptiveViewModel(modality) {
      if (modality === "vocabulary") return getVocabularyViewModel();
      if (modality === "grammar") return getGrammarViewModel();
      return getListeningViewModel();
    }

    function resetListeningPractice() {
      state = buildDefaultState();
      return getRuntimeState();
    }

    return {
      PRACTICE_RUNTIME_ADAPTER_VERSION: PRACTICE_RUNTIME_ADAPTER_VERSION,
      createPracticeRuntimeAdapter: createPracticeRuntimeAdapter,
      inspectListeningOpportunity: inspectListeningOpportunity,
      inspectVocabularyOpportunity: inspectVocabularyOpportunity,
      inspectGrammarOpportunity: inspectGrammarOpportunity,
      startListeningPractice: startListeningPractice,
      startVocabularyPractice: startVocabularyPractice,
      startGrammarPractice: startGrammarPractice,
      getRuntimeState: getRuntimeState,
      getListeningViewModel: getListeningViewModel,
      getVocabularyViewModel: getVocabularyViewModel,
      getGrammarViewModel: getGrammarViewModel,
      markPlaybackCompleted: markPlaybackCompleted,
      submitListeningAnswer: submitListeningAnswer,
      submitVocabularyAnswer: submitVocabularyAnswer,
      submitGrammarAnswer: submitGrammarAnswer,
      resetListeningPractice: resetListeningPractice
    };
  }

  var browserSessionCounter = 0;
  function createBrowserPracticeRuntimeAdapter(root) {
    var w = root || (typeof window !== "undefined" ? window : null);
    if (!w) throw PracticeRuntimeAdapterInitializationError("practice_runtime_window_missing", "window is required for browser adapter");
    return createPracticeRuntimeAdapter({
      learningState: w.LearningState,
      reinforcementEngine: w.ReinforcementEngine,
      courseContentDomain: w.CourseContentDomain,
      practiceResourceRegistry: w.PracticeResourceRegistry,
      practiceModalityContracts: w.PracticeModalityContracts,
      learningEvidenceContracts: w.LearningEvidenceContracts,
      candidateMaterializer: w.CandidateMaterializer,
      practiceSessionGenerator: w.PracticeSessionGenerator,
      reinforcementReassessmentStateMachine: w.ReinforcementReassessmentStateMachine,
      adaptiveReinforcementScheduler: w.AdaptiveReinforcementScheduler && w.AdaptiveReinforcementScheduler.createAdaptiveReinforcementScheduler({
        stateMachine: w.ReinforcementReassessmentStateMachine
      }),
      nowProvider: function () { return new Date().toISOString(); },
      timezoneOffsetProvider: function () { return new Date().getTimezoneOffset(); },
      sessionIdProvider: function () {
        if (w.crypto && typeof w.crypto.randomUUID === "function") {
          return "adaptive-listening-" + w.crypto.randomUUID();
        }
        browserSessionCounter += 1;
        return "adaptive-listening-" + Date.now() + "-" + browserSessionCounter;
      }
    });
  }

  var api = {
    PRACTICE_RUNTIME_ADAPTER_VERSION: PRACTICE_RUNTIME_ADAPTER_VERSION,
    VALID_STATUSES: VALID_STATUSES.slice(),
    PracticeRuntimeAdapterInitializationError: PracticeRuntimeAdapterInitializationError,
    createPracticeRuntimeAdapter: createPracticeRuntimeAdapter,
    createBrowserPracticeRuntimeAdapter: createBrowserPracticeRuntimeAdapter
  };

  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (typeof window !== "undefined") window.PracticeRuntimeAdapter = api;
})();
