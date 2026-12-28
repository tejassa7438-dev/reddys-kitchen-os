
import { useEffect, useMemo, useState } from "react";
import toast from "react-hot-toast";
import {
  Banknote,
  CheckCircle2,
  CreditCard,
  Printer,
  Search,
  ShoppingCart,
  Table2,
  Trash2,
  X,
  Plus,
  Minus,
} from "lucide-react";

import AdminLayout from "../../components/admin/AdminLayout";
import Loading from "../../components/ui/Loading";
import TakeawayPOSSection from "../../components/admin/TakeawayPOSSection";
import { menuService } from "../../services/menuService";
import { orderService } from "../../services/orderService";
import type { MenuItem } from "../../types/menu";
import type { Order, OrderItem, PaymentMethod } from "../../types/order";

const TOTAL_TABLES = 12;

type TableOrder = Order & { tableCleared?: boolean };

type TableGroup = {
  table: number;
  orders: TableOrder[];
  items: OrderItem[];
  total: number;
  unpaid: number;
};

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

function mergeItems(orders: TableOrder[]): OrderItem[] {
  const merged = new Map<string, OrderItem>();

  for (const order of orders) {
    for (const item of order.items) {
      const key = String(item.id);
      const existing = merged.get(key);

      if (existing) {
        merged.set(key, {
          ...existing,
          quantity: existing.quantity + item.quantity,
        });
      } else {
        merged.set(key, { ...item });
      }
    }
  }

  return Array.from(merged.values());
}

