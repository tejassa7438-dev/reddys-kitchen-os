
import {
  collection,
  doc,
  getDocs,
  limit,
  orderBy,
  query,
  runTransaction,
  startAfter,
  type DocumentData,
  type QueryDocumentSnapshot,
} from "firebase/firestore";

import { db } from "./firebase";
import type {
  Purchase,
  PurchaseItem,
  PurchasePaymentStatus,
  StockMovement,
} from "../types/purchase";

export interface CreatePurchaseData {
  supplierId: string;
  invoiceNumber: string;
  items: Array<{
    inventoryItemId: string;
    quantity: number;
    unitPrice: number;
  }>;
  discount: number;
  amountPaid: number;
  purchaseDate: string;
  notes: string;
}

export interface PurchasePage {
  purchases: Purchase[];
  nextCursor: QueryDocumentSnapshot<DocumentData> | null;
  hasMore: boolean;
}

const purchasesCollection = collection(db, "purchases");
const inventoryCollection = collection(db, "inventory");
const movementsCollection = collection(db, "stockMovements");

const clean = (value: string) => value.trim();

const paymentStatus = (
  amountPaid: number,
  total: number
): PurchasePaymentStatus => {
  if (amountPaid >= total) return "Paid";
  if (amountPaid > 0) return "Partial";
  return "Unpaid";
};

const validNumber = (value: number) =>
  Number.isFinite(value) && value >= 0;

