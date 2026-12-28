
import {
  collection,
  onSnapshot,
  query,
  where,
} from "firebase/firestore";

import { db } from "./firebase";
import type { Order } from "../types/order";

const ordersCollection = collection(db, "orders");

export const activeOrderService = {
  subscribe(
    callback: (orders: Order[]) => void
  ) {
    const activeOrdersQuery = query(
      ordersCollection,
      where("status", "in", [
        "Pending",
        "Preparing",
        "Ready",
      ])
    );

    return onSnapshot(
      activeOrdersQuery,
      (snapshot) => {
        const orders = snapshot.docs.map((item) => ({
          ...(item.data() as Order),
          id: item.id,
        }));

        orders.sort(
          (a, b) =>
            new Date(b.createdAt).getTime() -
            new Date(a.createdAt).getTime()
        );

        callback(orders);
      },
      (error) => {
        console.error(
          "Active orders subscription error:",
          error
        );

        callback([]);
      }
    );
  },
};
