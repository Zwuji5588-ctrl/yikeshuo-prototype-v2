(function () {
  "use strict";

  var USER_DATA_VERSION = "1.0.0";

  var USER_DATA_SECTIONS = [
    "profile",
    "learningProgress",
    "lessonRecords",
    "weaknessRecords",
    "reviewRecords",
    "checkInRecords",
    "entitlementState",
    "syncState",
  ];

  var USER_DATA_RECORD_TYPES = [
    "lesson_completed",
    "weakness_created",
    "weakness_resolved",
    "review_completed",
    "check_in",
    "entitlement_updated",
  ];

  var SYNC_STATUS = [
    "local_only",
    "pending_sync",
    "synced",
    "sync_failed",
  ];

  var ENTITLEMENT_TIERS = [
    "free",
    "trial",
    "member",
    "lifetime",
  ];

  function makeError(path, message) {
    return { path: path, message: message };
  }

  function isPlainObject(value) {
    return value !== null && typeof value === "object" && !Array.isArray(value);
  }

  function isString(value) {
    return typeof value === "string";
  }

  function isNumber(value) {
    return typeof value === "number" && !isNaN(value);
  }

  function isBoolean(value) {
    return typeof value === "boolean";
  }

  function includes(list, value) {
    return list.indexOf(value) >= 0;
  }

  function now() {
    return Date.now();
  }

  function createDefaultUserData(userId) {
    var ts = now();
    var safeUserId = isString(userId) && userId.length > 0 ? userId : "";
    return {
      version: USER_DATA_VERSION,
      userId: safeUserId,
      profile: {
        userId: safeUserId,
        nickname: "",
        avatarUrl: "",
        createdAt: ts,
        updatedAt: ts,
      },
      learningProgress: {
        currentStageId: "pre-a1",
        currentUnitId: "basic-expressions",
        completedLessonIds: [],
        lastLessonId: null,
        updatedAt: ts,
      },
      lessonRecords: [],
      weaknessRecords: [],
      reviewRecords: [],
      checkInRecords: [],
      entitlementState: {
        tier: "free",
        active: true,
        expiresAt: null,
        featureLimits: {},
        updatedAt: ts,
      },
      syncState: {
        status: "local_only",
        lastSyncedAt: null,
        lastError: null,
        updatedAt: ts,
      },
    };
  }

  function validateUserProfile(profile) {
    var errors = [];
    var path = "profile";
    if (!isPlainObject(profile)) {
      return { valid: false, errors: [makeError(path, "profile must be an object")] };
    }
    if (!isString(profile.userId)) {
      errors.push(makeError(path + ".userId", "userId must be a string"));
    }
    if (profile.nickname !== undefined && !isString(profile.nickname)) {
      errors.push(makeError(path + ".nickname", "nickname must be a string"));
    }
    if (profile.avatarUrl !== undefined && !isString(profile.avatarUrl)) {
      errors.push(makeError(path + ".avatarUrl", "avatarUrl must be a string"));
    }
    if (profile.createdAt !== undefined && !isNumber(profile.createdAt)) {
      errors.push(makeError(path + ".createdAt", "createdAt must be a number"));
    }
    if (profile.updatedAt !== undefined && !isNumber(profile.updatedAt)) {
      errors.push(makeError(path + ".updatedAt", "updatedAt must be a number"));
    }
    return { valid: errors.length === 0, errors: errors };
  }

  function validateLearningProgress(progress) {
    var errors = [];
    var path = "learningProgress";
    if (!isPlainObject(progress)) {
      return { valid: false, errors: [makeError(path, "learningProgress must be an object")] };
    }
    if (progress.currentStageId !== undefined && !isString(progress.currentStageId)) {
      errors.push(makeError(path + ".currentStageId", "currentStageId must be a string"));
    }
    if (progress.currentUnitId !== undefined && !isString(progress.currentUnitId)) {
      errors.push(makeError(path + ".currentUnitId", "currentUnitId must be a string"));
    }
    if (progress.completedLessonIds !== undefined && !Array.isArray(progress.completedLessonIds)) {
      errors.push(makeError(path + ".completedLessonIds", "completedLessonIds must be an array"));
    }
    if (progress.lastLessonId !== undefined && progress.lastLessonId !== null && !isString(progress.lastLessonId)) {
      errors.push(makeError(path + ".lastLessonId", "lastLessonId must be a string or null"));
    }
    if (progress.updatedAt !== undefined && !isNumber(progress.updatedAt)) {
      errors.push(makeError(path + ".updatedAt", "updatedAt must be a number"));
    }
    return { valid: errors.length === 0, errors: errors };
  }

  function validateLessonRecord(record) {
    var errors = [];
    var path = "lessonRecord";
    if (!isPlainObject(record)) {
      return { valid: false, errors: [makeError(path, "record must be an object")] };
    }
    if (!isString(record.recordId)) {
      errors.push(makeError(path + ".recordId", "recordId must be a string"));
    }
    if (record.type !== "lesson_completed") {
      errors.push(makeError(path + ".type", "type must be lesson_completed, got " + record.type));
    }
    if (!isString(record.lessonId)) {
      errors.push(makeError(path + ".lessonId", "lessonId must be a string"));
    }
    if (record.stageId !== undefined && !isString(record.stageId)) {
      errors.push(makeError(path + ".stageId", "stageId must be a string"));
    }
    if (record.unitId !== undefined && !isString(record.unitId)) {
      errors.push(makeError(path + ".unitId", "unitId must be a string"));
    }
    if (record.status !== undefined && !isString(record.status)) {
      errors.push(makeError(path + ".status", "status must be a string"));
    }
    if (record.score !== undefined && !isNumber(record.score)) {
      errors.push(makeError(path + ".score", "score must be a number"));
    }
    if (record.mastery !== undefined && !isNumber(record.mastery)) {
      errors.push(makeError(path + ".mastery", "mastery must be a number"));
    }
    if (record.completedAt !== undefined && !isNumber(record.completedAt)) {
      errors.push(makeError(path + ".completedAt", "completedAt must be a number"));
    }
    if (record.createdAt !== undefined && !isNumber(record.createdAt)) {
      errors.push(makeError(path + ".createdAt", "createdAt must be a number"));
    }
    return { valid: errors.length === 0, errors: errors };
  }

  function validateWeaknessRecord(record) {
    var errors = [];
    var path = "weaknessRecord";
    if (!isPlainObject(record)) {
      return { valid: false, errors: [makeError(path, "record must be an object")] };
    }
    if (!isString(record.recordId)) {
      errors.push(makeError(path + ".recordId", "recordId must be a string"));
    }
    if (record.type !== "weakness_created" && record.type !== "weakness_resolved") {
      errors.push(makeError(path + ".type", "type must be weakness_created or weakness_resolved, got " + record.type));
    }
    if (!isString(record.weaknessId)) {
      errors.push(makeError(path + ".weaknessId", "weaknessId must be a string"));
    }
    if (record.weaknessType !== undefined && !isString(record.weaknessType)) {
      errors.push(makeError(path + ".weaknessType", "weaknessType must be a string"));
    }
    if (record.relatedLessonId !== undefined && !isString(record.relatedLessonId)) {
      errors.push(makeError(path + ".relatedLessonId", "relatedLessonId must be a string"));
    }
    if (record.relatedChunkId !== undefined && !isString(record.relatedChunkId)) {
      errors.push(makeError(path + ".relatedChunkId", "relatedChunkId must be a string"));
    }
    if (record.status !== undefined && !isString(record.status)) {
      errors.push(makeError(path + ".status", "status must be a string"));
    }
    if (record.createdAt !== undefined && !isNumber(record.createdAt)) {
      errors.push(makeError(path + ".createdAt", "createdAt must be a number"));
    }
    if (record.updatedAt !== undefined && !isNumber(record.updatedAt)) {
      errors.push(makeError(path + ".updatedAt", "updatedAt must be a number"));
    }
    return { valid: errors.length === 0, errors: errors };
  }

  function validateReviewRecord(record) {
    var errors = [];
    var path = "reviewRecord";
    if (!isPlainObject(record)) {
      return { valid: false, errors: [makeError(path, "record must be an object")] };
    }
    if (!isString(record.recordId)) {
      errors.push(makeError(path + ".recordId", "recordId must be a string"));
    }
    if (record.type !== "review_completed") {
      errors.push(makeError(path + ".type", "type must be review_completed, got " + record.type));
    }
    if (record.reviewType !== undefined && !isString(record.reviewType)) {
      errors.push(makeError(path + ".reviewType", "reviewType must be a string"));
    }
    if (record.targetId !== undefined && !isString(record.targetId)) {
      errors.push(makeError(path + ".targetId", "targetId must be a string"));
    }
    if (record.relatedLessonId !== undefined && !isString(record.relatedLessonId)) {
      errors.push(makeError(path + ".relatedLessonId", "relatedLessonId must be a string"));
    }
    if (record.relatedChunkId !== undefined && !isString(record.relatedChunkId)) {
      errors.push(makeError(path + ".relatedChunkId", "relatedChunkId must be a string"));
    }
    if (record.completedAt !== undefined && !isNumber(record.completedAt)) {
      errors.push(makeError(path + ".completedAt", "completedAt must be a number"));
    }
    if (record.createdAt !== undefined && !isNumber(record.createdAt)) {
      errors.push(makeError(path + ".createdAt", "createdAt must be a number"));
    }
    return { valid: errors.length === 0, errors: errors };
  }

  function validateCheckInRecord(record) {
    var errors = [];
    var path = "checkInRecord";
    if (!isPlainObject(record)) {
      return { valid: false, errors: [makeError(path, "record must be an object")] };
    }
    if (!isString(record.recordId)) {
      errors.push(makeError(path + ".recordId", "recordId must be a string"));
    }
    if (record.type !== "check_in") {
      errors.push(makeError(path + ".type", "type must be check_in, got " + record.type));
    }
    if (record.date !== undefined && !isString(record.date)) {
      errors.push(makeError(path + ".date", "date must be a string"));
    }
    if (record.streakDay !== undefined && !isNumber(record.streakDay)) {
      errors.push(makeError(path + ".streakDay", "streakDay must be a number"));
    }
    if (record.completedLessonCount !== undefined && !isNumber(record.completedLessonCount)) {
      errors.push(makeError(path + ".completedLessonCount", "completedLessonCount must be a number"));
    }
    if (record.completedReviewCount !== undefined && !isNumber(record.completedReviewCount)) {
      errors.push(makeError(path + ".completedReviewCount", "completedReviewCount must be a number"));
    }
    if (record.createdAt !== undefined && !isNumber(record.createdAt)) {
      errors.push(makeError(path + ".createdAt", "createdAt must be a number"));
    }
    return { valid: errors.length === 0, errors: errors };
  }

  function validateEntitlementState(entitlementState) {
    var errors = [];
    var path = "entitlementState";
    if (!isPlainObject(entitlementState)) {
      return { valid: false, errors: [makeError(path, "entitlementState must be an object")] };
    }
    if (!includes(ENTITLEMENT_TIERS, entitlementState.tier)) {
      errors.push(makeError(path + ".tier", "tier must be one of " + ENTITLEMENT_TIERS.join(", ") + ", got " + entitlementState.tier));
    }
    if (entitlementState.active !== undefined && !isBoolean(entitlementState.active)) {
      errors.push(makeError(path + ".active", "active must be a boolean"));
    }
    if (entitlementState.expiresAt !== undefined && entitlementState.expiresAt !== null && !isNumber(entitlementState.expiresAt)) {
      errors.push(makeError(path + ".expiresAt", "expiresAt must be a number or null"));
    }
    if (entitlementState.featureLimits !== undefined && !isPlainObject(entitlementState.featureLimits)) {
      errors.push(makeError(path + ".featureLimits", "featureLimits must be an object"));
    }
    if (entitlementState.updatedAt !== undefined && !isNumber(entitlementState.updatedAt)) {
      errors.push(makeError(path + ".updatedAt", "updatedAt must be a number"));
    }
    return { valid: errors.length === 0, errors: errors };
  }

  function validateSyncState(syncState) {
    var errors = [];
    var path = "syncState";
    if (!isPlainObject(syncState)) {
      return { valid: false, errors: [makeError(path, "syncState must be an object")] };
    }
    if (!includes(SYNC_STATUS, syncState.status)) {
      errors.push(makeError(path + ".status", "status must be one of " + SYNC_STATUS.join(", ") + ", got " + syncState.status));
    }
    if (syncState.lastSyncedAt !== undefined && syncState.lastSyncedAt !== null && !isNumber(syncState.lastSyncedAt)) {
      errors.push(makeError(path + ".lastSyncedAt", "lastSyncedAt must be a number or null"));
    }
    if (syncState.lastError !== undefined && syncState.lastError !== null && !isString(syncState.lastError)) {
      errors.push(makeError(path + ".lastError", "lastError must be a string or null"));
    }
    if (syncState.updatedAt !== undefined && !isNumber(syncState.updatedAt)) {
      errors.push(makeError(path + ".updatedAt", "updatedAt must be a number"));
    }
    return { valid: errors.length === 0, errors: errors };
  }

  function validateUserData(userData) {
    var errors = [];
    var path = "userData";

    if (!isPlainObject(userData)) {
      return { valid: false, errors: [makeError(path, "userData must be an object")] };
    }

    if (userData.version !== USER_DATA_VERSION) {
      errors.push(makeError(path + ".version", "version must be " + USER_DATA_VERSION + ", got " + userData.version));
    }

    if (!isString(userData.userId)) {
      errors.push(makeError(path + ".userId", "userId must be a string"));
    }

    if (!isPlainObject(userData.profile)) {
      errors.push(makeError(path + ".profile", "profile must be an object"));
    } else {
      var profileResult = validateUserProfile(userData.profile);
      errors = errors.concat(profileResult.errors);
    }

    if (!isPlainObject(userData.learningProgress)) {
      errors.push(makeError(path + ".learningProgress", "learningProgress must be an object"));
    } else {
      var progressResult = validateLearningProgress(userData.learningProgress);
      errors = errors.concat(progressResult.errors);
    }

    if (!Array.isArray(userData.lessonRecords)) {
      errors.push(makeError(path + ".lessonRecords", "lessonRecords must be an array"));
    }
    if (!Array.isArray(userData.weaknessRecords)) {
      errors.push(makeError(path + ".weaknessRecords", "weaknessRecords must be an array"));
    }
    if (!Array.isArray(userData.reviewRecords)) {
      errors.push(makeError(path + ".reviewRecords", "reviewRecords must be an array"));
    }
    if (!Array.isArray(userData.checkInRecords)) {
      errors.push(makeError(path + ".checkInRecords", "checkInRecords must be an array"));
    }

    if (!isPlainObject(userData.entitlementState)) {
      errors.push(makeError(path + ".entitlementState", "entitlementState must be an object"));
    } else {
      var entResult = validateEntitlementState(userData.entitlementState);
      errors = errors.concat(entResult.errors);
    }

    if (!isPlainObject(userData.syncState)) {
      errors.push(makeError(path + ".syncState", "syncState must be an object"));
    } else {
      var syncResult = validateSyncState(userData.syncState);
      errors = errors.concat(syncResult.errors);
    }

    return { valid: errors.length === 0, errors: errors };
  }

  var api = {
    USER_DATA_VERSION: USER_DATA_VERSION,
    USER_DATA_SECTIONS: USER_DATA_SECTIONS,
    USER_DATA_RECORD_TYPES: USER_DATA_RECORD_TYPES,
    SYNC_STATUS: SYNC_STATUS,
    ENTITLEMENT_TIERS: ENTITLEMENT_TIERS,
    createDefaultUserData: createDefaultUserData,
    validateUserData: validateUserData,
    validateUserProfile: validateUserProfile,
    validateLearningProgress: validateLearningProgress,
    validateLessonRecord: validateLessonRecord,
    validateWeaknessRecord: validateWeaknessRecord,
    validateReviewRecord: validateReviewRecord,
    validateCheckInRecord: validateCheckInRecord,
    validateEntitlementState: validateEntitlementState,
    validateSyncState: validateSyncState,
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }

  if (typeof window !== "undefined") {
    window.UserDataSchema = api;
  }
})();
