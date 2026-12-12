import type { Order } from "@/lib/types";

/** Customer-facing wording for an order's status (account page and "Your orders"). */
export function orderStatusLabel(status: Order["status"]): string {
  const map: Record<Order["status"], string> = {
    pending: "Pending",
    paid_requires_resolution: "Paid — Under Review",
    processing: "Processing",
    "in production": "In Production",
    "order packaged": "Order Packaged",
    "courier on his way to pick package": "Courier on his way to pick package",
    "courier picked package": "Courier picked package",
    "courier on the way to deliver package": "Courier on the way to deliver package",
    "package delivered": "Package Delivered",
    shipped: "Shipped",
    delivered: "Delivered",
    cancelled: "Cancelled",
  };
  return map[status] || status;
}
