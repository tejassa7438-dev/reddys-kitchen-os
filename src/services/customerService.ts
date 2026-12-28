
import { orderService } from "./orderService";
import type { CustomerProfile } from "../types/customer";
import type { Order } from "../types/order";

function normalizePhone(phone?: string): string {
  let digits = (phone || "").replace(/\D/g, "");

  if (digits.length === 12 && digits.startsWith("91")) {
    digits = digits.slice(2);
  }

  if (digits.length === 11 && digits.startsWith("0")) {
    digits = digits.slice(1);
  }

  return digits;
}

function getCustomerKey(order: Order): string {
  const phone = normalizePhone(order.phone);

  if (phone.length >= 10) {
    return `phone-${phone}`;
  }

  if (order.customerUid && order.customerUid !== "POS") {
    return `uid-${order.customerUid}`;
  }

  // Do not merge unrelated takeaway/POS customers.
  return `order-${order.id}`;
}

function buildCustomerProfiles(orders: Order[]): CustomerProfile[] {
  const grouped = new Map<string, Order[]>();

  orders.forEach((order) => {
    const key = getCustomerKey(order);
    const existing = grouped.get(key) || [];

    existing.push(order);
    grouped.set(key, existing);
  });

  return Array.from(grouped.entries())
    .map(([id, customerOrders]) => {
      const sortedOrders = [...customerOrders].sort(
        (a, b) =>
          new Date(b.createdAt).getTime() -
          new Date(a.createdAt).getTime()
      );

      const latestOrder = sortedOrders[0];

      return {
        id,
        name: latestOrder.customerName?.trim() || "Guest Customer",
        phone: normalizePhone(latestOrder.phone)
          ? latestOrder.phone || ""
          : "",
        orders: sortedOrders,
        totalOrders: sortedOrders.length,
        totalOrderValue: sortedOrders.reduce(
          (sum, order) => sum + Number(order.total || 0),
          0
        ),
        paidSpend: sortedOrders
          .filter((order) => order.paymentStatus === "Paid")
          .reduce(
            (sum, order) => sum + Number(order.total || 0),
            0
          ),
        lastOrderAt: latestOrder.createdAt,
      };
    })
    .sort(
      (a, b) =>
        new Date(b.lastOrderAt).getTime() -
        new Date(a.lastOrderAt).getTime()
    );
}

export const customerService = {
  subscribeToCustomers(
    callback: (customers: CustomerProfile[]) => void
  ) {
    return orderService.subscribeToOrders((orders) => {
      callback(buildCustomerProfiles(orders));
    });
  },
};
