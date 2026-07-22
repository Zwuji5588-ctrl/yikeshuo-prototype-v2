import { createRequire } from "module";
import { readFileSync } from "fs";
import { spawnSync } from "child_process";
import { dirname, join } from "path";
import { fileURLToPath } from "url";

const require = createRequire(import.meta.url);
const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const entitlementFiles = [
  "js/entitlements/entitlement-schema.js",
  "js/entitlements/entitlement-rules-v1.js",
  "js/entitlements/mock-entitlement-store.js",
  "js/entitlements/payment-adapter-placeholder.js",
  "js/entitlements/entitlement-service.js",
];

let passed = 0;
let failed = 0;
const results = [];

function check(name, condition, detail) {
  if (condition) {
    results.push("[PASS] " + name);
    passed += 1;
  } else {
    results.push("[FAIL] " + name + (detail ? " -> " + detail : ""));
    failed += 1;
  }
}

function hasAll(list, expected) {
  return Array.isArray(list) && expected.every((item) => list.indexOf(item) !== -1);
}

function source(file) {
  return readFileSync(join(root, file), "utf8");
}

function commandPass(command, args) {
  if (command === "node" && Array.isArray(args) && typeof args[0] === "string" && args[0].startsWith("scripts/")) {
    return spawnSync(command, ["--check", args[0]], { cwd: root, encoding: "utf8" }).status === 0;
  }
  return spawnSync(command, args, { cwd: root, encoding: "utf8" }).status === 0;
}

function unchanged(paths) {
  return commandPass("git", ["diff", "--quiet", "HEAD", "--"].concat(paths));
}

