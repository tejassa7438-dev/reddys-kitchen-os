
import { useEffect, useMemo, useState } from "react";
import {
  Search,
  Users,
  ShoppingBag,
  IndianRupee,
  Clock,
  Phone,
  UserRound,
  ChevronRight,
  X,
} from "lucide-react";

import { customerService } from "../../services/customerService";
import type { CustomerProfile } from "../../types/customer";
import type { OrderItem } from "../../types/order";

function formatCurrency(value: number) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(Number(value) || 0);
}

function formatDate(value?: string) {
  if (!value) return "Date unavailable";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "Date unavailable";

  return date.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function getOrderItems(order: CustomerProfile["orders"][number]): OrderItem[] {
  if (Array.isArray(order.items) && order.items.length > 0) {
    return order.items;
  }

  if (Array.isArray(order.batches)) {
    return order.batches.flatMap((batch) =>
      Array.isArray(batch.items) ? batch.items : []
    );
  }

  return [];
}

function statusStyle(status: string) {
  switch (status) {
    case "Completed":
      return "bg-green-500/15 text-green-400";
    case "Ready":
      return "bg-blue-500/15 text-blue-400";
    case "Preparing":
      return "bg-yellow-500/15 text-yellow-400";
    default:
      return "bg-red-500/15 text-red-400";
  }
}

function CustomerManagement() {
  const [customers, setCustomers] = useState<CustomerProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [selectedCustomerId, setSelectedCustomerId] = useState<string | null>(
    null
  );

  useEffect(() => {
    const unsubscribe = customerService.subscribeToCustomers((data) => {
      setCustomers(data);
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  const filteredCustomers = useMemo(() => {
    const term = search.trim().toLowerCase();

    if (!term) return customers;

    return customers.filter(
      (customer) =>
        customer.name.toLowerCase().includes(term) ||
        customer.phone.includes(term)
    );
  }, [customers, search]);

  const selectedCustomer = customers.find(
    (customer) => customer.id === selectedCustomerId
  );

  const totalOrders = customers.reduce(
    (sum, customer) => sum + customer.totalOrders,
    0
  );

  const totalRevenue = customers.reduce(
    (sum, customer) => sum + customer.totalOrderValue,
    0
  );

  return (
    <div className="space-y-7 text-white">
      <div>
        <p className="text-sm text-[#c8aeb4]">
          Customer relationships and purchase history
        </p>
        <h1 className="text-2xl font-bold mt-1">Customer Directory</h1>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
        <div className="rounded-2xl border border-[#713044] bg-[#35101a] p-5">
          <div className="flex items-center justify-between">
            <p className="text-sm text-[#c8aeb4]">Total Customers</p>
            <Users className="text-[#e7bd68]" size={22} />
          </div>
          <p className="text-3xl font-bold mt-3">{customers.length}</p>
        </div>

        <div className="rounded-2xl border border-[#713044] bg-[#35101a] p-5">
          <div className="flex items-center justify-between">
            <p className="text-sm text-[#c8aeb4]">Total Orders</p>
            <ShoppingBag className="text-[#e7bd68]" size={22} />
          </div>
          <p className="text-3xl font-bold mt-3">{totalOrders}</p>
        </div>

        <div className="rounded-2xl border border-[#713044] bg-[#35101a] p-5">
          <div className="flex items-center justify-between">
            <p className="text-sm text-[#c8aeb4]">Total Order Value</p>
            <IndianRupee className="text-[#e7bd68]" size={22} />
          </div>
          <p className="text-3xl font-bold mt-3">
            {formatCurrency(totalRevenue)}
          </p>
        </div>
      </div>

      <div className="relative">
        <Search
          size={20}
          className="absolute left-4 top-1/2 -translate-y-1/2 text-[#c8aeb4]"
        />
        <input
          type="text"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Search customers by name or phone number..."
          className="w-full rounded-xl border border-[#713044] bg-[#35101a] py-4 pl-12 pr-4 text-white placeholder:text-[#a88b93] outline-none focus:border-[#e7bd68]"
        />
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
        <section className="rounded-2xl border border-[#713044] bg-[#35101a] overflow-hidden">
          <div className="flex items-center justify-between p-5 border-b border-[#713044]">
            <h2 className="font-semibold text-lg">Customers</h2>
            <span className="text-sm text-[#c8aeb4]">
              {filteredCustomers.length} found
            </span>
          </div>

          {loading ? (
            <div className="p-8 text-center text-[#c8aeb4]">
              Loading customer records...
            </div>
          ) : filteredCustomers.length === 0 ? (
            <div className="p-10 text-center">
              <Users size={36} className="mx-auto text-[#c8aeb4] mb-3" />
              <p className="font-semibold">No customers found</p>
              <p className="text-sm text-[#c8aeb4] mt-1">
                Customers will appear here when orders are placed.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-[#713044]">
              {filteredCustomers.map((customer) => {
                const isSelected = selectedCustomerId === customer.id;

                return (
                  <button
                    key={customer.id}
                    type="button"
                    onClick={() =>
                      setSelectedCustomerId(
                        isSelected ? null : customer.id
                      )
                    }
                    className={`w-full text-left p-5 flex items-center gap-4 transition ${
                      isSelected ? "bg-[#650d1c]" : "hover:bg-[#451421]"
                    }`}
                  >
                    <div className="w-12 h-12 shrink-0 rounded-full bg-[#650d1c] border border-[#713044] flex items-center justify-center">
                      <UserRound size={22} className="text-[#e7bd68]" />
                    </div>

                    <div className="flex-1 min-w-0">
                      <p className="font-semibold truncate">{customer.name}</p>
                      <p className="text-sm text-[#c8aeb4] flex items-center gap-2 mt-1">
                        <Phone size={13} />
                        {customer.phone || "Phone not provided"}
                      </p>
                      <p className="text-xs text-[#c8aeb4] mt-2">
                        {customer.totalOrders} orders ·{" "}
                        {formatCurrency(customer.totalOrderValue)}
                      </p>
                    </div>

                    <ChevronRight
                      size={20}
                      className={`shrink-0 text-[#e7bd68] transition ${
                        isSelected ? "rotate-90" : ""
                      }`}
                    />
                  </button>
                );
              })}
            </div>
          )}
        </section>

        <section className="rounded-2xl border border-[#713044] bg-[#35101a] overflow-hidden">
          {selectedCustomer ? (
            <>
              <div className="p-5 border-b border-[#713044] flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs uppercase tracking-wider text-[#e7bd68]">
                    Customer Profile
                  </p>
                  <h2 className="text-xl font-bold mt-2">
                    {selectedCustomer.name}
                  </h2>
                  <p className="text-sm text-[#c8aeb4] mt-1">
                    {selectedCustomer.phone || "No phone number"}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => setSelectedCustomerId(null)}
                  className="p-2 rounded-lg hover:bg-[#451421]"
                  aria-label="Close customer details"
                >
                  <X size={20} />
                </button>
              </div>

              <div className="grid grid-cols-2 gap-3 p-5">
                <div className="rounded-xl bg-[#250910] p-4">
                  <p className="text-xs text-[#c8aeb4]">Total Orders</p>
                  <p className="text-2xl font-bold mt-1">
                    {selectedCustomer.totalOrders}
                  </p>
                </div>

                <div className="rounded-xl bg-[#250910] p-4">
                  <p className="text-xs text-[#c8aeb4]">Total Order Value</p>
                  <p className="text-xl font-bold mt-1">
                    {formatCurrency(selectedCustomer.totalOrderValue)}
                  </p>
                </div>

                <div className="rounded-xl bg-[#250910] p-4">
                  <p className="text-xs text-[#c8aeb4]">Paid Spend</p>
                  <p className="text-xl font-bold text-green-400 mt-1">
                    {formatCurrency(selectedCustomer.paidSpend)}
                  </p>
                </div>

                <div className="rounded-xl bg-[#250910] p-4">
                  <p className="text-xs text-[#c8aeb4]">Last Order</p>
                  <p className="text-sm font-semibold mt-2">
                    {formatDate(selectedCustomer.lastOrderAt)}
                  </p>
                </div>
              </div>

              <div className="px-5 pb-3">
                <h3 className="font-semibold">Order History</h3>
              </div>

              <div className="max-h-[520px] overflow-y-auto divide-y divide-[#713044]">
                {selectedCustomer.orders.length === 0 ? (
                  <p className="p-5 text-sm text-[#c8aeb4]">
                    No order records are available for this customer.
                  </p>
                ) : (
                  selectedCustomer.orders.map((order) => {
                    const items = getOrderItems(order);

                    return (
                      <div key={order.id} className="p-5 space-y-3">
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <p className="font-semibold">
                              {order.orderType === "Takeaway"
                                ? "Takeaway Order"
                                : order.table > 0
                                  ? `Table ${order.table}`
                                  : "Order"}
                            </p>
                            <p className="text-xs text-[#c8aeb4] mt-1 flex items-center gap-1">
                              <Clock size={12} />
                              {formatDate(order.createdAt)}
                            </p>
                            <p className="text-xs text-[#c8aeb4] mt-1">
                              Order ID: {order.id}
                            </p>
                          </div>

                          <p className="font-bold text-[#e7bd68] whitespace-nowrap">
                            {formatCurrency(order.total)}
                          </p>
                        </div>

                        {items.length > 0 ? (
                          <div className="text-sm text-[#e6d6d9] space-y-1">
                            {items.map((item, index) => (
                              <p key={`${item.id || item.name}-${index}`}>
                                {item.name} × {item.quantity}
                              </p>
                            ))}
                          </div>
                        ) : (
                          <p className="text-sm text-amber-300">
                            Item details are not stored in this order record.
                          </p>
                        )}

                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`text-xs px-3 py-1 rounded-full ${statusStyle(
                              order.status
                            )}`}
                          >
                            {order.status}
                          </span>

                          <span
                            className={`text-xs px-3 py-1 rounded-full ${
                              order.paymentStatus === "Paid"
                                ? "bg-green-500/15 text-green-400"
                                : "bg-yellow-500/15 text-yellow-400"
                            }`}
                          >
                            {order.paymentStatus}
                          </span>

                          {order.paymentMethod && (
                            <span className="text-xs text-[#c8aeb4]">
                              {order.paymentMethod}
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </>
          ) : (
            <div className="min-h-[420px] flex flex-col items-center justify-center text-center p-8">
              <div className="w-16 h-16 rounded-full bg-[#650d1c] flex items-center justify-center mb-4">
                <UserRound size={30} className="text-[#e7bd68]" />
              </div>
              <h2 className="text-lg font-semibold">Customer Details</h2>
              <p className="text-sm text-[#c8aeb4] mt-2 max-w-xs">
                Select a customer from the directory to view their profile,
                spending summary and complete order history.
              </p>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

export default CustomerManagement;
