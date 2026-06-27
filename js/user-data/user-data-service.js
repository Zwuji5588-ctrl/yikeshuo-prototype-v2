(function () {
  "use strict";

  function isPlainObject(value) {
    return value !== null && typeof value === "object" && !Array.isArray(value);
  }

  function ensureStore(store) {
    if (!isPlainObject(store)) {
      throw new Error("UserDataService requires a store object");
    }
    if (typeof store.createUserData !== "function") {
      throw new Error("Store missing createUserData method");
    }
    return store;
  }

  function createUserDataService(store) {
    var internalStore = ensureStore(store);

    function getStoreInfo() {
      return {
        storeType: internalStore.storeType,
        storeName: internalStore.storeName,
      };
    }

    function createUser(userId) {
      return internalStore.createUserData(userId);
    }

    function getUser(userId) {
      return internalStore.getUserData(userId);
    }

    function saveUser(userData) {
      return internalStore.saveUserData(userData);
    }

    function updateProfile(userId, patch) {
      return internalStore.updateProfile(userId, patch);
    }

    function recordLessonCompletion(userId, lessonResult) {
      var result = isPlainObject(lessonResult) ? lessonResult : {};
      var record = {
        lessonId: result.lessonId || "",
        stageId: result.stageId,
        unitId: result.unitId,
        status: result.status || "completed",
        score: typeof result.score === "number" ? result.score : 0,
        mastery: typeof result.mastery === "number" ? result.mastery : 0,
        completedAt: typeof result.completedAt === "number" ? result.completedAt : Date.now(),
      };
      return internalStore.addLessonRecord(userId, record);
    }

    function recordWeakness(userId, weakness) {
      var w = isPlainObject(weakness) ? weakness : {};
      var record = {
        weaknessId: w.weaknessId || "",
        weaknessType: w.weaknessType,
        relatedLessonId: w.relatedLessonId,
        relatedChunkId: w.relatedChunkId,
        status: w.status || "active",
      };
      return internalStore.addWeaknessRecord(userId, record);
    }

    function recordReviewCompletion(userId, reviewResult) {
      var result = isPlainObject(reviewResult) ? reviewResult : {};
      var record = {
        reviewType: result.reviewType || "",
        targetId: result.targetId,
        relatedLessonId: result.relatedLessonId,
        relatedChunkId: result.relatedChunkId,
        completedAt: typeof result.completedAt === "number" ? result.completedAt : Date.now(),
      };
      return internalStore.addReviewRecord(userId, record);
    }

    function recordCheckIn(userId, checkIn) {
      var c = isPlainObject(checkIn) ? checkIn : {};
      var record = {
        date: c.date || "",
        streakDay: typeof c.streakDay === "number" ? c.streakDay : 1,
        completedLessonCount: typeof c.completedLessonCount === "number" ? c.completedLessonCount : 0,
        completedReviewCount: typeof c.completedReviewCount === "number" ? c.completedReviewCount : 0,
      };
      return internalStore.addCheckInRecord(userId, record);
    }

    function updateEntitlement(userId, patch) {
      return internalStore.updateEntitlementState(userId, patch);
    }

    function updateSync(userId, patch) {
      return internalStore.updateSyncState(userId, patch);
    }

    function exportUser(userId) {
      return internalStore.exportUserData(userId);
    }

    function importUser(userData) {
      return internalStore.importUserData(userData);
    }

    function clearUser(userId) {
      return internalStore.clearUserData(userId);
    }

    return {
      getStoreInfo: getStoreInfo,
      createUser: createUser,
      getUser: getUser,
      saveUser: saveUser,
      updateProfile: updateProfile,
      recordLessonCompletion: recordLessonCompletion,
      recordWeakness: recordWeakness,
      recordReviewCompletion: recordReviewCompletion,
      recordCheckIn: recordCheckIn,
      updateEntitlement: updateEntitlement,
      updateSync: updateSync,
      exportUser: exportUser,
      importUser: importUser,
      clearUser: clearUser,
    };
  }

  var api = {
    createUserDataService: createUserDataService,
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }

  if (typeof window !== "undefined") {
    window.UserDataService = api;
  }
})();
