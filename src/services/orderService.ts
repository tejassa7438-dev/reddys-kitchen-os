import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDocs,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  updateDoc,
  where,
} from "firebase/firestore";

import {
  db,
  customerDb,
} from "./firebase";

import type {
  Order,
  OrderItem,
  OrderStatus,
  PaymentMethod,
} from "../types/order";


// =========================================
// ORDERS COLLECTION
// =========================================

const ordersCollection =
  collection(
    db,
    "orders"
  );

const customerOrdersCollection =
  collection(
    customerDb,
    "orders"
  );


// =========================================
// MERGE ORDER ITEMS
// =========================================

function mergeOrderItems(
  existingItems: OrderItem[],
  newItems: OrderItem[]
): OrderItem[] {

  const merged =
    existingItems.map(
      (item) => ({
        ...item,
      })
    );


  for (
    const newItem of newItems
  ) {

    const existingIndex =
      merged.findIndex(
        (item) =>
          String(item.id) ===
          String(newItem.id)
      );


    if (
      existingIndex !== -1
    ) {

      merged[
        existingIndex
      ] = {

        ...merged[
          existingIndex
        ],

        quantity:
          merged[
            existingIndex
          ].quantity +
          newItem.quantity,

      };

    } else {

      merged.push({
        ...newItem,
      });

    }

  }


  return merged;
}


// =========================================
// CREATE ORDER
// =========================================

async function createOrder(
  order: Order
): Promise<string> {

  /*
   * Do not store the local temporary ID.
   * Firestore generates the real document ID.
   */

  const orderData = {

    table:
      order.table,

    tableSessionId:
      order.tableSessionId,

    customerUid:
      order.customerUid,

    customerName:
      order.customerName,

    phone:
      order.phone,

    instructions:
      order.instructions,

    items:
      order.items,

    batches:
      order.batches,

    total:
      order.total,

    status:
      order.status,

    paymentStatus:
      order.paymentStatus,

    paymentMethod:
      order.paymentMethod,

    paidAt:
      order.paidAt,

    createdAt:
      order.createdAt,

  };


  const created =
    await addDoc(
      customerOrdersCollection,
      orderData
    );


  return created.id;
}


// =========================================
// ORDER SERVICE
// =========================================

