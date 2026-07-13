import { createRequire } from "module";
import { readFileSync } from "fs";
import { execSync } from "child_process";
import { fileURLToPath } from "url";
import { dirname, join } from "path";

const require = createRequire(import.meta.url);
const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const schema = require("../js/speech/speech-capability-schema.js");
const mockProviderModule = require("../js/speech/mock-speech-provider.js");
const serviceModule = require("../js/speech/speech-capability-service.js");
const xunfeiModule = require("../js/speech/xunfei-speech-adapter-placeholder.js");

let passed = 0;
let failed = 0;
const checks = [];

function check(name, condition, detail) {
  if (condition) {
    passed += 1;
    checks.push("[PASS] " + name);
  } else {
    failed += 1;
    checks.push("[FAIL] " + name + (detail ? " -> " + detail : ""));
  }
}

function readSource(rel) {
  return readFileSync(join(__dirname, "..", rel), "utf-8");
}

function scanForbidden(source, patterns, allowedWindowExports) {
  const hits = [];
  for (const pattern of patterns) {
    const re = new RegExp(pattern, "g");
    const matches = source.match(re);
    if (matches) {
      hits.push(pattern + " x" + matches.length);
    }
  }
  const windowMatches = source.match(/window\./g) || [];
  if (windowMatches.length > allowedWindowExports) {
    hits.push("window. references x" + windowMatches.length + " (allowed " + allowedWindowExports + ")");
  }
  return hits;
}

// 1-4. Modules load
check(
  "1. speech-capability-schema.js loads",
  schema !== null && typeof schema === "object",
  "schema is " + typeof schema
);
check(
  "2. mock-speech-provider.js loads",
  mockProviderModule !== null && typeof mockProviderModule === "object",
  "mockProviderModule is " + typeof mockProviderModule
);
check(
  "3. speech-capability-service.js loads",
  serviceModule !== null && typeof serviceModule === "object",
  "serviceModule is " + typeof serviceModule
);
check(
  "4. xunfei-speech-adapter-placeholder.js loads",
  xunfeiModule !== null && typeof xunfeiModule === "object",
  "xunfeiModule is " + typeof xunfeiModule
);

// 5. SPEECH_CAPABILITY_VERSION
check(
  "5. SPEECH_CAPABILITY_VERSION exists",
  typeof schema.SPEECH_CAPABILITY_VERSION === "string" && schema.SPEECH_CAPABILITY_VERSION.length > 0,
  "got " + schema.SPEECH_CAPABILITY_VERSION
);

// 6. SPEECH_TASK_TYPES has 6 task types
const expectedTaskTypes = [
  "standard_audio_playback",
  "recording",
  "asr_recognition",
  "pronunciation_assessment",
  "phoneme_feedback",
  "recording_playback",
];
check(
  "6. SPEECH_TASK_TYPES contains 6 task types",
  Array.isArray(schema.SPEECH_TASK_TYPES) &&
    schema.SPEECH_TASK_TYPES.length === 6 &&
    expectedTaskTypes.every((t) => schema.SPEECH_TASK_TYPES.indexOf(t) >= 0),
  "got " + JSON.stringify(schema.SPEECH_TASK_TYPES)
);

// 7. SPEECH_PROVIDER_TYPES contains mock and xunfei_placeholder
check(
  "7. SPEECH_PROVIDER_TYPES contains mock and xunfei_placeholder",
  Array.isArray(schema.SPEECH_PROVIDER_TYPES) &&
    schema.SPEECH_PROVIDER_TYPES.indexOf("mock") >= 0 &&
    schema.SPEECH_PROVIDER_TYPES.indexOf("xunfei_placeholder") >= 0,
  "got " + JSON.stringify(schema.SPEECH_PROVIDER_TYPES)
);

// Build mock provider for subsequent tests
const mockProvider = mockProviderModule.createMockSpeechProvider({});

// 8. validateSpeechAssessmentResult valid for mock assessment
const mockAssessment = await mockProvider.assessPronunciation({
  targetText: "Thank you",
  locale: "en-US",
});
const assessmentValidation = schema.validateSpeechAssessmentResult(mockAssessment);
check(
  "8. validateSpeechAssessmentResult valid for mock assessment",
  assessmentValidation.valid === true,
  "errors: " + JSON.stringify(assessmentValidation.errors)
);

