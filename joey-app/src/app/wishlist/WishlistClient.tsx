"use client";
import QuickViewModal from "@/components/shop/QuickViewModal";
import { useState, useSyncExternalStore, useMemo, useCallback } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { wishlistStore, type WishlistItem } from "@/store/wishlistStore";
import styles from "./WishlistClient.module.css";
import ProductMedia from "@/components/shop/ProductMedia";
import { dataStore } from "@/lib/dataStore";
import shopStyles from "../shop/ShopClient.module.css";
import ProductSuggestions from "@/components/shop/ProductSuggestions";
import { seededShuffle } from "@/lib/seededShuffle";

import type { Product } from "@/lib/types";
import { useMoney } from "@/store/currencyStore";
import QuickViewButton from "@/components/shop/QuickViewButton";

const EMPTY_ARRAY: WishlistItem[] = [];
const EMPTY_PRODUCTS: Product[] = [];

export default function WishlistClient() {
  const money = useMoney();
  const items = useSyncExternalStore(wishlistStore.subscribe, wishlistStore.getItems, () => EMPTY_ARRAY);
  const products = useSyncExternalStore(dataStore.subscribe, dataStore.getProducts, () => EMPTY_PRODUCTS);

  const [quickViewPiece, setQuickViewPiece] = useState<Product | null>(null);
  const closeQuickView = useCallback(() => setQuickViewPiece(null), []);

  const handleRemove = (id: string, name: string) => {
    wishlistStore.removeItem(id);
    toast.success(`${name} removed from wishlist`);
  };


  /** Five "Discover more" picks, shuffled per wishlist so they stay stable across renders. */
  const suggestedProducts = useMemo(() => {
    if (products.length === 0) return [];
    const seed = items.map((item) => item.id).join("|") || "wishlist";
    return seededShuffle(products, seed).slice(0, 5);
  }, [products, items]);

  const formatPrice = (price: number | string) => {
    if (typeof price === "string") return price;
    return money(price);
  };

  return (
    <div className={styles.page}>
      <div className={styles.pageHeader}>
        <div className="container">
          <span className="section-label">Saved For Later</span>
          <h1 className={`t-display ${styles.pageTitle}`}>Wishlist</h1>
        </div>
      </div>

      <div className="section">
        <div className="container container-wide">
        {items.length === 0 ? (
          <div className={styles.empty}>
            <p>No pieces saved yet.</p>
            <Link href="/shop" className="btn btn-primary" style={{ marginTop: "1.5rem" }}>
              Browse The Shop
            </Link>
          </div>
        ) : (
          <>
            <div style={{ textAlign: "center", marginBottom: "3rem" }}>
              <h2 style={{ fontFamily: "var(--font-display)", fontSize: "clamp(1.5rem, 3vw, 2.5rem)", fontStyle: "italic", fontWeight: 400, letterSpacing: "0.02em", color: "var(--color-text-primary)", textTransform: "lowercase" }}>
                make your wishes come through
              </h2>
            </div>
            <div className={styles.grid}>
              {items.map((item) => {
              const fullProduct = products.find(p => p.id === item.id) || (item as unknown as Product);

              return (
              <article key={item.id} className={shopStyles.card}>
                <div className={shopStyles.imageWrapOuter}>
                  <div className={shopStyles.imageWrap}>
                    {item.hoverImage ? (
                    <>
                      <ProductMedia src={item.image} alt={item.name} className={shopStyles.imagePrimary} loading="lazy" />
                      <ProductMedia src={item.hoverImage} alt="" className={shopStyles.imageHover} loading="lazy" aria-hidden />
                    </>
                  ) : (
                    <ProductMedia src={item.image} alt={item.name} className={shopStyles.image} loading="lazy" />
                  )}

                                    <div className={shopStyles.overlay}>
                    <div className={shopStyles.actionButtons}>
                      <button 
                        className={shopStyles.iconBtn} 
                        aria-label="Remove from Wishlist" 
                        title="Remove"
                        onClick={() => handleRemove(item.id, item.name)}
                      >
                        <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" strokeWidth="1.5">
                          <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"></path>
                        </svg>
                      </button>
                    </div>
                    <QuickViewButton
                      name={item.name}
                      onClick={() => setQuickViewPiece(fullProduct as Product)}
                    />
                  </div>
                </div>

              </div>
                <div className={shopStyles.info}>
                  <span className={shopStyles.category}>
                    {item.category && item.category.toLowerCase() !== "none" ? item.category : ""}
                  </span>
                  <h2 className={shopStyles.name}>{item.name}</h2>
                  <div className={shopStyles.priceRow}>
                    <span className={shopStyles.price}>
                      {typeof fullProduct?.price === "number"
                        ? money(fullProduct.price)
                        : String(item.price).startsWith("GHC")
                        ? item.price
                        : Number(item.price) ? money(Number(item.price)) : String(item.price)}
                    </span>
                  </div>
                </div>
              </article>
              );
            })}
          </div>
          </>
        )}
        </div>
      </div>

      <ProductSuggestions
        suggestedProducts={suggestedProducts}
        suggestionPhrase="Discover more"
        setQuickViewPiece={setQuickViewPiece}
        formatPrice={formatPrice}
        marginTop="6rem"
        paddingBottom="4rem"
      />

      {quickViewPiece && <QuickViewModal product={quickViewPiece} onClose={closeQuickView} />}
      
    </div>
  );
}