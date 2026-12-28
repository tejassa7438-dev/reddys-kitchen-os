
import {
  addDoc,
  collection,
} from "firebase/firestore";

import { db } from "./firebase";

import type {
  Order,
  PaymentMethod,
} from "../types/order";

export const takeawayOrderService = {
  async createTakeawayOrder(
    order: Order,
    method: Exclude<PaymentMethod, null>
  ): Promise<string> {
    if (order.orderType !== "Takeaway") {
      throw new Error("Invalid takeaway order type.");
    }

    if (order.table !== 0) {
      throw new Error("Takeaway orders must not occupy a dine-in table.");
    }

    if (!order.items.length || order.total <= 0) {
      throw new Error("Add valid items before creating the order.");
    }

    const paidAt = new Date().toISOString();

    const orderData = {
      table: 0,
      tableSessionId: order.tableSessionId,
      orderType: "Takeaway" as const,

      customerUid: "POS",
      customerName: order.customerName,
      phone: order.phone || "",
      instructions: order.instructions || "Takeaway order",

      items: order.items,
      batches: order.batches,
      total: order.total,

      status: "Pending" as const,
      paymentStatus: "Paid" as const,
      paymentMethod: method,
      paidAt,

      createdAt: order.createdAt,
    };

    const created = await addDoc(
      collection(db, "orders"),
      orderData
    );

    return created.id;
  },
};
