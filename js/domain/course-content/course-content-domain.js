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
    var model = content || { schemaVersion: 1, stages: [], lessons: [], knowledgePoints: [], tasks: [] };
    var stages = Array.isArray(model.stages) ? model.stages : [];
    var lessons = Array.isArray(model.lessons) ? model.lessons : [];
    var knowledgePoints = Array.isArray(model.knowledgePoints) ? model.knowledgePoints : [];
    var tasks = Array.isArray(model.tasks) ? model.tasks : [];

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

    function getAllLessonIds() {
      return lessons.map(function (lesson) { return lesson.id || lesson.lessonId; });
    }

    function validateContent() {
      var errors = [];
      var stageIds = new Set();
      var lessonIds = new Set();
      var taskIds = new Set();
      var kpIds = new Set();

      if (!Number.isInteger(model.schemaVersion) || model.schemaVersion < 1) errors.push("schemaVersion must be a positive integer");
      stages.forEach(function (stage) {
        if (stageIds.has(stage.id)) errors.push("duplicate stage id " + stage.id);
        stageIds.add(stage.id);
      });
      lessons.forEach(function (lesson) {
        var id = lesson.id || lesson.lessonId;
        if (lessonIds.has(id)) errors.push("duplicate lesson id " + id);
        lessonIds.add(id);
        if (!stageIds.has(lesson.stageId)) errors.push("lesson " + id + " references missing stage " + lesson.stageId);
      });
      tasks.forEach(function (task) {
        if (taskIds.has(task.id)) errors.push("duplicate task id " + task.id);
        taskIds.add(task.id);
        if (!lessonIds.has(task.lessonId)) errors.push("task " + task.id + " references missing lesson " + task.lessonId);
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
      domainLessons: lessons,
      knowledgePoints: knowledgePoints,
      domainTasks: tasks,
      getSchemaVersion: getSchemaVersion,
      getStage: getStage,
      getLessonsByStage: getLessonsByStage,
      getLesson: getLesson,
      getTask: getTask,
      getTasksByLesson: getTasksByLesson,
      getKnowledgePoint: getKnowledgePoint,
      getKnowledgePointsByLesson: getKnowledgePointsByLesson,
      resolveTaskContext: resolveTaskContext,
      resolveEvidenceContext: resolveEvidenceContext,
      getAllLessonIds: getAllLessonIds,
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
