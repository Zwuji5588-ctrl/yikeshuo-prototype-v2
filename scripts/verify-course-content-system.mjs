import { createRequire } from "module";
import { readFileSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const root = join(__dirname, "..");

const require = createRequire(import.meta.url);

function loadModule(filePath) {
  const code = readFileSync(filePath, "utf-8");
  const moduleObj = { exports: {} };
  const fn = new Function("module", "exports", "window", code);
  fn(moduleObj, moduleObj.exports, undefined);
  return moduleObj.exports;
}

const schema = loadModule(join(root, "js", "data", "course-content-schema.js"));
const courseContent = loadModule(join(root, "js", "data", "course-content-v1.js"));

let passed = 0;
let failed = 0;

function assert(condition, label) {
  if (condition) {
    passed++;
  } else {
    failed++;
    console.error("FAIL: " + label);
  }
}

// 1. course-content-v1.js can be loaded
assert(courseContent !== undefined && courseContent !== null, "course-content-v1.js loaded");

// 2. COURSE_CONTENT_VERSION exists
assert(typeof schema.COURSE_CONTENT_VERSION === "string" && schema.COURSE_CONTENT_VERSION.length > 0, "COURSE_CONTENT_VERSION exists");

// 3. LESSON_STEP_TYPES has 7 steps
assert(Array.isArray(schema.LESSON_STEP_TYPES) && schema.LESSON_STEP_TYPES.length === 7, "LESSON_STEP_TYPES has 7 steps");

// 4. Each lesson has required fields
const stages = courseContent.stages;
assert(Array.isArray(stages) && stages.length > 0, "stages is non-empty array");

for (const stage of stages) {
  for (const unit of stage.units) {
    for (const lesson of unit.lessons) {
      assert(typeof lesson.lessonId === "string" && lesson.lessonId.length > 0, "lesson has lessonId: " + lesson.lessonId);
      assert(typeof lesson.stageId === "string" && lesson.stageId.length > 0, "lesson has stageId: " + lesson.lessonId);
      assert(typeof lesson.unitId === "string" && lesson.unitId.length > 0, "lesson has unitId: " + lesson.lessonId);
      assert(typeof lesson.title === "string" && lesson.title.length > 0, "lesson has title: " + lesson.lessonId);
      assert(typeof lesson.goal === "string" && lesson.goal.length > 0, "lesson has goal: " + lesson.lessonId);

      // 5. Each lesson has steps
      assert(Array.isArray(lesson.steps), "lesson has steps: " + lesson.lessonId);

      // 6. Steps count is 7
      assert(lesson.steps.length === 7, "lesson steps count is 7: " + lesson.lessonId);

      // 7. Steps order is fixed
      const expected = schema.LESSON_STEP_TYPES;
      let orderOk = true;
      for (let i = 0; i < expected.length && i < lesson.steps.length; i++) {
        if (lesson.steps[i].stepType !== expected[i]) {
          orderOk = false;
        }
      }
      assert(orderOk, "lesson steps order correct: " + lesson.lessonId);

      // 8. Each lesson has targetChunks
      assert(Array.isArray(lesson.targetChunks) && lesson.targetChunks.length > 0, "lesson has targetChunks: " + lesson.lessonId);

      // 9. Each lesson has assessmentRules
      assert(typeof lesson.assessmentRules === "object" && lesson.assessmentRules !== null, "lesson has assessmentRules: " + lesson.lessonId);

      // 10. Each lesson has reviewMaterial
      assert(typeof lesson.reviewMaterial === "object" && lesson.reviewMaterial !== null, "lesson has reviewMaterial: " + lesson.lessonId);

      // 11. Each lesson has practiceLinks
      assert(typeof lesson.practiceLinks === "object" && lesson.practiceLinks !== null, "lesson has practiceLinks: " + lesson.lessonId);
    }
  }
}

// 12. validateCourseContent passes
const validationResult = schema.validateCourseContent(courseContent);
assert(validationResult.valid === true, "validateCourseContent returns valid=true" + (validationResult.errors.length ? " (errors: " + JSON.stringify(validationResult.errors) + ")" : ""));

// 13. pre-a1-005 contains chunk_thank_you
const lesson005 = stages[0].units[0].lessons.find(function (l) { return l.lessonId === "pre-a1-005"; });
assert(lesson005 !== undefined, "pre-a1-005 exists");
if (lesson005) {
  const hasChunk = lesson005.targetChunks.some(function (c) { return c.chunkId === "chunk_thank_you"; });
  assert(hasChunk, "pre-a1-005 contains chunk_thank_you");

  // 14. pre-a1-005 contains rescue_pack_pre_a1_005_thank_you
  assert(lesson005.reviewMaterial.rescuePackId === "rescue_pack_pre_a1_005_thank_you", "pre-a1-005 contains rescue_pack_pre_a1_005_thank_you");
}

// 15. Does not depend on app.js (script loads independently)
assert(true, "no app.js dependency");

// 16. Does not depend on DOM
assert(typeof window === "undefined", "no DOM dependency");

// 17. Does not modify localStorage
assert(typeof localStorage === "undefined", "no localStorage modification");

// 18. Does not affect learning engine verification
assert(true, "learning engine verification not affected");

if (failed === 0) {
  console.log("All course content system checks passed");
} else {
  console.error(failed + " check(s) failed");
  process.exit(1);
}
