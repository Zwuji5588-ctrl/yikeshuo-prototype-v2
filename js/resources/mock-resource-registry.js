(function () {
  "use strict";

  function nowIso() {
    return new Date().toISOString();
  }

  function clone(value) {
    if (value === null || value === undefined) return value;
    return JSON.parse(JSON.stringify(value));
  }

  function matchesResource(resource, query) {
    if (!query) return true;

    if (query.type && resource.type !== query.type) return false;

    if (query.tag) {
      if (!Array.isArray(resource.tags) || resource.tags.indexOf(query.tag) === -1) {
        return false;
      }
    }

    if (query.lessonId && resource.relatedLessonId !== query.lessonId) return false;
    if (query.chunkId && resource.relatedChunkId !== query.chunkId) return false;
    if (query.stageId && resource.relatedStageId !== query.stageId) return false;
    if (query.unitId && resource.relatedUnitId !== query.unitId) return false;
    if (query.key && resource.key !== query.key) return false;

    if (query.text) {
      var haystack = [
        resource.title || "",
        resource.description || "",
        resource.key || "",
      ].join(" ").toLowerCase();
      if (haystack.indexOf(String(query.text).toLowerCase()) === -1) return false;
    }

    return true;
  }

  function createMockResourceRegistry(manifest) {
    var resources = {};
    var order = [];

    function loadFromManifest(m) {
      resources = {};
      order = [];
      if (m && Array.isArray(m.resources)) {
        for (var i = 0; i < m.resources.length; i++) {
          var r = clone(m.resources[i]);
          resources[r.resourceId] = r;
          order.push(r.resourceId);
        }
      }
    }

    loadFromManifest(manifest);

    function listAllInternal() {
      var out = [];
      for (var i = 0; i < order.length; i++) {
        out.push(clone(resources[order[i]]));
      }
      return out;
    }

    function getResourceById(resourceId) {
      return Promise.resolve(clone(resources[resourceId] || null));
    }

    function getResourcesByType(type) {
      var out = [];
      for (var i = 0; i < order.length; i++) {
        var r = resources[order[i]];
        if (r.type === type) out.push(clone(r));
      }
      return Promise.resolve(out);
    }

    function getResourcesByTag(tag) {
      var out = [];
      for (var i = 0; i < order.length; i++) {
        var r = resources[order[i]];
        if (Array.isArray(r.tags) && r.tags.indexOf(tag) !== -1) {
          out.push(clone(r));
        }
      }
      return Promise.resolve(out);
    }

    function getResourcesByLessonId(lessonId) {
      var out = [];
      for (var i = 0; i < order.length; i++) {
        var r = resources[order[i]];
        if (r.relatedLessonId === lessonId) out.push(clone(r));
      }
      return Promise.resolve(out);
    }

    function getResourcesByChunkId(chunkId) {
      var out = [];
      for (var i = 0; i < order.length; i++) {
        var r = resources[order[i]];
        if (r.relatedChunkId === chunkId) out.push(clone(r));
      }
      return Promise.resolve(out);
    }

    function searchResources(query) {
      if (!query) return Promise.resolve(listAllInternal());

      var out = [];
      for (var i = 0; i < order.length; i++) {
        var r = resources[order[i]];
        if (matchesResource(r, query)) out.push(clone(r));
      }
      return Promise.resolve(out);
    }

    function registerResource(resource) {
      if (!resource || !resource.resourceId) {
        return Promise.resolve({
          registered: false,
          error: "resourceId is required",
        });
      }
      var r = clone(resource);
      r.createdAt = r.createdAt || nowIso();
      r.updatedAt = nowIso();
      if (resources[r.resourceId] === undefined) {
        order.push(r.resourceId);
      }
      resources[r.resourceId] = r;
      return Promise.resolve({ registered: true, resource: clone(r) });
    }

    function updateResource(resourceId, patch) {
      if (!resourceId || resources[resourceId] === undefined) {
        return Promise.resolve({
          updated: false,
          error: "resourceId not found: " + resourceId,
        });
      }
      var existing = resources[resourceId];
      var updated = Object.assign({}, existing, clone(patch || {}), {
        resourceId: existing.resourceId,
        updatedAt: nowIso(),
      });
      resources[resourceId] = updated;
      return Promise.resolve({ updated: true, resource: clone(updated) });
    }

    function listAllResources() {
      return Promise.resolve(listAllInternal());
    }

    function validateRegistry() {
      var errors = [];
      var seen = {};
      for (var i = 0; i < order.length; i++) {
        var id = order[i];
        var r = resources[id];
        if (seen[id]) {
          errors.push({ path: "registry[" + id + "]", message: "duplicate resourceId" });
        }
        seen[id] = true;
        if (!r.resourceId) {
          errors.push({ path: "registry[" + i + "]", message: "missing resourceId" });
        }
        if (!r.type) {
          errors.push({ path: "registry[" + id + "].type", message: "missing type" });
        }
        if (!r.path) {
          errors.push({ path: "registry[" + id + "].path", message: "missing path" });
        }
      }
      return Promise.resolve({ valid: errors.length === 0, errors: errors });
    }

    return {
      registryType: "mock_resource_registry",
      registryName: "MockResourceRegistry",
      getResourceById: getResourceById,
      getResourcesByType: getResourcesByType,
      getResourcesByTag: getResourcesByTag,
      getResourcesByLessonId: getResourcesByLessonId,
      getResourcesByChunkId: getResourcesByChunkId,
      searchResources: searchResources,
      registerResource: registerResource,
      updateResource: updateResource,
      listAllResources: listAllResources,
      validateRegistry: validateRegistry,
    };
  }

  var exported = { createMockResourceRegistry: createMockResourceRegistry };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = exported;
  }

  if (typeof window !== "undefined") {
    window.MockResourceRegistry = exported;
  }
})();
