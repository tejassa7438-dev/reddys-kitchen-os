
import {
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import type {
  Order,
  OrderBatch,
  OrderStatus,
} from "../../types/order";

import { kitchenService } from "../../services/kitchenService";
import { orderService } from "../../services/orderService";

type IminPrintInstanceType = {
  setPageFormat?: (style: number) => void;
  setTextWidth?: (width: number) => void;
  setAlignment?: (alignment: number) => void;
  setTextSize?: (size: number) => void;
  setTextTypeface?: (typeface: number) => void;
  setTextStyle?: (style: number) => void;
  setTextLineSpacing?: (spacing: number) => void;
  printText?: (text: string, type?: number) => void;
  printColumnsText?: (
    text: string[],
    columnWidths: number[],
    alignments: number[],
    width: number,
    sizes: number[]
  ) => void;
  printAndLineFeed?: () => void;
  printAndFeedPaper?: (value: number) => void;
};

declare global {
  interface Window {
    IminPrintInstance?: IminPrintInstanceType;
    IminPrinter?: new (address?: string) => IminPrintInstanceType;
    IminPrintReady?: Promise<IminPrintInstanceType | null>;
  }
}

const DELAY_WARNING_MINUTES = 15;

function getOrderBatches(order: Order): OrderBatch[] {
  if (order.batches && order.batches.length > 0) {
    return order.batches;
  }

  return [
    {
      id: "legacy",
      items: order.items ?? [],
      status: order.status,
      createdAt: order.createdAt,
    },
  ];
}

function getBatchTimestamp(
  batch: OrderBatch,
  order: Order
): number {
  const timestamp = new Date(
    batch.createdAt || order.createdAt
  ).getTime();

  return Number.isFinite(timestamp)
    ? timestamp
    : Date.now();
}

function getBatchAgeMinutes(
  batch: OrderBatch,
  order: Order,
  now: number
): number {
  const elapsed =
    now - getBatchTimestamp(batch, order);

  return Math.max(
    0,
    Math.floor(elapsed / 60000)
  );
}

function formatElapsed(minutes: number): string {
  if (minutes < 1) return "Just now";

  if (minutes < 60) {
    return `${minutes} min waiting`;
  }

  const hours = Math.floor(minutes / 60);
  const remainingMinutes = minutes % 60;

  return remainingMinutes > 0
    ? `${hours}h ${remainingMinutes}m waiting`
    : `${hours}h waiting`;
}

function getPriority(order: Order): number {
  const batches = getOrderBatches(order);

  if (batches.some((batch) => batch.status === "Pending")) {
    return 0;
  }

  if (batches.some((batch) => batch.status === "Preparing")) {
    return 1;
  }

  if (batches.some((batch) => batch.status === "Ready")) {
    return 2;
  }

  return 3;
}

function getQueueTimestamp(order: Order): number {
  const batches = getOrderBatches(order);

  const priorityStatus =
    batches.some((batch) => batch.status === "Pending")
      ? "Pending"
      : batches.some((batch) => batch.status === "Preparing")
        ? "Preparing"
        : batches.some((batch) => batch.status === "Ready")
          ? "Ready"
          : null;

  const relevantBatches = priorityStatus
    ? batches.filter(
        (batch) => batch.status === priorityStatus
      )
    : batches;

  return Math.min(
    ...relevantBatches.map((batch) =>
      getBatchTimestamp(batch, order)
    )
  );
}

function KitchenPage() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [printingBatchId, setPrintingBatchId] =
    useState<string | null>(null);
  const [now, setNow] = useState(Date.now());

  const notificationAudioRef =
    useRef<HTMLAudioElement | null>(null);

  const previousOrdersRef =
    useRef<Order[] | null>(null);

  // LIVE WAITING TIMER

  useEffect(() => {
    const timer = window.setInterval(() => {
      setNow(Date.now());
    }, 30000);

    return () => window.clearInterval(timer);
  }, []);

  // ORDER SOUND

  const playOrderSound = () => {
    if (!notificationAudioRef.current) {
      notificationAudioRef.current = new Audio(
        "/sounds/order-received.mp3"
      );

      notificationAudioRef.current.volume = 1;
      notificationAudioRef.current.loop = true;
    }

    const audio = notificationAudioRef.current;
    audio.currentTime = 0;

    audio.play().catch((error) => {
      console.log(
        "Kitchen notification sound could not play:",
        error
      );
    });
  };

  const stopOrderSound = () => {
    if (!notificationAudioRef.current) return;

    notificationAudioRef.current.pause();
    notificationAudioRef.current.currentTime = 0;
  };

  // FIRESTORE ORDER SUBSCRIPTION

  useEffect(() => {
    const unsubscribe = orderService.subscribeToOrders(
      (items) => {
        const previousOrders =
          previousOrdersRef.current;

        if (previousOrders === null) {
          previousOrdersRef.current = items;
          setOrders(items);
          setLoading(false);
          return;
        }

        const newOrderDetected =
          items.length > previousOrders.length;

        const newBatchDetected = items.some(
          (newOrder) => {
            const oldOrder = previousOrders.find(
              (oldOrder) => oldOrder.id === newOrder.id
            );

            if (!oldOrder) return false;

            const oldBatchCount =
              oldOrder.batches?.length ?? 0;

            const newBatchCount =
              newOrder.batches?.length ?? 0;

            return newBatchCount > oldBatchCount;
          }
        );

        const hasPendingWork = items.some((order) => {
          if (
            order.batches &&
            order.batches.length > 0
          ) {
            return order.batches.some(
              (batch) => batch.status === "Pending"
            );
          }

          return order.status === "Pending";
        });

        if (newOrderDetected || newBatchDetected) {
          playOrderSound();
        }

        if (!hasPendingWork) {
          stopOrderSound();
        }

        previousOrdersRef.current = items;
        setOrders(items);
        setLoading(false);
      }
    );

    return () => {
      unsubscribe();
      stopOrderSound();
    };
  }, []);

  // SMART QUEUE

  const sortedOrders = useMemo(() => {
    return [...orders].sort((a, b) => {
      const priorityDifference =
        getPriority(a) - getPriority(b);

      if (priorityDifference !== 0) {
        return priorityDifference;
      }

      return (
        getQueueTimestamp(a) -
        getQueueTimestamp(b)
      );
    });
  }, [orders]);

  // FIND THE NEXT PENDING BATCH

  const nextUp = useMemo(() => {
    for (const order of sortedOrders) {
      const batches = getOrderBatches(order);

      const pendingBatch = batches
        .filter((batch) => batch.status === "Pending")
        .sort(
          (a, b) =>
            getBatchTimestamp(a, order) -
            getBatchTimestamp(b, order)
        )[0];

      if (pendingBatch) {
        return {
          order,
          batch: pendingBatch,
        };
      }
    }

    return null;
  }, [sortedOrders]);

  // DASHBOARD STATISTICS

  const pending = orders.filter(
    (order) => order.status === "Pending"
  ).length;

  const preparing = orders.filter(
    (order) => order.status === "Preparing"
  ).length;

  const ready = orders.filter(
    (order) => order.status === "Ready"
  ).length;

  const pendingBatches = orders.reduce(
    (total, order) =>
      total +
      getOrderBatches(order).filter(
        (batch) => batch.status === "Pending"
      ).length,
    0
  );

  const delayedBatches = orders.reduce(
    (total, order) =>
      total +
      getOrderBatches(order).filter(
        (batch) =>
          batch.status === "Pending" &&
          getBatchAgeMinutes(batch, order, now) >=
            DELAY_WARNING_MINUTES
      ).length,
    0
  );

  // PRINT KOT

  const handlePrintKOT = async (
    order: Order,
    batch: OrderBatch,
    batchNumber: number
  ) => {
    const printKey = `${order.id}-${batch.id}`;

    if (printingBatchId) return;

    try {
      setPrintingBatchId(printKey);

      const printer =
        window.IminPrintInstance ??
        (window.IminPrintReady
          ? await window.IminPrintReady
          : null);

      if (
        !printer ||
        typeof printer.printText !== "function"
      ) {
        alert(
          "iMin printer is not available. Check the printer connection and reload the Kitchen Dashboard."
        );
        return;
      }

      printer.setPageFormat?.(1);
      printer.setTextWidth?.(384);
      printer.setTextLineSpacing?.(1);
      printer.setTextTypeface?.(0);

      const printText = (
        text: string,
        alignment = 0,
        size = 20,
        bold = false
      ) => {
        printer.setAlignment?.(alignment);
        printer.setTextSize?.(size);
        printer.setTextStyle?.(bold ? 1 : 0);
        printer.printText?.(`${text}\n`, 0);
      };

      printText("REDDY'S KITCHEN", 1, 30, true);
      printText("KITCHEN ORDER TICKET", 1, 22, true);
      printText("--------------------------------", 0, 20);

      printText(`TABLE: ${order.table}`, 0, 26, true);

      printText(
        `ORDER: ${String(order.id).slice(-6).toUpperCase()}`,
        0,
        20,
        true
      );

      printText(`BATCH: ${batchNumber}`, 0, 20, true);
      printText(
        new Date(batch.createdAt).toLocaleString(),
        0,
        18
      );

      printText("--------------------------------", 0, 20);
      printText("ITEMS", 0, 22, true);
      printText("--------------------------------", 0, 20);

      batch.items.forEach((item) => {
        printText(item.name, 0, 22, true);
        printText(`Quantity: ${item.quantity}`, 0, 20);
      });

      printText("--------------------------------", 0, 20);

      if (order.instructions?.trim()) {
        printText("SPECIAL INSTRUCTIONS", 0, 21, true);
        printText(order.instructions.trim(), 0, 20);
        printText("--------------------------------", 0, 20);
      }

      printText("END OF KOT", 1, 22, true);
      printer.printAndFeedPaper?.(100);
    } catch (error) {
      console.error("KOT printing failed:", error);

      alert(
        "KOT printing failed. Please check the iMin printer and try again."
      );
    } finally {
      setPrintingBatchId(null);
    }
  };

  // UPDATE BATCH STATUS

  const handleBatchStatusChange = async (
    orderId: string,
    batchId: string,
    status: OrderStatus
  ) => {
    try {
      await kitchenService.updateBatchStatus(
        orderId,
        batchId,
        status
      );

      if (status === "Preparing") {
        stopOrderSound();
      }
    } catch (error) {
      console.error(error);
      alert("Failed to update order batch.");
    }
  };

  // LEGACY ORDER STATUS

  const handleLegacyStatusChange = async (
    orderId: string,
    status: OrderStatus
  ) => {
    try {
      await kitchenService.updateStatus(
        orderId,
        status
      );

      if (status === "Preparing") {
        stopOrderSound();
      }
    } catch (error) {
      console.error(error);
      alert("Failed to update order.");
    }
  };

  // STATUS UPDATE ROUTER

  const updateBatch = (
    order: Order,
    batch: OrderBatch,
    status: OrderStatus
  ) => {
    if (batch.id === "legacy") {
      handleLegacyStatusChange(order.id, status);
      return;
    }

    handleBatchStatusChange(
      order.id,
      batch.id,
      status
    );
  };

  // LOADING

  if (loading) {
    return (
      <div className="min-h-screen bg-[#250910] text-[#fff3e5] flex flex-col items-center justify-center gap-4">
        <div className="h-12 w-12 rounded-full border-4 border-[#713044] border-t-[#e7bd68] animate-spin" />
        <p className="text-lg font-semibold text-[#e7bd68]">
          Loading Kitchen...
        </p>
      </div>
    );
  }

  // KITCHEN DASHBOARD

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#250910] via-[#310b17] to-[#18060b] text-[#fff3e5] p-4 sm:p-6">

      {/* HEADER */}

      <header className="mb-8 border-b border-[#713044] pb-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs uppercase tracking-[0.3em] text-[#e7bd68] font-bold mb-2">
              REDDY'S KITCHEN
            </p>

            <h1 className="text-3xl sm:text-4xl font-black text-transparent bg-clip-text bg-gradient-to-r from-red-200 via-red-400 to-amber-300">
              🍳 Kitchen Dashboard
            </h1>

            <p className="text-[#c8aeb4] mt-2">
              Smart queue and live kitchen preparation
            </p>
          </div>

          <div className="px-4 py-2 rounded-full border border-green-500/30 bg-green-500/10 text-green-300 text-sm font-semibold">
            <span className="inline-block w-2 h-2 rounded-full bg-green-400 mr-2 animate-pulse" />
            LIVE ORDERS
          </div>
        </div>
      </header>

      {/* STATS */}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">

        <div className="bg-[#35101a] rounded-2xl p-5 border border-amber-500/30 shadow-lg shadow-black/20">
          <p className="text-amber-300 font-semibold">
            Pending Orders
          </p>
          <p className="text-4xl font-black text-amber-400 mt-3">
            {pending}
          </p>
          <p className="text-xs text-[#c8aeb4] mt-2">
            Waiting for acceptance
          </p>
        </div>

        <div className="bg-[#35101a] rounded-2xl p-5 border border-blue-500/30 shadow-lg shadow-black/20">
          <p className="text-blue-300 font-semibold">
            Preparing
          </p>
          <p className="text-4xl font-black text-blue-300 mt-3">
            {preparing}
          </p>
          <p className="text-xs text-[#c8aeb4] mt-2">
            Currently being prepared
          </p>
        </div>

        <div className="bg-[#35101a] rounded-2xl p-5 border border-green-500/30 shadow-lg shadow-black/20">
          <p className="text-green-300 font-semibold">
            Ready
          </p>
          <p className="text-4xl font-black text-green-300 mt-3">
            {ready}
          </p>
          <p className="text-xs text-[#c8aeb4] mt-2">
            Ready to serve
          </p>
        </div>

        <div className="bg-[#35101a] rounded-2xl p-5 border border-red-500/30 shadow-lg shadow-black/20">
          <p className="text-red-300 font-semibold">
            Delayed Batches
          </p>
          <p className="text-4xl font-black text-red-300 mt-3">
            {delayedBatches}
          </p>
          <p className="text-xs text-[#c8aeb4] mt-2">
            Waiting 15 minutes or more
          </p>
        </div>

      </div>

      {/* NEXT UP */}

      {nextUp && (
        <section className="mb-8 rounded-2xl border border-[#e7bd68]/50 bg-gradient-to-r from-[#650d1c] to-[#451421] p-5 sm:p-6 shadow-lg shadow-black/20">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-xs uppercase tracking-[0.2em] font-bold text-[#e7bd68]">
                NEXT UP · PRIORITY QUEUE
              </p>

              <h2 className="text-2xl sm:text-3xl font-black text-white mt-2">
                Table {nextUp.order.table}
              </h2>

              <p className="text-red-100/80 mt-1">
                {nextUp.order.customerName} · Batch{" "}
                {getOrderBatches(nextUp.order).findIndex(
                  (batch) => batch.id === nextUp.batch.id
                ) + 1}
              </p>
            </div>

            <div className="text-right">
              <p className="text-sm text-red-100/80">
                Waiting time
              </p>

              <p className="text-2xl font-black text-[#e7bd68] mt-1">
                {formatElapsed(
                  getBatchAgeMinutes(
                    nextUp.batch,
                    nextUp.order,
                    now
                  )
                )}
              </p>

              <p className="text-xs text-red-100/70 mt-1">
                {pendingBatches} pending batch
                {pendingBatches === 1 ? "" : "es"} in queue
              </p>
            </div>
          </div>
        </section>
      )}

      {/* QUEUE INFORMATION */}

      <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <div>
          <h2 className="text-xl sm:text-2xl font-black text-[#fff3e5]">
            Kitchen Order Queue
          </h2>
          <p className="text-sm text-[#c8aeb4] mt-1">
            Oldest pending batches are prioritised automatically.
          </p>
        </div>

        <div className="flex flex-wrap gap-2 text-xs font-bold">
          <span className="px-3 py-2 rounded-lg bg-amber-500/10 text-amber-300 border border-amber-500/30">
            Pending
          </span>
          <span className="px-3 py-2 rounded-lg bg-blue-500/10 text-blue-300 border border-blue-500/30">
            Preparing
          </span>
          <span className="px-3 py-2 rounded-lg bg-green-500/10 text-green-300 border border-green-500/30">
            Ready
          </span>
        </div>
      </div>

      {/* ORDERS */}

      {sortedOrders.length === 0 ? (
        <div className="text-center mt-8 bg-[#35101a] border border-[#713044] rounded-2xl p-10">
          <div className="text-5xl mb-4">🍽️</div>

          <h2 className="text-2xl font-bold text-[#fff3e5]">
            No Orders Yet
          </h2>

          <p className="text-[#c8aeb4] mt-3">
            Waiting for customers...
          </p>
        </div>
      ) : (
        <div className="space-y-6">

          {sortedOrders.map((order) => {
            const batches = getOrderBatches(order);

            const getStatusStyle = (
              status: OrderStatus
            ) => {
              switch (status) {
                case "Pending":
                  return "bg-amber-500/15 text-amber-300 border-amber-500/40";
                case "Preparing":
                  return "bg-blue-500/15 text-blue-300 border-blue-500/40";
                case "Ready":
                  return "bg-green-500/15 text-green-300 border-green-500/40";
                default:
                  return "bg-[#713044]/40 text-[#e7bd68] border-[#e7bd68]/30";
              }
            };

            return (
              <div
                key={order.id}
                className="bg-[#35101a] rounded-2xl p-4 sm:p-6 border border-[#713044] shadow-xl shadow-black/20"
              >

                {/* ORDER HEADER */}

                <div className="flex flex-wrap justify-between items-start gap-4">
                  <div>
                    <p className="text-xs uppercase tracking-widest text-[#e7bd68] font-bold mb-2">
                      CUSTOMER ORDER
                    </p>

                    <h2 className="text-2xl sm:text-3xl font-black text-[#fff3e5]">
                      Table {order.table}
                    </h2>

                    <p className="text-[#c8aeb4] mt-1">
                      {order.customerName}
                    </p>

                    <p className="text-sm text-[#a98b94] mt-2">
                      {new Date(order.createdAt).toLocaleString()}
                    </p>
                  </div>

                  <span
                    className={`px-4 py-2 rounded-full border text-sm font-bold ${getStatusStyle(order.status)}`}
                  >
                    {order.status}
                  </span>
                </div>

                {/* BATCHES */}

                <div className="mt-6 space-y-4">

                  {batches.map((batch, index) => {
                    const printKey =
                      `${order.id}-${batch.id}`;

                    const waitingMinutes =
                      getBatchAgeMinutes(
                        batch,
                        order,
                        now
                      );

                    const isDelayed =
                      batch.status === "Pending" &&
                      waitingMinutes >=
                        DELAY_WARNING_MINUTES;

                    const isNextUp =
                      nextUp?.order.id === order.id &&
                      nextUp?.batch.id === batch.id;

                    return (
                      <div
                        key={batch.id}
                        className={`rounded-xl p-4 sm:p-5 border ${
                          isDelayed
                            ? "bg-red-950/30 border-red-500/60"
                            : isNextUp
                              ? "bg-[#451421] border-[#e7bd68]/60"
                              : "bg-[#250910]/80 border-[#713044]"
                        }`}
                      >

                        {/* BATCH HEADER */}

                        <div className="flex flex-wrap justify-between items-center gap-3">

                          <div>
                            <div className="flex flex-wrap items-center gap-3">
                              <h4 className="text-lg font-bold text-[#fff3e5]">
                                Batch {index + 1}
                              </h4>

                              {index > 0 && (
                                <span className="px-3 py-1 rounded-full bg-orange-500/15 border border-orange-500/40 text-orange-300 text-xs font-bold uppercase tracking-wide">
                                  NEW ADDITION
                                </span>
                              )}

                              {isNextUp && (
                                <span className="px-3 py-1 rounded-full bg-[#e7bd68]/15 border border-[#e7bd68]/50 text-[#e7bd68] text-xs font-black uppercase">
                                  NEXT UP
                                </span>
                              )}

                              {isDelayed && (
                                <span className="px-3 py-1 rounded-full bg-red-500/15 border border-red-500/50 text-red-300 text-xs font-black uppercase">
                                  DELAYED
                                </span>
                              )}
                            </div>

                            <p className="text-sm text-[#a98b94] mt-1">
                              {new Date(
                                batch.createdAt
                              ).toLocaleString()}
                            </p>
                          </div>

                          <span
                            className={`px-4 py-2 rounded-full border text-sm font-bold ${getStatusStyle(batch.status)}`}
                          >
                            {batch.status}
                          </span>
                        </div>

                        {/* WAITING TIMER */}

                        {batch.status !== "Completed" && (
                          <div className={`mt-4 flex flex-wrap items-center justify-between gap-2 rounded-lg px-3 py-2 ${
                            isDelayed
                              ? "bg-red-500/10 text-red-300"
                              : "bg-[#35101a] text-[#c8aeb4]"
                          }`}>
                            <span className="text-sm font-semibold">
                              {batch.status === "Pending"
                                ? "Waiting for acceptance"
                                : batch.status === "Preparing"
                                  ? "Preparation started"
                                  : "Preparation finished"}
                            </span>

                            <span className="text-sm font-black">
                              {formatElapsed(waitingMinutes)}
                            </span>
                          </div>
                        )}

                        {/* ITEMS */}

                        <div className="mt-5 space-y-3">
                          {batch.items.map((item) => (
                            <div
                              key={item.id}
                              className="flex justify-between items-center gap-3 border-b border-[#713044]/50 pb-3 last:border-0"
                            >
                              <span className="font-semibold text-[#fff3e5]">
                                {item.name} × {item.quantity}
                              </span>

                              <span className="text-[#e7bd68] font-bold whitespace-nowrap">
                                ₹{item.price * item.quantity}
                              </span>
                            </div>
                          ))}
                        </div>

                        {/* KITCHEN ACTIONS */}

                        <div className="flex flex-wrap justify-end gap-3 mt-5">

                          <button
                            type="button"
                            disabled={printingBatchId !== null}
                            onClick={() =>
                              handlePrintKOT(
                                order,
                                batch,
                                index + 1
                              )
                            }
                            className="bg-[#451421] hover:bg-[#5a1a2b] border border-[#e7bd68]/30 text-[#e7bd68] disabled:opacity-50 disabled:cursor-not-allowed px-5 py-3 rounded-xl font-semibold transition"
                          >
                            {printingBatchId === printKey
                              ? "Printing..."
                              : "🖨️ Print KOT"}
                          </button>

                          {batch.status === "Pending" && (
                            <button
                              type="button"
                              onClick={() =>
                                updateBatch(
                                  order,
                                  batch,
                                  "Preparing"
                                )
                              }
                              className="bg-gradient-to-r from-blue-700 to-blue-600 hover:from-blue-600 hover:to-blue-500 text-white px-6 py-3 rounded-xl font-bold shadow-lg transition active:scale-95"
                            >
                              ✓ Accept Order
                            </button>
                          )}

                          {batch.status === "Preparing" && (
                            <button
                              type="button"
                              onClick={() =>
                                updateBatch(
                                  order,
                                  batch,
                                  "Ready"
                                )
                              }
                              className="bg-gradient-to-r from-green-700 to-green-600 hover:from-green-600 hover:to-green-500 text-white px-6 py-3 rounded-xl font-bold shadow-lg transition active:scale-95"
                            >
                              ✓ Mark Ready
                            </button>
                          )}

                        </div>
                      </div>
                    );
                  })}

                </div>

                {/* INSTRUCTIONS */}

                {order.instructions && (
                  <div className="mt-6 bg-[#451421]/60 border border-amber-500/20 rounded-xl p-4">
                    <p className="font-bold text-amber-300">
                      📝 Special Instructions
                    </p>

                    <p className="mt-2 text-[#fff3e5]">
                      {order.instructions}
                    </p>
                  </div>
                )}

                {/* TOTAL */}

                <div className="border-t border-[#713044] mt-6 pt-5 flex justify-between items-center">
                  <span className="text-lg font-bold text-[#c8aeb4]">
                    Order Total
                  </span>

                  <span className="text-2xl font-black text-[#e7bd68]">
                    ₹{order.total}
                  </span>
                </div>

              </div>
            );
          })}

        </div>
      )}

    </div>
  );
}

export default KitchenPage;
