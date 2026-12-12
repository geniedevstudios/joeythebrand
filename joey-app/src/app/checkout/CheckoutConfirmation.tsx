import { useEffect, useRef } from "react";
import ProductMedia from "@/components/shop/ProductMedia";
import Link from "next/link";
import { ArrowRight, Check, Clock3 } from "lucide-react";
import { formatOrderNumber } from "@/lib/formatOrderNumber";
import type { Order } from "@/lib/types";
import { formatOrderAmount } from "@/lib/formatOrderAmount";
import styles from "./CheckoutClient.module.css";

export type ConfirmedCheckout = {
  order: Order;
  amountPaid: number;
  deliveryMethod: string;
  deliveryAddress: string;
  deliveryFeePending: boolean;
  needsReview: boolean;
};

export default function CheckoutConfirmation({ confirmation }: { confirmation: ConfirmedCheckout }) {
  const { order, amountPaid, deliveryMethod, deliveryAddress, deliveryFeePending, needsReview } = confirmation;
  // Guests have no account to check, so they are pointed at their email instead.
  const isGuest = !order.userId;
  const email = order.customerEmail?.trim();
  const title = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    window.scrollTo(0, 0);
    title.current?.focus({ preventScroll: true });
  }, []);

  return (
    <div className={styles.page}>
      <section className={`${styles.shell} ${styles.confirmation}`} aria-labelledby="confirmation-title">
        <div className={styles.confirmationIntro}>
          <span className={styles.confirmationMark} aria-hidden="true">
            {needsReview ? <Clock3 size={24} /> : <Check size={24} />}
          </span>
          <h1 id="confirmation-title" className={styles.pageTitle} ref={title} tabIndex={-1}>
            {needsReview ? "Payment received" : "Order confirmed"}
          </h1>
          <p>{needsReview
            ? isGuest
              ? `We’re reviewing an item’s availability and will email ${email || "you"} with an update.`
              : "We’re reviewing an item’s availability. Check your account for updates."
            : isGuest
              ? `Thank you for shopping with Joey. We’ll email your receipt to ${email || "you"}, and you can follow this order from Your orders on this device.`
              : "Thank you for shopping with Joey. You can follow your order from your account."}</p>
        </div>

        <div className={styles.confirmationReceipt}>
          <dl className={styles.receiptMeta}>
            <div>
              <dt>Order number</dt>
              <dd>{formatOrderNumber(order)}</dd>
            </div>
            <div>
              <dt>Amount paid</dt>
              <dd>{formatOrderAmount(amountPaid)}</dd>
            </div>
          </dl>
          <div className={styles.receiptDelivery}>
            <h2>Delivery</h2>
            <p><strong>{deliveryMethod}</strong></p>
            {order.customerName && <p>{order.customerName}</p>}
            <p>{deliveryAddress}</p>
            {deliveryFeePending && <p className={styles.receiptNote}>Our team will contact you to confirm the delivery fee and timing.</p>}
          </div>
          {order.items?.length ? (
            <ul className={styles.receiptItems} aria-label="Pieces in this order">
              {order.items.map((item, i) => (
                <li key={`${item.productId}-${item.size}-${i}`} className={styles.receiptItem}>
                  {item.image ? <ProductMedia src={item.image} alt={item.name} className={styles.receiptThumb} /> : <span className={styles.receiptThumb} aria-hidden="true" />}
                  <div>
                    <strong>{item.name}</strong>
                    <span>{[item.color, item.size && `Size ${item.size}`, `Qty ${item.quantity}`].filter(Boolean).join(" · ")}</span>
                  </div>
                  <span>{formatOrderAmount(item.price * item.quantity)}</span>
                </li>
              ))}
            </ul>
          ) : null}
        </div>

        <div className={styles.confirmationActions}>
          {isGuest ? (
            <>
              <Link href="/orders" className={styles.primaryButton}>Your orders <ArrowRight size={16} aria-hidden="true" /></Link>
              <Link href="/shop" className={styles.secondaryButton}>Continue shopping</Link>
            </>
          ) : (
            <>
              <Link href="/account" className={styles.primaryButton}>View my account <ArrowRight size={16} aria-hidden="true" /></Link>
              <Link href="/shop" className={styles.secondaryButton}>Continue shopping</Link>
            </>
          )}
        </div>
      </section>
    </div>
  );
}
