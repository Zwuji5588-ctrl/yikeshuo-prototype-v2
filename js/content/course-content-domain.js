(function () {
  "use strict";

  /*
   * Legacy compatibility adapter.
   *
   * The authoritative course content model now lives in:
   *   js/domain/course-content/course-content-domain.js
   *
   * This file keeps older CourseContentDomain APIs available for engines and
   * verification scripts that still ask for courses/units/lessonTasks/recall
   * collections. Course IDs, lesson order, task IDs, and knowledge point links
   * are derived from the authoritative domain instead of being maintained here
   * as a second course seed.
   */

  function loadAuthoritativeDomain() {
    if (typeof require === "function") {
      try {
        return require("../domain/course-content/course-content-domain.js");
      } catch (e) {
        try {
          if (typeof process !== "undefined" && process.cwd) {
            return require(process.cwd() + "/js/domain/course-content/course-content-domain.js");
          }
        } catch (e2) {}
      }
    }
    if (typeof window !== "undefined" && window.CourseContentDomain && window.CourseContentDomain.COURSE_CONTENT_DOMAIN_VERSION) {
      return window.CourseContentDomain;
    }
    return null;
  }

  var authoritative = loadAuthoritativeDomain();
  var preA1Lessons = authoritative && typeof authoritative.getLessonsByStage === "function"
    ? authoritative.getLessonsByStage("Pre-A1")
    : [];
  var domainTasks = authoritative && Array.isArray(authoritative.domainTasks) ? authoritative.domainTasks : [];
  var knowledgePoints = authoritative && Array.isArray(authoritative.knowledgePoints) ? authoritative.knowledgePoints : [];

  function clone(value) {
    return value == null ? value : JSON.parse(JSON.stringify(value));
  }

  function indexBy(items, key) {
    var out = {};
    (items || []).forEach(function (item) {
      if (item && item[key]) out[item[key]] = item;
    });
    return out;
  }

  var DOMAIN_VERSION = "1.0.0-legacy-adapter";
  var courses = [{ courseId: "course-pre-a1", title: "Pre-A1", stageId: "Pre-A1", unitIds: ["unit-pre-a1"] }];
  var units = [{ unitId: "unit-pre-a1", courseId: "course-pre-a1", title: "Pre-A1", lessonIds: preA1Lessons.map(function (lesson) { return lesson.id || lesson.lessonId; }) }];
  var lessons = preA1Lessons.map(function (lesson) {
    return {
      lessonId: lesson.id || lesson.lessonId,
      id: lesson.id || lesson.lessonId,
      courseId: "course-pre-a1",
      unitId: "unit-pre-a1",
      stageId: lesson.stageId,
      order: lesson.order,
      title: lesson.title,
      scenarioId: lesson.scenarioId,
      objectives: lesson.objectives || [],
      knowledgePointIds: lesson.knowledgePointIds || [],
      taskIds: lesson.taskIds || [],
      metadataOnly: lesson.metadataOnly === true,
      seriesId: lesson.seriesId || "coffee-shop-a1",
      seriesOrder: lesson.order,
      coreExpressionIds: lesson.order === 1 ? ["expr_id_like"] : [],
      wordIds: lesson.order === 1 ? ["word-coffee", "word-tea", "word-iced-coffee", "word-water", "word-please"] : []
    };
  });
  var lessonTasks = domainTasks.map(function (task) {
    return {
      taskId: task.id,
      id: task.id,
      lessonId: task.lessonId,
      taskType: task.type,
      type: task.type,
      title: task.prompt || task.id,
      instruction: task.prompt || "",
      expectedAction: task.completionCondition || "primary_action",
      completionRule: task.completionCondition || "primary_action",
      evidenceRule: Object.values(task.evidenceMapping || {}).join("|") || "task_completed",
      order: task.order,
      knowledgePointIds: task.knowledgePointIds || [],
      targetText: task.targetText || "",
      suggestedPracticeType: task.suggestedPracticeType || "light_review"
    };
  });

  var words = knowledgePoints.filter(function (kp) { return kp.type === "vocabulary"; }).map(function (kp) {
    return { wordId: kp.id.replace(/^kp-/, "word-"), lessonId: kp.lessonId, text: kp.targetText, label: kp.targetText, sourceKnowledgePointId: kp.id };
  });
  var sentences = knowledgePoints.filter(function (kp) { return kp.type === "expression" || kp.type === "listening"; }).map(function (kp) {
    return { sentenceId: kp.id.replace(/^kp-/, "sent-"), lessonId: kp.lessonId, text: kp.targetText, sourceKnowledgePointId: kp.id };
  });
  var phonemeFocuses = [];
  var dialogueLines = [
    { lineId: "line-pre-a1-001-staff", lessonId: "pre-a1-001", speaker: "Staff", text: "What would you like?" },
    { lineId: "line-pre-a1-001-you", lessonId: "pre-a1-001", speaker: "You", text: "I'd like a coffee, please." }
  ];
  var practiceItems = lessonTasks.map(function (task) {
    return {
      practiceId: "practice-" + task.taskId,
      lessonId: task.lessonId,
      taskId: task.taskId,
      targetText: task.targetText,
      suggestedPracticeType: task.suggestedPracticeType,
      evidenceRule: task.evidenceRule
    };
  });
  var readingItems = [];

  var scenarios = [
    { scenarioId: "coffee_shop", seriesId: "coffee-shop-a1", title: "Coffee shop ordering", lessonIds: ["pre-a1-001"], topic: "food" },
    { scenarioId: "first-meeting", seriesId: "coffee-shop-a1", title: "First meeting", lessonIds: ["pre-a1-002"], topic: "greeting" },
    { scenarioId: "preference", seriesId: "coffee-shop-a1", title: "Preference", lessonIds: ["pre-a1-003"], topic: "food" },
    { scenarioId: "want", seriesId: "coffee-shop-a1", title: "Want", lessonIds: ["pre-a1-004"], topic: "food" }
  ];
  var scenarioSeries = [
    { seriesId: "coffee-shop-a1", scenarioId: "coffee_shop", title: "Coffee shop A1", lessonIds: ["pre-a1-001", "pre-a1-002", "pre-a1-003", "pre-a1-004"], scenarioIds: scenarios.map(function (s) { return s.scenarioId; }) }
  ];
  var expressions = [
    { expressionId: "expr_id_like", lessonId: "pre-a1-001", seriesId: "coffee-shop-a1", scenarioId: "coffee_shop", text: "I'd like a coffee, please.", patternId: "pattern-id-like-item", communicativeFunction: "polite_ordering", highValue: true },
    { expressionId: "expr_tea", lessonId: "pre-a1-001", seriesId: "coffee-shop-a1", scenarioId: "coffee_shop", text: "I'd like a tea, please.", patternId: "pattern-id-like-item", communicativeFunction: "polite_ordering", highValue: true },
    { expressionId: "expr_iced_coffee", lessonId: "pre-a1-001", seriesId: "coffee-shop-a1", scenarioId: "coffee_shop", text: "I'd like an iced coffee, please.", patternId: "pattern-id-like-item", communicativeFunction: "polite_ordering", highValue: true },
    { expressionId: "expr_water", lessonId: "pre-a1-001", seriesId: "coffee-shop-a1", scenarioId: "coffee_shop", text: "I'd like water, please.", patternId: "pattern-id-like-item", communicativeFunction: "polite_ordering", highValue: true }
  ];
  expressions = expressions.map(function (expr) {
    return Object.assign({}, expr, {
      relatedLessonIds: expr.relatedLessonIds || [expr.lessonId],
      relatedSeriesIds: expr.relatedSeriesIds || [expr.seriesId]
    });
  });
  var reviewHooks = [
    { hookId: "rh_001_id_like_reuse", reviewHookId: "rh_001_id_like_reuse", lessonId: "pre-a1-001", sourceLessonId: "pre-a1-001", targetId: "expr_id_like", targetExpressionId: "expr_id_like", targetType: "expression", suggestedPracticeType: "speaking", reason: "high_value_expression" },
    { hookId: "rh_002_with_milk_reuse", reviewHookId: "rh_002_with_milk_reuse", lessonId: "pre-a1-002", sourceLessonId: "pre-a1-002", targetId: "expr_with_milk", targetExpressionId: "expr_with_milk", targetType: "expression", suggestedPracticeType: "speaking", reason: "course_related" },
    { hookId: "rh_003_how_much_grammar", reviewHookId: "rh_003_how_much_grammar", lessonId: "pre-a1-003", sourceLessonId: "pre-a1-003", targetId: "pattern-id-like-item", targetExpressionId: "expr_id_like", targetType: "grammar_pattern", suggestedPracticeType: "substitution", reason: "course_related" },
    { hookId: "review-hook-pre-a1-001-listening", reviewHookId: "review-hook-pre-a1-001-listening", lessonId: "pre-a1-001", sourceLessonId: "pre-a1-001", targetId: "kp-pre-a1-001-listening-variants", targetExpressionId: "expr_id_like", targetType: "listening", suggestedPracticeType: "listening", reason: "course_related" }
  ];

  var RECALL_NODE_TYPES = ["expression", "word", "grammar_pattern", "scenario_skill", "communicative_function"];
  var RECALL_RELATION_TYPES = ["expression_reuse", "word_reuse", "grammar_pattern_reuse", "scenario_transfer", "communicative_function_reuse", "scenario_flow_reuse", "politeness_strategy_reuse", "grammar_transformation", "intent_transfer", "skill_reinforcement"];
  var RECALL_REASONS = ["same_pattern", "same_scenario", "near_scenario", "high_value_reuse", "weakness_reinforcement"];
  var recallNodes = [
    { nodeId: "recall-node-id-like-coffee", nodeType: "expression", targetId: "expr_id_like", label: "I'd like a coffee, please.", lessonIds: ["pre-a1-001"], seriesId: "coffee-shop-a1" },
    { nodeId: "recall-node-id-like-tea", nodeType: "expression", targetId: "expr_tea", label: "I'd like a tea, please.", lessonIds: ["pre-a1-001"], seriesId: "coffee-shop-a1" },
    { nodeId: "recall-node-id-like-iced-coffee", nodeType: "expression", targetId: "expr_iced_coffee", label: "I'd like an iced coffee, please.", lessonIds: ["pre-a1-001"], seriesId: "coffee-shop-a1" },
    { nodeId: "recall-node-with-milk", nodeType: "expression", targetId: "expr_with_milk", label: "with milk", lessonIds: ["pre-a1-002"], seriesId: "coffee-shop-a1" },
    { nodeId: "recall-node-word-coffee", nodeType: "word", targetId: "word-coffee", label: "coffee", lessonIds: ["pre-a1-001"], seriesId: "coffee-shop-a1" },
    { nodeId: "recall-node-word-iced-coffee", nodeType: "word", targetId: "word-iced-coffee", label: "iced coffee", lessonIds: ["pre-a1-001"], seriesId: "coffee-shop-a1" },
    { nodeId: "recall-node-word-water", nodeType: "word", targetId: "word-water", label: "water", lessonIds: ["pre-a1-001"], seriesId: "coffee-shop-a1" },
    { nodeId: "recall-node-word-please", nodeType: "word", targetId: "word-please", label: "please", lessonIds: ["pre-a1-001"], seriesId: "coffee-shop-a1" },
    { nodeId: "recall-node-grammar-id-like-item", nodeType: "grammar_pattern", targetId: "pattern-id-like-item", label: "I'd like {item}, please.", lessonIds: ["pre-a1-001", "pre-a1-004"], seriesId: "coffee-shop-a1" },
    { nodeId: "recall-node-skill-polite-ordering", nodeType: "scenario_skill", targetId: "polite_ordering", label: "polite ordering", lessonIds: ["pre-a1-001", "pre-a1-004"], seriesId: "coffee-shop-a1" },
    { nodeId: "recall-node-skill-customize-order", nodeType: "scenario_skill", targetId: "customize_order", label: "customize order", lessonIds: ["pre-a1-002"], seriesId: "coffee-shop-a1" }
  ];
  var recallEdges = [
    { edgeId: "recall-edge-expression-pattern", fromNodeId: "recall-node-id-like-coffee", toNodeId: "recall-node-id-like-iced-coffee", relationType: "expression_reuse", sourceLessonId: "pre-a1-001", targetLessonId: "pre-a1-004", strength: 1, reason: "same_pattern" },
    { edgeId: "recall-edge-word-coffee-iced", fromNodeId: "recall-node-word-coffee", toNodeId: "recall-node-id-like-iced-coffee", relationType: "word_reuse", sourceLessonId: "pre-a1-001", targetLessonId: "pre-a1-004", strength: 0.8, reason: "same_scenario" },
    { edgeId: "recall-edge-word-please", fromNodeId: "recall-node-word-please", toNodeId: "recall-node-skill-polite-ordering", relationType: "politeness_strategy_reuse", sourceLessonId: "pre-a1-001", targetLessonId: "pre-a1-004", strength: 0.9, reason: "high_value_reuse" },
    { edgeId: "recall-edge-grammar-reuse", fromNodeId: "recall-node-grammar-id-like-item", toNodeId: "recall-node-id-like-iced-coffee", relationType: "grammar_pattern_reuse", sourceLessonId: "pre-a1-001", targetLessonId: "pre-a1-004", strength: 1, reason: "same_pattern" },
    { edgeId: "recall-edge-scenario-transfer", fromNodeId: "recall-node-id-like-coffee", toNodeId: "recall-node-skill-polite-ordering", relationType: "scenario_transfer", sourceLessonId: "pre-a1-001", targetLessonId: "pre-a1-004", strength: 0.9, reason: "same_scenario" },
    { edgeId: "recall-edge-communicative-function", fromNodeId: "recall-node-id-like-coffee", toNodeId: "recall-node-with-milk", relationType: "communicative_function_reuse", sourceLessonId: "pre-a1-001", targetLessonId: "pre-a1-002", strength: 0.8, reason: "high_value_reuse" },
    { edgeId: "recall-edge-scenario-flow", fromNodeId: "recall-node-skill-polite-ordering", toNodeId: "recall-node-skill-customize-order", relationType: "scenario_flow_reuse", sourceLessonId: "pre-a1-001", targetLessonId: "pre-a1-002", strength: 0.8, reason: "same_scenario" },
    { edgeId: "recall-edge-grammar-transform", fromNodeId: "recall-node-grammar-id-like-item", toNodeId: "recall-node-with-milk", relationType: "grammar_transformation", sourceLessonId: "pre-a1-001", targetLessonId: "pre-a1-002", strength: 0.6, reason: "near_scenario" },
    { edgeId: "recall-edge-intent-transfer", fromNodeId: "recall-node-id-like-coffee", toNodeId: "recall-node-with-milk", relationType: "intent_transfer", sourceLessonId: "pre-a1-001", targetLessonId: "pre-a1-004", strength: 0.7, reason: "same_scenario" },
    { edgeId: "recall-edge-skill-reinforcement", fromNodeId: "recall-node-skill-polite-ordering", toNodeId: "recall-node-word-please", relationType: "skill_reinforcement", sourceLessonId: "pre-a1-002", targetLessonId: "pre-a1-004", strength: 0.8, reason: "weakness_reinforcement" }
  ];
  recallNodes = recallNodes.map(function (node) {
    var relatedLessonIds = node.relatedLessonIds || node.lessonIds || [];
    var relatedSeriesIds = node.relatedSeriesIds || (node.seriesId ? [node.seriesId] : []);
    return Object.assign({}, node, {
      cefrLevel: node.cefrLevel || "Pre-A1",
      relatedLessonIds: relatedLessonIds,
      relatedSeriesIds: relatedSeriesIds
    });
  });

  var lessonById = indexBy(lessons, "lessonId");
  var taskById = indexBy(lessonTasks, "taskId");
  var expressionById = indexBy(expressions, "expressionId");
  var scenarioSeriesById = indexBy(scenarioSeries, "seriesId");
  var scenarioById = indexBy(scenarios, "scenarioId");
  var reviewHookById = indexBy(reviewHooks, "hookId");

  function getCourse(id) { return courses.find(function (item) { return item.courseId === id; }) || null; }
  function getUnit(id) { return units.find(function (item) { return item.unitId === id; }) || null; }
  function getLesson(id) {
    var domainLesson = authoritative && authoritative.getLesson ? authoritative.getLesson(id) : null;
    var legacyLesson = lessonById[id] || null;
    if (domainLesson && legacyLesson) {
      return Object.assign({}, legacyLesson, domainLesson, {
        lessonId: legacyLesson.lessonId,
        id: domainLesson.id || legacyLesson.id,
        coreExpressionIds: domainLesson.coreExpressionIds || legacyLesson.coreExpressionIds || [],
        wordIds: domainLesson.wordIds || legacyLesson.wordIds || []
      });
    }
    return domainLesson || legacyLesson || null;
  }
  function getLessonTask(id) { return (authoritative && authoritative.getTask && authoritative.getTask(id)) || taskById[id] || null; }
  function getSentence(id) { return sentences.find(function (item) { return item.sentenceId === id; }) || null; }
  function getWord(id) { return words.find(function (item) { return item.wordId === id; }) || null; }
  function getPhonemeFocus(id) { return phonemeFocuses.find(function (item) { return item.phonemeFocusId === id; }) || null; }
  function getPracticeItem(id) { return practiceItems.find(function (item) { return item.practiceId === id; }) || null; }
  function getReadingItem(id) { return readingItems.find(function (item) { return item.readingId === id; }) || null; }
  function getScenario(id) { return scenarioById[id] || null; }
  function getScenarioSeries(id) { return scenarioSeriesById[id] || null; }
  function getExpression(id) { return expressionById[id] || null; }
  function getReviewHook(id) { return reviewHookById[id] || null; }
  function getRecallNodes(filter) {
    if (!filter) return recallNodes.slice();
    return recallNodes.filter(function (node) {
      return (!filter.lessonId || (node.lessonIds || []).indexOf(filter.lessonId) >= 0) &&
        (!filter.seriesId || node.seriesId === filter.seriesId) &&
        (!filter.targetId || node.targetId === filter.targetId);
    });
  }
  function getRecallEdges(filter) {
    if (!filter) return recallEdges.slice();
    return recallEdges.filter(function (edge) {
      return (!filter.lessonId || edge.sourceLessonId === filter.lessonId || edge.targetLessonId === filter.lessonId) &&
        (!filter.sourceLessonId || edge.sourceLessonId === filter.sourceLessonId) &&
        (!filter.targetLessonId || edge.targetLessonId === filter.targetLessonId);
    });
  }
  function getRecallLinksForLesson(lessonId) {
    return { nodes: getRecallNodes({ lessonId: lessonId }), edges: getRecallEdges({ lessonId: lessonId }) };
  }
  function getRecallLinksForExpression(expressionId) {
    var node = recallNodes.find(function (item) { return item.targetId === expressionId; });
    var edges = node ? recallEdges.filter(function (edge) { return edge.fromNodeId === node.nodeId || edge.toNodeId === node.nodeId; }) : [];
    var nodeIds = {};
    if (node) nodeIds[node.nodeId] = true;
    edges.forEach(function (edge) {
      nodeIds[edge.fromNodeId] = true;
      nodeIds[edge.toNodeId] = true;
    });
    return { nodes: recallNodes.filter(function (item) { return nodeIds[item.nodeId]; }), edges: edges };
  }
  function getRecallLinksForSeries(seriesId) {
    return { nodes: getRecallNodes({ seriesId: seriesId }), edges: recallEdges.slice() };
  }
  function getTasksByLesson(lessonId) { return lessonTasks.filter(function (task) { return task.lessonId === lessonId; }); }
  function getPracticeItemsByLesson(lessonId) { return practiceItems.filter(function (item) { return item.lessonId === lessonId; }); }
  function getLessonsByUnit(unitId) { return lessons.filter(function (lesson) { return lesson.unitId === unitId; }); }
  function getUnitsByCourse(courseId) { return units.filter(function (unit) { return unit.courseId === courseId; }); }
  function getLessonsBySeries(seriesId) {
    var series = getScenarioSeries(seriesId);
    return series ? series.lessonIds.map(getLesson).filter(Boolean) : [];
  }
  function getExpressionsBySeries(seriesId) { return expressions.filter(function (item) { return item.seriesId === seriesId; }); }
  function getReviewHooksByLesson(lessonId) { return reviewHooks.filter(function (item) { return item.lessonId === lessonId; }); }
  function validateRelations() {
    var errors = [];
    lessons.forEach(function (lesson) {
      (lesson.taskIds || []).forEach(function (taskId) {
        if (!getLessonTask(taskId)) errors.push("lesson:" + lesson.lessonId + " missing task " + taskId);
      });
    });
    lessonTasks.forEach(function (task) {
      if (!getLesson(task.lessonId)) errors.push("task:" + task.taskId + " missing lesson " + task.lessonId);
    });
    return { valid: errors.length === 0, errors: errors };
  }

  var api = Object.assign({}, authoritative || {}, {
    DOMAIN_VERSION: DOMAIN_VERSION,
    courses: courses,
    units: units,
    lessons: lessons,
    lessonTasks: lessonTasks,
    sentences: sentences,
    words: words,
    phonemeFocuses: phonemeFocuses,
    dialogueLines: dialogueLines,
    practiceItems: practiceItems,
    readingItems: readingItems,
    scenarios: scenarios,
    scenarioSeries: scenarioSeries,
    expressions: expressions,
    reviewHooks: reviewHooks,
    recallNodes: recallNodes,
    recallEdges: recallEdges,
    RECALL_NODE_TYPES: RECALL_NODE_TYPES,
    RECALL_RELATION_TYPES: RECALL_RELATION_TYPES,
    RECALL_REASONS: RECALL_REASONS,
    getCourse: getCourse,
    getUnit: getUnit,
    getLesson: getLesson,
    getLessonTask: getLessonTask,
    getSentence: getSentence,
    getWord: getWord,
    getPhonemeFocus: getPhonemeFocus,
    getPracticeItem: getPracticeItem,
    getReadingItem: getReadingItem,
    getScenario: getScenario,
    getScenarioSeries: getScenarioSeries,
    getExpression: getExpression,
    getReviewHook: getReviewHook,
    getRecallNodes: getRecallNodes,
    getRecallEdges: getRecallEdges,
    getRecallLinksForLesson: getRecallLinksForLesson,
    getRecallLinksForExpression: getRecallLinksForExpression,
    getRecallLinksForSeries: getRecallLinksForSeries,
    getTasksByLesson: getTasksByLesson,
    getPracticeItemsByLesson: getPracticeItemsByLesson,
    getLessonsByUnit: getLessonsByUnit,
    getUnitsByCourse: getUnitsByCourse,
    getLessonsBySeries: getLessonsBySeries,
    getExpressionsBySeries: getExpressionsBySeries,
    getReviewHooksByLesson: getReviewHooksByLesson,
    validateRelations: validateRelations,
    legacyAdapter: true
  });

  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (typeof window !== "undefined") window.CourseContentDomain = api;
})();
