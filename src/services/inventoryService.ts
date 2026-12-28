
import {
  collection,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
} from "firebase/firestore";

import { db } from "./firebase";
import type {
  InventoryItem,
  StockMovement,
} from "../types/purchase";

export type InventoryFormData = Omit<
  InventoryItem,
  "id" | "createdAt" | "updatedAt"
>;

export type InventoryUpdateData = Partial<
  Pick<
    InventoryItem,
    | "name"
    | "category"
    | "unit"
    | "minimumStock"
    | "purchasePrice"
    | "supplierId"
    | "supplierName"
    | "active"
  >
>;

const inventoryCollection = collection(db, "inventory");
const movementsCollection = collection(db, "stockMovements");

const clean = (value: string) => value.trim();

const validateNonNegative = (value: number, field: string) => {
  if (!Number.isFinite(value) || value < 0) {
    throw new Error(`${field} must be a valid non-negative number.`);
  }
};

export const inventoryService = {
  subscribe(callback: (items: InventoryItem[]) => void) {
    const q = query(inventoryCollection, orderBy("name", "asc"));

    return onSnapshot(q, (snapshot) => {
      const items = snapshot.docs.map((item) => ({
        ...(item.data() as Omit<InventoryItem, "id">),
        id: item.id,
      }));

      callback(items);
    });
  },

  subscribeMovements(
    callback: (movements: StockMovement[]) => void
  ) {
    // Only retrieve the 15 most recent stock movements.
    const q = query(
      movementsCollection,
      orderBy("createdAt", "desc"),
      limit(15)
    );

    return onSnapshot(q, (snapshot) => {
      const movements = snapshot.docs.map((item) => ({
        ...(item.data() as Omit<StockMovement, "id">),
        id: item.id,
      }));

      callback(movements);
    });
  },

  async addInventoryItem(data: InventoryFormData): Promise<string> {
    const name = clean(data.name);
    const unit = clean(data.unit);

    if (!name) throw new Error("Item name is required.");
    if (!unit) throw new Error("Unit is required.");

    validateNonNegative(data.currentStock, "Initial stock");
    validateNonNegative(data.minimumStock, "Minimum stock");
    validateNonNegative(data.purchasePrice, "Purchase price");

    const now = new Date().toISOString();
    const itemRef = doc(inventoryCollection);
    const movementRef = doc(movementsCollection);

    const itemData = {
      name,
      category: clean(data.category),
      unit,
      currentStock: data.currentStock,
      minimumStock: data.minimumStock,
      purchasePrice: data.purchasePrice,
      supplierId: data.supplierId,
      supplierName: clean(data.supplierName),
      active: data.active,
      createdAt: now,
      updatedAt: now,
    };

    await runTransaction(db, async (transaction) => {
      transaction.set(itemRef, itemData);

      if (data.currentStock > 0) {
        const movement: Omit<StockMovement, "id"> = {
          inventoryItemId: itemRef.id,
          itemName: name,
          type: "Adjustment",
          quantity: data.currentStock,
          previousStock: 0,
          newStock: data.currentStock,
          referenceId: "INITIAL-STOCK",
          notes: "Initial stock entry",
          createdAt: now,
        };

        transaction.set(movementRef, movement);
      }
    });

    return itemRef.id;
  },

  async updateInventoryItem(
    id: string,
    data: InventoryUpdateData
  ): Promise<void> {
    if (!id) throw new Error("Inventory item ID is required.");

    const updates: Record<string, unknown> = {
      updatedAt: new Date().toISOString(),
    };

    if (data.name !== undefined) {
      const name = clean(data.name);
      if (!name) throw new Error("Item name is required.");
      updates.name = name;
    }

    if (data.category !== undefined) {
      updates.category = clean(data.category);
    }

    if (data.unit !== undefined) {
      const unit = clean(data.unit);
      if (!unit) throw new Error("Unit is required.");
      updates.unit = unit;
    }

    if (data.minimumStock !== undefined) {
      validateNonNegative(data.minimumStock, "Minimum stock");
      updates.minimumStock = data.minimumStock;
    }

    if (data.purchasePrice !== undefined) {
      validateNonNegative(data.purchasePrice, "Purchase price");
      updates.purchasePrice = data.purchasePrice;
    }

    if (data.supplierId !== undefined) {
      updates.supplierId = data.supplierId;
    }

    if (data.supplierName !== undefined) {
      updates.supplierName = clean(data.supplierName);
    }

    if (data.active !== undefined) {
      updates.active = data.active;
    }

    await runTransaction(db, async (transaction) => {
      const itemRef = doc(db, "inventory", id);
      const itemSnapshot = await transaction.get(itemRef);

      if (!itemSnapshot.exists()) {
        throw new Error("Inventory item not found.");
      }

      transaction.update(itemRef, updates);
    });
  },

  async adjustStock(
    id: string,
    quantityChange: number,
    notes: string
  ): Promise<void> {
    if (!id) throw new Error("Inventory item ID is required.");

    if (!Number.isFinite(quantityChange) || quantityChange === 0) {
      throw new Error("Enter a valid stock adjustment quantity.");
    }

    const now = new Date().toISOString();
    const itemRef = doc(db, "inventory", id);
    const movementRef = doc(movementsCollection);

    await runTransaction(db, async (transaction) => {
      const snapshot = await transaction.get(itemRef);

      if (!snapshot.exists()) {
        throw new Error("Inventory item not found.");
      }

      const item = snapshot.data() as Omit<InventoryItem, "id">;
      const previousStock = item.currentStock;
      const newStock = previousStock + quantityChange;

      if (newStock < 0) {
        throw new Error("Stock cannot be reduced below zero.");
      }

      transaction.update(itemRef, {
        currentStock: newStock,
        updatedAt: now,
      });

      const movement: Omit<StockMovement, "id"> = {
        inventoryItemId: id,
        itemName: item.name,
        type: "Adjustment",
        quantity: quantityChange,
        previousStock,
        newStock,
        referenceId: movementRef.id,
        notes: clean(notes),
        createdAt: now,
      };

      transaction.set(movementRef, movement);
    });
  },

  async setInventoryActive(
    id: string,
    active: boolean
  ): Promise<void> {
    await this.updateInventoryItem(id, { active });
  },
};