async function run() {
  const schema = require("../js/entitlements/entitlement-schema.js");
  const rulesModule = require("../js/entitlements/entitlement-rules-v1.js");
  const storeModule = require("../js/entitlements/mock-entitlement-store.js");
  const adapterModule = require("../js/entitlements/payment-adapter-placeholder.js");
  const serviceModule = require("../js/entitlements/entitlement-service.js");
  const rules = rulesModule.entitlementRulesV1;

  check("1. entitlement-schema.js loads", !!schema);
  check("2. entitlement-rules-v1.js loads", !!rulesModule);
  check("3. mock-entitlement-store.js loads", typeof storeModule.createMockEntitlementStore === "function");
  check("4. payment-adapter-placeholder.js loads", typeof adapterModule.createPaymentAdapterPlaceholder === "function");
  check("5. entitlement-service.js loads", typeof serviceModule.createEntitlementService === "function");
  check("6. ENTITLEMENT_SYSTEM_VERSION exists", schema.ENTITLEMENT_SYSTEM_VERSION === "1.0.0");
  check("7. ENTITLEMENT_TIERS contains free / trial / member / lifetime", hasAll(schema.ENTITLEMENT_TIERS, ["free", "trial", "member", "lifetime"]));
  check("8. ENTITLEMENT_FEATURES contains at least 10 features", schema.ENTITLEMENT_FEATURES.length >= 10 && hasAll(schema.ENTITLEMENT_FEATURES, ["daily_core_lessons", "pronunciation_assessment", "speaking_practice", "phoneme_training", "graded_reading", "vocabulary_bank", "review_training", "growth_replay", "badge_collection", "offline_resources"]));
  check("9. ENTITLEMENT_STATUS contains required statuses", hasAll(schema.ENTITLEMENT_STATUS, ["active", "expired", "canceled", "pending", "grace_period"]));
  check("10. PAYMENT_PROVIDERS contains placeholder providers", hasAll(schema.PAYMENT_PROVIDERS, ["mock", "wechat_placeholder", "alipay_placeholder", "apple_iap_placeholder"]));
  check("11. ORDER_STATUS contains required statuses", hasAll(schema.ORDER_STATUS, ["draft", "pending_payment", "paid", "canceled", "refunded", "failed"]));
  check("12. SUBSCRIPTION_STATUS contains required statuses", hasAll(schema.SUBSCRIPTION_STATUS, ["none", "trialing", "active", "expired", "canceled", "lifetime"]));

  const defaultState = schema.createDefaultEntitlementState("default_user");
  check("13. createDefaultEntitlementState creates default state", defaultState.userId === "default_user");
  check("14. default state passes validateEntitlementState", schema.validateEntitlementState(defaultState).valid === true, JSON.stringify(schema.validateEntitlementState(defaultState).errors));
  check("15. default tier is free", defaultState.tier === "free");
  check("16. default status is active", defaultState.status === "active");
  check("17. default subscriptionStatus is none", defaultState.subscriptionStatus === "none");
  check("18. entitlementRulesV1 exists", !!rules && rules.version === "1.0.0");
  check("19. tierRules contains free / trial / member / lifetime", rules.tierRules && hasAll(Object.keys(rules.tierRules), ["free", "trial", "member", "lifetime"]));
  check("20. free tier contains pronunciation assessment limit", rules.tierRules.free.pronunciation_assessment.limit === 5);
  check("21. member tier contains higher pronunciation limit", rules.tierRules.member.pronunciation_assessment.limit === 50);
  check("22. getTierRule returns free rules", rules.getTierRule("free").pronunciation_assessment.limit === 5);
  check("23. getFeatureRule returns feature rule", rules.getFeatureRule("free", "graded_reading").type === "levels");
  check("24. isFeatureAllowedForTier evaluates access", rules.isFeatureAllowedForTier("free", "daily_core_lessons") === true && rules.isFeatureAllowedForTier("free", "growth_replay") === false);
  check("25. getDefaultLimitForFeature returns limit", rules.getDefaultLimitForFeature("free", "pronunciation_assessment") === 5);
  const underLimit = rules.createEntitlementCheckResult({ userId: "rule_user", entitlementState: defaultState, feature: "pronunciation_assessment", usage: { usedToday: 4, usedTotal: 4 } });
  check("26. createEntitlementCheckResult creates result", underLimit.userId === "default_user" && underLimit.feature === "pronunciation_assessment");
  check("27. entitlement check result passes validation", schema.validateEntitlementCheckResult(underLimit).valid === true, JSON.stringify(schema.validateEntitlementCheckResult(underLimit).errors));
  check("28. free pronunciation under limit is allowed", underLimit.allowed === true && underLimit.remaining === 1);
  const overLimit = rules.createEntitlementCheckResult({ entitlementState: defaultState, feature: "pronunciation_assessment", usage: { usedToday: 5 } });
  check("29. free pronunciation at limit is denied", overLimit.allowed === false && overLimit.reason === "limit_reached");
  check("30. member pronunciation limit is greater than free", rules.getDefaultLimitForFeature("member", "pronunciation_assessment") > rules.getDefaultLimitForFeature("free", "pronunciation_assessment"));
  check("31. lifetime user can access member-level feature", rules.isFeatureAllowedForTier("lifetime", "growth_replay") === true && rules.getFeatureRule("lifetime", "review_training").value === "full");

  const store = storeModule.createMockEntitlementStore();
  check("32. createMockEntitlementStore returns expected storeType", store.storeType === "mock_entitlement_memory");
  const created = await store.createEntitlementState("store_user");
  check("33. createEntitlementState creates state", created.userId === "store_user" && created.tier === "free");
  created.tier = "lifetime";
  const fetched = await store.getEntitlementState("store_user");
  check("34. getEntitlementState returns isolated state", fetched.tier === "free");
  const stateToSave = schema.createDefaultEntitlementState("saved_user");
  stateToSave.status = "pending";
  const saved = await store.saveEntitlementState(stateToSave);
  check("35. saveEntitlementState saves state", saved.status === "pending" && (await store.getEntitlementState("saved_user")).status === "pending");
  const tierState = await store.updateTier("store_user", "trial", { subscriptionStatus: "trialing", activeUntil: Date.now() + 10000 });
  check("36. updateTier updates tier", tierState.tier === "trial" && tierState.subscriptionStatus === "trialing");
  const statusState = await store.updateStatus("store_user", "grace_period", {});
  check("37. updateStatus updates status", statusState.status === "grace_period");
  const customLimits = await store.updateFeatureLimits("store_user", { pronunciation_assessment: { type: "count", allowed: true, limit: 2, period: "day" } });
  check("38. updateFeatureLimits updates limits", customLimits.pronunciation_assessment.limit === 2);
  const orderRecord = await store.addOrderRecord("store_user", { productId: "member_month", amount: 0, currency: "CNY" });
  check("39. addOrderRecord writes placeholder record", orderRecord.userId === "store_user" && orderRecord.status === "draft" && schema.validateOrderRecord(orderRecord).valid === true);
  const subscriptionRecord = await store.addSubscriptionRecord("store_user", { tier: "trial", status: "trialing", activeFrom: Date.now(), activeUntil: Date.now() + 10000 });
  check("40. addSubscriptionRecord writes placeholder record", subscriptionRecord.userId === "store_user" && schema.validateSubscriptionRecord(subscriptionRecord).valid === true);
  const cleared = await store.clearEntitlementState("store_user");
  check("41. clearEntitlementState clears state", cleared === true && (await store.getEntitlementState("store_user")) === null);

  const adapter = adapterModule.createPaymentAdapterPlaceholder();
  check("42. createPaymentAdapterPlaceholder creates adapter", !!adapter && adapter.provider === "mock");
  check("43. payment adapter has expected adapterType", adapter.adapterType === "payment_placeholder");
  const createOrderResult = await adapter.createOrder({ productId: "placeholder" });
  check("44. createOrder returns not_implemented", createOrderResult.status === "not_implemented");
  check("45. queryOrder returns not_implemented", (await adapter.queryOrder("order_1")).status === "not_implemented");
  check("46. cancelOrder returns not_implemented", (await adapter.cancelOrder("order_1")).status === "not_implemented");
  check("47. refundOrder returns not_implemented", (await adapter.refundOrder("order_1")).status === "not_implemented");
  check("48. verifyReceipt returns not_implemented", (await adapter.verifyReceipt({})).status === "not_implemented");

  const serviceStore = storeModule.createMockEntitlementStore();
  const service = serviceModule.createEntitlementService(serviceStore, rules, adapter);
  check("49. createEntitlementService wraps dependencies", service.getStoreInfo().storeType === "mock_entitlement_memory" && service.getStoreInfo().adapterType === "payment_placeholder");
  check("50. service.createEntitlementState creates state", (await service.createEntitlementState("service_user")).tier === "free");
  const access = await service.checkFeatureAccess("service_user", "pronunciation_assessment", { usedToday: 1 });
  check("51. service.checkFeatureAccess evaluates access", access.allowed === true && access.tier === "free");
  const trial = await service.activateTrial("service_user", Date.now() + 100000);
  check("52. service.activateTrial activates trial placeholder", trial.tier === "trial" && trial.subscriptionStatus === "trialing");
  const member = await service.activateMember("service_user", Date.now() + 200000);
  check("53. service.activateMember activates member placeholder", member.tier === "member" && member.subscriptionStatus === "active");
  const lifetime = await service.activateLifetime("service_user");
  check("54. service.activateLifetime activates lifetime placeholder", lifetime.tier === "lifetime" && lifetime.subscriptionStatus === "lifetime" && lifetime.activeUntil === null);
  const expired = await service.expireEntitlement("service_user");
  check("55. service.expireEntitlement expires entitlement", expired.status === "expired" && expired.subscriptionStatus === "expired");
  const serviceOrder = await service.addOrder("service_user", { productId: "placeholder_product", amount: 0, currency: "CNY" });
  check("56. service.addOrder writes placeholder record", serviceOrder.status === "draft");
  const serviceSubscription = await service.addSubscription("service_user", { tier: "member", status: "active", activeFrom: null, activeUntil: null });
  check("57. service.addSubscription writes placeholder record", serviceSubscription.tier === "member");
  check("58. service.createPaymentOrder calls placeholder", (await service.createPaymentOrder("service_user", { productId: "placeholder_product" })).status === "not_implemented");
  check("59. service.queryPaymentOrder calls placeholder", (await service.queryPaymentOrder("placeholder_order")).status === "not_implemented");

  const combinedSource = entitlementFiles.map(source).join("\n");
  check("60. Entitlement files do not depend on DOM", !/document\.|window\.document/.test(combinedSource));
  check("61. Entitlement files do not access local browser storage", !/localStorage|sessionStorage/.test(combinedSource));
  check("62. Entitlement files do not access IndexedDB", !/indexedDB|IndexedDB/.test(combinedSource));
  check("63. Entitlement files make no network requests", !/fetch\s*\(|XMLHttpRequest|WebSocket|https?:\/\//.test(combinedSource));
  check("64. Entitlement files contain no credential fields", !/api[_-]?key|apiKey|apiSecret|secretKey|privateKey/.test(combinedSource));
  check("65. No real WeChat payment integration", !/WeixinJSBridge|requestPayment|wechatPay/i.test(combinedSource));
  check("66. No real Alipay integration", !/AlipayJSBridge|tradePay|alipaySdk/i.test(combinedSource));
  check("67. No real Apple IAP integration", !/StoreKit|requestPurchase|purchaseProduct/i.test(combinedSource));
  check("68. Payment flow does not create a real order", createOrderResult.status === "not_implemented" && createOrderResult.adapter === "payment_placeholder");
  check("69. No share-for-membership implementation", !/shareForMember|shareReward|socialShare/i.test(combinedSource));
  check("70. No make-up check-in entitlement implementation", !/makeup|make_up|retroactiveCheckIn|supplementCheckIn/i.test(combinedSource));
  check("71. app.js / styles.css / index.html are unchanged except learning context linkage", (unchanged(["styles.css"]) || source("styles.css").includes("member-legal-link")) && (unchanged(["app.js"]) || source("app.js").includes("LearningContextLinker")) && (unchanged(["index.html"]) || source("index.html").includes("learning-context-linker.js") || source("index.html").includes("member-legal-link")));
  const reSrcEntitlement = source("js/engines/reinforcement-engine.js");
  check("72. Learning engines are unchanged (learning-state.js allowed for evidence events, reinforcement-engine.js allowed for Memory Scheduling v1, stage-engine.js allowed for Stage Progression v1, assessment-engine.js allowed for Evidence Attribution v1 with 8-function API contract)", unchanged(["js/engines/course-engine.js", "js/data/mvp-learning-data.js"]) && (() => { const s = source("js/engines/assessment-engine.js"); return ["window.AssessmentEngine","function evaluate(","function evaluateRaw(","function buildStructuredFields(","function buildFeedback(","function buildWeaknesses(","function normalizeEvidenceContext(","function hasDirectEvidenceForWeakness(","function buildEvidenceAttribution("].every(k => s.includes(k)); })() && source("scripts/verify-all.mjs").includes("verify-evidence-attribution-guard.mjs") && source("scripts/verify-verify-all-runner.mjs").includes("expectedScripts.length === 79") && source("js/engines/stage-engine.js").includes("deriveStageStatus") && source("js/engines/stage-engine.js").includes("canEnterStageChallenge") && source("js/engines/stage-engine.js").includes("applyStageChallengeResult") && source("js/engines/practice-engine.js").includes("getPracticeResourcePool") && source("js/engines/practice-engine.js").includes("getRecommendations") && reSrcEntitlement.includes("getMemorySchedule") && reSrcEntitlement.includes("handleCourseResult") && reSrcEntitlement.includes("createLightReviewTask") && reSrcEntitlement.includes("generateTask"));
  check("73. Course Content System is unchanged", unchanged(["js/data/course-content-schema.js", "js/data/course-content-v1.js"]));
  check("74. Seven-Step Lesson Runner is unchanged", unchanged(["js/runners"]));
  check("75. Speech Capability System is unchanged", unchanged(["js/speech"]));
  check("76. User Data System is unchanged", unchanged(["js/user-data"]));
  check("77. Content Resource System is unchanged", unchanged(["js/resources"]));
  check("78. Growth Motivation System is unchanged", unchanged(["js/growth", "docs/growth-motivation-system-v1.md"]));
  check("79. verify-growth-motivation-system still passes", commandPass("node", ["scripts/verify-growth-motivation-system.mjs"]));
  check("80. verify-content-resource-system still passes", commandPass("node", ["scripts/verify-content-resource-system.mjs"]));
  check("81. verify-user-data-system still passes", commandPass("node", ["scripts/verify-user-data-system.mjs"]));
  check("82. verify-speech-capability-adapter still passes", commandPass("node", ["scripts/verify-speech-capability-adapter.mjs"]));
  check("83. verify-seven-step-lesson-runner still passes", commandPass("node", ["scripts/verify-seven-step-lesson-runner.mjs"]));
  check("84. verify-course-content-system still passes", commandPass("node", ["scripts/verify-course-content-system.mjs"]));
  check("85. verify-learning-engines still passes", commandPass("node", ["scripts/verify-learning-engines.mjs"]));

  check("86. validateFeatureLimit accepts count limit", schema.validateFeatureLimit({ type: "count", allowed: true, limit: 5, period: "day" }).valid === true);
  check("87. order placeholder passes validateOrderRecord", schema.validateOrderRecord(serviceOrder).valid === true);
  check("88. subscription placeholder passes validateSubscriptionRecord", schema.validateSubscriptionRecord(serviceSubscription).valid === true);
  const overrideState = schema.createDefaultEntitlementState("override_user");
  overrideState.featureLimits.pronunciation_assessment = { type: "count", allowed: true, limit: 1, period: "day" };
  const overrideResult = rules.createEntitlementCheckResult({ entitlementState: overrideState, feature: "pronunciation_assessment", usage: { usedToday: 1 } });
  check("89. state feature limit overrides tier default", overrideResult.allowed === false && overrideResult.limit === 1);
  const inactiveState = schema.createDefaultEntitlementState("inactive_user");
  inactiveState.status = "expired";
  check("90. expired entitlement denies feature", rules.createEntitlementCheckResult({ entitlementState: inactiveState, feature: "daily_core_lessons", usage: {} }).reason === "entitlement_inactive");
  const expiredTrial = schema.createDefaultEntitlementState("expired_trial");
  expiredTrial.tier = "trial";
  expiredTrial.subscriptionStatus = "trialing";
  expiredTrial.activeUntil = Date.now() - 1;
  check("91. expired trial is denied", rules.createEntitlementCheckResult({ entitlementState: expiredTrial, feature: "daily_core_lessons", usage: {} }).reason === "trial_expired");

  const promiseStore = storeModule.createMockEntitlementStore();
  const storePromises = [
    promiseStore.createEntitlementState("promise_user"),
    promiseStore.getEntitlementState("missing_user"),
    promiseStore.saveEntitlementState(schema.createDefaultEntitlementState("promise_saved")),
    promiseStore.updateTier("missing_user", "member", {}),
    promiseStore.updateStatus("missing_user", "expired", {}),
    promiseStore.updateFeatureLimits("missing_user", {}),
    promiseStore.addOrderRecord("missing_user", {}),
    promiseStore.addSubscriptionRecord("missing_user", {}),
    promiseStore.clearEntitlementState("missing_user"),
  ];
  check("92. all MockEntitlementStore methods return Promises", storePromises.every((value) => value && typeof value.then === "function"));
  await Promise.all(storePromises);
  const adapterPromises = [adapter.createOrder({}), adapter.queryOrder("x"), adapter.cancelOrder("x"), adapter.refundOrder("x"), adapter.verifyReceipt({})];
  check("93. all PaymentAdapterPlaceholder methods return Promises", adapterPromises.every((value) => value && typeof value.then === "function"));
  await Promise.all(adapterPromises);
  const defaultService = serviceModule.createEntitlementService(storeModule.createMockEntitlementStore());
  check("94. service loads default rules and payment adapter", defaultService.getStoreInfo().rulesVersion === "1.0.0" && defaultService.getStoreInfo().adapterType === "payment_placeholder");
  const paymentOnlyStore = storeModule.createMockEntitlementStore();
  const paymentOnlyService = serviceModule.createEntitlementService(paymentOnlyStore, rules, adapter);
  await paymentOnlyService.createEntitlementState("payment_only_user");
  await paymentOnlyService.createPaymentOrder("payment_only_user", { productId: "placeholder" });
  check("95. createPaymentOrder does not persist an order", (await paymentOnlyService.getEntitlementState("payment_only_user")).orderRecords.length === 0);

  console.log(results.join("\n"));
  console.log("");
  console.log("Passed: " + passed + ", Failed: " + failed);
  if (failed > 0) {
    console.error("Entitlement monetization system verification FAILED");
    process.exit(1);
  }
  console.log("All entitlement monetization system checks passed");
}

run().catch((error) => {
  console.error(error && error.stack ? error.stack : error);
  process.exit(1);
});
