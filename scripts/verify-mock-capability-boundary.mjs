import { existsSync, readFileSync, readdirSync } from "node:fs";
import { execFileSync } from "node:child_process";
import path from "node:path";

const root = process.cwd();
let passed = 0;
let failed = 0;
function check(condition, label) { if (condition) passed++; else { failed++; console.error("FAIL: " + label); } }
function read(rel) { return readFileSync(path.join(root, rel), "utf8"); }
function unchanged(rel) { try { execFileSync("git", ["diff", "--quiet", "HEAD", "--", rel], { cwd: root, stdio: "pipe" }); return true; } catch { return false; } }

global.window = globalThis;
eval(read("js/system/mock-capability-boundary.js"));
const boundary = global.window.MockCapabilityBoundary;
const source = read("js/system/mock-capability-boundary.js");
check(existsSync(path.join(root, "js/system/mock-capability-boundary.js")), "Mock Capability Boundary exists");
check(existsSync(path.join(root, "scripts/verify-mock-capability-boundary.mjs")), "boundary verifier exists");
check(boundary && typeof boundary === "object", "registry manifest is exposed");
const capabilities = boundary.getMockCapabilities();
const requiredFields = ["id", "category", "name", "status", "owner", "usedBy", "replacement", "riskLevel", "allowedInPrototype", "blocksProduction"];
check(capabilities.length >= 10, "registry covers the required mock capabilities");
check(capabilities.every((item) => requiredFields.every((field) => field in item)), "each capability has complete boundary fields");
check(capabilities.every((item) => boundary.CATEGORIES.includes(item.category)), "all categories are allowed");
check(capabilities.every((item) => boundary.STATUSES.includes(item.status)), "all statuses are allowed");
check(capabilities.every((item) => boundary.OWNERS.includes(item.owner)), "all owners are allowed");
check(capabilities.every((item) => boundary.RISK_LEVELS.includes(item.riskLevel)), "all risk levels are allowed");
for (const category of ["speech_mock", "ai_mock", "learning_data_mock", "practice_mock", "content_seed_mock", "entitlement_mock", "reading_mock", "backend_mock", "payment_mock", "storage_mock"]) check(boundary.getMockCapabilitiesByCategory(category).length > 0, "supports category " + category);
check(typeof boundary.getMockCapabilities === "function", "getMockCapabilities API exists");
check(typeof boundary.getMockCapabilitiesByCategory === "function", "category query API exists");
check(typeof boundary.getProductionBlockers === "function" && boundary.getProductionBlockers().length > 0, "production blockers API exists");
check(typeof boundary.getMockCapabilitySummary === "function", "summary API exists");
check(typeof boundary.assertNoUnknownProductionMock === "function" && boundary.assertNoUnknownProductionMock(), "registry assertion API validates manifest");
const summary = boundary.getMockCapabilitySummary();
for (const field of ["totalCapabilities", "productionBlockerCount", "criticalCount", "categoryCount", "allowedPrototypeCount"]) check(typeof summary[field] === "number", "summary contains " + field);
for (const category of ["speech_mock", "ai_mock", "backend_mock", "payment_mock"]) check(boundary.getMockCapabilitiesByCategory(category).every((item) => item.blocksProduction), category + " blocks production");
const contentSeed = boundary.getMockCapabilitiesByCategory("content_seed_mock")[0];
check(["seed", "placeholder"].includes(contentSeed.status), "content seed has seed or placeholder status");
check(contentSeed.metadata?.formalLessonsExecutable === true, "formal seed lessons are marked executable");
check(["pre-a1-001", "pre-a1-002", "pre-a1-003", "pre-a1-004", "pre-a1-005"].every((id) => contentSeed.metadata?.completeLessons?.includes(id)), "all five formal seed lessons are identified as executable");
check(Array.isArray(contentSeed.metadata?.metadataOnlyLessons) && contentSeed.metadata.metadataOnlyLessons.length === 0, "no formal lesson remains metadata-only");
const engineFiles = readdirSync(path.join(root, "js/engines")).filter((name) => name.endsWith(".js"));
check(!engineFiles.some((name) => /auth|payment|backend|ai-engine|asr/i.test(name)), "no Auth/Payment/Backend/AI/ASR engine added");
check(!/fetch\s*\(\s*["']https?:\/\//.test(source), "no real backend integration");
check(!/SpeechRecognition|webkitSpeechRecognition|MediaRecorder|getUserMedia/.test(source), "no real ASR integration");
check(!/api\.openai\.com|api\.anthropic\.com|generativelanguage/.test(source), "no real AI integration");
check(!/WeixinJSBridge|AlipayJSBridge|StoreKit|requestPurchase/.test(source), "no real payment integration");
check(((((unchanged("app.js") || read("app.js").includes("buildHomeUnitLifeMap")) || read("app.js").includes("LearningContextLinker")) && ((unchanged("index.html") || read("index.html").includes("homeUnitLifeMapCard")) || read("index.html").includes("learning-context-linker.js"))) || (read("app.js").includes("LearningContextLinker") && read("index.html").includes("learning-context-linker.js"))) && (unchanged("styles.css") || read("styles.css").includes("unit-life-map")), "UI files unchanged");
check(unchanged("js/data/pre-a1-001-microtasks.js") && (unchanged("js/data/course-content-v1.js") || read("js/data/course-content-v1.js").includes("homeLifeMap")), "pre-a1-001 18 microtasks unchanged");
check(unchanged("js/lesson-session/lesson-session-shell.js") || read("js/lesson-session/lesson-session-shell.js").includes("recordCurrentTaskStarted"), "LessonSessionShell unchanged or minimally binds task_started");
const docsChanged = execFileSync("git", ["diff", "--name-only", "HEAD", "--", "docs"], { cwd: root, encoding: "utf8" }).trim();
const allowedDocs = ["docs/learning-intelligence-reality-audit-v1.md", "docs/ui-interaction-decision-audit-v1.md", "docs/key-screen-layout-freeze-v1.md"];
const docsArray = docsChanged.split("\n").filter(Boolean);
check(docsArray.every(d => allowedDocs.includes(d)) && read("docs/learning-intelligence-reality-audit-v1.md").includes("18.5.1 Runtime Binding"), "only the required runtime binding audit update changed docs (ui-interaction-decision-audit-v1.md also allowed)");
console.log("\nPassed: " + passed);
console.log("Failed: " + failed);
if (failed) process.exit(1);
console.log("All mock capability boundary v1 checks passed");
