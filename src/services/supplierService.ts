
import {
  addDoc,
  collection,
  doc,
  onSnapshot,
  orderBy,
  query,
  updateDoc,
} from "firebase/firestore";

import { db } from "./firebase";
import type { Supplier } from "../types/purchase";

const suppliersCollection = collection(db, "suppliers");

export type SupplierFormData = Omit<
  Supplier,
  "id" | "createdAt" | "updatedAt"
>;

const clean = (value: string) => value.trim();

export const supplierService = {
  subscribe(callback: (suppliers: Supplier[]) => void) {
    const q = query(
      suppliersCollection,
      orderBy("name", "asc")
    );

    return onSnapshot(q, (snapshot) => {
      const suppliers = snapshot.docs.map((item) => ({
        ...(item.data() as Omit<Supplier, "id">),
        id: item.id,
      }));

      callback(suppliers);
    });
  },

  async addSupplier(data: SupplierFormData): Promise<string> {
    const name = clean(data.name);
    const phone = clean(data.phone);

    if (!name) {
      throw new Error("Supplier name is required.");
    }

    if (!phone) {
      throw new Error("Supplier phone number is required.");
    }

    const now = new Date().toISOString();

    const supplierData = {
      name,
      contactPerson: clean(data.contactPerson),
      phone,
      email: clean(data.email),
      address: clean(data.address),
      notes: clean(data.notes),
      active: data.active,
      createdAt: now,
      updatedAt: now,
    };

    const created = await addDoc(
      suppliersCollection,
      supplierData
    );

    return created.id;
  },

  async updateSupplier(
    id: string,
    data: Partial<SupplierFormData>
  ): Promise<void> {
    if (!id) {
      throw new Error("Supplier ID is required.");
    }

    const updates: Record<string, unknown> = {
      updatedAt: new Date().toISOString(),
    };

    if (data.name !== undefined) {
      const name = clean(data.name);

      if (!name) {
        throw new Error("Supplier name is required.");
      }

      updates.name = name;
    }

    if (data.contactPerson !== undefined) {
      updates.contactPerson = clean(data.contactPerson);
    }

    if (data.phone !== undefined) {
      const phone = clean(data.phone);

      if (!phone) {
        throw new Error("Supplier phone number is required.");
      }

      updates.phone = phone;
    }

    if (data.email !== undefined) {
      updates.email = clean(data.email);
    }

    if (data.address !== undefined) {
      updates.address = clean(data.address);
    }

    if (data.notes !== undefined) {
      updates.notes = clean(data.notes);
    }

    if (data.active !== undefined) {
      updates.active = data.active;
    }

    await updateDoc(
      doc(db, "suppliers", id),
      updates
    );
  },

  async setSupplierActive(
    id: string,
    active: boolean
  ): Promise<void> {
    if (!id) {
      throw new Error("Supplier ID is required.");
    }

    await updateDoc(
      doc(db, "suppliers", id),
      {
        active,
        updatedAt: new Date().toISOString(),
      }
    );
  },
};
