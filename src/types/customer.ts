
import type { Order } from "./order";

export interface CustomerProfile {
  id: string;
  name: string;
  phone: string;
  orders: Order[];
  totalOrders: number;
  totalOrderValue: number;
  paidSpend: number;
  lastOrderAt: string;
}
