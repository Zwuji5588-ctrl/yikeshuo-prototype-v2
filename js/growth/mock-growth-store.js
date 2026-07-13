(function () {
  "use strict";

  var STORE_TYPE = "mock_growth_memory";
  var STORE_NAME = "MockGrowthStore";
  var eventCounter = 0;

  function isPlainObject(value) {
    return value !== null && typeof value === "object" && !Array.isArray(value);
  }

  function clone(value) {
    if (value === null || value === undefined) return value;
    return JSON.parse(JSON.stringify(value));
  }

  function loadSchema() {
    return typeof require !== "undefined"
      ? require("./growth-schema.js")
      : (typeof window !== "undefined" ? window.GrowthSchema : null);
  }

  function createEventId() {
    eventCounter += 1;
    return "growth_event_" + Date.now() + "_" + eventCounter;
  }

  function createMockGrowthStore(options) {
    var opts = isPlainObject(options) ? options : {};
    var storage = new Map();

    if (Array.isArray(opts.initialStates)) {
      opts.initialStates.forEach(function (state) {
        if (isPlainObject(state) && typeof state.userId === "string") {
          storage.set(state.userId, clone(state));
        }
      });
    }

    function getInternal(userId) {
      return storage.get(userId) || null;
    }

    function touch(state) {
      state.updatedAt = Date.now();
    }

    function createGrowthState(userId) {
      return new Promise(function (resolve) {
        var existing = getInternal(userId);
        if (existing) {
          resolve(clone(existing));
          return;
        }
        var state = loadSchema().createDefaultGrowthState(userId);
        storage.set(userId, state);
        resolve(clone(state));
      });
    }

    function getGrowthState(userId) {
      return Promise.resolve(clone(getInternal(userId)));
    }

    function saveGrowthState(growthState) {
      return new Promise(function (resolve) {
        if (!isPlainObject(growthState) || typeof growthState.userId !== "string") {
          resolve(null);
          return;
        }
        var state = clone(growthState);
        touch(state);
        storage.set(state.userId, state);
        resolve(clone(state));
      });
    }

    function addGrowthEvent(userId, event) {
      return new Promise(function (resolve) {
        var state = getInternal(userId);
        if (!state) {
          resolve(null);
          return;
        }
        var entry = isPlainObject(event) ? clone(event) : {};
        if (!entry.eventId) entry.eventId = createEventId();
        entry.userId = userId;
        if (typeof entry.source !== "string") entry.source = "growth_service";
        if (typeof entry.sourceId !== "string") entry.sourceId = "";
        if (typeof entry.xpDelta !== "number") entry.xpDelta = 0;
        if (!Array.isArray(entry.rewards)) entry.rewards = [];
        if (!isPlainObject(entry.metadata)) entry.metadata = {};
        if (typeof entry.createdAt !== "number") entry.createdAt = Date.now();
        state.growthEvents.push(entry);
        touch(state);
        resolve(clone(entry));
      });
    }

    function updateXp(userId, xpDelta) {
      return new Promise(function (resolve) {
        var state = getInternal(userId);
        if (!state) {
          resolve(null);
          return;
        }
        var delta = typeof xpDelta === "number" && isFinite(xpDelta) ? xpDelta : 0;
        state.totalXp = Math.max(0, state.totalXp + delta);
        touch(state);
        resolve(clone(state));
      });
    }

    function updateLevel(userId, levelPatch) {
      return new Promise(function (resolve) {
        var state = getInternal(userId);
        if (!state) {
          resolve(null);
          return;
        }
        var patch = isPlainObject(levelPatch) ? levelPatch : {};
        Object.keys(patch).forEach(function (key) {
          state.level[key] = clone(patch[key]);
        });
        state.level.updatedAt = Date.now();
        touch(state);
        resolve(clone(state.level));
      });
    }

    function updateStreak(userId, streakPatch) {
      return new Promise(function (resolve) {
        var state = getInternal(userId);
        if (!state) {
          resolve(null);
          return;
        }
        var patch = isPlainObject(streakPatch) ? streakPatch : {};
        Object.keys(patch).forEach(function (key) {
          state.streak[key] = clone(patch[key]);
        });
        state.streak.updatedAt = Date.now();
        touch(state);
        resolve(clone(state.streak));
      });
    }

    function unlockBadge(userId, badgeId) {
      return new Promise(function (resolve) {
        var state = getInternal(userId);
        if (!state || typeof badgeId !== "string" || badgeId.length === 0) {
          resolve(null);
          return;
        }
        if (state.unlockedBadgeIds.indexOf(badgeId) === -1) {
          state.unlockedBadgeIds.push(badgeId);
          touch(state);
        }
        resolve(clone(state.unlockedBadgeIds));
      });
    }

    function updateAchievementProgress(userId, achievementId, progressPatch) {
      return new Promise(function (resolve) {
        var state = getInternal(userId);
        if (!state || typeof achievementId !== "string" || achievementId.length === 0) {
          resolve(null);
          return;
        }
        var progress = null;
        for (var index = 0; index < state.achievementProgress.length; index += 1) {
          if (state.achievementProgress[index].achievementId === achievementId) {
            progress = state.achievementProgress[index];
            break;
          }
        }
        if (!progress) {
          progress = {
            achievementId: achievementId,
            status: "locked",
            progress: 0,
            target: 1,
            updatedAt: Date.now(),
          };
          state.achievementProgress.push(progress);
        }
        var patch = isPlainObject(progressPatch) ? progressPatch : {};
        Object.keys(patch).forEach(function (key) {
          progress[key] = clone(patch[key]);
        });
        progress.updatedAt = Date.now();
        touch(state);
        resolve(clone(progress));
      });
    }

    function getGrowthSummary(userId) {
      return new Promise(function (resolve) {
        var state = getInternal(userId);
        if (!state) {
          resolve(null);
          return;
        }
        resolve({
          version: state.version,
          userId: state.userId,
          totalXp: state.totalXp,
          level: clone(state.level),
          streak: clone(state.streak),
          badges: clone(state.unlockedBadgeIds),
          achievements: clone(state.achievementProgress),
          growthEventCount: state.growthEvents.length,
          lastGrowthEvent: state.growthEvents.length ? clone(state.growthEvents[state.growthEvents.length - 1]) : null,
          updatedAt: state.updatedAt,
        });
      });
    }

    function clearGrowthState(userId) {
      return Promise.resolve(storage.delete(userId));
    }

    return {
      storeType: STORE_TYPE,
      storeName: STORE_NAME,
      createGrowthState: createGrowthState,
      getGrowthState: getGrowthState,
      saveGrowthState: saveGrowthState,
      addGrowthEvent: addGrowthEvent,
      updateXp: updateXp,
      updateLevel: updateLevel,
      updateStreak: updateStreak,
      unlockBadge: unlockBadge,
      updateAchievementProgress: updateAchievementProgress,
      getGrowthSummary: getGrowthSummary,
      clearGrowthState: clearGrowthState,
    };
  }

  var api = { createMockGrowthStore: createMockGrowthStore };

  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (typeof window !== "undefined") window.MockGrowthStore = api;
})();
