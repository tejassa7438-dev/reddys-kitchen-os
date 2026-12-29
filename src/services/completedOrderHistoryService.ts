
import {
  collection,
  getDocs,
  limit,
  orderBy,
  query,
  startAfter,
  where,
  type DocumentData,
  type QueryDocumentSnapshot,
} from "firebase/firestore";

import { db } from "./firebase";
import type { Order } from "../types/order";

const ordersCollection = collection(db, "orders");

export interface CompletedOrderPage {
  orders: Order[];
  lastDocument: QueryDocumentSnapshot<DocumentData> | null;
  hasMore: boolean;
}

export const completedOrderHistoryService = {
  async getPage(
    pageSize = 20,
    cursor?: QueryDocumentSnapshot<DocumentData> | null
  ): Promise<CompletedOrderPage> {
    const constraints = [
      where("status", "==", "Completed"),
      orderBy("createdAt", "desc"),
      ...(cursor ? [startAfter(cursor)] : []),
      limit(pageSize + 1),
    ];

    const historyQuery = query(
      ordersCollection,
      ...constraints
    );

    const snapshot = await getDocs(historyQuery);

    const hasMore = snapshot.docs.length > pageSize;
    const pageDocuments = snapshot.docs.slice(0, pageSize);

    const orders = pageDocuments.map((item) => ({
      ...(item.data() as Order),
      id: item.id,
    }));

    return {
      orders,
      lastDocument:
        pageDocuments.length > 0
          ? pageDocuments[pageDocuments.length - 1]
          : null,
      hasMore,
    };
  },
};
