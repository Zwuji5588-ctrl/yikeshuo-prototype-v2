(function () {
  "use strict";

  var RESOURCE_SYSTEM_VERSION = "1.0.0";

  var RESOURCE_TYPES = [
    "course_audio",
    "standard_audio",
    "tts_audio",
    "parrot_illustration",
    "badge_image",
    "reading_article",
    "word_data",
    "icon",
    "scene_image",
  ];

  var RESOURCE_STATUS = [
    "placeholder",
    "ready",
    "missing",
    "deprecated",
  ];

  var RESOURCE_STORAGE_TYPES = [
    "local_placeholder",
    "local_asset",
    "oss_placeholder",
    "cdn_placeholder",
  ];

  function makeError(path, message) {
    return { path: path, message: message };
  }

  function createResourceId(type, key) {
    if (!type || !key) return null;
    return "res_" + type + "_" + key;
  }

  function validateResource(resource) {
    var errors = [];
    var path = "resource:" + (resource && resource.resourceId ? resource.resourceId : "unknown");

    if (!resource || typeof resource !== "object") {
      return { valid: false, errors: [makeError("resource", "resource must be an object")] };
    }

    if (!resource.resourceId) {
      errors.push(makeError(path + ".resourceId", "missing resourceId"));
    }
    if (!resource.type) {
      errors.push(makeError(path + ".type", "missing type"));
    } else if (RESOURCE_TYPES.indexOf(resource.type) === -1) {
      errors.push(makeError(path + ".type", "invalid type: " + resource.type));
    }
    if (!resource.key) {
      errors.push(makeError(path + ".key", "missing key"));
    }
    if (!resource.path) {
      errors.push(makeError(path + ".path", "missing path"));
    }
    if (!resource.storageType) {
      errors.push(makeError(path + ".storageType", "missing storageType"));
    } else if (RESOURCE_STORAGE_TYPES.indexOf(resource.storageType) === -1) {
      errors.push(makeError(path + ".storageType", "invalid storageType: " + resource.storageType));
    }
    if (!resource.status) {
      errors.push(makeError(path + ".status", "missing status"));
    } else if (RESOURCE_STATUS.indexOf(resource.status) === -1) {
      errors.push(makeError(path + ".status", "invalid status: " + resource.status));
    }

    return { valid: errors.length === 0, errors: errors };
  }

  function validateResourceManifest(manifest) {
    var errors = [];

    if (!manifest || typeof manifest !== "object") {
      return { valid: false, errors: [makeError("manifest", "manifest must be an object")] };
    }

    if (!manifest.version) {
      errors.push(makeError("manifest.version", "missing version"));
    }

    if (!Array.isArray(manifest.resources)) {
      errors.push(makeError("manifest.resources", "resources must be an array"));
      return { valid: false, errors: errors };
    }

    for (var i = 0; i < manifest.resources.length; i++) {
      var r = validateResource(manifest.resources[i]);
      errors = errors.concat(r.errors);
    }

    return { valid: errors.length === 0, errors: errors };
  }

  function validateResourceQuery(query) {
    var errors = [];

    if (!query || typeof query !== "object") {
      return { valid: false, errors: [makeError("query", "query must be an object")] };
    }

    var hasFilter =
      query.type ||
      query.tag ||
      query.lessonId ||
      query.chunkId ||
      query.key ||
      query.stageId ||
      query.unitId ||
      query.text;

    if (!hasFilter) {
      errors.push(
        makeError(
          "query",
          "query must have at least one filter (type/tag/lessonId/chunkId/key/stageId/unitId/text)"
        )
      );
    }

    if (query.type && RESOURCE_TYPES.indexOf(query.type) === -1) {
      errors.push(makeError("query.type", "invalid type: " + query.type));
    }

    return { valid: errors.length === 0, errors: errors };
  }

  var exported = {
    RESOURCE_SYSTEM_VERSION: RESOURCE_SYSTEM_VERSION,
    RESOURCE_TYPES: RESOURCE_TYPES,
    RESOURCE_STATUS: RESOURCE_STATUS,
    RESOURCE_STORAGE_TYPES: RESOURCE_STORAGE_TYPES,
    createResourceId: createResourceId,
    validateResource: validateResource,
    validateResourceManifest: validateResourceManifest,
    validateResourceQuery: validateResourceQuery,
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = exported;
  }

  if (typeof window !== "undefined") {
    window.ResourceSchema = exported;
  }
})();
