
import { useEffect, useMemo, useState } from "react";
import toast from "react-hot-toast";

import { supplierService } from "../../services/supplierService";
import type {
  Supplier,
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

const emptyForm: SupplierForm = {
  name: "",
  contactPerson: "",
  phone: "",
  email: "",
  address: "",
  notes: "",
  active: true,
};

function PurchaseManagement() {
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState("");
  const [showInactive, setShowInactive] = useState(false);
  const [editingSupplier, setEditingSupplier] =
    useState<Supplier | null>(null);
  const [form, setForm] = useState<SupplierForm>({
    ...emptyForm,
  });

  useEffect(() => {
    const unsubscribe = supplierService.subscribe((data) => {
      setSuppliers(data);
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  const filteredSuppliers = useMemo(() => {
    const term = search.trim().toLowerCase();

    return suppliers.filter((supplier) => {
      const matchesSearch =
        !term ||
        supplier.name.toLowerCase().includes(term) ||
        supplier.phone.toLowerCase().includes(term) ||
        supplier.contactPerson.toLowerCase().includes(term);

      const matchesStatus =
        showInactive || supplier.active;

      return matchesSearch && matchesStatus;
    });
  }, [suppliers, search, showInactive]);

  const activeCount = suppliers.filter(
    (supplier) => supplier.active
  ).length;

  const resetForm = () => {
    setEditingSupplier(null);
    setForm({ ...emptyForm });
  };

  const startEditing = (supplier: Supplier) => {
    setEditingSupplier(supplier);

    setForm({
      name: supplier.name,
      contactPerson: supplier.contactPerson,
      phone: supplier.phone,
      email: supplier.email,
      address: supplier.address,
      notes: supplier.notes,
      active: supplier.active,
    });

    window.scrollTo({
      top: 0,
      behavior: "smooth",
    });
  };

  const saveSupplier = async () => {
    if (saving) return;

    if (!form.name.trim()) {
      toast.error("Enter supplier name.");
      return;
    }

    if (!form.phone.trim()) {
      toast.error("Enter supplier phone number.");
      return;
    }

    setSaving(true);

    try {
      const cleanForm: SupplierForm = {
        name: form.name.trim(),
        contactPerson: form.contactPerson.trim(),
        phone: form.phone.trim(),
        email: form.email.trim(),
        address: form.address.trim(),
        notes: form.notes.trim(),
        active: form.active,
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

      resetForm();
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

  const toggleSupplierStatus = async (
    supplier: Supplier
  ) => {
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
            Loading suppliers...
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#250910] text-[#fff3e5] p-4 md:p-8">

      {/* HEADER */}

      <div className="flex flex-wrap justify-between items-center gap-4 mb-8">
        <div>
          <p className="text-xs font-bold tracking-[0.2em] uppercase text-[#e7bd68] mb-2">
            Restaurant Control
          </p>

          <h1 className="text-3xl md:text-4xl font-black">
            Supplier & Purchase Management
          </h1>

          <p className="text-[#c8aeb4] mt-2">
            Manage suppliers, inventory and restaurant purchases.
          </p>
        </div>

        <button
          type="button"
          onClick={resetForm}
          className={primaryButton}
        >
          + New Supplier
        </button>
      </div>

      {/* SUMMARY */}

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-8">
        <div className={panel}>
          <p className="text-sm text-[#c8aeb4]">
            Total Suppliers
          </p>

          <p className="text-3xl font-black text-[#fff3e5] mt-2">
            {suppliers.length}
          </p>
        </div>

        <div className={panel}>
          <p className="text-sm text-[#c8aeb4]">
            Active Suppliers
          </p>

          <p className="text-3xl font-black text-green-400 mt-2">
            {activeCount}
          </p>
        </div>

        <div className={panel}>
          <p className="text-sm text-[#c8aeb4]">
            Inactive Suppliers
          </p>

          <p className="text-3xl font-black text-red-300 mt-2">
            {suppliers.length - activeCount}
          </p>
        </div>
      </div>

      {/* SUPPLIER FORM */}

      <section className={`${panel} mb-8`}>
        <div className="flex items-center justify-between gap-3 mb-6">
          <div>
            <div className="text-xs uppercase tracking-widest text-[#e7bd68] font-bold mb-2">
              Supplier Details
            </div>

            <h2 className="text-2xl font-bold">
              {editingSupplier ? "Edit Supplier" : "Add New Supplier"}
            </h2>
          </div>

          {editingSupplier && (
            <span className="text-xs text-[#e7bd68] bg-[#650d1c] border border-[#713044] rounded-full px-3 py-2">
              Editing
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">

          <div>
            <label className={labelClass}>
              Supplier / Business Name *
            </label>

            <input
              type="text"
              value={form.name}
              placeholder="Example: Fresh Vegetables Supplier"
              onChange={(e) =>
                setForm({
                  ...form,
                  name: e.target.value,
                })
              }
              className={inputClass}
            />
          </div>

          <div>
            <label className={labelClass}>
              Contact Person
            </label>

            <input
              type="text"
              value={form.contactPerson}
              placeholder="Contact person's name"
              onChange={(e) =>
                setForm({
                  ...form,
                  contactPerson: e.target.value,
                })
              }
              className={inputClass}
            />
          </div>

          <div>
            <label className={labelClass}>
              Phone Number *
            </label>

            <input
              type="tel"
              value={form.phone}
              placeholder="Supplier phone number"
              onChange={(e) =>
                setForm({
                  ...form,
                  phone: e.target.value,
                })
              }
              className={inputClass}
            />
          </div>

          <div>
            <label className={labelClass}>
              Email Address
            </label>

            <input
              type="email"
              value={form.email}
              placeholder="supplier@example.com"
              onChange={(e) =>
                setForm({
                  ...form,
                  email: e.target.value,
                })
              }
              className={inputClass}
            />
          </div>

          <div className="md:col-span-2">
            <label className={labelClass}>
              Address
            </label>

            <textarea
              rows={2}
              value={form.address}
              placeholder="Supplier address"
              onChange={(e) =>
                setForm({
                  ...form,
                  address: e.target.value,
                })
              }
              className={`${inputClass} resize-y`}
            />
          </div>

          <div className="md:col-span-2">
            <label className={labelClass}>
              Notes
            </label>

            <textarea
              rows={3}
              value={form.notes}
              placeholder="Products supplied, delivery details, payment terms..."
              onChange={(e) =>
                setForm({
                  ...form,
                  notes: e.target.value,
                })
              }
              className={`${inputClass} resize-y`}
            />
          </div>

          <div className="md:col-span-2">
            <label className="flex items-center gap-3 bg-[#451421] border border-[#713044] rounded-xl p-4 cursor-pointer">
              <input
                type="checkbox"
                checked={form.active}
                onChange={(e) =>
                  setForm({
                    ...form,
                    active: e.target.checked,
                  })
                }
                className="w-5 h-5 accent-green-500"
              />

              <span className="font-semibold">
                Active supplier
              </span>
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

          {(editingSupplier || form.name || form.phone) && (
            <button
              type="button"
              onClick={resetForm}
              disabled={saving}
              className="px-5 py-3 rounded-xl border border-[#713044] bg-[#250910] hover:bg-[#451421] font-semibold transition"
            >
              Clear Form
            </button>
          )}
        </div>
      </section>

      {/* SUPPLIER DIRECTORY */}

      <section className={panel}>
        <div className="flex flex-wrap justify-between items-center gap-4 mb-6">
          <div>
            <h2 className="text-2xl font-bold">
              Supplier Directory
            </h2>

            <p className="text-sm text-[#c8aeb4] mt-1">
              {filteredSuppliers.length} supplier
              {filteredSuppliers.length === 1 ? "" : "s"} displayed
            </p>
          </div>

          <label className="flex items-center gap-2 text-sm text-[#c8aeb4]">
            <input
              type="checkbox"
              checked={showInactive}
              onChange={(e) =>
                setShowInactive(e.target.checked)
              }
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
          <div className="text-center py-12 bg-[#451421] border border-[#713044] rounded-xl">
            <div className="text-4xl mb-3">📦</div>

            <p className="font-semibold">
              No suppliers found.
            </p>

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
                      onClick={() => startEditing(supplier)}
                      className="px-4 py-3 rounded-lg bg-blue-700 hover:bg-blue-600 font-semibold transition"
                    >
                      Edit
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        toggleSupplierStatus(supplier)
                      }
                      className={`px-4 py-3 rounded-lg font-semibold transition ${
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
