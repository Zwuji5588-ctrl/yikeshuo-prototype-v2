(function () {
  "use strict";

  function fromNodeOrBrowser(nodePath, browserGlobal) {
    if (typeof require !== "undefined") return require(nodePath);
    if (typeof window !== "undefined") return window[browserGlobal];
    return null;
  }

  function isPlainObject(value) {
    return value !== null && typeof value === "object" && !Array.isArray(value);
  }

  function createAppRuntime(config) {
    var runtimeSchema = fromNodeOrBrowser("./runtime-schema.js", "AppRuntimeSchema");
    var registryModule = fromNodeOrBrowser("./runtime-service-registry.js", "RuntimeServiceRegistry");
    var input = isPlainObject(config) ? config : {};
    var runtimeConfig = {
      environment: input.environment || "mock",
      userId: typeof input.userId === "string" ? input.userId : "",
      enableMockSpeech: input.enableMockSpeech !== false,
      enableMockStores: input.enableMockStores !== false,
      createdAt: typeof input.createdAt === "number" ? input.createdAt : Date.now(),
    };
    var configValidation = runtimeSchema.validateRuntimeConfig(runtimeConfig);
    if (!configValidation.valid) throw new Error("Invalid app runtime config: " + JSON.stringify(configValidation.errors));

    var registry = registryModule.createRuntimeServiceRegistry();
    var disposed = false;

    var courseContent = fromNodeOrBrowser("../data/course-content-v1.js", "CourseContentV1");
    var lessonRunner = fromNodeOrBrowser("../runners/seven-step-lesson-runner.js", "SevenStepLessonRunner");

    var mockSpeechModule = fromNodeOrBrowser("../speech/mock-speech-provider.js", "MockSpeechProvider");
    var speechServiceModule = fromNodeOrBrowser("../speech/speech-capability-service.js", "SpeechCapabilityService");
    var speechProvider = mockSpeechModule.createMockSpeechProvider({});
    var speechService = speechServiceModule.createSpeechCapabilityService(speechProvider);

    var userStoreModule = fromNodeOrBrowser("../user-data/mock-user-data-store.js", "MockUserDataStore");
    var userServiceModule = fromNodeOrBrowser("../user-data/user-data-service.js", "UserDataService");
    var userStore = userStoreModule.createMockUserDataStore({});
    var userDataService = userServiceModule.createUserDataService(userStore);

    var resourceManifest = fromNodeOrBrowser("../resources/resource-manifest-v1.js", "ResourceManifestV1");
    var resourceRegistryModule = fromNodeOrBrowser("../resources/mock-resource-registry.js", "MockResourceRegistry");
    var resourceServiceModule = fromNodeOrBrowser("../resources/resource-service.js", "ResourceService");
    var resourceRegistry = resourceRegistryModule.createMockResourceRegistry(resourceManifest);
    var resourceService = resourceServiceModule.createResourceService(resourceRegistry);

    var growthStoreModule = fromNodeOrBrowser("../growth/mock-growth-store.js", "MockGrowthStore");
    var growthRulesModule = fromNodeOrBrowser("../growth/growth-rules-v1.js", "GrowthRulesV1");
    var growthServiceModule = fromNodeOrBrowser("../growth/growth-service.js", "GrowthService");
    var growthStore = growthStoreModule.createMockGrowthStore({});
    var growthService = growthServiceModule.createGrowthService(growthStore, growthRulesModule.growthRulesV1);

    var entitlementStoreModule = fromNodeOrBrowser("../entitlements/mock-entitlement-store.js", "MockEntitlementStore");
    var entitlementRulesModule = fromNodeOrBrowser("../entitlements/entitlement-rules-v1.js", "EntitlementRulesV1");
    var paymentAdapterModule = fromNodeOrBrowser("../entitlements/payment-adapter-placeholder.js", "PaymentAdapterPlaceholder");
    var entitlementServiceModule = fromNodeOrBrowser("../entitlements/entitlement-service.js", "EntitlementService");
    var entitlementStore = entitlementStoreModule.createMockEntitlementStore({});
    var paymentAdapter = paymentAdapterModule.createPaymentAdapterPlaceholder("mock");
    var entitlementService = entitlementServiceModule.createEntitlementService(entitlementStore, entitlementRulesModule.entitlementRulesV1, paymentAdapter);

    var contractsModule = fromNodeOrBrowser("../integration/system-contracts.js", "AppSystemContracts");
    var orchestratorModule = fromNodeOrBrowser("../integration/app-flow-orchestrator-placeholder.js", "AppFlowOrchestratorPlaceholder");
    var learningAdapterModule = fromNodeOrBrowser("../integration/learning-flow-adapter-placeholder.js", "LearningFlowAdapterPlaceholder");
    var gateModule = fromNodeOrBrowser("../integration/entitlement-gate-placeholder.js", "EntitlementGatePlaceholder");
    var bridgeModule = fromNodeOrBrowser("../integration/growth-event-bridge-placeholder.js", "GrowthEventBridgePlaceholder");
    var appFlowOrchestrator = orchestratorModule.createAppFlowOrchestratorPlaceholder(contractsModule.appSystemContractsV1);
    var learningFlowAdapter = learningAdapterModule.createLearningFlowAdapterPlaceholder();
    var entitlementGate = gateModule.createEntitlementGatePlaceholder();
    var growthEventBridge = bridgeModule.createGrowthEventBridgePlaceholder();

    function register(serviceId, serviceName, serviceType, instance) {
      var result = registry.registerService({
        serviceId: serviceId,
        serviceName: serviceName,
        serviceType: serviceType,
        status: "ready",
        instance: instance,
        createdAt: Date.now(),
      });
      if (!result.registered) throw new Error("Runtime service registration failed: " + serviceId);
    }

    register("course_content", "CourseContentV1", "data_entry", courseContent);
    register("lesson_runner", "SevenStepLessonRunner", "runner_entry", lessonRunner);
    register("speech", "SpeechCapabilityService", "mock_service", speechService);
    register("user_data", "UserDataService", "mock_service", userDataService);
    register("content_resource", "ResourceService", "mock_service", resourceService);
    register("growth", "GrowthService", "mock_service", growthService);
    register("entitlement", "EntitlementService", "mock_service", entitlementService);
    register("integration_contracts", "AppSystemContractsV1", "contract_entry", contractsModule.appSystemContractsV1);
    register("app_flow_orchestrator", "AppFlowOrchestratorPlaceholder", "placeholder", appFlowOrchestrator);
    register("learning_flow_adapter", "LearningFlowAdapterPlaceholder", "placeholder", learningFlowAdapter);
    register("entitlement_gate", "EntitlementGatePlaceholder", "placeholder", entitlementGate);
    register("growth_event_bridge", "GrowthEventBridgePlaceholder", "placeholder", growthEventBridge);

    function getRuntimeInfo() {
      var health = getHealth();
      return {
        runtimeType: "app_runtime",
        runtimeName: "YikeshowAppRuntime",
        version: runtimeSchema.APP_RUNTIME_VERSION,
        environment: runtimeConfig.environment,
        status: health.status,
        serviceCount: health.serviceCount,
        userId: runtimeConfig.userId,
        createdAt: runtimeConfig.createdAt,
      };
    }

    function getService(serviceId) {
      return registry.getService(serviceId);
    }

    function hasService(serviceId) {
      return registry.hasService(serviceId);
    }

    function listServices() {
      return registry.listServices();
    }

    function getHealth() {
      if (!disposed) return registry.getHealth();
      return {
        status: "disposed",
        serviceCount: 0,
        readyServiceIds: [],
        failedServiceIds: [],
        checkedAt: Date.now(),
      };
    }

    function dispose() {
      registry.clear();
      disposed = true;
      return getHealth();
    }

    return {
      runtimeType: "app_runtime",
      runtimeName: "YikeshowAppRuntime",
      version: runtimeSchema.APP_RUNTIME_VERSION,
      environment: runtimeConfig.environment,
      config: runtimeConfig,
      registry: registry,
      getRuntimeInfo: getRuntimeInfo,
      getService: getService,
      hasService: hasService,
      listServices: listServices,
      getHealth: getHealth,
      dispose: dispose,
    };
  }

  var api = { createAppRuntime: createAppRuntime };

  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (typeof window !== "undefined") window.YikeshowAppRuntime = api;
})();
