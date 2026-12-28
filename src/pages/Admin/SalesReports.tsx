
import { useEffect, useMemo, useState } from "react";

import {
  IndianRupee,
  ClipboardList,
  TrendingUp,
  Trophy,
  Table2,
  CalendarDays,
  Banknote,
  Smartphone,
} from "lucide-react";

import AdminLayout from "../../components/admin/AdminLayout";
import Loading from "../../components/ui/Loading";
import { orderService } from "../../services/orderService";
import type { Order } from "../../types/order";

type ReportRange = "Today" | "7 Days" | "30 Days";

function SalesReports() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [range, setRange] = useState<ReportRange>("Today");

  useEffect(() => {
    const unsubscribe = orderService.subscribeToOrders((data) => {
      setOrders(data);
      setLoading(false);
    });
    return unsubscribe;
  }, []);

  const report = useMemo(() => {
    const now = new Date();
    const todayStart = new Date(now);
    todayStart.setHours(0, 0, 0, 0);

    const startDate = new Date(todayStart);

    if (range === "7 Days") startDate.setDate(startDate.getDate() - 6);
    if (range === "30 Days") startDate.setDate(startDate.getDate() - 29);

    const rangeOrders = orders.filter((order) => {
      const date = new Date(order.createdAt);
      return date >= startDate && date <= now;
    });

    const paidOrders = rangeOrders.filter(
      (order) => order.paymentStatus === "Paid"
    );

    const completedOrders = rangeOrders.filter(
      (order) => order.status === "Completed"
    );

    const revenue = paidOrders.reduce((sum, order) => sum + order.total, 0);

    const cashOrders = paidOrders.filter(
      (order) => order.paymentMethod === "Cash"
    );

    const upiOrders = paidOrders.filter(
      (order) => order.paymentMethod === "UPI"
    );

    const cashRevenue = cashOrders.reduce(
      (sum, order) => sum + order.total, 0
    );

    const upiRevenue = upiOrders.reduce(
      (sum, order) => sum + order.total, 0
    );

    const averageOrder = paidOrders.length
      ? Math.round(revenue / paidOrders.length)
      : 0;

    const itemSales: Record<
      string,
      { name: string; quantity: number; revenue: number }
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
        itemSales[item.id].revenue += item.price * item.quantity;
      });
    });

    const bestSellers = Object.values(itemSales)
      .sort((a, b) => b.quantity - a.quantity)
      .slice(0, 10);

    const tableSales: Record<
      string,
      { table: string; orders: number; revenue: number }
    > = {};

    paidOrders.forEach((order) => {
      const table = order.table.toString();

      if (!tableSales[table]) {
        tableSales[table] = { table, orders: 0, revenue: 0 };
      }

      tableSales[table].orders += 1;
      tableSales[table].revenue += order.total;
    });

    const tablePerformance = Object.values(tableSales)
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 12);

    const dailyData: Record<
      string,
      { date: string; revenue: number; orders: number }
    > = {};

    paidOrders.forEach((order) => {
      const date = new Date(order.createdAt);
      const key = date.toISOString().split("T")[0];

      if (!dailyData[key]) {
        dailyData[key] = { date: key, revenue: 0, orders: 0 };
      }

      dailyData[key].revenue += order.total;
      dailyData[key].orders += 1;
    });

    const dailyReport = Object.values(dailyData).sort(
      (a, b) => a.date.localeCompare(b.date)
    );

    const activeOrders = rangeOrders.filter(
      (order) => order.status !== "Completed"
    ).length;

    const paymentPendingOrders = rangeOrders.filter(
      (order) => order.paymentStatus !== "Paid"
    );

    const paymentPendingAmount = paymentPendingOrders.reduce(
      (sum, order) => sum + order.total, 0
    );

    const unclassifiedPaidOrders = paidOrders.filter(
      (order) =>
        order.paymentMethod !== "Cash" &&
        order.paymentMethod !== "UPI"
    );

    const unclassifiedPaidRevenue = unclassifiedPaidOrders.reduce(
      (sum, order) => sum + order.total, 0
    );

    return {
      rangeOrders,
      paidOrders,
      completedOrders,
      revenue,
      cashRevenue,
      upiRevenue,
      cashPayments: cashOrders.length,
      upiPayments: upiOrders.length,
      averageOrder,
      bestSellers,
      tablePerformance,
      dailyReport,
      activeOrders,
      unpaidOrders: paymentPendingOrders.length,
      paymentPendingOrders,
      paymentPendingAmount,
      unclassifiedPaidOrders,
      unclassifiedPaidRevenue,
    };
  }, [orders, range]);

  const formatDate = (dateString: string) =>
    new Date(`${dateString}T00:00:00`).toLocaleDateString("en-IN", {
      day: "2-digit",
      month: "short",
    });

  const maxDailyRevenue = Math.max(
    ...report.dailyReport.map((day) => day.revenue),
    1
  );

  if (loading) return <Loading />;

  const panel =
    "bg-[#35101a] border border-[#713044] rounded-2xl p-5 sm:p-6";

  const muted = "text-[#c8aeb4]";

  const statCard = (
    label: string,
    value: string | number,
    icon: React.ReactNode,
    color: string,
    note?: string
  ) => (
    <div className={panel}>
      <div className="flex justify-between items-start gap-3">
        <div>
          <p className={`${muted} text-sm`}>{label}</p>
          <p className={`text-2xl sm:text-3xl font-bold mt-3 ${color}`}>
            {value}
          </p>
          {note && <p className={`${muted} text-xs mt-2`}>{note}</p>}
        </div>
        <div className="bg-[#250910] border border-[#713044] p-3 rounded-xl">
          {icon}
        </div>
      </div>
    </div>
  );

  return (
    <AdminLayout title="Sales Reports">
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5 mb-8">
        <div>
          <p className="text-[#e7bd68] text-xs font-bold tracking-[0.2em] uppercase mb-2">
            Business Intelligence
          </p>
          <h1 className="text-3xl font-bold text-[#fff3e5]">
            Sales Reports
          </h1>
          <p className={`${muted} mt-2`}>
            Track paid revenue and restaurant performance.
          </p>
        </div>

        <div className="flex bg-[#250910] border border-[#713044] rounded-xl p-1">
          {(["Today", "7 Days", "30 Days"] as ReportRange[]).map((option) => (
            <button
              key={option}
              onClick={() => setRange(option)}
              className={`px-3 sm:px-4 py-2 rounded-lg text-sm font-semibold transition ${
                range === option
                  ? "bg-[#c8102e] text-white shadow-lg"
                  : "text-[#c8aeb4] hover:text-[#fff3e5]"
              }`}
            >
              {option}
            </button>
          ))}
        </div>
      </div>

      {/* MAIN METRICS */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
        {statCard(
          "Paid Revenue",
          `₹${report.revenue.toFixed(2)}`,
          <IndianRupee className="text-emerald-400" />,
          "text-emerald-400"
        )}

        {statCard(
          "Paid Bills",
          report.paidOrders.length,
          <ClipboardList className="text-blue-400" />,
          "text-blue-400"
        )}

        {statCard(
          "Average Bill",
          `₹${report.averageOrder}`,
          <TrendingUp className="text-[#e7bd68]" />,
          "text-[#e7bd68]"
        )}

        {statCard(
          "Payment Pending",
          `₹${report.paymentPendingAmount.toFixed(2)}`,
          <IndianRupee className="text-yellow-400" />,
          "text-yellow-400",
          `${report.paymentPendingOrders.length} unpaid orders`
        )}

        {statCard(
          "Unpaid Orders",
          report.unpaidOrders,
          <ClipboardList className="text-orange-400" />,
          "text-orange-400"
        )}

        {statCard(
          "Still Active",
          report.activeOrders,
          <ClockIcon />,
          "text-purple-300"
        )}
      </div>

      {/* PAYMENT BREAKDOWN */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-6">
        <div className={panel}>
          <div className="flex items-center gap-4">
            <div className="bg-emerald-500/10 p-4 rounded-xl">
              <Banknote size={28} className="text-emerald-400" />
            </div>
            <div>
              <p className={muted}>Cash Revenue</p>
              <p className="text-3xl font-bold text-emerald-400 mt-1">
                ₹{report.cashRevenue.toFixed(2)}
              </p>
              <p className={`${muted} text-sm mt-1`}>
                {report.cashPayments} paid bills
              </p>
            </div>
          </div>
        </div>

        <div className={panel}>
          <div className="flex items-center gap-4">
            <div className="bg-blue-500/10 p-4 rounded-xl">
              <Smartphone size={28} className="text-blue-400" />
            </div>
            <div>
              <p className={muted}>UPI Revenue</p>
              <p className="text-3xl font-bold text-blue-400 mt-1">
                ₹{report.upiRevenue.toFixed(2)}
              </p>
              <p className={`${muted} text-sm mt-1`}>
                {report.upiPayments} paid bills
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* PAYMENT METHOD ALERT */}
      {report.unclassifiedPaidOrders.length > 0 && (
        <div className="mt-6 bg-orange-950/30 border border-orange-800/50 rounded-2xl p-5">
          <h3 className="font-bold text-orange-300">
            Payment Method Needs Attention
          </h3>
          <p className={`${muted} text-sm mt-2`}>
            {report.unclassifiedPaidOrders.length} paid orders worth ₹
            {report.unclassifiedPaidRevenue.toFixed(2)} do not have Cash or
            UPI recorded as the payment method.
          </p>
        </div>
      )}

      {/* DAILY SALES */}
      <div className={`${panel} mt-8`}>
        <div className="flex items-center gap-3 mb-6">
          <div className="bg-[#250910] border border-[#713044] p-3 rounded-xl">
            <CalendarDays className="text-[#e7bd68]" />
          </div>
          <div>
            <h2 className="text-xl font-bold text-[#fff3e5]">Daily Sales</h2>
            <p className={`${muted} text-sm`}>
              Paid revenue by day — {range}
            </p>
          </div>
        </div>

        {report.dailyReport.length === 0 ? (
          <div className={`text-center py-10 ${muted}`}>
            No paid sales found for this period.
          </div>
        ) : (
          <div className="space-y-5">
            {report.dailyReport.map((day) => {
              const width = (day.revenue / maxDailyRevenue) * 100;

              return (
                <div key={day.date}>
                  <div className="flex justify-between items-center gap-3 mb-2">
                    <span className="font-semibold text-[#fff3e5]">
                      {formatDate(day.date)}
                    </span>
                    <div className="text-right">
                      <span className="text-[#e7bd68] font-bold">
                        ₹{day.revenue.toFixed(2)}
                      </span>
                      <span className={`${muted} text-xs ml-2`}>
                        {day.orders} orders
                      </span>
                    </div>
                  </div>
                  <div className="h-4 bg-[#250910] rounded-full overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-[#8f1930] to-[#e7bd68] rounded-full transition-all duration-500"
                      style={{ width: `${width}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* BEST SELLERS AND TABLE PERFORMANCE */}
      <div className="grid lg:grid-cols-2 gap-6 mt-8">
        <div className={panel}>
          <div className="flex items-center gap-3 mb-6">
            <div className="bg-[#250910] border border-[#713044] p-3 rounded-xl">
              <Trophy className="text-[#e7bd68]" />
            </div>
            <div>
              <h2 className="text-xl font-bold text-[#fff3e5]">
                Best-Selling Items
              </h2>
              <p className={`${muted} text-sm`}>Based on paid orders</p>
            </div>
          </div>

          {report.bestSellers.length === 0 ? (
            <p className={`${muted} text-center py-10`}>
              No paid sales yet.
            </p>
          ) : (
            <div className="space-y-3">
              {report.bestSellers.map((item, index) => (
                <div
                  key={item.name}
                  className="flex items-center gap-3 bg-[#250910]/70 border border-[#713044]/60 rounded-xl p-4"
                >
                  <div className="w-9 h-9 shrink-0 rounded-full bg-[#451421] text-[#e7bd68] flex items-center justify-center font-bold">
                    {index + 1}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-semibold text-[#fff3e5] truncate">
                      {item.name}
                    </p>
                    <p className={`${muted} text-sm`}>
                      {item.quantity} sold
                    </p>
                  </div>
                  <p className="font-bold text-[#e7bd68] whitespace-nowrap">
                    ₹{item.revenue.toFixed(2)}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className={panel}>
          <div className="flex items-center gap-3 mb-6">
            <div className="bg-[#250910] border border-[#713044] p-3 rounded-xl">
              <Table2 className="text-blue-400" />
            </div>
            <div>
              <h2 className="text-xl font-bold text-[#fff3e5]">
                Table Performance
              </h2>
              <p className={`${muted} text-sm`}>Paid revenue by table</p>
            </div>
          </div>

          {report.tablePerformance.length === 0 ? (
            <p className={`${muted} text-center py-10`}>
              No paid sales yet.
            </p>
          ) : (
            <div className="space-y-3">
              {report.tablePerformance.map((table, index) => (
                <div
                  key={table.table}
                  className="flex items-center gap-3 bg-[#250910]/70 border border-[#713044]/60 rounded-xl p-4"
                >
                  <div className="w-9 h-9 shrink-0 rounded-full bg-[#451421] text-[#e7bd68] flex items-center justify-center font-bold">
                    {index + 1}
                  </div>
                  <div className="flex-1">
                    <p className="font-semibold text-[#fff3e5]">
                      Table #{table.table}
                    </p>
                    <p className={`${muted} text-sm`}>
                      {table.orders} paid orders
                    </p>
                  </div>
                  <p className="font-bold text-emerald-400 whitespace-nowrap">
                    ₹{table.revenue.toFixed(2)}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* ORDER BREAKDOWN */}
      <div className={`${panel} mt-8`}>
        <h2 className="text-xl font-bold text-[#fff3e5] mb-5">
          Order Breakdown
        </h2>

        <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
          {[
            {
              label: "Total Orders",
              value: report.rangeOrders.length,
              color: "text-[#fff3e5]",
            },
            {
              label: "Paid",
              value: report.paidOrders.length,
              color: "text-emerald-400",
            },
            {
              label: "Completed",
              value: report.completedOrders.length,
              color: "text-blue-400",
            },
            {
              label: "Payment Pending",
              value: report.paymentPendingOrders.length,
              color: "text-yellow-400",
            },
            {
              label: "Still Active",
              value: report.activeOrders,
              color: "text-orange-400",
            },
          ].map((item) => (
            <div
              key={item.label}
              className="bg-[#250910]/70 border border-[#713044]/60 rounded-xl p-4"
            >
              <p className={`${muted} text-sm`}>{item.label}</p>
              <p className={`text-2xl font-bold mt-2 ${item.color}`}>
                {item.value}
              </p>
            </div>
          ))}
        </div>
      </div>
    </AdminLayout>
  );
}

function ClockIcon() {
  return <TrendingUp className="text-purple-300" />;
}

export default SalesReports;
