"use client";
import QuickViewModal from "@/components/shop/QuickViewModal";
/* eslint-disable @typescript-eslint/no-explicit-any */
import { SkeletonBlock, SkeletonLine, SkeletonStatus } from "@/components/Skeleton";
import Link from "next/link";
import Image from "next/image";
import { useMemo, useSyncExternalStore, useState, useCallback } from "react";
import { dataStore } from "@/lib/dataStore";
import { useStoreLoading } from "@/hooks/useStoreLoading";
import type { Product } from "@/lib/types";
import type { } from "@/store/wishlistStore";
import ProductMedia from "@/components/shop/ProductMedia";
import styles from "./FeaturedSection.module.css";
import { getCardFulfillmentSummary } from "@/lib/variantUtils";
import { useMoney } from "@/store/currencyStore";
import QuickViewButton from "@/components/shop/QuickViewButton";

const EMPTY_PRODUCTS: Product[] = [];
const EMPTY_COLLECTIONS: any[] = [];



function FeaturedSectionSkeleton({ hideHeader }: { hideHeader: boolean }) {
  return (
    <section className={`section ${styles.featured}`} id="featured" aria-busy="true">
      <div className="container container-wide">
        <SkeletonStatus label="Loading pieces" />
        {!hideHeader && (
          <div className={styles.headerWrapper}>
            <span className="section-label" style={{ display: "flex", marginBottom: "var(--space-md)" }}>Crafted with intention</span>
            <div className={styles.header}>
              <h2 className={`t-heading ${styles.heading}`} style={{ marginTop: 0 }}>Pieces that speak first.</h2>
              <span className={styles.viewAllWrap}>
                <Image src="/shopmore-point.webp" alt="" width={345} height={260} className={styles.viewAllPeek} aria-hidden="true" />
                <Link href="/shop" className={`btn btn-outline ${styles.viewAll}`}>Shop for more</Link>
              </span>
            </div>
          </div>
        )}
        <div className={styles.grid} aria-hidden="true">
          {[0, 1, 2, 3].map((i) => (
            <article key={i} className={styles.card}>
              <div className={styles.imageWrapOuter}><SkeletonBlock fill /></div>
              <div className={styles.info}>
                <p className={styles.name}><SkeletonLine width={["58%", "72%", "46%", "64%"][i]} /></p>
                <div className={styles.priceRow}>
                  <span className={styles.price} style={{ flex: 1 }}><SkeletonLine width="34%" /></span>
                </div>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

export default function FeaturedSection({ splitMode = 'none', hideHeader = false }: { splitMode?: 'first-half' | 'second-half' | 'none'; hideHeader?: boolean } = {}) {
  const money = useMoney();
  const isStoreLoading = useStoreLoading();
  const products = useSyncExternalStore(dataStore.subscribe, dataStore.getProducts, () => EMPTY_PRODUCTS);
  const collections = useSyncExternalStore(dataStore.subscribe, dataStore.getCollections, () => EMPTY_COLLECTIONS);
  const [quickViewPiece, setQuickViewPiece] = useState<Product | null>(null);
  const closeQuickView = useCallback(() => setQuickViewPiece(null), []);
  const getCollectionName = useMemo(() => {
    return (p: any): string => {
      const slug = String(p?.category || "").trim();
      if (!slug || slug === "none") return "";
      const match = (collections as any[]).find((c: any) => c?.slug === slug);
      return match?.name ? String(match.name) : "";
    };
  }, [collections]);

  const featuredLabel = useMemo(() => {
    const phrases = [
      "Made with love",
      "Made with you in mind",
      "Crafted with intention",
      "Woven with purpose",
      "Designed to be remembered",
      "Tailored for presence",
      "Built for the moment",
    ];
    return phrases[Math.floor(Math.random() * phrases.length)];
  }, []);
  
  // Filter for featured products (no limit)
  let featured = products.filter(p => p.featured);
  
  if (splitMode === 'first-half') {
    const half = Math.ceil(featured.length / 2);
    featured = featured.slice(0, half);
  } else if (splitMode === 'second-half') {
    const half = Math.ceil(featured.length / 2);
    featured = featured.slice(half);
  }

  if (isStoreLoading && featured.length === 0) {
    return <FeaturedSectionSkeleton hideHeader={hideHeader} />;
  }
  if (!isStoreLoading && featured.length === 0) {
    return null;
  }




  const formatPrice = (price: number) => money(price);




  return (
    <section className={`section ${styles.featured}`} id="featured">
      <div className="container container-wide">
        {!hideHeader && (
          <div className={styles.headerWrapper}>
            <span className="section-label" style={{ display: 'flex', marginBottom: 'var(--space-md)' }}>{featuredLabel}</span>
            <div className={styles.header}>
              <h2 className={`t-heading ${styles.heading}`} style={{ marginTop: 0 }}>Pieces that speak first.</h2>
              <span className={styles.viewAllWrap}>
                <Image src="/shopmore-point.webp" alt="" width={345} height={260} className={styles.viewAllPeek} aria-hidden="true" />
                <Link href="/shop" className={`btn btn-outline ${styles.viewAll}`} id="featured-view-all">
                  Shop for more
                </Link>
              </span>
            </div>
          </div>
        )}

        <div className={styles.grid}>
          {featured.map((item) => {

            return (
              <article key={item.id} className={styles.card}>
                <div className={styles.imageWrapOuter}>
                  <div className={styles.imageWrap}>
                    {item.hoverImage ? (
                      <>
                        <ProductMedia
                          src={item.image}
                          alt={item.name}
                          className={styles.imagePrimary}
                          loading="lazy"
                        />
                        <ProductMedia
                          src={item.hoverImage}
                          alt=""
                          className={styles.imageHover}
                          loading="lazy"
                          aria-hidden
                        />
                      </>
                    ) : (
                      <ProductMedia
                        src={item.image}
                        alt={item.name}
                        className={styles.image}
                        loading="lazy"
                      />
                    )}

                    <div className={styles.overlay}>

                  {(() => {
                    const { isMadeToOrder, isSoldOut } = getCardFulfillmentSummary(item);
                    return (
                      <QuickViewButton
                        name={item.name}
                        note={isSoldOut ? "Sold out" : isMadeToOrder ? "Made to order" : null}
                        onClick={() => setQuickViewPiece(item)}
                      />
                    );
                  })()}
                </div>
                </div>

              </div>
              <div className={styles.info}>
                {(() => {
                  const colName = getCollectionName(item);
                  return colName ? <span className={styles.category}>{colName}</span> : null;
                })()}
                <h3 className={styles.name}>{item.name}</h3>
                <div className={styles.priceRow}>
                  <span className={styles.price}>{formatPrice(item.price)}</span>
                </div>
              </div>
            </article>
          );
        })}
        </div>
      </div>

      {quickViewPiece && <QuickViewModal product={quickViewPiece} onClose={closeQuickView} />}
    </section>
  );
}

// Trigger rebuild
