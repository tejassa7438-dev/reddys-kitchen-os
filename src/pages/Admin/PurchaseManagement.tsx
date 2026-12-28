
import { useEffect, useMemo, useState } from "react";
import type { FormEvent } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardList,
  Package,
  Plus,
  Save,
  ShoppingCart,
  Truck,
  Wallet,
  X,
} from "lucide-react";

import AdminLayout from "../../components/admin/AdminLayout";

import {
  supplierService,
  type SupplierFormData,
} from "../../services/supplierService";

import {
  inventoryService,
  type InventoryFormData,
} from "../../services/inventoryService";

import {
  purchaseService,
  type CreatePurchaseData,
} from "../../services/purchaseService";

import type {
  Supplier,
  InventoryItem,
  Purchase,
  StockMovement,
} from "../../types/purchase";

type Tab = "suppliers" | "inventory" | "purchases";

const emptySupplier: SupplierFormData = {
  name: "",
  contactPerson: "",
  phone: "",
  email: "",
  address: "",
  notes: "",
  active: true,
};

const emptyInventory: InventoryFormData = {
  name: "",
  category: "",
  unit: "kg",
  currentStock: 0,
  minimumStock: 0,
  purchasePrice: 0,
  supplierId: "",
  supplierName: "",
  active: true,
};

const inputClass =
  "w-full rounded-xl border border-red-900/60 bg-zinc-900 px-4 py-3 text-white outline-none focus:border-amber-500";

const labelClass =
  "mb-2 block text-sm font-medium text-gray-300";

const buttonClass =
  "inline-flex items-center justify-center gap-2 rounded-xl bg-red-700 px-4 py-3 font-semibold text-white transition hover:bg-red-600 disabled:cursor-not-allowed disabled:opacity-50";

const secondaryButtonClass =
  "inline-flex items-center justify-center gap-2 rounded-xl border border-red-900/60 bg-zinc-900 px-4 py-3 font-semibold text-gray-200 transition hover:bg-zinc-800";

const money = (value: number) =>
  `₹${Number(value || 0).toFixed(2)}`;

