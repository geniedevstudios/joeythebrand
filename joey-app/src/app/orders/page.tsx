import type { Metadata } from "next";
import OrdersClient from "./OrdersClient";

export const metadata: Metadata = {
  title: "Your orders",
  description: "Orders placed on this device, with their latest status.",
  robots: { index: false },
};

export default function OrdersPage() {
  return <OrdersClient />;
}
