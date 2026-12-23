
(function () {
  "use strict";

  if (window.IminPrintInstance) {
    return;
  }

  if (typeof window.IminPrinter !== "function") {
    console.error("iMin SDK was not loaded.");
    return;
  }

  const printer = new window.IminPrinter("127.0.0.1");

  // Adapt the POS page's argument order to the
  // official iMin SDK's argument order.
  const originalPrintColumnsText =
    printer.printColumnsText.bind(printer);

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

  printer.connect()
    .then(function (connected) {
      if (!connected) {
        console.error(
          "Could not connect to the iMin printer. Check the device and reload the POS page."
        );
        return;
      }

      printer.initPrinter("SPI");

      window.IminPrintInstance = printer;

      console.info("iMin printer connected successfully.");
    })
    .catch(function (error) {
      console.error("iMin printer connection failed:", error);
    });
})();
