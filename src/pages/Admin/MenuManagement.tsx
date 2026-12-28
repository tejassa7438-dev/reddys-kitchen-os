
import { useEffect, useMemo, useState } from "react";
import toast from "react-hot-toast";

import { menuService } from "../../services/menuService";
import { categoryService } from "../../services/categoryService";

import type {
  MenuItem,
  MenuFormData,
} from "../../types/menu";

const initialForm: MenuFormData = {
  name: "",
  category: "",
  description: "",
  price: 0,
  image: "",
  available: true,
  featured: false,

  timeScheduleEnabled: false,
  startTime: "12:00",
  endTime: "14:00",

  dateScheduleEnabled: false,
  startDate: "",
  endDate: "",
};

function MenuManagement() {
  const [items, setItems] = useState<MenuItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("All");

  const [editingItem, setEditingItem] =
    useState<MenuItem | null>(null);

  const [form, setForm] =
    useState<MenuFormData>(initialForm);

  const [saving, setSaving] = useState(false);

  const [categoryName, setCategoryName] = useState("");
  const [managedCategories, setManagedCategories] =
    useState<string[]>([]);

  useEffect(() => {
    let categoriesSynced = false;

    const unsubscribeMenu =
      menuService.subscribe(async (data) => {
        setItems(data);
        setLoading(false);

        if (!categoriesSynced) {
          categoriesSynced = true;

          const existingCategories = Array.from(
            new Set(
              data
                .map((item) => item.category.trim())
                .filter((value) => value.length > 0)
            )
          );

          for (const existingCategory of existingCategories) {
            try {
              await categoryService.addCategory(
                existingCategory
              );
            } catch (error) {
              console.error(
                "Failed to sync category:",
                existingCategory,
                error
              );
            }
          }
        }
      });

    const unsubscribeCategories =
      categoryService.subscribe((data) => {
        setManagedCategories(data);
      });

    return () => {
      unsubscribeMenu();
      unsubscribeCategories();
    };
  }, []);

  useEffect(() => {
    if (editingItem) {
      setForm({
        name: editingItem.name,
        category: editingItem.category,
        description: editingItem.description,
        price: editingItem.price,
        image: editingItem.image,
        available: editingItem.available,
        featured: editingItem.featured,

        timeScheduleEnabled:
          editingItem.timeScheduleEnabled ?? false,

        startTime:
          editingItem.startTime ?? "12:00",

        endTime:
          editingItem.endTime ?? "14:00",

        dateScheduleEnabled:
          editingItem.dateScheduleEnabled ?? false,

        startDate:
          editingItem.startDate ?? "",

        endDate:
          editingItem.endDate ?? "",
      });
    } else {
      setForm({ ...initialForm });
    }
  }, [editingItem]);

  const categories = useMemo(() => {
    const itemCategories = items
      .map((item) => item.category.trim())
      .filter((value) => value.length > 0);

    const combined = [
      ...managedCategories,
      ...itemCategories,
    ];

    const uniqueCategories: string[] = [];
    const seen = new Set<string>();

    for (const value of combined) {
      const normalized = value.toLowerCase();

      if (!seen.has(normalized)) {
        seen.add(normalized);
        uniqueCategories.push(value);
      }
    }

    return ["All", ...uniqueCategories];
  }, [items, managedCategories]);

  const filteredItems = useMemo(() => {
    return items.filter((item) => {
      const matchesSearch = item.name
        .toLowerCase()
        .includes(search.toLowerCase());

      const matchesCategory =
        category === "All" ||
        item.category === category;

      return matchesSearch && matchesCategory;
    });
  }, [items, search, category]);

  const resetForm = () => {
    setEditingItem(null);
    setForm({ ...initialForm });
  };

  const addCategory = async () => {
    const cleanName = categoryName.trim();

    if (!cleanName) {
      toast.error("Enter category name");
      return;
    }

    const alreadyExists = categories.some(
      (cat) =>
        cat !== "All" &&
        cat.toLowerCase() === cleanName.toLowerCase()
    );

    if (alreadyExists) {
      toast.error("Category already exists");
      return;
    }

    try {
      await categoryService.addCategory(cleanName);

      toast.success("Category added");
      setCategoryName("");
    } catch (error) {
      console.error(error);
      toast.error("Failed to add category");
    }
  };

  const deleteCategory = async (
    categoryToDelete: string
  ) => {
    if (categoryToDelete === "All") return;

    const itemsUsingCategory = items.filter(
      (item) =>
        item.category.toLowerCase() ===
        categoryToDelete.toLowerCase()
    );

    if (itemsUsingCategory.length > 0) {
      toast.error(
        `"${categoryToDelete}" is being used by ${itemsUsingCategory.length} menu item${
          itemsUsingCategory.length === 1 ? "" : "s"
        }. Remove or move those items first.`
      );
      return;
    }

    const confirmed = window.confirm(
      `Delete category "${categoryToDelete}"?`
    );

    if (!confirmed) return;

    try {
      await categoryService.deleteCategory(
        categoryToDelete
      );

      toast.success("Category deleted");

      if (category === categoryToDelete) {
        setCategory("All");
      }

      if (form.category === categoryToDelete) {
        setForm({
          ...form,
          category: "",
        });
      }
    } catch (error) {
      console.error(error);
      toast.error("Failed to delete category");
    }
  };

  const saveItem = async () => {
    if (saving) return;

    if (!form.name.trim()) {
      toast.error("Enter item name");
      return;
    }

    if (!form.category.trim()) {
      toast.error("Select category");
      return;
    }

    if (
      !Number.isFinite(form.price) ||
      form.price <= 0
    ) {
      toast.error("Invalid price");
      return;
    }

    if (
      form.timeScheduleEnabled &&
      (
        !form.startTime ||
        !form.endTime ||
        form.startTime === form.endTime
      )
    ) {
      toast.error("Enter valid start and end times.");
      return;
    }

    if (
      form.dateScheduleEnabled &&
      (
        !form.startDate ||
        !form.endDate ||
        form.startDate > form.endDate
      )
    ) {
      toast.error("Enter valid start and end dates.");
      return;
    }

    const cleanForm: MenuFormData = {
      ...form,
      name: form.name.trim(),
      category: form.category.trim(),
      description: form.description.trim(),
      image: form.image.trim(),
    };

    setSaving(true);

    try {
      if (editingItem) {
        await menuService.updateItem(
          editingItem.id,
          cleanForm
        );

        toast.success("Item updated successfully");
      } else {
        await menuService.addItem(cleanForm);

        toast.success("Item added successfully");
      }

      resetForm();
    } catch (error) {
      console.error(error);
      toast.error("Failed to save item");
    } finally {
      setSaving(false);
    }
  };

  const deleteItem = async (id: string) => {
    if (!window.confirm("Delete this item?")) return;

    try {
      await menuService.deleteItem(id);
      toast.success("Item deleted");
    } catch (error) {
      console.error(error);
      toast.error("Delete failed");
    }
  };

  const toggleAvailability = async (item: MenuItem) => {
    try {
      await menuService.toggleAvailability(
        item.id,
        !item.available
      );

      toast.success(
        !item.available
          ? "Item manually enabled"
          : "Item manually disabled"
      );
    } catch (error) {
      console.error(error);
      toast.error("Update failed");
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
          <div className="text-4xl mb-4">🍽️</div>
          <p className="text-lg font-semibold text-[#e7bd68]">
            Loading menu...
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
          <div className="text-xs font-bold tracking-[0.2em] uppercase text-[#e7bd68] mb-2">
            Restaurant Control
          </div>

          <h1 className="text-3xl md:text-4xl font-black text-[#fff3e5]">
            Menu Management
          </h1>

          <p className="text-[#c8aeb4] mt-2">
            Manage dishes, availability and schedules.
          </p>
        </div>

        <button
          type="button"
          onClick={resetForm}
          className={primaryButton}
        >
          + New Item
        </button>
      </div>

      {/* CATEGORY MANAGEMENT */}

      <section className={`${panel} mb-8`}>
        <div className="flex items-center gap-3 mb-5">
          <div className="w-1 h-7 rounded-full bg-[#e7bd68]" />
          <h2 className="text-xl md:text-2xl font-bold">
            Manage Categories
          </h2>
        </div>

        <div className="flex flex-col md:flex-row gap-3">
          <input
            type="text"
            placeholder="New category name"
            value={categoryName}
            onChange={(e) =>
              setCategoryName(e.target.value)
            }
            onKeyDown={(e) => {
              if (e.key === "Enter") addCategory();
            }}
            className={inputClass}
          />

          <button
            type="button"
            onClick={addCategory}
            className="bg-green-700 hover:bg-green-600 text-white px-6 py-3 rounded-xl font-bold transition"
          >
            + Add Category
          </button>
        </div>

        <div className="flex flex-wrap gap-2 mt-5">
          {categories
            .filter((cat) => cat !== "All")
            .map((cat) => (
              <div
                key={cat}
                className="flex items-center gap-2 px-3 py-2 bg-[#451421] border border-[#713044] rounded-full"
              >
                <span className="text-sm text-[#fff3e5]">
                  {cat}
                </span>

                <button
                  type="button"
                  onClick={() => deleteCategory(cat)}
                  className="text-red-300 hover:text-red-100 font-bold text-lg leading-none"
                  title={`Delete ${cat}`}
                >
                  ×
                </button>
              </div>
            ))}
        </div>
      </section>

      {/* MAIN GRID */}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

        {/* ADD / EDIT ITEM */}

        <section className={panel}>
          <div className="flex items-center justify-between gap-3 mb-6">
            <h2 className="text-2xl font-bold">
              {editingItem ? "Edit Item" : "Add Item"}
            </h2>

            {editingItem && (
              <span className="text-xs text-[#e7bd68] bg-[#650d1c] border border-[#713044] rounded-full px-3 py-1">
                Editing
              </span>
            )}
          </div>

          <div className="space-y-5">

            {/* ITEM NAME */}

            <div>
              <label className={labelClass}>Item name</label>
              <input
                type="text"
                placeholder="Item Name"
                value={form.name}
                onChange={(e) =>
                  setForm({
                    ...form,
                    name: e.target.value,
                  })
                }
                className={inputClass}
              />
            </div>

            {/* CATEGORY */}

            <div>
              <label className={labelClass}>Category</label>
              <select
                value={form.category}
                onChange={(e) =>
                  setForm({
                    ...form,
                    category: e.target.value,
                  })
                }
                className={inputClass}
              >
                <option value="">Select Category</option>

                {categories
                  .filter((cat) => cat !== "All")
                  .map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
              </select>
            </div>

            {/* DESCRIPTION */}

            <div>
              <label className={labelClass}>Description</label>
              <textarea
                placeholder="Description"
                value={form.description}
                onChange={(e) =>
                  setForm({
                    ...form,
                    description: e.target.value,
                  })
                }
                rows={3}
                className={`${inputClass} resize-y`}
              />
            </div>

            {/* PRICE */}

            <div>
              <label className={labelClass}>Price (₹)</label>
              <input
                type="number"
                min="0"
                step="0.01"
                placeholder="Price"
                value={form.price}
                onChange={(e) =>
                  setForm({
                    ...form,
                    price: Number(e.target.value),
                  })
                }
                className={inputClass}
              />
            </div>

            {/* IMAGE */}

            <div>
              <label className={labelClass}>Image URL</label>
              <input
                type="text"
                placeholder="Image URL"
                value={form.image}
                onChange={(e) =>
                  setForm({
                    ...form,
                    image: e.target.value,
                  })
                }
                className={inputClass}
              />
            </div>

            {/* MANUAL AVAILABILITY */}

            <div className="rounded-xl border border-[#713044] bg-[#451421] p-4">
              <label className="flex items-center gap-3 font-semibold">
                <input
                  type="checkbox"
                  checked={form.available}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      available: e.target.checked,
                    })
                  }
                  className="h-5 w-5 accent-green-500"
                />
                Manual availability
              </label>

              <p className="text-xs text-[#c8aeb4] mt-2">
                Turn this off to disable the item regardless
                of its schedules.
              </p>
            </div>

            {/* TIME SCHEDULE */}

            <div className="rounded-xl border border-blue-500/30 bg-[#451421] p-4 space-y-4">
              <div>
                <label className="flex items-center gap-3 font-semibold">
                  <input
                    type="checkbox"
                    checked={form.timeScheduleEnabled}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        timeScheduleEnabled: e.target.checked,
                      })
                    }
                    className="h-5 w-5 accent-blue-500"
                  />

                  <span>Daily time schedule</span>
                </label>

                <p className="text-xs text-[#c8aeb4] mt-2">
                  Automatically enable this item during
                  the selected hours every day.
                </p>
              </div>

              {form.timeScheduleEnabled && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-sm text-[#c8aeb4] mb-2">
                      Start time
                    </label>

                    <input
                      type="time"
                      value={form.startTime}
                      onChange={(e) =>
                        setForm({
                          ...form,
                          startTime: e.target.value,
                        })
                      }
                      className={inputClass}
                    />
                  </div>

                  <div>
                    <label className="block text-sm text-[#c8aeb4] mb-2">
                      End time
                    </label>

                    <input
                      type="time"
                      value={form.endTime}
                      onChange={(e) =>
                        setForm({
                          ...form,
                          endTime: e.target.value,
                        })
                      }
                      className={inputClass}
                    />
                  </div>
                </div>
              )}

              {form.timeScheduleEnabled && (
                <p className="text-xs text-blue-300">
                  Example: 12:00 PM to 2:00 PM.
                  The end time is not included.
                  Overnight schedules are also supported.
                </p>
              )}
            </div>

            {/* DATE SCHEDULE */}

            <div className="rounded-xl border border-purple-500/30 bg-[#451421] p-4 space-y-4">
              <div>
                <label className="flex items-center gap-3 font-semibold">
                  <input
                    type="checkbox"
                    checked={form.dateScheduleEnabled}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        dateScheduleEnabled: e.target.checked,
                      })
                    }
                    className="h-5 w-5 accent-purple-500"
                  />

                  <span>Date-based schedule</span>
                </label>

                <p className="text-xs text-[#c8aeb4] mt-2">
                  Automatically enable this item only
                  during the selected date range.
                </p>
              </div>

              {form.dateScheduleEnabled && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-sm text-[#c8aeb4] mb-2">
                      Available from
                    </label>

                    <input
                      type="date"
                      value={form.startDate}
                      onChange={(e) =>
                        setForm({
                          ...form,
                          startDate: e.target.value,
                        })
                      }
                      className={inputClass}
                    />
                  </div>

                  <div>
                    <label className="block text-sm text-[#c8aeb4] mb-2">
                      Available until
                    </label>

                    <input
                      type="date"
                      value={form.endDate}
                      onChange={(e) =>
                        setForm({
                          ...form,
                          endDate: e.target.value,
                        })
                      }
                      className={inputClass}
                    />
                  </div>
                </div>
              )}

              {form.dateScheduleEnabled && (
                <p className="text-xs text-purple-300">
                  Both the starting date and ending date
                  are included.
                </p>
              )}
            </div>

            {/* FEATURED */}

            <label className="flex items-center gap-3 font-semibold">
              <input
                type="checkbox"
                checked={form.featured}
                onChange={(e) =>
                  setForm({
                    ...form,
                    featured: e.target.checked,
                  })
                }
                className="h-5 w-5 accent-yellow-500"
              />

              Featured Item
            </label>

            {/* SAVE ITEM */}

            <button
              type="button"
              onClick={saveItem}
              disabled={saving}
              className="w-full bg-green-700 hover:bg-green-600 disabled:bg-gray-600 py-3 rounded-xl font-bold transition"
            >
              {saving
                ? "Saving..."
                : editingItem
                  ? "Update Item"
                  : "Add Item"}
            </button>

            {editingItem && (
              <button
                type="button"
                onClick={resetForm}
                disabled={saving}
                className="w-full bg-[#650d1c] hover:bg-[#8f1028] border border-[#713044] py-3 rounded-xl font-semibold"
              >
                Cancel Editing
              </button>
            )}
          </div>
        </section>

        {/* MENU ITEMS */}

        <section className={`${panel} lg:col-span-2`}>
          <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
            <div>
              <h2 className="text-2xl font-bold">Menu Items</h2>
              <p className="text-sm text-[#c8aeb4] mt-1">
                {filteredItems.length} item
                {filteredItems.length === 1 ? "" : "s"} displayed
              </p>
            </div>
          </div>

          {/* SEARCH + CATEGORY */}

          <div className="flex flex-col md:flex-row gap-3 mb-6">
            <input
              type="text"
              placeholder="Search item..."
              value={search}
              onChange={(e) =>
                setSearch(e.target.value)
              }
              className={inputClass}
            />

            <select
              value={category}
              onChange={(e) =>
                setCategory(e.target.value)
              }
              className={`${inputClass} md:max-w-[220px]`}
            >
              {categories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          {/* MENU ITEM LIST */}

          {filteredItems.length === 0 ? (
            <div className="text-center bg-[#451421] border border-[#713044] rounded-xl py-12 px-4">
              <div className="text-3xl mb-3">🍽️</div>
              <p className="text-[#fff3e5] font-semibold">
                No menu items found.
              </p>
              <p className="text-sm text-[#c8aeb4] mt-1">
                Try another search or category.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {filteredItems.map((item) => (
                <div
                  key={item.id}
                  className="bg-[#451421] border border-[#713044]/70 rounded-xl p-4 sm:p-5 flex flex-col xl:flex-row justify-between gap-5 hover:border-[#e7bd68]/40 transition-colors"
                >
                  {/* ITEM DETAILS */}

                  <div className="flex gap-4 min-w-0">
                    <img
                      src={
                        item.image ||
                        "https://placehold.co/100x100"
                      }
                      alt={item.name}
                      className="w-20 h-20 md:w-24 md:h-24 rounded-xl object-cover shrink-0 border border-[#713044]"
                    />

                    <div className="min-w-0">
                      <h2 className="text-xl md:text-2xl font-bold break-words">
                        {item.name}
                      </h2>

                      <p className="text-[#e7bd68] text-sm mt-1">
                        {item.category}
                      </p>

                      <p className="mt-2 text-sm text-[#c8aeb4]">
                        {item.description}
                      </p>

                      <p className="text-[#e7bd68] font-black mt-3 text-lg">
                        ₹{item.price}
                      </p>

                      {/* SCHEDULE STATUS */}

                      <div className="flex flex-wrap gap-2 mt-3">
                        {item.timeScheduleEnabled && (
                          <span className="text-xs bg-blue-500/10 text-blue-300 border border-blue-500/30 px-2 py-1 rounded-lg">
                            Time: {item.startTime}–{item.endTime}
                          </span>
                        )}

                        {item.dateScheduleEnabled && (
                          <span className="text-xs bg-purple-500/10 text-purple-300 border border-purple-500/30 px-2 py-1 rounded-lg">
                            Dates: {item.startDate} to {item.endDate}
                          </span>
                        )}

                        {!item.timeScheduleEnabled &&
                          !item.dateScheduleEnabled && (
                            <span className="text-xs bg-[#250910] text-[#c8aeb4] border border-[#713044] px-2 py-1 rounded-lg">
                              No schedule
                            </span>
                          )}
                      </div>

                      {item.featured && (
                        <span className="inline-block mt-2 text-xs bg-amber-500/10 text-amber-300 border border-amber-500/30 px-2 py-1 rounded-lg">
                          ★ Featured
                        </span>
                      )}
                    </div>
                  </div>

                  {/* ACTIONS */}

                  <div className="flex flex-wrap gap-2 items-center xl:justify-end">
                    <button
                      type="button"
                      onClick={() => setEditingItem(item)}
                      className="bg-blue-700 hover:bg-blue-600 px-4 py-3 rounded-lg font-semibold transition"
                    >
                      Edit
                    </button>

                    <button
                      type="button"
                      onClick={() => deleteItem(item.id)}
                      className="bg-red-800 hover:bg-red-700 px-4 py-3 rounded-lg font-semibold transition"
                    >
                      Delete
                    </button>

                    <button
                      type="button"
                      onClick={() => toggleAvailability(item)}
                      className={`px-4 py-3 rounded-lg font-semibold transition ${
                        item.available
                          ? "bg-green-700 hover:bg-green-600"
                          : "bg-gray-700 hover:bg-gray-600"
                      }`}
                    >
                      {item.available
                        ? "Manual ON"
                        : "Manual OFF"}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

export default MenuManagement;
