import {
  useEffect,
  useMemo,
  useState,
} from "react";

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
} from "lucide-react";

import AdminLayout from "../../components/admin/AdminLayout";
import Loading from "../../components/ui/Loading";

import {
  menuService,
} from "../../services/menuService";

import {
  orderService,
} from "../../services/orderService";

import type {
  MenuItem,
} from "../../types/menu";

import type {
  Order,
  OrderItem,
  PaymentMethod,
} from "../../types/order";


const TOTAL_TABLES = 12;


type TableOrder = Order & {
  tableCleared?: boolean;
};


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

    IminPrinter?: new (
      address?: string
    ) => IminPrintInstanceType;

    IminPrintReady?: Promise<
      IminPrintInstanceType | null
    >;
  }
}


declare global {
  interface Window {
    IminPrintInstance?: IminPrintInstanceType;
    IminPrinter?: IminPrintInstanceType;
  }
}


// =========================================
// MERGE ITEMS
// =========================================

function mergeItems(
  orders: TableOrder[]
): OrderItem[] {

  const merged =
    new Map<string, OrderItem>();


  for (
    const order of orders
  ) {

    for (
      const item of order.items
    ) {

      const existing =
        merged.get(
          String(item.id)
        );


      if (existing) {

        merged.set(
          String(item.id),
          {
            ...existing,
            quantity:
              existing.quantity +
              item.quantity,
          }
        );

      } else {

        merged.set(
          String(item.id),
          {
            ...item,
          }
        );

      }

    }

  }


  return Array.from(
    merged.values()
  );

}


// =========================================
// POS PAGE
// =========================================

