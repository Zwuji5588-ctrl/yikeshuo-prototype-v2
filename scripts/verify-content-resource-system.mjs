import { createRequire } from "module";
import { readFileSync } from "fs";
import { execSync } from "child_process";

const require = createRequire(import.meta.url);

const SCHEMA_PATH = "../js/resources/resource-schema.js";
const MANIFEST_PATH = "../js/resources/resource-manifest-v1.js";
const REGISTRY_PATH = "../js/resources/mock-resource-registry.js";
const SERVICE_PATH = "../js/resources/resource-service.js";

let passed = 0;
let failed = 0;

function check(name, condition, detail) {
  if (condition) {
    console.log("[PASS] " + name);
    passed++;
  } else {
    console.log("[FAIL] " + name + (detail ? " -> " + detail : ""));
    failed++;
  }
}

async function run() {
  // 1-4. Loads
  const schema = require("./" + SCHEMA_PATH);
  const manifest = require("./" + MANIFEST_PATH);
  const registryMod = require("./" + REGISTRY_PATH);
  const serviceMod = require("./" + SERVICE_PATH);

  check("1. resource-schema.js loads", !!schema);
  check("2. resource-manifest-v1.js loads", !!manifest);
  check("3. mock-resource-registry.js loads", !!registryMod && typeof registryMod.createMockResourceRegistry === "function");
  check("4. resource-service.js loads", !!serviceMod && typeof serviceMod.createResourceService === "function");

  // 5-8. Constants
  check("5. RESOURCE_SYSTEM_VERSION exists", !!schema.RESOURCE_SYSTEM_VERSION);
  check("6. RESOURCE_TYPES contains 9 types", Array.isArray(schema.RESOURCE_TYPES) && schema.RESOURCE_TYPES.length === 9);
  check(
    "7. RESOURCE_STATUS contains placeholder / ready / missing / deprecated",
    ["placeholder", "ready", "missing", "deprecated"].every((s) => schema.RESOURCE_STATUS.indexOf(s) !== -1)
  );
  check(
    "8. RESOURCE_STORAGE_TYPES contains local_placeholder / local_asset / oss_placeholder / cdn_placeholder",
    ["local_placeholder", "local_asset", "oss_placeholder", "cdn_placeholder"].every((s) => schema.RESOURCE_STORAGE_TYPES.indexOf(s) !== -1)
  );

  // 9. createResourceId
  const rid = schema.createResourceId("standard_audio", "pre_a1_005_thank_you");
  check("9. createResourceId generates stable id", rid === "res_standard_audio_pre_a1_005_thank_you", "got " + rid);

  // 10-13. Manifest
  check("10. resourceManifestV1 has version", !!manifest.version);
  check("11. resourceManifestV1.resources is array", Array.isArray(manifest.resources));
  check("12. resources count <= 20", manifest.resources.length <= 20, "count=" + manifest.resources.length);
  check("13. validateResourceManifest(resourceManifestV1).valid === true", schema.validateResourceManifest(manifest).valid === true);

  // 14-19. Manifest type coverage
  const types = manifest.resources.map((r) => r.type);
  check(
    "14. manifest contains course_audio or standard_audio",
    types.indexOf("course_audio") !== -1 || types.indexOf("standard_audio") !== -1
  );
  check("15. manifest contains parrot_illustration", types.indexOf("parrot_illustration") !== -1);
  check("16. manifest contains badge_image", types.indexOf("badge_image") !== -1);
  check("17. manifest contains scene_image", types.indexOf("scene_image") !== -1);
  check("18. manifest contains reading_article", types.indexOf("reading_article") !== -1);
  check("19. manifest contains word_data", types.indexOf("word_data") !== -1);

  // Registry
  const registry = registryMod.createMockResourceRegistry(manifest);
  check("20. createMockResourceRegistry creates registry", registry.registryType === "mock_resource_registry");

  const firstResource = manifest.resources[0];
  const byId = await registry.getResourceById(firstResource.resourceId);
  check("21. registry.getResourceById returns resource", !!byId && byId.resourceId === firstResource.resourceId);

  const byType = await registry.getResourcesByType("parrot_illustration");
  check("22. registry.getResourcesByType returns parrot illustrations", byType.length >= 3 && byType.every((r) => r.type === "parrot_illustration"));

  const byTag = await registry.getResourcesByTag("pre-a1");
  check("23. registry.getResourcesByTag returns tagged resources", byTag.length > 0 && byTag.every((r) => r.tags.indexOf("pre-a1") !== -1));

  const byLesson = await registry.getResourcesByLessonId("pre-a1-005");
  check("24. registry.getResourcesByLessonId returns lesson resources", byLesson.length >= 2);

  const byChunk = await registry.getResourcesByChunkId("chunk_thank_you");
  check("25. registry.getResourcesByChunkId returns chunk resources", byChunk.length >= 2);

  const searched = await registry.searchResources({ type: "badge_image" });
  check("26. registry.searchResources returns badge images", searched.length >= 2);

  const regResult = await registry.registerResource({
    resourceId: "res_icon_test_extra",
    type: "icon",
    key: "test_extra",
    title: "Test Extra Icon",
    description: "Test",
    path: "assets/icons/test-extra.png",
    storageType: "local_placeholder",
    status: "placeholder",
    tags: ["test"],
  });
  check("27. registry.registerResource registers resource", !!regResult.registered);

  const updResult = await registry.updateResource("res_icon_test_extra", { title: "Updated Title" });
  check("28. registry.updateResource updates resource", !!updResult.updated && updResult.resource.title === "Updated Title");

  const allList = await registry.listAllResources();
  check("29. registry.listAllResources lists resources", allList.length >= manifest.resources.length);

  const regValidation = await registry.validateRegistry();
  check("30. registry.validateRegistry passes", regValidation.valid === true);

  // Service
  const service = serviceMod.createResourceService(registry);
  check("31. createResourceService wraps registry", !!service);

  const info = await service.getRegistryInfo();
  check("32. service.getRegistryInfo returns registry info", info.registryType === "mock_resource_registry");

  const sRes = await service.getResource(firstResource.resourceId);
  check("33. service.getResource returns resource", !!sRes);

  const sType = await service.getByType("icon");
  check("34. service.getByType returns icons", sType.length >= 2);

  const sLesson = await service.getByLesson("pre-a1-005");
  check("35. service.getByLesson returns lesson resources", sLesson.length >= 2);

  const sAudio = await service.getStandardAudioForLesson("pre-a1-005");
  check("36. service.getStandardAudioForLesson returns standard audio", !!sAudio && sAudio.type === "standard_audio");

  const sParrot = await service.getParrotIllustration("parrot_cheer");
  check("37. service.getParrotIllustration returns parrot illustration", !!sParrot && sParrot.type === "parrot_illustration");

  const sBadge = await service.getBadgeResource("streak_7");
  check("38. service.getBadgeResource returns badge", !!sBadge && sBadge.type === "badge_image");

  const sScene = await service.getSceneImageForLesson("pre-a1-005");
  check("39. service.getSceneImageForLesson returns scene image", !!sScene && sScene.type === "scene_image");

  // No DOM / localStorage / fs / network / API keys
  function scanFiles(filePaths, patterns, label) {
    for (const f of filePaths) {
      let src = "";
      try {
        src = readFileSync(f, "utf8");
      } catch (e) {
        check(label + " (read " + f + ")", false, "cannot read");
        return;
      }
      for (const p of patterns) {
        const found = new RegExp(p).test(src);
        check(label + " - " + f + " no /" + p + "/", !found, found ? "matched" : "");
      }
    }
  }

  const resourceFiles = [
    "js/resources/resource-schema.js",
    "js/resources/resource-manifest-v1.js",
    "js/resources/mock-resource-registry.js",
    "js/resources/resource-service.js",
  ];

  // Allow only window.XXX export pattern; reject document, localStorage, sessionStorage, IndexedDB
  scanFiles(resourceFiles, ["document\\.", "localStorage", "sessionStorage", "indexedDB"], "40. No DOM / localStorage / IndexedDB");

  scanFiles(resourceFiles, ["fetch\\(", "XMLHttpRequest", "WebSocket", "new WebSocket", "http://", "https://"], "41. No network requests / API URL");

  scanFiles(resourceFiles, ["api[_-]?key", "apiKey", "secret", "token"], "42. No API keys");

  scanFiles(resourceFiles, ["require\\(['\"]fs['\"]", "readFileSync", "writeFileSync", "existsSync", "readdirSync"], "43. No filesystem access in resource files");

  // 44. ResourceService not registered in app.js (app.js unchanged)
  let appSrc = "";
  try {
    appSrc = readFileSync("app.js", "utf8");
  } catch (e) {
    appSrc = "";
  }
  check("44. app.js does not import ResourceService", appSrc.indexOf("ResourceService") === -1 && appSrc.indexOf("resource-service") === -1);

  // Cross-system: other verifications still pass
  function runScript(script) {
    try {
      execSync("node " + script, { stdio: "pipe", cwd: process.cwd() });
      return true;
    } catch (e) {
      return false;
    }
  }

  check("45. verify-user-data-system.mjs still passes (User Data not modified)", runScript("scripts/verify-user-data-system.mjs"));
  check("46. verify-speech-capability-adapter.mjs still passes (Speech not modified)", runScript("scripts/verify-speech-capability-adapter.mjs"));
  check("47. verify-seven-step-lesson-runner.mjs still passes (Runner not modified)", runScript("scripts/verify-seven-step-lesson-runner.mjs"));
  check("48. verify-course-content-system.mjs still passes (Course Content not modified)", runScript("scripts/verify-course-content-system.mjs"));
  check("49. verify-learning-engines.mjs still passes (Engines / LearningState not modified)", runScript("scripts/verify-learning-engines.mjs"));

  // 50. Registry does not mutate input manifest
  const manifestCopy = JSON.parse(JSON.stringify(manifest));
  registryMod.createMockResourceRegistry(manifest);
  const manifestUnchanged = JSON.stringify(manifest) === JSON.stringify(manifestCopy);
  check("50. createMockResourceRegistry does not mutate input manifest", manifestUnchanged);

  // 51. Service methods return Promises
  check(
    "51. service methods return Promises",
    service.getResource(firstResource.resourceId) instanceof Promise &&
      service.listAll() instanceof Promise
  );

  console.log("");
  console.log("Passed: " + passed + ", Failed: " + failed);
  if (failed === 0) {
    console.log("All content resource system checks passed");
    process.exit(0);
  } else {
    process.exit(1);
  }
}

run().catch((e) => {
  console.error("Verify script error:", e);
  process.exit(1);
});
