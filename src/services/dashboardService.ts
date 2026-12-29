
import {
  collection,
  limit,
  onSnapshot,
  orderBy,
  query,
  where,
} from "firebase/firestore";

import { db } from "./firebase";
import type { Order } from "../types/order";

export interface DashboardData {
  activeOrders: Order[];
  todayOrders: Order[];
  unpaidOrders: Order[];
  recentOrders: Order[];
}

const ordersCollection = collection(db, "orders");

function mapOrders(snapshot: {
  docs: Array<{
    id: string;
    data: () => Record<string, unknown>;
  }>;
}): Order[] {
  return snapshot.docs.map((item) => ({
    ...(item.data() as unknown as Order),
    id: item.id,
  }));
}

export const dashboardService = {
  subscribe(callback: (data: DashboardData) => void) {
    let activeOrders: Order[] = [];
    let todayOrders: Order[] = [];
    let unpaidOrders: Order[] = [];
    let recentOrders: Order[] = [];

    const ready = {
      active: false,
      today: false,
      unpaid: false,
      recent: false,
    };

    const emit = () => {
      if (!Object.values(ready).every(Boolean)) return;

      callback({
        activeOrders,
        todayOrders,
        unpaidOrders,
        recentOrders,
      });
    };

    const now = new Date();

    const todayStart = new Date(now);
    todayStart.setHours(0, 0, 0, 0);

    const todayEnd = new Date(now);
    todayEnd.setHours(23, 59, 59, 999);

    const activeQuery = query(
      ordersCollection,
      where("status", "in", [
        "Pending",
        "Preparing",
        "Ready",
      ])
    );

    const todayQuery = query(
      ordersCollection,
      where("createdAt", ">=", todayStart.toISOString()),
      where("createdAt", "<=", todayEnd.toISOString()),
      orderBy("createdAt", "desc")
    );

    const unpaidQuery = query(
      ordersCollection,
      where("paymentStatus", "==", "Unpaid")
    );

    const recentQuery = query(
      ordersCollection,
      orderBy("createdAt", "desc"),
      limit(6)
    );

    const handleError = (
      section: keyof DashboardData,
      error: Error
    ) => {
      console.error(
        `Dashboard ${section} subscription error:`,
        error
      );

      if (section === "activeOrders") activeOrders = [];
      if (section === "todayOrders") todayOrders = [];
      if (section === "unpaidOrders") unpaidOrders = [];
      if (section === "recentOrders") recentOrders = [];

      ready[
        section === "activeOrders"
          ? "active"
          : section === "todayOrders"
          ? "today"
          : section === "unpaidOrders"
          ? "unpaid"
          : "recent"
      ] = true;

      emit();
    };

    const unsubActive = onSnapshot(
      activeQuery,
      (snapshot) => {
        activeOrders = mapOrders(snapshot);
        ready.active = true;
        emit();
      },
      (error) => handleError("activeOrders", error)
    );

    const unsubToday = onSnapshot(
      todayQuery,
      (snapshot) => {
        todayOrders = mapOrders(snapshot);
        ready.today = true;
        emit();
      },
      (error) => handleError("todayOrders", error)
    );

    const unsubUnpaid = onSnapshot(
      unpaidQuery,
      (snapshot) => {
        unpaidOrders = mapOrders(snapshot);
        ready.unpaid = true;
        emit();
      },
      (error) => handleError("unpaidOrders", error)
    );

    const unsubRecent = onSnapshot(
      recentQuery,
      (snapshot) => {
        recentOrders = mapOrders(snapshot);
        ready.recent = true;
        emit();
      },
      (error) => handleError("recentOrders", error)
    );

    return () => {
      unsubActive();
      unsubToday();
      unsubUnpaid();
      unsubRecent();
    };
  },
};