export const purchaseService = {
  async getPage(
    pageSize = 20,
    cursor?: QueryDocumentSnapshot<DocumentData> | null
  ): Promise<PurchasePage> {
    const constraints = [
      orderBy("purchaseDate", "desc"),
      ...(cursor ? [startAfter(cursor)] : []),
      limit(pageSize + 1),
    ];

    const snapshot = await getDocs(
      query(purchasesCollection, ...constraints)
    );

    const hasMore = snapshot.docs.length > pageSize;
    const pageDocs = snapshot.docs.slice(0, pageSize);
    const lastDoc = pageDocs[pageDocs.length - 1] ?? null;

    return {
      purchases: pageDocs.map((item) => ({
        ...(item.data() as Omit<Purchase, "id">),
        id: item.id,
      })),
      nextCursor: hasMore ? lastDoc : null,
      hasMore,
    };
  },

  async createPurchase(data: CreatePurchaseData): Promise<string> {
    if (!data.supplierId) {
      throw new Error("Select a supplier.");
    }

    if (!data.items.length) {
      throw new Error("Add at least one purchase item.");
    }

    if (!data.purchaseDate) {
      throw new Error("Purchase date is required.");
    }

    if (!validNumber(data.discount)) {
      throw new Error("Enter a valid discount.");
    }

    if (!validNumber(data.amountPaid)) {
      throw new Error("Enter a valid amount paid.");
    }

    const itemIds = data.items.map((item) => item.inventoryItemId);

    if (itemIds.some((id) => !id)) {
      throw new Error("Every purchase item must be selected.");
    }

    if (new Set(itemIds).size !== itemIds.length) {
      throw new Error(
        "An inventory item appears more than once. Combine its quantity into one row."
      );
    }

    for (const item of data.items) {
      if (!Number.isFinite(item.quantity) || item.quantity <= 0) {
        throw new Error("Purchase quantities must be greater than zero.");
      }

      if (!validNumber(item.unitPrice)) {
        throw new Error("Enter a valid purchase price.");
      }
    }

    const now = new Date().toISOString();
    const purchaseRef = doc(purchasesCollection);

    const movementRefs = data.items.map(() =>
      doc(movementsCollection)
    );

    const supplierRef = doc(db, "suppliers", data.supplierId);

    await runTransaction(db, async (transaction) => {
      const supplierSnapshot = await transaction.get(supplierRef);

      if (!supplierSnapshot.exists()) {
        throw new Error("Selected supplier was not found.");
      }

      const supplier = supplierSnapshot.data();

      if (supplier.active !== true) {
        throw new Error("This supplier is inactive.");
      }

      const inventoryRefs = data.items.map((item) =>
        doc(inventoryCollection, item.inventoryItemId)
      );

      const inventorySnapshots = await Promise.all(
        inventoryRefs.map((ref) => transaction.get(ref))
      );

      const purchaseItems: PurchaseItem[] = [];
      let subtotal = 0;

      const stockUpdates: Array<{
        ref: typeof inventoryRefs[number];
        itemName: string;
        quantity: number;
        unitPrice: number;
        previousStock: number;
        newStock: number;
      }> = [];

      for (let index = 0; index < data.items.length; index++) {
        const input = data.items[index];
        const snapshot = inventorySnapshots[index];

        if (!snapshot.exists()) {
          throw new Error(
            `Inventory item not found: ${input.inventoryItemId}`
          );
        }

        const inventoryItem = snapshot.data();

        if (inventoryItem.active !== true) {
          throw new Error(
            `${inventoryItem.name} is inactive and cannot be purchased.`
          );
        }

        const lineTotal = Number(
          (input.quantity * input.unitPrice).toFixed(2)
        );

        subtotal += lineTotal;

        purchaseItems.push({
          inventoryItemId: snapshot.id,
          name: inventoryItem.name,
          quantity: input.quantity,
          unit: inventoryItem.unit,
          unitPrice: input.unitPrice,
          total: lineTotal,
        });

        stockUpdates.push({
          ref: inventoryRefs[index],
          itemName: inventoryItem.name,
          quantity: input.quantity,
          unitPrice: input.unitPrice,
          previousStock: inventoryItem.currentStock,
          newStock: inventoryItem.currentStock + input.quantity,
        });
      }

      subtotal = Number(subtotal.toFixed(2));

      if (data.discount > subtotal) {
        throw new Error("Discount cannot exceed the purchase subtotal.");
      }

      const total = Number((subtotal - data.discount).toFixed(2));

      if (total <= 0) {
        throw new Error("Purchase total must be greater than zero.");
      }

      if (data.amountPaid > total) {
        throw new Error("Amount paid cannot exceed the purchase total.");
      }

      const supplierName = clean(supplier.name || "");

      const purchase: Omit<Purchase, "id"> = {
        supplierId: data.supplierId,
        supplierName,
        invoiceNumber: clean(data.invoiceNumber),
        items: purchaseItems,
        subtotal,
        discount: data.discount,
        total,
        amountPaid: data.amountPaid,
        paymentStatus: paymentStatus(data.amountPaid, total),
        purchaseDate: data.purchaseDate,
        notes: clean(data.notes),
        createdAt: now,
        updatedAt: now,
      };

      transaction.set(purchaseRef, purchase);

      for (let index = 0; index < stockUpdates.length; index++) {
        const update = stockUpdates[index];

        transaction.update(update.ref, {
          currentStock: update.newStock,
          purchasePrice: update.unitPrice,
          supplierId: data.supplierId,
          supplierName,
          updatedAt: now,
        });

        const movement: Omit<StockMovement, "id"> = {
          inventoryItemId: update.ref.id,
          itemName: update.itemName,
          type: "Purchase",
          quantity: update.quantity,
          previousStock: update.previousStock,
          newStock: update.newStock,
          referenceId: purchaseRef.id,
          notes: data.invoiceNumber
            ? `Purchase invoice ${clean(data.invoiceNumber)}`
            : "Supplier purchase",
          createdAt: now,
        };

        transaction.set(movementRefs[index], movement);
      }
    });

    return purchaseRef.id;
  },

  async recordPayment(
    purchaseId: string,
    paymentAmount: number
  ): Promise<void> {
    if (!purchaseId) {
      throw new Error("Purchase ID is required.");
    }

    if (!Number.isFinite(paymentAmount) || paymentAmount <= 0) {
      throw new Error("Payment amount must be greater than zero.");
    }

    const purchaseRef = doc(db, "purchases", purchaseId);
    const now = new Date().toISOString();

    await runTransaction(db, async (transaction) => {
      const snapshot = await transaction.get(purchaseRef);

      if (!snapshot.exists()) {
        throw new Error("Purchase record not found.");
      }

      const purchase = snapshot.data() as Omit<Purchase, "id">;

      const newAmountPaid = Number(
        (purchase.amountPaid + paymentAmount).toFixed(2)
      );

      if (newAmountPaid > purchase.total) {
        throw new Error("Payment exceeds the outstanding balance.");
      }

      transaction.update(purchaseRef, {
        amountPaid: newAmountPaid,
        paymentStatus: paymentStatus(newAmountPaid, purchase.total),
        updatedAt: now,
      });
    });
  },
};
