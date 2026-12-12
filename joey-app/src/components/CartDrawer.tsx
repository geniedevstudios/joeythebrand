"use client";
import { useEffect, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import ProductMedia from "@/components/shop/ProductMedia";
import { cartStore, type CartItem } from "@/store/cartStore";
import { formatSizeLabel } from "@/lib/formatSizeLabel";
import styles from "./CartDrawer.module.css";
import { useMoney } from "@/store/currencyStore";
import { CurrencyNote } from "@/components/CurrencySelect";
import { Minus, Plus, X, ArrowRight } from "lucide-react";

export const toggleCart = (state?: boolean) => {
  cartStore.toggleCart(state);
};

const EMPTY_ARRAY: CartItem[] = [];

const emptyPhrases = [
  { line1: "It's a little", line2: "empty here" },
  { line1: "Nothing to see", line2: "just yet" },
  { line1: "Your presence", line2: "is missing" },
  { line1: "Waiting on", line2: "your statement" },
  { line1: "The rack is", line2: "bare for now" },
  { line1: "No pieces", line2: "claimed yet" },
  { line1: "Time to", line2: "make a move" },
  { line1: "Power starts", line2: "with a pick" },
];

export default function CartDrawer() {
  const money = useMoney();
  const isOpen = useSyncExternalStore(cartStore.subscribe, cartStore.getIsOpen, () => false);
  const items = useSyncExternalStore(cartStore.subscribe, cartStore.getCart, () => EMPTY_ARRAY);
  const appliedPromo = useSyncExternalStore(cartStore.subscribe, cartStore.getAppliedPromo, () => null);
  const [emptyPhrase, setEmptyPhrase] = useState(emptyPhrases[0]);
  const router = useRouter();

  useEffect(() => {
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") cartStore.toggleCart(false);
    };
    window.addEventListener("keydown", handleEsc);
    return () => window.removeEventListener("keydown", handleEsc);
  }, []);

  useEffect(() => {
    if (isOpen) {
      queueMicrotask(() => {
        setEmptyPhrase(emptyPhrases[Math.floor(Math.random() * emptyPhrases.length)]);
      });
    }
  }, [isOpen]);

  const subtotal = items.reduce((acc, item) => acc + (item.price * item.quantity), 0);
  const discount = appliedPromo?.discount || 0;

  const handleUpdateQuantity = (id: string, delta: number) => {
    cartStore.updateQuantity(id, delta);
  };

  const handleRemove = (id: string) => {
    cartStore.removeItem(id);
  };

  return (
    <>
      {isOpen && (
        <div className={styles.backdrop} onClick={() => cartStore.toggleCart(false)} aria-hidden="true" />
      )}

      <div className={`${styles.drawer} ${isOpen ? styles.open : ""}`} role="dialog" aria-modal="true" aria-label="Shopping Cart">
        <div className={styles.header}>
          <h2 className={styles.title}>Your bag <sup>{items.length}</sup></h2>
          <button className={styles.closeBtn} onClick={() => cartStore.toggleCart(false)} aria-label="Close cart">
            &times;
          </button>
        </div>

        <div className={styles.drawerBody}>
          <div className={styles.content}>
            {items.length === 0 ? (
              <div className={styles.centeredEmpty}>
                <div className={styles.emptyTextGroup}>
                  <span className={styles.emptyLine}>{emptyPhrase.line1}</span>
                  <span className={styles.emptyLine}>
                    <em className={styles.emptyItalic}>{emptyPhrase.line2.split(" ")[0]}</em> {emptyPhrase.line2.split(" ").slice(1).join(" ")}
                  </span>
                </div>
                <p className={styles.emptySub}>Your cart is currently empty</p>
                <button 
                  className={styles.pillBtn} 
                  onClick={() => cartStore.toggleCart(false)}
                >
                  Start shopping
                </button>
              </div>
            ) : (
              <div className={styles.bagItems}>
                {items.map((item) => (
                  <div key={item.id} className={styles.bagItem}>
                    <div className={styles.bagThumb}>
                      <ProductMedia src={item.image} alt={item.name} className={styles.bagImage} />
                    </div>
                    <div className={styles.bagInfo}>
                      <h3 className={styles.bagName}>{item.name}</h3>
                      <p className={styles.bagLine}>
                        {[item.color, formatSizeLabel(item.size, item.fit, item.wearTag) + (item.fit ? ` · ${item.fit} fit` : "")].filter(Boolean).join(" · ")}
                      </p>
                      {(item.isMadeToOrder || item.isBespoke) && (
                        <p className={styles.bagNote}>Made to order · about {item.leadDays || item.bespokeLeadDays || 14} days</p>
                      )}
                      <span className={styles.bagPrice}>{money(item.price)}</span>
                      <div className={styles.bagQty}>
                        <button onClick={() => handleUpdateQuantity(item.id, -1)} aria-label={`Decrease quantity of ${item.name}`}>
                          <Minus size={12} />
                        </button>
                        <span>{item.quantity}</span>
                        <button
                          onClick={() => handleUpdateQuantity(item.id, 1)}
                          disabled={item.quantity >= (item.maxStock ?? 999)}
                          aria-label={`Increase quantity of ${item.name}`}
                        >
                          <Plus size={12} />
                        </button>
                      </div>
                    </div>
                    <button className={styles.bagRemove} onClick={() => handleRemove(item.id)} aria-label="Remove item">
                      <X size={16} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {items.length > 0 && (
            <div className={styles.bagSummary}>
              <div className={styles.bagRow}>
                <span>Subtotal</span>
                <strong>{money(subtotal)}</strong>
              </div>
              {discount > 0 && (
                <div className={styles.bagRow}>
                  <span>Promo {appliedPromo?.code}</span>
                  <strong>-{money(discount)}</strong>
                </div>
              )}
              <p className={styles.bagSmall}>Delivery is shown at checkout.</p>
              <CurrencyNote />
              <button
                className={styles.bagCheckout}
                onClick={() => {
                  cartStore.toggleCart(false);
                  router.push("/checkout");
                }}
              >
                Continue to checkout <ArrowRight size={17} />
              </button>
              <button className={styles.bagContinue} onClick={() => cartStore.toggleCart(false)}>
                Continue exploring
              </button>
            </div>
          )}
        </div>
      </div>
    </>
  );
}