// 9. validateAsrResult valid for mock ASR
const mockAsr = await mockProvider.recognizeSpeech({
  audioUrl: "mock://recordings/test",
  locale: "en-US",
  expectedText: "Thank you",
});
const asrValidation = schema.validateAsrResult(mockAsr);
check(
  "9. validateAsrResult valid for mock ASR",
  asrValidation.valid === true,
  "errors: " + JSON.stringify(asrValidation.errors)
);

// 10. validateRecordingResult valid for mock recording
const mockRecordingStart = await mockProvider.startRecording({ maxDurationMs: 3000 });
const mockRecordingStop = await mockProvider.stopRecording({ recordingId: mockRecordingStart.recordingId });
const recordingValidation = schema.validateRecordingResult(mockRecordingStop);
check(
  "10. validateRecordingResult valid for mock recording",
  recordingValidation.valid === true,
  "errors: " + JSON.stringify(recordingValidation.errors)
);

// 11. createMockSpeechProvider returns providerType mock
check(
  "11. createMockSpeechProvider returns providerType mock",
  mockProvider.providerType === "mock",
  "got " + mockProvider.providerType
);

// 12. playStandardAudio returns status played_mock
const playback = await mockProvider.playStandardAudio({ text: "Hello", locale: "en-US" });
check(
  "12. playStandardAudio returns status played_mock",
  playback.status === "played_mock" && playback.taskType === "standard_audio_playback",
  "got " + JSON.stringify(playback)
);

// 13. startRecording returns recording_started
check(
  "13. startRecording returns recording_started",
  mockRecordingStart.status === "recording_started" && typeof mockRecordingStart.recordingId === "string",
  "got " + JSON.stringify(mockRecordingStart)
);

// 14. stopRecording returns audioUrl mock://
check(
  "14. stopRecording returns audioUrl mock://",
  typeof mockRecordingStop.audioUrl === "string" && mockRecordingStop.audioUrl.indexOf("mock://") === 0,
  "got " + mockRecordingStop.audioUrl
);

// 15. recognizeSpeech returns recognizedText
check(
  "15. recognizeSpeech returns recognizedText",
  typeof mockAsr.recognizedText === "string" && mockAsr.recognizedText.length > 0,
  "got " + JSON.stringify(mockAsr)
);

// 16. assessPronunciation returns score / level / passed / phonemeFeedback
check(
  "16. assessPronunciation returns score / level / passed / phonemeFeedback",
  typeof mockAssessment.score === "number" &&
    typeof mockAssessment.level === "string" &&
    typeof mockAssessment.passed === "boolean" &&
    Array.isArray(mockAssessment.phonemeFeedback),
  "got score=" + mockAssessment.score + ", level=" + mockAssessment.level + ", passed=" + mockAssessment.passed
);

// 17. playRecording returns played_mock
const recordingPlayback = await mockProvider.playRecording({ audioUrl: "mock://recordings/test" });
check(
  "17. playRecording returns played_mock",
  recordingPlayback.status === "played_mock" && recordingPlayback.taskType === "recording_playback",
  "got " + JSON.stringify(recordingPlayback)
);

// 18. createSpeechCapabilityService wraps mock provider
const service = serviceModule.createSpeechCapabilityService(mockProvider);
check(
  "18. createSpeechCapabilityService wraps mock provider",
  service !== null && typeof service === "object" && typeof service.runMockAssessmentFlow === "function",
  "service missing methods"
);

// 19. service.getProviderInfo returns mock info
const providerInfo = service.getProviderInfo();
check(
  "19. service.getProviderInfo returns mock info",
  providerInfo.providerType === "mock" && typeof providerInfo.providerName === "string",
  "got " + JSON.stringify(providerInfo)
);

// 20. service.runMockAssessmentFlow returns completed true
const flowResult = await service.runMockAssessmentFlow({ targetText: "Thank you", locale: "en-US" });
check(
  "20. service.runMockAssessmentFlow returns completed true",
  flowResult.completed === true,
  "got completed=" + flowResult.completed
);

// 21. runMockAssessmentFlow contains playback / recordingStart / recordingStop / asr / assessment
check(
  "21. runMockAssessmentFlow contains playback / recordingStart / recordingStop / asr / assessment",
  flowResult.playback !== undefined &&
    flowResult.recordingStart !== undefined &&
    flowResult.recordingStop !== undefined &&
    flowResult.asr !== undefined &&
    flowResult.assessment !== undefined,
  "missing fields"
);

