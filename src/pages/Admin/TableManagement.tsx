
import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import toast from "react-hot-toast";

import {
  Table2,
  Clock3,
  User,
  IndianRupee,
  Package,
  CheckCircle,
  CreditCard,
} from "lucide-react";

import AdminLayout from "../../components/admin/AdminLayout";
import Loading from "../../components/ui/Loading";

import { orderService } from "../../services/orderService";

import { db } from "../../services/firebase";
import {
  collection,
  onSnapshot,
} from "firebase/firestore";

import type { Order } from "../../types/order";

type TableStatus =
  | "Available"
  | "Pending"
  | "Preparing"
  | "Ready"
  | "Payment Pending"
  | "Paid";

type TableInfo = {
  table: number;
  status: TableStatus;
  order: Order | null;
};

function TableManagement() {
  const navigate = useNavigate();

  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [clearingTable, setClearingTable] =
    useState<number | null>(null);

  const [tableClearedAt, setTableClearedAt] =
    useState<Record<number, string>>({});

  const totalTables = 12;

  useEffect(() => {
    const unsubscribe = orderService.subscribeToOrders(
      (data) => {
        setOrders(data);
        setLoading(false);
      }
    );

    return unsubscribe;
  }, []);

  useEffect(() => {
    const tableStateQuery = collection(db, "tableState");

    return onSnapshot(
      tableStateQuery,
      (snapshot) => {
        const next: Record<number, string> = {};

        snapshot.docs.forEach((tableDoc) => {
          const data = tableDoc.data();

          if (
            data.status === "Available" &&
            typeof data.table === "number" &&
            typeof data.clearedAt === "string"
          ) {
            next[data.table] = data.clearedAt;
          }
        });

        setTableClearedAt(next);
      },
      (error) => {
        console.error(
          "Table state subscription error:",
          error
        );
      }
    );
  }, []);

  const tables = useMemo(() => {
    const result: TableInfo[] = [];

    for (
      let tableNumber = 1;
      tableNumber <= totalTables;
      tableNumber++
    ) {
      const activeOrders = orders.filter((order) => {
        const cleared =
          (order as Order & {
            tableCleared?: boolean;
          }).tableCleared === true;

        const clearedAt = tableClearedAt[tableNumber];

        return (
          Number(order.table) === tableNumber &&
          !cleared &&
          (
            !clearedAt ||
            new Date(order.createdAt).getTime() >
              new Date(clearedAt).getTime()
          )
        );
      });

      const latestOrder =
        activeOrders.length > 0
          ? [...activeOrders].sort(
              (a, b) =>
                new Date(b.createdAt).getTime() -
                new Date(a.createdAt).getTime()
            )[0]
          : null;

      let tableStatus: TableStatus = "Available";

      if (latestOrder) {
        if (latestOrder.paymentStatus === "Paid") {
          tableStatus = "Paid";
        } else if (latestOrder.status === "Completed") {
          tableStatus = "Payment Pending";
        } else if (latestOrder.status === "Pending") {
          tableStatus = "Pending";
        } else if (latestOrder.status === "Preparing") {
          tableStatus = "Preparing";
        } else if (latestOrder.status === "Ready") {
          tableStatus = "Ready";
        }
      }

      result.push({
        table: tableNumber,
        status: tableStatus,
        order: latestOrder,
      });
    }

    return result;
  }, [orders, tableClearedAt]);

  const counts = useMemo(() => {
    return {
      available: tables.filter(
        (table) => table.status === "Available"
      ).length,

      pending: tables.filter(
        (table) => table.status === "Pending"
      ).length,

      preparing: tables.filter(
        (table) => table.status === "Preparing"
      ).length,

      ready: tables.filter(
        (table) => table.status === "Ready"
      ).length,

      paymentPending: tables.filter(
        (table) => table.status === "Payment Pending"
      ).length,

      paid: tables.filter(
        (table) => table.status === "Paid"
      ).length,
    };
  }, [tables]);

  function getStatusClass(status: TableStatus) {
    switch (status) {
      case "Available":
        return {
          card: "border-green-500/30 bg-green-950/20",
          badge:
            "bg-green-500/15 text-green-300 border border-green-500/40",
          icon: "bg-green-500/15 text-green-300",
        };

      case "Pending":
        return {
          card: "border-amber-500/30 bg-amber-950/20",
          badge:
            "bg-amber-500/15 text-amber-300 border border-amber-500/40",
          icon: "bg-amber-500/15 text-amber-300",
        };

      case "Preparing":
        return {
          card: "border-orange-500/30 bg-orange-950/20",
          badge:
            "bg-orange-500/15 text-orange-300 border border-orange-500/40",
          icon: "bg-orange-500/15 text-orange-300",
        };

      case "Ready":
        return {
          card: "border-blue-500/30 bg-blue-950/20",
          badge:
            "bg-blue-500/15 text-blue-300 border border-blue-500/40",
          icon: "bg-blue-500/15 text-blue-300",
        };

      case "Payment Pending":
        return {
          card: "border-amber-500/30 bg-amber-950/20",
          badge:
            "bg-amber-500/15 text-amber-300 border border-amber-500/40",
          icon: "bg-amber-500/15 text-amber-300",
        };

      case "Paid":
        return {
          card: "border-purple-500/30 bg-purple-950/20",
          badge:
            "bg-purple-500/15 text-purple-300 border border-purple-500/40",
          icon: "bg-purple-500/15 text-purple-300",
        };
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
    const remaining = minutes % 60;

    if (hours < 24) {
      return `${hours}h ${remaining}m ago`;
    }

    const days = Math.floor(hours / 24);
    return `${days}d ago`;
  }

  function openOrder(order: Order) {
    navigate(`/admin/orders?order=${order.id}`);
  }

  function goToBilling() {
    navigate("/admin/billing");
  }

  async function clearTable(tableNumber: number) {
    const confirmed = window.confirm(
      `Clear Table ${tableNumber}?\n\nThis will complete the paid order and make the table available.`
    );

    if (!confirmed) return;

    try {
      setClearingTable(tableNumber);

      await orderService.clearTable(tableNumber);

      toast.success(
        `Table ${tableNumber} is now available`
      );
    } catch (error) {
      console.error("Clear table error:", error);

      toast.error(
        error instanceof Error
          ? error.message
          : "Failed to clear table"
      );
    } finally {
      setClearingTable(null);
    }
  }

  if (loading) {
    return <Loading />;
  }

  const panel =
    "bg-[#35101a] border border-[#713044] rounded-2xl shadow-lg shadow-black/20";

  const summaryCards = [
    {
      label: "Available",
      value: counts.available,
      color: "text-green-300",
      icon: "🟢",
    },
    {
      label: "Pending",
      value: counts.pending,
      color: "text-amber-300",
      icon: "🟡",
    },
    {
      label: "Preparing",
      value: counts.preparing,
      color: "text-orange-300",
      icon: "🔥",
    },
    {
      label: "Ready",
      value: counts.ready,
      color: "text-blue-300",
      icon: "🔵",
    },
    {
      label: "Payment Pending",
      value: counts.paymentPending,
      color: "text-amber-300",
      icon: "💳",
    },
    {
      label: "Paid / Clear",
      value: counts.paid,
      color: "text-purple-300",
      icon: "✓",
    },
  ];

  return (
    <AdminLayout title="Table Management">
      <div className="space-y-7">

        {/* HEADER */}

        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-5">
          <div>
            <p className="text-xs font-bold tracking-[0.2em] uppercase text-[#e7bd68] mb-2">
              Restaurant Operations
            </p>

            <h1 className="text-3xl md:text-4xl font-black text-[#fff3e5]">
              Table Settlement
            </h1>

            <p className="text-[#c8aeb4] mt-2">
              Manage all 12 restaurant tables and settle completed bills.
            </p>
          </div>

          <div className="flex items-center gap-2 text-sm text-green-300 bg-green-500/10 border border-green-500/30 rounded-full px-4 py-2 w-fit">
            <span className="w-2 h-2 rounded-full bg-green-400 animate-pulse" />
            Live Updates
          </div>
        </div>

        {/* SUMMARY */}

        <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-4">
          {summaryCards.map((card) => (
            <div
              key={card.label}
              className={`${panel} p-4 md:p-5`}
            >
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs md:text-sm text-[#c8aeb4]">
                  {card.label}
                </p>

                <span className="text-lg">
                  {card.icon}
                </span>
              </div>

              <p
                className={`text-3xl font-black mt-3 ${card.color}`}
              >
                {card.value}
              </p>
            </div>
          ))}
        </div>

        {/* LEGEND */}

        <div className={`${panel} p-4`}>
          <p className="text-xs uppercase tracking-wider text-[#e7bd68] font-bold mb-3">
            Table Status Guide
          </p>

          <div className="flex flex-wrap gap-x-5 gap-y-3">
            {[
              ["bg-green-400", "Available"],
              ["bg-amber-400", "Pending"],
              ["bg-orange-400", "Preparing"],
              ["bg-blue-400", "Ready"],
              ["bg-yellow-300", "Payment Pending"],
              ["bg-purple-400", "Paid / Clear"],
            ].map(([color, label]) => (
              <div
                key={label}
                className="flex items-center gap-2 text-sm text-[#c8aeb4]"
              >
                <span
                  className={`w-2.5 h-2.5 rounded-full ${color}`}
                />
                {label}
              </div>
            ))}
          </div>
        </div>

        {/* TABLE GRID */}

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
          {tables.map((table) => {
            const colors = getStatusClass(table.status);
            const order = table.order;

            const itemCount = order
              ? order.items.reduce(
                  (total, item) => total + item.quantity,
                  0
                )
              : 0;

            return (
              <div
                key={table.table}
                className={`bg-[#35101a] border rounded-2xl p-5 shadow-lg shadow-black/20 transition-all duration-200 hover:-translate-y-0.5 ${colors.card}`}
              >
                {/* TABLE HEADER */}

                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div
                      className={`p-3 rounded-xl ${colors.icon}`}
                    >
                      <Table2 size={24} />
                    </div>

                    <div>
                      <h2 className="text-2xl font-black text-[#fff3e5]">
                        Table #{table.table}
                      </h2>

                      <p className="text-xs text-[#a98b94]">
                        Restaurant Table
                      </p>
                    </div>
                  </div>

                  <span
                    className={`px-3 py-1 rounded-full text-xs font-bold whitespace-nowrap ${colors.badge}`}
                  >
                    {table.status}
                  </span>
                </div>

                {/* AVAILABLE */}

                {!order && (
                  <div className="mt-8 text-center py-5">
                    <div className="text-4xl mb-3">
                      🟢
                    </div>

                    <p className="text-green-300 font-bold">
                      Table Available
                    </p>

                    <p className="text-[#a98b94] text-sm mt-1">
                      Ready for customers
                    </p>
                  </div>
                )}

                {/* ACTIVE ORDER */}

                {order && (
                  <div className="mt-6">
                    <div className="space-y-3">
                      <div className="flex items-center gap-2 text-[#fff3e5]">
                        <User
                          size={17}
                          className="text-[#e7bd68]"
                        />
                        <span>{order.customerName}</span>
                      </div>

                      <div className="flex items-center gap-2 text-[#fff3e5]">
                        <IndianRupee
                          size={17}
                          className="text-[#e7bd68]"
                        />
                        <span>₹{order.total}</span>
                      </div>

                      <div className="flex items-center gap-2 text-[#c8aeb4]">
                        <Package
                          size={17}
                          className="text-blue-300"
                        />
                        <span>
                          {itemCount} item
                          {itemCount === 1 ? "" : "s"}
                        </span>
                      </div>

                      <div className="flex items-center gap-2 text-sm text-[#a98b94]">
                        <Clock3 size={16} />
                        <span>
                          {getOrderAge(order.createdAt)}
                        </span>
                      </div>
                    </div>

                    {/* PAYMENT PENDING */}

                    {table.status === "Payment Pending" && (
                      <div className="mt-5 bg-amber-500/10 border border-amber-500/30 rounded-xl p-4">
                        <div className="flex items-center gap-2 text-amber-300 font-bold">
                          <CreditCard size={19} />
                          Payment Pending
                        </div>

                        <p className="text-[#c8aeb4] text-sm mt-2">
                          Order served. Collect ₹{order.total} from the customer.
                        </p>
                      </div>
                    )}

                    {/* PAID */}

                    {table.status === "Paid" && (
                      <div className="mt-5 bg-purple-500/10 border border-purple-500/30 rounded-xl p-4">
                        <div className="flex items-center gap-2 text-purple-300 font-bold">
                          <CheckCircle size={19} />
                          Payment Completed
                        </div>

                        <p className="text-[#c8aeb4] text-sm mt-2">
                          {order.paymentMethod
                            ? `${order.paymentMethod} payment`
                            : "Payment completed"}
                        </p>
                      </div>
                    )}

                    {/* ACTIONS */}

                    <div className="mt-5 space-y-2">
                      <button
                        type="button"
                        onClick={() => openOrder(order)}
                        className="w-full bg-[#451421] hover:bg-[#5a1a2b] border border-[#713044] text-[#fff3e5] rounded-xl py-3 font-semibold transition"
                      >
                        View Order
                      </button>

                      {order.paymentStatus !== "Paid" && (
                        <button
                          type="button"
                          onClick={goToBilling}
                          className="w-full flex items-center justify-center gap-2 bg-blue-700 hover:bg-blue-600 text-white rounded-xl py-3 font-bold transition"
                        >
                          <CreditCard size={18} />
                          Go to Billing
                        </button>
                      )}

                      {order.paymentStatus === "Paid" && (
                        <button
                          type="button"
                          onClick={() => clearTable(table.table)}
                          disabled={clearingTable === table.table}
                          className="w-full flex items-center justify-center gap-2 bg-green-700 hover:bg-green-600 disabled:bg-[#451421] disabled:text-[#a98b94] text-white rounded-xl py-3 font-bold transition"
                        >
                          <CheckCircle size={18} />

                          {clearingTable === table.table
                            ? "Clearing..."
                            : "Clear Table"}
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </AdminLayout>
  );
}

export default TableManagement;
