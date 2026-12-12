"use client";
import QuickViewModal from "@/components/shop/QuickViewModal";
/* eslint-disable @typescript-eslint/no-explicit-any */
import { ShopProductGridSkeleton } from "@/components/shop/ShopProductGridSkeleton";
import { useState, useEffect, useRef, useSyncExternalStore, useMemo, useCallback } from "react";
import { useRouter } from "next/navigation";
import { useSearchParams } from "next/navigation";
import ShopFilter, { matchesFilters, noFilters, type ShopFilters } from "@/components/shop/ShopFilter";
import styles from "./ShopClient.module.css";
import CollectionsSection from "@/components/home/CollectionsSection";
import { dataStore } from "@/lib/dataStore";
import { useStoreLoading } from "@/hooks/useStoreLoading";
import PageHeroShellImageLoader from "@/components/page-hero/PageHeroShellImageLoader";
import { PAGE_HERO_SHELL_CLASS, usePageHeroShellRenderProps } from "@/hooks/usePageHero";
import ProductMedia from "@/components/shop/ProductMedia";
import { getCardFulfillmentSummary } from "@/lib/variantUtils";
import { useMoney } from "@/store/currencyStore";
import QuickViewButton from "@/components/shop/QuickViewButton";
import { pieceInCollection } from "@/components/NavMegaMenu";

const MAX_SEARCH_RESULTS = 6;



const EMPTY_ARRAY: any[] = [];
const EMPTY_COLLECTIONS: any[] = [];
const _getEmptyArray = () => EMPTY_ARRAY;
const _getProducts = () => dataStore.getProducts();
const _getCollections = () => dataStore.getCollections();
const _getEmptyCollections = () => EMPTY_COLLECTIONS;



