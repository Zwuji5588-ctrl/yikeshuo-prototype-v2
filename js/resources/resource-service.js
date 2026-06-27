(function () {
  "use strict";

  function createResourceService(registry) {
    function getRegistryInfo() {
      return Promise.resolve({
        registryType: registry.registryType,
        registryName: registry.registryName,
      });
    }

    function getResource(resourceId) {
      return registry.getResourceById(resourceId);
    }

    function getByType(type) {
      return registry.getResourcesByType(type);
    }

    function getByTag(tag) {
      return registry.getResourcesByTag(tag);
    }

    function getByLesson(lessonId) {
      return registry.getResourcesByLessonId(lessonId);
    }

    function getByChunk(chunkId) {
      return registry.getResourcesByChunkId(chunkId);
    }

    function search(query) {
      return registry.searchResources(query);
    }

    function register(resource) {
      return registry.registerResource(resource);
    }

    function update(resourceId, patch) {
      return registry.updateResource(resourceId, patch);
    }

    function listAll() {
      return registry.listAllResources();
    }

    function pickFirst(arr) {
      return Array.isArray(arr) && arr.length > 0 ? arr[0] : null;
    }

    function getStandardAudioForLesson(lessonId) {
      return registry.getResourcesByLessonId(lessonId).then(function (list) {
        for (var i = 0; i < list.length; i++) {
          if (list[i].type === "standard_audio") return list[i];
        }
        return null;
      });
    }

    function getParrotIllustration(key) {
      return registry.searchResources({ type: "parrot_illustration", key: key }).then(function (list) {
        return pickFirst(list);
      });
    }

    function getBadgeResource(key) {
      return registry.searchResources({ type: "badge_image", key: key }).then(function (list) {
        return pickFirst(list);
      });
    }

    function getSceneImageForLesson(lessonId) {
      return registry.getResourcesByLessonId(lessonId).then(function (list) {
        for (var i = 0; i < list.length; i++) {
          if (list[i].type === "scene_image") return list[i];
        }
        return null;
      });
    }

    return {
      getRegistryInfo: getRegistryInfo,
      getResource: getResource,
      getByType: getByType,
      getByTag: getByTag,
      getByLesson: getByLesson,
      getByChunk: getByChunk,
      search: search,
      register: register,
      update: update,
      listAll: listAll,
      getStandardAudioForLesson: getStandardAudioForLesson,
      getParrotIllustration: getParrotIllustration,
      getBadgeResource: getBadgeResource,
      getSceneImageForLesson: getSceneImageForLesson,
    };
  }

  var exported = { createResourceService: createResourceService };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = exported;
  }

  if (typeof window !== "undefined") {
    window.ResourceService = exported;
  }
})();
