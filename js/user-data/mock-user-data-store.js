(function () {
  "use strict";

  var STORE_TYPE = "mock_memory";
  var STORE_NAME = "MockUserDataStore";

  var recordCounter = 0;

  function isPlainObject(value) {
    return value !== null && typeof value === "object" && !Array.isArray(value);
  }

  function generateRecordId(prefix) {
    recordCounter += 1;
    return (prefix || "rec") + "_" + Date.now() + "_" + recordCounter;
  }

  function shallowClone(value) {
    if (value === null || value === undefined) return value;
    return JSON.parse(JSON.stringify(value));
  }

  function createMockUserDataStore(options) {
    var opts = isPlainObject(options) ? options : {};
    var storage = new Map();

    function getInternal(userId) {
      return storage.get(userId) || null;
    }

    function createUserData(userId) {
      return new Promise(function (resolve) {
        var schema = (typeof require !== "undefined")
          ? require("./user-data-schema.js")
          : (typeof window !== "undefined" ? window.UserDataSchema : null);
        var existing = getInternal(userId);
        if (existing) {
          resolve(shallowClone(existing));
          return;
        }
        var data = schema.createDefaultUserData(userId);
        storage.set(userId, data);
        resolve(shallowClone(data));
      });
    }

    function getUserData(userId) {
      return new Promise(function (resolve) {
        var data = getInternal(userId);
        resolve(data ? shallowClone(data) : null);
      });
    }

    function saveUserData(userData) {
      return new Promise(function (resolve) {
        if (!isPlainObject(userData) || typeof userData.userId !== "string") {
          resolve(null);
          return;
        }
        var cloned = shallowClone(userData);
        storage.set(userData.userId, cloned);
        resolve(shallowClone(cloned));
      });
    }

    function updateProfile(userId, patch) {
      return new Promise(function (resolve) {
        var data = getInternal(userId);
        if (!data) {
          resolve(null);
          return;
        }
        var safePatch = isPlainObject(patch) ? patch : {};
        Object.keys(safePatch).forEach(function (key) {
          data.profile[key] = safePatch[key];
        });
        data.profile.updatedAt = Date.now();
        resolve(shallowClone(data.profile));
      });
    }

    function addLessonRecord(userId, record) {
      return new Promise(function (resolve) {
        var data = getInternal(userId);
        if (!data) {
          resolve(null);
          return;
        }
        var ts = Date.now();
        var entry = isPlainObject(record) ? shallowClone(record) : {};
        if (!entry.recordId) entry.recordId = generateRecordId("lesson");
        entry.type = "lesson_completed";
        if (entry.createdAt === undefined) entry.createdAt = ts;
        if (entry.completedAt === undefined) entry.completedAt = ts;
        data.lessonRecords.push(entry);
        data.learningProgress.updatedAt = ts;
        resolve(shallowClone(entry));
      });
    }

    function addWeaknessRecord(userId, record) {
      return new Promise(function (resolve) {
        var data = getInternal(userId);
        if (!data) {
          resolve(null);
          return;
        }
        var ts = Date.now();
        var entry = isPlainObject(record) ? shallowClone(record) : {};
        if (!entry.recordId) entry.recordId = generateRecordId("weakness");
        if (entry.type === undefined) entry.type = "weakness_created";
        if (entry.createdAt === undefined) entry.createdAt = ts;
        if (entry.updatedAt === undefined) entry.updatedAt = ts;
        data.weaknessRecords.push(entry);
        resolve(shallowClone(entry));
      });
    }

    function addReviewRecord(userId, record) {
      return new Promise(function (resolve) {
        var data = getInternal(userId);
        if (!data) {
          resolve(null);
          return;
        }
        var ts = Date.now();
        var entry = isPlainObject(record) ? shallowClone(record) : {};
        if (!entry.recordId) entry.recordId = generateRecordId("review");
        entry.type = "review_completed";
        if (entry.createdAt === undefined) entry.createdAt = ts;
        if (entry.completedAt === undefined) entry.completedAt = ts;
        data.reviewRecords.push(entry);
        resolve(shallowClone(entry));
      });
    }

    function addCheckInRecord(userId, record) {
      return new Promise(function (resolve) {
        var data = getInternal(userId);
        if (!data) {
          resolve(null);
          return;
        }
        var ts = Date.now();
        var entry = isPlainObject(record) ? shallowClone(record) : {};
        if (!entry.recordId) entry.recordId = generateRecordId("checkin");
        entry.type = "check_in";
        if (entry.createdAt === undefined) entry.createdAt = ts;
        data.checkInRecords.push(entry);
        resolve(shallowClone(entry));
      });
    }

    function updateEntitlementState(userId, patch) {
      return new Promise(function (resolve) {
        var data = getInternal(userId);
        if (!data) {
          resolve(null);
          return;
        }
        var safePatch = isPlainObject(patch) ? patch : {};
        Object.keys(safePatch).forEach(function (key) {
          data.entitlementState[key] = safePatch[key];
        });
        data.entitlementState.updatedAt = Date.now();
        resolve(shallowClone(data.entitlementState));
      });
    }

    function updateSyncState(userId, patch) {
      return new Promise(function (resolve) {
        var data = getInternal(userId);
        if (!data) {
          resolve(null);
          return;
        }
        var safePatch = isPlainObject(patch) ? patch : {};
        Object.keys(safePatch).forEach(function (key) {
          data.syncState[key] = safePatch[key];
        });
        data.syncState.updatedAt = Date.now();
        resolve(shallowClone(data.syncState));
      });
    }

    function exportUserData(userId) {
      return new Promise(function (resolve) {
        var data = getInternal(userId);
        resolve(data ? shallowClone(data) : null);
      });
    }

    function importUserData(userData) {
      return new Promise(function (resolve) {
        if (!isPlainObject(userData) || typeof userData.userId !== "string") {
          resolve(null);
          return;
        }
        var cloned = shallowClone(userData);
        storage.set(userData.userId, cloned);
        resolve(shallowClone(cloned));
      });
    }

    function clearUserData(userId) {
      return new Promise(function (resolve) {
        var existed = storage.delete(userId);
        resolve(existed);
      });
    }

    return {
      storeType: STORE_TYPE,
      storeName: STORE_NAME,
      createUserData: createUserData,
      getUserData: getUserData,
      saveUserData: saveUserData,
      updateProfile: updateProfile,
      addLessonRecord: addLessonRecord,
      addWeaknessRecord: addWeaknessRecord,
      addReviewRecord: addReviewRecord,
      addCheckInRecord: addCheckInRecord,
      updateEntitlementState: updateEntitlementState,
      updateSyncState: updateSyncState,
      exportUserData: exportUserData,
      importUserData: importUserData,
      clearUserData: clearUserData,
    };
  }

  var api = {
    createMockUserDataStore: createMockUserDataStore,
    STORE_TYPE: STORE_TYPE,
    STORE_NAME: STORE_NAME,
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }

  if (typeof window !== "undefined") {
    window.MockUserDataStore = api;
  }
})();