function POSPage() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [menu, setMenu] = useState<MenuItem[]>([]);
  const [menuSearch, setMenuSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [selectedTable, setSelectedTable] = useState<number | null>(null);
  const [draftItems, setDraftItems] = useState<OrderItem[]>([]);
  const [processing, setProcessing] = useState(false);

  const [addItemMode, setAddItemMode] = useState(false);
  const [addItem, setAddItem] = useState<MenuItem | null>(null);
  const [addItemQuantity, setAddItemQuantity] = useState(1);
  const [addItemSearch, setAddItemSearch] = useState("");
  const [addingItem, setAddingItem] = useState(false);

  useEffect(() => {
    const unsubscribeOrders = orderService.subscribeToOrders((data) => {
      setOrders(data);
      setLoading(false);
    });

    const unsubscribeMenu = menuService.subscribe((data) => {
      setMenu(data);
    });

    return () => {
      unsubscribeOrders();
      unsubscribeMenu();
    };
  }, []);

  const tableGroups = useMemo<TableGroup[]>(() => {
    const activeOrders = orders
      .map((order) => order as TableOrder)
      .filter(
        (order) =>
          order.tableCleared !== true &&
          order.paymentStatus !== "Paid"
      );

    return Array.from({ length: TOTAL_TABLES }, (_, index) => {
      const table = index + 1;

      const tableOrdersAll = activeOrders
        .filter((order) => Number(order.table) === table)
        .sort(
          (a, b) =>
            new Date(b.createdAt).getTime() -
            new Date(a.createdAt).getTime()
        );

      const currentSessionId = tableOrdersAll[0]?.tableSessionId;

      const tableOrders = currentSessionId
        ? tableOrdersAll
            .filter(
              (order) => order.tableSessionId === currentSessionId
            )
            .sort(
              (a, b) =>
                new Date(a.createdAt).getTime() -
                new Date(b.createdAt).getTime()
            )
        : [];

      return {
        table,
        orders: tableOrders,
        items: mergeItems(tableOrders),
        total: tableOrders.reduce(
          (total, order) => total + Number(order.total),
          0
        ),
        unpaid: tableOrders
          .filter((order) => order.paymentStatus !== "Paid")
          .reduce((total, order) => total + Number(order.total), 0),
      };
    });
  }, [orders]);

  const currentGroup = selectedTable
    ? tableGroups.find((group) => group.table === selectedTable) ?? null
    : null;

  const visibleMenu = menu.filter((item) => {
    if (!item.available) return false;
    const query = menuSearch.trim().toLowerCase();
    return !query || String(item.name).toLowerCase().includes(query);
  });

  const visibleAddItemMenu = menu.filter((item) => {
    if (!item.available) return false;
    const query = addItemSearch.trim().toLowerCase();
    return !query || String(item.name).toLowerCase().includes(query);
  });

  const draftTotal = draftItems.reduce(
    (total, item) =>
      total + Number(item.price) * item.quantity,
    0
  );

  const billTotal = (currentGroup?.total ?? 0) + draftTotal;
  const billItems = [...(currentGroup?.items ?? []), ...draftItems];

  function addDraftItem(item: MenuItem) {
    if (!selectedTable) {
      toast.error("Select a table first.");
      return;
    }

    setDraftItems((current) => {
      const existing = current.find(
        (entry) => String(entry.id) === String(item.id)
      );

      if (existing) {
        return current.map((entry) =>
          String(entry.id) === String(item.id)
            ? { ...entry, quantity: entry.quantity + 1 }
            : entry
        );
      }

      return [
        ...current,
        {
          id: String(item.id),
          name: item.name,
          price: item.price,
          quantity: 1,
        },
      ];
    });
  }

  function removeDraftItem(id: string) {
    setDraftItems((current) =>
      current
        .map((item) =>
          String(item.id) === String(id)
            ? { ...item, quantity: item.quantity - 1 }
            : item
        )
        .filter((item) => item.quantity > 0)
    );
  }

  async function addItemToExistingOrder() {
    if (!selectedTable) {
      toast.error("Select a table first.");
      return;
    }

    if (!addItem) {
      toast.error("Select an item first.");
      return;
    }

    if (addItemQuantity < 1) {
      toast.error("Quantity must be at least 1.");
      return;
    }

    const activeOrders =
      currentGroup?.orders
        .filter(
          (order) =>
            order.paymentStatus !== "Paid" &&
            (order as Order & { tableCleared?: boolean })
              .tableCleared !== true
        )
        .sort(
          (a, b) =>
            new Date(b.createdAt).getTime() -
            new Date(a.createdAt).getTime()
        ) ?? [];

    const targetOrder = activeOrders[0];

    if (!targetOrder) {
      setDraftItems((current) => {
        const existing = current.find(
          (entry) => String(entry.id) === String(addItem.id)
        );

        if (existing) {
          return current.map((entry) =>
            String(entry.id) === String(addItem.id)
              ? {
                  ...entry,
                  quantity: entry.quantity + addItemQuantity,
                }
              : entry
          );
        }

        return [
          ...current,
          {
            id: String(addItem.id),
            name: addItem.name,
            price: addItem.price,
            quantity: addItemQuantity,
          },
        ];
      });

      toast.success(
        `${addItem.name} × ${addItemQuantity} added to Table ${selectedTable}.`
      );

      setAddItem(null);
      setAddItemQuantity(1);
      setAddItemMode(false);
      return;
    }

    if (targetOrder.paymentStatus === "Paid") {
      toast.error("This order is already paid.");
      return;
    }

    setAddingItem(true);

    try {
      const newOrderItem: OrderItem = {
        id: String(addItem.id),
        name: addItem.name,
        price: addItem.price,
        quantity: addItemQuantity,
      };

      await orderService.addItemsToOrder(
        targetOrder.id,
        [newOrderItem]
      );

      toast.success(
        `${addItem.name} × ${addItemQuantity} added to Table ${selectedTable}.`
      );

      setAddItem(null);
      setAddItemQuantity(1);
      setAddItemMode(false);
    } catch (error) {
      console.error("Add item to existing order error:", error);

      const message =
        error instanceof Error ? error.message : "";

      if (message === "ORDER_ALREADY_PAID") {
        toast.error("This order is already paid.");
      } else if (message === "ORDER_NOT_FOUND") {
        toast.error("Order not found. Please refresh the POS.");
      } else {
        toast.error("Unable to add the item. Please try again.");
      }
    } finally {
      setAddingItem(false);
    }
  }

  async function createDirectPOSOrder(method: PaymentMethod) {
    if (!selectedTable || draftItems.length === 0) return;

    const createdAt = new Date().toISOString();

    const tableSessionId =
      currentGroup?.orders[0]?.tableSessionId ??
      `POS-${selectedTable}-${Date.now()}`;

    const posOrder: Order = {
      id: Date.now().toString(),
      table: selectedTable,
      tableSessionId,
      customerUid: "POS",
      customerName: "POS BILL",
      phone: "",
      instructions: "POS order",
      items: draftItems,
      batches: [
        {
          id: `${Date.now()}-pos-batch`,
          items: draftItems,
          status: "Pending",
          createdAt,
        },
      ],
      total: draftTotal,
      status: "Completed",
      paymentStatus: "Unpaid",
      paymentMethod: null,
      paidAt: null,
      createdAt,
    };

    const orderId = await orderService.createOrder(posOrder);
    await orderService.markOrderPaid(orderId, method);
  }

  async function completePayment(method: PaymentMethod) {
    if (!selectedTable) return;

    if (billTotal <= 0) {
      toast.error("There is nothing to bill.");
      return;
    }

    setProcessing(true);

    try {
      if (draftItems.length > 0) {
        await createDirectPOSOrder(method);
      }

      const unpaidOrders =
        currentGroup?.orders.filter(
          (order) => order.paymentStatus !== "Paid"
        ) ?? [];

      for (const order of unpaidOrders) {
        await orderService.markOrderPaid(order.id, method);
      }

      setDraftItems([]);
      toast.success(`Table ${selectedTable} payment completed.`);
    } catch (error) {
      console.error("POS payment error:", error);
      toast.error(
        error instanceof Error
          ? error.message
          : "Payment could not be completed."
      );
    } finally {
      setProcessing(false);
    }
  }

  async function clearSelectedTable() {
    if (!selectedTable) return;

    const group = tableGroups.find(
      (entry) => entry.table === selectedTable
    );

    if (group && group.unpaid > 0) {
      toast.error("Complete payment before clearing the table.");
      return;
    }

    setProcessing(true);

    try {
      for (let attempt = 0; attempt < 20; attempt++) {
        try {
          await orderService.clearTable(selectedTable);
        } catch (error) {
          const message =
            error instanceof Error ? error.message : "";

          if (
            message.includes("has no active order") ||
            message.includes("No order found")
          ) {
            break;
          }

          throw error;
        }
      }

      setDraftItems([]);
      toast.success(`Table ${selectedTable} cleared.`);
    } catch (error) {
      console.error("Clear table error:", error);
      toast.error(
        error instanceof Error
          ? error.message
          : "Unable to clear table."
      );
    } finally {
      setProcessing(false);
    }
  }

  async function printBill() {
    if (!selectedTable || billItems.length === 0) {
      toast.error("There is no bill to print.");
      return;
    }

    try {
      const printer =
        window.IminPrintInstance ??
        (window.IminPrintReady
          ? await window.IminPrintReady
          : null);

      if (!printer || typeof printer.printText !== "function") {
        toast.error(
          "iMin printer is not available. Check the printer connection and reload the POS page."
        );
        console.error("iMin printer is not ready.");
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
      printText(`TABLE ${selectedTable}`, 1, 24, true);
      printText("POS BILL", 1, 22, false);
      printText(new Date().toLocaleString(), 1, 18, false);
      printText("--------------------------------", 0, 20, false);

      const columnWidths = [20, 5, 7];
      const columnAlignments = [0, 1, 2];
      const columnSizes = [20, 20, 20];

      if (typeof printer.printColumnsText === "function") {
        printer.printColumnsText(
          ["ITEM", "QTY", "AMOUNT"],
          columnWidths,
          columnAlignments,
          384,
          columnSizes
        );

        printer.printAndLineFeed?.();

        for (const item of billItems) {
          const amount = Number(item.price) * item.quantity;
          const name = String(item.name).replace(/\s+/g, " ").trim();
          const safeName =
            name.length > 20 ? `${name.slice(0, 19)}…` : name;

          printer.printColumnsText(
            [safeName, String(item.quantity), `₹${amount.toFixed(2)}`],
            columnWidths,
            columnAlignments,
            384,
            columnSizes
          );

          printer.printAndLineFeed?.();
        }
      } else {
        for (const item of billItems) {
          const amount = Number(item.price) * item.quantity;
          const name = String(item.name)
            .replace(/\s+/g, " ")
            .trim()
            .slice(0, 20);

          printText(name, 0, 20, false);
          printText(
            `Qty: ${item.quantity}    ₹${amount.toFixed(2)}`,
            0,
            20,
            false
          );
        }
      }

      printText("--------------------------------", 0, 20, false);

      if (typeof printer.printColumnsText === "function") {
        printer.printColumnsText(
          ["TOTAL", "", `₹${billTotal.toFixed(2)}`],
          [20, 5, 7],
          [0, 1, 2],
          384,
          [24, 24, 24]
        );
        printer.printAndLineFeed?.();
      } else {
        printText(`TOTAL: ₹${billTotal.toFixed(2)}`, 2, 26, true);
      }

      printText("--------------------------------", 0, 20, false);
      printText("Thank you!", 1, 22, true);
      printText("Visit again.", 1, 20, false);

      printer.printAndFeedPaper?.(100);

      toast.success("Bill sent to iMin printer.");
    } catch (error) {
      console.error("iMin print error:", error);
      toast.error("Unable to print the bill on the iMin printer.");
    }
  }

  if (loading) return <Loading />;

  return (
    <AdminLayout title="POS Billing">
      <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_420px] gap-6 text-[#fff3e5]">
        <section>
          <div className="mb-5">
            <h1 className="text-2xl font-bold">Tables</h1>
            <p className="text-[#c8aeb4] text-sm mt-1">
              Orders from multiple phones at the same table are combined here.
            </p>
          </div>

          <div className="grid grid-cols-3 sm:grid-cols-4 gap-3">
            {tableGroups.map((group) => {
              const occupied = group.orders.length > 0;
              const selected = selectedTable === group.table;
              const paid = occupied && group.unpaid === 0;

              return (
                <button
                  key={group.table}
                  type="button"
                  onClick={() => {
                    setSelectedTable(group.table);
                    setDraftItems([]);
                    setAddItemMode(false);
                  }}
                  className={`rounded-2xl p-4 text-left border min-h-28 transition ${
                    selected
                      ? "border-[#e7bd68] bg-[#c8102e]/30 ring-1 ring-[#e7bd68]"
                      : occupied
                        ? paid
                          ? "border-green-700 bg-green-950/30"
                          : "border-[#a87837] bg-[#451421]"
                        : "border-[#713044] bg-[#35101a] hover:bg-[#451421]"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <Table2 size={20} className="text-[#e7bd68]" />
                    <span className="text-[10px] font-bold tracking-wide">
                      {occupied
                        ? paid
                          ? "PAID"
                          : "ACTIVE"
                        : "AVAILABLE"}
                    </span>
                  </div>

                  <div className="text-xl font-bold mt-4">
                    Table {group.table}
                  </div>

                  {occupied && (
                    <div className="text-xs text-[#c8aeb4] mt-1">
                      {group.orders.length} order
                      {group.orders.length === 1 ? "" : "s"}
                    </div>
                  )}
                </button>
              );
            })}
          </div>

          <div className="mt-8 bg-[#35101a] border border-[#713044] rounded-2xl p-5">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="text-xl font-bold">POS Menu</h2>
                <p className="text-[#c8aeb4] text-sm">
                  4 × 4 quick-order layout
                </p>
              </div>

              {selectedTable && (
                <span className="bg-[#650d1c] border border-[#713044] px-3 py-2 rounded-lg text-sm">
                  Table {selectedTable}
                </span>
              )}
            </div>

            <div className="relative mb-4">
              <Search
                size={18}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-[#c8aeb4]"
              />

              <input
                type="text"
                value={menuSearch}
                onChange={(event) => setMenuSearch(event.target.value)}
                placeholder="Search menu items..."
                className="w-full bg-[#250910] border border-[#713044] rounded-xl py-3 pl-10 pr-10 text-sm text-white placeholder:text-[#a98b93] outline-none focus:border-[#e7bd68]"
              />

              {menuSearch && (
                <button
                  type="button"
                  onClick={() => setMenuSearch("")}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#c8aeb4] hover:text-white"
                  aria-label="Clear menu search"
                >
                  <X size={17} />
                </button>
              )}
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-3 max-h-[650px] overflow-y-auto pr-1">
              {visibleMenu.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  disabled={!selectedTable}
                  onClick={() => addDraftItem(item)}
                  className="bg-[#451421] border border-[#713044] hover:border-[#e7bd68] hover:bg-[#650d1c] disabled:opacity-40 disabled:cursor-not-allowed rounded-xl p-3 text-left min-h-36 transition"
                >
                  <div className="h-16 rounded-lg bg-gradient-to-br from-[#650d1c] to-[#c8102e] flex items-center justify-center text-3xl">
                    🍽️
                  </div>

                  <div className="font-bold text-sm mt-2 line-clamp-2">
                    {item.name}
                  </div>

                  <div className="text-[#e7bd68] font-bold mt-1">
                    ₹{item.price}
                  </div>
                </button>
              ))}

              {visibleMenu.length === 0 && (
                <div className="col-span-full py-10 text-center text-[#c8aeb4]">
                  No available menu items found.
                </div>
              )}
            </div>
          </div>
        </section>

        <aside className="bg-[#35101a] border border-[#713044] rounded-2xl p-5 h-fit xl:sticky xl:top-5">
          {!selectedTable ? (
            <div className="py-20 text-center text-[#c8aeb4]">
              <ShoppingCart size={42} className="mx-auto mb-4 text-[#e7bd68]" />
              <p>Select a table to open its bill.</p>
            </div>
          ) : (
            <>
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-2xl font-bold">
                    Table {selectedTable}
                  </h2>
                  <p className="text-[#c8aeb4] text-sm">Combined bill</p>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setSelectedTable(null);
                    setDraftItems([]);
                    setAddItemMode(false);
                  }}
                  className="p-2 rounded-lg hover:bg-[#650d1c]"
                  aria-label="Close selected table"
                >
                  <X size={20} />
                </button>
              </div>

              <button
                type="button"
                disabled={
                  processing ||
                  addingItem ||
                  Boolean(
                    currentGroup &&
                    currentGroup.orders.length > 0 &&
                    currentGroup.orders.every(
                      (order) => order.paymentStatus === "Paid"
                    )
                  )
                }
                onClick={() => {
                  setAddItemMode(true);
                  setAddItem(null);
                  setAddItemQuantity(1);
                  setAddItemSearch("");
                }}
                className="w-full mt-5 bg-[#c8102e] hover:bg-[#e11d3f] disabled:bg-[#650d1c] py-3 rounded-xl font-bold transition"
              >
                <Plus size={17} className="inline mr-2" />
                Add Item
              </button>

              {addItemMode && (
                <div className="mt-4 bg-[#250910] border border-[#a13a50] rounded-xl p-4">
                  <div className="flex items-center justify-between mb-4">
                    <div>
                      <div className="text-lg font-bold">
                        Add Item to Table {selectedTable}
                      </div>
                      <div className="text-xs text-[#c8aeb4] mt-1">
                        {currentGroup && currentGroup.orders.length > 0
                          ? "This creates a new kitchen batch on the existing order."
                          : "Add another item directly to this POS bill."}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        setAddItemMode(false);
                        setAddItem(null);
                        setAddItemQuantity(1);
                        setAddItemSearch("");
                      }}
                      className="p-1 rounded-lg hover:bg-[#451421]"
                      disabled={addingItem}
                    >
                      <X size={18} />
                    </button>
                  </div>

                  <div className="relative mb-3">
                    <Search
                      size={17}
                      className="absolute left-3 top-1/2 -translate-y-1/2 text-[#c8aeb4]"
                    />

                    <input
                      type="text"
                      value={addItemSearch}
                      onChange={(event) =>
                        setAddItemSearch(event.target.value)
                      }
                      placeholder="Search item to add..."
                      className="w-full bg-[#16060b] border border-[#713044] rounded-lg py-2.5 pl-9 pr-9 text-sm text-white outline-none focus:border-[#e7bd68]"
                      disabled={addingItem}
                    />

                    {addItemSearch && (
                      <button
                        type="button"
                        onClick={() => setAddItemSearch("")}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-[#c8aeb4]"
                        aria-label="Clear add-item search"
                        disabled={addingItem}
                      >
                        <X size={16} />
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-2 max-h-64 overflow-y-auto pr-1">
                    {visibleAddItemMenu.map((item) => {
                      const selected =
                        String(addItem?.id) === String(item.id);

                      return (
                        <button
                          key={item.id}
                          type="button"
                          disabled={addingItem}
                          onClick={() => {
                            setAddItem(item);
                            setAddItemQuantity(1);
                          }}
                          className={`rounded-lg p-3 text-left border transition ${
                            selected
                              ? "border-[#e7bd68] bg-[#c8102e]/30"
                              : "border-[#713044] bg-[#35101a] hover:bg-[#451421]"
                          }`}
                        >
                          <div className="font-bold text-sm line-clamp-2">
                            {item.name}
                          </div>
                          <div className="text-[#e7bd68] text-sm font-bold mt-1">
                            ₹{item.price}
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  {visibleAddItemMenu.length === 0 && (
                    <p className="text-sm text-[#c8aeb4] py-4 text-center">
                      No matching available items.
                    </p>
                  )}

                  {addItem && (
                    <div className="mt-4 bg-[#16060b] rounded-xl p-3">
                      <div className="text-sm text-[#c8aeb4]">
                        Selected item
                      </div>

                      <div className="font-bold mt-1">{addItem.name}</div>

                      <div className="flex items-center justify-between mt-3">
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            disabled={addingItem || addItemQuantity <= 1}
                            onClick={() =>
                              setAddItemQuantity((quantity) =>
                                Math.max(1, quantity - 1)
                              )
                            }
                            className="w-10 h-10 rounded-lg bg-[#451421] hover:bg-[#650d1c] disabled:opacity-40 font-bold"
                          >
                            <Minus size={15} className="mx-auto" />
                          </button>

                          <span className="w-8 text-center font-bold">
                            {addItemQuantity}
                          </span>

                          <button
                            type="button"
                            disabled={addingItem}
                            onClick={() =>
                              setAddItemQuantity((quantity) => quantity + 1)
                            }
                            className="w-10 h-10 rounded-lg bg-[#451421] hover:bg-[#650d1c] disabled:opacity-40 font-bold"
                          >
                            <Plus size={15} className="mx-auto" />
                          </button>
                        </div>

                        <div className="text-[#e7bd68] font-bold">
                          ₹
                          {(
                            Number(addItem.price) * addItemQuantity
                          ).toFixed(2)}
                        </div>
                      </div>

                      <button
                        type="button"
                        disabled={addingItem}
                        onClick={addItemToExistingOrder}
                        className="w-full mt-4 bg-[#c8102e] hover:bg-[#e11d3f] disabled:bg-[#650d1c] py-3 rounded-xl font-bold"
                      >
                        {addingItem ? "Adding..." : "Add to Existing Order"}
                      </button>
                    </div>
                  )}
                </div>
              )}

              {currentGroup && currentGroup.orders.length > 0 && (
                <div className="mt-5 bg-[#250910] rounded-xl p-4">
                  <div className="text-xs uppercase tracking-wide text-[#c8aeb4] mb-3">
                    QR orders combined: {currentGroup.orders.length}
                  </div>

                  <div className="space-y-3 max-h-64 overflow-y-auto">
                    {currentGroup.items.map((item) => (
                      <div
                        key={item.id}
                        className="flex justify-between gap-3 text-sm"
                      >
                        <span>
                          {item.name} × {item.quantity}
                        </span>
                        <span className="whitespace-nowrap">
                          ₹
                          {(
                            Number(item.price) * item.quantity
                          ).toFixed(2)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {draftItems.length > 0 && (
                <div className="mt-4 bg-[#451421] border border-[#a13a50] rounded-xl p-4">
                  <div className="text-xs uppercase tracking-wide text-[#e7bd68] mb-3">
                    POS items
                  </div>

                  <div className="space-y-3">
                    {draftItems.map((item) => (
                      <div
                        key={item.id}
                        className="flex items-center justify-between gap-2 text-sm"
                      >
                        <span>
                          {item.name} × {item.quantity}
                        </span>

                        <button
                          type="button"
                          onClick={() => removeDraftItem(String(item.id))}
                          className="text-red-300 hover:text-white p-1"
                          aria-label={`Remove one ${item.name}`}
                        >
                          <Trash2 size={17} />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="border-t border-[#713044] mt-5 pt-5 flex justify-between text-2xl font-bold">
                <span>TOTAL</span>
                <span className="text-[#e7bd68]">
                  ₹{billTotal.toFixed(2)}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-3 mt-5">
                <button
                  type="button"
                  disabled={processing || billTotal <= 0}
                  onClick={() => completePayment("Cash")}
                  className="flex items-center justify-center gap-2 bg-green-700 hover:bg-green-600 disabled:bg-[#650d1c] py-4 rounded-xl font-bold"
                >
                  <Banknote size={19} />
                  Cash
                </button>

                <button
                  type="button"
                  disabled={processing || billTotal <= 0}
                  onClick={() => completePayment("UPI")}
                  className="flex items-center justify-center gap-2 bg-[#8c263e] hover:bg-[#a8324d] disabled:bg-[#650d1c] py-4 rounded-xl font-bold"
                >
                  <CreditCard size={19} />
                  UPI
                </button>
              </div>

              <div className="grid grid-cols-2 gap-3 mt-3">
                <button
                  type="button"
                  disabled={processing || billItems.length === 0}
                  onClick={printBill}
                  className="flex items-center justify-center gap-2 bg-[#fff3e5] text-[#250910] hover:bg-white disabled:bg-[#650d1c] disabled:text-[#c8aeb4] py-3 rounded-xl font-bold"
                >
                  <Printer size={18} />
                  Print
                </button>

                <button
                  type="button"
                  disabled={
                    processing ||
                    !currentGroup ||
                    currentGroup.unpaid > 0
                  }
                  onClick={clearSelectedTable}
                  className="flex items-center justify-center gap-2 bg-[#c8102e] hover:bg-[#e11d3f] disabled:bg-[#650d1c] py-3 rounded-xl font-bold"
                >
                  <CheckCircle2 size={18} />
                  Clear Table
                </button>
              </div>

              {draftItems.length > 0 && (
                <button
                  type="button"
                  onClick={() => setDraftItems([])}
                  className="w-full mt-3 text-sm text-[#c8aeb4] hover:text-white py-2"
                >
                  Clear POS items
                </button>
              )}
            </>
          )}
        </aside>
      </div>

      <div className="mt-10 border-t border-[#713044] pt-8">
        <TakeawayPOSSection />
      </div>
    </AdminLayout>
  );
}

export default POSPage;
import { useEffect, useMemo, useState } from "react";
import toast from "react-hot-toast";
import {
  Banknote,
  CheckCircle2,
  CreditCard,
  Printer,
  Search,
  ShoppingCart,
  Table2,
  Trash2,
  X,
  Plus,
  Minus,
} from "lucide-react";

import AdminLayout from "../../components/admin/AdminLayout";
import Loading from "../../components/ui/Loading";
import TakeawayPOSSection from "../../components/admin/TakeawayPOSSection";
import { menuService } from "../../services/menuService";
import { orderService } from "../../services/orderService";
import type { MenuItem } from "../../types/menu";
import type { Order, OrderItem, PaymentMethod } from "../../types/order";

const TOTAL_TABLES = 12;

type TableOrder = Order & { tableCleared?: boolean };

type TableGroup = {
  table: number;
  orders: TableOrder[];
  items: OrderItem[];
  total: number;
  unpaid: number;
};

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

function mergeItems(orders: TableOrder[]): OrderItem[] {
  const merged = new Map<string, OrderItem>();

  for (const order of orders) {
    for (const item of order.items) {
      const key = String(item.id);
      const existing = merged.get(key);

      if (existing) {
        merged.set(key, {
          ...existing,
          quantity: existing.quantity + item.quantity,
        });
      } else {
        merged.set(key, { ...item });
      }
    }
  }

  return Array.from(merged.values());
}

function POSPage() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [menu, setMenu] = useState<MenuItem[]>([]);
  const [menuSearch, setMenuSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [selectedTable, setSelectedTable] = useState<number | null>(null);
  const [draftItems, setDraftItems] = useState<OrderItem[]>([]);
  const [processing, setProcessing] = useState(false);

  const [addItemMode, setAddItemMode] = useState(false);
  const [addItem, setAddItem] = useState<MenuItem | null>(null);
  const [addItemQuantity, setAddItemQuantity] = useState(1);
  const [addItemSearch, setAddItemSearch] = useState("");
  const [addingItem, setAddingItem] = useState(false);

  useEffect(() => {
    const unsubscribeOrders = orderService.subscribeToOrders((data) => {
      setOrders(data);
      setLoading(false);
    });

    const unsubscribeMenu = menuService.subscribe((data) => {
      setMenu(data);
    });

    return () => {
      unsubscribeOrders();
      unsubscribeMenu();
    };
  }, []);

  const tableGroups = useMemo<TableGroup[]>(() => {
    const activeOrders = orders
      .map((order) => order as TableOrder)
      .filter(
        (order) =>
          order.tableCleared !== true &&
          order.paymentStatus !== "Paid"
      );

    return Array.from({ length: TOTAL_TABLES }, (_, index) => {
      const table = index + 1;

      const tableOrdersAll = activeOrders
        .filter((order) => Number(order.table) === table)
        .sort(
          (a, b) =>
            new Date(b.createdAt).getTime() -
            new Date(a.createdAt).getTime()
        );

      const currentSessionId = tableOrdersAll[0]?.tableSessionId;

      const tableOrders = currentSessionId
        ? tableOrdersAll
            .filter(
              (order) => order.tableSessionId === currentSessionId
            )
            .sort(
              (a, b) =>
                new Date(a.createdAt).getTime() -
                new Date(b.createdAt).getTime()
            )
        : [];

      return {
        table,
        orders: tableOrders,
        items: mergeItems(tableOrders),
        total: tableOrders.reduce(
          (total, order) => total + Number(order.total),
          0
        ),
        unpaid: tableOrders
          .filter((order) => order.paymentStatus !== "Paid")
          .reduce((total, order) => total + Number(order.total), 0),
      };
    });
  }, [orders]);

  const currentGroup = selectedTable
    ? tableGroups.find((group) => group.table === selectedTable) ?? null
    : null;

  const visibleMenu = menu.filter((item) => {
    if (!item.available) return false;
    const query = menuSearch.trim().toLowerCase();
    return !query || String(item.name).toLowerCase().includes(query);
  });

  const visibleAddItemMenu = menu.filter((item) => {
    if (!item.available) return false;
    const query = addItemSearch.trim().toLowerCase();
    return !query || String(item.name).toLowerCase().includes(query);
  });

  const draftTotal = draftItems.reduce(
    (total, item) =>
      total + Number(item.price) * item.quantity,
    0
  );

  const billTotal = (currentGroup?.total ?? 0) + draftTotal;
  const billItems = [...(currentGroup?.items ?? []), ...draftItems];

  function addDraftItem(item: MenuItem) {
    if (!selectedTable) {
      toast.error("Select a table first.");
      return;
    }

    setDraftItems((current) => {
      const existing = current.find(
        (entry) => String(entry.id) === String(item.id)
      );

      if (existing) {
        return current.map((entry) =>
          String(entry.id) === String(item.id)
            ? { ...entry, quantity: entry.quantity + 1 }
            : entry
        );
      }

      return [
        ...current,
        {
          id: String(item.id),
          name: item.name,
          price: item.price,
          quantity: 1,
        },
      ];
    });
  }

  function removeDraftItem(id: string) {
    setDraftItems((current) =>
      current
        .map((item) =>
          String(item.id) === String(id)
            ? { ...item, quantity: item.quantity - 1 }
            : item
        )
        .filter((item) => item.quantity > 0)
    );
  }

  async function addItemToExistingOrder() {
    if (!selectedTable) {
      toast.error("Select a table first.");
      return;
    }

    if (!addItem) {
      toast.error("Select an item first.");
      return;
    }

    if (addItemQuantity < 1) {
      toast.error("Quantity must be at least 1.");
      return;
    }

    const activeOrders =
      currentGroup?.orders
        .filter(
          (order) =>
            order.paymentStatus !== "Paid" &&
            (order as Order & { tableCleared?: boolean })
              .tableCleared !== true
        )
        .sort(
          (a, b) =>
            new Date(b.createdAt).getTime() -
            new Date(a.createdAt).getTime()
        ) ?? [];

    const targetOrder = activeOrders[0];

    if (!targetOrder) {
      setDraftItems((current) => {
        const existing = current.find(
          (entry) => String(entry.id) === String(addItem.id)
        );

        if (existing) {
          return current.map((entry) =>
            String(entry.id) === String(addItem.id)
              ? {
                  ...entry,
                  quantity: entry.quantity + addItemQuantity,
                }
              : entry
          );
        }

        return [
          ...current,
          {
            id: String(addItem.id),
            name: addItem.name,
            price: addItem.price,
            quantity: addItemQuantity,
          },
        ];
      });

      toast.success(
        `${addItem.name} × ${addItemQuantity} added to Table ${selectedTable}.`
      );

      setAddItem(null);
      setAddItemQuantity(1);
      setAddItemMode(false);
      return;
    }

    if (targetOrder.paymentStatus === "Paid") {
      toast.error("This order is already paid.");
      return;
    }

    setAddingItem(true);

    try {
      const newOrderItem: OrderItem = {
        id: String(addItem.id),
        name: addItem.name,
        price: addItem.price,
        quantity: addItemQuantity,
      };

      await orderService.addItemsToOrder(
        targetOrder.id,
        [newOrderItem]
      );

      toast.success(
        `${addItem.name} × ${addItemQuantity} added to Table ${selectedTable}.`
      );

      setAddItem(null);
      setAddItemQuantity(1);
      setAddItemMode(false);
    } catch (error) {
      console.error("Add item to existing order error:", error);

      const message =
        error instanceof Error ? error.message : "";

      if (message === "ORDER_ALREADY_PAID") {
        toast.error("This order is already paid.");
      } else if (message === "ORDER_NOT_FOUND") {
        toast.error("Order not found. Please refresh the POS.");
      } else {
        toast.error("Unable to add the item. Please try again.");
      }
    } finally {
      setAddingItem(false);
    }
  }

  async function createDirectPOSOrder(method: PaymentMethod) {
    if (!selectedTable || draftItems.length === 0) return;

    const createdAt = new Date().toISOString();

    const tableSessionId =
      currentGroup?.orders[0]?.tableSessionId ??
      `POS-${selectedTable}-${Date.now()}`;

    const posOrder: Order = {
      id: Date.now().toString(),
      table: selectedTable,
      tableSessionId,
      customerUid: "POS",
      customerName: "POS BILL",
      phone: "",
      instructions: "POS order",
      items: draftItems,
      batches: [
        {
          id: `${Date.now()}-pos-batch`,
          items: draftItems,
          status: "Pending",
          createdAt,
        },
      ],
      total: draftTotal,
      status: "Completed",
      paymentStatus: "Unpaid",
      paymentMethod: null,
      paidAt: null,
      createdAt,
    };

    const orderId = await orderService.createOrder(posOrder);
    await orderService.markOrderPaid(orderId, method);
  }

  async function completePayment(method: PaymentMethod) {
    if (!selectedTable) return;

    if (billTotal <= 0) {
      toast.error("There is nothing to bill.");
      return;
    }

    setProcessing(true);

    try {
      if (draftItems.length > 0) {
        await createDirectPOSOrder(method);
      }

      const unpaidOrders =
        currentGroup?.orders.filter(
          (order) => order.paymentStatus !== "Paid"
        ) ?? [];

      for (const order of unpaidOrders) {
        await orderService.markOrderPaid(order.id, method);
      }

      setDraftItems([]);
      toast.success(`Table ${selectedTable} payment completed.`);
    } catch (error) {
      console.error("POS payment error:", error);
      toast.error(
        error instanceof Error
          ? error.message
          : "Payment could not be completed."
      );
    } finally {
      setProcessing(false);
    }
  }

  async function clearSelectedTable() {
    if (!selectedTable) return;

    const group = tableGroups.find(
      (entry) => entry.table === selectedTable
    );

    if (group && group.unpaid > 0) {
      toast.error("Complete payment before clearing the table.");
      return;
    }

    setProcessing(true);

    try {
      for (let attempt = 0; attempt < 20; attempt++) {
        try {
          await orderService.clearTable(selectedTable);
        } catch (error) {
          const message =
            error instanceof Error ? error.message : "";

          if (
            message.includes("has no active order") ||
            message.includes("No order found")
          ) {
            break;
          }

          throw error;
        }
      }

      setDraftItems([]);
      toast.success(`Table ${selectedTable} cleared.`);
    } catch (error) {
      console.error("Clear table error:", error);
      toast.error(
        error instanceof Error
          ? error.message
          : "Unable to clear table."
      );
    } finally {
      setProcessing(false);
    }
  }

  async function printBill() {
    if (!selectedTable || billItems.length === 0) {
      toast.error("There is no bill to print.");
      return;
    }

    try {
      const printer =
        window.IminPrintInstance ??
        (window.IminPrintReady
          ? await window.IminPrintReady
          : null);

      if (!printer || typeof printer.printText !== "function") {
        toast.error(
          "iMin printer is not available. Check the printer connection and reload the POS page."
        );
        console.error("iMin printer is not ready.");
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
      printText(`TABLE ${selectedTable}`, 1, 24, true);
      printText("POS BILL", 1, 22, false);
      printText(new Date().toLocaleString(), 1, 18, false);
      printText("--------------------------------", 0, 20, false);

      const columnWidths = [20, 5, 7];
      const columnAlignments = [0, 1, 2];
      const columnSizes = [20, 20, 20];

      if (typeof printer.printColumnsText === "function") {
        printer.printColumnsText(
          ["ITEM", "QTY", "AMOUNT"],
          columnWidths,
          columnAlignments,
          384,
          columnSizes
        );

        printer.printAndLineFeed?.();

        for (const item of billItems) {
          const amount = Number(item.price) * item.quantity;
          const name = String(item.name).replace(/\s+/g, " ").trim();
          const safeName =
            name.length > 20 ? `${name.slice(0, 19)}…` : name;

          printer.printColumnsText(
            [safeName, String(item.quantity), `₹${amount.toFixed(2)}`],
            columnWidths,
            columnAlignments,
            384,
            columnSizes
          );

          printer.printAndLineFeed?.();
        }
      } else {
        for (const item of billItems) {
          const amount = Number(item.price) * item.quantity;
          const name = String(item.name)
            .replace(/\s+/g, " ")
            .trim()
            .slice(0, 20);

          printText(name, 0, 20, false);
          printText(
            `Qty: ${item.quantity}    ₹${amount.toFixed(2)}`,
            0,
            20,
            false
          );
        }
      }

      printText("--------------------------------", 0, 20, false);

      if (typeof printer.printColumnsText === "function") {
        printer.printColumnsText(
          ["TOTAL", "", `₹${billTotal.toFixed(2)}`],
          [20, 5, 7],
          [0, 1, 2],
          384,
          [24, 24, 24]
        );
        printer.printAndLineFeed?.();
      } else {
        printText(`TOTAL: ₹${billTotal.toFixed(2)}`, 2, 26, true);
      }

      printText("--------------------------------", 0, 20, false);
      printText("Thank you!", 1, 22, true);
      printText("Visit again.", 1, 20, false);

      printer.printAndFeedPaper?.(100);

      toast.success("Bill sent to iMin printer.");
    } catch (error) {
      console.error("iMin print error:", error);
      toast.error("Unable to print the bill on the iMin printer.");
    }
  }

  if (loading) return <Loading />;

  return (
    <AdminLayout title="POS Billing">
      <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_420px] gap-6 text-[#fff3e5]">
        <section>
          <div className="mb-5">
            <h1 className="text-2xl font-bold">Tables</h1>
            <p className="text-[#c8aeb4] text-sm mt-1">
              Orders from multiple phones at the same table are combined here.
            </p>
          </div>

          <div className="grid grid-cols-3 sm:grid-cols-4 gap-3">
            {tableGroups.map((group) => {
              const occupied = group.orders.length > 0;
              const selected = selectedTable === group.table;
              const paid = occupied && group.unpaid === 0;

              return (
                <button
                  key={group.table}
                  type="button"
                  onClick={() => {
                    setSelectedTable(group.table);
                    setDraftItems([]);
                    setAddItemMode(false);
                  }}
                  className={`rounded-2xl p-4 text-left border min-h-28 transition ${
                    selected
                      ? "border-[#e7bd68] bg-[#c8102e]/30 ring-1 ring-[#e7bd68]"
                      : occupied
                        ? paid
                          ? "border-green-700 bg-green-950/30"
                          : "border-[#a87837] bg-[#451421]"
                        : "border-[#713044] bg-[#35101a] hover:bg-[#451421]"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <Table2 size={20} className="text-[#e7bd68]" />
                    <span className="text-[10px] font-bold tracking-wide">
                      {occupied
                        ? paid
                          ? "PAID"
                          : "ACTIVE"
                        : "AVAILABLE"}
                    </span>
                  </div>

                  <div className="text-xl font-bold mt-4">
                    Table {group.table}
                  </div>

                  {occupied && (
                    <div className="text-xs text-[#c8aeb4] mt-1">
                      {group.orders.length} order
                      {group.orders.length === 1 ? "" : "s"}
                    </div>
                  )}
                </button>
              );
            })}
          </div>

          <div className="mt-8 bg-[#35101a] border border-[#713044] rounded-2xl p-5">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="text-xl font-bold">POS Menu</h2>
                <p className="text-[#c8aeb4] text-sm">
                  4 × 4 quick-order layout
                </p>
              </div>

              {selectedTable && (
                <span className="bg-[#650d1c] border border-[#713044] px-3 py-2 rounded-lg text-sm">
                  Table {selectedTable}
                </span>
              )}
            </div>

            <div className="relative mb-4">
              <Search
                size={18}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-[#c8aeb4]"
              />

              <input
                type="text"
                value={menuSearch}
                onChange={(event) => setMenuSearch(event.target.value)}
                placeholder="Search menu items..."
                className="w-full bg-[#250910] border border-[#713044] rounded-xl py-3 pl-10 pr-10 text-sm text-white placeholder:text-[#a98b93] outline-none focus:border-[#e7bd68]"
              />

              {menuSearch && (
                <button
                  type="button"
                  onClick={() => setMenuSearch("")}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#c8aeb4] hover:text-white"
                  aria-label="Clear menu search"
                >
                  <X size={17} />
                </button>
              )}
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-3 max-h-[650px] overflow-y-auto pr-1">
              {visibleMenu.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  disabled={!selectedTable}
                  onClick={() => addDraftItem(item)}
                  className="bg-[#451421] border border-[#713044] hover:border-[#e7bd68] hover:bg-[#650d1c] disabled:opacity-40 disabled:cursor-not-allowed rounded-xl p-3 text-left min-h-36 transition"
                >
                  <div className="h-16 rounded-lg bg-gradient-to-br from-[#650d1c] to-[#c8102e] flex items-center justify-center text-3xl">
                    🍽️
                  </div>

                  <div className="font-bold text-sm mt-2 line-clamp-2">
                    {item.name}
                  </div>

                  <div className="text-[#e7bd68] font-bold mt-1">
                    ₹{item.price}
                  </div>
                </button>
              ))}

              {visibleMenu.length === 0 && (
                <div className="col-span-full py-10 text-center text-[#c8aeb4]">
                  No available menu items found.
                </div>
              )}
            </div>
          </div>
        </section>

        <aside className="bg-[#35101a] border border-[#713044] rounded-2xl p-5 h-fit xl:sticky xl:top-5">
          {!selectedTable ? (
            <div className="py-20 text-center text-[#c8aeb4]">
              <ShoppingCart size={42} className="mx-auto mb-4 text-[#e7bd68]" />
              <p>Select a table to open its bill.</p>
            </div>
          ) : (
            <>
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-2xl font-bold">
                    Table {selectedTable}
                  </h2>
                  <p className="text-[#c8aeb4] text-sm">Combined bill</p>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setSelectedTable(null);
                    setDraftItems([]);
                    setAddItemMode(false);
                  }}
                  className="p-2 rounded-lg hover:bg-[#650d1c]"
                  aria-label="Close selected table"
                >
                  <X size={20} />
                </button>
              </div>

              <button
                type="button"
                disabled={
                  processing ||
                  addingItem ||
                  Boolean(
                    currentGroup &&
                    currentGroup.orders.length > 0 &&
                    currentGroup.orders.every(
                      (order) => order.paymentStatus === "Paid"
                    )
                  )
                }
                onClick={() => {
                  setAddItemMode(true);
                  setAddItem(null);
                  setAddItemQuantity(1);
                  setAddItemSearch("");
                }}
                className="w-full mt-5 bg-[#c8102e] hover:bg-[#e11d3f] disabled:bg-[#650d1c] py-3 rounded-xl font-bold transition"
              >
                <Plus size={17} className="inline mr-2" />
                Add Item
              </button>

              {addItemMode && (
                <div className="mt-4 bg-[#250910] border border-[#a13a50] rounded-xl p-4">
                  <div className="flex items-center justify-between mb-4">
                    <div>
                      <div className="text-lg font-bold">
                        Add Item to Table {selectedTable}
                      </div>
                      <div className="text-xs text-[#c8aeb4] mt-1">
                        {currentGroup && currentGroup.orders.length > 0
                          ? "This creates a new kitchen batch on the existing order."
                          : "Add another item directly to this POS bill."}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        setAddItemMode(false);
                        setAddItem(null);
                        setAddItemQuantity(1);
                        setAddItemSearch("");
                      }}
                      className="p-1 rounded-lg hover:bg-[#451421]"
                      disabled={addingItem}
                    >
                      <X size={18} />
                    </button>
                  </div>

                  <div className="relative mb-3">
                    <Search
                      size={17}
                      className="absolute left-3 top-1/2 -translate-y-1/2 text-[#c8aeb4]"
                    />

                    <input
                      type="text"
                      value={addItemSearch}
                      onChange={(event) =>
                        setAddItemSearch(event.target.value)
                      }
                      placeholder="Search item to add..."
                      className="w-full bg-[#16060b] border border-[#713044] rounded-lg py-2.5 pl-9 pr-9 text-sm text-white outline-none focus:border-[#e7bd68]"
                      disabled={addingItem}
                    />

                    {addItemSearch && (
                      <button
                        type="button"
                        onClick={() => setAddItemSearch("")}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-[#c8aeb4]"
                        aria-label="Clear add-item search"
                        disabled={addingItem}
                      >
                        <X size={16} />
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-2 max-h-64 overflow-y-auto pr-1">
                    {visibleAddItemMenu.map((item) => {
                      const selected =
                        String(addItem?.id) === String(item.id);

                      return (
                        <button
                          key={item.id}
                          type="button"
                          disabled={addingItem}
                          onClick={() => {
                            setAddItem(item);
                            setAddItemQuantity(1);
                          }}
                          className={`rounded-lg p-3 text-left border transition ${
                            selected
                              ? "border-[#e7bd68] bg-[#c8102e]/30"
                              : "border-[#713044] bg-[#35101a] hover:bg-[#451421]"
                          }`}
                        >
                          <div className="font-bold text-sm line-clamp-2">
                            {item.name}
                          </div>
                          <div className="text-[#e7bd68] text-sm font-bold mt-1">
                            ₹{item.price}
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  {visibleAddItemMenu.length === 0 && (
                    <p className="text-sm text-[#c8aeb4] py-4 text-center">
                      No matching available items.
                    </p>
                  )}

                  {addItem && (
                    <div className="mt-4 bg-[#16060b] rounded-xl p-3">
                      <div className="text-sm text-[#c8aeb4]">
                        Selected item
                      </div>

                      <div className="font-bold mt-1">{addItem.name}</div>

                      <div className="flex items-center justify-between mt-3">
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            disabled={addingItem || addItemQuantity <= 1}
                            onClick={() =>
                              setAddItemQuantity((quantity) =>
                                Math.max(1, quantity - 1)
                              )
                            }
                            className="w-10 h-10 rounded-lg bg-[#451421] hover:bg-[#650d1c] disabled:opacity-40 font-bold"
                          >
                            <Minus size={15} className="mx-auto" />
                          </button>

                          <span className="w-8 text-center font-bold">
                            {addItemQuantity}
                          </span>

                          <button
                            type="button"
                            disabled={addingItem}
                            onClick={() =>
                              setAddItemQuantity((quantity) => quantity + 1)
                            }
                            className="w-10 h-10 rounded-lg bg-[#451421] hover:bg-[#650d1c] disabled:opacity-40 font-bold"
                          >
                            <Plus size={15} className="mx-auto" />
                          </button>
                        </div>

                        <div className="text-[#e7bd68] font-bold">
                          ₹
                          {(
                            Number(addItem.price) * addItemQuantity
                          ).toFixed(2)}
                        </div>
                      </div>

                      <button
                        type="button"
                        disabled={addingItem}
                        onClick={addItemToExistingOrder}
                        className="w-full mt-4 bg-[#c8102e] hover:bg-[#e11d3f] disabled:bg-[#650d1c] py-3 rounded-xl font-bold"
                      >
                        {addingItem ? "Adding..." : "Add to Existing Order"}
                      </button>
                    </div>
                  )}
                </div>
              )}

              {currentGroup && currentGroup.orders.length > 0 && (
                <div className="mt-5 bg-[#250910] rounded-xl p-4">
                  <div className="text-xs uppercase tracking-wide text-[#c8aeb4] mb-3">
                    QR orders combined: {currentGroup.orders.length}
                  </div>

                  <div className="space-y-3 max-h-64 overflow-y-auto">
                    {currentGroup.items.map((item) => (
                      <div
                        key={item.id}
                        className="flex justify-between gap-3 text-sm"
                      >
                        <span>
                          {item.name} × {item.quantity}
                        </span>
                        <span className="whitespace-nowrap">
                          ₹
                          {(
                            Number(item.price) * item.quantity
                          ).toFixed(2)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {draftItems.length > 0 && (
                <div className="mt-4 bg-[#451421] border border-[#a13a50] rounded-xl p-4">
                  <div className="text-xs uppercase tracking-wide text-[#e7bd68] mb-3">
                    POS items
                  </div>

                  <div className="space-y-3">
                    {draftItems.map((item) => (
                      <div
                        key={item.id}
                        className="flex items-center justify-between gap-2 text-sm"
                      >
                        <span>
                          {item.name} × {item.quantity}
                        </span>

                        <button
                          type="button"
                          onClick={() => removeDraftItem(String(item.id))}
                          className="text-red-300 hover:text-white p-1"
                          aria-label={`Remove one ${item.name}`}
                        >
                          <Trash2 size={17} />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="border-t border-[#713044] mt-5 pt-5 flex justify-between text-2xl font-bold">
                <span>TOTAL</span>
                <span className="text-[#e7bd68]">
                  ₹{billTotal.toFixed(2)}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-3 mt-5">
                <button
                  type="button"
                  disabled={processing || billTotal <= 0}
                  onClick={() => completePayment("Cash")}
                  className="flex items-center justify-center gap-2 bg-green-700 hover:bg-green-600 disabled:bg-[#650d1c] py-4 rounded-xl font-bold"
                >
                  <Banknote size={19} />
                  Cash
                </button>

                <button
                  type="button"
                  disabled={processing || billTotal <= 0}
                  onClick={() => completePayment("UPI")}
                  className="flex items-center justify-center gap-2 bg-[#8c263e] hover:bg-[#a8324d] disabled:bg-[#650d1c] py-4 rounded-xl font-bold"
                >
                  <CreditCard size={19} />
                  UPI
                </button>
              </div>

              <div className="grid grid-cols-2 gap-3 mt-3">
                <button
                  type="button"
                  disabled={processing || billItems.length === 0}
                  onClick={printBill}
                  className="flex items-center justify-center gap-2 bg-[#fff3e5] text-[#250910] hover:bg-white disabled:bg-[#650d1c] disabled:text-[#c8aeb4] py-3 rounded-xl font-bold"
                >
                  <Printer size={18} />
                  Print
                </button>

                <button
                  type="button"
                  disabled={
                    processing ||
                    !currentGroup ||
                    currentGroup.unpaid > 0
                  }
                  onClick={clearSelectedTable}
                  className="flex items-center justify-center gap-2 bg-[#c8102e] hover:bg-[#e11d3f] disabled:bg-[#650d1c] py-3 rounded-xl font-bold"
                >
                  <CheckCircle2 size={18} />
                  Clear Table
                </button>
              </div>

              {draftItems.length > 0 && (
                <button
                  type="button"
                  onClick={() => setDraftItems([])}
                  className="w-full mt-3 text-sm text-[#c8aeb4] hover:text-white py-2"
                >
                  Clear POS items
                </button>
              )}
            </>
          )}
        </aside>
      </div>

      <div className="mt-10 border-t border-[#713044] pt-8">
        <TakeawayPOSSection />
      </div>
    </AdminLayout>
  );
}

export default POSPage;
