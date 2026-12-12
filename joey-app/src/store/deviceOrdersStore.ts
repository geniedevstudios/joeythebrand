/**
 * Orders placed on this device, kept in the browser like the RMS shop does, so a shopper
 * without an account can still find and follow their orders on "Your orders".
 * Only what the shopper already saw on their receipt is stored here.
 */
import type { Order, OrderStatus } from "@/lib/types";

export type DeviceOrderItem = {
  name: string;
  image?: string;
  color?: string;
  size?: string;
  quantity: number;
  price: number;
};

export type DeviceOrder = {
  id: string;
  orderNumber?: string;
  date: string;
  email: string;
  total: number;
  status: OrderStatus;
  deliveryMethod?: string;
  items: DeviceOrderItem[];
};

const STORAGE_KEY = "joey-orders";
const MAX_ORDERS = 30;

const load = (): DeviceOrder[] => {
  if (typeof window === "undefined") return [];
  try {
    const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
    return Array.isArray(parsed) ? parsed.filter((o) => o && typeof o.id === "string") : [];
  } catch {
    return [];
  }
};

let orders: DeviceOrder[] = load();
let subscribers: (() => void)[] = [];

const commit = (next: DeviceOrder[]) => {
  orders = next;
  if (typeof window !== "undefined") localStorage.setItem(STORAGE_KEY, JSON.stringify(orders));
  subscribers.forEach((fn) => fn());
};

// Another tab placed or refreshed an order.
if (typeof window !== "undefined") {
  window.addEventListener("storage", (e) => {
    if (e.key !== STORAGE_KEY) return;
    orders = load();
    subscribers.forEach((fn) => fn());
  });
}

const EMPTY: DeviceOrder[] = [];

export const deviceOrdersStore = {
  getOrders: () => orders,
  getServerOrders: () => EMPTY,
  subscribe: (fn: () => void) => {
    subscribers.push(fn);
    return () => {
      subscribers = subscribers.filter((s) => s !== fn);
    };
  },
  /** Saves a paid order (newest first); saving the same order twice replaces it. */
  add: (order: Order, extra: { deliveryMethod?: string; amountPaid?: number }) => {
    const entry: DeviceOrder = {
      id: order.id,
      orderNumber: order.orderNumber,
      date: order.paidAt || new Date().toISOString(),
      email: order.customerEmail,
      total: extra.amountPaid ?? order.total,
      status: order.status === "pending" ? "processing" : order.status,
      deliveryMethod: extra.deliveryMethod,
      items: (order.items || []).map((item) => ({
        name: item.name,
        image: item.image,
        color: item.color,
        size: item.size,
        quantity: item.quantity,
        price: item.price,
      })),
    };
    commit([entry, ...orders.filter((o) => o.id !== entry.id)].slice(0, MAX_ORDERS));
  },
  /** Applies statuses fetched from the server; skips the write when nothing changed. */
  applyStatuses: (rows: { id: string; status: OrderStatus }[]) => {
    let changed = false;
    const next = orders.map((o) => {
      const row = rows.find((r) => r.id === o.id);
      if (!row || row.status === o.status) return o;
      changed = true;
      return { ...o, status: row.status };
    });
    if (changed) commit(next);
  },
};