function POSPage() {

  const [
    orders,
    setOrders,
  ] =
    useState<Order[]>(
      []
    );


  const [
    menu,
    setMenu,
  ] =
    useState<MenuItem[]>(
      []
    );


  const [
    menuSearch,
    setMenuSearch,
  ] =
    useState("");


  const [
    loading,
    setLoading,
  ] =
    useState(true);


  const [
    selectedTable,
    setSelectedTable,
  ] =
    useState<number | null>(
      null
    );


  const [
    draftItems,
    setDraftItems,
  ] =
    useState<OrderItem[]>(
      []
    );


  const [
    processing,
    setProcessing,
  ] =
    useState(false);


  // =========================================
  // ADD ITEM TO EXISTING ORDER
  // =========================================

  const [
    addItemMode,
    setAddItemMode,
  ] =
    useState(false);


  const [
    addItem,
    setAddItem,
  ] =
    useState<MenuItem | null>(
      null
    );


  const [
    addItemQuantity,
    setAddItemQuantity,
  ] =
    useState(1);


  const [
    addItemSearch,
    setAddItemSearch,
  ] =
    useState("");


  const [
    addingItem,
    setAddingItem,
  ] =
    useState(false);


  // =========================================
  // FIRESTORE
  // =========================================

  useEffect(() => {

    const unsubscribeOrders =
      orderService.subscribeToOrders(
        (data) => {

          setOrders(
            data
          );

          setLoading(
            false
          );

        }
      );


    const unsubscribeMenu =
      menuService.subscribe(
        (data) => {

          setMenu(
            data
          );

        }
      );


    return () => {

      unsubscribeOrders();

      unsubscribeMenu();

    };

  }, []);


  // =========================================
  // TABLE GROUPS
  // =========================================

  const tableGroups =
    useMemo<TableGroup[]>(
      () => {

        // Only orders that are actually still running
        // belong to the current POS bill.
        //
        // Paid orders from an earlier run must not be
        // mixed into the current table again.
        const activeOrders =
          orders
            .map(
              (order) =>
                order as TableOrder
            )
            .filter(
              (order) =>
                order.tableCleared !== true &&
                order.paymentStatus !== "Paid"
            );


        return Array.from(
          {
            length:
              TOTAL_TABLES,
          },
          (
            _,
            index
          ) => {

            const table =
              index + 1;


            // ---------------------------------------
            // CURRENT TABLE SESSION
            // ---------------------------------------
            //
            // A table can have old orders from
            // previous customers/sessions.
            //
            // The QR system gives each table session
            // its own tableSessionId. Therefore we
            // MUST NOT combine every historical order
            // belonging to the same table.
            //
            // The newest uncleared order identifies
            // the current running table session.
            // ---------------------------------------

            // ---------------------------------------
            // CURRENT RUNNING TABLE SESSION
            // ---------------------------------------
            //
            // Among the unpaid/uncleared orders for this
            // table, the newest order identifies the
            // currently running table session.
            //
            // Then we keep every unpaid order from that
            // same session. This still combines orders
            // from multiple phones at the same table,
            // while excluding older paid orders.
            const tableOrdersAll =
              activeOrders
                .filter(
                  (order) =>
                    Number(
                      order.table
                    ) === table
                )
                .sort(
                  (
                    a,
                    b
                  ) =>
                    new Date(
                      b.createdAt
                    ).getTime() -
                    new Date(
                      a.createdAt
                    ).getTime()
                );


            const currentSessionId =
              tableOrdersAll[0]
                ?.tableSessionId;


            const tableOrders =
              currentSessionId
                ? tableOrdersAll
                    .filter(
                      (order) =>
                        order.tableSessionId ===
                        currentSessionId
                    )
                    .sort(
                      (
                        a,
                        b
                      ) =>
                        new Date(
                          a.createdAt
                        ).getTime() -
                        new Date(
                          b.createdAt
                        ).getTime()
                    )
                : [];


            return {

              table,

              orders:
                tableOrders,

              items:
                mergeItems(
                  tableOrders
                ),

              total:
                tableOrders.reduce(
                  (
                    total,
                    order
                  ) =>
                    total +
                    Number(
                      order.total
                    ),
                  0
                ),

              unpaid:
                tableOrders
                  .filter(
                    (order) =>
                      order.paymentStatus !==
                      "Paid"
                  )
                  .reduce(
                    (
                      total,
                      order
                    ) =>
                      total +
                      Number(
                        order.total
                      ),
                    0
                  ),

            };

          }
        );

      },
      [
        orders,
      ]
    );


  // =========================================
  // CURRENT TABLE
  // =========================================

  const currentGroup =
    selectedTable
      ? tableGroups.find(
          (group) =>
            group.table ===
            selectedTable
        ) ?? null
      : null;


  // =========================================
  // MENU
  // =========================================

  const visibleMenu =
    menu.filter(
      (item) => {

        if (!item.available) {
          return false;
        }

        const query =
          menuSearch
            .trim()
            .toLowerCase();

        return (
          !query ||
          String(item.name)
            .toLowerCase()
            .includes(query)
        );

      }
    );


  const visibleAddItemMenu =
    menu.filter(
      (item) => {

        if (!item.available) {
          return false;
        }

        const query =
          addItemSearch
            .trim()
            .toLowerCase();

        return (
          !query ||
          String(item.name)
            .toLowerCase()
            .includes(query)
        );

      }
    );


  // =========================================
  // DRAFT TOTAL
  // =========================================

  const draftTotal =
    draftItems.reduce(
      (
        total,
        item
      ) =>
        total +
        Number(item.price) *
        item.quantity,
      0
    );


  const billTotal =
    (
      currentGroup?.total ??
      0
    ) +
    draftTotal;


  const billItems = [
    ...(currentGroup?.items ?? []),
    ...draftItems,
  ];


  // =========================================
  // ADD POS ITEM
  // =========================================

  function addDraftItem(
    item: MenuItem
  ) {

    if (
      !selectedTable
    ) {

      toast.error(
        "Select a table first."
      );

      return;

    }


    setDraftItems(
      (
        current
      ) => {

        const existing =
          current.find(
            (entry) =>
              String(
                entry.id
              ) ===
              String(
                item.id
              )
          );


        if (existing) {

          return current.map(
            (
              entry
            ) =>
              String(
                entry.id
              ) ===
              String(
                item.id
              )
                ? {
                    ...entry,
                    quantity:
                      entry.quantity +
                      1,
                  }
                : entry
          );

        }


        return [
          ...current,
          {
            id:
              String(
                item.id
              ),

            name:
              item.name,

            price:
              item.price,

            quantity:
              1,
          },
        ];

      }
    );

  }


  // =========================================
  // REMOVE POS ITEM
  // =========================================

  function removeDraftItem(
    id: string
  ) {

    setDraftItems(
      (
        current
      ) =>
        current
          .map(
            (
              item
            ) =>
              String(
                item.id
              ) ===
              String(id)
                ? {
                    ...item,
                    quantity:
                      item.quantity -
                      1,
                  }
                : item
          )
          .filter(
            (
              item
            ) =>
              item.quantity >
              0
          )
    );

  }


  // =========================================
  // ADD ITEM TO EXISTING ORDER / POS BILL
  // =========================================

  async function addItemToExistingOrder() {

    if (!selectedTable) {
      toast.error(
        "Select a table first."
      );
      return;
    }

    if (!addItem) {
      toast.error(
        "Select an item first."
      );
      return;
    }

    if (addItemQuantity < 1) {
      toast.error(
        "Quantity must be at least 1."
      );
      return;
    }

    // Find the CURRENT RUNNING order, if one exists.
    //
    // If there is no active QR/customer order, the table may
    // still contain POS draft items. In that case, add the
    // selected item directly to the POS bill instead of
    // blocking the user.
    const activeOrders =
      currentGroup?.orders
        .filter(
          (order) =>
            order.paymentStatus !== "Paid" &&
            (
              order as Order & {
                tableCleared?: boolean;
              }
            ).tableCleared !== true
        )
        .sort(
          (a, b) =>
            new Date(
              b.createdAt
            ).getTime() -
            new Date(
              a.createdAt
            ).getTime()
        ) ?? [];

    const targetOrder =
      activeOrders[0];

    // ---------------------------------------
    // NO ACTIVE CUSTOMER ORDER
    // ---------------------------------------
    //
    // This is the important case for a table that
    // currently contains only POS items. Add the
    // item to the POS draft instead of requiring
    // an existing QR order.
    if (!targetOrder) {

      setDraftItems(
        (current) => {

          const existing =
            current.find(
              (entry) =>
                String(entry.id) ===
                String(addItem.id)
            );

          if (existing) {
            return current.map(
              (entry) =>
                String(entry.id) ===
                String(addItem.id)
                  ? {
                      ...entry,
                      quantity:
                        entry.quantity +
                        addItemQuantity,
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
        }
      );

      toast.success(
        `${addItem.name} × ${addItemQuantity} added to Table ${selectedTable}.`
      );

      setAddItem(null);
      setAddItemQuantity(1);
      setAddItemMode(false);

      return;
    }

    if (targetOrder.paymentStatus === "Paid") {
      toast.error(
        "This order is already paid. Additional items cannot be added to it."
      );
      return;
    }

    setAddingItem(true);

    try {

      const newOrderItem: OrderItem = {
        id: String(
          addItem.id
        ),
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

      console.error(
        "Add item to existing order error:",
        error
      );

      const message =
        error instanceof Error
          ? error.message
          : "Unable to add item.";

      if (message === "ORDER_ALREADY_PAID") {

        toast.error(
          "This order is already paid. Additional items cannot be added."
        );

      } else if (message === "ORDER_NOT_FOUND") {

        toast.error(
          "The customer order could not be found. Please refresh the POS."
        );

      } else {

        toast.error(
          "Unable to add the item. Please try again."
        );

      }

    } finally {

      setAddingItem(false);

    }

  }


  // =========================================
  // CREATE DIRECT POS ORDER
  // =========================================

  async function createDirectPOSOrder(
    method: PaymentMethod
  ) {

    if (
      !selectedTable ||
      draftItems.length ===
        0
    ) {

      return;

    }


    const createdAt =
      new Date()
        .toISOString();


    const tableSessionId =
      currentGroup?.orders[0]
        ?.tableSessionId ??
      `POS-${selectedTable}-${Date.now()}`;


    const posOrder: Order = {

      id:
        Date.now()
          .toString(),

      table:
        selectedTable,

      tableSessionId,

      customerUid:
        "POS",

      customerName:
        "POS BILL",

      phone:
        "",

      instructions:
        "POS order",

      items:
        draftItems,

      batches: [
        {
          id:
            `${Date.now()}-pos-batch`,

          items:
            draftItems,

          status:
            "Pending",

          createdAt,
        },
      ],

      total:
        draftTotal,

      status:
        "Completed",

      paymentStatus:
        "Unpaid",

      paymentMethod:
        null,

      paidAt:
        null,

      createdAt,

    };


    const orderId =
      await orderService.createOrder(
        posOrder
      );


    await orderService.markOrderPaid(
      orderId,
      method
    );

  }


  // =========================================
  // COMPLETE PAYMENT
  // =========================================

  async function completePayment(
    method: PaymentMethod
  ) {

    if (
      !selectedTable
    ) {

      return;

    }


    if (
      billTotal <=
      0
    ) {

      toast.error(
        "There is nothing to bill."
      );

      return;

    }


    setProcessing(
      true
    );


    try {

      // ---------------------------------------
      // DIRECT POS ITEMS
      // ---------------------------------------

      if (
        draftItems.length >
        0
      ) {

        await createDirectPOSOrder(
          method
        );

      }


      // ---------------------------------------
      // EXISTING QR ORDERS
      // ---------------------------------------

      const unpaidOrders =
        currentGroup?.orders.filter(
          (order) =>
            order.paymentStatus !==
            "Paid"
        ) ?? [];


      for (
        const order of unpaidOrders
      ) {

        await orderService.markOrderPaid(
          order.id,
          method
        );

      }


      setDraftItems(
        []
      );


      toast.success(
        `Table ${selectedTable} payment completed.`
      );

    } catch (
      error
    ) {

      console.error(
        "POS payment error:",
        error
      );


      toast.error(
        error instanceof Error
          ? error.message
          : "Payment could not be completed."
      );

    } finally {

      setProcessing(
        false
      );

    }

  }


  // =========================================
  // CLEAR TABLE
  // =========================================

  async function clearSelectedTable() {

    if (
      !selectedTable
    ) {

      return;

    }


    const group =
      tableGroups.find(
        (entry) =>
          entry.table ===
          selectedTable
      );


    if (
      group &&
      group.unpaid >
      0
    ) {

      toast.error(
        "Complete payment before clearing the table."
      );

      return;

    }


    setProcessing(
      true
    );


    try {

      /*
       * The current order service clears one
       * uncleared order at a time.
       *
       * We therefore repeat it until every
       * order belonging to this table has
       * been cleared.
       */

      for (
        let attempt = 0;
        attempt <
        20;
        attempt++
      ) {

        try {

          await orderService.clearTable(
            selectedTable
          );

        } catch (
          error
        ) {

          const message =
            error instanceof Error
              ? error.message
              : "";


          if (
            message.includes(
              "has no active order"
            ) ||
            message.includes(
              "No order found"
            )
          ) {

            break;

          }


          throw error;

        }

      }


      setDraftItems(
        []
      );


      toast.success(
        `Table ${selectedTable} cleared.`
      );

    } catch (
      error
    ) {

      console.error(
        "Clear table error:",
        error
      );


      toast.error(
        error instanceof Error
          ? error.message
          : "Unable to clear table."
      );

    } finally {

      setProcessing(
        false
      );

    }

  }


  // =========================================
  // PRINT BILL — iMin BUILT-IN PRINTER
  // =========================================

  function printBill() {

    if (
      !selectedTable ||
      billItems.length === 0
    ) {
      toast.error(
        "There is no bill to print."
      );
      return;
    }


    const printer =
      window.IminPrintInstance ??
      window.IminPrinter;


    if (
      !printer ||
      typeof printer.printText !==
        "function"
    ) {

      toast.error(
        "iMin printer is not available on this device."
      );

      console.error(
        "iMin JS printer bridge not found."
      );

      return;
    }


    try {

      // M2 Max is a 58mm printer.
      // iMin documents 384 dots as the effective
      // printable width for 58mm paper.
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

        printer.setAlignment?.(
          alignment
        );

        printer.setTextSize?.(
          size
        );

        printer.setTextStyle?.(
          bold ? 1 : 0
        );

        printer.printText?.(
          `${text}\n`,
          0
        );

      };


      printText(
        "REDDY'S KITCHEN",
        1,
        30,
        true
      );

      printText(
        `TABLE ${selectedTable}`,
        1,
        24,
        true
      );

      printText(
        "POS BILL",
        1,
        22,
        false
      );

      printText(
        new Date().toLocaleString(),
        1,
        18,
        false
      );

      printText(
        "--------------------------------",
        0,
        20,
        false
      );


      const columnWidths = [
        20,
        5,
        7,
      ];

      const columnAlignments = [
        0,
        1,
        2,
      ];

      const columnSizes = [
        20,
        20,
        20,
      ];


      if (
        typeof printer.printColumnsText ===
        "function"
      ) {

        printer.printColumnsText(
          [
            "ITEM",
            "QTY",
            "AMOUNT",
          ],
          columnWidths,
          columnAlignments,
          384,
          columnSizes
        );

        printer.printAndLineFeed?.();


        for (
          const item of billItems
        ) {

          const amount =
            Number(item.price) *
            item.quantity;

          const name =
            String(
              item.name
            )
              .replace(
                /\s+/g,
                " "
              )
              .trim();


          // Keep the item column inside the
          // 20-character thermal column.
          const safeName =
            name.length > 20
              ? `${name.slice(0, 19)}…`
              : name;


          printer.printColumnsText(
            [
              safeName,
              String(
                item.quantity
              ),
              `₹${amount.toFixed(2)}`,
            ],
            columnWidths,
            columnAlignments,
            384,
            columnSizes
          );

          printer.printAndLineFeed?.();

        }

      } else {

        // Compatibility fallback for an older
        // iMin JS bridge without printColumnsText.
        for (
          const item of billItems
        ) {

          const amount =
            Number(item.price) *
            item.quantity;

          const name =
            String(
              item.name
            )
              .replace(
                /\s+/g,
                " "
              )
              .trim()
              .slice(
                0,
                20
              );

          printText(
            name,
            0,
            20,
            false
          );

          printText(
            `Qty: ${item.quantity}    ₹${amount.toFixed(2)}`,
            0,
            20,
            false
          );

        }

      }


      printText(
        "--------------------------------",
        0,
        20,
        false
      );


      if (
        typeof printer.printColumnsText ===
        "function"
      ) {

        printer.printColumnsText(
          [
            "TOTAL",
            "",
            `₹${billTotal.toFixed(2)}`,
          ],
          [
            20,
            5,
            7,
          ],
          [
            0,
            1,
            2,
          ],
          384,
          [
            24,
            24,
            24,
          ]
        );

        printer.printAndLineFeed?.();

      } else {

        printText(
          `TOTAL: ₹${billTotal.toFixed(2)}`,
          2,
          26,
          true
        );

      }


      printText(
        "--------------------------------",
        0,
        20,
        false
      );

      printText(
        "Thank you!",
        1,
        22,
        true
      );

      printText(
        "Visit again.",
        1,
        20,
        false
      );


      // Feed a small amount of paper at the end.
      printer.printAndFeedPaper?.(
        24
      );


      toast.success(
        "Bill sent to iMin printer."
      );


    } catch (
      error
    ) {

      console.error(
        "iMin print error:",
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

  if (
    loading
  ) {

    return (
      <Loading />
    );

  }


  // =========================================
  // UI
  // =========================================

  return (

    <AdminLayout
      title="POS Billing"
    >

      <div className="
        grid
        grid-cols-1
        xl:grid-cols-[minmax(0,1fr)_420px]
        gap-6
      ">


        {/* ================================= */}
        {/* LEFT */}
        {/* ================================= */}

        <section>


          {/* TABLES */}

          <div className="mb-5">

            <h1 className="text-2xl font-bold">
              Tables
            </h1>

            <p className="text-gray-400 text-sm mt-1">
              Orders from multiple phones at the same table are combined here.
            </p>

          </div>


          <div className="
            grid
            grid-cols-3
            sm:grid-cols-4
            gap-3
          ">

            {tableGroups.map(
              (
                group
              ) => {

                const occupied =
                  group.orders.length >
                  0;


                const selected =
                  selectedTable ===
                  group.table;


                const paid =
                  occupied &&
                  group.unpaid ===
                  0;


                return (

                  <button
                    key={
                      group.table
                    }
                    type="button"
                    onClick={() => {

                      setSelectedTable(
                        group.table
                      );

                      setDraftItems(
                        []
                      );

                    }}
                    className={`
                      rounded-2xl
                      p-4
                      text-left
                      border
                      transition
                      min-h-28

                      ${
                        selected
                          ? "border-red-500 bg-red-600/20"
                          : occupied
                            ? paid
                              ? "border-green-700 bg-green-950/30"
                              : "border-yellow-700 bg-yellow-950/20"
                            : "border-zinc-800 bg-zinc-900 hover:bg-zinc-800"
                      }
                    `}
                  >

                    <div className="flex items-center justify-between">

                      <Table2
                        size={
                          20
                        }
                      />

                      <span className="text-xs font-bold">

                        {
                          occupied
                            ? paid
                              ? "PAID"
                              : "ACTIVE"
                            : "AVAILABLE"
                        }

                      </span>

                    </div>


                    <div className="text-xl font-bold mt-4">

                      Table {
                        group.table
                      }

                    </div>


                    {occupied && (

                      <div className="text-xs text-gray-400 mt-1">

                        {
                          group.orders.length
                        }

                        {" "}

                        order

                        {
                          group.orders.length ===
                          1
                            ? ""
                            : "s"
                        }

                      </div>

                    )}

                  </button>

                );

              }
            )}

          </div>


          {/* ================================= */}
          {/* POS MENU */}
          {/* ================================= */}

          <div className="
            mt-8
            bg-zinc-900
            border
            border-zinc-800
            rounded-2xl
            p-5
          ">

            <div className="
              flex
              items-center
              justify-between
              mb-4
            ">

              <div>

                <h2 className="text-xl font-bold">
                  POS Menu
                </h2>

                <p className="text-gray-500 text-sm">
                  4 × 4 quick-order layout
                </p>

              </div>


              {selectedTable && (

                <span className="
                  bg-zinc-800
                  px-3
                  py-2
                  rounded-lg
                  text-sm
                ">

                  Table {
                    selectedTable
                  }

                </span>

              )}

            </div>


            <div className="relative mb-4">

              <Search
                size={18}
                className="
                  absolute
                  left-3
                  top-1/2
                  -translate-y-1/2
                  text-gray-500
                "
              />

              <input
                type="text"
                value={menuSearch}
                onChange={(event) =>
                  setMenuSearch(
                    event.target.value
                  )
                }
                placeholder="Search menu items..."
                className="
                  w-full
                  bg-zinc-950
                  border
                  border-zinc-700
                  rounded-xl
                  py-3
                  pl-10
                  pr-10
                  text-sm
                  text-white
                  placeholder:text-gray-500
                  outline-none
                  focus:border-red-500
                "
              />

              {menuSearch && (
                <button
                  type="button"
                  onClick={() =>
                    setMenuSearch("")
                  }
                  className="
                    absolute
                    right-3
                    top-1/2
                    -translate-y-1/2
                    text-gray-500
                    hover:text-white
                  "
                  aria-label="Clear menu search"
                >
                  <X size={17} />
                </button>
              )}

            </div>


            <div className="
              grid
              grid-cols-4
              gap-3
              max-h-[650px]
              overflow-y-auto
              pr-1
            ">

              {visibleMenu.map(
                (
                  item
                ) => (

                  <button
                    key={
                      item.id
                    }
                    type="button"
                    disabled={
                      !selectedTable
                    }
                    onClick={() =>
                      addDraftItem(
                        item
                      )
                    }
                    className="
                      bg-zinc-800
                      hover:bg-zinc-700
                      disabled:opacity-40
                      disabled:cursor-not-allowed
                      rounded-xl
                      p-3
                      text-left
                      min-h-36
                      transition
                    "
                  >

                    <div className="
                      h-16
                      rounded-lg
                      bg-gradient-to-br
                      from-red-700
                      to-orange-500
                      flex
                      items-center
                      justify-center
                      text-3xl
                    ">

                      🍽️

                    </div>


                    <div className="
                      font-bold
                      text-sm
                      mt-2
                      line-clamp-2
                    ">

                      {
                        item.name
                      }

                    </div>


                    <div className="
                      text-yellow-400
                      font-bold
                      mt-1
                    ">

                      ₹{
                        item.price
                      }

                    </div>

                  </button>

                )
              )}

            </div>

          </div>

        </section>


        {/* ================================= */}
        {/* BILL */}
        {/* ================================= */}

        <aside className="
          bg-zinc-900
          border
          border-zinc-800
          rounded-2xl
          p-5
          h-fit
          sticky
          top-5
        ">

          {!selectedTable ? (

            <div className="
              py-20
              text-center
              text-gray-500
            ">

              <ShoppingCart
                size={
                  42
                }
                className="
                  mx-auto
                  mb-4
                "
              />

              <p>
                Select a table to open its bill.
              </p>

            </div>

          ) : (

            <>

              {/* BILL HEADER */}

              <div className="
                flex
                items-center
                justify-between
              ">

                <div>

                  <h2 className="text-2xl font-bold">

                    Table {
                      selectedTable
                    }

                  </h2>

                  <p className="text-gray-500 text-sm">
                    Combined bill
                  </p>

                </div>


                <button
                  type="button"
                  onClick={() => {

                    setSelectedTable(
                      null
                    );

                    setDraftItems(
                      []
                    );

                  }}
                  className="
                    p-2
                    rounded-lg
                    hover:bg-zinc-800
                  "
                >

                  <X
                    size={
                      20
                    }
                  />

                </button>

              </div>


              {/* ADD ITEM TO BILL */}

              {selectedTable && (

                <button
                  type="button"
                  disabled={
                    processing ||
                    addingItem ||
                    Boolean(
                      currentGroup &&
                      currentGroup.orders.length > 0 &&
                      currentGroup.orders.every(
                        (order) =>
                          order.paymentStatus === "Paid"
                      )
                    )
                  }
                  onClick={() => {
                    setAddItemMode(true);
                    setAddItem(null);
                    setAddItemQuantity(1);
                    setAddItemSearch("");
                  }}
                  className="
                    w-full
                    mt-5
                    bg-orange-600
                    hover:bg-orange-700
                    disabled:bg-zinc-700
                    disabled:text-gray-500
                    py-3
                    rounded-xl
                    font-bold
                    transition
                  "
                >

                  ➕ Add Item

                </button>

              )}


              {/* ADD ITEM PANEL */}

              {addItemMode &&
                selectedTable && (

                <div className="
                  mt-4
                  bg-orange-950/30
                  border
                  border-orange-800
                  rounded-xl
                  p-4
                ">

                  <div className="flex items-center justify-between mb-4">

                    <div>

                      <div className="text-lg font-bold">
                        Add Item to Table {selectedTable}
                      </div>

                      <div className="text-xs text-gray-400 mt-1">
                        {currentGroup &&
                        currentGroup.orders.length > 0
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
                      className="p-1 rounded-lg hover:bg-zinc-800"
                      disabled={addingItem}
                    >
                      <X size={18} />
                    </button>

                  </div>


                  <div className="relative mb-3">

                    <Search
                      size={17}
                      className="
                        absolute
                        left-3
                        top-1/2
                        -translate-y-1/2
                        text-gray-500
                      "
                    />

                    <input
                      type="text"
                      value={addItemSearch}
                      onChange={(event) =>
                        setAddItemSearch(
                          event.target.value
                        )
                      }
                      placeholder="Search item to add..."
                      className="
                        w-full
                        bg-zinc-950
                        border
                        border-zinc-700
                        rounded-lg
                        py-2.5
                        pl-9
                        pr-9
                        text-sm
                        text-white
                        placeholder:text-gray-500
                        outline-none
                        focus:border-orange-500
                      "
                      disabled={addingItem}
                    />

                    {addItemSearch && (
                      <button
                        type="button"
                        onClick={() =>
                          setAddItemSearch("")
                        }
                        className="
                          absolute
                          right-3
                          top-1/2
                          -translate-y-1/2
                          text-gray-500
                          hover:text-white
                        "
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
                        String(addItem?.id) ===
                        String(item.id);


                      return (

                        <button
                          key={item.id}
                          type="button"
                          disabled={addingItem}
                          onClick={() => {
                            setAddItem(item);
                            setAddItemQuantity(1);
                          }}
                          className={`
                            rounded-lg
                            p-3
                            text-left
                            border
                            transition
                            ${
                              selected
                                ? "border-orange-500 bg-orange-600/20"
                                : "border-zinc-700 bg-zinc-900 hover:bg-zinc-800"
                            }
                          `}
                        >

                          <div className="font-bold text-sm line-clamp-2">
                            {item.name}
                          </div>

                          <div className="text-yellow-400 text-sm font-bold mt-1">
                            ₹{item.price}
                          </div>

                        </button>

                      );

                    })}

                  </div>


                  {addItem && (

                    <div className="mt-4 bg-zinc-950 rounded-xl p-3">

                      <div className="text-sm text-gray-400">
                        Selected item
                      </div>

                      <div className="font-bold mt-1">
                        {addItem.name}
                      </div>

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
                            className="w-9 h-9 rounded-lg bg-zinc-800 hover:bg-zinc-700 disabled:opacity-40 font-bold"
                          >
                            −
                          </button>

                          <span className="w-8 text-center font-bold">
                            {addItemQuantity}
                          </span>

                          <button
                            type="button"
                            disabled={addingItem}
                            onClick={() =>
                              setAddItemQuantity((quantity) =>
                                quantity + 1
                              )
                            }
                            className="w-9 h-9 rounded-lg bg-zinc-800 hover:bg-zinc-700 disabled:opacity-40 font-bold"
                          >
                            +
                          </button>

                        </div>

                        <div className="text-yellow-400 font-bold">
                          ₹{
                            (
                              Number(addItem.price) *
                              addItemQuantity
                            ).toFixed(2)
                          }
                        </div>

                      </div>


                      <button
                        type="button"
                        disabled={addingItem}
                        onClick={addItemToExistingOrder}
                        className="
                          w-full
                          mt-4
                          bg-orange-600
                          hover:bg-orange-700
                          disabled:bg-zinc-700
                          py-3
                          rounded-xl
                          font-bold
                        "
                      >

                        {addingItem
                          ? "Adding..."
                          : "Add to Existing Order"}

                      </button>

                    </div>

                  )}

                </div>

              )}


              {/* QR ORDERS */}

              {currentGroup &&
                currentGroup.orders.length >
                0 && (

                <div className="
                  mt-5
                  bg-zinc-950
                  rounded-xl
                  p-4
                ">

                  <div className="
                    text-xs
                    uppercase
                    tracking-wide
                    text-gray-500
                    mb-3
                  ">

                    QR orders combined: {
                      currentGroup.orders.length
                    }

                  </div>


                  <div className="
                    space-y-2
                    max-h-64
                    overflow-y-auto
                  ">

                    {currentGroup.items.map(
                      (
                        item
                      ) => (

                        <div
                          key={
                            item.id
                          }
                          className="
                            flex
                            justify-between
                            gap-3
                            text-sm
                          "
                        >

                          <span>

                            {
                              item.name
                            }

                            {" × "}

                            {
                              item.quantity
                            }

                          </span>


                          <span>

                            ₹{
                              (
                                Number(
                                  item.price
                                ) *
                                item.quantity
                              ).toFixed(
                                2
                              )
                            }

                          </span>

                        </div>

                      )
                    )}

                  </div>

                </div>

              )}


              {/* POS ITEMS */}

              {draftItems.length >
                0 && (

                <div className="
                  mt-4
                  bg-blue-950/30
                  border
                  border-blue-800
                  rounded-xl
                  p-4
                ">

                  <div className="
                    text-xs
                    uppercase
                    tracking-wide
                    text-blue-300
                    mb-3
                  ">

                    POS items

                  </div>


                  <div className="space-y-2">

                    {draftItems.map(
                      (
                        item
                      ) => (

                        <div
                          key={
                            item.id
                          }
                          className="
                            flex
                            items-center
                            justify-between
                            gap-2
                            text-sm
                          "
                        >

                          <span>

                            {
                              item.name
                            }

                            {" × "}

                            {
                              item.quantity
                            }

                          </span>


                          <button
                            type="button"
                            onClick={() =>
                              removeDraftItem(
                                String(
                                  item.id
                                )
                              )
                            }
                            className="
                              text-red-400
                              hover:text-red-300
                            "
                          >

                            <Trash2
                              size={
                                16
                              }
                            />

                          </button>

                        </div>

                      )
                    )}

                  </div>

                </div>

              )}


              {/* TOTAL */}

              <div className="
                border-t
                border-zinc-800
                mt-5
                pt-5
                flex
                justify-between
                text-2xl
                font-bold
              ">

                <span>
                  TOTAL
                </span>

                <span className="
                  text-yellow-400
                ">

                  ₹{
                    billTotal.toFixed(
                      2
                    )
                  }

                </span>

              </div>


              {/* PAYMENT */}

              <div className="
                grid
                grid-cols-2
                gap-3
                mt-5
              ">

                <button
                  type="button"
                  disabled={
                    processing ||
                    billTotal <=
                    0
                  }
                  onClick={() =>
                    completePayment(
                      "Cash"
                    )
                  }
                  className="
                    flex
                    items-center
                    justify-center
                    gap-2
                    bg-green-600
                    hover:bg-green-700
                    disabled:bg-zinc-700
                    py-4
                    rounded-xl
                    font-bold
                  "
                >

                  <Banknote
                    size={
                      19
                    }
                  />

                  Cash

                </button>


                <button
                  type="button"
                  disabled={
                    processing ||
                    billTotal <=
                    0
                  }
                  onClick={() =>
                    completePayment(
                      "UPI"
                    )
                  }
                  className="
                    flex
                    items-center
                    justify-center
                    gap-2
                    bg-blue-600
                    hover:bg-blue-700
                    disabled:bg-zinc-700
                    py-4
                    rounded-xl
                    font-bold
                  "
                >

                  <CreditCard
                    size={
                      19
                    }
                  />

                  UPI

                </button>

              </div>


              {/* PRINT / CLEAR */}

              <div className="
                grid
                grid-cols-2
                gap-3
                mt-3
              ">

                <button
                  type="button"
                  disabled={
                    processing ||
                    billItems.length ===
                    0
                  }
                  onClick={
                    printBill
                  }
                  className="
                    flex
                    items-center
                    justify-center
                    gap-2
                    bg-white
                    text-black
                    hover:bg-gray-200
                    disabled:bg-zinc-700
                    disabled:text-gray-400
                    py-3
                    rounded-xl
                    font-bold
                  "
                >

                  <Printer
                    size={
                      18
                    }
                  />

                  Print

                </button>


                <button
                  type="button"
                  disabled={
                    processing ||
                    !currentGroup ||
                    currentGroup.unpaid >
                    0
                  }
                  onClick={
                    clearSelectedTable
                  }
                  className="
                    flex
                    items-center
                    justify-center
                    gap-2
                    bg-red-600
                    hover:bg-red-700
                    disabled:bg-zinc-700
                    py-3
                    rounded-xl
                    font-bold
                  "
                >

                  <CheckCircle2
                    size={
                      18
                    }
                  />

                  Clear Table

                </button>

              </div>


              {/* CLEAR DRAFT */}

              {draftItems.length >
                0 && (

                <button
                  type="button"
                  onClick={() =>
                    setDraftItems(
                      []
                    )
                  }
                  className="
                    w-full
                    mt-3
                    text-sm
                    text-gray-400
                    hover:text-white
                  "
                >

                  Clear POS items

                </button>

              )}

            </>

          )}

        </aside>

      </div>

    </AdminLayout>

  );

}




export default POSPage;