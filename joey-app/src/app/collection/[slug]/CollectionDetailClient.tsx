"use client";
import QuickViewModal from "@/components/shop/QuickViewModal";
/* eslint-disable @typescript-eslint/no-explicit-any */
import { SkeletonLine } from "@/components/Skeleton";
import BackLink from "@/components/BackLink";
import { useState, useSyncExternalStore, useMemo, useCallback } from "react";
import Link from "next/link";
import { dataStore } from "@/lib/dataStore";
import styles from "../CollectionClient.module.css";
import shopStyles from "@/app/shop/ShopClient.module.css";
import eventStyles from "@/app/events/events.module.css";
import PageHeroShellImageLoader from "@/components/page-hero/PageHeroShellImageLoader";
import EventVideo from "@/app/events/[slug]/EventVideo";
import { PAGE_HERO_SHELL_CLASS, usePageHeroShellRenderProps } from "@/hooks/usePageHero";
import { useStoreLoading } from "@/hooks/useStoreLoading";
import type { Product, PublicCollection } from "@/lib/types";
import { ShopProductGridSkeleton } from "@/components/shop/ShopProductGridSkeleton";
import ProductMedia from "@/components/shop/ProductMedia";
import { getCardFulfillmentSummary } from "@/lib/variantUtils";
import { useMoney } from "@/store/currencyStore";
import QuickViewButton from "@/components/shop/QuickViewButton";



type WearFilter = "all" | "mens" | "womens";

const wearFilters: { id: WearFilter; label: string }[] = [
  { id: "all", label: "All" },
  { id: "mens", label: "Men's wear" },
  { id: "womens", label: "Women's wear" },
];

type CollectionDetailClientProps = {
  slug: string;
};

const EMPTY_PRODUCTS: Product[] = [];
const EMPTY_COLLECTIONS: PublicCollection[] = [];

