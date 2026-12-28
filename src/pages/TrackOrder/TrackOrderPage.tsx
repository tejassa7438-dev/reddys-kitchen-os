
import {
  useEffect,
  useRef,
  useState,
} from "react";

import {
  useNavigate,
  useParams,
} from "react-router-dom";

import { QRCodeSVG } from "qrcode.react";

import { orderService } from "../../services/orderService";
import OrderFeedbackSection from "../../components/customer/OrderFeedbackSection";

import type { Order } from "../../types/order";

const RESTAURANT_UPI_ID = "Q119977566@ybl";
const RESTAURANT_NAME = "REDDY'S KITCHEN";

function TrackOrderPage() {
  const { orderId } = useParams();
  const navigate = useNavigate();

  const [order, setOrder] = useState<Order | null>(null);
  const [upiError, setUpiError] = useState("");
  const [showQR, setShowQR] = useState(false);

  const previousTrackingStatusRef = useRef<string | null>(null);
  const notificationAudioRef = useRef<HTMLAudioElement | null>(null);

  const playReadySound = () => {
    if (!notificationAudioRef.current) {
      notificationAudioRef.current = new Audio(
        "/sounds/order-received.mp3"
      );

      notificationAudioRef.current.volume = 1;
      notificationAudioRef.current.loop = false;
    }

    const audio = notificationAudioRef.current;

    audio.currentTime = 0;

    audio.play().catch((error) => {
      console.log("Ready notification sound could not play:", error);
    });
  };

  const stopReadySound = () => {
    if (!notificationAudioRef.current) return;

    notificationAudioRef.current.pause();
    notificationAudioRef.current.currentTime = 0;
  };

  useEffect(() => {
    if (!orderId) return;

    previousTrackingStatusRef.current = null;

    const unsubscribe = orderService.subscribeToOrder(
      orderId,
      (data) => setOrder(data)
    );

    return () => unsubscribe();
  }, [orderId]);

  useEffect(() => {
    if (!order) return;

    if (
      order.status === "Completed" &&
      order.paymentStatus === "Paid"
    ) {
      localStorage.removeItem("activeOrderId");

      localStorage.removeItem(
        `activeOrderId_table_${order.table}`
      );
    }
  }, [order]);

  const trackingStatus =
    !order
      ? null
      : order.status === "Completed"
        ? "Completed"
        : order.batches && order.batches.length > 0
          ? order.batches.some(
              (batch) => batch.status === "Pending"
            )
            ? "Pending"
            : order.batches.some(
                (batch) => batch.status === "Preparing"
              )
              ? "Preparing"
              : "Ready"
          : order.status;

  const kitchenHasAccepted =
    !!order &&
    (
      order.status === "Preparing" ||
      !!order.batches?.some(
        (batch) => batch.status === "Preparing"
      )
    );

  const hasPendingBatches =
    !!order?.batches?.some(
      (batch) => batch.status === "Pending"
    );

  useEffect(() => {
    if (!trackingStatus) return;

    if (
      previousTrackingStatusRef.current !== null &&
      previousTrackingStatusRef.current !== "Ready" &&
      trackingStatus === "Ready"
    ) {
      playReadySound();
    }

    previousTrackingStatusRef.current = trackingStatus;
  }, [trackingStatus]);

  useEffect(() => {
    return () => stopReadySound();
  }, []);

  const getUPIPaymentUrl = () => {
    if (!order) return "";

    const amount = Number(order.total);

    const transactionNote =
      `REDDY'S KITCHEN - Table ${order.table} - Order ${order.id}`;

    return (
      `upi://pay` +
      `?pa=${encodeURIComponent(RESTAURANT_UPI_ID)}` +
      `&pn=${encodeURIComponent(RESTAURANT_NAME)}` +
      `&am=${encodeURIComponent(amount.toFixed(2))}` +
      `&cu=INR` +
      `&tn=${encodeURIComponent(transactionNote)}`
    );
  };

  const handleUPIPayment = () => {
    if (!order) return;

    setUpiError("");

    const amount = Number(order.total);

    if (!Number.isFinite(amount) || amount <= 0) {
      setUpiError("Invalid payment amount.");
      return;
    }

    const upiUrl = getUPIPaymentUrl();

    if (!upiUrl) {
      setUpiError(
        "Unable to create the UPI payment request."
      );
      return;
    }

    window.location.href = upiUrl;
  };

  const handleShowQR = () => {
    if (!order) return;

    setUpiError("");
    setShowQR(true);
  };

  const upiQRValue = order ? getUPIPaymentUrl() : "";

  if (!order) {
    return (
      <div className="min-h-screen bg-[#250910] text-[#fff3e5] flex items-center justify-center px-5">
        <div className="text-center">
          <div className="relative h-16 w-16 mx-auto mb-5">
            <div className="absolute inset-0 rounded-full border-4 border-[#713044]" />

            <div className="absolute inset-0 rounded-full border-4 border-transparent border-t-[#e7bd68] border-r-[#c8102e] animate-spin" />
          </div>

          <h1 className="text-2xl font-bold">
            Loading Order...
          </h1>

          <p className="text-[#c8aeb4] mt-2">
            Please wait while we find your order.
          </p>
        </div>
      </div>
    );
  }

  const getColor = () => {
    switch (trackingStatus) {
      case "Pending":
        return "text-amber-400";

      case "Preparing":
        return "text-blue-300";

      case "Ready":
        return "text-green-400";

      case "Completed":
        return "text-[#e7bd68]";

      default:
        return "text-[#fff3e5]";
    }
  };

  const paymentPending =
    order.status === "Completed" &&
    order.paymentStatus !== "Paid";

  const progressWidth =
    trackingStatus === "Pending"
      ? "0%"
      : trackingStatus === "Preparing"
        ? "28%"
        : trackingStatus === "Ready"
          ? "62%"
          : trackingStatus === "Completed"
            ? "84%"
            : "0%";

  const stages = [
    {
      name: "Pending",
      color: "bg-amber-400",
      active: [
        "Pending",
        "Preparing",
        "Ready",
        "Completed",
      ].includes(trackingStatus || ""),
    },
    {
      name: "Preparing",
      color: "bg-blue-400",
      active: [
        "Preparing",
        "Ready",
        "Completed",
      ].includes(trackingStatus || ""),
    },
    {
      name: "Ready",
      color: "bg-green-400",
      active: [
        "Ready",
        "Completed",
      ].includes(trackingStatus || ""),
    },
    {
      name: "Completed",
      color: "bg-[#e7bd68]",
      active: trackingStatus === "Completed",
    },
  ];

  return (
    <div className="min-h-screen bg-gradient-to-b from-[#250910] via-[#300c17] to-[#1b070d] text-[#fff3e5] flex flex-col items-center px-4 sm:px-5 py-8 sm:py-10">

      {/* HEADER */}

      <div className="text-center">
        <div className="flex items-center justify-center gap-3 mb-3">
          <span className="h-px w-8 bg-gradient-to-r from-transparent to-amber-400" />

          <span className="text-amber-300 text-[10px] sm:text-xs tracking-[0.3em] uppercase font-semibold">
            Fresh • Hygienic • Delicious
          </span>

          <span className="h-px w-8 bg-gradient-to-l from-transparent to-amber-400" />
        </div>

        <h1 className="text-4xl sm:text-5xl font-black tracking-tight text-transparent bg-clip-text bg-gradient-to-b from-red-100 via-red-300 to-red-500">
          REDDY'S KITCHEN
        </h1>

        <p className="text-[#c8aeb4] mt-3 text-sm sm:text-base">
          Live Order Tracking
        </p>
      </div>

      {/* ORDER CARD */}

      <div className="bg-[#35101a] rounded-3xl mt-8 sm:mt-10 p-5 sm:p-8 w-full max-w-2xl border border-[#713044] shadow-2xl shadow-black/30">

        {/* TABLE */}

        <div className="flex justify-between items-center gap-3">
          <div>
            <p className="text-[#c8aeb4] text-xs uppercase tracking-widest">
              Your order
            </p>

            <h2 className="text-3xl font-black mt-1">
              Table {order.table}
            </h2>
          </div>

          <div className="bg-[#650d1c] border border-[#e7bd68]/30 rounded-xl px-3 py-2 text-center">
            <span className="block text-[#e7bd68] text-xs font-semibold">
              ORDER
            </span>

            <span className="text-sm font-bold text-white">
              #{order.id.slice(-6)}
            </span>
          </div>
        </div>

        {/* CUSTOMER */}

        <p className="mt-5 text-base sm:text-lg text-[#c8aeb4]">
          Customer:{" "}
          <span className="text-[#e7bd68] font-semibold">
            {order.customerName}
          </span>
        </p>

        {/* CURRENT STATUS */}

        <div className="mt-8 bg-[#250910] border border-[#713044] rounded-2xl p-5">
          <p className="text-sm text-[#c8aeb4] uppercase tracking-widest font-semibold">
            Current Status
          </p>

          <h1 className={`text-4xl sm:text-5xl font-black mt-3 ${getColor()}`}>
            {trackingStatus}
          </h1>

          <p className="text-[#c8aeb4] text-xs mt-3">
            Your order status updates automatically.
          </p>
        </div>

        {/* KITCHEN ACCEPTANCE */}

        {kitchenHasAccepted && (
          <div className="mt-6 bg-green-950/40 border border-green-700/60 rounded-2xl p-5">
            <p className="text-green-400 text-lg sm:text-xl font-bold">
              ✓ Order accepted by Reddy's Kitchen
            </p>

            <p className="text-green-100/90 mt-2 text-sm sm:text-base">
              Our kitchen has accepted your order and is preparing your food now.
            </p>

            {hasPendingBatches && (
              <p className="text-amber-300 text-sm mt-3">
                Some additional items are still waiting for kitchen acceptance.
              </p>
            )}

            <p className="text-green-200/60 text-xs mt-3">
              Your order status updates automatically.
            </p>
          </div>
        )}

        {/* PAYMENT PENDING */}

        {paymentPending && (
          <div className="mt-8 bg-[#451421] border border-amber-500/40 rounded-2xl p-5">
            <p className="text-amber-300 text-xl font-bold">
              💳 Payment Pending
            </p>

            <p className="text-[#c8aeb4] mt-2">
              Your order has been served. Please complete your payment.
            </p>

            <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={handleUPIPayment}
                className="bg-gradient-to-r from-green-700 to-green-600 hover:from-green-600 hover:to-green-500 text-white px-4 py-4 rounded-xl font-bold transition active:scale-[0.98]"
              >
                💳 Pay with any UPI app
              </button>

              <button
                type="button"
                onClick={handleShowQR}
                className="bg-[#250910] hover:bg-[#650d1c] border border-[#713044] text-[#fff3e5] px-4 py-4 rounded-xl font-bold transition active:scale-[0.98]"
              >
                📷 Show UPI QR
              </button>
            </div>

            {/* QR CODE */}

            {showQR && (
              <div className="mt-6 bg-white rounded-2xl p-6 text-center">
                <p className="text-zinc-900 font-bold text-xl">
                  Scan to Pay
                </p>

                <p className="text-zinc-600 text-sm mt-1">
                  ₹{order.total}
                </p>

                <div className="mt-5 flex justify-center">
                  <QRCodeSVG
                    value={upiQRValue}
                    size={240}
                    bgColor="#ffffff"
                    fgColor="#000000"
                    level="M"
                    includeMargin
                  />
                </div>

                <p className="text-zinc-500 text-xs mt-4 break-all">
                  {RESTAURANT_UPI_ID}
                </p>

                <p className="text-zinc-500 text-xs mt-2">
                  Scan this QR with any supported UPI app to pay.
                </p>
              </div>
            )}

            {/* CASH */}

            <div className="mt-4">
              <div className="inline-flex bg-green-600/10 border border-green-700/60 text-green-400 px-4 py-2 rounded-xl font-semibold text-sm">
                💵 Cash available at counter
              </div>
            </div>

            {/* ERROR */}

            {upiError && (
              <div className="mt-4 bg-red-950/50 border border-red-700 text-red-300 rounded-xl p-3 text-sm">
                {upiError}
              </div>
            )}

            {/* AMOUNT */}

            <div className="mt-5 border-t border-[#713044] pt-4">
              <p className="text-sm text-[#c8aeb4]">
                Amount Due
              </p>

              <p className="text-3xl font-black text-[#e7bd68]">
                ₹{order.total}
              </p>
            </div>
          </div>
        )}

        {/* PAYMENT COMPLETED */}

        {order.paymentStatus === "Paid" && (
          <div className="mt-8 bg-green-950/40 border border-green-700/60 rounded-xl p-5">
            <p className="text-green-400 text-xl font-bold">
              ✓ Payment Completed
            </p>

            <p className="text-[#c8aeb4] mt-2">
              Payment received successfully.
            </p>

            {order.paymentMethod && (
              <p className="text-sm text-[#c8aeb4] mt-2">
                Payment method:{" "}
                <span className="text-[#fff3e5] font-semibold">
                  {order.paymentMethod}
                </span>
              </p>
            )}
          </div>
        )}

        {/* STATUS PROGRESS */}

        <div className="mt-9">
          <div className="grid grid-cols-4 gap-1">
            {stages.map((stage) => (
              <div key={stage.name} className="text-center">
                <div className="flex justify-center mb-2">
                  <div
                    className={`w-3.5 h-3.5 rounded-full ${
                      stage.active
                        ? stage.color
                        : "bg-[#713044]"
                    }`}
                  />
                </div>

                <p
                  className={`text-[10px] sm:text-sm font-bold ${
                    stage.active
                      ? "text-[#fff3e5]"
                      : "text-[#a98b94]"
                  }`}
                >
                  {stage.name}
                </p>
              </div>
            ))}
          </div>

          <div className="relative mt-3 mx-[8%]">
            <div className="h-2 bg-[#250910] border border-[#713044] rounded-full w-full overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#a5102b] via-[#c8102e] to-[#e7bd68] transition-all duration-700"
                style={{ width: progressWidth }}
              />
            </div>
          </div>
        </div>

        {/* ORDERED ITEMS */}

        <div className="mt-10">
          <h3 className="text-xl sm:text-2xl font-bold mb-5">
            Ordered Items
          </h3>

          <div className="space-y-3">
            {order.items.map((item) => (
              <div
                key={item.id}
                className="flex justify-between gap-3 py-3 border-b border-[#713044]/60"
              >
                <span className="text-[#fff3e5] text-sm sm:text-base">
                  {item.name} × {item.quantity}
                </span>

                <span className="text-[#e7bd68] font-semibold whitespace-nowrap">
                  ₹{item.price * item.quantity}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* TOTAL */}

        <div className="border-t border-[#713044] mt-7 pt-6 flex justify-between items-center">
          <span className="text-xl sm:text-2xl font-bold">
            Total
          </span>

          <span className="text-2xl sm:text-3xl font-black text-[#e7bd68]">
            ₹{order.total}
          </span>
        </div>

        {/* COMPLETED MESSAGE */}

        {trackingStatus === "Completed" && (
          <div className="mt-8 bg-green-950/40 border border-green-700/60 rounded-xl p-5 text-center">
            <p className="text-green-400 text-xl font-bold">
              🎉 Order Completed!
            </p>

            <p className="text-[#c8aeb4] mt-2">
              Thank you for dining with REDDY'S KITCHEN.
            </p>
          </div>
        )}

        {/* CUSTOMER FEEDBACK */}

        <OrderFeedbackSection order={order} />

      </div>

      {/* BACK HOME */}

      <button
        type="button"
        onClick={() => navigate("/")}
        className="mt-8 bg-gradient-to-r from-red-700 to-red-600 hover:from-red-600 hover:to-red-500 text-white px-8 py-4 rounded-xl font-bold border border-red-400/20 shadow-lg shadow-red-950/40 transition active:scale-[0.98]"
      >
        ← Back Home
      </button>
    </div>
  );
}

export default TrackOrderPage;
