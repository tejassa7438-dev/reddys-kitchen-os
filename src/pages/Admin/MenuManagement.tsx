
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
  // =========================================
  // MENU STATE
  // =========================================

  const [items, setItems] = useState<MenuItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("All");

  // =========================================
  // EDIT ITEM STATE
  // =========================================

  const [editingItem, setEditingItem] =
    useState<MenuItem | null>(null);

  const [form, setForm] =
    useState<MenuFormData>(initialForm);

  const [saving, setSaving] = useState(false);

  // =========================================
  // CATEGORY STATE
  // =========================================

  const [categoryName, setCategoryName] =
    useState("");

  const [managedCategories, setManagedCategories] =
    useState<string[]>([]);

  // =========================================
  // LOAD MENU + CATEGORIES
  // =========================================

  useEffect(() => {
    let categoriesSynced = false;

    const unsubscribeMenu =
      menuService.subscribe(async (data) => {
        setItems(data);
        setLoading(false);

        if (!categoriesSynced) {
          categoriesSynced = true;

          const existingCategories =
            Array.from(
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

  // =========================================
  // LOAD ITEM INTO EDIT FORM
  // =========================================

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

  // =========================================
  // COMBINE CATEGORIES
  // =========================================

  const categories = useMemo(() => {
    const itemCategories =
      items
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

  // =========================================
  // FILTER ITEMS
  // =========================================

  const filteredItems = useMemo(() => {
    return items.filter((item) => {
      const matchesSearch =
        item.name
          .toLowerCase()
          .includes(search.toLowerCase());

      const matchesCategory =
        category === "All" ||
        item.category === category;

      return matchesSearch && matchesCategory;
    });
  }, [items, search, category]);

  // =========================================
  // RESET FORM
  // =========================================

  const resetForm = () => {
    setEditingItem(null);
    setForm({ ...initialForm });
  };

  // =========================================
  // ADD CATEGORY
  // =========================================

  const addCategory = async () => {
    const cleanName = categoryName.trim();

    if (!cleanName) {
      toast.error("Enter category name");
      return;
    }

    const alreadyExists =
      categories.some(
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

  // =========================================
  // DELETE CATEGORY
  // =========================================

  const deleteCategory = async (
    categoryToDelete: string
  ) => {
    if (categoryToDelete === "All") {
      return;
    }

    const itemsUsingCategory =
      items.filter(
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

    if (!confirmed) {
      return;
    }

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

  // =========================================
  // SAVE MENU ITEM
  // =========================================

  const saveItem = async () => {
    if (saving) {
      return;
    }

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

    // TIME SCHEDULE VALIDATION

    if (
      form.timeScheduleEnabled &&
      (
        !form.startTime ||
        !form.endTime ||
        form.startTime === form.endTime
      )
    ) {
      toast.error(
        "Enter valid start and end times."
      );
      return;
    }

    // DATE SCHEDULE VALIDATION

    if (
      form.dateScheduleEnabled &&
      (
        !form.startDate ||
        !form.endDate ||
        form.startDate > form.endDate
      )
    ) {
      toast.error(
        "Enter valid start and end dates."
      );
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

  // =========================================
  // DELETE MENU ITEM
  // =========================================

  const deleteItem = async (id: string) => {
    if (!window.confirm("Delete this item?")) {
      return;
    }

    try {
      await menuService.deleteItem(id);
      toast.success("Item deleted");
    } catch (error) {
      console.error(error);
      toast.error("Delete failed");
    }
  };

  // =========================================
  // TOGGLE MANUAL AVAILABILITY
  // =========================================

  const toggleAvailability = async (
    item: MenuItem
  ) => {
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

  // =========================================
  // LOADING
  // =========================================

  if (loading) {
    return (
      <div className="min-h-screen bg-black text-white flex items-center justify-center">
        <div className="text-center">
          <div className="text-4xl mb-4">🍽️</div>
          <p className="text-lg font-semibold">
            Loading menu...
          </p>
        </div>
      </div>
    );
  }

  // =========================================
  // PAGE
  // =========================================

  return (
    <div className="min-h-screen bg-black text-white p-4 md:p-8">

      {/* HEADER */}

      <div className="flex flex-wrap justify-between items-center gap-4 mb-8">
        <div>
          <h1 className="text-3xl md:text-4xl font-bold text-red-500">
            Menu Management
          </h1>

          <p className="text-gray-400 mt-2">
            Manage dishes, availability and schedules.
          </p>
        </div>

        <button
          type="button"
          onClick={resetForm}
          className="bg-red-600 hover:bg-red-700 px-5 py-3 rounded-xl font-semibold"
        >
          + New Item
        </button>
      </div>

      {/* CATEGORY MANAGEMENT */}

      <div className="bg-zinc-900 rounded-2xl p-5 md:p-6 mb-8">

        <h2 className="text-xl md:text-2xl font-bold mb-5">
          Manage Categories
        </h2>

        <div className="flex flex-col md:flex-row gap-3">

          <input
            type="text"
            placeholder="New category name"
            value={categoryName}
            onChange={(e) =>
              setCategoryName(e.target.value)
            }
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                addCategory();
              }
            }}
            className="flex-1 min-w-0 p-3 rounded-xl bg-zinc-800 border border-zinc-700 outline-none focus:border-red-500"
          />

          <button
            type="button"
            onClick={addCategory}
            className="bg-green-600 hover:bg-green-700 px-6 py-3 rounded-xl font-bold"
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
                className="flex items-center gap-2 px-3 py-2 bg-zinc-800 border border-zinc-700 rounded-full"
              >
                <span className="text-sm text-gray-300">
                  {cat}
                </span>

                <button
                  type="button"
                  onClick={() => deleteCategory(cat)}
                  className="text-red-400 hover:text-red-300 font-bold text-lg leading-none"
                  title={`Delete ${cat}`}
                >
                  ×
                </button>
              </div>
            ))}

        </div>
      </div>

      {/* MAIN GRID */}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">

        {/* ADD / EDIT ITEM */}

        <div className="bg-zinc-900 rounded-2xl p-5 md:p-6">

          <h2 className="text-2xl font-bold mb-6">
            {editingItem ? "Edit Item" : "Add Item"}
          </h2>

          <div className="space-y-5">

            {/* ITEM NAME */}

            <div>
              <label className="block text-sm text-gray-300 mb-2">
                Item name
              </label>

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
                className="w-full p-3 rounded-xl bg-zinc-800 border border-zinc-700 outline-none focus:border-red-500"
              />
            </div>

            {/* CATEGORY */}

            <div>
              <label className="block text-sm text-gray-300 mb-2">
                Category
              </label>

              <select
                value={form.category}
                onChange={(e) =>
                  setForm({
                    ...form,
                    category: e.target.value,
                  })
                }
                className="w-full p-3 rounded-xl bg-zinc-800 border border-zinc-700 outline-none focus:border-red-500"
              >
                <option value="">
                  Select Category
                </option>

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
              <label className="block text-sm text-gray-300 mb-2">
                Description
              </label>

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
                className="w-full p-3 rounded-xl bg-zinc-800 border border-zinc-700 outline-none focus:border-red-500 resize-y"
              />
            </div>

            {/* PRICE */}

            <div>
              <label className="block text-sm text-gray-300 mb-2">
                Price (₹)
              </label>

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
                className="w-full p-3 rounded-xl bg-zinc-800 border border-zinc-700 outline-none focus:border-red-500"
              />
            </div>

            {/* IMAGE */}

            <div>
              <label className="block text-sm text-gray-300 mb-2">
                Image URL
              </label>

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
                className="w-full p-3 rounded-xl bg-zinc-800 border border-zinc-700 outline-none focus:border-red-500"
              />
            </div>

            {/* MANUAL AVAILABILITY */}

            <div className="rounded-xl border border-zinc-700 bg-zinc-800 p-4">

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

              <p className="text-xs text-gray-400 mt-2">
                Turn this off to disable the item regardless
                of its schedules.
              </p>

            </div>

            {/* TIME SCHEDULE */}

            <div className="rounded-xl border border-blue-900 bg-zinc-800 p-4 space-y-4">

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

                  <span>
                    Daily time schedule
                  </span>
                </label>

                <p className="text-xs text-gray-400 mt-2">
                  Automatically enable this item during
                  the selected hours every day.
                </p>
              </div>

              {form.timeScheduleEnabled && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">

                  <div>
                    <label className="block text-sm text-gray-300 mb-2">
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
                      className="w-full min-w-0 p-3 rounded-lg bg-zinc-900 border border-zinc-600 text-white"
                    />
                  </div>

                  <div>
                    <label className="block text-sm text-gray-300 mb-2">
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
                      className="w-full min-w-0 p-3 rounded-lg bg-zinc-900 border border-zinc-600 text-white"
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

            <div className="rounded-xl border border-purple-900 bg-zinc-800 p-4 space-y-4">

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

                  <span>
                    Date-based schedule
                  </span>
                </label>

                <p className="text-xs text-gray-400 mt-2">
                  Automatically enable this item only
                  during the selected date range.
                </p>
              </div>

              {form.dateScheduleEnabled && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">

                  <div>
                    <label className="block text-sm text-gray-300 mb-2">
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
                      className="w-full min-w-0 p-3 rounded-lg bg-zinc-900 border border-zinc-600 text-white"
                    />
                  </div>

                  <div>
                    <label className="block text-sm text-gray-300 mb-2">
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
                      className="w-full min-w-0 p-3 rounded-lg bg-zinc-900 border border-zinc-600 text-white"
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

            <label className="flex items-center gap-3">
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
              className="w-full bg-green-600 hover:bg-green-700 disabled:bg-gray-600 py-3 rounded-xl font-bold transition"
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
                className="w-full bg-zinc-700 hover:bg-zinc-600 py-3 rounded-xl font-semibold"
              >
                Cancel Editing
              </button>
            )}

          </div>
        </div>

        {/* MENU ITEMS */}

        <div className="lg:col-span-2 bg-zinc-900 rounded-2xl p-5 md:p-6">

          <h2 className="text-2xl font-bold mb-6">
            Menu Items
          </h2>

          {/* SEARCH + CATEGORY */}

          <div className="flex flex-col md:flex-row gap-4 mb-6">

            <input
              type="text"
              placeholder="Search item..."
              value={search}
              onChange={(e) =>
                setSearch(e.target.value)
              }
              className="flex-1 min-w-0 p-3 rounded-xl bg-zinc-800 border border-zinc-700 outline-none focus:border-red-500"
            />

            <select
              value={category}
              onChange={(e) =>
                setCategory(e.target.value)
              }
              className="p-3 rounded-xl bg-zinc-800 border border-zinc-700 outline-none focus:border-red-500"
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
            <div className="text-center text-gray-400 py-12">
              No menu items found.
            </div>
          ) : (
            <div className="space-y-4">

              {filteredItems.map((item) => (
                <div
                  key={item.id}
                  className="bg-zinc-800 rounded-xl p-5 flex flex-col xl:flex-row justify-between gap-5"
                >

                  {/* ITEM DETAILS */}

                  <div className="flex gap-4 min-w-0">

                    <img
                      src={
                        item.image ||
                        "https://placehold.co/100x100"
                      }
                      alt={item.name}
                      className="w-20 h-20 md:w-24 md:h-24 rounded-xl object-cover shrink-0"
                    />

                    <div className="min-w-0">

                      <h2 className="text-xl md:text-2xl font-bold break-words">
                        {item.name}
                      </h2>

                      <p className="text-gray-400">
                        {item.category}
                      </p>

                      <p className="mt-2 text-sm text-gray-300">
                        {item.description}
                      </p>

                      <p className="text-yellow-400 font-bold mt-3">
                        ₹{item.price}
                      </p>

                      {/* SCHEDULE STATUS */}

                      <div className="flex flex-wrap gap-2 mt-3">

                        {item.timeScheduleEnabled && (
                          <span className="text-xs bg-blue-900 text-blue-200 px-2 py-1 rounded-lg">
                            Time: {item.startTime}–{item.endTime}
                          </span>
                        )}

                        {item.dateScheduleEnabled && (
                          <span className="text-xs bg-purple-900 text-purple-200 px-2 py-1 rounded-lg">
                            Dates: {item.startDate} to {item.endDate}
                          </span>
                        )}

                        {!item.timeScheduleEnabled &&
                          !item.dateScheduleEnabled && (
                            <span className="text-xs bg-zinc-700 text-gray-300 px-2 py-1 rounded-lg">
                              No schedule
                            </span>
                          )}

                      </div>

                      {item.featured && (
                        <span className="inline-block mt-2 text-xs bg-yellow-900 text-yellow-200 px-2 py-1 rounded-lg">
                          Featured
                        </span>
                      )}

                    </div>
                  </div>

                  {/* ACTIONS */}

                  <div className="flex flex-wrap gap-3 items-center">

                    <button
                      type="button"
                      onClick={() => setEditingItem(item)}
                      className="bg-blue-600 hover:bg-blue-700 px-4 py-2 rounded-lg"
                    >
                      Edit
                    </button>

                    <button
                      type="button"
                      onClick={() => deleteItem(item.id)}
                      className="bg-red-600 hover:bg-red-700 px-4 py-2 rounded-lg"
                    >
                      Delete
                    </button>

                    <button
                      type="button"
                      onClick={() => toggleAvailability(item)}
                      className={`px-4 py-2 rounded-lg font-semibold ${
                        item.available
                          ? "bg-green-600 hover:bg-green-700"
                          : "bg-gray-600 hover:bg-gray-700"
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

        </div>
      </div>

    </div>
  );
}

export default MenuManagement;
