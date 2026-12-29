
import {
  collection,
  onSnapshot,
  query,
  where,
} from "firebase/firestore";

import { db } from "./firebase";
import type { Order } from "../types/order";

const ordersCollection = collection(db, "orders");

export const billingOrderService = {
  subscribe(callback: (orders: Order[]) => void) {
    let unpaidOrders: Order[] = [];
    let activeOrders: Order[] = [];

    let unpaidReady = false;
    let activeReady = false;

    const emitOrders = () => {
      if (!unpaidReady || !activeReady) return;

      const combinedOrders = [
        ...unpaidOrders,
        ...activeOrders.filter(
          (order) => order.paymentStatus === "Paid"
        ),
      ];

      combinedOrders.sort(
        (a, b) =>
          new Date(b.createdAt).getTime() -
          new Date(a.createdAt).getTime()
      );

      callback(combinedOrders);
    };

    const unpaidQuery = query(
      ordersCollection,
      where("paymentStatus", "==", "Unpaid")
    );

    const activeQuery = query(
      ordersCollection,
      where("status", "in", [
        "Pending",
        "Preparing",
        "Ready",
      ])
    );

    const unsubscribeUnpaid = onSnapshot(
      unpaidQuery,
      (snapshot) => {
        unpaidOrders = snapshot.docs.map((item) => ({
          ...(item.data() as Order),
          id: item.id,
        }));

        unpaidReady = true;
        emitOrders();
      },
      (error) => {
        console.error(
          "Unpaid billing orders subscription error:",
          error
        );

        unpaidOrders = [];
        unpaidReady = true;
        emitOrders();
      }
    );

    const unsubscribeActive = onSnapshot(
      activeQuery,
      (snapshot) => {
        activeOrders = snapshot.docs.map((item) => ({
          ...(item.data() as Order),
          id: item.id,
        }));

        activeReady = true;
        emitOrders();
      },
      (error) => {
        console.error(
          "Active billing orders subscription error:",
          error
        );

        activeOrders = [];
        activeReady = true;
        emitOrders();
      }
    );

    return () => {
      unsubscribeUnpaid();
      unsubscribeActive();
    };
  },
};
