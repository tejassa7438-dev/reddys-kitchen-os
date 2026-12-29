
import { useEffect, useMemo, useState } from "react";
import type {
  DocumentData,
  QueryDocumentSnapshot,
} from "firebase/firestore";
import toast from "react-hot-toast";

import { supplierService } from "../../services/supplierService";
import { inventoryService } from "../../services/inventoryService";
import { purchaseService } from "../../services/purchaseService";

import type {
  Supplier,
  InventoryItem,
  Purchase,
} from "../../types/purchase";

type SupplierForm = {
  name: string;
  contactPerson: string;
  phone: string;
  email: string;
  address: string;
  notes: string;
  active: boolean;
};

type PurchaseRow = {
  inventoryItemId: string;
  quantity: number;
  unitPrice: number;
};

const PAGE_SIZE = 20;

const emptySupplierForm: SupplierForm = {
  name: "",
  contactPerson: "",
  phone: "",
  email: "",
  address: "",
  notes: "",
  active: true,
};

const today = () => {
  const date = new Date();
  const offset = date.getTimezoneOffset();

  return new Date(date.getTime() - offset * 60000)
    .toISOString()
    .slice(0, 10);
};

const formatCurrency = (value: number) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(value);

function PurchaseManagement() {
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [inventory, setInventory] = useState<InventoryItem[]>([]);
  const [purchases, setPurchases] = useState<Purchase[]>([]);

  const [loading, setLoading] = useState(true);
  const [purchaseLoading, setPurchaseLoading] = useState(true);
  const [purchaseError, setPurchaseError] = useState("");
  const [saving, setSaving] = useState(false);
  const [paymentSaving, setPaymentSaving] = useState<string | null>(null);

  const [editingPaymentPurchase, setEditingPaymentPurchase] =
    useState<Purchase | null>(null);
  const [correctedPaymentAmount, setCorrectedPaymentAmount] =
    useState("");
  const [paymentCorrectionReason, setPaymentCorrectionReason] =
    useState("");
  const [correctionSaving, setCorrectionSaving] = useState(false);

  const [pageNumber, setPageNumber] = useState(1);
  const [pageCursors, setPageCursors] = useState<
    Array<QueryDocumentSnapshot<DocumentData> | null>
  >([null]);
  const [currentCursor, setCurrentCursor] =
    useState<QueryDocumentSnapshot<DocumentData> | null>(null);
  const [nextCursor, setNextCursor] =
    useState<QueryDocumentSnapshot<DocumentData> | null>(null);
  const [hasMore, setHasMore] = useState(false);

  const [search, setSearch] = useState("");
  const [showInactive, setShowInactive] = useState(false);
  const [editingSupplier, setEditingSupplier] =
    useState<Supplier | null>(null);

  const [supplierForm, setSupplierForm] =
    useState<SupplierForm>({ ...emptySupplierForm });

  const [editingPurchase, setEditingPurchase] =
    useState<Purchase | null>(null);

  const [supplierId, setSupplierId] = useState("");
  const [invoiceNumber, setInvoiceNumber] = useState("");
  const [purchaseDate, setPurchaseDate] = useState(today());
  const [purchaseNotes, setPurchaseNotes] = useState("");
  const [purchaseRows, setPurchaseRows] = useState<PurchaseRow[]>([
    { inventoryItemId: "", quantity: 1, unitPrice: 0 },
  ]);
  const [discount, setDiscount] = useState(0);
  const [amountPaid, setAmountPaid] = useState(0);

  const [paymentInputs, setPaymentInputs] =
    useState<Record<string, string>>({});

  const loadPurchasePage = async (
    cursor: QueryDocumentSnapshot<DocumentData> | null,
    page: number
  ) => {
    setPurchaseLoading(true);
    setPurchaseError("");

    try {
      const result = await purchaseService.getPage(PAGE_SIZE, cursor);

      setPurchases(result.purchases);
      setNextCursor(result.nextCursor);
      setHasMore(result.hasMore);
      setCurrentCursor(cursor);
      setPageNumber(page);
    } catch (error) {
      console.error("Purchase history loading failed:", error);

      setPurchaseError(
        error instanceof Error
          ? error.message
          : "Could not load purchase history."
      );

      toast.error("Could not load purchase history.");
    } finally {
      setPurchaseLoading(false);
    }
  };

  useEffect(() => {
    const unsubSuppliers = supplierService.subscribe((data) => {
      setSuppliers(data);
      setLoading(false);
    });

    const unsubInventory = inventoryService.subscribe((data) => {
      setInventory(data);
    });

    void loadPurchasePage(null, 1);

    return () => {
      unsubSuppliers();
      unsubInventory();
    };
  }, []);

  const activeSuppliers = useMemo(
    () => suppliers.filter((supplier) => supplier.active),
    [suppliers]
  );

  const activeInventory = useMemo(
    () => inventory.filter((item) => item.active),
    [inventory]
  );

  const filteredSuppliers = useMemo(() => {
    const term = search.trim().toLowerCase();

    return suppliers.filter((supplier) => {
      const matchesSearch =
        !term ||
        supplier.name.toLowerCase().includes(term) ||
        supplier.phone.toLowerCase().includes(term) ||
        supplier.contactPerson.toLowerCase().includes(term);

      return matchesSearch && (showInactive || supplier.active);
    });
  }, [suppliers, search, showInactive]);

  const subtotal = purchaseRows.reduce(
    (sum, row) => sum + row.quantity * row.unitPrice,
    0
  );

  const purchaseTotal = Math.max(0, subtotal - discount);

  const pageOutstanding = purchases.reduce(
    (sum, purchase) =>
      sum + Math.max(0, purchase.total - purchase.amountPaid),
    0
  );

  const resetSupplierForm = () => {
    setEditingSupplier(null);
    setSupplierForm({ ...emptySupplierForm });
  };

  const startEditingSupplier = (supplier: Supplier) => {
    setEditingSupplier(supplier);

    setSupplierForm({
      name: supplier.name,
      contactPerson: supplier.contactPerson,
      phone: supplier.phone,
      email: supplier.email,
      address: supplier.address,
      notes: supplier.notes,
      active: supplier.active,
    });

    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const saveSupplier = async () => {
    if (saving) return;

    if (!supplierForm.name.trim()) {
      toast.error("Enter supplier name.");
      return;
    }

    if (!supplierForm.phone.trim()) {
      toast.error("Enter supplier phone number.");
      return;
    }

    setSaving(true);

    try {
      const cleanForm = {
        name: supplierForm.name.trim(),
        contactPerson: supplierForm.contactPerson.trim(),
        phone: supplierForm.phone.trim(),
        email: supplierForm.email.trim(),
        address: supplierForm.address.trim(),
        notes: supplierForm.notes.trim(),
        active: supplierForm.active,
      };

      if (editingSupplier) {
        await supplierService.updateSupplier(
          editingSupplier.id,
          cleanForm
        );

        toast.success("Supplier updated successfully.");
      } else {
        await supplierService.addSupplier(cleanForm);
        toast.success("Supplier added successfully.");
      }

      resetSupplierForm();
    } catch (error) {
      console.error("Supplier save failed:", error);

      toast.error(
        error instanceof Error
          ? error.message
          : "Failed to save supplier."
      );
    } finally {
      setSaving(false);
    }
  };

  const toggleSupplierStatus = async (supplier: Supplier) => {
    try {
      await supplierService.setSupplierActive(
        supplier.id,
        !supplier.active
      );

      toast.success(
        supplier.active
          ? "Supplier deactivated."
          : "Supplier activated."
      );
    } catch (error) {
      console.error("Supplier status update failed:", error);
      toast.error("Could not update supplier status.");
    }
  };

  const resetPurchaseForm = () => {
    setEditingPurchase(null);
    setSupplierId("");
    setInvoiceNumber("");
    setPurchaseDate(today());
    setPurchaseNotes("");
    setPurchaseRows([
      { inventoryItemId: "", quantity: 1, unitPrice: 0 },
    ]);
    setDiscount(0);
    setAmountPaid(0);
  };

  const startEditingPurchase = (purchase: Purchase) => {
    const supplierIsActive = suppliers.some(
      (supplier) =>
        supplier.id === purchase.supplierId && supplier.active
    );

    if (!supplierIsActive) {
      toast.error(
        "This purchase belongs to an inactive supplier. Activate the supplier before editing."
      );
      return;
    }

    const unavailableItems = purchase.items.filter(
      (purchaseItem) =>
        !activeInventory.some(
          (item) => item.id === purchaseItem.inventoryItemId
        )
    );

    if (unavailableItems.length > 0) {
      toast.error(
        "One or more purchased inventory items are inactive or unavailable. Activate them before editing this purchase."
      );
      return;
    }

    setEditingPurchase(purchase);
    setSupplierId(purchase.supplierId);
    setInvoiceNumber(purchase.invoiceNumber || "");
    setPurchaseDate(purchase.purchaseDate);
    setPurchaseNotes(purchase.notes || "");
    setDiscount(purchase.discount || 0);
    setAmountPaid(purchase.amountPaid || 0);

    setPurchaseRows(
      purchase.items.map((item) => ({
        inventoryItemId: item.inventoryItemId,
        quantity: item.quantity,
        unitPrice: item.unitPrice,
      }))
    );

    window.scrollTo({ top: 0, behavior: "smooth" });
    toast("Purchase loaded for editing.");
  };

  const addPurchaseRow = () => {
    setPurchaseRows((rows) => [
      ...rows,
      { inventoryItemId: "", quantity: 1, unitPrice: 0 },
    ]);
  };

  const updatePurchaseRow = (
    index: number,
    updates: Partial<PurchaseRow>
  ) => {
    setPurchaseRows((rows) =>
      rows.map((row, rowIndex) =>
        rowIndex === index ? { ...row, ...updates } : row
      )
    );
  };

  const selectInventoryItem = (index: number, itemId: string) => {
    const item = activeInventory.find((entry) => entry.id === itemId);

    updatePurchaseRow(index, {
      inventoryItemId: itemId,
      unitPrice: item?.purchasePrice ?? 0,
    });
  };

  const removePurchaseRow = (index: number) => {
    setPurchaseRows((rows) =>
      rows.filter((_, rowIndex) => rowIndex !== index)
    );
  };

  const savePurchase = async () => {
    if (saving) return;

    if (!supplierId) {
      toast.error("Select a supplier.");
      return;
    }

    if (!purchaseDate) {
      toast.error("Select the purchase date.");
      return;
    }

    if (purchaseRows.length === 0) {
      toast.error("Add at least one purchase item.");
      return;
    }

    if (purchaseRows.some((row) => !row.inventoryItemId)) {
      toast.error("Select an inventory item in every row.");
      return;
    }

    if (
      new Set(purchaseRows.map((row) => row.inventoryItemId)).size !==
      purchaseRows.length
    ) {
      toast.error(
        "An item is selected more than once. Combine its quantity into one row."
      );
      return;
    }

    if (
      purchaseRows.some(
        (row) =>
          !Number.isFinite(row.quantity) ||
          row.quantity <= 0 ||
          !Number.isFinite(row.unitPrice) ||
          row.unitPrice < 0
      )
    ) {
      toast.error("Enter valid quantities and unit prices.");
      return;
    }

    if (
      !Number.isFinite(discount) ||
      discount < 0 ||
      discount > subtotal
    ) {
      toast.error("Enter a valid discount.");
      return;
    }

    if (
      !editingPurchase &&
      (
        !Number.isFinite(amountPaid) ||
        amountPaid < 0 ||
        amountPaid > purchaseTotal
      )
    ) {
      toast.error("Enter a valid amount paid.");
      return;
    }

    if (
      editingPurchase &&
      purchaseTotal < editingPurchase.amountPaid
    ) {
      toast.error(
        "Purchase total cannot be less than the amount already paid."
      );
      return;
    }

    setSaving(true);

    try {
      const purchaseData = {
        supplierId,
        invoiceNumber: invoiceNumber.trim(),
        purchaseDate,
        notes: purchaseNotes.trim(),
        discount,
        items: purchaseRows.map((row) => ({
          inventoryItemId: row.inventoryItemId,
          quantity: row.quantity,
          unitPrice: row.unitPrice,
        })),
      };

      if (editingPurchase) {
        await purchaseService.updatePurchase(
          editingPurchase.id,
          purchaseData
        );

        toast.success(
          "Purchase updated successfully. Inventory stock has been reconciled."
        );
      } else {
        const id = await purchaseService.createPurchase({
          ...purchaseData,
          amountPaid,
        });

        toast.success(`Purchase recorded successfully. ID: ${id}`);
      }

      resetPurchaseForm();

      setPageCursors([null]);
      await loadPurchasePage(null, 1);
    } catch (error) {
      console.error("Purchase save failed:", error);

      toast.error(
        error instanceof Error
          ? error.message
          : "Could not save purchase."
      );
    } finally {
      setSaving(false);
    }
  };

  const recordSupplierPayment = async (purchase: Purchase) => {
    if (paymentSaving) return;

    const payment = Number(paymentInputs[purchase.id] || 0);
    const balance = purchase.total - purchase.amountPaid;

    if (!Number.isFinite(payment) || payment <= 0) {
      toast.error("Enter a valid payment amount.");
      return;
    }

    if (payment > balance) {
      toast.error("Payment cannot exceed the outstanding balance.");
      return;
    }

    setPaymentSaving(purchase.id);

    try {
      await purchaseService.recordPayment(purchase.id, payment);

      setPaymentInputs((current) => ({
        ...current,
        [purchase.id]: "",
      }));

      toast.success("Supplier payment recorded.");

      await loadPurchasePage(currentCursor, pageNumber);
    } catch (error) {
      console.error("Supplier payment failed:", error);

      toast.error(
        error instanceof Error
          ? error.message
          : "Could not record payment."
      );
    } finally {
      setPaymentSaving(null);
    }
  };

  const startEditingPayment = (purchase: Purchase) => {
    setEditingPaymentPurchase(purchase);
    setCorrectedPaymentAmount(String(purchase.amountPaid || 0));
    setPaymentCorrectionReason("");
  };

  const cancelPaymentCorrection = () => {
    setEditingPaymentPurchase(null);
    setCorrectedPaymentAmount("");
    setPaymentCorrectionReason("");
  };

  const savePaymentCorrection = async (purchase: Purchase) => {
    if (correctionSaving) return;

    const correctedAmount = Number(correctedPaymentAmount);

    if (
      correctedPaymentAmount.trim() === "" ||
      !Number.isFinite(correctedAmount) ||
      correctedAmount < 0 ||
      correctedAmount > purchase.total
    ) {
      toast.error(
        "Enter a valid paid amount between ₹0 and the purchase total."
      );
      return;
    }

    if (!paymentCorrectionReason.trim()) {
      toast.error("Enter a reason for correcting this payment.");
      return;
    }

    if (correctedAmount === purchase.amountPaid) {
      toast.error(
        "The corrected amount is the same as the current paid amount."
      );
      return;
    }

    setCorrectionSaving(true);

    try {
      await purchaseService.correctPayment(
        purchase.id,
        correctedAmount,
        paymentCorrectionReason.trim()
      );

      toast.success("Payment amount corrected successfully.");

      cancelPaymentCorrection();

      await loadPurchasePage(currentCursor, pageNumber);
    } catch (error) {
      console.error("Payment correction failed:", error);

      toast.error(
        error instanceof Error
          ? error.message
          : "Could not correct payment."
      );
    } finally {
      setCorrectionSaving(false);
    }
  };

  const goToNextPage = async () => {
    if (!nextCursor || !hasMore || purchaseLoading) return;

    const cursor = nextCursor;

    setPageCursors((current) => [...current, cursor]);
    await loadPurchasePage(cursor, pageNumber + 1);
  };

  const goToPreviousPage = async () => {
    if (pageNumber <= 1 || purchaseLoading) return;

    const previousCursors = pageCursors.slice(0, -1);
    const previousCursor =
      previousCursors[previousCursors.length - 1] ?? null;

    setPageCursors(previousCursors);
    await loadPurchasePage(previousCursor, pageNumber - 1);
  };

  const panel =
    "bg-[#35101a] border border-[#713044] rounded-2xl p-5 md:p-6 shadow-lg shadow-black/20";

  const inputClass =
    "w-full min-w-0 p-3 rounded-xl bg-[#250910] text-[#fff3e5] border border-[#713044] outline-none focus:border-[#e7bd68] focus:ring-2 focus:ring-[#e7bd68]/20 placeholder:text-[#a98b94]";

  const labelClass =
    "block text-sm font-semibold text-[#e7bd68] mb-2";

  const primaryButton =
    "bg-gradient-to-r from-red-700 to-red-600 hover:from-red-600 hover:to-red-500 text-white px-5 py-3 rounded-xl font-bold border border-red-400/20 transition disabled:opacity-50 disabled:cursor-not-allowed";

  if (loading) {
    return (
      <div className="min-h-screen bg-[#250910] text-[#fff3e5] flex items-center justify-center">
        <div className="text-center">
          <div className="text-4xl mb-4">📦</div>
          <p className="text-lg font-semibold text-[#e7bd68]">
            Loading purchase management...
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#250910] text-[#fff3e5] p-4 md:p-8">
      <div className="mb-8">
        <p className="text-xs font-bold tracking-[0.2em] uppercase text-[#e7bd68] mb-2">
          Restaurant Control
        </p>

        <h1 className="text-3xl md:text-4xl font-black">
          Supplier & Purchase Management
        </h1>

        <p className="text-[#c8aeb4] mt-2">
          Manage suppliers, record purchases, edit purchase history and track supplier payments.
        </p>
      </div>

      {/* SUMMARY */}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        <div className={panel}>
          <p className="text-sm text-[#c8aeb4]">Total Suppliers</p>
          <p className="text-3xl font-black mt-2">{suppliers.length}</p>
        </div>

        <div className={panel}>
          <p className="text-sm text-[#c8aeb4]">Active Suppliers</p>
          <p className="text-3xl font-black text-green-400 mt-2">
            {activeSuppliers.length}
          </p>
        </div>

        <div className={panel}>
          <p className="text-sm text-[#c8aeb4]">Purchases on This Page</p>
          <p className="text-3xl font-black mt-2">{purchases.length}</p>
        </div>

        <div className={panel}>
          <p className="text-sm text-[#c8aeb4]">
            Outstanding on This Page
          </p>
          <p className="text-2xl font-black text-[#e7bd68] mt-2">
            {formatCurrency(pageOutstanding)}
          </p>
        </div>
      </div>

      {/* PURCHASE ENTRY AND EDIT FORM */}

      <section className={`${panel} mb-8`}>
        <div className="mb-6">
          <p className="text-xs uppercase tracking-widest text-[#e7bd68] font-bold mb-2">
            Stock Procurement
          </p>

          <h2 className="text-2xl font-bold">
            {editingPurchase ? "Edit Purchase Record" : "Record New Purchase"}
          </h2>

          <p className="text-sm text-[#c8aeb4] mt-2">
            {editingPurchase
              ? "Update the purchase details. Inventory stock will be adjusted automatically."
              : "Recording a purchase automatically increases the selected inventory stock."}
          </p>

          {editingPurchase && (
            <div className="mt-4 rounded-xl border border-[#e7bd68]/40 bg-[#250910] p-4">
              <p className="font-semibold text-[#e7bd68]">
                Editing purchase: {editingPurchase.id}
              </p>
              <p className="text-sm text-[#c8aeb4] mt-1">
                Previously paid: {formatCurrency(editingPurchase.amountPaid)}.
                This payment amount will be preserved.
              </p>
            </div>
          )}
        </div>

        {activeSuppliers.length === 0 || activeInventory.length === 0 ? (
          <div className="rounded-xl border border-[#713044] bg-[#451421] p-5">
            <p className="font-semibold text-[#e7bd68]">
              Setup required before recording a purchase.
            </p>
            <p className="text-sm text-[#c8aeb4] mt-2">
              Add at least one active supplier and one active inventory item first.
            </p>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-5 mb-6">
              <div>
                <label className={labelClass}>Supplier *</label>
                <select
                  value={supplierId}
                  onChange={(e) => setSupplierId(e.target.value)}
                  className={inputClass}
                >
                  <option value="">Select supplier</option>
                  {activeSuppliers.map((supplier) => (
                    <option key={supplier.id} value={supplier.id}>
                      {supplier.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className={labelClass}>Invoice Number</label>
                <input
                  value={invoiceNumber}
                  onChange={(e) => setInvoiceNumber(e.target.value)}
                  placeholder="Supplier invoice number"
                  className={inputClass}
                />
              </div>

              <div>
                <label className={labelClass}>Purchase Date *</label>
                <input
                  type="date"
                  value={purchaseDate}
                  onChange={(e) => setPurchaseDate(e.target.value)}
                  className={inputClass}
                />
              </div>
            </div>

            <div className="mb-4">
              <div className="flex flex-wrap justify-between items-center gap-3 mb-4">
                <h3 className="text-lg font-bold">Purchased Items</h3>

                <button
                  type="button"
                  onClick={addPurchaseRow}
                  className="px-4 py-2 rounded-lg bg-[#650d1c] border border-[#713044] hover:bg-red-800 font-semibold"
                >
                  + Add Item
                </button>
              </div>

              <div className="space-y-4">
                {purchaseRows.map((row, index) => {
                  const selectedItem = activeInventory.find(
                    (item) => item.id === row.inventoryItemId
                  );

                  return (
                    <div
                      key={index}
                      className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end bg-[#451421] border border-[#713044]/70 rounded-xl p-4"
                    >
                      <div className="md:col-span-5">
                        <label className={labelClass}>
                          Inventory Item
                        </label>

                        <select
                          value={row.inventoryItemId}
                          onChange={(e) =>
                            selectInventoryItem(index, e.target.value)
                          }
                          className={inputClass}
                        >
                          <option value="">Select item</option>

                          {activeInventory.map((item) => (
                            <option key={item.id} value={item.id}>
                              {item.name} ({item.currentStock} {item.unit} in stock)
                            </option>
                          ))}
                        </select>

                        {selectedItem && (
                          <p className="text-xs text-[#c8aeb4] mt-2">
                            Unit: {selectedItem.unit} · Current stock: {selectedItem.currentStock}
                          </p>
                        )}
                      </div>

                      <div className="md:col-span-2">
                        <label className={labelClass}>Quantity</label>
                        <input
                          type="number"
                          min="0.001"
                          step="any"
                          value={row.quantity}
                          onChange={(e) =>
                            updatePurchaseRow(index, {
                              quantity: Number(e.target.value),
                            })
                          }
                          className={inputClass}
                        />
                      </div>

                      <div className="md:col-span-2">
                        <label className={labelClass}>
                          Unit Price (₹)
                        </label>
                        <input
                          type="number"
                          min="0"
                          step="0.01"
                          value={row.unitPrice}
                          onChange={(e) =>
                            updatePurchaseRow(index, {
                              unitPrice: Number(e.target.value),
                            })
                          }
                          className={inputClass}
                        />
                      </div>

                      <div className="md:col-span-2">
                        <label className={labelClass}>Line Total</label>
                        <div className="p-3 rounded-xl bg-[#250910] border border-[#713044] font-bold">
                          {formatCurrency(row.quantity * row.unitPrice)}
                        </div>
                      </div>

                      <div className="md:col-span-1">
                        <button
                          type="button"
                          onClick={() => removePurchaseRow(index)}
                          disabled={purchaseRows.length === 1}
                          className="w-full p-3 rounded-xl bg-red-900 hover:bg-red-800 disabled:opacity-30 font-bold"
                          title="Remove item"
                        >
                          ×
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5 mt-6">
              <div>
                <label className={labelClass}>Purchase Notes</label>
                <textarea
                  rows={4}
                  value={purchaseNotes}
                  onChange={(e) => setPurchaseNotes(e.target.value)}
                  placeholder="Delivery details, quality notes or other remarks..."
                  className={`${inputClass} resize-y`}
                />
              </div>

              <div className="bg-[#250910] border border-[#713044] rounded-xl p-5 space-y-4">
                <div className="flex justify-between gap-4">
                  <span className="text-[#c8aeb4]">Subtotal</span>
                  <strong>{formatCurrency(subtotal)}</strong>
                </div>

                <div>
                  <label className={labelClass}>Discount (₹)</label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={discount}
                    onChange={(e) => setDiscount(Number(e.target.value))}
                    className={inputClass}
                  />
                </div>

                <div className="flex justify-between gap-4 border-t border-[#713044] pt-4">
                  <span className="font-bold text-[#e7bd68]">
                    Purchase Total
                  </span>
                  <strong className="text-xl text-[#e7bd68]">
                    {formatCurrency(purchaseTotal)}
                  </strong>
                </div>

                {editingPurchase ? (
                  <>
                    <div className="flex justify-between gap-4">
                      <span className="text-[#c8aeb4]">Already Paid</span>
                      <strong className="text-green-300">
                        {formatCurrency(editingPurchase.amountPaid)}
                      </strong>
                    </div>

                    <div className="flex justify-between gap-4 border-t border-[#713044] pt-4">
                      <span className="text-[#c8aeb4]">
                        New Outstanding
                      </span>
                      <strong className="text-red-300">
                        {formatCurrency(
                          Math.max(
                            0,
                            purchaseTotal - editingPurchase.amountPaid
                          )
                        )}
                      </strong>
                    </div>
                  </>
                ) : (
                  <>
                    <div>
                      <label className={labelClass}>
                        Amount Paid Now (₹)
                      </label>
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        value={amountPaid}
                        onChange={(e) =>
                          setAmountPaid(Number(e.target.value))
                        }
                        className={inputClass}
                      />
                    </div>

                    <div className="flex justify-between gap-4 border-t border-[#713044] pt-4">
                      <span className="text-[#c8aeb4]">
                        Remaining Balance
                      </span>
                      <strong className="text-red-300">
                        {formatCurrency(
                          Math.max(0, purchaseTotal - amountPaid)
                        )}
                      </strong>
                    </div>
                  </>
                )}
              </div>
            </div>

            <div className="flex flex-wrap gap-3 mt-6">
              <button
                type="button"
                onClick={savePurchase}
                disabled={saving}
                className={primaryButton}
              >
                {saving
                  ? "Saving..."
                  : editingPurchase
                    ? "Save Purchase Changes"
                    : "Save Purchase & Update Stock"}
              </button>

              <button
                type="button"
                onClick={resetPurchaseForm}
                disabled={saving}
                className="px-5 py-3 rounded-xl border border-[#713044] bg-[#250910] hover:bg-[#451421] font-semibold"
              >
                {editingPurchase ? "Cancel Editing" : "Clear Purchase"}
              </button>
            </div>
          </>
        )}
      </section>

      {/* PURCHASE HISTORY */}

      <section className={`${panel} mb-8`}>
        <div className="flex flex-wrap justify-between items-center gap-3 mb-6">
          <div>
            <p className="text-xs uppercase tracking-widest text-[#e7bd68] font-bold mb-2">
              Purchase Records
            </p>

            <h2 className="text-2xl font-bold">Purchase History</h2>

            <p className="text-sm text-[#c8aeb4] mt-1">
              Showing up to {PAGE_SIZE} records per page.
            </p>
          </div>

          <button
            type="button"
            onClick={() => {
              setPageCursors([null]);
              void loadPurchasePage(null, 1);
            }}
            disabled={purchaseLoading}
            className="px-4 py-2 rounded-lg border border-[#713044] bg-[#250910] hover:bg-[#451421] font-semibold disabled:opacity-50"
          >
            Refresh History
          </button>
        </div>

        {purchaseLoading ? (
          <div className="text-center py-10">
            <p className="text-[#e7bd68] font-semibold">
              Loading purchase records...
            </p>
          </div>
        ) : purchaseError ? (
          <div className="text-center py-10 bg-[#451421] border border-red-500/40 rounded-xl">
            <p className="font-semibold text-red-300">
              Could not load purchase history.
            </p>

            <p className="text-sm text-[#c8aeb4] mt-2">
              {purchaseError}
            </p>

            <button
              type="button"
              onClick={() =>
                void loadPurchasePage(currentCursor, pageNumber)
              }
              className={`${primaryButton} mt-4`}
            >
              Retry
            </button>
          </div>
        ) : purchases.length === 0 ? (
          <div className="text-center py-10 bg-[#451421] border border-[#713044] rounded-xl">
            <div className="text-4xl mb-3">🧾</div>
            <p className="font-semibold">
              No purchases recorded on this page.
            </p>

            {pageNumber === 1 && (
              <p className="text-sm text-[#c8aeb4] mt-2">
                Your recorded supplier purchases will appear here.
              </p>
            )}
          </div>
        ) : (
          <div className="space-y-4">
            {purchases.map((purchase) => {
              const balance = Math.max(
                0,
                purchase.total - purchase.amountPaid
              );

              return (
                <div
                  key={purchase.id}
                  className="bg-[#451421] border border-[#713044]/70 rounded-xl p-4 md:p-5"
                >
                  <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                    <div>
                      <div className="flex flex-wrap items-center gap-3">
                        <h3 className="text-xl font-bold">
                          {purchase.supplierName}
                        </h3>

                        <span
                          className={`text-xs px-3 py-1 rounded-full border ${
                            purchase.paymentStatus === "Paid"
                              ? "bg-green-500/10 text-green-300 border-green-500/30"
                              : purchase.paymentStatus === "Partial"
                                ? "bg-yellow-500/10 text-yellow-300 border-yellow-500/30"
                                : "bg-red-500/10 text-red-300 border-red-500/30"
                          }`}
                        >
                          {purchase.paymentStatus}
                        </span>
                      </div>

                      <div className="text-sm text-[#c8aeb4] mt-2 space-y-1">
                        <p>
                          Invoice: {purchase.invoiceNumber || "Not provided"}
                        </p>
                        <p>Date: {purchase.purchaseDate}</p>
                      </div>
                    </div>

                    <div className="lg:text-right">
                      <p className="text-xs text-[#c8aeb4]">
                        Purchase Total
                      </p>

                      <p className="text-2xl font-black text-[#e7bd68]">
                        {formatCurrency(purchase.total)}
                      </p>

                      <div className="mt-3 flex flex-wrap gap-2 lg:justify-end">
                        <button
                          type="button"
                          onClick={() => startEditingPurchase(purchase)}
                          disabled={
                            saving ||
                            !!editingPurchase ||
                            !!editingPaymentPurchase
                          }
                          className="px-4 py-2 rounded-lg bg-blue-700 hover:bg-blue-600 font-semibold disabled:opacity-40 disabled:cursor-not-allowed"
                        >
                          Edit Purchase
                        </button>

                        <button
                          type="button"
                          onClick={() => startEditingPayment(purchase)}
                          disabled={
                            !!editingPurchase || correctionSaving
                          }
                          className="px-4 py-2 rounded-lg bg-amber-700 hover:bg-amber-600 font-semibold disabled:opacity-40 disabled:cursor-not-allowed"
                        >
                          Edit Payment
                        </button>
                      </div>
                    </div>
                  </div>

                  {editingPaymentPurchase?.id === purchase.id && (
                    <div className="mt-5 rounded-xl border border-[#e7bd68]/50 bg-[#250910] p-4">
                      <h4 className="font-bold text-[#e7bd68]">
                        Correct recorded payment
                      </h4>

                      <p className="text-sm text-[#c8aeb4] mt-1">
                        Change the total amount recorded as paid. You can set it to ₹0 if the payment was entered by mistake.
                      </p>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-4">
                        <div>
                          <label className={labelClass}>
                            Correct total amount paid (₹)
                          </label>

                          <input
                            type="number"
                            min="0"
                            max={purchase.total}
                            step="0.01"
                            value={correctedPaymentAmount}
                            onChange={(e) =>
                              setCorrectedPaymentAmount(e.target.value)
                            }
                            className={inputClass}
                          />

                          <p className="text-xs text-[#c8aeb4] mt-1">
                            Currently recorded:{" "}
                            {formatCurrency(purchase.amountPaid)}
                          </p>
                        </div>

                        <div>
                          <label className={labelClass}>
                            Reason for correction *
                          </label>

                          <textarea
                            rows={2}
                            value={paymentCorrectionReason}
                            onChange={(e) =>
                              setPaymentCorrectionReason(e.target.value)
                            }
                            placeholder="Example: Payment was marked paid by mistake."
                            className={`${inputClass} resize-y`}
                          />
                        </div>
                      </div>

                      <div className="flex flex-wrap gap-3 mt-4">
                        <button
                          type="button"
                          onClick={() =>
                            void savePaymentCorrection(purchase)
                          }
                          disabled={correctionSaving}
                          className="px-5 py-3 rounded-xl bg-amber-700 hover:bg-amber-600 font-bold disabled:opacity-50"
                        >
                          {correctionSaving
                            ? "Saving..."
                            : "Save Payment Correction"}
                        </button>

                        <button
                          type="button"
                          onClick={cancelPaymentCorrection}
                          disabled={correctionSaving}
                          className="px-5 py-3 rounded-xl border border-[#713044] bg-[#35101a] hover:bg-[#451421] font-semibold disabled:opacity-50"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  )}

                  {purchase.paymentCorrections?.length ? (
                    <div className="mt-5 rounded-xl border border-[#713044] bg-[#250910] p-4">
                      <h4 className="font-semibold text-[#e7bd68]">
                        Payment correction history
                      </h4>

                      <div className="space-y-3 mt-3">
                        {purchase.paymentCorrections.map(
                          (correction, index) => (
                            <div
                              key={index}
                              className="border-t border-[#713044]/60 pt-3 text-sm"
                            >
                              <p>
                                {formatCurrency(
                                  correction.previousAmountPaid
                                )}
                                {" → "}
                                <span className="font-semibold text-green-300">
                                  {formatCurrency(
                                    correction.correctedAmountPaid
                                  )}
                                </span>
                              </p>

                              <p className="text-[#c8aeb4] mt-1">
                                Reason: {correction.reason}
                              </p>

                              <p className="text-xs text-[#a98b94] mt-1">
                                {new Date(
                                  correction.correctedAt
                                ).toLocaleString("en-IN")}
                              </p>
                            </div>
                          )
                        )}
                      </div>
                    </div>
                  ) : null}

                  <div className="overflow-x-auto mt-5">
                    <table className="w-full text-sm min-w-[480px]">
                      <thead>
                        <tr className="text-left text-[#e7bd68] border-b border-[#713044]">
                          <th className="py-2 pr-3">Item</th>
                          <th className="py-2 px-3">Quantity</th>
                          <th className="py-2 px-3">Unit Price</th>
                          <th className="py-2 pl-3 text-right">Total</th>
                        </tr>
                      </thead>

                      <tbody>
                        {purchase.items.map((item, index) => (
                          <tr
                            key={`${item.inventoryItemId}-${index}`}
                            className="border-b border-[#713044]/40"
                          >
                            <td className="py-3 pr-3">{item.name}</td>

                            <td className="py-3 px-3">
                              {item.quantity} {item.unit}
                            </td>

                            <td className="py-3 px-3">
                              {formatCurrency(item.unitPrice)}
                            </td>

                            <td className="py-3 pl-3 text-right font-semibold">
                              {formatCurrency(item.total)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mt-5 text-sm">
                    <div className="bg-[#250910] rounded-lg p-3">
                      <p className="text-[#c8aeb4]">Subtotal</p>
                      <p className="font-bold mt-1">
                        {formatCurrency(purchase.subtotal)}
                      </p>
                    </div>

                    <div className="bg-[#250910] rounded-lg p-3">
                      <p className="text-[#c8aeb4]">Paid</p>
                      <p className="font-bold text-green-300 mt-1">
                        {formatCurrency(purchase.amountPaid)}
                      </p>
                    </div>

                    <div className="bg-[#250910] rounded-lg p-3">
                      <p className="text-[#c8aeb4]">Outstanding</p>
                      <p className="font-bold text-red-300 mt-1">
                        {formatCurrency(balance)}
                      </p>
                    </div>
                  </div>

                  {purchase.notes && (
                    <p className="text-sm text-[#c8aeb4] mt-4">
                      Notes: {purchase.notes}
                    </p>
                  )}

                  {balance > 0 && (
                    <div className="flex flex-col sm:flex-row gap-3 mt-5 pt-4 border-t border-[#713044]">
                      <input
                        type="number"
                        min="0.01"
                        step="0.01"
                        value={paymentInputs[purchase.id] || ""}
                        onChange={(e) =>
                          setPaymentInputs((current) => ({
                            ...current,
                            [purchase.id]: e.target.value,
                          }))
                        }
                        placeholder={`Outstanding: ${formatCurrency(balance)}`}
                        className={`${inputClass} sm:max-w-xs`}
                      />

                      <button
                        type="button"
                        onClick={() => recordSupplierPayment(purchase)}
                        disabled={paymentSaving === purchase.id}
                        className="px-5 py-3 rounded-xl bg-green-700 hover:bg-green-600 font-bold disabled:opacity-50"
                      >
                        {paymentSaving === purchase.id
                          ? "Saving..."
                          : "Record Payment"}
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {!purchaseLoading && !purchaseError && (
          <div className="flex flex-wrap items-center justify-between gap-4 mt-6 pt-5 border-t border-[#713044]">
            <p className="text-sm text-[#c8aeb4]">
              Page {pageNumber} · {purchases.length} record
              {purchases.length === 1 ? "" : "s"}
            </p>

            <div className="flex gap-3">
              <button
                type="button"
                onClick={goToPreviousPage}
                disabled={pageNumber <= 1 || purchaseLoading}
                className="px-5 py-3 rounded-xl border border-[#713044] bg-[#250910] hover:bg-[#451421] font-semibold disabled:opacity-40 disabled:cursor-not-allowed"
              >
                ← Previous
              </button>

              <button
                type="button"
                onClick={goToNextPage}
                disabled={!hasMore || !nextCursor || purchaseLoading}
                className="px-5 py-3 rounded-xl bg-[#650d1c] hover:bg-red-800 border border-[#713044] font-semibold disabled:opacity-40 disabled:cursor-not-allowed"
              >
                Next →
              </button>
            </div>
          </div>
        )}
      </section>

      {/* SUPPLIER MANAGEMENT */}

      <section className={`${panel} mb-8`}>
        <div className="flex flex-wrap justify-between items-center gap-4 mb-6">
          <div>
            <p className="text-xs uppercase tracking-widest text-[#e7bd68] font-bold mb-2">
              Supplier Directory
            </p>
            <h2 className="text-2xl font-bold">Manage Suppliers</h2>
          </div>

          <button
            type="button"
            onClick={resetSupplierForm}
            className={primaryButton}
          >
            + New Supplier
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div>
            <label className={labelClass}>
              Supplier / Business Name *
            </label>

            <input
              value={supplierForm.name}
              onChange={(e) =>
                setSupplierForm({
                  ...supplierForm,
                  name: e.target.value,
                })
              }
              placeholder="Supplier business name"
              className={inputClass}
            />
          </div>

          <div>
            <label className={labelClass}>Contact Person</label>

            <input
              value={supplierForm.contactPerson}
              onChange={(e) =>
                setSupplierForm({
                  ...supplierForm,
                  contactPerson: e.target.value,
                })
              }
              placeholder="Contact person's name"
              className={inputClass}
            />
          </div>

          <div>
            <label className={labelClass}>Phone Number *</label>

            <input
              type="tel"
              value={supplierForm.phone}
              onChange={(e) =>
                setSupplierForm({
                  ...supplierForm,
                  phone: e.target.value,
                })
              }
              placeholder="Supplier phone number"
              className={inputClass}
            />
          </div>

          <div>
            <label className={labelClass}>Email Address</label>

            <input
              type="email"
              value={supplierForm.email}
              onChange={(e) =>
                setSupplierForm({
                  ...supplierForm,
                  email: e.target.value,
                })
              }
              placeholder="supplier@example.com"
              className={inputClass}
            />
          </div>

          <div className="md:col-span-2">
            <label className={labelClass}>Address</label>

            <textarea
              rows={2}
              value={supplierForm.address}
              onChange={(e) =>
                setSupplierForm({
                  ...supplierForm,
                  address: e.target.value,
                })
              }
              placeholder="Supplier address"
              className={`${inputClass} resize-y`}
            />
          </div>

          <div className="md:col-span-2">
            <label className={labelClass}>Notes</label>

            <textarea
              rows={2}
              value={supplierForm.notes}
              onChange={(e) =>
                setSupplierForm({
                  ...supplierForm,
                  notes: e.target.value,
                })
              }
              placeholder="Products supplied, delivery details, payment terms..."
              className={`${inputClass} resize-y`}
            />
          </div>

          <div className="md:col-span-2">
            <label className="flex items-center gap-3 bg-[#451421] border border-[#713044] rounded-xl p-4 cursor-pointer">
              <input
                type="checkbox"
                checked={supplierForm.active}
                onChange={(e) =>
                  setSupplierForm({
                    ...supplierForm,
                    active: e.target.checked,
                  })
                }
                className="w-5 h-5 accent-green-500"
              />

              <span className="font-semibold">Active supplier</span>
            </label>
          </div>
        </div>

        <div className="flex flex-wrap gap-3 mt-6">
          <button
            type="button"
            onClick={saveSupplier}
            disabled={saving}
            className={primaryButton}
          >
            {saving
              ? "Saving..."
              : editingSupplier
                ? "Update Supplier"
                : "Save Supplier"}
          </button>

          {(editingSupplier || supplierForm.name || supplierForm.phone) && (
            <button
              type="button"
              onClick={resetSupplierForm}
              disabled={saving}
              className="px-5 py-3 rounded-xl border border-[#713044] bg-[#250910] hover:bg-[#451421] font-semibold"
            >
              Clear Form
            </button>
          )}
        </div>
      </section>

      {/* SUPPLIER LIST */}

      <section className={panel}>
        <div className="flex flex-wrap justify-between items-center gap-4 mb-6">
          <div>
            <h2 className="text-2xl font-bold">Supplier Directory</h2>

            <p className="text-sm text-[#c8aeb4] mt-1">
              {filteredSuppliers.length} supplier
              {filteredSuppliers.length === 1 ? "" : "s"} displayed
            </p>
          </div>

          <label className="flex items-center gap-2 text-sm text-[#c8aeb4]">
            <input
              type="checkbox"
              checked={showInactive}
              onChange={(e) => setShowInactive(e.target.checked)}
              className="w-4 h-4 accent-red-500"
            />
            Show inactive
          </label>
        </div>

        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search supplier, phone or contact person..."
          className={`${inputClass} mb-6`}
        />

        {filteredSuppliers.length === 0 ? (
          <div className="text-center py-10 bg-[#451421] border border-[#713044] rounded-xl">
            <div className="text-4xl mb-3">📦</div>
            <p className="font-semibold">No suppliers found.</p>

            <p className="text-sm text-[#c8aeb4] mt-2">
              Add a supplier or change your search.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {filteredSuppliers.map((supplier) => (
              <div
                key={supplier.id}
                className="bg-[#451421] border border-[#713044]/70 rounded-xl p-4 md:p-5"
              >
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-3">
                      <h3 className="text-xl font-bold break-words">
                        {supplier.name}
                      </h3>

                      <span
                        className={`text-xs px-3 py-1 rounded-full border ${
                          supplier.active
                            ? "bg-green-500/10 text-green-300 border-green-500/30"
                            : "bg-red-500/10 text-red-300 border-red-500/30"
                        }`}
                      >
                        {supplier.active ? "Active" : "Inactive"}
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-2 mt-4 text-sm">
                      <p className="text-[#c8aeb4]">
                        <span className="text-[#e7bd68]">Contact:</span>{" "}
                        {supplier.contactPerson || "Not provided"}
                      </p>

                      <p className="text-[#c8aeb4]">
                        <span className="text-[#e7bd68]">Phone:</span>{" "}
                        {supplier.phone}
                      </p>

                      <p className="text-[#c8aeb4] break-all">
                        <span className="text-[#e7bd68]">Email:</span>{" "}
                        {supplier.email || "Not provided"}
                      </p>

                      <p className="text-[#c8aeb4]">
                        <span className="text-[#e7bd68]">Address:</span>{" "}
                        {supplier.address || "Not provided"}
                      </p>
                    </div>

                    {supplier.notes && (
                      <p className="text-sm text-[#c8aeb4] mt-3 border-t border-[#713044]/60 pt-3">
                        {supplier.notes}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => startEditingSupplier(supplier)}
                      className="px-4 py-3 rounded-lg bg-blue-700 hover:bg-blue-600 font-semibold"
                    >
                      Edit
                    </button>

                    <button
                      type="button"
                      onClick={() => toggleSupplierStatus(supplier)}
                      className={`px-4 py-3 rounded-lg font-semibold ${
                        supplier.active
                          ? "bg-red-800 hover:bg-red-700"
                          : "bg-green-700 hover:bg-green-600"
                      }`}
                    >
                      {supplier.active ? "Deactivate" : "Activate"}
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

export default PurchaseManagement;
