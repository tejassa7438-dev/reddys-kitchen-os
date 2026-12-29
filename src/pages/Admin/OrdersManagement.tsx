
import { useEffect, useMemo, useState } from "react";
import type {
  QueryDocumentSnapshot,
  DocumentData,
} from "firebase/firestore";
import toast from "react-hot-toast";

import AdminLayout from "../../components/admin/AdminLayout";
import Loading from "../../components/ui/Loading";
import Button from "../../components/ui/Button";

import { orderService } from "../../services/orderService";
import { activeOrderService } from "../../services/activeOrderService";
import { completedOrderHistoryService } from "../../services/completedOrderHistoryService";

import type { Order, OrderStatus } from "../../types/order";

function OrdersManagement() {
  const [activeOrders, setActiveOrders] = useState<Order[]>([]);
  const [completedOrders, setCompletedOrders] = useState<Order[]>([]);

  const [activeLoading, setActiveLoading] = useState(true);
  const [historyLoading, setHistoryLoading] = useState(false);

  const [historyPage, setHistoryPage] = useState(1);
  const [historyCursors, setHistoryCursors] = useState<
    (QueryDocumentSnapshot<DocumentData> | null)[]
  >([null]);
  const [historyLastDocument, setHistoryLastDocument] =
    useState<QueryDocumentSnapshot<DocumentData> | null>(null);
  const [historyHasMore, setHistoryHasMore] = useState(false);

  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<OrderStatus | "All">("All");
  const [tableFilter, setTableFilter] = useState("All");
  const [view, setView] = useState<"Active" | "History">("Active");

  useEffect(() => {
    const unsubscribe = activeOrderService.subscribe((data) => {
      setActiveOrders(data);
      setActiveLoading(false);
    });

    return unsubscribe;
  }, []);

  useEffect(() => {
    if (view !== "History") return;

    let cancelled = false;

    async function loadHistory() {
      setHistoryLoading(true);

      try {
        const cursor = historyCursors[historyPage - 1] ?? null;

        const result = await completedOrderHistoryService.getPage(
          20,
          cursor
        );

        if (cancelled) return;

        setCompletedOrders(result.orders);
        setHistoryLastDocument(result.lastDocument);
        setHistoryHasMore(result.hasMore);
      } catch (error) {
        console.error("Failed to load completed order history:", error);

        if (!cancelled) {
          toast.error("Failed to load order history");
          setCompletedOrders([]);
          setHistoryHasMore(false);
          setHistoryLastDocument(null);
        }
      } finally {
        if (!cancelled) {
          setHistoryLoading(false);
        }
      }
    }

    loadHistory();

    return () => {
      cancelled = true;
    };
  }, [view, historyPage, historyCursors]);

  const currentViewOrders =
    view === "Active" ? activeOrders : completedOrders;

  const tables = useMemo(() => {
    const uniqueTables = Array.from(
      new Set(
        currentViewOrders.map((order) => order.table.toString())
      )
    );

    return uniqueTables.sort((a, b) => Number(a) - Number(b));
  }, [currentViewOrders]);

  const filteredOrders = useMemo(() => {
    return currentViewOrders.filter((order) => {
      const searchText = search.toLowerCase();

      const matchesSearch =
        order.customerName.toLowerCase().includes(searchText) ||
        order.table.toString().includes(searchText) ||
        order.id.toLowerCase().includes(searchText);

      const matchesStatus =
        status === "All" || order.status === status;

      const matchesTable =
        tableFilter === "All" ||
        order.table.toString() === tableFilter;

      return matchesSearch && matchesStatus && matchesTable;
    });
  }, [currentViewOrders, search, status, tableFilter]);

  const completedRevenue = useMemo(() => {
    return completedOrders.reduce(
      (sum, order) => sum + order.total,
      0
    );
  }, [completedOrders]);

  function openActiveView() {
    setView("Active");
    setStatus("All");
    setSearch("");
    setTableFilter("All");
  }

  function openHistoryView() {
    setView("History");
    setStatus("All");
    setSearch("");
    setTableFilter("All");
    setHistoryPage(1);
    setHistoryCursors([null]);
  }

  function goToNextHistoryPage() {
    if (!historyHasMore || !historyLastDocument) return;

    setHistoryCursors((previous) => [
      ...previous.slice(0, historyPage),
      historyLastDocument,
    ]);

    setHistoryPage((previous) => previous + 1);
  }

  function goToPreviousHistoryPage() {
    if (historyPage <= 1) return;
    setHistoryPage((previous) => previous - 1);
  }

  async function updateStatus(
    id: string,
    newStatus: OrderStatus
  ) {
    try {
      await orderService.updateOrderStatus(id, newStatus);
      toast.success(`Order marked as ${newStatus}`);
    } catch (error) {
      console.error(error);
      toast.error("Failed to update order");
    }
  }

  async function deleteOrder(id: string) {
    if (!window.confirm("Delete this order?")) return;

    try {
      await orderService.deleteOrder(id);
      toast.success("Order deleted");

      if (view === "History") {
        setCompletedOrders((previous) =>
          previous.filter((order) => order.id !== id)
        );
      }
    } catch (error) {
      console.error(error);
      toast.error("Delete failed");
    }
  }

  function getOrderAge(createdAt: string) {
    const created = new Date(createdAt);
    const now = new Date();

    const difference = Math.max(
      0,
      now.getTime() - created.getTime()
    );

    const minutes = Math.floor(difference / 60000);

    if (minutes < 1) return "Just now";
    if (minutes < 60) return `${minutes} min ago`;

    const hours = Math.floor(minutes / 60);
    const remainingMinutes = minutes % 60;

    if (hours < 24) {
      return `${hours}h ${remainingMinutes}m ago`;
    }

    const days = Math.floor(hours / 24);
    return `${days}d ago`;
  }

  function getStatusClass(orderStatus: OrderStatus) {
    if (orderStatus === "Pending") {
      return "bg-amber-500/15 text-amber-300 border border-amber-500/40";
    }

    if (orderStatus === "Preparing") {
      return "bg-blue-500/15 text-blue-300 border border-blue-500/40";
    }

    if (orderStatus === "Ready") {
      return "bg-green-500/15 text-green-300 border border-green-500/40";
    }

    return "bg-[#713044]/40 text-[#e7bd68] border border-[#e7bd68]/30";
  }

  const panel =
    "bg-[#35101a] border border-[#713044] rounded-2xl shadow-lg shadow-black/20";

  const inputClass =
    "w-full min-w-0 bg-[#250910] text-[#fff3e5] border border-[#713044] rounded-xl px-4 py-3 outline-none focus:border-[#e7bd68] focus:ring-2 focus:ring-[#e7bd68]/20 placeholder:text-[#a98b94]";

  if (view === "Active" && activeLoading) {
    return <Loading />;
  }

  return (
    <AdminLayout title="Orders Management">
      <div className="space-y-7">
        <div>
          <p className="text-xs font-bold tracking-[0.2em] uppercase text-[#e7bd68] mb-2">
            Restaurant Operations
          </p>

          <h1 className="text-3xl md:text-4xl font-black text-[#fff3e5]">
            Orders Management
          </h1>

          <p className="text-[#c8aeb4] mt-2">
            Monitor orders, manage preparation and review completed orders.
          </p>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className={`${panel} p-5`}>
            <p className="text-sm text-[#c8aeb4]">Active Orders</p>
            <p className="text-3xl font-black text-amber-300 mt-2">
              {activeOrders.length}
            </p>
          </div>

          <div className={`${panel} p-5`}>
            <p className="text-sm text-[#c8aeb4]">
              Completed on This Page
            </p>
            <p className="text-3xl font-black text-green-300 mt-2">
              {view === "History" ? completedOrders.length : "—"}
            </p>
          </div>

          <div className={`${panel} p-5`}>
            <p className="text-sm text-[#c8aeb4]">
              {view === "History" ? "Page Revenue" : "Current View"}
            </p>
            <p className="text-3xl font-black text-[#e7bd68] mt-2">
              {view === "History"
                ? `₹${completedRevenue}`
                : "Active"}
            </p>
          </div>

          <div className={`${panel} p-5`}>
            <p className="text-sm text-[#c8aeb4]">History Page</p>
            <p className="text-3xl font-black text-[#fff3e5] mt-2">
              {view === "History" ? historyPage : "—"}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={openActiveView}
            className={`px-5 py-3 rounded-xl font-bold border transition ${
              view === "Active"
                ? "bg-gradient-to-r from-red-700 to-red-600 text-white border-red-400/30 shadow-lg shadow-red-950/30"
                : "bg-[#35101a] text-[#c8aeb4] border-[#713044] hover:text-[#fff3e5]"
            }`}
          >
            🟢 Active Orders
            <span className="ml-2 opacity-75">
              {activeOrders.length}
            </span>
          </button>

          <button
            type="button"
            onClick={openHistoryView}
            className={`px-5 py-3 rounded-xl font-bold border transition ${
              view === "History"
                ? "bg-gradient-to-r from-red-700 to-red-600 text-white border-red-400/30 shadow-lg shadow-red-950/30"
                : "bg-[#35101a] text-[#c8aeb4] border-[#713044] hover:text-[#fff3e5]"
            }`}
          >
            📋 Order History
          </button>
        </div>

        <div className={`${panel} p-5`}>
          <h2 className="text-lg font-bold text-[#fff3e5] mb-4">
            Search & Filter
          </h2>

          <div className="grid md:grid-cols-3 gap-4">
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search customer, table or order ID..."
              className={inputClass}
            />

            <select
              value={status}
              onChange={(e) =>
                setStatus(e.target.value as OrderStatus | "All")
              }
              className={inputClass}
            >
              <option value="All">All Statuses</option>

              {view === "Active" && (
                <>
                  <option value="Pending">Pending</option>
                  <option value="Preparing">Preparing</option>
                  <option value="Ready">Ready</option>
                </>
              )}

              {view === "History" && (
                <option value="Completed">Completed</option>
              )}
            </select>

            <select
              value={tableFilter}
              onChange={(e) => setTableFilter(e.target.value)}
              className={inputClass}
            >
              <option value="All">All Tables</option>

              {tables.map((table) => (
                <option key={table} value={table}>
                  Table #{table}
                </option>
              ))}
            </select>
          </div>

          <p className="mt-4 text-sm text-[#c8aeb4]">
            Showing{" "}
            <span className="font-bold text-[#e7bd68]">
              {filteredOrders.length}
            </span>{" "}
            {view === "Active" ? "active" : "completed"} orders
            {view === "History" && " on this page"}
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-2xl font-bold text-[#fff3e5]">
            {view === "Active" ? "Active Orders" : "Order History"}
          </h2>

          {view === "History" && (
            <p className="text-[#e7bd68] font-bold">
              Page Revenue: ₹{completedRevenue}
            </p>
          )}
        </div>

        {view === "History" && historyLoading ? (
          <Loading />
        ) : (
          <div className="space-y-6">
            {filteredOrders.length === 0 && (
              <div className={`${panel} p-10 text-center`}>
                <div className="text-5xl mb-4">
                  {view === "Active" ? "📦" : "📋"}
                </div>

                <p className="text-[#fff3e5] font-semibold">
                  {view === "Active"
                    ? "No active orders."
                    : "No completed orders on this page."}
                </p>

                <p className="text-sm text-[#c8aeb4] mt-2">
                  Orders matching your filters will appear here.
                </p>
              </div>
            )}

            {filteredOrders.map((order) => (
              <div
                key={order.id}
                className={`${panel} p-5 md:p-6`}
              >
                <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5">
                  <div>
                    <div className="flex flex-wrap items-center gap-3">
                      <h2 className="text-2xl font-black text-[#fff3e5]">
                        Table #{order.table}
                      </h2>

                      <span
                        className={`px-3 py-1 rounded-full text-sm font-bold ${getStatusClass(
                          order.status
                        )}`}
                      >
                        {order.status}
                      </span>
                    </div>

                    <p className="text-[#e7bd68] font-semibold mt-2">
                      {order.customerName}
                    </p>

                    {order.phone && (
                      <p className="text-sm text-[#c8aeb4] mt-1">
                        📞 {order.phone}
                      </p>
                    )}

                    <div className="flex flex-wrap gap-4 mt-3 text-sm text-[#a98b94]">
                      <span>
                        🕒 {new Date(order.createdAt).toLocaleString()}
                      </span>

                      <span>
                        ⏱ {getOrderAge(order.createdAt)}
                      </span>
                    </div>
                  </div>

                  <div className="lg:text-right bg-[#250910]/60 rounded-xl border border-[#713044]/60 p-4">
                    <p className="text-[#c8aeb4] text-sm">
                      Order Total
                    </p>

                    <p className="text-3xl font-black text-[#e7bd68] mt-1">
                      ₹{order.total}
                    </p>
                  </div>
                </div>

                <div className="border-t border-[#713044] mt-6 pt-6">
                  <h3 className="font-bold text-lg text-[#fff3e5] mb-3">
                    Ordered Items
                  </h3>

                  <div className="space-y-3">
                    {order.items.map((item) => (
                      <div
                        key={item.id}
                        className="flex justify-between items-center gap-3 bg-[#451421] border border-[#713044]/50 rounded-xl px-4 py-3"
                      >
                        <div>
                          <p className="font-semibold text-[#fff3e5]">
                            {item.name}
                          </p>

                          <p className="text-sm text-[#c8aeb4]">
                            ₹{item.price} × {item.quantity}
                          </p>
                        </div>

                        <p className="font-bold text-[#e7bd68] shrink-0">
                          ₹{item.price * item.quantity}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>

                {order.batches && order.batches.length > 0 && (
                  <div className="border-t border-[#713044] mt-6 pt-6">
                    <h3 className="font-bold text-lg text-[#fff3e5] mb-3">
                      Order Batches
                    </h3>

                    <div className="space-y-3">
                      {order.batches.map((batch, index) => (
                        <div
                          key={batch.id}
                          className="bg-[#250910]/60 border border-[#713044]/60 rounded-xl p-4"
                        >
                          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
                            <div>
                              <p className="font-bold text-[#fff3e5]">
                                Batch {index + 1}
                              </p>

                              <p className="text-sm text-[#a98b94] mt-1">
                                {new Date(
                                  batch.createdAt
                                ).toLocaleString()}
                              </p>
                            </div>

                            <span
                              className={`px-3 py-1 rounded-full text-sm font-bold w-fit ${getStatusClass(
                                batch.status
                              )}`}
                            >
                              {batch.status}
                            </span>
                          </div>

                          <div className="mt-4 space-y-2">
                            {batch.items.map((item) => (
                              <div
                                key={item.id}
                                className="flex justify-between gap-3 text-sm text-[#c8aeb4]"
                              >
                                <span>
                                  {item.quantity} × {item.name}
                                </span>

                                <span className="text-[#e7bd68] shrink-0">
                                  ₹{item.price * item.quantity}
                                </span>
                              </div>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {order.instructions && (
                  <div className="mt-6 rounded-xl bg-[#451421] border border-[#713044]/60 p-4">
                    <p className="text-sm text-[#e7bd68] font-semibold mb-1">
                      Special Instructions
                    </p>

                    <p className="text-[#fff3e5]">
                      {order.instructions}
                    </p>
                  </div>
                )}

                <div className="border-t border-[#713044] mt-6 pt-6">
                  {view === "Active" ? (
                    <>
                      <p className="text-sm text-[#c8aeb4] mb-3">
                        Change Order Status
                      </p>

                      <div className="flex flex-wrap gap-3">
                        <Button
                          variant="secondary"
                          onClick={() =>
                            updateStatus(order.id, "Pending")
                          }
                        >
                          Pending
                        </Button>

                        <Button
                          variant="primary"
                          onClick={() =>
                            updateStatus(order.id, "Preparing")
                          }
                        >
                          Preparing
                        </Button>

                        <Button
                          variant="success"
                          onClick={() =>
                            updateStatus(order.id, "Ready")
                          }
                        >
                          Ready
                        </Button>

                        <Button
                          variant="secondary"
                          onClick={() =>
                            updateStatus(order.id, "Completed")
                          }
                        >
                          Completed
                        </Button>

                        <Button
                          variant="danger"
                          onClick={() => deleteOrder(order.id)}
                        >
                          Delete
                        </Button>
                      </div>
                    </>
                  ) : (
                    <Button
                      variant="danger"
                      onClick={() => deleteOrder(order.id)}
                    >
                      Delete Record
                    </Button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}

        {view === "History" && !historyLoading && (
          <div className={`${panel} p-5 flex flex-wrap items-center justify-between gap-4`}>
            <p className="text-sm text-[#c8aeb4]">
              Page {historyPage} · Showing up to 20 completed orders
            </p>

            <div className="flex gap-3">
              <Button
                variant="secondary"
                disabled={historyPage <= 1}
                onClick={goToPreviousHistoryPage}
              >
                Previous
              </Button>

              <Button
                variant="primary"
                disabled={!historyHasMore || !historyLastDocument}
                onClick={goToNextHistoryPage}
              >
                Next
              </Button>
            </div>
          </div>
        )}
      </div>
    </AdminLayout>
  );
}

export default OrdersManagement;
