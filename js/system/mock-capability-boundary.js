(function () {
  "use strict";

  const CATEGORIES = Object.freeze([
    "speech_mock", "ai_mock", "learning_data_mock", "practice_mock", "content_seed_mock",
    "entitlement_mock", "reading_mock", "backend_mock", "payment_mock", "storage_mock"
  ]);
  const STATUSES = Object.freeze(["mock", "seed", "placeholder", "local_only", "future_integration_required"]);
  const OWNERS = Object.freeze(["client", "backend", "asr_provider", "ai_provider", "payment_provider", "content_team"]);
  const RISK_LEVELS = Object.freeze(["low", "medium", "high", "critical"]);
  const CAPABILITIES = Object.freeze([
    { id: "lesson-speech-recording", category: "speech_mock", name: "Lesson speech recording and pronunciation feedback", status: "mock", owner: "asr_provider", usedBy: ["LessonSessionShell"], replacement: "real_asr", riskLevel: "critical", allowedInPrototype: true, blocksProduction: true },
    { id: "browser-speech-playback", category: "speech_mock", name: "Local lesson speech playback", status: "local_only", owner: "client", usedBy: ["LessonSessionShell"], replacement: "real_tts", riskLevel: "high", allowedInPrototype: true, blocksProduction: true },
    { id: "learning-advice", category: "ai_mock", name: "AI learning advice and explanations", status: "placeholder", owner: "ai_provider", usedBy: ["home", "reading"], replacement: "real_ai_provider", riskLevel: "critical", allowedInPrototype: true, blocksProduction: true },
    { id: "local-learning-summary", category: "learning_data_mock", name: "Local progress, streak, XP and growth summary", status: "local_only", owner: "backend", usedBy: ["home", "profile"], replacement: "real_backend_api", riskLevel: "high", allowedInPrototype: true, blocksProduction: true },
    { id: "practice-resource-candidates", category: "practice_mock", name: "Local practice recommendation resource pool", status: "local_only", owner: "client", usedBy: ["PracticeEngine"], replacement: "real_backend_api", riskLevel: "medium", allowedInPrototype: true, blocksProduction: false },
    { id: "course-content-seed", category: "content_seed_mock", name: "Small Course Content Domain seed", status: "seed", owner: "content_team", usedBy: ["CourseContentDomain"], replacement: "real_content_cms", riskLevel: "high", allowedInPrototype: true, blocksProduction: true, metadata: { completeLessons: ["pre-a1-001", "pre-a1-002", "pre-a1-003", "pre-a1-004", "pre-a1-005"], metadataOnlyLessons: [], formalLessonsExecutable: true } },
    { id: "membership-entitlements", category: "entitlement_mock", name: "Local membership and entitlement state", status: "placeholder", owner: "backend", usedBy: ["profile", "EntitlementService"], replacement: "production_config", riskLevel: "critical", allowedInPrototype: true, blocksProduction: true },
    { id: "reading-content-seed", category: "reading_mock", name: "Reading articles, levels and dictionary explanation seed", status: "seed", owner: "content_team", usedBy: ["reading"], replacement: "real_content_cms", riskLevel: "high", allowedInPrototype: true, blocksProduction: true },
    { id: "account-and-sync", category: "backend_mock", name: "Account, sync, API and database boundary", status: "future_integration_required", owner: "backend", usedBy: ["app-runtime"], replacement: "real_auth", riskLevel: "critical", allowedInPrototype: true, blocksProduction: true, notes: "No production account, synchronization, API or database is connected." },
    { id: "membership-payment", category: "payment_mock", name: "Membership payment placeholder", status: "placeholder", owner: "payment_provider", usedBy: ["PaymentAdapterPlaceholder"], replacement: "real_payment", riskLevel: "critical", allowedInPrototype: true, blocksProduction: true, notes: "No WeChat Pay, Alipay or Apple IAP integration is connected." },
    { id: "local-storage-adapter", category: "storage_mock", name: "Browser local persistence boundary", status: "local_only", owner: "client", usedBy: ["LearningState", "persistence"], replacement: "flutter_local_storage", riskLevel: "high", allowedInPrototype: true, blocksProduction: true }
  ].map((item) => Object.freeze({ ...item, usedBy: Object.freeze([...item.usedBy]), metadata: item.metadata ? Object.freeze({ ...item.metadata }) : undefined })));

  function cloneCapability(item) { return { ...item, usedBy: [...item.usedBy], metadata: item.metadata ? { ...item.metadata } : undefined }; }
  function getMockCapabilities() { return CAPABILITIES.map(cloneCapability); }
  function getMockCapabilitiesByCategory(category) {
    if (!CATEGORIES.includes(category)) return [];
    return CAPABILITIES.filter((item) => item.category === category).map(cloneCapability);
  }
  function getProductionBlockers() { return CAPABILITIES.filter((item) => item.blocksProduction).map(cloneCapability); }
  function getMockCapabilitySummary() {
    return {
      totalCapabilities: CAPABILITIES.length,
      productionBlockerCount: CAPABILITIES.filter((item) => item.blocksProduction).length,
      criticalCount: CAPABILITIES.filter((item) => item.riskLevel === "critical").length,
      categoryCount: new Set(CAPABILITIES.map((item) => item.category)).size,
      allowedPrototypeCount: CAPABILITIES.filter((item) => item.allowedInPrototype).length
    };
  }
  function assertNoUnknownProductionMock(capabilities = CAPABILITIES) {
    const ids = new Set();
    for (const item of capabilities) {
      if (!item || !item.id || ids.has(item.id) || !CATEGORIES.includes(item.category) || !STATUSES.includes(item.status) || !OWNERS.includes(item.owner) || !RISK_LEVELS.includes(item.riskLevel) || !Array.isArray(item.usedBy) || !item.replacement || typeof item.allowedInPrototype !== "boolean" || typeof item.blocksProduction !== "boolean") {
        throw new Error("Unknown or invalid production mock capability: " + (item?.id || "missing-id"));
      }
      ids.add(item.id);
    }
    return true;
  }
  const api = Object.freeze({ CATEGORIES, STATUSES, OWNERS, RISK_LEVELS, getMockCapabilities, getMockCapabilitiesByCategory, getProductionBlockers, getMockCapabilitySummary, assertNoUnknownProductionMock });
  if (typeof window !== "undefined") window.MockCapabilityBoundary = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})();