export default function ShopClient() {
  const router = useRouter();
  const [selectedCollectionSlug, setSelectedCollectionSlug] = useState<string | null>(null);
  const [filters, setFilters] = useState<ShopFilters>(noFilters);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchFocused, setSearchFocused] = useState(false);
  const searchWrapRef = useRef<HTMLDivElement>(null);
  const [quickViewPiece, setQuickViewPiece] = useState<any>(null);
  const closeQuickView = useCallback(() => setQuickViewPiece(null), []);
  const searchParams = useSearchParams();
  const products = useSyncExternalStore(dataStore.subscribe, _getProducts, _getEmptyArray);
  const money = useMoney();
  const collections = useSyncExternalStore(dataStore.subscribe, _getCollections, _getEmptyCollections);
  const isStoreLoading = useStoreLoading();

  const getCollectionName = useCallback(
    (p: any): string => {
      const slug = String(p?.category || "").trim();
      if (!slug || slug === "none") return "";
      const match = (collections as any[]).find((c: any) => c?.slug === slug);
      return match?.name ? String(match.name) : "";
    },
    [collections],
  );

  // Close search dropdown on outside click
  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (searchWrapRef.current && !searchWrapRef.current.contains(e.target as Node)) {
        setSearchFocused(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Search results (dropdown only — does NOT filter the grid)
  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    return products
      .filter((p: any) => {
        const colName = getCollectionName(p).toLowerCase();
        return (
          p.name?.toLowerCase().includes(q) ||
          p.categoryName?.toLowerCase().includes(q) ||
          colName.includes(q)
        );
      })
      .slice(0, MAX_SEARCH_RESULTS);
  }, [products, searchQuery, getCollectionName]);

  const scrollToPieces = useCallback(() => {
    document.getElementById("shop-pieces")?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, []);

  useEffect(() => {
    const raw = searchParams.get("collection");
    const slug = raw?.trim() || "";
    if (!slug) {
      // e.g. moving from "Men · Collection X" to plain "Women" in the nav
      setSelectedCollectionSlug(null);
      return;
    }

    // Allow direct linking from home and marketing pages.
    setSelectedCollectionSlug(slug);
    // Defer scroll until after initial render.
    setTimeout(() => scrollToPieces(), 50);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  // Men / Women from the nav (?wear=men|women) is the filter's "Shop by" choice: one source of truth,
  // so the filter always matches the page. Unisex pieces show in both.
  const wearParam = (searchParams.get("wear") || "").toLowerCase();
  const wear: "men" | "women" | null = wearParam === "men" || wearParam === "women" ? wearParam : null;
  const activeFilters = useMemo<ShopFilters>(
    () => ({ ...filters, wear: wear === "men" ? "mens" : wear === "women" ? "womens" : "all" }),
    [filters, wear],
  );
  const applyFilters = useCallback(
    (next: ShopFilters) => {
      setFilters(next);
      if (next.wear === activeFilters.wear) return;
      const params = new URLSearchParams(searchParams.toString());
      if (next.wear === "all") params.delete("wear");
      else params.set("wear", next.wear === "mens" ? "men" : "women");
      const qs = params.toString();
      router.replace(qs ? `/shop?${qs}` : "/shop", { scroll: false });
    },
    [activeFilters.wear, router, searchParams],
  );
  const inCollection = useMemo(() => {
    if (!selectedCollectionSlug) return products;
    const col = collections.find((c: any) => c.slug === selectedCollectionSlug);
    return products.filter((p: any) => p.category === selectedCollectionSlug || (col && pieceInCollection(p, col)));
  }, [products, collections, selectedCollectionSlug]);
  const filtered = useMemo(
    () => inCollection.filter((p: any) => matchesFilters(p, activeFilters)),
    [inCollection, activeFilters],
  );

  const formatPrice = (price: number) => money(price);
  const {
    empty: shopHeroEmpty,
    shellSpinner: shopHeroSpinner,
    style: shopHeroStyle,
    showImageLoader: shopHeroImageLoader,
    imageReady: shopHeroImageReady,
  } = usePageHeroShellRenderProps("shop");

  return (
    <div className={styles.page}>
      <div
        className={`${PAGE_HERO_SHELL_CLASS} ${styles.pageHeader}`}
        data-page-hero-empty={shopHeroEmpty ? "true" : "false"}
        data-page-hero-loading={shopHeroSpinner ? "true" : "false"}
        data-page-hero-ready={shopHeroImageReady ? "true" : "false"}
        style={shopHeroStyle}
      >
        {shopHeroImageLoader ? <PageHeroShellImageLoader /> : null}
        <div className="container">
          <span className="section-label">The Shop</span>
          <h1 className={`t-display ${styles.pageTitle}`}>{wear === "men" ? "Men" : wear === "women" ? "Women" : "Shop"}</h1>
          <p className={styles.pageSubtext}>
            Every piece crafted with intention.
          </p>

          {/* Glassy search bar */}
          <div className={styles.searchBarWrap} ref={searchWrapRef}>
            <div className={styles.searchBar}>
              <svg
                className={styles.searchIcon}
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <circle cx="11" cy="11" r="8" />
                <line x1="21" y1="21" x2="16.65" y2="16.65" />
              </svg>
              <input
                id="shop-search"
                type="text"
                className={styles.searchInput}
                placeholder="Find your signature look..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onFocus={() => setSearchFocused(true)}
                onKeyDown={(e) => {
                  if (e.key === "Escape") {
                    setSearchFocused(false);
                    (e.target as HTMLInputElement).blur();
                  }
                }}
                autoComplete="off"
                spellCheck={false}
              />
              {searchQuery && (
                <button
                  type="button"
                  className={styles.searchClear}
                  onClick={() => { setSearchQuery(""); setSearchFocused(false); }}
                  aria-label="Clear search"
                >
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <line x1="18" y1="6" x2="6" y2="18" />
                    <line x1="6" y1="6" x2="18" y2="18" />
                  </svg>
                </button>
              )}
            </div>

            {/* Search Results Dropdown */}
            {searchFocused && searchQuery.trim() && (
              <div className={styles.searchDropdown}>
                {searchResults.length > 0 ? (
                  searchResults.map((p: any) => (
                    <button
                      key={p.id}
                      type="button"
                      className={styles.searchResultItem}
                      onClick={() => {
                        setSearchFocused(false);
                        setSearchQuery("");
                        router.push(`/shop/${p.slug || p.id}`);
                      }}
                    >
                      <div className={styles.searchResultImageWrap}>
                        <ProductMedia
                          src={p.image}
                          alt={p.name}
                          className={styles.searchResultImage}
                        />
                      </div>
                      <div className={styles.searchResultInfo}>
                        <span className={styles.searchResultName}>{p.name}</span>
                        <span className={styles.searchResultMeta}>
                          {getCollectionName(p) || p.categoryName || ""}
                          {p.price ? ` · ${money(p.price)}` : ""}
                        </span>
                      </div>
                    </button>
                  ))
                ) : (
                  <div className={styles.searchNoResults}>
                    <span>No pieces found for &ldquo;{searchQuery.trim()}&rdquo;</span>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      <div className={styles.collectionsSectionWrap}>
        <CollectionsSection headingId="shop-collections-heading" viewAllId="shop-collections-view-all" />
      </div>

      <ShopFilter pieces={inCollection} filters={activeFilters} onChange={applyFilters} hideWear={wear !== null} />

      <div id="shop-pieces" className={`section ${styles.productsSection}`}>
        <div className="container container-wide">
          {isStoreLoading ? (
            <ShopProductGridSkeleton />
          ) : filtered.length === 0 ? (
            <div className={styles.empty}>
              {products.length === 0 ? (
                <p>Our shop is currently being updated. Please check back soon for new pieces.</p>
              ) : (
                <>
                  <p>No pieces match these filters.</p>
                  <button type="button" className="btn btn-outline" style={{ marginTop: "var(--space-md)" }} onClick={() => applyFilters({ ...noFilters, wear: activeFilters.wear })}>
                    Clear filters
                  </button>
                </>
              )}
            </div>
          ) : (
            <div className={styles.grid}>
              {filtered.map((p: any) => {

                return (
                  <article key={p.id} className={styles.card}>
                    <div className={styles.imageWrapOuter}>
                      <div className={styles.imageWrap}>
                        {p.hoverImage ? (
                          <>
                            <ProductMedia src={p.image} alt={p.name} className={styles.imagePrimary} loading="lazy" />
                            <ProductMedia src={p.hoverImage} alt="" className={styles.imageHover} loading="lazy" aria-hidden="true" />
                          </>
                        ) : (
                          <ProductMedia src={p.image} alt={p.name} className={styles.image} loading="lazy" />
                        )}

                        <div className={styles.overlay}>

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
                  <div className={styles.info}>
                    <span className={styles.category}>
                      {(() => {
                        const colName = getCollectionName(p);
                        return colName ? colName : null;
                      })()}
                    </span>
                    <h2 className={styles.name}>{p.name}</h2>
                    <div className={styles.priceRow}>
                      <span className={styles.price}>{formatPrice(p.price)}</span>
                      {p.originalPrice && (
                        <span className={styles.originalPrice}>{formatPrice(p.originalPrice)}</span>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
            </div>
          )}
        </div>
      </div>

      {quickViewPiece && (
        <QuickViewModal product={quickViewPiece} onClose={closeQuickView} />
      )}

    </div>
  );
}
