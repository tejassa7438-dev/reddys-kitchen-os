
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
import { orderService } from "../../services/orderService";
import type { MenuItem } from "../../types/menu";
import type {
  Order,
  OrderItem,
  PaymentMethod,
} from "../../types/order";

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
    IminPrintReady?: Promise<IminPrintInstanceType | null>;
  }
}

function TakeawayPOSSection() {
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

    return (
      !query ||
      String(item.name).toLowerCase().includes(query)
    );
  });

  const total = items.reduce(
    (sum, item) =>
      sum + Number(item.price) * item.quantity,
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
            ? {
                ...item,
                quantity: item.quantity + 1,
              }
            : item
        );
      }

      return [
        ...current,
        {
          id: String(menuItem.id),
          name: menuItem.name,
          price: menuItem.price,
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
            ? {
                ...item,
                quantity: item.quantity + change,
              }
            : item
        )
        .filter((item) => item.quantity > 0)
    );
  }

  function removeItem(id: string) {
    setItems((current) =>
      current.filter(
        (item) => String(item.id) !== id
      )
    );
  }

  async function completePayment(method: PaymentMethod) {
    if (items.length === 0 || total <= 0) {
      toast.error("Add items to the takeaway cart first.");
      return;
    }

    setProcessing(true);

    let createdOrderId = "";

    const timestamp = Date.now();
    const createdAt = new Date().toISOString();

    const takeawayOrder: Order = {
      id: `TAKEAWAY-${timestamp}`,

      // Table zero is reserved for takeaway orders.
      table: 0,

      // This prefix distinguishes takeaway orders
      // from dine-in table sessions.
      tableSessionId: `TAKEAWAY-${timestamp}`,

      customerUid: "POS",

      customerName:
        customerName.trim() || "Walk-in Takeaway",

      phone: phone.trim(),

      instructions: "Takeaway order",

      items: items.map((item) => ({ ...item })),

      batches: [
        {
          id: `TAKEAWAY-${timestamp}-BATCH-1`,
          items: items.map((item) => ({ ...item })),
          status: "Pending",
          createdAt,
        },
      ],

      total,

      status: "Pending",

      paymentStatus: "Unpaid",

      paymentMethod: null,

      paidAt: null,

      createdAt,
    };

    try {
      createdOrderId =
        await orderService.createOrder(takeawayOrder);

      await orderService.markOrderPaid(
        createdOrderId,
        method
      );

      toast.success(
        "Takeaway order sent to the kitchen and payment recorded."
      );

      setItems([]);
      setCustomerName("");
      setPhone("");
      setSearch("");
    } catch (error) {
      console.error("Takeaway order error:", error);

      if (createdOrderId) {
        setItems([]);

        toast.error(
          "Order was created, but payment status could not be updated. Check Billing before retrying."
        );
      } else {
        toast.error(
          error instanceof Error
            ? error.message
            : "Unable to create takeaway order."
        );
      }
    } finally {
      setProcessing(false);
    }
  }

  async function printBill() {
    if (items.length === 0) {
      toast.error("There is no takeaway bill to print.");
      return;
    }

    try {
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
          "iMin printer is not available. Check the printer connection."
        );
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

      printText(
        customerName.trim() || "Walk-in Customer",
        1,
        19
      );

      if (phone.trim()) {
        printText(phone.trim(), 1, 18);
      }

      printText(
        new Date().toLocaleString(),
        1,
        17
      );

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
          const amount =
            Number(item.price) * item.quantity;

          const name = String(item.name)
            .replace(/\s+/g, " ")
            .trim();

          const safeName =
            name.length > 20
              ? `${name.slice(0, 19)}…`
              : name;

          printer.printColumnsText(
            [
              safeName,
              String(item.quantity),
              `₹${amount.toFixed(2)}`,
            ],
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
            `₹${(
              Number(item.price) * item.quantity
            ).toFixed(2)}`,
            2,
            19
          );
        }
      }

      printText("--------------------------------", 0, 20);

      printText(
        `TOTAL: ₹${total.toFixed(2)}`,
        2,
        26,
        true
      );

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
    <section className="mt-8 bg-[#35101a] border border-[#713044] rounded-2xl p-5 sm:p-6 text-[#fff3e5]">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-5">
        <div>
          <div className="flex items-center gap-2">
            <ShoppingCart className="text-[#e7bd68]" />
            <h2 className="text-2xl font-black">
              Takeaway POS
            </h2>
          </div>

          <p className="text-[#c8aeb4] text-sm mt-1">
            Create takeaway orders without selecting or occupying a table.
          </p>
        </div>

        <span className="rounded-full px-3 py-2 text-xs font-bold bg-[#650d1c] border border-[#a13a50] text-[#e7bd68]">
          TAKEAWAY
        </span>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_360px] gap-5">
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
              className="w-full bg-[#250910] border border-[#713044] rounded-xl py-3 pl-10 pr-4 text-sm text-white placeholder:text-[#a98b93] outline-none focus:border-[#e7bd68]"
            />
          </div>

          {loading ? (
            <p className="text-center text-[#c8aeb4] py-10">
              Loading menu...
            </p>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-3 max-h-[560px] overflow-y-auto pr-1">
              {availableMenu.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  disabled={processing}
                  onClick={() => addItem(item)}
                  className="bg-[#451421] border border-[#713044] hover:border-[#e7bd68] hover:bg-[#650d1c] disabled:opacity-40 rounded-xl p-3 text-left min-h-32 transition"
                >
                  <div className="h-14 rounded-lg bg-gradient-to-br from-[#650d1c] to-[#c8102e] flex items-center justify-center text-3xl">
                    🍱
                  </div>

                  <div className="font-bold text-sm mt-2 line-clamp-2">
                    {item.name}
                  </div>

                  <div className="text-[#e7bd68] font-bold mt-1">
                    ₹{item.price}
                  </div>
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

        <aside className="bg-[#250910] border border-[#713044] rounded-2xl p-4 sm:p-5 h-fit">
          <h3 className="text-xl font-bold mb-4">
            Takeaway Cart
          </h3>

          <div className="space-y-3">
            <input
              value={customerName}
              onChange={(event) =>
                setCustomerName(event.target.value)
              }
              placeholder="Customer name (optional)"
              disabled={processing}
              className="w-full bg-[#16060b] border border-[#713044] rounded-lg px-3 py-3 text-sm text-white placeholder:text-[#a98b93] outline-none focus:border-[#e7bd68]"
            />

            <input
              type="tel"
              value={phone}
              onChange={(event) =>
                setPhone(event.target.value)
              }
              placeholder="Phone number (optional)"
              disabled={processing}
              className="w-full bg-[#16060b] border border-[#713044] rounded-lg px-3 py-3 text-sm text-white placeholder:text-[#a98b93] outline-none focus:border-[#e7bd68]"
            />
          </div>

          <div className="mt-5 space-y-3 max-h-72 overflow-y-auto">
            {items.map((item) => (
              <div
                key={item.id}
                className="flex items-center justify-between gap-3 border-b border-[#713044]/60 pb-3"
              >
                <div className="min-w-0">
                  <p className="font-semibold text-sm">
                    {item.name}
                  </p>

                  <p className="text-xs text-[#c8aeb4]">
                    ₹{Number(item.price).toFixed(2)} × {item.quantity}
                  </p>

                  <p className="text-[#e7bd68] text-sm font-bold">
                    ₹{(
                      Number(item.price) * item.quantity
                    ).toFixed(2)}
                  </p>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    disabled={processing || item.quantity <= 1}
                    onClick={() =>
                      changeQuantity(String(item.id), -1)
                    }
                    className="w-8 h-8 rounded-lg bg-[#451421] disabled:opacity-40 font-bold"
                  >
                    −
                  </button>

                  <span className="w-6 text-center text-sm font-bold">
                    {item.quantity}
                  </span>

                  <button
                    type="button"
                    disabled={processing}
                    onClick={() =>
                      changeQuantity(String(item.id), 1)
                    }
                    className="w-8 h-8 rounded-lg bg-[#451421] disabled:opacity-40 font-bold"
                  >
                    +
                  </button>

                  <button
                    type="button"
                    disabled={processing}
                    onClick={() => removeItem(String(item.id))}
                    className="w-8 h-8 rounded-lg text-red-300 hover:bg-red-950/50"
                    aria-label={`Remove ${item.name}`}
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              </div>
            ))}

            {items.length === 0 && (
              <p className="text-center text-[#c8aeb4] text-sm py-8">
                Select menu items to start a takeaway order.
              </p>
            )}
          </div>

          <div className="border-t border-[#713044] mt-4 pt-4 flex justify-between text-xl font-black">
            <span>TOTAL</span>
            <span className="text-[#e7bd68]">
              ₹{total.toFixed(2)}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-3 mt-4">
            <button
              type="button"
              disabled={processing || total <= 0}
              onClick={() => completePayment("Cash")}
              className="flex items-center justify-center gap-2 bg-green-700 hover:bg-green-600 disabled:bg-[#650d1c] py-3 rounded-xl font-bold"
            >
              <Banknote size={18} />
              Cash
            </button>

            <button
              type="button"
              disabled={processing || total <= 0}
              onClick={() => completePayment("UPI")}
              className="flex items-center justify-center gap-2 bg-[#8c263e] hover:bg-[#a8324d] disabled:bg-[#650d1c] py-3 rounded-xl font-bold"
            >
              <CreditCard size={18} />
              UPI
            </button>
          </div>

          <button
            type="button"
            disabled={processing || items.length === 0}
            onClick={printBill}
            className="w-full mt-3 flex items-center justify-center gap-2 bg-[#fff3e5] text-[#250910] hover:bg-white disabled:bg-[#650d1c] disabled:text-[#c8aeb4] py-3 rounded-xl font-bold"
          >
            <Printer size={18} />
            Print Takeaway Bill
          </button>

          <button
            type="button"
            disabled={processing || items.length === 0}
            onClick={() => setItems([])}
            className="w-full mt-2 text-sm text-[#c8aeb4] hover:text-white py-2"
          >
            Clear takeaway cart
          </button>

          {processing && (
            <p className="text-center text-xs text-[#e7bd68] mt-2">
              Processing takeaway order...
            </p>
          )}
        </aside>
      </div>
    </section>
  );
}

export default TakeawayPOSSection;