export const orderService = {


  // =======================================
  // CREATE ORDER
  // =======================================

  async createOrder(
    order: Order
  ): Promise<string> {

    return createOrder(
      order
    );

  },


  // =======================================
  // PLACE ORDER
  // =======================================
  //
  // NEW ACTIVE SESSION:
  //     Create new order.
  //
  // EXISTING ACTIVE SESSION:
  //     Add new batch to same order.
  //
  // COMPLETED + PAID:
  //     Create new order.
  //
  // COMPLETED + UNPAID:
  //     Keep the same order and add batch.
  //
  // =======================================

  async placeOrder(
    order: Order
  ): Promise<string> {

    const storageKey =
      `activeOrderId_table_${order.table}`;


    const existingOrderId =
      localStorage.getItem(
        storageKey
      );


    // =====================================
    // NO EXISTING ACTIVE ORDER
    // =====================================

    if (
      !existingOrderId
    ) {

      const newOrderId =
        await createOrder(
          order
        );


      localStorage.setItem(
        storageKey,
        newOrderId
      );


      localStorage.setItem(
        "activeOrderId",
        newOrderId
      );


      return newOrderId;

    }


    // =====================================
    // EXISTING ORDER
    // =====================================

    const existingOrderRef =
      doc(
        customerDb,
        "orders",
        existingOrderId
      );


    try {

      await runTransaction(
        customerDb,
        async (
          transaction
        ) => {

          const snapshot =
            await transaction.get(
              existingOrderRef
            );


          // ---------------------------------
          // ORDER DOES NOT EXIST
          // ---------------------------------

          if (
            !snapshot.exists()
          ) {

            throw new Error(
              "EXISTING_ORDER_NOT_FOUND"
            );

          }


          const existingOrder =
            {
              ...(snapshot.data() as Order),
              id:
                snapshot.id,
            };


          // ---------------------------------
          // CUSTOMER OWNERSHIP
          // ---------------------------------

          if (
            existingOrder.customerUid !==
            order.customerUid
          ) {

            throw new Error(
              "ORDER_OWNER_MISMATCH"
            );

          }


          // ---------------------------------
          // SAME TABLE SESSION
          // ---------------------------------

          if (
            existingOrder.tableSessionId !==
            order.tableSessionId
          ) {

            throw new Error(
              "TABLE_SESSION_MISMATCH"
            );

          }


          // ---------------------------------
          // FULLY CLOSED ORDER
          // ---------------------------------
          //
          // Completed + Paid means the order
          // is financially and operationally
          // closed.
          //
          // A Completed + Unpaid order remains
          // available for payment.
          // ---------------------------------

          if (
            existingOrder.status ===
              "Completed" &&
            existingOrder.paymentStatus ===
              "Paid"
          ) {

            throw new Error(
              "ORDER_ALREADY_COMPLETED"
            );

          }


          // ---------------------------------
          // PAID ORDER
          // ---------------------------------

          if (
            existingOrder.paymentStatus ===
            "Paid"
          ) {

            throw new Error(
              "ORDER_ALREADY_PAID"
            );

          }


          // ---------------------------------
          // EXISTING BATCHES
          // ---------------------------------

          const existingBatches =
            Array.isArray(
              existingOrder.batches
            )
              ? existingOrder.batches
              : [];


          // ---------------------------------
          // NEW BATCH NUMBER
          // ---------------------------------

          const newBatchNumber =
            existingBatches.length +
            1;


          // ---------------------------------
          // NEW BATCH
          // ---------------------------------

          const newBatch = {

            id:
              `${Date.now()}-batch-${newBatchNumber}`,

            items:
              order.items,

            status:
              "Pending" as const,

            createdAt:
              new Date()
                .toISOString(),

          };


          // ---------------------------------
          // ADD NEW BATCH
          // ---------------------------------

          const updatedBatches = [

            ...existingBatches,

            newBatch,

          ];


          // ---------------------------------
          // MERGE TOP-LEVEL ITEMS
          // ---------------------------------

          const existingItems =
            Array.isArray(
              existingOrder.items
            )
              ? existingOrder.items
              : [];


          const updatedItems =
            mergeOrderItems(
              existingItems,
              order.items
            );


          // ---------------------------------
          // UPDATE TOTAL
          // ---------------------------------

          const updatedTotal =
            Number(
              existingOrder.total
            ) +
            Number(
              order.total
            );


          // ---------------------------------
          // UPDATE EXISTING ORDER
          // ---------------------------------

          transaction.update(
            existingOrderRef,
            {

              items:
                updatedItems,

              batches:
                updatedBatches,

              total:
                updatedTotal,

              status:
                "Pending",

              paymentStatus:
                "Unpaid",

              paymentMethod:
                null,

              paidAt:
                null,

              customerName:
                order.customerName,

              phone:
                order.phone,

              instructions:
                order.instructions,

            }
          );

        }
      );


      // =====================================
      // SUCCESS
      // =====================================

      localStorage.setItem(
        storageKey,
        existingOrderId
      );


      localStorage.setItem(
        "activeOrderId",
        existingOrderId
      );


      return existingOrderId;


    } catch (
      error
    ) {

      // =====================================
      // COMPLETED / MISSING ORDER
      // =====================================

      if (
        error instanceof Error &&
        (
          error.message ===
            "ORDER_ALREADY_COMPLETED" ||

          error.message ===
            "ORDER_ALREADY_PAID" ||

          error.message ===
            "EXISTING_ORDER_NOT_FOUND"
        )
      ) {

        localStorage.removeItem(
          storageKey
        );


        if (
          localStorage.getItem(
            "activeOrderId"
          ) ===
          existingOrderId
        ) {

          localStorage.removeItem(
            "activeOrderId"
          );

        }


        const newOrderId =
          await createOrder(
            order
          );


        localStorage.setItem(
          storageKey,
          newOrderId
        );


        localStorage.setItem(
          "activeOrderId",
          newOrderId
        );


        return newOrderId;

      }


      // -------------------------------------
      // STALE CUSTOMER ORDER ID
      // -------------------------------------

      if (
        error &&
        typeof error === "object" &&
        "code" in error &&
        (
          error as {
            code?: string
          }
        ).code ===
          "permission-denied"
      ) {

        localStorage.removeItem(
          storageKey
        );


        if (
          localStorage.getItem(
            "activeOrderId"
          ) ===
          existingOrderId
        ) {

          localStorage.removeItem(
            "activeOrderId"
          );

        }


        const newOrderId =
          await createOrder(
            order
          );


        localStorage.setItem(
          storageKey,
          newOrderId
        );


        localStorage.setItem(
          "activeOrderId",
          newOrderId
        );


        return newOrderId;

      }


      throw error;

    }

  },


  // =======================================
  // ADMIN ADD ITEMS TO EXISTING ORDER
  // =======================================
  //
  // Used when admin/staff needs to add
  // additional items to an existing order.
  //
  // This:
  //
  // 1. Keeps the SAME order ID
  // 2. Creates a NEW batch
  // 3. Merges items into the main items list
  // 4. Updates the order total
  // 5. Sends the new batch to Pending
  // 6. Makes the order Unpaid again
  //
  // =======================================

  async addItemsToOrder(
    orderId: string,
    newItems: OrderItem[]
  ): Promise<void> {

    // ---------------------------------------
    // VALIDATE ITEMS
    // ---------------------------------------

    if (
      !Array.isArray(newItems) ||
      newItems.length === 0
    ) {

      throw new Error(
        "NO_ITEMS_TO_ADD"
      );

    }


    for (
      const item of newItems
    ) {

      if (
        !item.id ||
        !item.name ||
        !Number.isFinite(
          Number(item.price)
        ) ||
        !Number.isFinite(
          Number(item.quantity)
        ) ||
        Number(item.quantity) <= 0
      ) {

        throw new Error(
          "INVALID_ORDER_ITEM"
        );

      }

    }


    // ---------------------------------------
    // ORDER REFERENCE
    // ---------------------------------------

    const orderRef =
      doc(
        db,
        "orders",
        orderId
      );


    // ---------------------------------------
    // ATOMIC UPDATE
    // ---------------------------------------

    await runTransaction(
      db,
      async (
        transaction
      ) => {

        const snapshot =
          await transaction.get(
            orderRef
          );


        // -----------------------------------
        // ORDER NOT FOUND
        // -----------------------------------

        if (
          !snapshot.exists()
        ) {

          throw new Error(
            "ORDER_NOT_FOUND"
          );

        }


        const existingOrder =
          {
            ...(snapshot.data() as Order),
            id:
              snapshot.id,
          };


        // -----------------------------------
        // DO NOT MODIFY PAID ORDERS
        // -----------------------------------

        if (
          existingOrder.paymentStatus ===
          "Paid"
        ) {

          throw new Error(
            "ORDER_ALREADY_PAID"
          );

        }


        // -----------------------------------
        // DO NOT MODIFY CLEARED TABLE
        // -----------------------------------

        if (
          (
            existingOrder as Order & {
              tableCleared?: boolean;
            }
          ).tableCleared === true
        ) {

          throw new Error(
            "TABLE_ALREADY_CLEARED"
          );

        }


        // -----------------------------------
        // EXISTING ITEMS
        // -----------------------------------

        const existingItems =
          Array.isArray(
            existingOrder.items
          )
            ? existingOrder.items
            : [];


        // -----------------------------------
        // MERGE TOP-LEVEL ITEMS
        // -----------------------------------

        const updatedItems =
          mergeOrderItems(
            existingItems,
            newItems
          );


        // -----------------------------------
        // EXISTING BATCHES
        // -----------------------------------

        const existingBatches =
          Array.isArray(
            existingOrder.batches
          )
            ? existingOrder.batches
            : [];


        // -----------------------------------
        // NEW BATCH NUMBER
        // -----------------------------------

        const newBatchNumber =
          existingBatches.length +
          1;


        // -----------------------------------
        // NEW BATCH
        // -----------------------------------

        const newBatch = {

          id:
            `${Date.now()}-batch-${newBatchNumber}`,

          // This batch was created from the Admin POS.
          // It lets POS safely cancel only items added from POS.
          source:
            "POS" as const,

          items:
            newItems,

          status:
            "Pending" as const,

          createdAt:
            new Date()
              .toISOString(),

        };


        // -----------------------------------
        // APPEND NEW BATCH
        // -----------------------------------

        const updatedBatches = [

          ...existingBatches,

          newBatch,

        ];


        // -----------------------------------
        // CALCULATE ADDITIONAL TOTAL
        // -----------------------------------

        const additionalTotal =
          newItems.reduce(
            (
              sum,
              item
            ) =>
              sum +
              Number(item.price) *
              Number(item.quantity),

            0
          );


        // -----------------------------------
        // UPDATE TOTAL
        // -----------------------------------

        const updatedTotal =
          Number(
            existingOrder.total
          ) +
          additionalTotal;


        // -----------------------------------
        // UPDATE ORDER
        // -----------------------------------

        transaction.update(
          orderRef,
          {

            items:
              updatedItems,

            batches:
              updatedBatches,

            total:
              updatedTotal,

            // Kitchen receives the
            // newly added batch.
            status:
              "Pending",

            // Customer now owes the
            // updated total.
            paymentStatus:
              "Unpaid",

            paymentMethod:
              null,

            paidAt:
              null,

          }
        );

      }
    );

  },


  // =======================================
  // ADMIN REMOVE POS ITEM FROM EXISTING ORDER
  // =======================================
  //
  // Removes one quantity from the most recent POS-added
  // batch only. Customer/QR items are never removed by
  // this method.
  //
  // =======================================

  async removePOSItemFromOrder(
    orderId: string,
    itemId: string,
    quantity = 1
  ): Promise<void> {

    if (quantity < 1) {
      throw new Error(
        "INVALID_REMOVE_QUANTITY"
      );
    }

    const orderRef =
      doc(
        db,
        "orders",
        orderId
      );

    await runTransaction(
      db,
      async (transaction) => {

        const snapshot =
          await transaction.get(
            orderRef
          );

        if (!snapshot.exists()) {
          throw new Error(
            "ORDER_NOT_FOUND"
          );
        }

        const existingOrder = {
          ...(snapshot.data() as Order),
          id: snapshot.id,
        };

        if (existingOrder.paymentStatus === "Paid") {
          throw new Error(
            "ORDER_ALREADY_PAID"
          );
        }

        if (
          (existingOrder as Order & {
            tableCleared?: boolean;
          }).tableCleared === true
        ) {
          throw new Error(
            "TABLE_ALREADY_CLEARED"
          );
        }

        const batches =
          Array.isArray(existingOrder.batches)
            ? existingOrder.batches.map((batch) => ({
                ...batch,
                items: Array.isArray(batch.items)
                  ? batch.items.map((item) => ({ ...item }))
                  : [],
              }))
            : [];

        let remaining = quantity;
        let removedTotal = 0;

        // Work backwards so the newest POS addition is cancelled first.
        for (
          let batchIndex = batches.length - 1;
          batchIndex >= 0 && remaining > 0;
          batchIndex--
        ) {

          const batch = batches[batchIndex] as typeof batches[number] & {
            source?: string;
          };

          if (batch.source !== "POS") {
            continue;
          }

          for (
            let itemIndex = batch.items.length - 1;
            itemIndex >= 0 && remaining > 0;
            itemIndex--
          ) {

            const item = batch.items[itemIndex];

            if (String(item.id) !== String(itemId)) {
              continue;
            }

            const removeQuantity = Math.min(
              remaining,
              Number(item.quantity)
            );

            removedTotal +=
              Number(item.price) *
              removeQuantity;

            remaining -= removeQuantity;

            const newQuantity =
              Number(item.quantity) -
              removeQuantity;

            if (newQuantity > 0) {
              batch.items[itemIndex] = {
                ...item,
                quantity: newQuantity,
              };
            } else {
              batch.items.splice(
                itemIndex,
                1
              );
            }

          }

        }

        if (remaining > 0) {
          throw new Error(
            "POS_ITEM_NOT_FOUND"
          );
        }

        // Remove empty POS batches.
        const updatedBatches =
          batches.filter(
            (batch) =>
              batch.items.length > 0
          );

        // Reduce the top-level merged order items by the same quantity.
        let topLevelRemaining = quantity;
        const updatedItems =
          (existingOrder.items ?? [])
            .map((item) => {

              if (
                String(item.id) !==
                String(itemId) ||
                topLevelRemaining <= 0
              ) {
                return item;
              }

              const removeQuantity = Math.min(
                topLevelRemaining,
                Number(item.quantity)
              );

              topLevelRemaining -= removeQuantity;

              return {
                ...item,
                quantity:
                  Number(item.quantity) -
                  removeQuantity,
              };

            })
            .filter(
              (item) =>
                Number(item.quantity) > 0
            );

        const updatedTotal = Math.max(
          0,
          Number(existingOrder.total) -
            removedTotal
        );

        transaction.update(
          orderRef,
          {
            items: updatedItems,
            batches: updatedBatches,
            total: updatedTotal,
            status: "Pending",
            paymentStatus: "Unpaid",
            paymentMethod: null,
            paidAt: null,
          }
        );

      }
    );

  },


  // =======================================
  // SUBSCRIBE TO ONE ORDER
  // =======================================

  subscribeToOrder(
    orderId: string,
    callback: (
      order: Order | null
    ) => void
  ) {

    const orderRef =
      doc(
        customerDb,
        "orders",
        orderId
      );


    return onSnapshot(
      orderRef,

      (snapshot) => {

        if (
          !snapshot.exists()
        ) {

          callback(
            null
          );

          return;

        }


        callback({

          ...(snapshot.data() as Order),

          id:
            snapshot.id,

        });

      },

      (error) => {

        console.error(
          "Order subscription error:",
          error
        );


        callback(
          null
        );

      }
    );

  },


  // =======================================
  // SUBSCRIBE TO ALL ORDERS
  // =======================================

  subscribeToOrders(
    callback: (
      orders: Order[]
    ) => void
  ) {

    const ordersQuery =
      query(
        ordersCollection,

        orderBy(
          "createdAt",
          "desc"
        )
      );


    return onSnapshot(
      ordersQuery,

      (snapshot) => {

        const orders =
          snapshot.docs.map(
            (snapshotDoc) => ({

              ...(snapshotDoc.data() as Order),

              id:
                snapshotDoc.id,

            })
          );


        callback(
          orders
        );

      },

      (error) => {

        console.error(
          "Orders subscription error:",
          error
        );


        callback(
          []
        );

      }
    );

  },


  // =======================================
  // UPDATE ORDER STATUS
  // =======================================

  async updateOrderStatus(
    orderId: string,
    status: OrderStatus
  ) {

    const orderRef =
      doc(
        db,
        "orders",
        orderId
      );


    await updateDoc(
      orderRef,
      {
        status,
      }
    );

  },


  // =======================================
  // MARK ORDER PAID
  // =======================================

  async markOrderPaid(
    orderId: string,
    method: PaymentMethod
  ) {

    const orderRef =
      doc(
        db,
        "orders",
        orderId
      );


    const paidAt =
      new Date()
        .toISOString();


    await updateDoc(
      orderRef,
      {

        paymentStatus:
          "Paid",

        paymentMethod:
          method,

        paidAt,

      }
    );

  },


  // =======================================
  // MARK ORDER UNPAID
  // =======================================

  async markOrderUnpaid(
    orderId: string
  ) {

    const orderRef =
      doc(
        db,
        "orders",
        orderId
      );


    await updateDoc(
      orderRef,
      {

        paymentStatus:
          "Unpaid",

        paymentMethod:
          null,

        paidAt:
          null,

      }
    );

  },


  // =======================================
  // CLEAR TABLE
  // =======================================
  //
  // IMPORTANT:
  //
  // This function ONLY changes the Firestore
  // order status.
  //
  // It MUST NOT touch localStorage.
  //
  // The customer's browser is responsible
  // for deciding when its active order should
  // disappear.
  //
  // Completed + Unpaid:
  //     Customer still needs payment.
  //
  // Completed + Paid:
  //     Customer can finally lose the
  //     active-order reference.
  //
  // =======================================

  async clearTable(
    tableNumber: number
  ) {

    const tableQuery =
      query(
        ordersCollection,

        where(
          "table",
          "==",
          tableNumber
        )
      );


    const snapshot =
      await getDocs(
        tableQuery
      );


    if (
      snapshot.empty
    ) {

      throw new Error(
        `No order found for Table ${tableNumber}.`
      );

    }


    // ---------------------------------------
    // Find latest non-cleared order
    // ---------------------------------------

    const activeOrders =
      snapshot.docs

        .map(
          (snapshotDoc) => ({

            ...(snapshotDoc.data() as Order),

            id:
              snapshotDoc.id,

          })
        )

        .filter(
          (order) =>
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
        );


    if (
      activeOrders.length ===
      0
    ) {

      throw new Error(
        `Table ${tableNumber} has no active order.`
      );

    }


    const order =
      activeOrders[0];


    // ---------------------------------------
    // Payment must be completed first
    // ---------------------------------------

    if (
      order.paymentStatus !==
      "Paid"
    ) {

      throw new Error(
        "Payment must be completed before clearing the table."
      );

    }


    // ---------------------------------------
    // Complete order
    // ---------------------------------------

    const orderRef =
      doc(
        db,
        "orders",
        order.id
      );


    await updateDoc(
      orderRef,
      {

        status:
          "Completed",

        tableCleared:
          true,

        tableClearedAt:
          new Date().toISOString(),

      }
    );


    // IMPORTANT:
    // Do NOT remove anything from localStorage.
    //
    // The customer page keeps its payment/order
    // reference until it sees Completed + Paid.

  },


  // =======================================
  // DELETE ORDER
  // =======================================

  async deleteOrder(
    orderId: string
  ) {

    const orderRef =
      doc(
        db,
        "orders",
        orderId
      );


    await deleteDoc(
      orderRef
    );

  },


  // =======================================
  // LEGACY STATUS METHOD
  // =======================================
  //
  // Kept for older Admin/Kitchen code.
  //
  // =======================================

  async updateStatus(
    orderId: string,
    status: OrderStatus
  ) {

    await this.updateOrderStatus(
      orderId,
      status
    );

  },

};