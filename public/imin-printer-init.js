
(function () {
  "use strict";

  if (window.IminPrintReady) {
    return;
  }

  window.IminPrintReady = (async function () {
    try {
      if (typeof window.IminPrinter !== "function") {
        throw new Error("iMin SDK was not loaded.");
      }

      const printer = new window.IminPrinter("127.0.0.1");

      const originalPrintColumnsText =
        printer.printColumnsText.bind(printer);

      // Adapt the POS page argument order to the official SDK.
      printer.printColumnsText = function (
        texts,
        widths,
        alignments,
        width,
        sizes
      ) {
        return originalPrintColumnsText(
          texts,
          widths,
          alignments,
          sizes,
          width
        );
      };

      const connected = await printer.connect();

      if (!connected) {
        throw new Error("Could not connect to the iMin printer.");
      }

      printer.initPrinter("SPI");

      window.IminPrintInstance = printer;

      console.info("iMin printer connected successfully.");

      return printer;
    } catch (error) {
      console.error("iMin printer initialization failed:", error);
      return null;
    }
  })();
})();
