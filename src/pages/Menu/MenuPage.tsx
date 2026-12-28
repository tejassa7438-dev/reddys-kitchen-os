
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
import ChristmasTheme from "../../components/theme/ChristmasTheme";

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

  // Refresh availability automatically.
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

  // Search all categories when a search term is entered.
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

  if (customerAuthError) {
    return (
      <div className="min-h-screen bg-black text-white flex items-center justify-center px-6">
        <div className="text-center max-w-md">
          <div className="text-5xl mb-5">🍽️</div>

          <h1 className="text-2xl font-bold text-red-500">
            Customer Session Error
          </h1>

          <p className="text-gray-400 mt-3">
            {customerAuthError}
          </p>

          <button
            type="button"
            onClick={() => window.location.reload()}
            className="mt-6 bg-red-600 hover:bg-red-700 px-6 py-3 rounded-xl font-bold transition"
          >
            Reload Menu
          </button>
        </div>
      </div>
    );
  }

  if (!customerAuthReady || loading) {
    return (
      <div className="min-h-screen bg-black text-white flex items-center justify-center">
        <div className="text-center">
          <div className="text-5xl mb-5">🍽️</div>

          <h1 className="text-3xl font-bold text-red-600">
            {customerAuthReady
              ? "Loading Menu..."
              : "Preparing Your Menu..."}
          </h1>

          <p className="text-gray-400 mt-3">
            Please wait...
          </p>
        </div>
      </div>
    );
  }

  return (
    <ChristmasTheme variant="menu">
      <div className="min-h-screen bg-black text-white">

        {/* Sticky header and search bar */}
        <div className="sticky top-0 z-30 bg-black border-b border-zinc-800 shadow-lg">
          <div className="max-w-6xl mx-auto px-5 py-4">

            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div>
                <h1 className="text-3xl sm:text-4xl font-extrabold text-red-600">
                  🍽 REDDY'S KITCHEN
                </h1>

                <p className="text-gray-400 mt-1">
                  Fresh • Hygienic • Delicious
                </p>

                <p className="text-sm text-gray-500 mt-1">
                  Table {table}
                </p>
              </div>

              {activeOrderId && (
                <button
                  type="button"
                  onClick={() => navigate(`/track/${activeOrderId}`)}
                  className="bg-green-600 hover:bg-green-700 px-5 py-3 rounded-xl font-bold transition whitespace-nowrap"
                >
                  🛒 View Current Order
                </button>
              )}
            </div>

            {/* Search stays visible while scrolling */}
            <div className="mt-4">
              <SearchBar
                value={search}
                onChange={setSearch}
              />
            </div>

          </div>
        </div>

        <div className="max-w-6xl mx-auto px-5 py-5">

          {/* Category selection */}
          <div className="mt-2">
            <CategoryTabs
              selected={selectedCategory}
              onSelect={setSelectedCategory}
            />
          </div>

          {/* Menu items */}
          <div className="mt-8 grid grid-cols-2 gap-3 sm:gap-5 pb-32">
            {filteredItems.length > 0 ? (
              filteredItems.map((item) => (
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
              ))
            ) : (
              <div className="col-span-2 text-center py-16">
                <h2 className="text-2xl font-bold text-gray-400">
                  😔 No dishes found
                </h2>

                <p className="mt-3 text-gray-500">
                  Try another search or category.
                </p>
              </div>
            )}
          </div>

        </div>

        <CartSummary />
      </div>
    </ChristmasTheme>
  );
}

export default MenuPage;
