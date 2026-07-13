(function () {
  "use strict";

  var ADAPTER_TYPE = "cloud_sync_placeholder";
  var ADAPTER_NAME = "CloudSyncAdapterPlaceholder";

  var NOT_IMPLEMENTED_MESSAGE =
    "Cloud sync adapter is a placeholder and is not connected yet.";

  function notImplemented() {
    return {
      adapter: ADAPTER_TYPE,
      status: "not_implemented",
      message: NOT_IMPLEMENTED_MESSAGE,
    };
  }

  function createCloudSyncAdapterPlaceholder() {
    function syncUserData(userData) {
      return Promise.resolve(notImplemented());
    }

    function pullUserData(userId) {
      return Promise.resolve(notImplemented());
    }

    function pushUserData(userData) {
      return Promise.resolve(notImplemented());
    }

    function resolveConflict(localData, remoteData) {
      return Promise.resolve(notImplemented());
    }

    return {
      adapterType: ADAPTER_TYPE,
      adapterName: ADAPTER_NAME,
      syncUserData: syncUserData,
      pullUserData: pullUserData,
      pushUserData: pushUserData,
      resolveConflict: resolveConflict,
    };
  }

  var api = {
    createCloudSyncAdapterPlaceholder: createCloudSyncAdapterPlaceholder,
    ADAPTER_TYPE: ADAPTER_TYPE,
    ADAPTER_NAME: ADAPTER_NAME,
    NOT_IMPLEMENTED_MESSAGE: NOT_IMPLEMENTED_MESSAGE,
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }

  if (typeof window !== "undefined") {
    window.CloudSyncAdapterPlaceholder = api;
  }
})();
