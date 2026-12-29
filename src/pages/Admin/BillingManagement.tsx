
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
import { billingOrderService } from "../../services/billingOrderService";

import type { Order, PaymentMethod } from "../../types/order";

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

function BillingManagement() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [processingOrder, setProcessingOrder] = useState<string | null>(null);

  useEffect(() => {
    const unsubscribe = billingOrderService.subscribe((data) => {
      setOrders(data);
      setLoading(false);
    });

    return unsubscribe;
  }, []);

  const unpaidOrders = orders.filter(
    (order) => order.paymentStatus !== "Paid"
  );

  const paidOrders = orders.filter(
    (order) =>
      order.paymentStatus === "Paid" &&
      order.status !== "Completed"
  );

  async function markPaid(orderId: string, method: PaymentMethod) {
    try {
      setProcessingOrder(orderId);
      await orderService.markOrderPaid(orderId, method);
      toast.success(`Payment recorded as ${method}`);
    } catch (error) {
      console.error("Payment error:", error);
      toast.error("Failed to record payment");
    } finally {
      setProcessingOrder(null);
    }
  }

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

  // Existing iMin printer integration preserved.
  async function printBill(order: Order) {
    if (order.paymentStatus !== "Paid") {
      toast.error("Please complete payment before printing the bill.");
      return;
    }

    try {
      const printer =
        window.IminPrintInstance ??
        (window.IminPrintReady ? await window.IminPrintReady : null);

      if (!printer || typeof printer.printText !== "function") {
        toast.error(
          "iMin printer is not available. Check the printer connection and reload Billing & Payments."
        );
        console.error("iMin printer is not ready.");
        return;
      }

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

      const paymentMethod = order.paymentMethod ?? "Cash";

      const orderDate = new Date(order.createdAt).toLocaleString("en-IN");

      const paidDate = order.paidAt
        ? new Date(order.paidAt).toLocaleString("en-IN")
        : orderDate;

      printText("REDDY'S KITCHEN", 1, 30, true);
      printText("RESTAURANT BILL", 1, 22);
      printText("PAID", 1, 24, true);
      printText("--------------------------------", 0, 18);

      printText(`TABLE: #${order.table}`, 0, 20, true);
      printText(`CUSTOMER: ${order.customerName || "Guest"}`, 0, 18);
      printText(`ORDER: ${orderDate}`, 0, 16);
      printText(`PAID: ${paidDate}`, 0, 16);
      printText(`METHOD: ${paymentMethod}`, 0, 18);
      printText(`ORDER ID: ${order.id}`, 0, 16);
      printText("--------------------------------", 0, 18);

      const widths = [20, 5, 7];
      const alignments = [0, 1, 2];
      const sizes = [18, 18, 18];

      if (typeof printer.printColumnsText === "function") {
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

          const amount = item.price * item.quantity;

          printer.printColumnsText(
            [itemName, String(item.quantity), `₹${amount.toFixed(2)}`],
            widths,
            alignments,
            384,
            sizes
          );

          printer.printAndLineFeed?.();
        }
      } else {
        for (const item of order.items) {
          printText(String(item.name).slice(0, 28), 0, 18);
          printText(
            `Qty: ${item.quantity}    ₹${(
              item.price * item.quantity
            ).toFixed(2)}`,
            0,
            18
          );
        }
      }

      printText("--------------------------------", 0, 18);
      printText(`TOTAL: ₹${order.total.toFixed(2)}`, 2, 26, true);
      printText(`PAYMENT: ${paymentMethod} - PAID`, 1, 18, true);
      printText("--------------------------------", 0, 18);
      printText("Thank you for dining with us!", 1, 18, true);
      printText("Please visit again.", 1, 18);

      printer.printAndFeedPaper?.(100);

      toast.success("Bill sent to iMin printer.");
    } catch (error) {
      console.error("iMin billing print error:", error);
      toast.error("Unable to print the bill on the iMin printer.");
    }
  }

  if (loading) return <Loading />;

  const panel =
    "bg-[#35101a] border border-[#713044] rounded-2xl p-5 sm:p-6 shadow-lg shadow-black/10";

  const buttonBase =
    "flex items-center justify-center gap-2 py-4 px-4 rounded-xl font-bold transition disabled:opacity-50 disabled:cursor-not-allowed";

  return (
    <AdminLayout title="Billing & Payments">
      <div className="mb-8">
        <p className="text-[#e7bd68] text-xs font-bold tracking-[0.2em] uppercase mb-2">
          Finance & Transactions
        </p>
        <h1 className="text-3xl font-bold text-[#fff3e5]">
          Billing & Payments
        </h1>
        <p className="text-[#c8aeb4] mt-2">
          Collect and manage payments after orders have been served.
        </p>
      </div>

      {/* SUMMARY */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4 mb-9">
        <div className={panel}>
          <div className="flex items-center justify-between">
            <p className="text-[#c8aeb4] font-medium">Awaiting Payment</p>
            <Clock className="text-[#e7bd68]" size={22} />
          </div>
          <p className="text-3xl font-bold text-[#ff7588] mt-3 tabular-nums">
            {unpaidOrders.length}
          </p>
          <p className="text-xs text-[#c8aeb4] mt-1">Unpaid orders</p>
        </div>

        <div className={panel}>
          <div className="flex items-center justify-between">
            <p className="text-[#c8aeb4] font-medium">Paid / Active</p>
            <CheckCircle className="text-emerald-400" size={22} />
          </div>
          <p className="text-3xl font-bold text-emerald-400 mt-3 tabular-nums">
            {paidOrders.length}
          </p>
          <p className="text-xs text-[#c8aeb4] mt-1">Paid orders still active</p>
        </div>

        <div className={panel}>
          <div className="flex items-center justify-between">
            <p className="text-[#c8aeb4] font-medium">Payment Pending Value</p>
            <Banknote className="text-[#e7bd68]" size={22} />
          </div>
          <p className="text-3xl font-bold text-[#e7bd68] mt-3 tabular-nums">
            ₹
            {unpaidOrders
              .reduce((sum, order) => sum + order.total, 0)
              .toFixed(2)}
          </p>
          <p className="text-xs text-[#c8aeb4] mt-1">Total amount to collect</p>
        </div>
      </div>

      {/* PAYMENT PENDING */}
      <section className="mb-10">
        <div className="flex items-center justify-between gap-3 mb-5">
          <div>
            <h2 className="text-2xl font-bold text-[#fff3e5]">
              Payment Pending
            </h2>
            <p className="text-sm text-[#c8aeb4] mt-1">
              Orders that still need payment collection.
            </p>
          </div>
          <span className="rounded-full border border-[#713044] bg-[#451421] px-3 py-1 text-sm font-bold text-[#e7bd68]">
            {unpaidOrders.length}
          </span>
        </div>

        {unpaidOrders.length === 0 ? (
          <div className={`${panel} text-center py-10`}>
            <CheckCircle size={45} className="mx-auto text-emerald-400 mb-3" />
            <p className="text-[#fff3e5] font-semibold">
              No pending payments.
            </p>
            <p className="text-sm text-[#c8aeb4] mt-1">
              All current orders have been paid.
            </p>
          </div>
        ) : (
          <div className="space-y-5">
            {unpaidOrders.map((order) => {
              const processing = processingOrder === order.id;
              const served = order.status === "Completed";

              return (
                <div
                  key={order.id}
                  className={`${panel} ${
                    served ? "border-purple-500/60" : "border-[#713044]"
                  }`}
                >
                  <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-5">
                    <div>
                      <div className="flex flex-wrap items-center gap-3">
                        <h2 className="text-2xl font-bold text-[#fff3e5]">
                          Table #{order.table}
                        </h2>
                        {served && (
                          <span className="bg-purple-500/20 border border-purple-400/40 text-purple-200 px-3 py-1 rounded-full text-xs font-bold">
                            SERVED
                          </span>
                        )}
                      </div>

                      <p className="text-[#c8aeb4] mt-1">
                        {order.customerName || "Guest"}
                      </p>

                      {order.phone && (
                        <p className="text-sm text-[#c8aeb4] mt-1">
                          Phone: {order.phone}
                        </p>
                      )}
                    </div>

                    <div className="text-left md:text-right">
                      <p className="text-sm text-[#c8aeb4]">Amount Due</p>
                      <p className="text-3xl font-bold text-[#e7bd68]">
                        ₹{order.total.toFixed(2)}
                      </p>
                      <span className="inline-flex items-center gap-2 mt-2 bg-[#c8102e]/20 border border-[#c8102e]/40 text-[#ff9aaa] px-3 py-1 rounded-full text-sm font-semibold">
                        <Clock size={16} />
                        Payment Pending
                      </span>
                    </div>
                  </div>

                  {served && (
                    <div className="mt-5 bg-purple-950/30 border border-purple-500/40 rounded-xl p-4">
                      <h3 className="text-purple-200 font-bold text-lg">
                        Payment Required
                      </h3>
                      <p className="text-[#e5d5dc] mt-2">
                        The order has been served. Please collect payment
                        from the customer.
                      </p>
                      <p className="text-[#c8aeb4] text-sm mt-2">
                        Accepted methods:{" "}
                        <span className="text-[#fff3e5] font-semibold">
                          Cash
                        </span>{" "}
                        or{" "}
                        <span className="text-[#fff3e5] font-semibold">
                          UPI
                        </span>
                      </p>
                    </div>
                  )}

                  {/* BILL ITEMS */}
                  <div className="mt-5 bg-[#250910]/70 border border-[#713044]/60 rounded-xl p-4 sm:p-5">
                    <h3 className="font-bold text-[#fff3e5] mb-4">
                      Bill Items
                    </h3>

                    <div className="space-y-3">
                      {order.items.map((item) => (
                        <div
                          key={item.id}
                          className="flex justify-between gap-4 text-[#e5d5dc] text-sm sm:text-base"
                        >
                          <span>
                            {item.name} × {item.quantity}
                          </span>
                          <span className="font-medium tabular-nums whitespace-nowrap">
                            ₹{(item.price * item.quantity).toFixed(2)}
                          </span>
                        </div>
                      ))}
                    </div>

                    <div className="border-t border-[#713044] mt-5 pt-4 flex justify-between gap-4">
                      <span className="text-lg font-bold text-[#fff3e5]">
                        Total
                      </span>
                      <span className="text-xl font-bold text-[#e7bd68] tabular-nums">
                        ₹{order.total.toFixed(2)}
                      </span>
                    </div>
                  </div>

                  {/* PAYMENT BUTTONS */}
                  <div className="mt-5">
                    <p className="font-semibold text-[#fff3e5] mb-3">
                      Record Payment
                    </p>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <button
                        disabled={processing}
                        onClick={() => markPaid(order.id, "Cash")}
                        className={`${buttonBase} bg-emerald-700 hover:bg-emerald-600 text-white`}
                      >
                        <Banknote size={20} />
                        {processing ? "Processing..." : "Cash"}
                      </button>

                      <button
                        disabled={processing}
                        onClick={() => markPaid(order.id, "UPI")}
                        className={`${buttonBase} bg-[#8f1930] hover:bg-[#b51e3b] border border-[#d64b63]/50 text-white`}
                      >
                        <Smartphone size={20} />
                        {processing ? "Processing..." : "UPI"}
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* PAID / ACTIVE */}
      {paidOrders.length > 0 && (
        <section>
          <div className="mb-5">
            <h2 className="text-2xl font-bold text-[#fff3e5]">
              Paid Orders
            </h2>
            <p className="text-sm text-[#c8aeb4] mt-1">
              Print bills or correct a payment record if necessary.
            </p>
          </div>

          <div className="space-y-5">
            {paidOrders.map((order) => {
              const processing = processingOrder === order.id;

              return (
                <div
                  key={order.id}
                  className={`${panel} border-emerald-700/60`}
                >
                  <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-5">
                    <div>
                      <div className="flex flex-wrap items-center gap-3">
                        <h2 className="text-2xl font-bold text-[#fff3e5]">
                          Table #{order.table}
                        </h2>
                        <span className="bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 px-3 py-1 rounded-full text-xs font-bold">
                          PAID
                        </span>
                      </div>

                      <p className="text-[#c8aeb4] mt-1">
                        {order.customerName || "Guest"}
                      </p>
                    </div>

                    <div className="text-left md:text-right">
                      <p className="text-3xl font-bold text-emerald-400">
                        ₹{order.total.toFixed(2)}
                      </p>
                      <p className="text-sm text-[#c8aeb4] mt-1">
                        Method: {order.paymentMethod}
                      </p>
                    </div>
                  </div>

                  <div className="mt-5 flex flex-col sm:flex-row gap-3">
                    <button
                      onClick={() => printBill(order)}
                      className={`${buttonBase} flex-1 bg-[#e7bd68] hover:bg-[#f0ce87] text-[#250910]`}
                    >
                      <Printer size={20} />
                      Print Bill
                    </button>

                    <button
                      disabled={processing}
                      onClick={() => markUnpaid(order.id)}
                      className={`${buttonBase} flex-1 bg-[#451421] hover:bg-[#5a1a2b] border border-[#713044] text-[#fff3e5]`}
                    >
                      {processing ? "Processing..." : "Mark Unpaid"}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}
    </AdminLayout>
  );
}

export default BillingManagement;