// 22. Xunfei placeholder returns providerType xunfei_placeholder
const xunfei = xunfeiModule.createXunfeiSpeechAdapterPlaceholder();
check(
  "22. Xunfei placeholder returns providerType xunfei_placeholder",
  xunfei.providerType === "xunfei_placeholder",
  "got " + xunfei.providerType
);

// 23. Xunfei placeholder methods return not_implemented
const xunfeiPlayback = await xunfei.playStandardAudio({});
const xunfeiRec = await xunfei.startRecording({});
const xunfeiRecStop = await xunfei.stopRecording({});
const xunfeiAsr = await xunfei.recognizeSpeech({});
const xunfeiAssess = await xunfei.assessPronunciation({});
const xunfeiPlayRec = await xunfei.playRecording({});
check(
  "23. Xunfei placeholder methods return not_implemented",
  xunfeiPlayback.status === "not_implemented" &&
    xunfeiRec.status === "not_implemented" &&
    xunfeiRecStop.status === "not_implemented" &&
    xunfeiAsr.status === "not_implemented" &&
    xunfeiAssess.status === "not_implemented" &&
    xunfeiPlayRec.status === "not_implemented",
  "got statuses: " + JSON.stringify([
    xunfeiPlayback.status,
    xunfeiRec.status,
    xunfeiRecStop.status,
    xunfeiAsr.status,
    xunfeiAssess.status,
    xunfeiPlayRec.status,
  ])
);

// 24-28. Code scan: no DOM / localStorage / network / microphone / real audio
const speechFiles = [
  "js/speech/speech-capability-schema.js",
  "js/speech/mock-speech-provider.js",
  "js/speech/speech-capability-service.js",
  "js/speech/xunfei-speech-adapter-placeholder.js",
];

const forbiddenPatterns = [
  "document\\.",
  "localStorage",
  "sessionStorage",
  "fetch\\(",
  "XMLHttpRequest",
  "WebSocket",
  "http://",
  "https://",
  "getUserMedia",
  "mediaDevices",
  "MediaRecorder",
  "AudioContext",
  "new Audio\\(",
  "navigator\\.",
  "console\\.",
];

// Each file uses window.Xxx = api export pattern once (or not at all for some)
const allowedWindowExports = {
  "js/speech/speech-capability-schema.js": 1,
  "js/speech/mock-speech-provider.js": 1,
  "js/speech/speech-capability-service.js": 1,
  "js/speech/xunfei-speech-adapter-placeholder.js": 1,
};

let allCodeClean = true;
const codeScanDetails = [];
for (const file of speechFiles) {
  const source = readSource(file);
  const hits = scanForbidden(source, forbiddenPatterns, allowedWindowExports[file]);
  if (hits.length > 0) {
    allCodeClean = false;
    codeScanDetails.push(file + ": " + hits.join("; "));
  }
}

check(
  "24-28. No DOM / localStorage / network / microphone / real audio in speech files",
  allCodeClean,
  codeScanDetails.join(" | ")
);

// 29. validateSpeechProvider accepts mock provider
const providerValidation = schema.validateSpeechProvider(mockProvider);
check(
  "29. validateSpeechProvider accepts mock provider",
  providerValidation.valid === true,
  "errors: " + JSON.stringify(providerValidation.errors)
);

// 30. validateSpeechProvider accepts xunfei placeholder
const xunfeiValidation = schema.validateSpeechProvider(xunfei);
check(
  "30. validateSpeechProvider accepts xunfei placeholder",
  xunfeiValidation.valid === true,
  "errors: " + JSON.stringify(xunfeiValidation.errors)
);

// 31-33. Existing verification scripts still pass
function runScript(scriptPath) {
  try {
    execSync("node " + scriptPath, { stdio: "pipe", cwd: join(__dirname, "..") });
    return true;
  } catch (e) {
    return false;
  }
}

check(
  "31. verify-seven-step-lesson-runner.mjs still passes",
  runScript("scripts/verify-seven-step-lesson-runner.mjs"),
  "script failed"
);
check(
  "32. verify-course-content-system.mjs still passes",
  runScript("scripts/verify-course-content-system.mjs"),
  "script failed"
);
check(
  "33. verify-learning-engines.mjs still passes (24 checks)",
  runScript("scripts/verify-learning-engines.mjs"),
  "script failed"
);