function PurchaseManagement() {
  const [activeTab, setActiveTab] = useState<Tab>("suppliers");

  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [inventory, setInventory] = useState<InventoryItem[]>([]);
  const [purchases, setPurchases] = useState<Purchase[]>([]);
  const [movements, setMovements] = useState<StockMovement[]>([]);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [showSupplierForm, setShowSupplierForm] = useState(false);
  const [editingSupplier, setEditingSupplier] =
    useState<Supplier | null>(null);
  const [supplierForm, setSupplierForm] =
    useState<SupplierFormData>(emptySupplier);

  const [showInventoryForm, setShowInventoryForm] = useState(false);
  const [editingInventory, setEditingInventory] =
    useState<InventoryItem | null>(null);
  const [inventoryForm, setInventoryForm] =
    useState<InventoryFormData>(emptyInventory);

  const [adjustmentItem, setAdjustmentItem] =
    useState<InventoryItem | null>(null);
  const [adjustmentQuantity, setAdjustmentQuantity] = useState("");
  const [adjustmentNotes, setAdjustmentNotes] = useState("");

  const [purchaseSupplierId, setPurchaseSupplierId] = useState("");
  const [invoiceNumber, setInvoiceNumber] = useState("");
  const [purchaseDate, setPurchaseDate] = useState(
    new Date().toISOString().slice(0, 10)
  );
  const [purchaseDiscount, setPurchaseDiscount] = useState("0");
  const [purchaseAmountPaid, setPurchaseAmountPaid] = useState("");
  const [purchaseNotes, setPurchaseNotes] = useState("");

  const [purchaseItems, setPurchaseItems] = useState<
    Array<{
      inventoryItemId: string;
      quantity: string;
      unitPrice: string;
    }>
  >([
    {
      inventoryItemId: "",
      quantity: "1",
      unitPrice: "0",
    },
  ]);

  const [paymentInputs, setPaymentInputs] = useState<
    Record<string, string>
  >({});

  const [search, setSearch] = useState("");

  useEffect(() => {
    let loaded = 0;

    const markLoaded = () => {
      loaded += 1;
      if (loaded >= 4) setLoading(false);
    };

    const unsubscribers = [
      supplierService.subscribe((data) => {
        setSuppliers(data);
        markLoaded();
      }),
      inventoryService.subscribe((data) => {
        setInventory(data);
        markLoaded();
      }),
      purchaseService.subscribe((data) => {
        setPurchases(data);
        markLoaded();
      }),
      inventoryService.subscribeMovements((data) => {
        setMovements(data);
        markLoaded();
      }),
    ];

    return () => {
      unsubscribers.forEach((unsubscribe) => unsubscribe());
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

  const lowStockItems = useMemo(
    () =>
      activeInventory.filter(
        (item) => item.currentStock <= item.minimumStock
      ),
    [activeInventory]
  );

  const purchaseSubtotal = useMemo(() => {
    return purchaseItems.reduce((sum, item) => {
      const quantity = Number(item.quantity);
      const price = Number(item.unitPrice);

      if (
        !Number.isFinite(quantity) ||
        !Number.isFinite(price) ||
        quantity <= 0 ||
        price < 0
      ) {
        return sum;
      }

      return sum + quantity * price;
    }, 0);
  }, [purchaseItems]);

  const purchaseTotal = Math.max(
    0,
    purchaseSubtotal - Number(purchaseDiscount || 0)
  );

  const filteredSuppliers = suppliers.filter((supplier) => {
    const term = search.toLowerCase();

    return (
      supplier.name.toLowerCase().includes(term) ||
      supplier.phone.toLowerCase().includes(term) ||
      supplier.contactPerson.toLowerCase().includes(term)
    );
  });

  const filteredInventory = inventory.filter((item) => {
    const term = search.toLowerCase();

    return (
      item.name.toLowerCase().includes(term) ||
      item.category.toLowerCase().includes(term) ||
      item.supplierName.toLowerCase().includes(term)
    );
  });

  const filteredPurchases = purchases.filter((purchase) => {
    const term = search.toLowerCase();

    return (
      purchase.supplierName.toLowerCase().includes(term) ||
      purchase.invoiceNumber.toLowerCase().includes(term)
    );
  });

  const clearMessages = () => {
    setError("");
    setSuccess("");
  };

  const handleSupplierSubmit = async (
    event: FormEvent<HTMLFormElement>
  ) => {
    event.preventDefault();
    clearMessages();
    setSaving(true);

    try {
      if (editingSupplier) {
        await supplierService.updateSupplier(
          editingSupplier.id,
          supplierForm
        );
        setSuccess("Supplier updated successfully.");
      } else {
        await supplierService.addSupplier(supplierForm);
        setSuccess("Supplier added successfully.");
      }

      setSupplierForm(emptySupplier);
      setEditingSupplier(null);
      setShowSupplierForm(false);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to save supplier."
      );
    } finally {
      setSaving(false);
    }
  };

  const startSupplierEdit = (supplier: Supplier) => {
    clearMessages();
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
    setShowSupplierForm(true);
  };

  const toggleSupplier = async (supplier: Supplier) => {
    clearMessages();

    try {
      await supplierService.setSupplierActive(
        supplier.id,
        !supplier.active
      );
      setSuccess(
        supplier.active
          ? "Supplier deactivated."
          : "Supplier activated."
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to update supplier."
      );
    }
  };

  const handleInventorySubmit = async (
    event: FormEvent<HTMLFormElement>
  ) => {
    event.preventDefault();
    clearMessages();
    setSaving(true);

    try {
      const selectedSupplier = suppliers.find(
        (supplier) => supplier.id === inventoryForm.supplierId
      );

      const data: InventoryFormData = {
        ...inventoryForm,
        name: inventoryForm.name.trim(),
        supplierName: selectedSupplier?.name || "",
      };

      if (editingInventory) {
        // Stock changes must use the adjustment workflow.
        await inventoryService.updateInventoryItem(
          editingInventory.id,
          {
            name: data.name,
            category: data.category,
            unit: data.unit,
            minimumStock: data.minimumStock,
            purchasePrice: data.purchasePrice,
            supplierId: data.supplierId,
            supplierName: data.supplierName,
            active: data.active,
          }
        );

        setSuccess("Inventory item updated.");
      } else {
        await inventoryService.addInventoryItem(data);
        setSuccess("Inventory item added.");
      }

      setInventoryForm(emptyInventory);
      setEditingInventory(null);
      setShowInventoryForm(false);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to save inventory item."
      );
    } finally {
      setSaving(false);
    }
  };

  const startInventoryEdit = (item: InventoryItem) => {
    clearMessages();
    setEditingInventory(item);
    setInventoryForm({
      name: item.name,
      category: item.category,
      unit: item.unit,
      currentStock: item.currentStock,
      minimumStock: item.minimumStock,
      purchasePrice: item.purchasePrice,
      supplierId: item.supplierId,
      supplierName: item.supplierName,
      active: item.active,
    });
    setShowInventoryForm(true);
  };

  const toggleInventory = async (item: InventoryItem) => {
    clearMessages();

    try {
      await inventoryService.setInventoryActive(
        item.id,
        !item.active
      );
      setSuccess(
        item.active ? "Inventory item deactivated." : "Inventory item activated."
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to update inventory item."
      );
    }
  };

  const submitAdjustment = async (
    event: FormEvent<HTMLFormElement>
  ) => {
    event.preventDefault();

    if (!adjustmentItem) return;

    clearMessages();

    const quantity = Number(adjustmentQuantity);

    if (!Number.isFinite(quantity) || quantity === 0) {
      setError("Enter a positive or negative adjustment quantity.");
      return;
    }

    setSaving(true);

    try {
      await inventoryService.adjustStock(
        adjustmentItem.id,
        quantity,
        adjustmentNotes
      );

      setSuccess("Stock adjustment saved.");
      setAdjustmentItem(null);
      setAdjustmentQuantity("");
      setAdjustmentNotes("");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to adjust stock."
      );
    } finally {
      setSaving(false);
    }
  };

  const updatePurchaseItem = (
    index: number,
    field: "inventoryItemId" | "quantity" | "unitPrice",
    value: string
  ) => {
    setPurchaseItems((current) =>
      current.map((item, itemIndex) => {
        if (itemIndex !== index) return item;

        if (field === "inventoryItemId") {
          const selected = inventory.find(
            (inventoryItem) => inventoryItem.id === value
          );

          return {
            ...item,
            inventoryItemId: value,
            unitPrice: selected
              ? String(selected.purchasePrice)
              : item.unitPrice,
          };
        }

        return {
          ...item,
          [field]: value,
        };
      })
    );
  };

  const addPurchaseRow = () => {
    setPurchaseItems((current) => [
      ...current,
      {
        inventoryItemId: "",
        quantity: "1",
        unitPrice: "0",
      },
    ]);
  };

  const removePurchaseRow = (index: number) => {
    setPurchaseItems((current) =>
      current.length === 1
        ? current
        : current.filter((_, itemIndex) => itemIndex !== index)
    );
  };

  const resetPurchaseForm = () => {
    setPurchaseSupplierId("");
    setInvoiceNumber("");
    setPurchaseDate(new Date().toISOString().slice(0, 10));
    setPurchaseDiscount("0");
    setPurchaseAmountPaid("");
    setPurchaseNotes("");
    setPurchaseItems([
      {
        inventoryItemId: "",
        quantity: "1",
        unitPrice: "0",
      },
    ]);
  };

  const handlePurchaseSubmit = async (
    event: FormEvent<HTMLFormElement>
  ) => {
    event.preventDefault();
    clearMessages();

    const selectedItems = purchaseItems.map((item) => ({
      inventoryItemId: item.inventoryItemId,
      quantity: Number(item.quantity),
      unitPrice: Number(item.unitPrice),
    }));

    const data: CreatePurchaseData = {
      supplierId: purchaseSupplierId,
      invoiceNumber,
      items: selectedItems,
      discount: Number(purchaseDiscount),
      amountPaid: Number(purchaseAmountPaid || 0),
      purchaseDate,
      notes: purchaseNotes,
    };

    setSaving(true);

    try {
      await purchaseService.createPurchase(data);
      setSuccess("Purchase recorded and inventory stock updated.");
      resetPurchaseForm();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to record purchase."
      );
    } finally {
      setSaving(false);
    }
  };

  const handlePayment = async (purchase: Purchase) => {
    clearMessages();

    const amount = Number(paymentInputs[purchase.id]);

    if (!Number.isFinite(amount) || amount <= 0) {
      setError("Enter a valid payment amount.");
      return;
    }

    setSaving(true);

    try {
      await purchaseService.recordPayment(purchase.id, amount);

      setSuccess("Purchase payment recorded.");
      setPaymentInputs((current) => ({
        ...current,
        [purchase.id]: "",
      }));
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to record payment."
      );
    } finally {
      setSaving(false);
    }
  };

  const outstandingAmount = purchases.reduce(
    (sum, purchase) => sum + (purchase.total - purchase.amountPaid),
    0
  );

  const totalPurchaseValue = purchases.reduce(
    (sum, purchase) => sum + purchase.total,
    0
  );

  const tabButton = (
    tab: Tab,
    label: string,
    Icon: typeof Truck
  ) => (
    <button
      type="button"
      onClick={() => {
        setActiveTab(tab);
        setSearch("");
        clearMessages();
      }}
      className={`flex items-center gap-2 rounded-xl px-4 py-3 font-semibold transition ${
        activeTab === tab
          ? "bg-red-700 text-white"
          : "border border-red-900/50 bg-zinc-900 text-gray-300 hover:bg-zinc-800"
      }`}
    >
      <Icon size={18} />
      {label}
    </button>
  );

  return (
    <AdminLayout title="Supplier & Purchase Management">
      <div className="space-y-6">

        {/* SUMMARY CARDS */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <div className="rounded-2xl border border-red-900/50 bg-zinc-900 p-5">
            <div className="flex items-center justify-between">
              <p className="text-sm text-gray-400">Active Suppliers</p>
              <Truck className="text-amber-400" />
            </div>
            <p className="mt-3 text-3xl font-bold">
              {activeSuppliers.length}
            </p>
          </div>

          <div className="rounded-2xl border border-red-900/50 bg-zinc-900 p-5">
            <div className="flex items-center justify-between">
              <p className="text-sm text-gray-400">Inventory Items</p>
              <Package className="text-amber-400" />
            </div>
            <p className="mt-3 text-3xl font-bold">
              {activeInventory.length}
            </p>
          </div>

          <div className="rounded-2xl border border-red-900/50 bg-zinc-900 p-5">
            <div className="flex items-center justify-between">
              <p className="text-sm text-gray-400">Low Stock Items</p>
              <AlertTriangle className="text-amber-400" />
            </div>
            <p className="mt-3 text-3xl font-bold">
              {lowStockItems.length}
            </p>
          </div>

          <div className="rounded-2xl border border-red-900/50 bg-zinc-900 p-5">
            <div className="flex items-center justify-between">
              <p className="text-sm text-gray-400">Outstanding Purchases</p>
              <Wallet className="text-amber-400" />
            </div>
            <p className="mt-3 text-2xl font-bold">
              {money(outstandingAmount)}
            </p>
          </div>
        </div>

        {/* ALERTS */}
        {error && (
          <div className="rounded-xl border border-red-500/40 bg-red-950/50 p-4 text-red-200">
            {error}
          </div>
        )}

        {success && (
          <div className="flex items-center gap-2 rounded-xl border border-green-700/40 bg-green-950/30 p-4 text-green-300">
            <CheckCircle2 size={18} />
            {success}
          </div>
        )}

        {/* TABS */}
        <div className="flex flex-wrap gap-3">
          {tabButton("suppliers", "Suppliers", Truck)}
          {tabButton("inventory", "Inventory", Package)}
          {tabButton("purchases", "Purchases", ShoppingCart)}
        </div>

        {loading ? (
          <div className="rounded-2xl border border-red-900/50 bg-zinc-900 p-10 text-center text-gray-400">
            Loading purchase management data...
          </div>
        ) : (
          <>
            {/* SUPPLIERS */}
            {activeTab === "suppliers" && (
              <section className="space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="text-xl font-bold">Supplier Directory</h3>
                    <p className="text-sm text-gray-400">
                      Manage your ingredient and goods suppliers.
                    </p>
                  </div>

                  <button
                    type="button"
                    className={buttonClass}
                    onClick={() => {
                      clearMessages();
                      setEditingSupplier(null);
                      setSupplierForm(emptySupplier);
                      setShowSupplierForm(true);
                    }}
                  >
                    <Plus size={18} />
                    Add Supplier
                  </button>
                </div>

                {showSupplierForm && (
                  <form
                    onSubmit={handleSupplierSubmit}
                    className="space-y-4 rounded-2xl border border-red-900/50 bg-zinc-900 p-5"
                  >
                    <div className="flex items-center justify-between">
                      <h4 className="text-lg font-bold">
                        {editingSupplier ? "Edit Supplier" : "New Supplier"}
                      </h4>
                      <button
                        type="button"
                        onClick={() => setShowSupplierForm(false)}
                        className="text-gray-400 hover:text-white"
                      >
                        <X />
                      </button>
                    </div>

                    <div className="grid gap-4 md:grid-cols-2">
                      <label>
                        <span className={labelClass}>Supplier Name *</span>
                        <input
                          required
                          className={inputClass}
                          value={supplierForm.name}
                          onChange={(e) =>
                            setSupplierForm({
                              ...supplierForm,
                              name: e.target.value,
                            })
                          }
                        />
                      </label>

                      <label>
                        <span className={labelClass}>Contact Person</span>
                        <input
                          className={inputClass}
                          value={supplierForm.contactPerson}
                          onChange={(e) =>
                            setSupplierForm({
                              ...supplierForm,
                              contactPerson: e.target.value,
                            })
                          }
                        />
                      </label>

                      <label>
                        <span className={labelClass}>Phone Number *</span>
                        <input
                          required
                          className={inputClass}
                          value={supplierForm.phone}
                          onChange={(e) =>
                            setSupplierForm({
                              ...supplierForm,
                              phone: e.target.value,
                            })
                          }
                        />
                      </label>

                      <label>
                        <span className={labelClass}>Email</span>
                        <input
                          type="email"
                          className={inputClass}
                          value={supplierForm.email}
                          onChange={(e) =>
                            setSupplierForm({
                              ...supplierForm,
                              email: e.target.value,
                            })
                          }
                        />
                      </label>

                      <label className="md:col-span-2">
                        <span className={labelClass}>Address</span>
                        <textarea
                          rows={2}
                          className={inputClass}
                          value={supplierForm.address}
                          onChange={(e) =>
                            setSupplierForm({
                              ...supplierForm,
                              address: e.target.value,
                            })
                          }
                        />
                      </label>

                      <label className="md:col-span-2">
                        <span className={labelClass}>Notes</span>
                        <textarea
                          rows={2}
                          className={inputClass}
                          value={supplierForm.notes}
                          onChange={(e) =>
                            setSupplierForm({
                              ...supplierForm,
                              notes: e.target.value,
                            })
                          }
                        />
                      </label>

                      <label className="flex items-center gap-3 text-gray-300">
                        <input
                          type="checkbox"
                          checked={supplierForm.active}
                          onChange={(e) =>
                            setSupplierForm({
                              ...supplierForm,
                              active: e.target.checked,
                            })
                          }
                        />
                        Active supplier
                      </label>
                    </div>

                    <button
                      disabled={saving}
                      className={buttonClass}
                      type="submit"
                    >
                      <Save size={17} />
                      {saving ? "Saving..." : "Save Supplier"}
                    </button>
                  </form>
                )}

                <input
                  className={inputClass}
                  placeholder="Search suppliers by name, phone or contact person..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />

                <div className="overflow-x-auto rounded-2xl border border-red-900/50 bg-zinc-900">
                  <table className="w-full min-w-[700px] text-left">
                    <thead className="bg-red-950/50 text-sm text-gray-300">
                      <tr>
                        <th className="p-4">Supplier</th>
                        <th className="p-4">Contact</th>
                        <th className="p-4">Phone</th>
                        <th className="p-4">Status</th>
                        <th className="p-4">Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredSuppliers.map((supplier) => (
                        <tr
                          key={supplier.id}
                          className="border-t border-red-950/60"
                        >
                          <td className="p-4">
                            <p className="font-semibold">{supplier.name}</p>
                            <p className="text-xs text-gray-500">
                              {supplier.email}
                            </p>
                          </td>
                          <td className="p-4 text-gray-300">
                            {supplier.contactPerson || "—"}
                          </td>
                          <td className="p-4 text-gray-300">
                            {supplier.phone}
                          </td>
                          <td className="p-4">
                            <span
                              className={
                                supplier.active
                                  ? "text-green-400"
                                  : "text-gray-500"
                              }
                            >
                              {supplier.active ? "Active" : "Inactive"}
                            </span>
                          </td>
                          <td className="p-4">
                            <div className="flex gap-2">
                              <button
                                type="button"
                                className={secondaryButtonClass}
                                onClick={() => startSupplierEdit(supplier)}
                              >
                                Edit
                              </button>
                              <button
                                type="button"
                                className={secondaryButtonClass}
                                onClick={() => toggleSupplier(supplier)}
                              >
                                {supplier.active ? "Deactivate" : "Activate"}
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}

                      {filteredSuppliers.length === 0 && (
                        <tr>
                          <td
                            colSpan={5}
                            className="p-8 text-center text-gray-500"
                          >
                            No suppliers found.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </section>
            )}

            {/* INVENTORY */}
            {activeTab === "inventory" && (
              <section className="space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="text-xl font-bold">Inventory</h3>
                    <p className="text-sm text-gray-400">
                      Monitor ingredients, stock levels and reorder points.
                    </p>
                  </div>

                  <button
                    type="button"
                    className={buttonClass}
                    onClick={() => {
                      clearMessages();
                      setEditingInventory(null);
                      setInventoryForm(emptyInventory);
                      setShowInventoryForm(true);
                    }}
                  >
                    <Plus size={18} />
                    Add Inventory Item
                  </button>
                </div>

                {lowStockItems.length > 0 && (
                  <div className="rounded-xl border border-amber-600/40 bg-amber-950/30 p-4">
                    <div className="flex items-center gap-2 font-semibold text-amber-300">
                      <AlertTriangle size={18} />
                      Low Stock Alert
                    </div>
                    <p className="mt-1 text-sm text-amber-100/80">
                      {lowStockItems.length} item(s) are at or below their
                      minimum stock level.
                    </p>
                    <p className="mt-2 text-sm text-amber-200">
                      {lowStockItems.map((item) => item.name).join(", ")}
                    </p>
                  </div>
                )}

                {showInventoryForm && (
                  <form
                    onSubmit={handleInventorySubmit}
                    className="space-y-4 rounded-2xl border border-red-900/50 bg-zinc-900 p-5"
                  >
                    <div className="flex items-center justify-between">
                      <h4 className="text-lg font-bold">
                        {editingInventory ? "Edit Inventory Item" : "New Inventory Item"}
                      </h4>
                      <button
                        type="button"
                        onClick={() => setShowInventoryForm(false)}
                        className="text-gray-400 hover:text-white"
                      >
                        <X />
                      </button>
                    </div>

                    <div className="grid gap-4 md:grid-cols-2">
                      <label>
                        <span className={labelClass}>Item Name *</span>
                        <input
                          required
                          className={inputClass}
                          value={inventoryForm.name}
                          onChange={(e) =>
                            setInventoryForm({
                              ...inventoryForm,
                              name: e.target.value,
                            })
                          }
                        />
                      </label>

                      <label>
                        <span className={labelClass}>Category</span>
                        <input
                          className={inputClass}
                          placeholder="Vegetables, Meat, Spices..."
                          value={inventoryForm.category}
                          onChange={(e) =>
                            setInventoryForm({
                              ...inventoryForm,
                              category: e.target.value,
                            })
                          }
                        />
                      </label>

                      <label>
                        <span className={labelClass}>Unit *</span>
                        <select
                          className={inputClass}
                          value={inventoryForm.unit}
                          onChange={(e) =>
                            setInventoryForm({
                              ...inventoryForm,
                              unit: e.target.value,
                            })
                          }
                        >
                          {["kg", "g", "litre", "ml", "piece", "packet", "box", "dozen"].map(
                            (unit) => (
                              <option key={unit} value={unit}>
                                {unit}
                              </option>
                            )
                          )}
                        </select>
                      </label>

                      {!editingInventory && (
                        <label>
                          <span className={labelClass}>Opening Stock</span>
                          <input
                            type="number"
                            min="0"
                            step="0.001"
                            className={inputClass}
                            value={inventoryForm.currentStock}
                            onChange={(e) =>
                              setInventoryForm({
                                ...inventoryForm,
                                currentStock: Number(e.target.value),
                              })
                            }
                          />
                        </label>
                      )}

                      <label>
                        <span className={labelClass}>Minimum Stock Alert</span>
                        <input
                          type="number"
                          min="0"
                          step="0.001"
                          className={inputClass}
                          value={inventoryForm.minimumStock}
                          onChange={(e) =>
                            setInventoryForm({
                              ...inventoryForm,
                              minimumStock: Number(e.target.value),
                            })
                          }
                        />
                      </label>

                      <label>
                        <span className={labelClass}>Purchase Price (₹)</span>
                        <input
                          type="number"
                          min="0"
                          step="0.01"
                          className={inputClass}
                          value={inventoryForm.purchasePrice}
                          onChange={(e) =>
                            setInventoryForm({
                              ...inventoryForm,
                              purchasePrice: Number(e.target.value),
                            })
                          }
                        />
                      </label>

                      <label>
                        <span className={labelClass}>Preferred Supplier</span>
                        <select
                          className={inputClass}
                          value={inventoryForm.supplierId}
                          onChange={(e) => {
                            const selected = suppliers.find(
                              (supplier) => supplier.id === e.target.value
                            );

                            setInventoryForm({
                              ...inventoryForm,
                              supplierId: e.target.value,
                              supplierName: selected?.name || "",
                            });
                          }}
                        >
                          <option value="">No supplier selected</option>
                          {activeSuppliers.map((supplier) => (
                            <option key={supplier.id} value={supplier.id}>
                              {supplier.name}
                            </option>
                          ))}
                        </select>
                      </label>

                      <label className="flex items-center gap-3 text-gray-300">
                        <input
                          type="checkbox"
                          checked={inventoryForm.active}
                          onChange={(e) =>
                            setInventoryForm({
                              ...inventoryForm,
                              active: e.target.checked,
                            })
                          }
                        />
                        Active inventory item
                      </label>
                    </div>

                    {editingInventory && (
                      <p className="text-sm text-amber-300">
                        Current stock: {editingInventory.currentStock}{" "}
                        {editingInventory.unit}. Use Adjust Stock to change
                        the quantity.
                      </p>
                    )}

                    <button
                      disabled={saving}
                      className={buttonClass}
                      type="submit"
                    >
                      <Save size={17} />
                      {saving ? "Saving..." : "Save Inventory Item"}
                    </button>
                  </form>
                )}

                {adjustmentItem && (
                  <form
                    onSubmit={submitAdjustment}
                    className="space-y-4 rounded-2xl border border-amber-700/50 bg-zinc-900 p-5"
                  >
                    <div className="flex items-center justify-between">
                      <h4 className="font-bold">
                        Adjust Stock: {adjustmentItem.name}
                      </h4>
                      <button
                        type="button"
                        onClick={() => setAdjustmentItem(null)}
                        className="text-gray-400"
                      >
                        <X />
                      </button>
                    </div>

                    <p className="text-sm text-gray-400">
                      Current stock: {adjustmentItem.currentStock}{" "}
                      {adjustmentItem.unit}. Use a positive number to add
                      stock or a negative number to reduce it.
                    </p>

                    <input
                      required
                      type="number"
                      step="0.001"
                      className={inputClass}
                      placeholder="Example: 5 or -2"
                      value={adjustmentQuantity}
                      onChange={(e) =>
                        setAdjustmentQuantity(e.target.value)
                      }
                    />

                    <textarea
                      className={inputClass}
                      rows={2}
                      placeholder="Reason for adjustment"
                      value={adjustmentNotes}
                      onChange={(e) =>
                        setAdjustmentNotes(e.target.value)
                      }
                    />

                    <button
                      disabled={saving}
                      type="submit"
                      className={buttonClass}
                    >
                      Save Adjustment
                    </button>
                  </form>
                )}

                <input
                  className={inputClass}
                  placeholder="Search inventory by name, category or supplier..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />

                <div className="overflow-x-auto rounded-2xl border border-red-900/50 bg-zinc-900">
                  <table className="w-full min-w-[850px] text-left">
                    <thead className="bg-red-950/50 text-sm text-gray-300">
                      <tr>
                        <th className="p-4">Item</th>
                        <th className="p-4">Stock</th>
                        <th className="p-4">Minimum</th>
                        <th className="p-4">Purchase Price</th>
                        <th className="p-4">Supplier</th>
                        <th className="p-4">Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredInventory.map((item) => {
                        const low =
                          item.active &&
                          item.currentStock <= item.minimumStock;

                        return (
                          <tr
                            key={item.id}
                            className="border-t border-red-950/60"
                          >
                            <td className="p-4">
                              <p className="font-semibold">{item.name}</p>
                              <p className="text-xs text-gray-500">
                                {item.category || "Uncategorized"}
                              </p>
                            </td>
                            <td className="p-4">
                              <span
                                className={
                                  low
                                    ? "font-bold text-amber-400"
                                    : "text-gray-200"
                                }
                              >
                                {item.currentStock} {item.unit}
                              </span>
                              {low && (
                                <p className="text-xs text-amber-400">
                                  Low stock
                                </p>
                              )}
                            </td>
                            <td className="p-4 text-gray-300">
                              {item.minimumStock} {item.unit}
                            </td>
                            <td className="p-4 text-gray-300">
                              {money(item.purchasePrice)}
                            </td>
                            <td className="p-4 text-gray-300">
                              {item.supplierName || "—"}
                            </td>
                            <td className="p-4">
                              <div className="flex flex-wrap gap-2">
                                <button
                                  type="button"
                                  className={secondaryButtonClass}
                                  onClick={() => startInventoryEdit(item)}
                                >
                                  Edit
                                </button>
                                <button
                                  type="button"
                                  className={secondaryButtonClass}
                                  onClick={() => {
                                    setAdjustmentItem(item);
                                    setAdjustmentQuantity("");
                                    setAdjustmentNotes("");
                                    clearMessages();
                                  }}
                                >
                                  Adjust Stock
                                </button>
                                <button
                                  type="button"
                                  className={secondaryButtonClass}
                                  onClick={() => toggleInventory(item)}
                                >
                                  {item.active ? "Deactivate" : "Activate"}
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}

                      {filteredInventory.length === 0 && (
                        <tr>
                          <td
                            colSpan={6}
                            className="p-8 text-center text-gray-500"
                          >
                            No inventory items found.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>

                <div className="rounded-2xl border border-red-900/50 bg-zinc-900 p-5">
                  <h4 className="mb-3 flex items-center gap-2 font-bold">
                    <ClipboardList size={18} />
                    Recent Stock Movements
                  </h4>

                  <div className="space-y-3">
                    {movements.slice(0, 8).map((movement) => (
                      <div
                        key={movement.id}
                        className="flex flex-wrap items-center justify-between gap-2 border-b border-red-950/50 pb-3 last:border-0"
                      >
                        <div>
                          <p className="font-medium">{movement.itemName}</p>
                          <p className="text-xs text-gray-500">
                            {movement.type} ·{" "}
                            {new Date(movement.createdAt).toLocaleString()}
                          </p>
                        </div>
                        <div className="text-right">
                          <p
                            className={
                              movement.quantity >= 0
                                ? "font-semibold text-green-400"
                                : "font-semibold text-red-400"
                            }
                          >
                            {movement.quantity > 0 ? "+" : ""}
                            {movement.quantity}
                          </p>
                          <p className="text-xs text-gray-500">
                            {movement.previousStock} → {movement.newStock}
                          </p>
                        </div>
                      </div>
                    ))}

                    {movements.length === 0 && (
                      <p className="text-sm text-gray-500">
                        No stock movements recorded yet.
                      </p>
                    )}
                  </div>
                </div>
              </section>
            )}

            {/* PURCHASES */}
            {activeTab === "purchases" && (
              <section className="space-y-5">
                <div>
                  <h3 className="text-xl font-bold">Purchase Management</h3>
                  <p className="text-sm text-gray-400">
                    Record supplier invoices and track payments.
                  </p>
                </div>

                <form
                  onSubmit={handlePurchaseSubmit}
                  className="space-y-5 rounded-2xl border border-red-900/50 bg-zinc-900 p-5"
                >
                  <h4 className="text-lg font-bold">Record New Purchase</h4>

                  <div className="grid gap-4 md:grid-cols-2">
                    <label>
                      <span className={labelClass}>Supplier *</span>
                      <select
                        required
                        className={inputClass}
                        value={purchaseSupplierId}
                        onChange={(e) =>
                          setPurchaseSupplierId(e.target.value)
                        }
                      >
                        <option value="">Select supplier</option>
                        {activeSuppliers.map((supplier) => (
                          <option key={supplier.id} value={supplier.id}>
                            {supplier.name}
                          </option>
                        ))}
                      </select>
                    </label>

                    <label>
                      <span className={labelClass}>Invoice Number</span>
                      <input
                        className={inputClass}
                        value={invoiceNumber}
                        onChange={(e) => setInvoiceNumber(e.target.value)}
                        placeholder="Supplier invoice number"
                      />
                    </label>

                    <label>
                      <span className={labelClass}>Purchase Date *</span>
                      <input
                        required
                        type="date"
                        className={inputClass}
                        value={purchaseDate}
                        onChange={(e) => setPurchaseDate(e.target.value)}
                      />
                    </label>

                    <label>
                      <span className={labelClass}>Discount (₹)</span>
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        className={inputClass}
                        value={purchaseDiscount}
                        onChange={(e) =>
                          setPurchaseDiscount(e.target.value)
                        }
                      />
                    </label>
                  </div>

                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h5 className="font-semibold">Purchased Items</h5>
                      <button
                        type="button"
                        onClick={addPurchaseRow}
                        className={secondaryButtonClass}
                      >
                        <Plus size={16} />
                        Add Item
                      </button>
                    </div>

                    {purchaseItems.map((item, index) => (
                      <div
                        key={index}
                        className="grid gap-3 rounded-xl border border-red-950/70 bg-zinc-950/60 p-3 md:grid-cols-[2fr_1fr_1fr_auto]"
                      >
                        <label>
                          <span className={labelClass}>Inventory Item</span>
                          <select
                            required
                            className={inputClass}
                            value={item.inventoryItemId}
                            onChange={(e) =>
                              updatePurchaseItem(
                                index,
                                "inventoryItemId",
                                e.target.value
                              )
                            }
                          >
                            <option value="">Select item</option>
                            {activeInventory.map((inventoryItem) => (
                              <option
                                key={inventoryItem.id}
                                value={inventoryItem.id}
                              >
                                {inventoryItem.name} ({inventoryItem.unit})
                              </option>
                            ))}
                          </select>
                        </label>

                        <label>
                          <span className={labelClass}>Quantity</span>
                          <input
                            required
                            type="number"
                            min="0.001"
                            step="0.001"
                            className={inputClass}
                            value={item.quantity}
                            onChange={(e) =>
                              updatePurchaseItem(
                                index,
                                "quantity",
                                e.target.value
                              )
                            }
                          />
                        </label>

                        <label>
                          <span className={labelClass}>Unit Price (₹)</span>
                          <input
                            required
                            type="number"
                            min="0"
                            step="0.01"
                            className={inputClass}
                            value={item.unitPrice}
                            onChange={(e) =>
                              updatePurchaseItem(
                                index,
                                "unitPrice",
                                e.target.value
                              )
                            }
                          />
                        </label>

                        <div className="flex items-end">
                          <button
                            type="button"
                            disabled={purchaseItems.length === 1}
                            onClick={() => removePurchaseRow(index)}
                            className="rounded-xl border border-red-900/60 p-3 text-red-300 hover:bg-red-950 disabled:opacity-30"
                            aria-label="Remove purchase item"
                          >
                            <X size={18} />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="grid gap-4 md:grid-cols-2">
                    <label>
                      <span className={labelClass}>Amount Paid (₹)</span>
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        className={inputClass}
                        value={purchaseAmountPaid}
                        onChange={(e) =>
                          setPurchaseAmountPaid(e.target.value)
                        }
                        placeholder="0 for unpaid"
                      />
                    </label>

                    <label>
                      <span className={labelClass}>Notes</span>
                      <input
                        className={inputClass}
                        value={purchaseNotes}
                        onChange={(e) => setPurchaseNotes(e.target.value)}
                        placeholder="Optional notes"
                      />
                    </label>
                  </div>

                  <div className="rounded-xl border border-red-900/50 bg-red-950/20 p-4">
                    <div className="flex justify-between py-1 text-gray-300">
                      <span>Subtotal</span>
                      <span>{money(purchaseSubtotal)}</span>
                    </div>
                    <div className="flex justify-between py-1 text-gray-300">
                      <span>Discount</span>
                      <span>{money(Number(purchaseDiscount || 0))}</span>
                    </div>
                    <div className="mt-2 flex justify-between border-t border-red-900/50 pt-3 text-lg font-bold">
                      <span>Purchase Total</span>
                      <span className="text-amber-300">
                        {money(purchaseTotal)}
                      </span>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={saving || activeInventory.length === 0}
                    className={buttonClass}
                  >
                    <Save size={18} />
                    {saving ? "Recording..." : "Record Purchase & Update Stock"}
                  </button>

                  {activeInventory.length === 0 && (
                    <p className="text-sm text-amber-300">
                      Add an active inventory item before recording a purchase.
                    </p>
                  )}
                </form>

                <input
                  className={inputClass}
                  placeholder="Search purchases by supplier or invoice number..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />

                <div className="overflow-x-auto rounded-2xl border border-red-900/50 bg-zinc-900">
                  <table className="w-full min-w-[950px] text-left">
                    <thead className="bg-red-950/50 text-sm text-gray-300">
                      <tr>
                        <th className="p-4">Date / Invoice</th>
                        <th className="p-4">Supplier</th>
                        <th className="p-4">Total</th>
                        <th className="p-4">Paid</th>
                        <th className="p-4">Balance</th>
                        <th className="p-4">Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredPurchases.map((purchase) => {
                        const balance =
                          purchase.total - purchase.amountPaid;

                        return (
                          <tr
                            key={purchase.id}
                            className="border-t border-red-950/60 align-top"
                          >
                            <td className="p-4">
                              <p className="font-semibold">
                                {purchase.purchaseDate}
                              </p>
                              <p className="text-xs text-gray-500">
                                {purchase.invoiceNumber || "No invoice number"}
                              </p>
                            </td>
                            <td className="p-4">{purchase.supplierName}</td>
                            <td className="p-4">{money(purchase.total)}</td>
                            <td className="p-4 text-green-400">
                              {money(purchase.amountPaid)}
                            </td>
                            <td className="p-4 text-amber-300">
                              {money(balance)}
                            </td>
                            <td className="p-4">
                              <span
                                className={
                                  purchase.paymentStatus === "Paid"
                                    ? "text-green-400"
                                    : purchase.paymentStatus === "Partial"
                                      ? "text-amber-400"
                                      : "text-red-400"
                                }
                              >
                                {purchase.paymentStatus}
                              </span>

                              {balance > 0 && (
                                <div className="mt-3 flex min-w-[190px] gap-2">
                                  <input
                                    type="number"
                                    min="0.01"
                                    step="0.01"
                                    max={balance}
                                    placeholder="Payment ₹"
                                    className="w-28 rounded-lg border border-red-900/60 bg-zinc-950 px-2 py-2 text-white"
                                    value={paymentInputs[purchase.id] || ""}
                                    onChange={(e) =>
                                      setPaymentInputs((current) => ({
                                        ...current,
                                        [purchase.id]: e.target.value,
                                      }))
                                    }
                                  />
                                  <button
                                    type="button"
                                    disabled={saving}
                                    onClick={() => handlePayment(purchase)}
                                    className="rounded-lg bg-red-700 px-3 py-2 text-xs font-semibold hover:bg-red-600"
                                  >
                                    Pay
                                  </button>
                                </div>
                              )}
                            </td>
                          </tr>
                        );
                      })}

                      {filteredPurchases.length === 0 && (
                        <tr>
                          <td
                            colSpan={6}
                            className="p-8 text-center text-gray-500"
                          >
                            No purchase records found.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>

                <div className="rounded-2xl border border-red-900/50 bg-zinc-900 p-5">
                  <p className="text-sm text-gray-400">
                    Total recorded purchase value
                  </p>
                  <p className="mt-1 text-2xl font-bold">
                    {money(totalPurchaseValue)}
                  </p>
                </div>
              </section>
            )}
          </>
        )}
      </div>
    </AdminLayout>
  );
}

export default PurchaseManagement;
