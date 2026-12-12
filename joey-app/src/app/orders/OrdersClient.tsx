"use client";
import { useEffect, useRef, useSyncExternalStore } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import ProductMedia from "@/components/shop/ProductMedia";
import { deviceOrdersStore } from "@/store/deviceOrdersStore";
import { authStore } from "@/store/authStore";
import { orderStatusLabel } from "@/lib/orderStatusLabel";
import { formatOrderAmount } from "@/lib/formatOrderAmount";
import { formatOrderNumber } from "@/lib/formatOrderNumber";
import type { OrderStatus } from "@/lib/types";
import styles from "./OrdersClient.module.css";

const FINISHED: OrderStatus[] = ["delivered", "package delivered", "cancelled"];
const dateFormat = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric" });

/**
 * "Your orders", as in the RMS shop: orders placed on this device (guests included), with
 * statuses refreshed on load, when the tab comes back, and every minute while it's open.
 */
export default function OrdersClient() {
  const orders = useSyncExternalStore(
    deviceOrdersStore.subscribe,
    deviceOrdersStore.getOrders,
    deviceOrdersStore.getServerOrders,
  );
  const user = useSyncExternalStore(authStore.subscribe, authStore.getUser, () => null);

  const open = orders
    .filter((o) => !FINISHED.includes(o.status))
    .map((o) => o.id)
    .join("|");
  const busy = useRef(false);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    const check = () => {
      if (busy.current || document.hidden) return;
      busy.current = true;
      fetch("/api/orders/status", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids: open.split("|") }),
      })
        .then((res) => (res.ok ? res.json() : null))
        .then((rows) => {
          if (!cancelled && Array.isArray(rows)) deviceOrdersStore.applyStatuses(rows);
        })
        .catch(() => undefined)
        .finally(() => {
          busy.current = false;
        });
    };
    check();
    const timer = window.setInterval(check, 60_000);
    document.addEventListener("visibilitychange", check);
    window.addEventListener("focus", check);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", check);
      window.removeEventListener("focus", check);
    };
  }, [open]);

  return (
    <div className={styles.page}>
      <header className={styles.pageHeader}>
        <div className="container">
          <span className="section-label">Your JOEY</span>
          <h1 className={`t-display ${styles.pageTitle}`}>Your orders</h1>
          <p className={styles.intro}>
            {orders.length
              ? "Every piece you have ordered on this device is kept here."
              : "When you place an order on this device, it will be here."}
            {user ? (
              <>
                {" "}
                Orders from other devices are in{" "}
                <Link href="/account" className={styles.inlineLink}>
                  your account
                </Link>
                .
              </>
            ) : null}
          </p>
        </div>
      </header>

      <div className={`container ${styles.body}`}>
        {orders.length === 0 ? (
          <Link href="/shop" className={styles.primaryButton}>
            Start shopping <ArrowRight size={16} aria-hidden="true" />
          </Link>
        ) : (
          <ul className={styles.list}>
            {orders.map((order) => (
              <li key={order.id} className={styles.card}>
                <div className={styles.cardHead}>
                  <div>
                    <span className={styles.label}>Order</span>
                    <strong className={styles.number}>{formatOrderNumber(order)}</strong>
                    <span className={styles.meta}>{dateFormat.format(new Date(order.date))}</span>
                  </div>
                  <span className={`${styles.status} ${order.status === "cancelled" ? styles.statusMuted : ""}`}>
                    {orderStatusLabel(order.status)}
                  </span>
                </div>

                <ul className={styles.items}>
                  {order.items.map((item, i) => (
                    <li key={`${order.id}-${i}`} className={styles.item}>
                      {item.image ? (
                        <ProductMedia src={item.image} alt={item.name} className={styles.thumb} />
                      ) : (
                        <span className={styles.thumb} aria-hidden="true" />
                      )}
                      <div className={styles.itemText}>
                        <strong>{item.name}</strong>
                        <span>
                          {[item.color, item.size && `Size ${item.size}`, `Qty ${item.quantity}`]
                            .filter(Boolean)
                            .join(" · ")}
                        </span>
                      </div>
                      <span className={styles.itemPrice}>{formatOrderAmount(item.price * item.quantity)}</span>
                    </li>
                  ))}
                </ul>

                <div className={styles.cardFoot}>
                  <span>{order.deliveryMethod || "Delivery"}</span>
                  <span>
                    Paid <strong>{formatOrderAmount(order.total)}</strong>
                  </span>
                </div>
              </li>
            ))}
          </ul>
        )}

        <p className={styles.help}>
          Questions about an order?{" "}
          <Link href="/contact" className={styles.inlineLink}>
            Contact us
          </Link>{" "}
          with your order number.
        </p>
      </div>
    </div>
  );
}