export default function CollectionDetailClient({ slug }: CollectionDetailClientProps) {
  const products = useSyncExternalStore(dataStore.subscribe, dataStore.getProducts, () => EMPTY_PRODUCTS);
  const money = useMoney();
  const formatPrice = (price: number) => money(price);
  const collections = useSyncExternalStore(dataStore.subscribe, dataStore.getCollections, () => EMPTY_COLLECTIONS);
  const isStoreLoading = useStoreLoading();


  const [quickViewPiece, setQuickViewPiece] = useState<Product | null>(null);
  const closeQuickView = useCallback(() => setQuickViewPiece(null), []);
  const [wearFilter, setWearFilter] = useState<WearFilter>("all");

  const {
    empty: collectionHeroEmpty,
    shellSpinner: collectionHeroSpinner,
    style: collectionHeroStyle,
    showImageLoader: collectionHeroImageLoader,
    imageReady: collectionHeroImageReady,
  } = usePageHeroShellRenderProps("collection");

  // Find the specific collection - flexible case comparison
  const collection = collections.find(c => c.slug?.toLowerCase() === slug?.toLowerCase());

  const briefHero = (collection?.briefDescription ?? "").trim();

  const collectionGallery = useMemo(
    () => (collection?.galleryUrls ?? []).map((u: any) => String(u || "").trim()).filter(Boolean),
    [collection?.galleryUrls],
  );

  const { detailEyebrow, detailWriteup } = useMemo(() => {
    const raw = String(collection?.detailWriteup ?? "").trim()
      || String(collection?.description ?? "").trim();
    if (!raw) return { detailEyebrow: "", detailWriteup: "" };
    const lines = raw.split("\n");
    const first = lines[0]?.trim() || "";
    const looksLikeEyebrow =
      first.length > 0 &&
      first.length <= 48 &&
      lines.length > 1 &&
      !first.includes(".");
    if (!looksLikeEyebrow) {
      return { detailEyebrow: "", detailWriteup: raw };
    }
    return {
      detailEyebrow: first,
      detailWriteup: lines.slice(1).join("\n").trim(),
    };
  }, [collection?.detailWriteup, collection?.description]);

  const detailVideoUrl = String(collection?.detailVideoUrl ?? "").trim();
  const detailVideoPosterUrl = String(collection?.detailVideoPosterUrl ?? "").trim();
  const detailGallery = useMemo(
    () => (collection?.detailGalleryUrls ?? []).map((u: any) => String(u || "").trim()).filter(Boolean),
    [collection?.detailGalleryUrls],
  );

  const collectionProducts = useMemo(() => {
    if (!collection) return [];
    return products.filter(
      (p) =>
        p.category?.toLowerCase() === collection.slug?.toLowerCase() ||
        p.categoryName?.toLowerCase() === collection.name?.toLowerCase() ||
        p.category?.toLowerCase() === collection.name?.toLowerCase() ||
        p.category?.toLowerCase() === collection.slug?.replace(/-/g, " ").toLowerCase(),
    );
  }, [products, collection]);

  const getCollectionName = useMemo(() => {
    return (p: any): string => {
      const slug = String(p?.category || "").trim();
      if (!slug || slug === "none") return "";
      const match = (collections as any[]).find((c: any) => c?.slug === slug);
      return match?.name ? String(match.name) : "";
    };
  }, [collections]);

  const displayedProducts = useMemo(() => {
    let list = collectionProducts;
    if (wearFilter === "mens") {
      list = list.filter((p) => p.wearTag === "mens" || p.wearTag === "unisex");
    } else if (wearFilter === "womens") {
      list = list.filter((p) => p.wearTag === "womens" || p.wearTag === "unisex");
    }
    return list;
  }, [collectionProducts, wearFilter]);


  if (!collection) {
    if (isStoreLoading) {
      return (
        <div className={styles.page}>
          <div className={`${PAGE_HERO_SHELL_CLASS} ${styles.pageHeader}`}>
            <div className="container">
              <span className="section-label">COLLECTIONS</span>
              <p className={`t-display ${styles.pageTitle}`}><SkeletonLine dark width="46%" /></p>
              <p className={styles.pageSubtext}><SkeletonLine dark width="34%" /></p>
            </div>
          </div>
          <div className={styles.breadcrumbs}>
            <div className="container">
              <BackLink href="/collection" history />
            </div>
          </div>
          <div className={`section ${shopStyles.productsSection}`}>
            <div className="container">
              <ShopProductGridSkeleton />
            </div>
          </div>
        </div>
      );
    }
    return (
      <div className={styles.page}>
        <div
          className={`${PAGE_HERO_SHELL_CLASS} ${styles.pageHeader}`}
          data-page-hero-empty={collectionHeroEmpty ? "true" : "false"}
          data-page-hero-loading={collectionHeroSpinner ? "true" : "false"}
          style={collectionHeroStyle}
        >
          {collectionHeroImageLoader ? <PageHeroShellImageLoader /> : null}
          <div className="container">
            <span className="section-label">COLLECTIONS</span>
            <h1 className={`t-display ${styles.pageTitle}`}>Collection Not Found</h1>
            <p className={styles.pageSubtext}>
               We couldn&apos;t find a collection matching &quot;{slug}&quot;.
            </p>
          </div>
        </div>
        <div className="section">
          <div className="container">
             <Link href="/collection" className="btn btn-outline">Back to Collections</Link>
          </div>
        </div>
      </div>
    );
  }
  return (
    <div className={styles.page}>
      <div
        className={`${PAGE_HERO_SHELL_CLASS} ${styles.pageHeader}`}
        data-page-hero-empty={collectionHeroEmpty ? "true" : "false"}
        data-page-hero-loading={collectionHeroSpinner ? "true" : "false"}
        style={collectionHeroStyle}
      >
        {collectionHeroImageLoader ? <PageHeroShellImageLoader /> : null}
        <div className="container">
          <span className="section-label">COLLECTIONS</span>
          <h1 className={`t-display ${styles.pageTitle}`}>{collection.name}</h1>
          {briefHero ? (
            <p className={styles.pageSubtext}>{briefHero}</p>
          ) : null}
        </div>
      </div>

      <div className={styles.breadcrumbs}>
        <div className="container">
          <BackLink href="/collection" history />
        </div>
      </div>

      {collectionGallery.length > 0 ? (
        <section className={`${eventStyles.section} ${styles.collectionGallerySection}`}>
          <div className="container">
            <div className={`${eventStyles.shotsSection} ${styles.collectionShotsSection}`}>
              <div className={`${eventStyles.shotsGrid} ${styles.collectionShotsGrid}`} aria-label="Collection gallery">
                {collectionGallery.map((u: string, idx: number) => (
                  <div key={`${u}-${idx}`} className={`${eventStyles.shotCard} ${styles.collectionShotCard}`}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img className={`${eventStyles.shotImg} ${styles.collectionShotImg}`} src={u} alt="" loading="lazy" />
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>
      ) : null}

      {detailWriteup || detailEyebrow ? (
        <section className={`${styles.collectionDetailEditorial} ${styles.collectionDetailCentered}`}>
          <div className="container">
            <div className={styles.collectionDetailEditorialRow}>
              <div className={styles.collectionDetailProseCol}>
                <h2 className={`t-display ${styles.collectionDetailTitle}`}>
                  {detailEyebrow || collection.name}
                </h2>
                {detailWriteup ? (
                  <p className={styles.collectionDetailProse}>{detailWriteup}</p>
                ) : null}
              </div>
            </div>
          </div>
        </section>
      ) : null}

      {detailVideoUrl ? (
        <section className={styles.collectionDetailVideoSection} aria-label="Collection video">
          <div className="container">
            <div className={styles.collectionDetailVideoFrame}>
              <EventVideo src={detailVideoUrl} posterUrl={detailVideoPosterUrl || undefined} />
            </div>
          </div>
        </section>
      ) : null}

      {detailGallery.length > 0 ? (
        <section className={`${eventStyles.section} ${styles.collectionGallerySection}`}>
          <div className="container">
            <div className={`${eventStyles.shotsSection} ${styles.collectionShotsSection}`}>
              <div className={`${eventStyles.shotsGrid} ${styles.collectionShotsGrid}`} aria-label="More collection images">
                {detailGallery.map((u: string, idx: number) => (
                  <div key={`${u}-${idx}`} className={`${eventStyles.shotCard} ${styles.collectionShotCard}`}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img className={`${eventStyles.shotImg} ${styles.collectionShotImg}`} src={u} alt="" loading="lazy" />
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>
      ) : null}

      {collectionProducts.length > 0 ? (
        <div className={shopStyles.wearFilterBar}>
          <div className={`container ${shopStyles.wearFilterInner}`}>
            <span className={shopStyles.wearFilterLabel} id="collection-wear-filter-label">
              Shop by
            </span>
            <div
              className={shopStyles.wearPills}
              role="group"
              aria-labelledby="collection-wear-filter-label"
            >
              {wearFilters.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  className={`${shopStyles.wearPill} ${wearFilter === f.id ? shopStyles.wearPillActive : ""}`}
                  onClick={() => setWearFilter(f.id)}
                  aria-pressed={wearFilter === f.id}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      ) : null}

      {/* Product grid — same markup/styles as Shop */}
      <div id="collection-products" className={`section ${shopStyles.productsSection}`}>
        <div className="container container-wide">
          {collectionProducts.length === 0 ? (
            <div className={shopStyles.empty}>
              <p>This collection is currently being updated. Please check back soon.</p>
              <Link href="/collection" className="btn btn-outline mt-4">
                Browse All Collections
              </Link>
            </div>
          ) : displayedProducts.length === 0 ? (
            <div className={shopStyles.empty}>
              <p>No pieces match this filter yet. Try &quot;All&quot; or another wear option.</p>
              <button type="button" className="btn btn-outline mt-4" onClick={() => setWearFilter("all")}>
                Show all pieces
              </button>
            </div>
          ) : (
            <div className={shopStyles.grid}>
              {displayedProducts.map((p) => {

                return (
                  <article key={p.id} className={shopStyles.card}>
                    <div className={shopStyles.imageWrapOuter}>
                      <div className={shopStyles.imageWrap}>
                        {p.hoverImage ? (
                          <>
                            <ProductMedia src={p.image} alt={p.name} className={shopStyles.imagePrimary} loading="lazy" />
                            <ProductMedia src={p.hoverImage} alt="" className={shopStyles.imageHover} loading="lazy" aria-hidden />
                          </>
                        ) : (
                          <ProductMedia src={p.image} alt={p.name} className={shopStyles.image} loading="lazy" />
                        )}

                        <div className={shopStyles.overlay}>

                        {(() => {
                          const { isMadeToOrder, isSoldOut } = getCardFulfillmentSummary(p);
                          return (
                            <QuickViewButton
                              name={p.name}
                              note={isSoldOut ? "Sold out" : isMadeToOrder ? "Made to order" : null}
                              onClick={() => setQuickViewPiece(p)}
                            />
                          );
                        })()}
                      </div>
                    </div>

                  </div>
                  <div className={shopStyles.info}>
                    <span className={shopStyles.category}>{getCollectionName(p)}</span>
                    <h2 className={shopStyles.name}>{p.name}</h2>
                    <div className={shopStyles.priceRow}>
                      <span className={shopStyles.price}>{formatPrice(p.price)}</span>
                      {p.originalPrice ? (
                        <span className={shopStyles.originalPrice}>{formatPrice(p.originalPrice)}</span>
                      ) : null}
                    </div>
                  </div>
                </article>
              );
            })}
            </div>
          )}
        </div>
      </div>

      {/* Quick View Modal */}
      {quickViewPiece && <QuickViewModal product={quickViewPiece} onClose={closeQuickView} />}
    </div>
  );
}