// 34. mock provider does not mutate input objects
const playInput34 = { text: "Hello", locale: "en-US" };
const playInput34Before = JSON.stringify(playInput34);
await mockProvider.playStandardAudio(playInput34);
const recInput34 = { maxDurationMs: 3000 };
const recInput34Before = JSON.stringify(recInput34);
await mockProvider.startRecording(recInput34);
const assessInput34 = { targetText: "Thank you", locale: "en-US" };
const assessInput34Before = JSON.stringify(assessInput34);
await mockProvider.assessPronunciation(assessInput34);
check(
  "34. mock provider does not mutate input objects",
  JSON.stringify(playInput34) === playInput34Before &&
    JSON.stringify(recInput34) === recInput34Before &&
    JSON.stringify(assessInput34) === assessInput34Before,
  "input mutated"
);

// 35. runMockAssessmentFlow does not mutate input
const flowInput35 = { targetText: "Thank you", locale: "en-US" };
const flowInput35Before = JSON.stringify(flowInput35);
await service.runMockAssessmentFlow(flowInput35);
check(
  "35. runMockAssessmentFlow does not mutate input",
  JSON.stringify(flowInput35) === flowInput35Before,
  "input mutated"
);

// 36. Xunfei placeholder source has no network / API URL / keys
const xunfeiSource = readSource("js/speech/xunfei-speech-adapter-placeholder.js");
const xunfeiNetPatterns = [
  "fetch\\(",
  "XMLHttpRequest",
  "WebSocket",
  "http://",
  "https://",
  "api\\.xunfei",
  "appId",
  "apiKey",
  "apiSecret",
];
const xunfeiNetHits = [];
for (const p of xunfeiNetPatterns) {
  if (new RegExp(p).test(xunfeiSource)) xunfeiNetHits.push(p);
}
check(
  "36. Xunfei placeholder has no network requests / API URL / keys",
  xunfeiNetHits.length === 0,
  "hits: " + xunfeiNetHits.join(", ")
);

// 37. speech-capability-service source has no DOM / localStorage / microphone APIs
const serviceSource = readSource("js/speech/speech-capability-service.js");
const serviceForbidden = [
  "document\\.",
  "localStorage",
  "sessionStorage",
  "getUserMedia",
  "mediaDevices",
  "MediaRecorder",
  "AudioContext",
  "navigator\\.",
];
const serviceHits = [];
for (const p of serviceForbidden) {
  if (new RegExp(p).test(serviceSource)) serviceHits.push(p);
}
check(
  "37. speech-capability-service has no DOM / localStorage / microphone APIs",
  serviceHits.length === 0,
  "hits: " + serviceHits.join(", ")
);

// 38. all mock provider methods return Promise
check(
  "38. all mock provider methods return Promise",
  mockProvider.playStandardAudio({}) instanceof Promise &&
    mockProvider.startRecording({}) instanceof Promise &&
    mockProvider.stopRecording({}) instanceof Promise &&
    mockProvider.recognizeSpeech({}) instanceof Promise &&
    mockProvider.assessPronunciation({}) instanceof Promise &&
    mockProvider.playRecording({}) instanceof Promise,
  "some method does not return Promise"
);

// 39. mock assessment score is between 0 and 1
check(
  "39. mock assessment score is between 0 and 1",
  typeof mockAssessment.score === "number" &&
    mockAssessment.score >= 0 &&
    mockAssessment.score <= 1,
  "got score=" + mockAssessment.score
);

// 40. mock assessment phonemeFeedback is an array
check(
  "40. mock assessment phonemeFeedback is an array",
  Array.isArray(mockAssessment.phonemeFeedback),
  "got " + typeof mockAssessment.phonemeFeedback
);

// 41. mock assessment suggestions is an array
check(
  "41. mock assessment suggestions is an array",
  Array.isArray(mockAssessment.suggestions),
  "got " + typeof mockAssessment.suggestions
);

// 42. runMockAssessmentFlow assessment passes validateSpeechAssessmentResult
const flowAssessmentValidation = schema.validateSpeechAssessmentResult(flowResult.assessment);
check(
  "42. runMockAssessmentFlow assessment passes validateSpeechAssessmentResult",
  flowAssessmentValidation.valid === true,
  "errors: " + JSON.stringify(flowAssessmentValidation.errors)
);

console.log(checks.join("\n"));
console.log("");
console.log("Passed: " + passed + ", Failed: " + failed);

if (failed > 0) {
  console.error("Speech capability adapter verification FAILED");
  process.exit(1);
} else {
  console.log("All speech capability adapter checks passed");
  process.exit(0);
}
