
import { useEffect, useMemo, useState } from "react";
import toast from "react-hot-toast";

import { inventoryService } from "../../services/inventoryService";
import { supplierService } from "../../services/supplierService";

import type {
  InventoryItem,
  Supplier,
  StockMovement,
} from "../../types/purchase";

type InventoryForm = {
  name: string;
  category: string;
  unit: string;
  currentStock: number;
  minimumStock: number;
  purchasePrice: number;
  supplierId: string;
  supplierName: string;
  active: boolean;
};

const emptyForm: InventoryForm = {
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

function InventoryManagement() {
  const [items, setItems] = useState<InventoryItem[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [movements, setMovements] = useState<StockMovement[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [search, setSearch] = useState("");
  const [lowStockOnly, setLowStockOnly] = useState(false);
  const [showInactive, setShowInactive] = useState(false);

  const [editingItem, setEditingItem] =
    useState<InventoryItem | null>(null);

  const [form, setForm] = useState<InventoryForm>({
    ...emptyForm,
  });

  const [adjustingItem, setAdjustingItem] =
    useState<InventoryItem | null>(null);

  const [adjustment, setAdjustment] = useState("");
  const [adjustmentNotes, setAdjustmentNotes] = useState("");

  useEffect(() => {
    const unsubscribeInventory = inventoryService.subscribe((data) => {
      setItems(data);
      setLoading(false);
    });

    const unsubscribeSuppliers = supplierService.subscribe((data) => {
      setSuppliers(data);
    });

    const unsubscribeMovements =
      inventoryService.subscribeMovements((data) => {
        setMovements(data);
      });

    return () => {
      unsubscribeInventory();
      unsubscribeSuppliers();
      unsubscribeMovements();
    };
  }, []);

  const lowStockItems = useMemo(
    () =>
      items.filter(
        (item) =>
          item.active &&
          item.currentStock <= item.minimumStock
      ),
    [items]
  );

  const filteredItems = useMemo(() => {
    const term = search.trim().toLowerCase();

    return items.filter((item) => {
      const matchesSearch =
        !term ||
        item.name.toLowerCase().includes(term) ||
        item.category.toLowerCase().includes(term) ||
        item.supplierName.toLowerCase().includes(term);

      const matchesLowStock =
        !lowStockOnly ||
        item.currentStock <= item.minimumStock;

      const matchesActive =
        showInactive || item.active;

      return (
        matchesSearch &&
        matchesLowStock &&
        matchesActive
      );
    });
  }, [items, search, lowStockOnly, showInactive]);

  const resetForm = () => {
    setEditingItem(null);
    setForm({ ...emptyForm });
  };

  const startEditing = (item: InventoryItem) => {
    setEditingItem(item);

    setForm({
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

    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const saveItem = async () => {
    if (saving) return;

    if (!form.name.trim()) {
      toast.error("Enter an inventory item name.");
      return;
    }

    if (!form.unit.trim()) {
      toast.error("Enter a unit.");
      return;
    }

    if (
      !Number.isFinite(form.minimumStock) ||
      form.minimumStock < 0 ||
      !Number.isFinite(form.purchasePrice) ||
      form.purchasePrice < 0
    ) {
      toast.error("Enter valid stock and price values.");
      return;
    }

    const selectedSupplier = suppliers.find(
      (supplier) => supplier.id === form.supplierId
    );

    if (form.supplierId && !selectedSupplier) {
      toast.error("Selected supplier was not found.");
      return;
    }

    if (selectedSupplier && !selectedSupplier.active) {
      toast.error("Select an active supplier.");
      return;
    }

    setSaving(true);

    try {
      const supplierName = selectedSupplier?.name || "";

      if (editingItem) {
        await inventoryService.updateInventoryItem(
          editingItem.id,
          {
            name: form.name.trim(),
            category: form.category.trim(),
            unit: form.unit.trim(),
            minimumStock: form.minimumStock,
            purchasePrice: form.purchasePrice,
            supplierId: form.supplierId,
            supplierName,
            active: form.active,
          }
        );

        toast.success("Inventory item updated.");
      } else {
        await inventoryService.addInventoryItem({
          name: form.name.trim(),
          category: form.category.trim(),
          unit: form.unit.trim(),
          currentStock: form.currentStock,
          minimumStock: form.minimumStock,
          purchasePrice: form.purchasePrice,
          supplierId: form.supplierId,
          supplierName,
          active: form.active,
        });

        toast.success("Inventory item added.");
      }

      resetForm();
    } catch (error) {
      console.error("Inventory save failed:", error);

      toast.error(
        error instanceof Error
          ? error.message
          : "Could not save inventory item."
      );
    } finally {
      setSaving(false);
    }
  };

  const saveAdjustment = async () => {
    if (!adjustingItem) return;

    const quantity = Number(adjustment);

    if (!Number.isFinite(quantity) || quantity === 0) {
      toast.error("Enter a non-zero adjustment quantity.");
      return;
    }

    if (adjustingItem.currentStock + quantity < 0) {
      toast.error("Stock cannot become negative.");
      return;
    }

    try {
      await inventoryService.adjustStock(
        adjustingItem.id,
        quantity,
        adjustmentNotes.trim()
      );

      toast.success("Stock adjusted successfully.");

      setAdjustingItem(null);
      setAdjustment("");
      setAdjustmentNotes("");
    } catch (error) {
      console.error("Stock adjustment failed:", error);

      toast.error(
        error instanceof Error
          ? error.message
          : "Could not adjust stock."
      );
    }
  };

  const toggleActive = async (item: InventoryItem) => {
    try {
      await inventoryService.setInventoryActive(
        item.id,
        !item.active
      );

      toast.success(
        item.active
          ? "Inventory item deactivated."
          : "Inventory item activated."
      );
    } catch (error) {
      console.error(error);
      toast.error("Could not update item status.");
    }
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
      <div className="text-center py-20 text-[#e7bd68]">
        Loading inventory...
      </div>
    );
  }

  return (
    <div className="space-y-8 text-[#fff3e5]">

      {/* HEADER */}

      <div className="flex flex-wrap justify-between items-center gap-4">
        <div>
          <p className="text-xs font-bold tracking-[0.2em] uppercase text-[#e7bd68] mb-2">
            Stock Control
          </p>

          <h1 className="text-3xl md:text-4xl font-black">
            Inventory Management
          </h1>

          <p className="text-[#c8aeb4] mt-2">
            Track ingredients, supplies and stock levels.
          </p>
        </div>

        <button
          type="button"
          onClick={resetForm}
          className={primaryButton}
        >
          + Add Inventory Item
        </button>
      </div>

      {/* SUMMARY */}

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className={panel}>
          <p className="text-sm text-[#c8aeb4]">Total Items</p>
          <p className="text-3xl font-black mt-2">
            {items.filter((item) => item.active).length}
          </p>
        </div>

        <div className={panel}>
          <p className="text-sm text-[#c8aeb4]">Low Stock Items</p>
          <p className="text-3xl font-black text-amber-300 mt-2">
            {lowStockItems.length}
          </p>
        </div>

        <div className={panel}>
          <p className="text-sm text-[#c8aeb4]">Inactive Items</p>
          <p className="text-3xl font-black text-red-300 mt-2">
            {items.filter((item) => !item.active).length}
          </p>
        </div>
      </div>

      {/* LOW STOCK ALERT */}

      {lowStockItems.length > 0 && (
        <section className="rounded-2xl border border-amber-500/40 bg-amber-500/10 p-5">
          <h2 className="text-lg font-bold text-amber-300">
            Low Stock Alert
          </h2>

          <p className="text-sm text-[#c8aeb4] mt-1">
            These items have reached or fallen below their minimum stock level.
          </p>

          <div className="flex flex-wrap gap-2 mt-4">
            {lowStockItems.map((item) => (
              <span
                key={item.id}
                className="rounded-lg border border-amber-500/30 bg-[#250910] px-3 py-2 text-sm"
              >
                {item.name}: {item.currentStock} {item.unit}
              </span>
            ))}
          </div>
        </section>
      )}

      {/* ITEM FORM */}

      <section className={panel}>
        <div className="mb-6">
          <p className="text-xs uppercase tracking-widest text-[#e7bd68] font-bold mb-2">
            Inventory Details
          </p>

          <h2 className="text-2xl font-bold">
            {editingItem ? "Edit Inventory Item" : "Add New Inventory Item"}
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">

          <div>
            <label className={labelClass}>Item Name *</label>
            <input
              value={form.name}
              onChange={(e) =>
                setForm({ ...form, name: e.target.value })
              }
              placeholder="Example: Basmati Rice"
              className={inputClass}
            />
          </div>

          <div>
            <label className={labelClass}>Category</label>
            <input
              value={form.category}
              onChange={(e) =>
                setForm({ ...form, category: e.target.value })
              }
              placeholder="Example: Grains"
              className={inputClass}
            />
          </div>

          <div>
            <label className={labelClass}>Unit *</label>
            <select
              value={form.unit}
              onChange={(e) =>
                setForm({ ...form, unit: e.target.value })
              }
              className={inputClass}
            >
              <option value="kg">Kilogram (kg)</option>
              <option value="g">Gram (g)</option>
              <option value="litre">Litre</option>
              <option value="ml">Millilitre (ml)</option>
              <option value="piece">Piece</option>
              <option value="packet">Packet</option>
              <option value="box">Box</option>
              <option value="bag">Bag</option>
              <option value="bottle">Bottle</option>
            </select>
          </div>

          <div>
            <label className={labelClass}>Supplier</label>
            <select
              value={form.supplierId}
              onChange={(e) => {
                const supplier = suppliers.find(
                  (item) => item.id === e.target.value
                );

                setForm({
                  ...form,
                  supplierId: supplier?.id || "",
                  supplierName: supplier?.name || "",
                });
              }}
              className={inputClass}
            >
              <option value="">No supplier selected</option>
              {suppliers
                .filter((supplier) => supplier.active)
                .map((supplier) => (
                  <option key={supplier.id} value={supplier.id}>
                    {supplier.name}
                  </option>
                ))}
            </select>
          </div>

          {!editingItem && (
            <div>
              <label className={labelClass}>Initial Stock</label>
              <input
                type="number"
                min="0"
                step="0.01"
                value={form.currentStock}
                onChange={(e) =>
                  setForm({
                    ...form,
                    currentStock: Number(e.target.value),
                  })
                }
                className={inputClass}
              />
            </div>
          )}

          <div>
            <label className={labelClass}>Minimum Stock Alert</label>
            <input
              type="number"
              min="0"
              step="0.01"
              value={form.minimumStock}
              onChange={(e) =>
                setForm({
                  ...form,
                  minimumStock: Number(e.target.value),
                })
              }
              className={inputClass}
            />
          </div>

          <div>
            <label className={labelClass}>Purchase Price (₹ per unit)</label>
            <input
              type="number"
              min="0"
              step="0.01"
              value={form.purchasePrice}
              onChange={(e) =>
                setForm({
                  ...form,
                  purchasePrice: Number(e.target.value),
                })
              }
              className={inputClass}
            />
          </div>

          <div className="flex items-center">
            <label className="flex items-center gap-3 rounded-xl border border-[#713044] bg-[#451421] p-4 w-full">
              <input
                type="checkbox"
                checked={form.active}
                onChange={(e) =>
                  setForm({ ...form, active: e.target.checked })
                }
                className="h-5 w-5 accent-green-500"
              />
              <span className="font-semibold">Active inventory item</span>
            </label>
          </div>
        </div>

        <div className="flex flex-wrap gap-3 mt-6">
          <button
            type="button"
            onClick={saveItem}
            disabled={saving}
            className={primaryButton}
          >
            {saving
              ? "Saving..."
              : editingItem
                ? "Update Item"
                : "Save Inventory Item"}
          </button>

          {(editingItem || form.name) && (
            <button
              type="button"
              onClick={resetForm}
              disabled={saving}
              className="px-5 py-3 rounded-xl border border-[#713044] bg-[#250910] hover:bg-[#451421] font-semibold"
            >
              Clear Form
            </button>
          )}
        </div>
      </section>

      {/* INVENTORY LIST */}

      <section className={panel}>
        <div className="flex flex-wrap justify-between items-center gap-4 mb-6">
          <div>
            <h2 className="text-2xl font-bold">Inventory List</h2>
            <p className="text-sm text-[#c8aeb4] mt-1">
              {filteredItems.length} item(s) displayed
            </p>
          </div>

          <div className="flex flex-wrap gap-4 text-sm">
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={lowStockOnly}
                onChange={(e) => setLowStockOnly(e.target.checked)}
                className="accent-amber-500"
              />
              Low stock only
            </label>

            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={showInactive}
                onChange={(e) => setShowInactive(e.target.checked)}
                className="accent-red-500"
              />
              Show inactive
            </label>
          </div>
        </div>

        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search item, category or supplier..."
          className={`${inputClass} mb-6`}
        />

        {filteredItems.length === 0 ? (
          <div className="text-center py-12 rounded-xl bg-[#451421] border border-[#713044]">
            <p className="font-semibold">No inventory items found.</p>
            <p className="text-sm text-[#c8aeb4] mt-2">
              Add an item or change your filters.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {filteredItems.map((item) => {
              const isLow =
                item.active &&
                item.currentStock <= item.minimumStock;

              return (
                <div
                  key={item.id}
                  className="rounded-xl border border-[#713044]/70 bg-[#451421] p-4 md:p-5"
                >
                  <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-5">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-3">
                        <h3 className="text-xl font-bold">
                          {item.name}
                        </h3>

                        <span
                          className={`text-xs px-3 py-1 rounded-full border ${
                            isLow
                              ? "bg-amber-500/10 text-amber-300 border-amber-500/30"
                              : "bg-green-500/10 text-green-300 border-green-500/30"
                          }`}
                        >
                          {isLow ? "Low Stock" : "Stock OK"}
                        </span>

                        {!item.active && (
                          <span className="text-xs px-3 py-1 rounded-full border border-red-500/30 bg-red-500/10 text-red-300">
                            Inactive
                          </span>
                        )}
                      </div>

                      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mt-4 text-sm">
                        <div>
                          <p className="text-[#c8aeb4]">Current Stock</p>
                          <p className="font-bold text-lg mt-1">
                            {item.currentStock} {item.unit}
                          </p>
                        </div>

                        <div>
                          <p className="text-[#c8aeb4]">Minimum Stock</p>
                          <p className="font-semibold mt-1">
                            {item.minimumStock} {item.unit}
                          </p>
                        </div>

                        <div>
                          <p className="text-[#c8aeb4]">Purchase Price</p>
                          <p className="font-semibold mt-1">
                            ₹{item.purchasePrice.toFixed(2)}
                          </p>
                        </div>

                        <div>
                          <p className="text-[#c8aeb4]">Supplier</p>
                          <p className="font-semibold mt-1">
                            {item.supplierName || "Not assigned"}
                          </p>
                        </div>
                      </div>

                      {item.category && (
                        <p className="text-xs text-[#c8aeb4] mt-3">
                          Category: {item.category}
                        </p>
                      )}
                    </div>

                    <div className="flex flex-wrap gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setAdjustingItem(item);
                          setAdjustment("");
                          setAdjustmentNotes("");
                        }}
                        disabled={!item.active}
                        className="px-4 py-3 rounded-lg bg-amber-700 hover:bg-amber-600 disabled:opacity-40 font-semibold"
                      >
                        Adjust Stock
                      </button>

                      <button
                        type="button"
                        onClick={() => startEditing(item)}
                        className="px-4 py-3 rounded-lg bg-blue-700 hover:bg-blue-600 font-semibold"
                      >
                        Edit
                      </button>

                      <button
                        type="button"
                        onClick={() => toggleActive(item)}
                        className={`px-4 py-3 rounded-lg font-semibold ${
                          item.active
                            ? "bg-red-800 hover:bg-red-700"
                            : "bg-green-700 hover:bg-green-600"
                        }`}
                      >
                        {item.active ? "Deactivate" : "Activate"}
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* STOCK MOVEMENT HISTORY */}

      <section className={panel}>
        <h2 className="text-2xl font-bold mb-2">
          Recent Stock Movements
        </h2>

        <p className="text-sm text-[#c8aeb4] mb-6">
          Latest inventory adjustments and purchase entries.
        </p>

        {movements.length === 0 ? (
          <p className="text-center py-8 text-[#c8aeb4]">
            No stock movements recorded yet.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[650px] text-sm">
              <thead>
                <tr className="text-left text-[#e7bd68] border-b border-[#713044]">
                  <th className="py-3 pr-4">Item</th>
                  <th className="py-3 pr-4">Type</th>
                  <th className="py-3 pr-4">Change</th>
                  <th className="py-3 pr-4">New Stock</th>
                  <th className="py-3 pr-4">Date</th>
                </tr>
              </thead>

              <tbody>
                {movements.slice(0, 15).map((movement) => (
                  <tr
                    key={movement.id}
                    className="border-b border-[#713044]/50"
                  >
                    <td className="py-3 pr-4 font-semibold">
                      {movement.itemName}
                    </td>
                    <td className="py-3 pr-4">
                      {movement.type}
                    </td>
                    <td
                      className={`py-3 pr-4 font-bold ${
                        movement.quantity >= 0
                          ? "text-green-400"
                          : "text-red-300"
                      }`}
                    >
                      {movement.quantity > 0 ? "+" : ""}
                      {movement.quantity}
                    </td>
                    <td className="py-3 pr-4">
                      {movement.newStock}
                    </td>
                    <td className="py-3 pr-4 text-[#c8aeb4]">
                      {new Date(movement.createdAt).toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* STOCK ADJUSTMENT DIALOG */}

      {adjustingItem && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="w-full max-w-lg rounded-2xl border border-[#713044] bg-[#35101a] p-6 shadow-2xl">
            <h2 className="text-2xl font-bold">
              Adjust Stock
            </h2>

            <p className="text-[#c8aeb4] mt-2">
              {adjustingItem.name} — Current stock:{" "}
              {adjustingItem.currentStock} {adjustingItem.unit}
            </p>

            <div className="mt-6">
              <label className={labelClass}>
                Quantity Change
              </label>

              <input
                type="number"
                step="0.01"
                value={adjustment}
                onChange={(e) => setAdjustment(e.target.value)}
                placeholder="Positive to add, negative to reduce"
                className={inputClass}
              />

              <p className="text-xs text-[#c8aeb4] mt-2">
                Example: 5 adds five units. -2 reduces stock by two units.
              </p>
            </div>

            <div className="mt-4">
              <label className={labelClass}>
                Reason / Notes
              </label>

              <textarea
                rows={3}
                value={adjustmentNotes}
                onChange={(e) => setAdjustmentNotes(e.target.value)}
                placeholder="Example: Damaged stock, physical stock correction..."
                className={`${inputClass} resize-y`}
              />
            </div>

            <div className="flex flex-wrap gap-3 mt-6">
              <button
                type="button"
                onClick={saveAdjustment}
                className={primaryButton}
              >
                Save Adjustment
              </button>

              <button
                type="button"
                onClick={() => setAdjustingItem(null)}
                className="px-5 py-3 rounded-xl border border-[#713044] bg-[#250910] hover:bg-[#451421] font-semibold"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default InventoryManagement;
