(function () {
  "use strict";

  function loadPreA1ContentBuilder(root) {
    if (root && root.PreA1CourseContent && typeof root.PreA1CourseContent.buildContent === "function") {
      return root.PreA1CourseContent;
    }
    if (typeof require === "function") {
      try {
        return require("./pre-a1-content.js");
      } catch (e) {
        return null;
      }
    }
    return null;
  }

  function clone(value) {
    return value == null ? value : JSON.parse(JSON.stringify(value));
  }

  function createDomain(content, legacyApi) {
    var model = content || { schemaVersion: 1, stages: [], units: [], lessons: [], knowledgePoints: [], tasks: [] };
    var stages = Array.isArray(model.stages) ? model.stages : [];
    var units = Array.isArray(model.units) ? model.units : [];
    var lessons = Array.isArray(model.lessons) ? model.lessons : [];
    var knowledgePoints = Array.isArray(model.knowledgePoints) ? model.knowledgePoints : [];
    var tasks = Array.isArray(model.tasks) ? model.tasks : [];
    var VALID_HINT_POLICIES = ["none", "single", "progressive"];

    function findById(items, id) {
      if (!id) return null;
      return items.find(function (item) { return item && (item.id === id || item.lessonId === id || item.taskId === id); }) || null;
    }

    function findRoundTask(taskId) {
      if (!taskId) return null;
      for (var i = 0; i < tasks.length; i += 1) {
        var rounds = Array.isArray(tasks[i].rounds) ? tasks[i].rounds : [];
        for (var r = 0; r < rounds.length; r += 1) {
          if (rounds[r].id === taskId) {
            return { parent: tasks[i], round: rounds[r] };
          }
        }
      }
      return null;
    }

    function getSchemaVersion() {
      return model.schemaVersion;
    }

    function getStage(stageId) {
      return clone(findById(stages, stageId));
    }

    function getLessonsByStage(stageId) {
      var stage = findById(stages, stageId);
      if (!stage) return [];
      return (stage.lessonIds || []).map(function (lessonId) {
        return findById(lessons, lessonId);
      }).filter(Boolean).map(clone);
    }

    function findUnitById(unitId) {
      if (!unitId) return null;
      return units.find(function (u) { return u && (u.unitId === unitId || u.id === unitId); }) || null;
    }

    function getUnit(unitId) {
      var unit = findUnitById(unitId);
      return unit ? clone(unit) : null;
    }

    function getUnitByLesson(lessonId) {
      var lesson = findById(lessons, lessonId);
      if (!lesson || !lesson.unitId) return null;
      return getUnit(lesson.unitId);
    }

    function getLesson(lessonId) {
      var lesson = findById(lessons, lessonId);
      if (lesson) return clone(lesson);
      if (legacyApi && typeof legacyApi.getLesson === "function") return legacyApi.getLesson(lessonId);
      return null;
    }

    function getTask(taskId) {
      var task = findById(tasks, taskId);
      if (task) return clone(task);
      var roundTask = findRoundTask(taskId);
      if (roundTask) return clone(roundTask.round);
      if (legacyApi && typeof legacyApi.getLessonTask === "function") return legacyApi.getLessonTask(taskId);
      return null;
    }

    function getTasksByLesson(lessonId) {
      var lesson = findById(lessons, lessonId);
      if (lesson) {
        return (lesson.taskIds || []).map(function (taskId) {
          return findById(tasks, taskId);
        }).filter(Boolean).map(clone);
      }
      if (legacyApi && typeof legacyApi.getTasksByLesson === "function") return legacyApi.getTasksByLesson(lessonId);
      return [];
    }

    function getKnowledgePoint(knowledgePointId) {
      return clone(findById(knowledgePoints, knowledgePointId));
    }

    function getKnowledgePointsByLesson(lessonId) {
      return knowledgePoints.filter(function (kp) { return kp.lessonId === lessonId; }).map(clone);
    }

    function resolveTaskContext(taskId) {
      var task = findById(tasks, taskId);
      var roundTask = null;
      if (!task) {
        roundTask = findRoundTask(taskId);
        task = roundTask ? roundTask.round : null;
      }
      if (!task) return null;
      var lesson = findById(lessons, task.lessonId);
      var kpIds = task.knowledgePointIds || [];
      var kps = kpIds.map(function (kpId) { return findById(knowledgePoints, kpId); }).filter(Boolean);
      return {
        lesson: clone(lesson),
        task: clone(task),
        parentTask: roundTask ? clone(roundTask.parent) : null,
        knowledgePoints: clone(kps)
      };
    }

    function resolveEvidenceContext(input) {
      var lessonId = input && input.lessonId;
      var taskId = input && input.taskId;
      var context = resolveTaskContext(taskId);
      if (!context && lessonId && taskId) {
        var lessonTasks = getTasksByLesson(lessonId);
        var matched = lessonTasks.find(function (task) { return task.id === taskId || task.taskId === taskId; });
        if (matched) context = resolveTaskContext(matched.id);
      }
      if (!context || !context.task) return null;
      var task = context.task;
      var lesson = context.lesson || findById(lessons, lessonId);
      return {
        stageId: lesson ? lesson.stageId : null,
        lessonId: lesson ? (lesson.id || lesson.lessonId) : lessonId,
        taskId: task.id || task.taskId,
        knowledgePointIds: task.knowledgePointIds || [],
        targetText: task.targetText || null,
        taskType: task.type || task.taskType || null,
        suggestedPracticeType: task.suggestedPracticeType || null
      };
    }

    function validateHintPolicyOverride(task) {
      var errors = [];
      if (!task || !task.hintPolicyOverride) return { ok: true, valid: true, errors: errors };
      if (VALID_HINT_POLICIES.indexOf(task.hintPolicyOverride) < 0) {
        errors.push("task " + (task.id || task.taskId || "unknown") + " has invalid hintPolicyOverride");
      }
      if (task.hintPolicyOverride === "none" && (task.hintText || task.hints || task.hintLevels)) {
        errors.push("task " + (task.id || task.taskId || "unknown") + " cannot define hint content when hintPolicyOverride is none");
      }
      return { ok: errors.length === 0, valid: errors.length === 0, errors: errors };
    }

    function validateLessonShortTitle(lesson) {
      var errors = [];
      if (!lesson || lesson.shortTitle == null) return { ok: true, valid: true, errors: errors };
      if (typeof lesson.shortTitle !== "string") {
        errors.push("lesson " + (lesson.id || lesson.lessonId || "unknown") + " shortTitle must be a string");
        return { ok: false, valid: false, errors: errors };
      }
      var trimmed = lesson.shortTitle.trim();
      if (!trimmed) errors.push("lesson " + (lesson.id || lesson.lessonId || "unknown") + " shortTitle cannot be blank");
      if (trimmed.length > 8) errors.push("lesson " + (lesson.id || lesson.lessonId || "unknown") + " shortTitle should be 8 characters or fewer");
      if (/[:：]/.test(trimmed)) errors.push("lesson " + (lesson.id || lesson.lessonId || "unknown") + " shortTitle cannot contain a colon prefix");
      if (/第\s*\d+\s*课|咖啡店\s*\d+/i.test(trimmed)) errors.push("lesson " + (lesson.id || lesson.lessonId || "unknown") + " shortTitle cannot contain management sequence text");
      return { ok: errors.length === 0, valid: errors.length === 0, errors: errors };
    }

    function validateLessonShortDescription(lesson) {
      var errors = [];
      if (!lesson || lesson.shortDescription == null) return { ok: true, valid: true, errors: errors };
      var lessonId = lesson.id || lesson.lessonId || "unknown";
      if (typeof lesson.shortDescription !== "string") {
        errors.push("lesson " + lessonId + " shortDescription must be a string");
        return { ok: false, valid: false, errors: errors };
      }
      var trimmed = lesson.shortDescription.trim();
      if (!trimmed) errors.push("lesson " + lessonId + " shortDescription cannot be blank");
      if (/[\r\n]/.test(trimmed)) errors.push("lesson " + lessonId + " shortDescription cannot contain line breaks");
      if (Array.from(trimmed).length > 8) errors.push("lesson " + lessonId + " shortDescription should be 8 visible characters or fewer");
      if (/[。。，，,:：；;！!？?]/.test(trimmed)) errors.push("lesson " + lessonId + " shortDescription cannot contain punctuation");
      if (/第\s*\d+\s*课|咖啡店\s*\d+/i.test(trimmed)) errors.push("lesson " + lessonId + " shortDescription cannot contain management sequence text");
      if (/建立稳定节奏|提升核心能力|掌握核心能力/.test(trimmed)) errors.push("lesson " + lessonId + " shortDescription must be a concrete learning outcome");
      return { ok: errors.length === 0, valid: errors.length === 0, errors: errors };
    }

    function getAllLessonIds() {
      return lessons.map(function (lesson) { return lesson.id || lesson.lessonId; });
    }

    /* ── 阶段挑战节点用户可见标题的唯一来源 ──
     * 内部 stageId 保持原值（Pre-A1、A1 等），仅控制学习路径节点的用户可见标题。
     * 不影响其他页面的正式等级名称显示。
     * 当前已有阶段：Pre-A1。其他 stageId 走 fallback。 */
    var STAGE_CHALLENGE_PATH_TITLE_BY_STAGE = {
      "Pre-A1": "A1挑战"
    };

    function getStageChallengePathTitle(stageId) {
      var key = typeof stageId === "string" && stageId ? stageId : "Pre-A1";
      return STAGE_CHALLENGE_PATH_TITLE_BY_STAGE[key] || (key + "挑战");
    }

    function getGlobalLearningPath() {
      var path = [];
      var stageOrder = ["Pre-A1", "A1", "A2", "B1", "B2"];

      stageOrder.forEach(function (stageId) {
        var stage = findById(stages, stageId);
        if (!stage) {
          path.push({ type: "stage_placeholder", stageId: stageId, title: stageId + " 阶段", planned: true });
          path.push({ type: "stage_challenge", stageId: stageId, title: getStageChallengePathTitle(stageId), planned: true });
          return;
        }

        var stageLessons = (stage.lessonIds || []).map(function (lessonId) {
          return findById(lessons, lessonId);
        }).filter(Boolean);

        stageLessons.sort(function (a, b) {
          return (a.order || 0) - (b.order || 0);
        });

        stageLessons.forEach(function (lesson) {
          path.push({
            type: "lesson",
            stageId: stageId,
            lessonId: lesson.id || lesson.lessonId,
            title: lesson.scene?.title || lesson.title || lesson.lessonId,
            planned: !!lesson.metadataOnly
          });
        });

        path.push({
          type: "stage_challenge",
          stageId: stageId,
          title: getStageChallengePathTitle(stageId),
          planned: false
        });
      });

      return path;
    }

    function getLearningPathWindow(currentLessonId, stageStatus) {
      var path = getGlobalLearningPath();
      if (!path.length) return null;

      var currentIndex = -1;
      var isChallengeState = stageStatus && ["challenge_ready", "challenge_in_progress", "challenge_passed", "advanced"].includes(stageStatus.status);

      if (isChallengeState) {
        var challengeStageId = stageStatus.stageId || "Pre-A1";
        currentIndex = path.findIndex(function (node) {
          return node.type === "stage_challenge" && node.stageId === challengeStageId;
        });
      }

      if (currentIndex < 0 && currentLessonId) {
        currentIndex = path.findIndex(function (node) {
          return node.type === "lesson" && (node.lessonId === currentLessonId);
        });
      }

      if (currentIndex < 0) currentIndex = 0;

      var windowSize = 4;
      var startIndex = currentIndex > 0 ? currentIndex - 1 : currentIndex;
      var availableFromStart = path.length - startIndex;

      if (availableFromStart < windowSize && startIndex > 0) {
        startIndex = Math.max(0, path.length - windowSize);
      }

      var windowNodes = path.slice(startIndex, startIndex + windowSize);

      var currentNodeIndex = windowNodes.findIndex(function (node) {
        if (isChallengeState && stageStatus) {
          return node.type === "stage_challenge" && node.stageId === (stageStatus.stageId || "Pre-A1");
        }
        if (currentLessonId) {
          return node.type === "lesson" && node.lessonId === currentLessonId;
        }
        return false;
      });

      if (currentNodeIndex < 0) {
        if (isChallengeState && stageStatus) {
          currentNodeIndex = windowNodes.findIndex(function (node) {
            return node.type === "stage_challenge";
          });
        }
        if (currentNodeIndex < 0 && !isChallengeState) {
          currentNodeIndex = Math.min(currentIndex - startIndex, windowNodes.length - 1);
        }
        if (currentNodeIndex < 0) currentNodeIndex = 0;
      }

      return {
        nodes: windowNodes.map(function (node, idx) {
          return {
            type: node.type,
            stageId: node.stageId,
            lessonId: node.lessonId || null,
            title: node.title,
            planned: !!node.planned,
            isCurrent: idx === currentNodeIndex,
            orderInWindow: idx + 1
          };
        }),
        currentNodeIndex: currentNodeIndex,
        windowStartIndex: startIndex,
        totalPathLength: path.length
      };
    }

    function validateContent() {
      var errors = [];
      var stageIds = new Set();
      var unitIds = new Set();
      var lessonIds = new Set();
      var taskIds = new Set();
      var kpIds = new Set();

      if (!Number.isInteger(model.schemaVersion) || model.schemaVersion < 1) errors.push("schemaVersion must be a positive integer");
      stages.forEach(function (stage) {
        if (stageIds.has(stage.id)) errors.push("duplicate stage id " + stage.id);
        stageIds.add(stage.id);
      });
      units.forEach(function (unit) {
        var uid = unit.unitId || unit.id;
        if (unitIds.has(uid)) errors.push("duplicate unit id " + uid);
        unitIds.add(uid);
        if (unit.stageId && !stageIds.has(unit.stageId)) errors.push("unit " + uid + " references missing stage " + unit.stageId);
      });
      lessons.forEach(function (lesson) {
        var id = lesson.id || lesson.lessonId;
        if (lessonIds.has(id)) errors.push("duplicate lesson id " + id);
        lessonIds.add(id);
        if (!stageIds.has(lesson.stageId)) errors.push("lesson " + id + " references missing stage " + lesson.stageId);
        if (lesson.unitId && !unitIds.has(lesson.unitId)) errors.push("lesson " + id + " references missing unit " + lesson.unitId);
        var shortTitleValidation = validateLessonShortTitle(lesson);
        if (!shortTitleValidation.ok) errors.push.apply(errors, shortTitleValidation.errors);
        var shortDescriptionValidation = validateLessonShortDescription(lesson);
        if (!shortDescriptionValidation.ok) errors.push.apply(errors, shortDescriptionValidation.errors);
      });
      tasks.forEach(function (task) {
        if (taskIds.has(task.id)) errors.push("duplicate task id " + task.id);
        taskIds.add(task.id);
        if (!lessonIds.has(task.lessonId)) errors.push("task " + task.id + " references missing lesson " + task.lessonId);
        var hintPolicyValidation = validateHintPolicyOverride(task);
        if (!hintPolicyValidation.ok) errors.push.apply(errors, hintPolicyValidation.errors);
        (task.knowledgePointIds || []).forEach(function (kpId) {
          if (!kpIds.has(kpId) && !knowledgePoints.some(function (kp) { return kp.id === kpId; })) errors.push("task " + task.id + " references missing knowledge point " + kpId);
        });
      });
      knowledgePoints.forEach(function (kp) {
        if (kpIds.has(kp.id)) errors.push("duplicate knowledge point id " + kp.id);
        kpIds.add(kp.id);
        if (!lessonIds.has(kp.lessonId)) errors.push("knowledge point " + kp.id + " references missing lesson " + kp.lessonId);
      });
      stages.forEach(function (stage) {
        (stage.lessonIds || []).forEach(function (lessonId) {
          if (!lessonIds.has(lessonId)) errors.push("stage " + stage.id + " references missing lesson " + lessonId);
        });
      });
      units.forEach(function (unit) {
        var uid = unit.unitId || unit.id;
        (unit.lessonIds || []).forEach(function (lessonId) {
          if (!lessonIds.has(lessonId)) errors.push("unit " + uid + " references missing lesson " + lessonId);
        });
      });
      lessons.forEach(function (lesson) {
        (lesson.taskIds || []).forEach(function (taskId) {
          if (!taskIds.has(taskId)) errors.push("lesson " + lesson.id + " references missing task " + taskId);
        });
        (lesson.knowledgePointIds || []).forEach(function (kpId) {
          if (!kpIds.has(kpId)) errors.push("lesson " + lesson.id + " references missing knowledge point " + kpId);
        });
      });

      return {
        ok: errors.length === 0,
        valid: errors.length === 0,
        errors: errors,
        counts: {
          stages: stages.length,
          units: units.length,
          lessons: lessons.length,
          tasks: tasks.length,
          knowledgePoints: knowledgePoints.length
        }
      };
    }

    var api = Object.assign({}, legacyApi || {}, {
      COURSE_CONTENT_DOMAIN_VERSION: "1.0.0",
      schemaVersion: model.schemaVersion,
      stages: stages,
      domainUnits: units,
      domainLessons: lessons,
      knowledgePoints: knowledgePoints,
      domainTasks: tasks,
      getSchemaVersion: getSchemaVersion,
      getStage: getStage,
      getLessonsByStage: getLessonsByStage,
      getUnit: getUnit,
      getUnitByLesson: getUnitByLesson,
      getLesson: getLesson,
      getTask: getTask,
      getTasksByLesson: getTasksByLesson,
      validateLessonShortTitle: validateLessonShortTitle,
      validateLessonShortDescription: validateLessonShortDescription,
      getKnowledgePoint: getKnowledgePoint,
      getKnowledgePointsByLesson: getKnowledgePointsByLesson,
      resolveTaskContext: resolveTaskContext,
      resolveEvidenceContext: resolveEvidenceContext,
      validateHintPolicyOverride: validateHintPolicyOverride,
      getAllLessonIds: getAllLessonIds,
      getStageChallengePathTitle: getStageChallengePathTitle,
      getGlobalLearningPath: getGlobalLearningPath,
      getLearningPathWindow: getLearningPathWindow,
      validateContent: validateContent
    });

    return api;
  }

  var root = typeof window !== "undefined" ? window : (typeof globalThis !== "undefined" ? globalThis : null);
  var legacyApi = root && root.CourseContentDomain ? root.CourseContentDomain : null;
  var preA1 = loadPreA1ContentBuilder(root);
  var content = preA1 && typeof preA1.buildContent === "function" ? preA1.buildContent() : null;
  var api = createDomain(content, legacyApi);

  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (root) root.CourseContentDomain = api;
})();
