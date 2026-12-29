
export interface Supplier {
  id: string;
  name: string;
  contactPerson: string;
  phone: string;
  email: string;
  address: string;
  notes: string;
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface InventoryItem {
  id: string;
  name: string;
  category: string;
  unit: string;
  currentStock: number;
  minimumStock: number;
  purchasePrice: number;
  supplierId: string;
  supplierName: string;
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface PurchaseItem {
  inventoryItemId: string;
  name: string;
  quantity: number;
  unit: string;
  unitPrice: number;
  total: number;
}

export type PurchasePaymentStatus = "Paid" | "Unpaid" | "Partial";

export interface PaymentCorrection {
  previousAmountPaid: number;
  correctedAmountPaid: number;
  reason: string;
  correctedAt: string;
}

export interface Purchase {
  id: string;
  supplierId: string;
  supplierName: string;
  invoiceNumber: string;
  items: PurchaseItem[];
  subtotal: number;
  discount: number;
  total: number;
  amountPaid: number;
  paymentStatus: PurchasePaymentStatus;
  paymentCorrections?: PaymentCorrection[];
  purchaseDate: string;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface StockMovement {
  id: string;
  inventoryItemId: string;
  itemName: string;
  type: "Purchase" | "Adjustment" | "Usage";
  quantity: number;
  previousStock: number;
  newStock: number;
  referenceId: string;
  notes: string;
  createdAt: string;
}
