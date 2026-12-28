
import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import {
  Banknote,
  CreditCard,
  Printer,
  Search,
  ShoppingCart,
  Trash2,
} from "lucide-react";

import { menuService } from "../../services/menuService";
import { takeawayOrderService } from "../../services/takeawayOrderService";
import type { MenuItem } from "../../types/menu";
import type { Order, OrderItem, PaymentMethod } from "../../types/order";

type PrinterType = {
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
    widths: number[],
    alignments: number[],
    width: number,
    sizes: number[]
  ) => void;
  printAndLineFeed?: () => void;
  printAndFeedPaper?: (value: number) => void;
};

declare global {
  interface Window {
    IminPrintInstance?: PrinterType;
    IminPrintReady?: Promise<PrinterType | null>;
  }
}

export default function TakeawayPOSSection() {
  const [menu, setMenu] = useState<MenuItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [items, setItems] = useState<OrderItem[]>([]);
  const [customerName, setCustomerName] = useState("");
  const [phone, setPhone] = useState("");
  const [processing, setProcessing] = useState(false);

  useEffect(() => {
    const unsubscribe = menuService.subscribe((data) => {
      setMenu(data);
      setLoading(false);
    });
    return () => unsubscribe();
  }, []);

  const availableMenu = menu.filter((item) => {
    if (!item.available) return false;
    const query = search.trim().toLowerCase();
    return !query || String(item.name).toLowerCase().includes(query);
  });

  const total = items.reduce(
    (sum, item) => sum + Number(item.price) * item.quantity,
    0
  );

  function addItem(menuItem: MenuItem) {
    setItems((current) => {
      const existing = current.find(
        (item) => String(item.id) === String(menuItem.id)
      );

      if (existing) {
        return current.map((item) =>
          String(item.id) === String(menuItem.id)
            ? { ...item, quantity: item.quantity + 1 }
            : item
        );
      }

      return [
        ...current,
        {
          id: String(menuItem.id),
          name: menuItem.name,
          price: Number(menuItem.price),
          quantity: 1,
        },
      ];
    });
  }

  function changeQuantity(id: string, change: number) {
    setItems((current) =>
      current
        .map((item) =>
          String(item.id) === id
            ? { ...item, quantity: item.quantity + change }
            : item
        )
        .filter((item) => item.quantity > 0)
    );
  }

  function removeItem(id: string) {
    setItems((current) =>
      current.filter((item) => String(item.id) !== id)
    );
  }

  async function completePayment(method: Exclude<PaymentMethod, null>) {
    if (!items.length || total <= 0) {
      toast.error("Add items to the takeaway cart first.");
      return;
    }

    if (phone.trim() && !/^[0-9]{10}$/.test(phone.trim())) {
      toast.error("Enter a valid 10-digit phone number or leave it blank.");
      return;
    }

    setProcessing(true);

    const timestamp = Date.now();
    const createdAt = new Date().toISOString();
    const orderItems = items.map((item) => ({ ...item }));

    const takeawayOrder: Order = {
      id: `TAKEAWAY-${timestamp}`,
      table: 0,
      tableSessionId: `TAKEAWAY-${timestamp}`,
      orderType: "Takeaway",
      customerUid: "POS",
      customerName: customerName.trim() || "Walk-in Takeaway",
      phone: phone.trim(),
      instructions: "Takeaway order",
      items: orderItems,
      batches: [
        {
          id: `TAKEAWAY-${timestamp}-BATCH-1`,
          items: orderItems,
          status: "Pending",
          createdAt,
          source: "Takeaway",
        },
      ],
      total,
      status: "Pending",
      paymentStatus: "Paid",
      paymentMethod: method,
      paidAt: createdAt,
      createdAt,
    };

    try {
      await takeawayOrderService.createTakeawayOrder(
        takeawayOrder,
        method
      );

      toast.success("Takeaway order sent to the kitchen and payment recorded.");
      setItems([]);
      setCustomerName("");
      setPhone("");
      setSearch("");
    } catch (error) {
      console.error("Takeaway order error:", error);
      toast.error(
        error instanceof Error
          ? error.message
          : "Unable to create takeaway order."
      );
    } finally {
      setProcessing(false);
    }
  }

  async function printBill() {
    if (!items.length) {
      toast.error("There is no takeaway bill to print.");
      return;
    }

    try {
      const printer =
        window.IminPrintInstance ??
        (window.IminPrintReady ? await window.IminPrintReady : null);

      if (!printer || typeof printer.printText !== "function") {
        toast.error("iMin printer is not available. Check the printer connection.");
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

      printText("REDDY'S KITCHEN", 1, 30, true);
      printText("TAKEAWAY BILL", 1, 24, true);
      printText(customerName.trim() || "Walk-in Customer", 1, 19);

      if (phone.trim()) printText(phone.trim(), 1, 18);

      printText(new Date().toLocaleString(), 1, 17);
      printText("--------------------------------", 0, 20);

      const widths = [20, 5, 7];
      const alignments = [0, 1, 2];
      const sizes = [20, 20, 20];

      if (typeof printer.printColumnsText === "function") {
        printer.printColumnsText(
          ["ITEM", "QTY", "AMOUNT"],
          widths,
          alignments,
          384,
          sizes
        );
        printer.printAndLineFeed?.();

        for (const item of items) {
          const name = String(item.name).replace(/\s+/g, " ").trim();
          const safeName = name.length > 20 ? `${name.slice(0, 19)}…` : name;
          const amount = Number(item.price) * item.quantity;

          printer.printColumnsText(
            [safeName, String(item.quantity), `₹${amount.toFixed(2)}`],
            widths,
            alignments,
            384,
            sizes
          );
          printer.printAndLineFeed?.();
        }
      } else {
        for (const item of items) {
          printText(
            `${String(item.name).slice(0, 20)} × ${item.quantity}`,
            0,
            19
          );
          printText(
            `₹${(Number(item.price) * item.quantity).toFixed(2)}`,
            2,
            19
          );
        }
      }

      printText("--------------------------------", 0, 20);
      printText(`TOTAL: ₹${total.toFixed(2)}`, 2, 26, true);
      printText("--------------------------------", 0, 20);
      printText("Thank you!", 1, 22, true);
      printText("Visit again.", 1, 20);
      printer.printAndFeedPaper?.(100);

      toast.success("Takeaway bill sent to iMin printer.");
    } catch (error) {
      console.error("Takeaway print error:", error);
      toast.error("Unable to print takeaway bill.");
    }
  }

  return (
    <section className="mt-8 rounded-2xl border border-[#713044] bg-[#35101a] p-5 sm:p-6 text-[#fff3e5]">
      <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <ShoppingCart className="text-[#e7bd68]" />
            <h2 className="text-2xl font-black">Takeaway POS</h2>
          </div>
          <p className="mt-1 text-sm text-[#c8aeb4]">
            Create takeaway orders without occupying a dine-in table.
          </p>
        </div>
        <span className="rounded-full border border-[#a13a50] bg-[#650d1c] px-3 py-2 text-xs font-bold text-[#e7bd68]">
          TAKEAWAY
        </span>
      </div>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1fr)_360px]">
        <div>
          <div className="relative mb-4">
            <Search
              size={18}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-[#c8aeb4]"
            />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search takeaway menu..."
              className="w-full rounded-xl border border-[#713044] bg-[#250910] py-3 pl-10 pr-4 text-sm text-white outline-none focus:border-[#e7bd68]"
            />
          </div>

          {loading ? (
            <p className="py-10 text-center text-[#c8aeb4]">Loading menu...</p>
          ) : (
            <div className="grid max-h-[560px] grid-cols-2 gap-3 overflow-y-auto pr-1 sm:grid-cols-3 xl:grid-cols-4">
              {availableMenu.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  disabled={processing}
                  onClick={() => addItem(item)}
                  className="min-h-32 rounded-xl border border-[#713044] bg-[#451421] p-3 text-left transition hover:border-[#e7bd68] hover:bg-[#650d1c] disabled:opacity-40"
                >
                  <div className="flex h-14 items-center justify-center rounded-lg bg-gradient-to-br from-[#650d1c] to-[#c8102e] text-3xl">
                    🍱
                  </div>
                  <div className="mt-2 line-clamp-2 text-sm font-bold">{item.name}</div>
                  <div className="mt-1 font-bold text-[#e7bd68]">₹{item.price}</div>
                </button>
              ))}
              {availableMenu.length === 0 && (
                <div className="col-span-full py-10 text-center text-[#c8aeb4]">
                  No available menu items found.
                </div>
              )}
            </div>
          )}
        </div>

        <aside className="h-fit rounded-xl border border-[#713044] bg-[#250910] p-4 sm:p-5">
          <h3 className="mb-4 text-xl font-bold">Takeaway Cart</h3>

          <div className="space-y-3">
            <input
              value={customerName}
              onChange={(event) => setCustomerName(event.target.value)}
              placeholder="Customer name (optional)"
              disabled={processing}
              className="w-full rounded-lg border border-[#713044] bg-[#16060b] px-3 py-3 text-sm text-white outline-none focus:border-[#e7bd68]"
            />
            <input
              type="tel"
              value={phone}
              onChange={(event) => setPhone(event.target.value)}
              placeholder="10-digit phone number (optional)"
              disabled={processing}
              maxLength={10}
              className="w-full rounded-lg border border-[#713044] bg-[#16060b] px-3 py-3 text-sm text-white outline-none focus:border-[#e7bd68]"
            />
          </div>

          <div className="mt-5 max-h-72 space-y-3 overflow-y-auto">
            {items.map((item) => (
              <div
                key={item.id}
                className="flex items-center justify-between gap-3 border-b border-[#713044]/60 pb-3"
              >
                <div className="min-w-0">
                  <p className="text-sm font-semibold">{item.name}</p>
                  <p className="text-xs text-[#c8aeb4]">
                    ₹{Number(item.price).toFixed(2)} × {item.quantity}
                  </p>
                  <p className="text-sm font-bold text-[#e7bd68]">
                    ₹{(Number(item.price) * item.quantity).toFixed(2)}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    disabled={processing || item.quantity <= 1}
                    onClick={() => changeQuantity(String(item.id), -1)}
                    className="h-8 w-8 rounded-lg bg-[#451421] font-bold disabled:opacity-40"
                  >
                    −
                  </button>
                  <span className="w-6 text-center text-sm font-bold">{item.quantity}</span>
                  <button
                    type="button"
                    disabled={processing}
                    onClick={() => changeQuantity(String(item.id), 1)}
                    className="h-8 w-8 rounded-lg bg-[#451421] font-bold disabled:opacity-40"
                  >
                    +
                  </button>
                  <button
                    type="button"
                    disabled={processing}
                    onClick={() => removeItem(String(item.id))}
                    className="h-8 w-8 rounded-lg text-red-300 hover:bg-red-950/50"
                    aria-label={`Remove ${item.name}`}
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              </div>
            ))}
            {items.length === 0 && (
              <p className="py-8 text-center text-sm text-[#c8aeb4]">
                Select menu items to start a takeaway order.
              </p>
            )}
          </div>

          <div className="mt-4 flex justify-between border-t border-[#713044] pt-4 text-xl font-black">
            <span>TOTAL</span>
            <span className="text-[#e7bd68]">₹{total.toFixed(2)}</span>
          </div>

          <div className="mt-4 grid grid-cols-2 gap-3">
            <button
              type="button"
              disabled={processing || total <= 0}
              onClick={() => completePayment("Cash")}
              className="flex items-center justify-center gap-2 rounded-xl bg-green-700 py-3 font-bold hover:bg-green-600 disabled:bg-[#650d1c]"
            >
              <Banknote size={18} /> Cash
            </button>
            <button
              type="button"
              disabled={processing || total <= 0}
              onClick={() => completePayment("UPI")}
              className="flex items-center justify-center gap-2 rounded-xl bg-[#8c263e] py-3 font-bold hover:bg-[#a8324d] disabled:bg-[#650d1c]"
            >
              <CreditCard size={18} /> UPI
            </button>
          </div>

          <button
            type="button"
            disabled={processing || items.length === 0}
            onClick={printBill}
            className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl bg-[#fff3e5] py-3 font-bold text-[#250910] hover:bg-white disabled:bg-[#650d1c] disabled:text-[#c8aeb4]"
          >
            <Printer size={18} /> Print Takeaway Bill
          </button>

          <button
            type="button"
            disabled={processing || items.length === 0}
            onClick={() => setItems([])}
            className="mt-2 w-full py-2 text-sm text-[#c8aeb4] hover:text-white"
          >
            Clear takeaway cart
          </button>

          {processing && (
            <p className="mt-2 text-center text-xs text-[#e7bd68]">
              Processing takeaway order...
            </p>
          )}
        </aside>
      </div>
    </section>
  );
}
