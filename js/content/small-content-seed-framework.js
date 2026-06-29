(function () {
  "use strict";

  /* ── Small Content Seed Framework v1 ──
   * Framework only: seed slots / batch plans / review records / quality gates / expansion readiness.
   * Does NOT generate real content (no course / reading / vocabulary / practice / feedback body).
   * contentGenerationEnabled=false, contentExpansionEnabled=false, bulkGenerationEnabled=false.
   * Mounted at window.SmallContentSeedFramework.
   */

  var VERSION = "1.0.0";
  var STATE_TYPE = "small_content_seed_framework";
  var SOURCE = "small_content_seed_framework_v1";
  var STATUS = "framework_only";
  var LINKED_STANDARD = "content_style_schema_standard_v1";

  var SUPPORTED_SEED_TYPES = [
    "course_seed",
    "reading_seed",
    "vocabulary_seed",
    "practice_seed",
    "feedback_seed",
  ];

  var DEFAULT_SEED_LIMITS = {
    course_seed: 3,
    reading_seed: 3,
    vocabulary_seed: 20,
    practice_seed: 15,
    feedback_seed: 12,
  };

  var DEFAULT_REVIEW_STAGES = [
    "draft",
    "internal_review",
    "user_review",
    "revise_standard_if_needed",
    "approved_for_expansion",
    "rejected",
  ];

  var LINKED_SYSTEMS = [
    "content_style_schema_standard",
    "course_content",
    "reading_module_framework",
    "practice_module_framework",
    "vocabulary_review_framework",
    "user_data_binding",
  ];

  var SLOT_STATUS_DRAFT = "draft";
  var SLOT_STATUS_PENDING = "pending_review";
  var SLOT_STATUS_APPROVED = "approved";
  var SLOT_STATUS_REJECTED = "rejected";

  /* ── config ── */
  function getDefaultSeedFrameworkConfig() {
    return {
      version: VERSION,
      stateType: STATE_TYPE,
      status: STATUS,
      contentGenerationEnabled: false,
      contentExpansionEnabled: false,
      bulkGenerationEnabled: false,
      localStorageEnabled: false,
      indexedDBEnabled: false,
      realBackendEnabled: false,
      realApiEnabled: false,
      realAiEnabled: false,
      linkedStandard: LINKED_STANDARD,
      supportedSeedTypes: SUPPORTED_SEED_TYPES.slice(),
      seedLimits: shallowClone(DEFAULT_SEED_LIMITS),
      reviewStages: DEFAULT_REVIEW_STAGES.slice(),
      source: SOURCE,
    };
  }

  function getSupportedSeedTypes() {
    return SUPPORTED_SEED_TYPES.slice();
  }

  function getDefaultSeedLimits() {
    return shallowClone(DEFAULT_SEED_LIMITS);
  }

  function getDefaultReviewStages() {
    return DEFAULT_REVIEW_STAGES.slice();
  }

  /* ── helpers ── */
  function shallowClone(o) {
    if (o === null || typeof o !== "object") return o;
    if (Array.isArray(o)) return o.slice();
    var c = {};
    Object.keys(o).forEach(function (k) { c[k] = o[k]; });
    return c;
  }
  function isString(v) { return typeof v === "string" && v.length > 0; }
  function isObject(v) { return v !== null && typeof v === "object" && !Array.isArray(v); }
  function nowIso() { return new Date().toISOString(); }

  /* ── default state ── */
  function createSeedFrameworkState(initialData) {
    var state = {
      stateType: STATE_TYPE,
      version: VERSION,
      status: STATUS,
      contentGenerationEnabled: false,
      contentExpansionEnabled: false,
      bulkGenerationEnabled: false,
      linkedStandard: LINKED_STANDARD,
      seedTypes: SUPPORTED_SEED_TYPES.slice(),
      seedLimits: shallowClone(DEFAULT_SEED_LIMITS),
      reviewStages: DEFAULT_REVIEW_STAGES.slice(),
      seedSlots: [],
      batchPlans: [],
      reviewRecords: [],
      qualityGates: [],
      expansionReadiness: {
        status: "not_ready",
        reason: "Seed content has not been created or reviewed yet.",
        canEnterContentExpansion: false,
      },
      linkedSystems: LINKED_SYSTEMS.slice(),
      summary: {
        totalSlots: 0,
        pendingSlots: 0,
        approvedSlots: 0,
        rejectedSlots: 0,
        totalReviewRecords: 0,
        totalQualityGates: 0,
        canEnterContentExpansion: false,
      },
      source: SOURCE,
      lastUpdatedAt: nowIso(),
    };
    if (isObject(initialData)) {
      Object.keys(initialData).forEach(function (k) { state[k] = initialData[k]; });
    }
    return state;
  }

  /* ── creators ── */
  // seed slot: placeholder only, NO real content body
  function createSeedSlot(input) {
    var slot = {
      id: "seed-slot-default",
      seedType: "course_seed",
      status: SLOT_STATUS_DRAFT,
      contentType: "course_lesson",
      level: "A0",
      targetSkill: "speaking",
      title: "",
      hasContentBody: false,
      contentBodyRef: null,
      reviewStage: "draft",
      linkedContentType: "course_lesson",
      linkedContentId: null,
      createdAt: nowIso(),
      updatedAt: nowIso(),
    };
    if (isObject(input)) {
      Object.keys(input).forEach(function (k) { slot[k] = input[k]; });
    }
    return slot;
  }

  function createSeedBatchPlan(input) {
    var plan = {
      id: "seed-batch-plan-default",
      seedType: "course_seed",
      plannedCount: 0,
      limit: DEFAULT_SEED_LIMITS.course_seed,
      status: "planned",
      stages: DEFAULT_REVIEW_STAGES.slice(),
      createdAt: nowIso(),
    };
    if (isObject(input)) {
      Object.keys(input).forEach(function (k) { plan[k] = input[k]; });
    }
    return plan;
  }

  function createSeedReviewRecord(input) {
    var review = {
      id: "seed-review-default",
      slotId: "seed-slot-default",
      seedType: "course_seed",
      stage: "internal_review",
      reviewer: "internal",
      verdict: "pending",
      notes: "",
      needsStandardRevision: false,
      createdAt: nowIso(),
    };
    if (isObject(input)) {
      Object.keys(input).forEach(function (k) { review[k] = input[k]; });
    }
    return review;
  }

  function createSeedQualityGate(input) {
    var gate = {
      id: "seed-quality-gate-default",
      seedType: "course_seed",
      stage: "internal_review",
      checks: ["tone", "difficulty", "loop_closure", "no_real_content_body"],
      passed: false,
      enabled: true,
      createdAt: nowIso(),
    };
    if (isObject(input)) {
      Object.keys(input).forEach(function (k) { gate[k] = input[k]; });
    }
    return gate;
  }

  function createExpansionReadinessRecord(input) {
    var record = {
      id: "expansion-readiness-default",
      status: "not_ready",
      reason: "Seed content has not been created or reviewed yet.",
      canEnterContentExpansion: false,
      approvedSlotsByType: {},
      totalApproved: 0,
      standardRevisionNeeded: false,
      evaluatedAt: nowIso(),
    };
    if (isObject(input)) {
      Object.keys(input).forEach(function (k) { record[k] = input[k]; });
    }
    return record;
  }

  /* ── mutators (return new state, do not mutate caller's) ── */
  function cloneState(state) {
    var s = shallowClone(state);
    s.seedSlots = (state.seedSlots || []).slice();
    s.batchPlans = (state.batchPlans || []).slice();
    s.reviewRecords = (state.reviewRecords || []).slice();
    s.qualityGates = (state.qualityGates || []).slice();
    s.expansionReadiness = isObject(state.expansionReadiness) ? shallowClone(state.expansionReadiness) : {};
    s.summary = isObject(state.summary) ? shallowClone(state.summary) : {};
    return s;
  }

  function registerSeedSlot(args) {
    var state = cloneState(args.state);
    var slot = args.slot;
    if (!isObject(slot)) slot = createSeedSlot();
    state.seedSlots.push(slot);
    state.lastUpdatedAt = nowIso();
    recomputeSummary(state);
    return state;
  }

  function updateSeedSlotStatus(args) {
    var state = cloneState(args.state);
    var slotId = args.slotId;
    var status = args.status;
    var found = false;
    for (var i = 0; i < state.seedSlots.length; i++) {
      if (state.seedSlots[i].id === slotId) {
        state.seedSlots[i] = shallowClone(state.seedSlots[i]);
        state.seedSlots[i].status = status;
        state.seedSlots[i].updatedAt = nowIso();
        found = true;
        break;
      }
    }
    state.lastUpdatedAt = nowIso();
    recomputeSummary(state);
    return state;
  }

  function addSeedReviewRecord(args) {
    var state = cloneState(args.state);
    var review = args.review;
    if (!isObject(review)) review = createSeedReviewRecord();
    state.reviewRecords.push(review);
    state.lastUpdatedAt = nowIso();
    recomputeSummary(state);
    return state;
  }

  function addSeedQualityGate(args) {
    var state = cloneState(args.state);
    var gate = args.gate;
    if (!isObject(gate)) gate = createSeedQualityGate();
    state.qualityGates.push(gate);
    state.lastUpdatedAt = nowIso();
    recomputeSummary(state);
    return state;
  }

  /* ── queries ── */
  function getSeedSlotsByType(state, seedType) {
    return (state.seedSlots || []).filter(function (s) { return s.seedType === seedType; });
  }
  function getPendingSeedSlots(state) {
    return (state.seedSlots || []).filter(function (s) {
      return s.status === SLOT_STATUS_DRAFT || s.status === SLOT_STATUS_PENDING;
    });
  }
  function getApprovedSeedSlots(state) {
    return (state.seedSlots || []).filter(function (s) { return s.status === SLOT_STATUS_APPROVED; });
  }
  function getRejectedSeedSlots(state) {
    return (state.seedSlots || []).filter(function (s) { return s.status === SLOT_STATUS_REJECTED; });
  }

  function recomputeSummary(state) {
    var slots = state.seedSlots || [];
    state.summary = state.summary || {};
    state.summary.totalSlots = slots.length;
    state.summary.pendingSlots = getPendingSeedSlots(state).length;
    state.summary.approvedSlots = getApprovedSeedSlots(state).length;
    state.summary.rejectedSlots = getRejectedSeedSlots(state).length;
    state.summary.totalReviewRecords = (state.reviewRecords || []).length;
    state.summary.totalQualityGates = (state.qualityGates || []).length;
    state.summary.canEnterContentExpansion = false;
  }

  function getSeedFrameworkSummary(state) {
    var s = isObject(state) ? state : getCurrentSeedFrameworkStateInternal();
    recomputeSummary(s);
    return shallowClone(s.summary);
  }

  /* ── expansion readiness ── */
  function checkExpansionReadiness(state) {
    var s = isObject(state) ? state : getCurrentSeedFrameworkStateInternal();
    var approved = getApprovedSeedSlots(s);
    var needsRevision = (s.reviewRecords || []).some(function (r) { return r.needsStandardRevision === true; });
    var canEnter = approved.length > 0 && !needsRevision && s.contentExpansionEnabled !== true ? false : false;
    // framework-only: never allow expansion by default
    var record = {
      id: "expansion-readiness-evaluated",
      status: canEnter ? "ready" : "not_ready",
      reason: canEnter ? "Approved seeds exist." : "Seed content has not been created or reviewed yet.",
      canEnterContentExpansion: false,
      approvedSlotsByType: countByType(approved),
      totalApproved: approved.length,
      standardRevisionNeeded: needsRevision,
      evaluatedAt: nowIso(),
    };
    return record;
  }

  function countByType(slots) {
    var c = {};
    slots.forEach(function (s) { c[s.seedType] = (c[s.seedType] || 0) + 1; });
    return c;
  }

  /* ── link to Content Style & Schema Standard ── */
  function linkContentStyleStandard(state, standardState) {
    var s = cloneState(state);
    s.linkedStandard = LINKED_STANDARD;
    s.standardLink = {
      standardSource: isObject(standardState) ? (standardState.source || LINKED_STANDARD) : LINKED_STANDARD,
      standardVersion: isObject(standardState) ? (standardState.version || "1.0.0") : "1.0.0",
      standardStatus: isObject(standardState) ? (standardState.status || "standard_draft") : "standard_draft",
      isDraftStandard: true,
      linkedAt: nowIso(),
    };
    s.lastUpdatedAt = nowIso();
    return s;
  }

  /* ── validators ── */
  function validateSeedFrameworkConfig(config) {
    if (!isObject(config)) return false;
    if (config.contentGenerationEnabled !== false) return false;
    if (config.contentExpansionEnabled !== false) return false;
    if (config.bulkGenerationEnabled !== false) return false;
    if (config.realBackendEnabled) return false;
    if (config.realApiEnabled) return false;
    if (config.realAiEnabled) return false;
    if (config.localStorageEnabled) return false;
    if (config.indexedDBEnabled) return false;
    return true;
  }

  function validateSeedSlot(slot) {
    if (!isObject(slot)) return false;
    if (!isString(slot.id)) return false;
    if (SUPPORTED_SEED_TYPES.indexOf(slot.seedType) === -1) return false;
    if (!isString(slot.status)) return false;
    if (slot.hasContentBody === true) return false; // framework-only: no real content body
    if (typeof slot.createdAt !== "string") return false;
    return true;
  }

  function validateSeedBatchPlan(plan) {
    if (!isObject(plan)) return false;
    if (!isString(plan.id)) return false;
    if (SUPPORTED_SEED_TYPES.indexOf(plan.seedType) === -1) return false;
    if (typeof plan.plannedCount !== "number") return false;
    if (typeof plan.limit !== "number") return false;
    if (plan.plannedCount > plan.limit) return false;
    return true;
  }

  function validateSeedReviewRecord(review) {
    if (!isObject(review)) return false;
    if (!isString(review.id)) return false;
    if (!isString(review.slotId)) return false;
    if (SUPPORTED_SEED_TYPES.indexOf(review.seedType) === -1) return false;
    if (DEFAULT_REVIEW_STAGES.indexOf(review.stage) === -1) return false;
    if (typeof review.needsStandardRevision !== "boolean") return false;
    return true;
  }

  function validateSeedQualityGate(gate) {
    if (!isObject(gate)) return false;
    if (!isString(gate.id)) return false;
    if (SUPPORTED_SEED_TYPES.indexOf(gate.seedType) === -1) return false;
    if (DEFAULT_REVIEW_STAGES.indexOf(gate.stage) === -1) return false;
    if (!Array.isArray(gate.checks)) return false;
    if (typeof gate.passed !== "boolean") return false;
    return true;
  }

  function validateExpansionReadinessRecord(record) {
    if (!isObject(record)) return false;
    if (!isString(record.id)) return false;
    if (!isString(record.status)) return false;
    if (typeof record.canEnterContentExpansion !== "boolean") return false;
    if (typeof record.totalApproved !== "number") return false;
    if (typeof record.standardRevisionNeeded !== "boolean") return false;
    return true;
  }

  function validateSeedFrameworkState(state) {
    if (!isObject(state)) return false;
    if (state.stateType !== STATE_TYPE) return false;
    if (state.version !== VERSION) return false;
    if (state.status !== STATUS) return false;
    if (state.contentGenerationEnabled !== false) return false;
    if (state.contentExpansionEnabled !== false) return false;
    if (state.bulkGenerationEnabled !== false) return false;
    if (state.source !== SOURCE) return false;
    if (state.linkedStandard !== LINKED_STANDARD) return false;
    if (!Array.isArray(state.seedSlots)) return false;
    if (!Array.isArray(state.reviewRecords)) return false;
    if (!isObject(state.expansionReadiness)) return false;
    if (state.expansionReadiness.canEnterContentExpansion !== false) return false;
    if (!isObject(state.summary)) return false;
    if (state.summary.canEnterContentExpansion !== false) return false;
    return true;
  }

  /* ── runtime state holder ── */
  var currentState = null;
  function getCurrentSeedFrameworkStateInternal() {
    if (!currentState) currentState = createSeedFrameworkState();
    return currentState;
  }
  function getCurrentSeedFrameworkState() { return getCurrentSeedFrameworkStateInternal(); }
  function resetSeedFrameworkState() { currentState = createSeedFrameworkState(); return currentState; }

  /* ── export ── */
  var api = {
    getDefaultSeedFrameworkConfig: getDefaultSeedFrameworkConfig,
    getSupportedSeedTypes: getSupportedSeedTypes,
    getDefaultSeedLimits: getDefaultSeedLimits,
    getDefaultReviewStages: getDefaultReviewStages,
    createSeedFrameworkState: createSeedFrameworkState,
    createSeedSlot: createSeedSlot,
    createSeedBatchPlan: createSeedBatchPlan,
    createSeedReviewRecord: createSeedReviewRecord,
    createSeedQualityGate: createSeedQualityGate,
    createExpansionReadinessRecord: createExpansionReadinessRecord,
    registerSeedSlot: registerSeedSlot,
    updateSeedSlotStatus: updateSeedSlotStatus,
    addSeedReviewRecord: addSeedReviewRecord,
    addSeedQualityGate: addSeedQualityGate,
    getSeedSlotsByType: getSeedSlotsByType,
    getPendingSeedSlots: getPendingSeedSlots,
    getApprovedSeedSlots: getApprovedSeedSlots,
    getRejectedSeedSlots: getRejectedSeedSlots,
    getSeedFrameworkSummary: getSeedFrameworkSummary,
    checkExpansionReadiness: checkExpansionReadiness,
    linkContentStyleStandard: linkContentStyleStandard,
    validateSeedFrameworkConfig: validateSeedFrameworkConfig,
    validateSeedSlot: validateSeedSlot,
    validateSeedBatchPlan: validateSeedBatchPlan,
    validateSeedReviewRecord: validateSeedReviewRecord,
    validateSeedQualityGate: validateSeedQualityGate,
    validateExpansionReadinessRecord: validateExpansionReadinessRecord,
    validateSeedFrameworkState: validateSeedFrameworkState,
    getCurrentSeedFrameworkState: getCurrentSeedFrameworkState,
    resetSeedFrameworkState: resetSeedFrameworkState,
  };

  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (typeof window !== "undefined") window.SmallContentSeedFramework = api;
})();
