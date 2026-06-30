(function () {
  "use strict";

  /* ── Content Pack Registry v1 ──
   * Registry layer for content packs. Provides pack record / item ref / version /
   * source / seed pack plan / expansion pack plan structures WITHOUT real content.
   * Mounted at window.ContentPackRegistry.
   *
   * This is the last framework task before Small Content Seed v1.
   * Default realContentEnabled=false, contentBodyCount=0, hasContentBody=false,
   * contentBodyRef=null. checkContentPackReadiness returns canEnterContentExpansion=false.
   */

  var VERSION = "1.0.0";
  var STATE_TYPE = "content_pack_registry";
  var SOURCE = "content_pack_registry_v1";
  var STATUS = "registry_only";

  var PACK_TYPES = [
    "small_content_seed_pack",
    "content_expansion_pack",
    "course_lesson_pack",
    "reading_article_pack",
    "vocabulary_item_pack",
    "practice_item_pack",
    "feedback_copy_pack",
    "review_item_pack",
  ];

  var PACK_STATUSES = [
    "registry_only",
    "planned",
    "draft",
    "under_review",
    "approved",
    "rejected",
    "ready_for_seed",
    "ready_for_expansion",
    "archived",
  ];

  var LINKED_SYSTEMS = [
    "content_style_schema_standard",
    "small_content_seed_framework",
    "course_content",
    "reading_module_framework",
    "practice_module_framework",
    "vocabulary_review_framework",
    "user_data_binding",
  ];

  var LINKED_STANDARD = "content_style_schema_standard_v1";
  var LINKED_SEED_FRAMEWORK = "small_content_seed_framework_v1";

  /* ── helpers ── */
  function isPlainObject(value) {
    return value !== null && typeof value === "object" && !Array.isArray(value);
  }
  function nowISO() { return new Date().toISOString(); }
  function safeString(value, fallback) {
    return typeof value === "string" && value ? value : fallback;
  }
  function safeNumber(value, fallback) {
    return typeof value === "number" && !isNaN(value) ? value : fallback;
  }
  function safeBool(value, fallback) {
    return typeof value === "boolean" ? value : fallback;
  }
  function safeArray(value) {
    return Array.isArray(value) ? value : [];
  }
  function safeObj(value, fallback) {
    return isPlainObject(value) ? value : fallback;
  }
  function uid(prefix) {
    return prefix + "-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 8);
  }
  function shallowClone(value) {
    if (Array.isArray(value)) return value.slice();
    if (isPlainObject(value)) {
      var out = {};
      Object.keys(value).forEach(function (k) { out[k] = value[k]; });
      return out;
    }
    return value;
  }

  /* ── config ── */
  function getDefaultContentPackRegistryConfig() {
    return {
      registryVersion: VERSION,
      stateType: STATE_TYPE,
      status: STATUS,
      contentGenerationEnabled: false,
      contentExpansionEnabled: false,
      bulkGenerationEnabled: false,
      realContentEnabled: false,
      supportedPackTypes: PACK_TYPES.slice(),
      supportedPackStatuses: PACK_STATUSES.slice(),
      linkedSystems: LINKED_SYSTEMS.slice(),
      source: SOURCE,
    };
  }

  function getSupportedContentPackTypes() {
    return PACK_TYPES.slice();
  }

  function getDefaultContentPackStatuses() {
    return PACK_STATUSES.slice();
  }

  /* ── state ── */
  function createContentPackRegistryState(initialData) {
    var value = isPlainObject(initialData) ? initialData : {};
    var state = {
      stateType: STATE_TYPE,
      version: VERSION,
      status: safeString(value.status, STATUS),
      contentGenerationEnabled: safeBool(value.contentGenerationEnabled, false),
      contentExpansionEnabled: safeBool(value.contentExpansionEnabled, false),
      bulkGenerationEnabled: safeBool(value.bulkGenerationEnabled, false),
      realContentEnabled: safeBool(value.realContentEnabled, false),
      packs: Array.isArray(value.packs) ? value.packs.slice() : [],
      itemRefs: Array.isArray(value.itemRefs) ? value.itemRefs.slice() : [],
      versionRecords: Array.isArray(value.versionRecords) ? value.versionRecords.slice() : [],
      sourceRecords: Array.isArray(value.sourceRecords) ? value.sourceRecords.slice() : [],
      seedPackPlans: Array.isArray(value.seedPackPlans) ? value.seedPackPlans.slice() : [],
      expansionPackPlans: Array.isArray(value.expansionPackPlans) ? value.expansionPackPlans.slice() : [],
      linkedSystems: LINKED_SYSTEMS.slice(),
      summary: {
        totalPacks: 0,
        totalItemRefs: 0,
        totalSeedPackPlans: 0,
        totalExpansionPackPlans: 0,
        realContentEnabled: false,
        canEnterContentExpansion: false,
      },
      source: SOURCE,
      lastUpdatedAt: nowISO(),
    };
    state.summary = getContentPackRegistrySummary(state);
    return state;
  }

  function getContentPackRegistrySummary(state) {
    var s = isPlainObject(state) ? state : {};
    var packs = safeArray(s.packs);
    var itemRefs = safeArray(s.itemRefs);
    var seedPackPlans = safeArray(s.seedPackPlans);
    var expansionPackPlans = safeArray(s.expansionPackPlans);
    return {
      totalPacks: packs.length,
      totalItemRefs: itemRefs.length,
      totalSeedPackPlans: seedPackPlans.length,
      totalExpansionPackPlans: expansionPackPlans.length,
      realContentEnabled: safeBool(s.realContentEnabled, false),
      canEnterContentExpansion: false,
    };
  }

  /* ── content pack record ── */
  function createContentPackRecord(input) {
    var value = isPlainObject(input) ? input : {};
    var now = nowISO();
    return {
      id: safeString(value.id, uid("cpr-pack")),
      packType: safeString(value.packType, "small_content_seed_pack"),
      title: safeString(value.title, ""),
      status: safeString(value.status, "registry_only"),
      version: safeString(value.version, "1.0.0"),
      itemCount: safeNumber(value.itemCount, 0),
      contentBodyCount: 0,
      linkedStandard: safeString(value.linkedStandard, LINKED_STANDARD),
      linkedSeedFramework: safeString(value.linkedSeedFramework, LINKED_SEED_FRAMEWORK),
      source: safeString(value.source, SOURCE),
      createdAt: safeString(value.createdAt, now),
      updatedAt: safeString(value.updatedAt, now),
    };
  }

  /* ── content pack item ref ── */
  function createContentPackItemRef(input) {
    var value = isPlainObject(input) ? input : {};
    return {
      id: safeString(value.id, uid("cpr-itemref")),
      packId: safeString(value.packId, ""),
      itemType: safeString(value.itemType, ""),
      itemId: safeString(value.itemId, ""),
      status: safeString(value.status, "registry_only"),
      hasContentBody: false,
      contentBodyRef: null,
      source: safeString(value.source, SOURCE),
      createdAt: safeString(value.createdAt, nowISO()),
    };
  }

  /* ── version record ── */
  function createContentPackVersionRecord(input) {
    var value = isPlainObject(input) ? input : {};
    return {
      id: safeString(value.id, uid("cpr-version")),
      packId: safeString(value.packId, ""),
      version: safeString(value.version, "1.0.0"),
      changeType: safeString(value.changeType, "initial"),
      notes: safeString(value.notes, ""),
      source: safeString(value.source, SOURCE),
      createdAt: safeString(value.createdAt, nowISO()),
    };
  }

  /* ── source record ── */
  function createContentPackSourceRecord(input) {
    var value = isPlainObject(input) ? input : {};
    return {
      id: safeString(value.id, uid("cpr-source")),
      packId: safeString(value.packId, ""),
      sourceType: safeString(value.sourceType, "framework_only"),
      origin: safeString(value.origin, "content_pack_registry_v1"),
      isRealContent: false,
      source: safeString(value.source, SOURCE),
      createdAt: safeString(value.createdAt, nowISO()),
    };
  }

  /* ── registry operations ── */
  function registerContentPack(input) {
    var value = isPlainObject(input) ? input : {};
    var state = isPlainObject(value.state) ? value.state : createContentPackRegistryState();
    var pack = isPlainObject(value.pack) ? value.pack : createContentPackRecord(value.pack);
    if (!validateContentPackRecord(pack)) {
      return { state: state, pack: null, ok: false };
    }
    var next = shallowClone(state);
    var packs = safeArray(state.packs).filter(function (p) {
      return safeString(p && p.id, "") !== pack.id;
    });
    packs.push(shallowClone(pack));
    next.packs = packs;
    next.lastUpdatedAt = nowISO();
    next.summary = getContentPackRegistrySummary(next);
    return { state: next, pack: shallowClone(pack), ok: true };
  }

  function unregisterContentPack(input) {
    var value = isPlainObject(input) ? input : {};
    var state = isPlainObject(value.state) ? value.state : createContentPackRegistryState();
    var packId = safeString(value.packId, "");
    var next = shallowClone(state);
    next.packs = safeArray(state.packs).filter(function (p) {
      return safeString(p && p.id, "") !== packId;
    });
    next.itemRefs = safeArray(state.itemRefs).filter(function (r) {
      return safeString(r && r.packId, "") !== packId;
    });
    next.lastUpdatedAt = nowISO();
    next.summary = getContentPackRegistrySummary(next);
    return { state: next, ok: true };
  }

  function getContentPack(state, packId) {
    if (!isPlainObject(state)) return null;
    var id = safeString(packId, "");
    var packs = safeArray(state.packs);
    for (var i = 0; i < packs.length; i++) {
      if (safeString(packs[i] && packs[i].id, "") === id) return shallowClone(packs[i]);
    }
    return null;
  }

  function listContentPacks(state) {
    if (!isPlainObject(state)) return [];
    return safeArray(state.packs).map(shallowClone);
  }

  function listContentPacksByType(state, packType) {
    if (!isPlainObject(state)) return [];
    var type = safeString(packType, "");
    return safeArray(state.packs)
      .filter(function (p) { return safeString(p && p.packType, "") === type; })
      .map(shallowClone);
  }

  function addContentPackItemRef(input) {
    var value = isPlainObject(input) ? input : {};
    var state = isPlainObject(value.state) ? value.state : createContentPackRegistryState();
    var packId = safeString(value.packId, "");
    var itemRef = isPlainObject(value.itemRef) ? value.itemRef : createContentPackItemRef(value.itemRef);
    if (packId) itemRef.packId = packId;
    if (!validateContentPackItemRef(itemRef)) {
      return { state: state, itemRef: null, ok: false };
    }
    var next = shallowClone(state);
    var itemRefs = safeArray(state.itemRefs).filter(function (r) {
      return safeString(r && r.id, "") !== itemRef.id;
    });
    itemRefs.push(shallowClone(itemRef));
    next.itemRefs = itemRefs;
    next.lastUpdatedAt = nowISO();
    next.summary = getContentPackRegistrySummary(next);
    return { state: next, itemRef: shallowClone(itemRef), ok: true };
  }

  function getContentPackItemRefs(state, packId) {
    if (!isPlainObject(state)) return [];
    var id = safeString(packId, "");
    return safeArray(state.itemRefs)
      .filter(function (r) { return safeString(r && r.packId, "") === id; })
      .map(shallowClone);
  }

  /* ── seed pack plan / expansion pack plan ── */
  function createSeedPackPlan(input) {
    var value = isPlainObject(input) ? input : {};
    return {
      id: safeString(value.id, uid("cpr-seedplan")),
      planType: "seed_pack_plan",
      packTypes: Array.isArray(value.packTypes) ? value.packTypes.slice() : PACK_TYPES.slice(),
      targetPackCount: safeNumber(value.targetPackCount, 0),
      status: safeString(value.status, "planned"),
      linkedSeedFramework: safeString(value.linkedSeedFramework, LINKED_SEED_FRAMEWORK),
      linkedStandard: safeString(value.linkedStandard, LINKED_STANDARD),
      source: safeString(value.source, SOURCE),
      createdAt: safeString(value.createdAt, nowISO()),
    };
  }

  function createExpansionPackPlan(input) {
    var value = isPlainObject(input) ? input : {};
    return {
      id: safeString(value.id, uid("cpr-expansionplan")),
      planType: "expansion_pack_plan",
      packTypes: Array.isArray(value.packTypes) ? value.packTypes.slice() : PACK_TYPES.slice(),
      targetPackCount: safeNumber(value.targetPackCount, 0),
      status: safeString(value.status, "planned"),
      linkedSeedFramework: safeString(value.linkedSeedFramework, LINKED_SEED_FRAMEWORK),
      linkedStandard: safeString(value.linkedStandard, LINKED_STANDARD),
      source: safeString(value.source, SOURCE),
      createdAt: safeString(value.createdAt, nowISO()),
    };
  }

  /* ── readiness ── */
  function checkContentPackReadiness(state) {
    var s = isPlainObject(state) ? state : {};
    var summary = getContentPackRegistrySummary(s);
    return {
      status: "not_ready",
      reason: "Content pack registry is framework-only; no real content has been registered.",
      canEnterContentExpansion: false,
      totalPacks: summary.totalPacks,
      totalItemRefs: summary.totalItemRefs,
      realContentEnabled: safeBool(s.realContentEnabled, false),
    };
  }

  /* ── link operations ── */
  function linkSmallContentSeedFramework(state, seedFrameworkState) {
    var s = isPlainObject(state) ? state : createContentPackRegistryState();
    var seed = isPlainObject(seedFrameworkState) ? seedFrameworkState : {};
    var next = shallowClone(s);
    next.linkedSystems = safeArray(s.linkedSystems);
    if (next.linkedSystems.indexOf("small_content_seed_framework") === -1) {
      next.linkedSystems.push("small_content_seed_framework");
    }
    next.lastUpdatedAt = nowISO();
    next.summary = getContentPackRegistrySummary(next);
    return {
      state: next,
      linked: true,
      seedFrameworkVersion: safeString(seed.version, ""),
      seedFrameworkSource: safeString(seed.source, ""),
    };
  }

  function linkContentStyleStandard(state, standardState) {
    var s = isPlainObject(state) ? state : createContentPackRegistryState();
    var std = isPlainObject(standardState) ? standardState : {};
    var next = shallowClone(s);
    next.linkedSystems = safeArray(s.linkedSystems);
    if (next.linkedSystems.indexOf("content_style_schema_standard") === -1) {
      next.linkedSystems.push("content_style_schema_standard");
    }
    next.lastUpdatedAt = nowISO();
    next.summary = getContentPackRegistrySummary(next);
    return {
      state: next,
      linked: true,
      standardVersion: safeString(std.version, ""),
      standardSource: safeString(std.source, ""),
    };
  }

  /* ── validators ── */
  function validateContentPackRegistryConfig(config) {
    if (!isPlainObject(config)) return false;
    if (safeString(config.stateType, "") !== STATE_TYPE) return false;
    if (safeString(config.source, "") !== SOURCE) return false;
    return true;
  }

  function validateContentPackRecord(pack) {
    if (!isPlainObject(pack)) return false;
    if (!safeString(pack.id, "")) return false;
    if (PACK_TYPES.indexOf(safeString(pack.packType, "")) === -1) return false;
    if (PACK_STATUSES.indexOf(safeString(pack.status, "")) === -1) return false;
    if (safeNumber(pack.contentBodyCount, 0) !== 0) return false;
    return true;
  }

  function validateContentPackItemRef(itemRef) {
    if (!isPlainObject(itemRef)) return false;
    if (!safeString(itemRef.id, "")) return false;
    if (safeBool(itemRef.hasContentBody, false) !== false) return false;
    if (itemRef.contentBodyRef !== null) return false;
    return true;
  }

  function validateContentPackVersionRecord(record) {
    if (!isPlainObject(record)) return false;
    if (!safeString(record.id, "")) return false;
    if (!safeString(record.packId, "")) return false;
    if (!safeString(record.version, "")) return false;
    return true;
  }

  function validateContentPackSourceRecord(record) {
    if (!isPlainObject(record)) return false;
    if (!safeString(record.id, "")) return false;
    if (!safeString(record.packId, "")) return false;
    if (safeBool(record.isRealContent, false) !== false) return false;
    return true;
  }

  function validateContentPackRegistryState(state) {
    if (!isPlainObject(state)) return false;
    if (safeString(state.stateType, "") !== STATE_TYPE) return false;
    if (safeString(state.source, "") !== SOURCE) return false;
    if (safeBool(state.realContentEnabled, false) !== false) return false;
    return true;
  }

  /* ── current state holder ── */
  var currentState = null;

  function getCurrentContentPackRegistryState() {
    if (!currentState) currentState = createContentPackRegistryState();
    return shallowClone(currentState);
  }

  function resetContentPackRegistryState() {
    currentState = createContentPackRegistryState();
    return shallowClone(currentState);
  }

  /* ── api ── */
  var api = {
    getDefaultContentPackRegistryConfig: getDefaultContentPackRegistryConfig,
    getSupportedContentPackTypes: getSupportedContentPackTypes,
    getDefaultContentPackStatuses: getDefaultContentPackStatuses,
    createContentPackRegistryState: createContentPackRegistryState,
    createContentPackRecord: createContentPackRecord,
    createContentPackItemRef: createContentPackItemRef,
    createContentPackVersionRecord: createContentPackVersionRecord,
    createContentPackSourceRecord: createContentPackSourceRecord,
    registerContentPack: registerContentPack,
    unregisterContentPack: unregisterContentPack,
    getContentPack: getContentPack,
    listContentPacks: listContentPacks,
    listContentPacksByType: listContentPacksByType,
    addContentPackItemRef: addContentPackItemRef,
    getContentPackItemRefs: getContentPackItemRefs,
    createSeedPackPlan: createSeedPackPlan,
    createExpansionPackPlan: createExpansionPackPlan,
    checkContentPackReadiness: checkContentPackReadiness,
    linkSmallContentSeedFramework: linkSmallContentSeedFramework,
    linkContentStyleStandard: linkContentStyleStandard,
    validateContentPackRegistryConfig: validateContentPackRegistryConfig,
    validateContentPackRecord: validateContentPackRecord,
    validateContentPackItemRef: validateContentPackItemRef,
    validateContentPackVersionRecord: validateContentPackVersionRecord,
    validateContentPackSourceRecord: validateContentPackSourceRecord,
    validateContentPackRegistryState: validateContentPackRegistryState,
    getContentPackRegistrySummary: getContentPackRegistrySummary,
    getCurrentContentPackRegistryState: getCurrentContentPackRegistryState,
    resetContentPackRegistryState: resetContentPackRegistryState,
  };

  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (typeof window !== "undefined") window.ContentPackRegistry = api;
})();
