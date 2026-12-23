
import { useEffect, useState } from "react";
import toast from "react-hot-toast";

import {
  Banknote,
  Smartphone,
  CheckCircle,
  Clock,
  Printer,
} from "lucide-react";

import AdminLayout from "../../components/admin/AdminLayout";
import Loading from "../../components/ui/Loading";

import { orderService } from "../../services/orderService";

import type {
  Order,
  PaymentMethod,
} from "../../types/order";

// =========================================
// IMIN PRINTER TYPES
// =========================================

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

    IminPrinter?: new (
      address?: string
    ) => IminPrintInstanceType;

    IminPrintReady?: Promise<
      IminPrintInstanceType | null
    >;
  }
}

function BillingManagement() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);

  const [processingOrder, setProcessingOrder] =
    useState<string | null>(null);

  // =========================================
  // LIVE ORDERS
  // =========================================

  useEffect(() => {
    const unsubscribe =
      orderService.subscribeToOrders((data) => {
        setOrders(data);
        setLoading(false);
      });

    return unsubscribe;
  }, []);

  // =========================================
  // UNPAID ORDERS
  // =========================================

  const unpaidOrders = orders.filter(
    (order) => order.paymentStatus !== "Paid"
  );

  // =========================================
  // PAID ORDERS
  // =========================================

  const paidOrders = orders.filter(
    (order) =>
      order.paymentStatus === "Paid" &&
      order.status !== "Completed"
  );

  // =========================================
  // MARK PAID
  // =========================================

  async function markPaid(
    orderId: string,
    method: PaymentMethod
  ) {
    try {
      setProcessingOrder(orderId);

      await orderService.markOrderPaid(
        orderId,
        method
      );

      toast.success(
        `Payment recorded as ${method}`
      );
    } catch (error) {
      console.error("Payment error:", error);

      toast.error("Failed to record payment");
    } finally {
      setProcessingOrder(null);
    }
  }

  // =========================================
  // MARK UNPAID
  // =========================================

  async function markUnpaid(orderId: string) {
    try {
      setProcessingOrder(orderId);

      await orderService.markOrderUnpaid(orderId);

      toast.success("Payment marked as unpaid");
    } catch (error) {
      console.error("Mark unpaid error:", error);

      toast.error("Failed to update payment");
    } finally {
      setProcessingOrder(null);
    }
  }

  // =========================================
  // PRINT BILL USING IMIN PRINTER
  // =========================================

  async function printBill(order: Order) {
    if (order.paymentStatus !== "Paid") {
      toast.error(
        "Please complete payment before printing the bill."
      );
      return;
    }

    try {
      // Use the same printer connection as POS.
      const printer =
        window.IminPrintInstance ??
        (window.IminPrintReady
          ? await window.IminPrintReady
          : null);

      if (
        !printer ||
        typeof printer.printText !== "function"
      ) {
        toast.error(
          "iMin printer is not available. Check the printer connection and reload Billing & Payments."
        );

        console.error("iMin printer is not ready.");
        return;
      }

      // XeniaMobi 58mm built-in printer.
      printer.setPageFormat?.(1);
      printer.setTextWidth?.(384);
      printer.setTextLineSpacing?.(1);
      printer.setTextTypeface?.(0);

      const printText = (
        value: string,
        alignment = 0,
        size = 20,
        bold = false
      ) => {
        printer.setAlignment?.(alignment);
        printer.setTextSize?.(size);
        printer.setTextStyle?.(bold ? 1 : 0);

        printer.printText?.(`${value}\n`, 0);
      };

      const paymentMethod =
        order.paymentMethod ?? "Cash";

      const orderDate =
        new Date(order.createdAt).toLocaleString(
          "en-IN"
        );

      const paidDate = order.paidAt
        ? new Date(order.paidAt).toLocaleString(
            "en-IN"
          )
        : orderDate;

      // HEADER
      printText(
        "REDDY'S KITCHEN",
        1,
        30,
        true
      );

      printText(
        "RESTAURANT BILL",
        1,
        22
      );

      printText(
        "PAID",
        1,
        24,
        true
      );

      printText(
        "--------------------------------",
        0,
        18
      );

      // ORDER DETAILS
      printText(
        `TABLE: #${order.table}`,
        0,
        20,
        true
      );

      printText(
        `CUSTOMER: ${order.customerName || "Guest"}`,
        0,
        18
      );

      printText(
        `ORDER: ${orderDate}`,
        0,
        16
      );

      printText(
        `PAID: ${paidDate}`,
        0,
        16
      );

      printText(
        `METHOD: ${paymentMethod}`,
        0,
        18
      );

      printText(
        `ORDER ID: ${order.id}`,
        0,
        16
      );

      printText(
        "--------------------------------",
        0,
        18
      );

      // ITEM TABLE
      const widths = [20, 5, 7];
      const alignments = [0, 1, 2];
      const sizes = [18, 18, 18];

      if (
        typeof printer.printColumnsText ===
        "function"
      ) {
        printer.printColumnsText(
          ["ITEM", "QTY", "AMOUNT"],
          widths,
          alignments,
          384,
          sizes
        );

        printer.printAndLineFeed?.();

        for (const item of order.items) {
          const itemName = String(item.name)
            .replace(/\s+/g, " ")
            .trim()
            .slice(0, 20);

          const amount =
            item.price * item.quantity;

          printer.printColumnsText(
            [
              itemName,
              String(item.quantity),
              `₹${amount.toFixed(2)}`
            ],
            widths,
            alignments,
            384,
            sizes
          );

          printer.printAndLineFeed?.();
        }
      } else {
        // Compatibility fallback.
        for (const item of order.items) {
          printText(
            String(item.name).slice(0, 28),
            0,
            18
          );

          printText(
            `Qty: ${item.quantity}    ₹${(
              item.price * item.quantity
            ).toFixed(2)}`,
            0,
            18
          );
        }
      }

      // TOTAL
      printText(
        "--------------------------------",
        0,
        18
      );

      printText(
        `TOTAL: ₹${order.total.toFixed(2)}`,
        2,
        26,
        true
      );

      printText(
        `PAYMENT: ${paymentMethod} - PAID`,
        1,
        18,
        true
      );

      printText(
        "--------------------------------",
        0,
        18
      );

      // FOOTER
      printText(
        "Thank you for dining with us!",
        1,
        18,
        true
      );

      printText(
        "Please visit again.",
        1,
        18
      );

      // Extra paper for tearing.
      printer.printAndFeedPaper?.(100);

      toast.success("Bill sent to iMin printer.");

    } catch (error) {
      console.error(
        "iMin billing print error:",
        error
      );

      toast.error(
        "Unable to print the bill on the iMin printer."
      );
    }
  }

  // =========================================
  // LOADING
  // =========================================

  if (loading) {
    return <Loading />;
  }

  // =========================================
  // PAGE
  // =========================================

  return (
    <AdminLayout title="Billing & Payments">

      {/* HEADER */}

      <div className="mb-8">

        <h1 className="text-3xl font-bold">
          Billing & Payments
        </h1>

        <p className="text-gray-400 mt-2">
          Collect payments after the
          order has been served.
        </p>

      </div>

      {/* SUMMARY */}

      <div className="grid grid-cols-1 md:grid-cols-3 gap-5 mb-8">

        <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-6">

          <p className="text-gray-400">
            Awaiting Payment
          </p>

          <p className="text-3xl font-bold text-red-400 mt-2">
            {unpaidOrders.length}
          </p>

        </div>

        <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-6">

          <p className="text-gray-400">
            Paid / Active
          </p>

          <p className="text-3xl font-bold text-green-400 mt-2">
            {paidOrders.length}
          </p>

        </div>

        <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-6">

          <p className="text-gray-400">
            Payment Pending Value
          </p>

          <p className="text-3xl font-bold text-yellow-400 mt-2">
            ₹
            {unpaidOrders.reduce(
              (sum, order) =>
                sum + order.total,
              0
            )}
          </p>

        </div>

      </div>

      {/* PAYMENT PENDING */}

      <div className="mb-10">

        <h2 className="text-2xl font-bold mb-5">
          Payment Pending
        </h2>

        {unpaidOrders.length === 0 ? (

          <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-10 text-center">

            <CheckCircle
              size={45}
              className="mx-auto text-green-400 mb-3"
            />

            <p className="text-gray-400">
              No pending payments.
            </p>

          </div>

        ) : (

          <div className="space-y-6">

            {unpaidOrders.map((order) => {

              const processing =
                processingOrder === order.id;

              const served =
                order.status === "Completed";

              return (

                <div
                  key={order.id}
                  className={`bg-zinc-900 border rounded-2xl p-6 ${
                    served
                      ? "border-purple-700"
                      : "border-zinc-800"
                  }`}
                >

                  {/* HEADER */}

                  <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-5">

                    <div>

                      <div className="flex items-center gap-3">

                        <h2 className="text-2xl font-bold">
                          Table #{order.table}
                        </h2>

                        {served && (
                          <span className="bg-purple-600 text-white px-3 py-1 rounded-full text-xs font-bold">
                            SERVED
                          </span>
                        )}

                      </div>

                      <p className="text-gray-400 mt-1">
                        {order.customerName}
                      </p>

                      {order.phone && (
                        <p className="text-sm text-gray-500 mt-1">
                          📞 {order.phone}
                        </p>
                      )}

                    </div>

                    <div className="text-left md:text-right">

                      <p className="text-gray-400">
                        Amount Due
                      </p>

                      <p className="text-3xl font-bold text-yellow-400">
                        ₹{order.total}
                      </p>

                      <span className="inline-flex items-center gap-2 mt-2 bg-red-600/20 text-red-400 px-3 py-1 rounded-full text-sm font-semibold">

                        <Clock size={16} />

                        Payment Pending

                      </span>

                    </div>

                  </div>

                  {/* SERVED MESSAGE */}

                  {served && (

                    <div className="mt-6 bg-purple-950/40 border border-purple-700 rounded-xl p-5">

                      <h3 className="text-purple-300 font-bold text-lg">
                        💳 Payment Required
                      </h3>

                      <p className="text-gray-300 mt-2">
                        The order has been
                        served. Please collect
                        payment from the
                        customer.
                      </p>

                      <p className="text-gray-400 text-sm mt-2">
                        Accepted methods:
                        <span className="text-white font-semibold">
                          {" "}Cash
                        </span>
                        {" "}or{" "}
                        <span className="text-white font-semibold">
                          UPI
                        </span>
                      </p>

                    </div>

                  )}

                  {/* ITEMS */}

                  <div className="mt-6 bg-zinc-800 rounded-xl p-5">

                    <h3 className="font-bold mb-4">
                      Bill Items
                    </h3>

                    <div className="space-y-3">

                      {order.items.map((item) => (

                        <div
                          key={item.id}
                          className="flex justify-between text-gray-300"
                        >

                          <span>
                            {item.name} × {item.quantity}
                          </span>

                          <span>
                            ₹
                            {item.price *
                              item.quantity}
                          </span>

                        </div>

                      ))}

                    </div>

                    <div className="border-t border-zinc-700 mt-5 pt-5 flex justify-between">

                      <span className="text-xl font-bold">
                        Total
                      </span>

                      <span className="text-xl font-bold text-yellow-400">
                        ₹{order.total}
                      </span>

                    </div>

                  </div>

                  {/* PAYMENT BUTTONS */}

                  <div className="mt-6">

                    <p className="font-semibold mb-3">
                      Record Payment
                    </p>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">

                      <button
                        disabled={processing}
                        onClick={() =>
                          markPaid(order.id, "Cash")
                        }
                        className="flex items-center justify-center gap-2 bg-green-600 hover:bg-green-700 disabled:bg-zinc-700 py-4 rounded-xl font-bold transition"
                      >

                        <Banknote size={20} />

                        Cash

                      </button>

                      <button
                        disabled={processing}
                        onClick={() =>
                          markPaid(order.id, "UPI")
                        }
                        className="flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-700 disabled:bg-zinc-700 py-4 rounded-xl font-bold transition"
                      >

                        <Smartphone size={20} />

                        UPI

                      </button>

                    </div>

                  </div>

                </div>

              );
            })}

          </div>

        )}

      </div>

      {/* PAID / ACTIVE */}

      {paidOrders.length > 0 && (

        <div>

          <h2 className="text-2xl font-bold mb-5">
            Paid Orders
          </h2>

          <div className="space-y-6">

            {paidOrders.map((order) => {

              const processing =
                processingOrder === order.id;

              return (

                <div
                  key={order.id}
                  className="bg-zinc-900 border border-green-800 rounded-2xl p-6"
                >

                  <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-5">

                    <div>

                      <div className="flex items-center gap-3">

                        <h2 className="text-2xl font-bold">
                          Table #{order.table}
                        </h2>

                        <span className="bg-green-600 text-white px-3 py-1 rounded-full text-xs font-bold">
                          PAID
                        </span>

                      </div>

                      <p className="text-gray-400 mt-1">
                        {order.customerName}
                      </p>

                    </div>

                    <div className="text-left md:text-right">

                      <p className="text-3xl font-bold text-green-400">
                        ₹{order.total}
                      </p>

                      <p className="text-sm text-gray-500 mt-1">
                        {order.paymentMethod}
                      </p>

                    </div>

                  </div>

                  {/* ACTIONS */}

                  <div className="mt-6 flex flex-col sm:flex-row gap-3">

                    <button
                      onClick={() => printBill(order)}
                      className="flex-1 flex items-center justify-center gap-2 bg-white text-black hover:bg-gray-200 py-4 rounded-xl font-bold transition"
                    >

                      <Printer size={20} />

                      Print Bill

                    </button>

                    <button
                      disabled={processing}
                      onClick={() =>
                        markUnpaid(order.id)
                      }
                      className="flex-1 bg-zinc-800 hover:bg-zinc-700 disabled:bg-zinc-700 py-4 rounded-xl font-semibold transition"
                    >
                      Mark Unpaid
                    </button>

                  </div>

                </div>

              );
            })}

          </div>

        </div>

      )}

    </AdminLayout>
  );
}

export default BillingManagement;
