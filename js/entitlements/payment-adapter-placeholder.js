(function () {
  "use strict";

  var ADAPTER_TYPE = "payment_placeholder";
  var ADAPTER_NAME = "PaymentAdapterPlaceholder";
  var MESSAGE = "Payment adapter is a placeholder and is not connected yet.";

  function createPaymentAdapterPlaceholder(provider) {
    var selectedProvider = typeof provider === "string" && provider.length > 0 ? provider : "mock";

    function notImplemented() {
      return {
        adapter: ADAPTER_TYPE,
        provider: selectedProvider,
        status: "not_implemented",
        message: MESSAGE,
      };
    }

    function createOrder(input) {
      return Promise.resolve(notImplemented());
    }

    function queryOrder(orderId) {
      return Promise.resolve(notImplemented());
    }

    function cancelOrder(orderId) {
      return Promise.resolve(notImplemented());
    }

    function refundOrder(orderId) {
      return Promise.resolve(notImplemented());
    }

    function verifyReceipt(input) {
      return Promise.resolve(notImplemented());
    }

    return {
      adapterType: ADAPTER_TYPE,
      adapterName: ADAPTER_NAME,
      provider: selectedProvider,
      createOrder: createOrder,
      queryOrder: queryOrder,
      cancelOrder: cancelOrder,
      refundOrder: refundOrder,
      verifyReceipt: verifyReceipt,
    };
  }

  var api = {
    createPaymentAdapterPlaceholder: createPaymentAdapterPlaceholder,
    ADAPTER_TYPE: ADAPTER_TYPE,
    ADAPTER_NAME: ADAPTER_NAME,
    NOT_IMPLEMENTED_MESSAGE: MESSAGE,
  };

  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (typeof window !== "undefined") window.PaymentAdapterPlaceholder = api;
})();
