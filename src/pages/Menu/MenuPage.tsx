
import {
  useEffect,
  useMemo,
  useState,
} from "react";

import {
  useNavigate,
  useSearchParams,
} from "react-router-dom";

import FoodCard from "../../components/menu/FoodCard";
import SearchBar from "../../components/menu/SearchBar";
import CategoryTabs from "../../components/menu/CategoryTabs";
import CartSummary from "../../components/cart/CartSummary";

import { menuService } from "../../services/menuService";
import { orderService } from "../../services/orderService";

import {
  customerAuth,
  ensureCustomerAuth,
} from "../../services/firebase";

import type { MenuItem } from "../../types/menu";

import {
  getMenuAvailability,
} from "../../utils/menuAvailability";

import { useTableStore } from "../../store/tableStore";

function MenuPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const table = useTableStore((state) => state.table);
  const setTable = useTableStore((state) => state.setTable);

  const [customerAuthReady, setCustomerAuthReady] = useState(false);
  const [customerAuthError, setCustomerAuthError] = useState("");

  const [items, setItems] = useState<MenuItem[]>([]);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("All");

  const [activeOrderId, setActiveOrderId] = useState<string | null>(null);

  const [availabilityNow, setAvailabilityNow] = useState(
    () => new Date()
  );

  // Refresh scheduled availability automatically.
  useEffect(() => {
    const interval = window.setInterval(() => {
      setAvailabilityNow(new Date());
    }, 15000);

    return () => window.clearInterval(interval);
  }, []);

  // Customer authentication.
  useEffect(() => {
    let cancelled = false;

    const initializeCustomerAuth = async () => {
      try {
        setCustomerAuthError("");

        await ensureCustomerAuth();

        const currentUser = customerAuth.currentUser;

        if (!currentUser || !currentUser.isAnonymous) {
          throw new Error("Customer session could not be established.");
        }

        if (!cancelled) {
          setCustomerAuthReady(true);
        }
      } catch (error) {
        console.error("Customer authentication error:", error);

        if (!cancelled) {
          setCustomerAuthReady(false);
          setCustomerAuthError(
            "Unable to start your customer session. Please reload the menu."
          );
        }
      }
    };

    initializeCustomerAuth();

    return () => {
      cancelled = true;
    };
  }, []);

  // Read table number from URL.
  useEffect(() => {
    const tableParam = searchParams.get("table");

    if (!tableParam) return;

    const parsedTable = Number(tableParam);

    if (Number.isInteger(parsedTable) && parsedTable > 0) {
      setTable(parsedTable);
    }
  }, [searchParams, setTable]);

  // Subscribe to menu.
  useEffect(() => {
    const unsubscribe = menuService.subscribe((data) => {
      setItems(data);
      setLoading(false);
    });

    return unsubscribe;
  }, []);

  // Active order tracking.
  useEffect(() => {
    if (!customerAuthReady) return;

    if (!table) {
      setActiveOrderId(null);
      return;
    }

    const storageKey = `activeOrderId_table_${table}`;
    const storedOrderId = localStorage.getItem(storageKey);

    if (!storedOrderId) {
      setActiveOrderId(null);
      return;
    }

    setActiveOrderId(storedOrderId);

    const unsubscribe = orderService.subscribeToOrder(
      storedOrderId,
      (order) => {
        if (!order) {
          localStorage.removeItem(storageKey);

          if (
            localStorage.getItem("activeOrderId") === storedOrderId
          ) {
            localStorage.removeItem("activeOrderId");
          }

          setActiveOrderId(null);
          return;
        }

        setActiveOrderId(storedOrderId);
      }
    );

    return unsubscribe;
  }, [table, customerAuthReady]);

  // Search across every category when a search term is entered.
  const filteredItems = useMemo(() => {
    const searchTerm = search.trim().toLowerCase();

    return items.filter((item) => {
      const matchesSearch =
        item.name.toLowerCase().includes(searchTerm);

      const matchesCategory =
        searchTerm.length > 0 ||
        selectedCategory === "All" ||
        item.category === selectedCategory;

      return matchesSearch && matchesCategory;
    });
  }, [items, search, selectedCategory]);

  // Authentication error.
  if (customerAuthError) {
    return (
      <div className="min-h-screen bg-[#250910] text-[#fff3e5] flex items-center justify-center px-6">
        <div className="text-center max-w-md bg-[#35101a] border border-[#713044] rounded-2xl p-8 shadow-xl">
          <div className="text-5xl mb-5">🍽️</div>

          <h1 className="text-2xl font-bold text-red-300">
            Customer Session Error
          </h1>

          <p className="text-[#c8aeb4] mt-3">
            {customerAuthError}
          </p>

          <button
            type="button"
            onClick={() => window.location.reload()}
            className="mt-6 bg-gradient-to-r from-red-700 to-red-600 hover:from-red-600 hover:to-red-500 px-6 py-3 rounded-xl font-bold text-white transition"
          >
            Reload Menu
          </button>
        </div>
      </div>
    );
  }

  // Loading screen.
  if (!customerAuthReady || loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-[#250910] via-[#310b17] to-[#18060b] text-[#fff3e5] flex items-center justify-center">
        <div className="text-center">
          <div className="h-14 w-14 mx-auto rounded-full border-4 border-[#713044] border-t-[#e7bd68] animate-spin mb-5" />

          <h1 className="text-2xl sm:text-3xl font-black text-transparent bg-clip-text bg-gradient-to-r from-red-200 via-red-400 to-amber-300">
            REDDY'S KITCHEN
          </h1>

          <p className="text-[#c8aeb4] mt-3">
            {customerAuthReady
              ? "Preparing your menu..."
              : "Preparing your customer session..."}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#250910] via-[#310b17] to-[#18060b] text-[#fff3e5]">

      {/* STICKY HEADER AND SEARCH */}

      <div className="sticky top-0 z-40 bg-[#250910]/95 backdrop-blur-xl border-b border-[#713044] shadow-xl shadow-black/30">

        <div className="max-w-6xl mx-auto px-4 sm:px-5 py-4">

          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">

            <div>
              <div className="flex items-center gap-2 mb-1">
                <span className="h-px w-7 bg-[#e7bd68]" />

                <span className="text-[#e7bd68] text-[10px] sm:text-xs uppercase tracking-[0.25em] font-bold">
                  Fresh • Hygienic • Delicious
                </span>
              </div>

              <h1 className="text-3xl sm:text-4xl font-black tracking-tight text-transparent bg-clip-text bg-gradient-to-r from-red-200 via-red-400 to-amber-300">
                REDDY'S KITCHEN
              </h1>

              <p className="text-sm text-[#c8aeb4] mt-1">
                Welcome! Discover something delicious today.
              </p>

              <p className="text-xs text-[#e7bd68] mt-2 font-semibold">
                Dining at Table {table || "—"}
              </p>
            </div>

            {activeOrderId && (
              <button
                type="button"
                onClick={() => navigate(`/track/${activeOrderId}`)}
                className="bg-gradient-to-r from-green-700 to-green-600 hover:from-green-600 hover:to-green-500 px-5 py-3 rounded-xl font-bold text-white shadow-lg shadow-green-950/30 transition active:scale-[0.98] whitespace-nowrap"
              >
                🛒 View Current Order
              </button>
            )}

          </div>

          {/* SEARCH REMAINS VISIBLE WHILE SCROLLING */}

          <div className="mt-4">
            <SearchBar
              value={search}
              onChange={setSearch}
            />
          </div>

        </div>
      </div>

      {/* MENU CONTENT */}

      <main className="max-w-6xl mx-auto px-4 sm:px-5 py-5">

        {/* CATEGORY TABS */}

        <section>
          <div className="flex items-center justify-between gap-3 mb-3">
            <h2 className="text-lg font-bold text-[#fff3e5]">
              Explore Menu
            </h2>

            <span className="text-xs text-[#c8aeb4]">
              {filteredItems.length} dishes
            </span>
          </div>

          <CategoryTabs
            selected={selectedCategory}
            onSelect={setSelectedCategory}
          />
        </section>

        {/* MENU ITEMS */}

        <section className="mt-7 pb-32">

          <div className="flex items-center gap-2 mb-4">
            <span className="h-5 w-1 rounded-full bg-[#e7bd68]" />

            <h2 className="text-xl font-extrabold text-[#fff3e5]">
              {search.trim()
                ? "Search Results"
                : selectedCategory === "All"
                  ? "Our Delicious Menu"
                  : selectedCategory}
            </h2>
          </div>

          {filteredItems.length > 0 ? (

            <div className="grid grid-cols-2 gap-3 sm:gap-5">

              {filteredItems.map((item) => (
                <FoodCard
                  key={item.id}
                  id={item.id}
                  name={item.name}
                  description={item.description}
                  price={item.price}
                  availability={getMenuAvailability(
                    item,
                    availabilityNow
                  )}
                />
              ))}

            </div>

          ) : (

            <div className="bg-[#35101a] border border-[#713044] rounded-2xl text-center py-14 px-5">

              <div className="text-5xl mb-4">
                🍽️
              </div>

              <h2 className="text-xl sm:text-2xl font-bold text-[#fff3e5]">
                No dishes found
              </h2>

              <p className="mt-3 text-sm text-[#c8aeb4]">
                Try another search or select a different category.
              </p>

              {search.trim() && (
                <button
                  type="button"
                  onClick={() => setSearch("")}
                  className="mt-5 bg-[#451421] hover:bg-[#5a1a2b] border border-[#e7bd68]/30 text-[#e7bd68] px-5 py-2.5 rounded-xl font-semibold transition"
                >
                  Clear Search
                </button>
              )}

            </div>

          )}

        </section>

      </main>

      {/* CART */}

      <CartSummary />

    </div>
  );
}

export default MenuPage;
