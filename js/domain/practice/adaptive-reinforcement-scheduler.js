(function () {
  "use strict";

  var ADAPTIVE_REINFORCEMENT_SCHEDULER_VERSION = "adaptive-reinforcement-scheduler-v1";
  var DAY_MS = 24 * 60 * 60 * 1000;
  var DEFAULT_ADAPTIVE_REINFORCEMENT_POLICY = Object.freeze({
    maxSessionsPerDay: 5,
    maxReinforcementSessionsPerDay: 3,
    maxReassessmentSessionsPerDay: 2,
    maxSessionsPerWeaknessPerDay: 2,
    reassessmentReadyDelayMs: 0,
    reinforcementFailureCooldownsMs: Object.freeze([0, 5 * 60 * 1000, 15 * 60 * 1000, 60 * 60 * 1000]),
    reassessmentFailureCooldownsMs: Object.freeze([30 * 60 * 1000, 2 * 60 * 60 * 1000, 6 * 60 * 60 * 1000, 24 * 60 * 60 * 1000]),
    maxFailureCooldownMs: 24 * 60 * 60 * 1000,
    maxSelectedItems: 5
  });

  function AdaptiveReinforcementSchedulerInitializationError(code, message) {
    var error = new Error(message);
    error.name = "AdaptiveReinforcementSchedulerInitializationError";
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

  function uniqueStrings(values) {
    return Array.from(new Set(asArray(values).filter(isNonEmptyString))).sort();
  }

  function intersects(left, right) {
    var set = new Set(uniqueStrings(right));
    return uniqueStrings(left).some(function (value) { return set.has(value); });
  }

  function encodeIdPart(value) {
    return encodeURIComponent(value == null ? "" : String(value));
  }

  function strictParseIso(value) {
    if (typeof value !== "string" || value.trim() === "") return null;
    var time = Date.parse(value);
    if (!Number.isFinite(time)) return null;
    return new Date(time).toISOString() === value ? time : null;
  }

  function isoFromTime(time) {
    return new Date(time).toISOString();
  }

  function localDayKeyFromTime(utcMs, timezoneOffsetMinutes) {
    var local = new Date(utcMs - timezoneOffsetMinutes * 60 * 1000);
    return local.toISOString().slice(0, 10);
  }

  function normalizePolicy(policy) {
    var source = policy || {};
    var merged = {
      maxSessionsPerDay: source.maxSessionsPerDay ?? DEFAULT_ADAPTIVE_REINFORCEMENT_POLICY.maxSessionsPerDay,
      maxReinforcementSessionsPerDay: source.maxReinforcementSessionsPerDay ?? DEFAULT_ADAPTIVE_REINFORCEMENT_POLICY.maxReinforcementSessionsPerDay,
      maxReassessmentSessionsPerDay: source.maxReassessmentSessionsPerDay ?? DEFAULT_ADAPTIVE_REINFORCEMENT_POLICY.maxReassessmentSessionsPerDay,
      maxSessionsPerWeaknessPerDay: source.maxSessionsPerWeaknessPerDay ?? DEFAULT_ADAPTIVE_REINFORCEMENT_POLICY.maxSessionsPerWeaknessPerDay,
      reassessmentReadyDelayMs: source.reassessmentReadyDelayMs ?? DEFAULT_ADAPTIVE_REINFORCEMENT_POLICY.reassessmentReadyDelayMs,
      reinforcementFailureCooldownsMs: clone(source.reinforcementFailureCooldownsMs || DEFAULT_ADAPTIVE_REINFORCEMENT_POLICY.reinforcementFailureCooldownsMs),
      reassessmentFailureCooldownsMs: clone(source.reassessmentFailureCooldownsMs || DEFAULT_ADAPTIVE_REINFORCEMENT_POLICY.reassessmentFailureCooldownsMs),
      maxFailureCooldownMs: source.maxFailureCooldownMs ?? DEFAULT_ADAPTIVE_REINFORCEMENT_POLICY.maxFailureCooldownMs,
      maxSelectedItems: source.maxSelectedItems ?? DEFAULT_ADAPTIVE_REINFORCEMENT_POLICY.maxSelectedItems
    };
    return Object.freeze(merged);
  }

  function validatePolicy(policy) {
    var value = normalizePolicy(policy);
    var errors = [];
    [
      "maxSessionsPerDay",
      "maxReinforcementSessionsPerDay",
      "maxReassessmentSessionsPerDay",
      "maxSessionsPerWeaknessPerDay",
      "maxSelectedItems"
    ].forEach(function (field) {
      if (!Number.isInteger(value[field]) || value[field] <= 0) errors.push({ field: field, code: "invalid_positive_integer" });
    });
    ["reassessmentReadyDelayMs", "maxFailureCooldownMs"].forEach(function (field) {
      if (!Number.isFinite(value[field]) || value[field] < 0) errors.push({ field: field, code: "invalid_non_negative_number" });
    });
    ["reinforcementFailureCooldownsMs", "reassessmentFailureCooldownsMs"].forEach(function (field) {
      if (!Array.isArray(value[field]) || !value[field].length || value[field].some(function (item) { return !Number.isFinite(item) || item < 0; })) {
        errors.push({ field: field, code: "invalid_cooldown_array" });
      }
    });
    return { valid: errors.length === 0, errors: errors, policy: clone(value) };
  }

  function validateScheduleInput(input) {
    var value = input || {};
    var errors = [];
    if (strictParseIso(value.now) == null) errors.push({ field: "now", code: "invalid_iso_timestamp" });
    if (!Number.isInteger(value.timezoneOffsetMinutes) || value.timezoneOffsetMinutes < -840 || value.timezoneOffsetMinutes > 840) {
      errors.push({ field: "timezoneOffsetMinutes", code: "invalid_timezone_offset" });
    }
    if (!Array.isArray(value.weaknesses)) errors.push({ field: "weaknesses", code: "invalid_array" });
    if (!Array.isArray(value.evidenceEvents)) errors.push({ field: "evidenceEvents", code: "invalid_array" });
    return { valid: errors.length === 0, errors: errors };
  }

  function normalizeWeakness(weakness) {
    var lessonId = weakness && weakness.relatedLessonId;
    var taskId = weakness && weakness.taskId;
    var weaknessKey = weakness && (weakness.relatedChunkId || weakness.weaknessKey || weakness.id);
    var kps = uniqueStrings(weakness && (weakness.knowledgePointIds || (weakness.knowledgePointId ? [weakness.knowledgePointId] : [])));
    var valid = weakness &&
      weakness.type === "listening" &&
      weakness.source === "lesson_listen_choice_wrong" &&
      (!weakness.status || weakness.status === "active") &&
      isNonEmptyString(lessonId) &&
      isNonEmptyString(taskId) &&
      weaknessKey === "listening:" + lessonId + ":" + taskId &&
      kps.length > 0;
    return valid ? {
      original: clone(weakness),
      weaknessKey: weaknessKey,
      lessonId: lessonId,
      sourceTaskId: taskId,
      knowledgePointIds: kps,
      severity: weakness.severity || "low",
      evidenceCount: Number.isFinite(weakness.evidenceCount) ? weakness.evidenceCount : 0,
      updatedAt: weakness.updatedAt || null
    } : null;
  }

  function eventPurpose(event) {
    return event && event.metadata && event.metadata.purpose || null;
  }

  function isRuntimePracticeEvent(event) {
    var purpose = eventPurpose(event);
    return event &&
      event.source === "practice_runtime_adapter_v1" &&
      (purpose === "reinforcement" || purpose === "reassessment") &&
      isNonEmptyString(event.metadata && event.metadata.runtimeSessionId) &&
      isNonEmptyString(event.lessonId) &&
      isNonEmptyString(event.taskId) &&
      (event.type === "listen_choice_correct" || event.type === "listen_choice_wrong") &&
      strictParseIso(event.timestamp) != null;
  }

  function getWeaknessKeyForEvent(event) {
    return "listening:" + event.lessonId + ":" + event.taskId;
  }

  function aggregateSessions(evidenceEvents) {
    var sessions = {};
    var diagnostics = [];
    asArray(evidenceEvents).forEach(function (event, index) {
      if (!isRuntimePracticeEvent(event)) return;
      var id = event.metadata.runtimeSessionId;
      if (!sessions[id]) {
        sessions[id] = {
          runtimeSessionId: id,
          purpose: event.metadata.purpose,
          lessonId: event.lessonId,
          sourceTaskId: event.taskId,
          weaknessKey: getWeaknessKeyForEvent(event),
          knowledgePointIds: uniqueStrings(event.knowledgePointIds),
          events: [],
          conflict: false
        };
      }
      var session = sessions[id];
      if (session.purpose !== event.metadata.purpose) {
        session.conflict = true;
        diagnostics.push({ reason: "session_purpose_conflict", runtimeSessionId: id, eventId: event.id || null });
      }
      if (session.lessonId !== event.lessonId || session.sourceTaskId !== event.taskId) {
        session.conflict = true;
        diagnostics.push({ reason: "session_context_conflict", runtimeSessionId: id, eventId: event.id || null });
      }
      session.events.push({ event: clone(event), index: index });
      session.lastEvent = clone(event);
      session.lastIndex = index;
      session.lastTimestamp = event.timestamp;
      session.localTime = strictParseIso(event.timestamp);
      session.finalCorrect = event.type === "listen_choice_correct" && !!(event.result && event.result.isCorrect === true);
    });
    return { sessions: Object.keys(sessions).map(function (key) { return sessions[key]; }), diagnostics: diagnostics };
  }

  function currentCycleStartIndex(weakness, evidenceEvents) {
    var index = -1;
    asArray(evidenceEvents).forEach(function (event, i) {
      var purpose = eventPurpose(event);
      if (event &&
          event.type === "listen_choice_wrong" &&
          event.lessonId === weakness.lessonId &&
          event.taskId === weakness.sourceTaskId &&
          intersects(event.knowledgePointIds, weakness.knowledgePointIds) &&
          purpose !== "reinforcement" &&
          purpose !== "reassessment" &&
          event.source !== "practice_runtime_adapter_v1") {
        index = i;
      }
    });
    return index;
  }

  function sessionsForWeaknessInCycle(weakness, sessions, cycleStartIndex) {
    return sessions.filter(function (session) {
      return session.weaknessKey === weakness.weaknessKey &&
        intersects(session.knowledgePointIds, weakness.knowledgePointIds) &&
        session.lastIndex > cycleStartIndex;
    }).sort(function (a, b) { return a.lastIndex - b.lastIndex; });
  }

  function cooldownFor(count, values, maxValue) {
    if (count <= 0) return 0;
    var index = Math.min(count - 1, values.length - 1);
    return Math.min(values[index], maxValue);
  }

  function computeFailureCounts(weakness, sessions, cycleStartIndex) {
    var reinforcementFailures = 0;
    var reassessmentFailures = 0;
    sessionsForWeaknessInCycle(weakness, sessions, cycleStartIndex).forEach(function (session) {
      if (session.conflict) return;
      if (session.purpose === "reinforcement") {
        reinforcementFailures = session.finalCorrect ? 0 : reinforcementFailures + 1;
      }
      if (session.purpose === "reassessment" && !session.finalCorrect) {
        reassessmentFailures += 1;
      }
    });
    return { reinforcementFailures: reinforcementFailures, reassessmentFailures: reassessmentFailures };
  }

  function latestRawWrongTime(weakness, evidenceEvents) {
    var latest = null;
    asArray(evidenceEvents).forEach(function (event) {
      var purpose = eventPurpose(event);
      var time = strictParseIso(event && event.timestamp);
      if (time != null &&
          event.type === "listen_choice_wrong" &&
          event.lessonId === weakness.lessonId &&
          event.taskId === weakness.sourceTaskId &&
          intersects(event.knowledgePointIds, weakness.knowledgePointIds) &&
          purpose !== "reinforcement" &&
          purpose !== "reassessment" &&
          event.source !== "practice_runtime_adapter_v1") {
        latest = { timestamp: event.timestamp, time: time };
      }
    });
    return latest;
  }

  function latestSession(weakness, sessions, purpose, finalCorrect) {
    var matching = sessions.filter(function (session) {
      return session.weaknessKey === weakness.weaknessKey &&
        session.purpose === purpose &&
        (finalCorrect == null || session.finalCorrect === finalCorrect);
    });
    return matching.length ? matching[matching.length - 1] : null;
  }

  function computeDailyUsage(input, policy) {
    var validation = validateScheduleInput(input);
    if (!validation.valid) {
      return {
        localDayKey: null,
        totalSessions: 0,
        reinforcementSessions: 0,
        reassessmentSessions: 0,
        byWeakness: {},
        remaining: { totalSessions: 0, reinforcementSessions: 0, reassessmentSessions: 0 },
        diagnostics: validation.errors
      };
    }
    var normalizedPolicy = normalizePolicy(policy);
    var nowMs = strictParseIso(input.now);
    var localDayKey = localDayKeyFromTime(nowMs, input.timezoneOffsetMinutes);
    var aggregation = aggregateSessions(input.evidenceEvents);
    var usage = {
      localDayKey: localDayKey,
      totalSessions: 0,
      reinforcementSessions: 0,
      reassessmentSessions: 0,
      byWeakness: {},
      remaining: { totalSessions: 0, reinforcementSessions: 0, reassessmentSessions: 0 },
      diagnostics: aggregation.diagnostics
    };
    aggregation.sessions.forEach(function (session) {
      if (localDayKeyFromTime(session.localTime, input.timezoneOffsetMinutes) !== localDayKey) return;
      usage.totalSessions += 1;
      if (session.purpose === "reinforcement") usage.reinforcementSessions += 1;
      if (session.purpose === "reassessment") usage.reassessmentSessions += 1;
      if (!usage.byWeakness[session.weaknessKey]) {
        usage.byWeakness[session.weaknessKey] = { totalSessions: 0, reinforcementSessions: 0, reassessmentSessions: 0 };
      }
      usage.byWeakness[session.weaknessKey].totalSessions += 1;
      if (session.purpose === "reinforcement") usage.byWeakness[session.weaknessKey].reinforcementSessions += 1;
      if (session.purpose === "reassessment") usage.byWeakness[session.weaknessKey].reassessmentSessions += 1;
    });
    usage.remaining = {
      totalSessions: Math.max(0, normalizedPolicy.maxSessionsPerDay - usage.totalSessions),
      reinforcementSessions: Math.max(0, normalizedPolicy.maxReinforcementSessionsPerDay - usage.reinforcementSessions),
      reassessmentSessions: Math.max(0, normalizedPolicy.maxReassessmentSessionsPerDay - usage.reassessmentSessions)
    };
    return clone(usage);
  }

  function budgetReasonFor(item, usage, policy) {
    var byWeakness = usage.byWeakness[item.weaknessKey] || { totalSessions: 0 };
    if (usage.totalSessions >= policy.maxSessionsPerDay) return "daily_total_budget_exhausted";
    if (item.purpose === "reinforcement" && usage.reinforcementSessions >= policy.maxReinforcementSessionsPerDay) return "daily_reinforcement_budget_exhausted";
    if (item.purpose === "reassessment" && usage.reassessmentSessions >= policy.maxReassessmentSessionsPerDay) return "daily_reassessment_budget_exhausted";
    if (byWeakness.totalSessions >= policy.maxSessionsPerWeaknessPerDay) return "daily_weakness_budget_exhausted";
    return null;
  }

  function priorityFor(item, nowMs) {
    var score = item.purpose === "reassessment" ? 140 :
      item.dueReason === "raw_wrong" ? 110 : 100;
    if (item.severity === "high") score += 20;
    else if (item.severity === "medium") score += 10;
    score += Math.min(20, item.evidenceCount * 2);
    var dueMs = strictParseIso(item.dueAt);
    if (dueMs != null && nowMs > dueMs) {
      score += Math.min(20, Math.floor((nowMs - dueMs) / (30 * 60 * 1000)));
    }
    score -= item.dailyWeaknessSessionCount * 15;
    return score;
  }

  function makeScheduleItemId(weaknessKey, cycle, purpose) {
    return [
      "adaptive-schedule:v1",
      "weakness=" + encodeIdPart(weaknessKey),
      "cycle=" + encodeIdPart(cycle),
      "purpose=" + encodeIdPart(purpose)
    ].join(":");
  }

  function createAdaptiveReinforcementScheduler(config) {
    var deps = config || {};
    if (!deps.stateMachine ||
        typeof deps.stateMachine.projectListeningWeaknessState !== "function" ||
        typeof deps.stateMachine.buildNextPracticePlan !== "function") {
      throw AdaptiveReinforcementSchedulerInitializationError("adaptive_scheduler_state_machine_missing", "stateMachine is required");
    }
    var policyValidation = validatePolicy(deps.policy || DEFAULT_ADAPTIVE_REINFORCEMENT_POLICY);
    if (!policyValidation.valid) {
      throw AdaptiveReinforcementSchedulerInitializationError("adaptive_scheduler_policy_invalid", "policy is invalid");
    }
    var policy = normalizePolicy(deps.policy || DEFAULT_ADAPTIVE_REINFORCEMENT_POLICY);

    function buildItem(weakness, input, usage, sessions, nowMs) {
      var projected = deps.stateMachine.projectListeningWeaknessState({
        weakness: {
          weaknessKey: weakness.weaknessKey,
          lessonId: weakness.lessonId,
          sourceTaskId: weakness.sourceTaskId,
          knowledgePointIds: weakness.knowledgePointIds,
          status: "active",
          modality: "listening",
          practiceType: "listen_choice"
        },
        evidenceEvents: input.evidenceEvents,
        resolutionHistory: input.resolutionHistory
      });
      var plan = deps.stateMachine.buildNextPracticePlan(projected);
      var cycleStart = currentCycleStartIndex(weakness, input.evidenceEvents);
      var failures = computeFailureCounts(weakness, sessions, cycleStart);
      var rawWrong = latestRawWrongTime(weakness, input.evidenceEvents);
      var dueAt = null;
      var dueReason = null;
      var purpose = plan && plan.purpose || projected.nextPurpose || null;

      if (projected.status === "resolved") {
        dueAt = null;
        dueReason = "resolution_pending";
      } else if (purpose === "reassessment") {
        var reinSuccess = latestSession(weakness, sessionsForWeaknessInCycle(weakness, sessions, cycleStart), "reinforcement", true);
        if (reinSuccess) {
          dueAt = isoFromTime(reinSuccess.localTime + policy.reassessmentReadyDelayMs);
          dueReason = "reinforcement_correct";
        }
      } else if (purpose === "reinforcement") {
        var cycleSessions = sessionsForWeaknessInCycle(weakness, sessions, cycleStart);
        var lastSession = cycleSessions.length ? cycleSessions[cycleSessions.length - 1] : null;
        if (lastSession && lastSession.purpose === "reassessment" && !lastSession.finalCorrect) {
          dueAt = isoFromTime(lastSession.localTime + cooldownFor(failures.reassessmentFailures, policy.reassessmentFailureCooldownsMs, policy.maxFailureCooldownMs));
          dueReason = "reassessment_failed";
        } else if (lastSession && lastSession.purpose === "reinforcement" && !lastSession.finalCorrect) {
          dueAt = isoFromTime(lastSession.localTime + cooldownFor(failures.reinforcementFailures, policy.reinforcementFailureCooldownsMs, policy.maxFailureCooldownMs));
          dueReason = "reinforcement_failed";
        } else if (rawWrong) {
          dueAt = rawWrong.timestamp;
          dueReason = "raw_wrong";
        }
      }

      var byWeakness = usage.byWeakness[weakness.weaknessKey] || { totalSessions: 0 };
      var status = "invalid";
      var budgetReason = null;
      if (projected.status === "resolved") status = "resolution_pending";
      else if (!purpose || !dueAt || strictParseIso(dueAt) == null) {
        status = "invalid";
        dueReason = dueReason || "missing_or_invalid_schedule_timestamp";
      } else if (strictParseIso(dueAt) > nowMs) status = "not_due";
      else {
        budgetReason = budgetReasonFor({ weaknessKey: weakness.weaknessKey, purpose: purpose }, usage, policy);
        status = budgetReason ? "budget_blocked" : "eligible";
      }

      var item = {
        scheduleItemId: makeScheduleItemId(weakness.weaknessKey, projected.state && projected.state.cycleNumber || 1, purpose || "none"),
        weaknessKey: weakness.weaknessKey,
        lessonId: weakness.lessonId,
        sourceTaskId: weakness.sourceTaskId,
        knowledgePointIds: clone(weakness.knowledgePointIds),
        flowState: projected.status,
        purpose: purpose,
        status: status,
        dueAt: dueAt,
        dueReason: budgetReason || dueReason,
        priorityScore: 0,
        rank: null,
        consecutiveReinforcementFailures: failures.reinforcementFailures,
        reassessmentFailureCount: failures.reassessmentFailures,
        dailyWeaknessSessionCount: byWeakness.totalSessions || 0,
        excludeResourceIds: clone(plan && plan.excludeResourceIds || []),
        excludeSurfaceVariantIds: clone(plan && plan.excludeSurfaceVariantIds || []),
        projectedState: clone(projected),
        nextPracticePlan: clone(plan)
      };
      item.priorityScore = status === "eligible" ? priorityFor(Object.assign({ severity: weakness.severity, evidenceCount: weakness.evidenceCount }, item), nowMs) : 0;
      return item;
    }

    function createSchedule(input) {
      var validation = validateScheduleInput(input);
      if (!validation.valid) {
        return {
          schedulerVersion: ADAPTIVE_REINFORCEMENT_SCHEDULER_VERSION,
          generatedAt: input && input.now || null,
          localDayKey: null,
          policy: clone(policy),
          usage: null,
          items: [],
          eligibleItems: [],
          deferredItems: [],
          resolutionPendingItems: [],
          selectedItems: [],
          nextItem: null,
          summary: { activeWeaknessCount: 0, eligibleCount: 0, notDueCount: 0, budgetBlockedCount: 0, resolutionPendingCount: 0, invalidCount: 0, selectedCount: 0, earliestNextEligibleAt: null },
          diagnostics: validation.errors
        };
      }
      var nowMs = strictParseIso(input.now);
      var aggregation = aggregateSessions(input.evidenceEvents);
      var usage = computeDailyUsage(input, policy);
      var diagnostics = clone(usage.diagnostics || []);
      var weaknesses = asArray(input.weaknesses).map(function (weakness) {
        var normalized = normalizeWeakness(weakness);
        if (!normalized) diagnostics.push({ reason: "invalid_or_unsupported_weakness", weaknessKey: weakness && (weakness.relatedChunkId || weakness.id || weakness.weaknessKey) || null });
        return normalized;
      }).filter(Boolean);
      var items = weaknesses.map(function (weakness) {
        return buildItem(weakness, input, usage, aggregation.sessions, nowMs);
      });
      var eligibleItems = items.filter(function (item) { return item.status === "eligible"; }).sort(function (a, b) {
        if (b.priorityScore !== a.priorityScore) return b.priorityScore - a.priorityScore;
        var ad = strictParseIso(a.dueAt) || 0;
        var bd = strictParseIso(b.dueAt) || 0;
        if (ad !== bd) return ad - bd;
        var au = strictParseIso(a.projectedState && a.projectedState.state && a.projectedState.state.updatedAt) || 0;
        var bu = strictParseIso(b.projectedState && b.projectedState.state && b.projectedState.state.updatedAt) || 0;
        if (au !== bu) return au - bu;
        return a.weaknessKey.localeCompare(b.weaknessKey);
      }).map(function (item, index) {
        var copy = clone(item);
        copy.rank = index + 1;
        return copy;
      });
      var selectedItems = eligibleItems.slice(0, policy.maxSelectedItems);
      var deferredItems = items.filter(function (item) { return item.status === "not_due" || item.status === "budget_blocked"; });
      var resolutionPendingItems = items.filter(function (item) { return item.status === "resolution_pending"; });
      var earliest = deferredItems.filter(function (item) { return item.status === "not_due" && item.dueAt; })
        .map(function (item) { return item.dueAt; }).sort()[0] || null;
      return clone({
        schedulerVersion: ADAPTIVE_REINFORCEMENT_SCHEDULER_VERSION,
        generatedAt: input.now,
        localDayKey: localDayKeyFromTime(nowMs, input.timezoneOffsetMinutes),
        policy: clone(policy),
        usage: usage,
        items: items,
        eligibleItems: eligibleItems,
        deferredItems: deferredItems,
        resolutionPendingItems: resolutionPendingItems,
        selectedItems: selectedItems,
        nextItem: selectedItems[0] || null,
        summary: {
          activeWeaknessCount: weaknesses.length,
          eligibleCount: eligibleItems.length,
          notDueCount: items.filter(function (item) { return item.status === "not_due"; }).length,
          budgetBlockedCount: items.filter(function (item) { return item.status === "budget_blocked"; }).length,
          resolutionPendingCount: resolutionPendingItems.length,
          invalidCount: items.filter(function (item) { return item.status === "invalid"; }).length,
          selectedCount: selectedItems.length,
          earliestNextEligibleAt: earliest
        },
        diagnostics: diagnostics
      });
    }

    function getNextItem(schedule) {
      return clone(schedule && schedule.nextItem || null);
    }

    return {
      ADAPTIVE_REINFORCEMENT_SCHEDULER_VERSION: ADAPTIVE_REINFORCEMENT_SCHEDULER_VERSION,
      DEFAULT_ADAPTIVE_REINFORCEMENT_POLICY: clone(policy),
      createSchedule: createSchedule,
      getNextItem: getNextItem,
      computeDailyUsage: function (input) { return computeDailyUsage(input, policy); },
      validatePolicy: validatePolicy,
      validateScheduleInput: validateScheduleInput
    };
  }

  var api = {
    ADAPTIVE_REINFORCEMENT_SCHEDULER_VERSION: ADAPTIVE_REINFORCEMENT_SCHEDULER_VERSION,
    DEFAULT_ADAPTIVE_REINFORCEMENT_POLICY: clone(DEFAULT_ADAPTIVE_REINFORCEMENT_POLICY),
    AdaptiveReinforcementSchedulerInitializationError: AdaptiveReinforcementSchedulerInitializationError,
    createAdaptiveReinforcementScheduler: createAdaptiveReinforcementScheduler,
    validatePolicy: validatePolicy,
    validateScheduleInput: validateScheduleInput
  };

  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (typeof window !== "undefined") window.AdaptiveReinforcementScheduler = api;
})();
