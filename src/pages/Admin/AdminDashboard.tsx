
import { useEffect, useMemo, useState } from "react";

import {
  UtensilsCrossed,
  ClipboardList,
  Clock3,
  ChefHat,
  CheckCircle,
  IndianRupee,
  TrendingUp,
  Trophy,
  Table2,
  CreditCard,
  AlertCircle,
} from "lucide-react";

import AdminLayout from "../../components/admin/AdminLayout";
import Loading from "../../components/ui/Loading";
import StatCard from "../../components/ui/StatCard";

import { menuService } from "../../services/menuService";
import { dashboardService } from "../../services/dashboardService";

import type { MenuItem } from "../../types/menu";
import type { Order } from "../../types/order";

function AdminDashboard() {
  const [menu, setMenu] = useState<MenuItem[]>([]);
  const [activeOrders, setActiveOrders] = useState<Order[]>([]);
  const [todayOrders, setTodayOrders] = useState<Order[]>([]);
  const [unpaidOrders, setUnpaidOrders] = useState<Order[]>([]);
  const [recentOrders, setRecentOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsubMenu = menuService.subscribe((items) => {
      setMenu(items);
    });

    const unsubDashboard = dashboardService.subscribe((data) => {
      setActiveOrders(data.activeOrders);
      setTodayOrders(data.todayOrders);
      setUnpaidOrders(data.unpaidOrders);
      setRecentOrders(data.recentOrders);
      setLoading(false);
    });

    return () => {
      unsubMenu();
      unsubDashboard();
    };
  }, []);

  const analytics = useMemo(() => {
    const paidOrders = todayOrders.filter(
      (order) => order.paymentStatus === "Paid"
    );

    const pending = activeOrders.filter(
      (order) => order.status === "Pending"
    ).length;

    const preparing = activeOrders.filter(
      (order) => order.status === "Preparing"
    ).length;

    const ready = activeOrders.filter(
      (order) => order.status === "Ready"
    ).length;

    const servedToday = todayOrders.filter(
      (order) => order.status === "Completed"
    ).length;

    const todayRevenue = paidOrders.reduce(
      (sum, order) => sum + order.total,
      0
    );

    const cashRevenue = paidOrders
      .filter((order) => order.paymentMethod === "Cash")
      .reduce((sum, order) => sum + order.total, 0);

    const upiRevenue = paidOrders
      .filter((order) => order.paymentMethod === "UPI")
      .reduce((sum, order) => sum + order.total, 0);

    const averageOrderValue =
      paidOrders.length > 0
        ? Math.round(todayRevenue / paidOrders.length)
        : 0;

    const itemSales: Record<
      string,
      {
        name: string;
        quantity: number;
        revenue: number;
      }
    > = {};

    paidOrders.forEach((order) => {
      order.items.forEach((item) => {
        if (!itemSales[item.id]) {
          itemSales[item.id] = {
            name: item.name,
            quantity: 0,
            revenue: 0,
          };
        }

        itemSales[item.id].quantity += item.quantity;
        itemSales[item.id].revenue +=
          item.price * item.quantity;
      });
    });

    const bestSellers = Object.values(itemSales)
      .sort((a, b) => b.quantity - a.quantity)
      .slice(0, 5);

    const tableSales: Record<
      string,
      {
        table: string;
        orders: number;
        revenue: number;
      }
    > = {};

    paidOrders.forEach((order) => {
      const table = order.table.toString();

      if (!tableSales[table]) {
        tableSales[table] = {
          table,
          orders: 0,
          revenue: 0,
        };
      }

      tableSales[table].orders += 1;
      tableSales[table].revenue += order.total;
    });

    const topTables = Object.values(tableSales)
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 5);

    const occupiedTables = new Set(
      activeOrders.map((order) => order.table)
    );

    const paymentPendingValue = unpaidOrders.reduce(
      (sum, order) => sum + order.total,
      0
    );

    return {
      paidOrders,
      pending,
      preparing,
      ready,
      servedToday,
      active: activeOrders.length,
      paymentPending: unpaidOrders,
      paymentPendingValue,
      todayRevenue,
      cashRevenue,
      upiRevenue,
      averageOrderValue,
      bestSellers,
      topTables,
      occupiedTables,
      recent: recentOrders,
    };
  }, [
    activeOrders,
    todayOrders,
    unpaidOrders,
    recentOrders,
  ]);

  if (loading) {
    return <Loading />;
  }

  const panel =
    "bg-[#35101a] border border-[#713044] rounded-2xl p-5 sm:p-6 shadow-lg shadow-black/20";

  const smallPanel =
    "bg-[#451421] border border-[#713044]/70 rounded-xl p-4";

  const actionCard =
    "block bg-[#35101a] border border-[#713044] rounded-2xl p-5 sm:p-6 hover:bg-[#451421] hover:border-[#e7bd68]/60 transition-all duration-200";

  return (
    <AdminLayout title="Dashboard">
      <div className="space-y-9 text-[#fff3e5]">

        {/* HEADER */}

        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-2">
              <span className="h-2 w-2 rounded-full bg-green-400 animate-pulse" />
              <span className="text-xs font-bold tracking-[0.2em] uppercase text-green-400">
                Live Dashboard
              </span>
            </div>

            <h1 className="text-3xl sm:text-4xl font-black text-[#fff3e5]">
              Restaurant Overview
            </h1>

            <p className="text-[#c8aeb4] mt-2">
              Live overview of REDDY'S KITCHEN.
            </p>
          </div>

          <div className="bg-[#35101a] border border-[#713044] rounded-xl px-4 py-3 text-sm text-[#e7bd68]">
            <span className="font-semibold">Today</span>
            <span className="mx-2 text-[#713044]">•</span>
            {new Date().toLocaleDateString("en-IN", {
              weekday: "long",
              day: "numeric",
              month: "long",
            })}
          </div>
        </div>

        {/* MAIN STATS */}

        <section>
          <div className="flex items-center gap-2 mb-4">
            <span className="w-1 h-6 rounded-full bg-[#e7bd68]" />
            <h2 className="text-xl font-bold">Business Summary</h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            <StatCard
              title="Menu Items"
              value={menu.length}
              color="bg-red-700"
              icon={<UtensilsCrossed />}
            />

            <StatCard
              title="Today's Orders"
              value={todayOrders.length}
              color="bg-blue-700"
              icon={<ClipboardList />}
            />

            <StatCard
              title="Today's Revenue"
              value={analytics.todayRevenue}
              color="bg-green-700"
              icon={<IndianRupee />}
            />

            <StatCard
              title="Average Paid Bill"
              value={analytics.averageOrderValue}
              color="bg-purple-700"
              icon={<TrendingUp />}
            />
          </div>
        </section>

        {/* LIVE OPERATIONS */}

        <section>
          <div className="flex items-center justify-between gap-3 mb-5">
            <div>
              <h2 className="text-2xl font-bold">Live Operations</h2>
              <p className="text-[#c8aeb4] text-sm mt-1">
                Current restaurant activity
              </p>
            </div>

            <a
              href="/kitchen"
              className="text-[#e7bd68] hover:text-[#fff3e5] font-semibold text-sm"
            >
              Open Kitchen →
            </a>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3">
            {[
              {
                label: "Pending",
                value: analytics.pending,
                icon: <Clock3 />,
                color: "text-amber-300",
                bg: "bg-amber-500/10",
              },
              {
                label: "Preparing",
                value: analytics.preparing,
                icon: <ChefHat />,
                color: "text-orange-300",
                bg: "bg-orange-500/10",
              },
              {
                label: "Ready",
                value: analytics.ready,
                icon: <CheckCircle />,
                color: "text-green-300",
                bg: "bg-green-500/10",
              },
              {
                label: "Served Today",
                value: analytics.servedToday,
                icon: <CheckCircle />,
                color: "text-purple-300",
                bg: "bg-purple-500/10",
              },
              {
                label: "Active",
                value: analytics.active,
                icon: <ClipboardList />,
                color: "text-blue-300",
                bg: "bg-blue-500/10",
              },
              {
                label: "Payment Due",
                value: analytics.paymentPending.length,
                icon: <CreditCard />,
                color: "text-red-300",
                bg: "bg-red-500/10",
              },
            ].map((item) => (
              <div
                key={item.label}
                className={`
                  ${panel}
                  p-4 sm:p-5
                  hover:border-[#e7bd68]/50
                  transition-colors
                `}
              >
                <div
                  className={`${item.bg} ${item.color} w-10 h-10 rounded-xl flex items-center justify-center`}
                >
                  {item.icon}
                </div>

                <p className="text-[#c8aeb4] mt-4 text-sm">
                  {item.label}
                </p>

                <p className={`text-3xl font-black mt-1 ${item.color}`}>
                  {item.value}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* TABLE STATUS + PAYMENT OVERVIEW */}

        <section className="grid lg:grid-cols-2 gap-5">

          {/* TABLE STATUS */}

          <div className={panel}>
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-xl font-bold">Table Status</h2>
                <p className="text-[#c8aeb4] text-sm mt-1">
                  12 restaurant tables
                </p>
              </div>

              <div className="bg-blue-500/10 text-blue-300 p-3 rounded-xl">
                <Table2 size={26} />
              </div>
            </div>

            <div className="mt-6 grid grid-cols-4 sm:grid-cols-6 gap-3">
              {Array.from(
                { length: 12 },
                (_, index) => index + 1
              ).map((table) => {
                const occupied =
                  analytics.occupiedTables.has(table);

                return (
                  <div
                    key={table}
                    className={`rounded-xl p-3 text-center border ${
                      occupied
                        ? "bg-red-500/10 border-red-500/40"
                        : "bg-green-500/10 border-green-500/40"
                    }`}
                  >
                    <div className="font-black text-lg">{table}</div>

                    <div
                      className={`text-xs mt-1 font-semibold ${
                        occupied
                          ? "text-red-300"
                          : "text-green-300"
                      }`}
                    >
                      {occupied ? "Busy" : "Free"}
                    </div>
                  </div>
                );
              })}
            </div>

            <a
              href="/admin/tables"
              className="block mt-5 text-center bg-[#650d1c] hover:bg-[#8f1028] border border-[#713044] rounded-xl py-3 font-semibold text-[#fff3e5] transition"
            >
              Manage Tables →
            </a>
          </div>

          {/* PAYMENT STATUS */}

          <div className={panel}>
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-xl font-bold">Payment Overview</h2>
                <p className="text-[#c8aeb4] text-sm mt-1">
                  Today's paid revenue
                </p>
              </div>

              <div className="bg-green-500/10 text-green-300 p-3 rounded-xl">
                <CreditCard size={26} />
              </div>
            </div>

            <div className="mt-6 grid grid-cols-2 gap-3">
              <div className={smallPanel}>
                <p className="text-[#c8aeb4] text-sm">Cash</p>
                <p className="text-2xl font-black text-green-300 mt-2">
                  ₹{analytics.cashRevenue}
                </p>
              </div>

              <div className={smallPanel}>
                <p className="text-[#c8aeb4] text-sm">UPI</p>
                <p className="text-2xl font-black text-blue-300 mt-2">
                  ₹{analytics.upiRevenue}
                </p>
              </div>
            </div>

            <div className="mt-4 bg-red-950/40 border border-red-800/60 rounded-xl p-4">
              <div className="flex items-center gap-3">
                <AlertCircle className="text-red-300 shrink-0" />

                <div>
                  <p className="font-bold">
                    {analytics.paymentPending.length} payment
                    {analytics.paymentPending.length === 1 ? "" : "s"} pending
                  </p>

                  <p className="text-sm text-[#c8aeb4] mt-1">
                    Orders awaiting payment
                  </p>

                  <p className="text-sm text-red-300 mt-1 font-semibold">
                    Pending value: ₹{analytics.paymentPendingValue}
                  </p>
                </div>
              </div>
            </div>

            <a
              href="/admin/billing"
              className="block mt-5 text-center bg-gradient-to-r from-red-700 to-red-600 hover:from-red-600 hover:to-red-500 rounded-xl py-3 font-bold text-white transition"
            >
              Open Billing →
            </a>
          </div>
        </section>

        {/* TODAY'S PERFORMANCE */}

        <section>
          <h2 className="text-2xl font-bold mb-5">
            Today's Performance
          </h2>

          <div className="grid md:grid-cols-3 gap-4">
            <div className={panel}>
              <p className="text-[#c8aeb4]">Paid Orders</p>
              <p className="text-4xl font-black text-green-300 mt-3">
                {analytics.paidOrders.length}
              </p>
            </div>

            <div className={panel}>
              <p className="text-[#c8aeb4]">Paid Revenue</p>
              <p className="text-4xl font-black text-[#e7bd68] mt-3">
                ₹{analytics.todayRevenue}
              </p>
            </div>

            <div className={panel}>
              <p className="text-[#c8aeb4]">Orders Today</p>
              <p className="text-4xl font-black text-blue-300 mt-3">
                {todayOrders.length}
              </p>
            </div>
          </div>
        </section>

        {/* BEST SELLERS + TOP TABLES */}

        <section className="grid lg:grid-cols-2 gap-5">

          {/* BEST SELLERS */}

          <div className={panel}>
            <div className="flex items-center gap-3 mb-6">
              <div className="bg-amber-500/10 text-amber-300 p-3 rounded-xl">
                <Trophy />
              </div>

              <div>
                <h2 className="text-xl font-bold">Best Sellers</h2>
                <p className="text-[#c8aeb4] text-sm">
                  Based on paid orders today
                </p>
              </div>
            </div>

            {analytics.bestSellers.length === 0 ? (
              <div className="text-center py-10 text-[#c8aeb4]">
                No paid sales today.
              </div>
            ) : (
              <div className="space-y-3">
                {analytics.bestSellers.map((item, index) => (
                  <div
                    key={item.name}
                    className="flex items-center gap-4 bg-[#451421] border border-[#713044]/60 rounded-xl p-4"
                  >
                    <div className="w-10 h-10 shrink-0 rounded-full bg-[#650d1c] border border-[#e7bd68]/30 flex items-center justify-center font-black text-[#e7bd68]">
                      {index + 1}
                    </div>

                    <div className="flex-1 min-w-0">
                      <p className="font-bold truncate">{item.name}</p>
                      <p className="text-sm text-[#c8aeb4]">
                        {item.quantity} sold
                      </p>
                    </div>

                    <p className="font-black text-[#e7bd68] whitespace-nowrap">
                      ₹{item.revenue}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* TOP TABLES */}

          <div className={panel}>
            <div className="flex items-center gap-3 mb-6">
              <div className="bg-blue-500/10 text-blue-300 p-3 rounded-xl">
                <Table2 />
              </div>

              <div>
                <h2 className="text-xl font-bold">Top Tables</h2>
                <p className="text-[#c8aeb4] text-sm">
                  Today's paid sales
                </p>
              </div>
            </div>

            {analytics.topTables.length === 0 ? (
              <div className="text-center py-10 text-[#c8aeb4]">
                No paid sales today.
              </div>
            ) : (
              <div className="space-y-3">
                {analytics.topTables.map((table, index) => (
                  <div
                    key={table.table}
                    className="flex items-center gap-4 bg-[#451421] border border-[#713044]/60 rounded-xl p-4"
                  >
                    <div className="w-10 h-10 shrink-0 rounded-full bg-[#650d1c] border border-[#e7bd68]/30 flex items-center justify-center font-black text-[#e7bd68]">
                      {index + 1}
                    </div>

                    <div className="flex-1">
                      <p className="font-bold">
                        Table #{table.table}
                      </p>
                      <p className="text-sm text-[#c8aeb4]">
                        {table.orders} paid order
                        {table.orders === 1 ? "" : "s"}
                      </p>
                    </div>

                    <p className="font-black text-green-300">
                      ₹{table.revenue}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* QUICK ACTIONS */}

        <section>
          <h2 className="text-2xl font-bold mb-5">Quick Actions</h2>

          <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-4">
            <a href="/admin/menu" className={actionCard}>
              <h3 className="text-lg font-bold text-[#e7bd68]">
                🍔 Menu
              </h3>
              <p className="text-[#c8aeb4] mt-2 text-sm">
                Manage menu items
              </p>
            </a>

            <a href="/admin/orders" className={actionCard}>
              <h3 className="text-lg font-bold text-[#e7bd68]">
                📦 Orders
              </h3>
              <p className="text-[#c8aeb4] mt-2 text-sm">
                View customer orders
              </p>
            </a>

            <a href="/admin/billing" className={actionCard}>
              <h3 className="text-lg font-bold text-[#e7bd68]">
                💳 Billing
              </h3>
              <p className="text-[#c8aeb4] mt-2 text-sm">
                Collect payments
              </p>
            </a>

            <a href="/admin/reports" className={actionCard}>
              <h3 className="text-lg font-bold text-[#e7bd68]">
                📊 Reports
              </h3>
              <p className="text-[#c8aeb4] mt-2 text-sm">
                View sales reports
              </p>
            </a>

            <a href="/kitchen" className={actionCard}>
              <h3 className="text-lg font-bold text-[#e7bd68]">
                👨‍🍳 Kitchen
              </h3>
              <p className="text-[#c8aeb4] mt-2 text-sm">
                Open kitchen dashboard
              </p>
            </a>
          </div>
        </section>

        {/* RECENT ORDERS */}

        <section>
          <div className="flex justify-between items-center gap-3 mb-5">
            <h2 className="text-2xl font-bold">Recent Orders</h2>

            <a
              href="/admin/orders"
              className="text-[#e7bd68] hover:text-[#fff3e5] font-semibold text-sm whitespace-nowrap"
            >
              View All →
            </a>
          </div>

          <div className="overflow-hidden rounded-2xl border border-[#713044] bg-[#35101a]">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[650px]">
                <thead className="bg-[#451421] text-[#e7bd68]">
                  <tr>
                    <th className="text-left p-4">Table</th>
                    <th className="text-left p-4">Customer</th>
                    <th className="text-left p-4">Total</th>
                    <th className="text-left p-4">Payment</th>
                    <th className="text-left p-4">Status</th>
                  </tr>
                </thead>

                <tbody>
                  {analytics.recent.map((order) => (
                    <tr
                      key={order.id}
                      className="border-t border-[#713044]/60 hover:bg-[#451421]/60 transition-colors"
                    >
                      <td className="p-4 font-semibold">
                        #{order.table}
                      </td>

                      <td className="p-4">
                        {order.customerName}
                      </td>

                      <td className="p-4 font-bold text-[#e7bd68]">
                        ₹{order.total}
                      </td>

                      <td className="p-4">
                        <span
                          className={`px-3 py-1 rounded-full text-sm font-semibold border ${
                            order.paymentStatus === "Paid"
                              ? "bg-green-500/10 text-green-300 border-green-500/30"
                              : "bg-red-500/10 text-red-300 border-red-500/30"
                          }`}
                        >
                          {order.paymentStatus === "Paid"
                            ? "Paid"
                            : "Unpaid"}
                        </span>
                      </td>

                      <td className="p-4">
                        <span
                          className={`px-3 py-1 rounded-full text-sm font-semibold border ${
                            order.status === "Pending"
                              ? "bg-amber-500/10 text-amber-300 border-amber-500/30"
                              : order.status === "Preparing"
                              ? "bg-orange-500/10 text-orange-300 border-orange-500/30"
                              : order.status === "Ready"
                              ? "bg-green-500/10 text-green-300 border-green-500/30"
                              : "bg-purple-500/10 text-purple-300 border-purple-500/30"
                          }`}
                        >
                          {order.status === "Completed"
                            ? "Served"
                            : order.status}
                        </span>
                      </td>
                    </tr>
                  ))}

                  {analytics.recent.length === 0 && (
                    <tr>
                      <td
                        colSpan={5}
                        className="text-center p-8 text-[#c8aeb4]"
                      >
                        No orders yet.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </section>

      </div>
    </AdminLayout>
  );
}

export default AdminDashboard;
