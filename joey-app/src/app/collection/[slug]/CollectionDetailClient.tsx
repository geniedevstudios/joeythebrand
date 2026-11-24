"use client";
/* eslint-disable @typescript-eslint/no-explicit-any */
import { useState, useEffect, useSyncExternalStore, useMemo } from "react";
import Link from "next/link";
import { Clock } from "lucide-react";
import { toast } from "sonner";
import { useRouter } from "next/navigation";
import { dataStore } from "@/lib/dataStore";
import QuickViewIconButtons from "@/components/shop/QuickViewIconButtons";
import SizePicker from "@/components/shop/SizePicker";
import styles from "../CollectionClient.module.css";
import shopStyles from "@/app/shop/ShopClient.module.css";
import eventStyles from "@/app/events/events.module.css";
import PageHeroShellImageLoader from "@/components/page-hero/PageHeroShellImageLoader";
import EventVideo from "@/app/events/[slug]/EventVideo";
import { PAGE_HERO_SHELL_CLASS, usePageHeroShellRenderProps } from "@/hooks/usePageHero";
import { useStoreLoading } from "@/hooks/useStoreLoading";
import { wishlistStore, type WishlistItem } from "@/store/wishlistStore";
import type { Product, PublicCollection } from "@/lib/types";
import { ShopProductGridSkeleton } from "@/components/shop/ShopProductGridSkeleton";
import ProductMedia from "@/components/shop/ProductMedia";
import GalleryNav, { stepGalleryImage } from "@/components/shop/GalleryNav";
import ProductNameRow from "@/components/shop/ProductNameLabels";
import { getVariantStockStatus, isColorUnavailable, getVariantStorefrontSizes, getCardFulfillmentSummary } from "@/lib/variantUtils";
import { formatSizeLabel } from "@/lib/formatSizeLabel";
import { getStorefrontSizes } from "@/lib/wearSizes";


const formatPrice = (price: number) => `GHC ${price.toLocaleString()}`;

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
const EMPTY_WISHLIST: WishlistItem[] = [];

export default function CollectionDetailClient({ slug }: CollectionDetailClientProps) {
  const router = useRouter();
  const products = useSyncExternalStore(dataStore.subscribe, dataStore.getProducts, () => EMPTY_PRODUCTS);
  const collections = useSyncExternalStore(dataStore.subscribe, dataStore.getCollections, () => EMPTY_COLLECTIONS);
  const isStoreLoading = useStoreLoading();

  const wishlistItems = useSyncExternalStore(wishlistStore.subscribe, wishlistStore.getItems, () => EMPTY_WISHLIST);

  const [quickViewPiece, setQuickViewPiece] = useState<Product | null>(null);
  const [quickViewColorVariantId, setQuickViewColorVariantId] = useState<string>("main-color");
  const [activeImage, setActiveImage] = useState<string>("");
  const [qty, setQty] = useState(1);
  const [selectedSize, setSelectedSize] = useState("");
  const [quickViewFit, setQuickViewFit] = useState("Standard");
  const [addStatus, setAddStatus] = useState<"idle" | "adding" | "added">("idle");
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

  useEffect(() => {
    if (quickViewPiece) {
      document.body.style.overflow = "hidden";
      setQty(1);
      setSelectedSize("");
      setQuickViewColorVariantId("main-color");
      if (quickViewPiece.wearTag === "womens") {
        setQuickViewFit("Standard");
      } else if (quickViewPiece.wearTag === "unisex") {
        setQuickViewFit("Men");
      } else {
        setQuickViewFit("Standard");
      }
    } else {
      document.body.style.overflow = "";
      setActiveImage("");
    }
    return () => { document.body.style.overflow = ""; };
  }, [quickViewPiece]);

  const isInWishlist = (id: string) => wishlistItems.some((item) => item.id === id);
  const toggleWishlist = (p: Product) => {
    const wasInWishlist = isInWishlist(p.id);
    wishlistStore.toggleItem({
      id: p.id,
      name: p.name,
      price: String(p.price),
      image: p.image,
      hoverImage: p.hoverImage,
      category: p.categoryName,
    });
    toast.success(wasInWishlist ? `${p.name} removed from wishlist` : `${p.name} added to wishlist`);
  };

  const handleAddToCart = () => {
    if (!quickViewPiece) return;
    if (!selectedSize) {
      toast.error("Please pick a size before adding to cart.");
      return;
    }
    setAddStatus("adding");
    setTimeout(() => {
      import("@/store/cartStore").then(({ cartStore }) => {
        const stockStatus = getVariantStockStatus(
          quickViewPiece,
          quickViewActiveVariant,
          undefined,
          selectedSize || null,
        );
        const isBespokeProduct = stockStatus.isBespokeProduct;
        cartStore.addItem({
          productId: quickViewPiece.id,
          name: quickViewPiece.name,
          color: quickViewActiveVariant?.name ,
          colorHex: quickViewActiveVariant?.colorHex,
          size: selectedSize || "Standard",
          fit: (quickViewPiece.wearTag === "womens" || quickViewPiece.wearTag === "unisex") ? quickViewFit : undefined,
          wearTag: quickViewPiece.wearTag,
          price: stockStatus.unitPrice,
          image: quickViewGalleryImages[0] || quickViewPiece.image,
          image2: quickViewGalleryImages[1] || quickViewPiece.images?.[0],
          quantity: qty,
          maxStock: isBespokeProduct ? stockStatus.mtoMaxQtyPerOrder : stockStatus.availablePhysicalStock,
          availablePhysicalStock: stockStatus.availablePhysicalStock,
          mtoMaxQtyPerOrder: stockStatus.mtoMaxQtyPerOrder,
          canFallbackToMadeToOrder: stockStatus.canFallbackToMadeToOrder,
          fulfillmentChoice: isBespokeProduct ? "made_to_order" : "ready_to_wear",
          isMadeToOrder: isBespokeProduct || undefined,
          leadDays: isBespokeProduct ? stockStatus.leadDays : undefined,
          isBespoke: isBespokeProduct || undefined,
          bespokeLeadDays: isBespokeProduct ? (stockStatus.bespokeLeadDays ?? 14) : undefined,
          variantId: stockStatus.variantId !== "base" ? stockStatus.variantId : undefined,
        });
        setAddStatus("added");
        setTimeout(() => setAddStatus("idle"), 2000);
      });
    }, 400);
  };
  const getAvailableSizes = (prod: any, fit?: string) => getStorefrontSizes(prod, fit);
  const quickViewColorVariants = useMemo(() => {
    if (!quickViewPiece || !quickViewPiece.variants) return [];
    return quickViewPiece.variants.filter((v: any) => v.type === "color");
  }, [quickViewPiece]);

  const quickViewActiveVariant = useMemo(() => {
    return quickViewColorVariants.find((v: any) => v.id === quickViewColorVariantId) ?? quickViewColorVariants[0];
  }, [quickViewColorVariants, quickViewColorVariantId]);


  const quickViewGalleryImages = useMemo(() => {
    if (!quickViewPiece) return [];
    
    let imagesToUse = quickViewPiece.images || [];

    if (quickViewActiveVariant && quickViewActiveVariant.id !== "main-color" && quickViewActiveVariant.images && quickViewActiveVariant.images.length > 0) {
      imagesToUse = quickViewActiveVariant.images;
    }

    return [quickViewPiece.image, ...imagesToUse].filter((v, i, a) => v && v.trim() !== "" && a.indexOf(v) === i);
  }, [quickViewPiece, quickViewActiveVariant]);

  useEffect(() => {
    if (quickViewGalleryImages.length > 0) {
      setActiveImage(quickViewGalleryImages[0]);
    }
  }, [quickViewGalleryImages]);

  if (!collection) {
    if (isStoreLoading) {
      return (
        <div className={styles.page}>
          <div
            className={`${PAGE_HERO_SHELL_CLASS} ${styles.pageHeader}`}
            style={{ background: "#e8e5e0", minHeight: 280 }}
          >
            <div className="container" style={{ paddingTop: 80 }}>
              <div className="skeleton" style={{ height: 12, width: 100, marginBottom: 16 }} />
              <div className="skeleton" style={{ height: 52, width: "55%", marginBottom: 12 }} />
              <div className="skeleton" style={{ height: 16, width: "40%" }} />
            </div>
          </div>
          <div className={`section ${shopStyles.productsSection}`}>
            <div className="container">
              <ShopProductGridSkeleton count={6} />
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
          <button
            type="button"
            className={`${styles.crumbLink} ${styles.crumbBackBtn}`}
            onClick={() => {
              if (window.history.length > 1) {
                router.back();
              } else {
                router.push("/collection");
              }
            }}
          >
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
              className={styles.crumbBackIcon}
            >
              <path d="M15 18l-6-6 6-6" />
            </svg>
            Back
          </button>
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
        <div className="container">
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
                const colorVariants = (p.variants || []).filter((v: any) => v.type === "color");
                const hasColors = colorVariants.length > 1;
                const swatchesToShow = colorVariants.slice(0, 3);
                const totalColors = colorVariants.length;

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

                        {hasColors && (
                          <div className={shopStyles.colorIndicatorWrap} aria-label={`${totalColors} colors available`}>
                            {swatchesToShow.map((v: any) => (
                              <div
                                key={v.id}
                                className={shopStyles.colorSwatch}
                                style={{ backgroundColor: v.colorHex || "#ccc", backgroundImage: (v.thumbnailUrl || (v.images && v.images[0]) || (v.id === "main-color" ? p.image : null) || null) ? `url(${v.thumbnailUrl || (v.images && v.images[0]) || (v.id === "main-color" ? p.image : null) || ""})` : "none", backgroundSize: "cover", backgroundPosition: "center" }}
                                aria-hidden="true"
                              />
                            ))}
                            {totalColors > 3 && (
                              <span className={shopStyles.colorCount}>3+</span>
                            )}
                          </div>
                        )}

                        <div className={shopStyles.overlay}>
                          <div className={shopStyles.actionButtons}>
                        <button
                          className={shopStyles.iconBtn}
                          aria-label="Quick View"
                          title="Quick View"
                          onClick={() => setQuickViewPiece(p)}
                        >
                          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                            <circle cx="6" cy="15" r="4"/><circle cx="18" cy="15" r="4"/><path d="M14 15a2 2 0 0 0-2-2 2 2 0 0 0-2 2"/><path d="M2.5 13 5 7c.7-1.3 1.4-2 3-2"/><path d="M21.5 13 19 7c-.7-1.3-1.5-2-3-2"/>
                          </svg>
                        </button>
                        </div>

                        <div className={shopStyles.pickMeWrap}>
                          {(() => {
                            const { isMadeToOrder, isSoldOut } = getCardFulfillmentSummary(p);
                            return isMadeToOrder ? (
                              <Link
                                href={`/shop/${p.slug || p.id}`}
                                className={shopStyles.pickMeBtn}
                                aria-label={`View ${p.name}`}
                              >
                                Made to Order
                              </Link>
                            ) : isSoldOut ? (
                              <span className={`${shopStyles.pickMeBtn} ${shopStyles.soldOutBtn}`}>
                                Sold Out
                              </span>
                            ) : (
                              <Link
                                href={`/shop/${p.slug || p.id}`}
                                className={shopStyles.pickMeBtn}
                                aria-label={`View ${p.name}`}
                              >
                                Pick Me
                              </Link>
                            );
                          })()}
                        </div>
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
      {quickViewPiece && (
        <div className={styles.modalBackdrop} onClick={() => setQuickViewPiece(null)} aria-hidden="true">
          <div className={styles.modalContent} onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true" aria-labelledby="modal-title">
            <button className={styles.modalClose} onClick={() => setQuickViewPiece(null)} aria-label="Close modal">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                <line x1="18" y1="6" x2="6" y2="18"></line>
                <line x1="6" y1="6" x2="18" y2="18"></line>
              </svg>
            </button>
            <div className={styles.modalGrid}>
              {(() => {
                const quickViewStockStatus = getVariantStockStatus(quickViewPiece, quickViewActiveVariant, undefined, selectedSize);
                const quickViewMaxQty = quickViewStockStatus.isMadeToOrderProduct
                  ? quickViewStockStatus.mtoMaxQtyPerOrder
                  : quickViewStockStatus.availablePhysicalStock;
                return (
                  <>
              <div className={styles.modalImageWrap}>
                <ProductMedia
                  src={activeImage || quickViewGalleryImages[0] || quickViewPiece.image}
                  alt={quickViewPiece.name}
                  className={styles.modalImage}
                />
                <GalleryNav
                  count={quickViewGalleryImages.length}
                  onPrev={() => setActiveImage((img) => stepGalleryImage(quickViewGalleryImages, img || quickViewGalleryImages[0] || quickViewPiece.image, -1))}
                  onNext={() => setActiveImage((img) => stepGalleryImage(quickViewGalleryImages, img || quickViewGalleryImages[0] || quickViewPiece.image, 1))}
                />
              </div>

              <div className={styles.modalInfo}>
                <ProductNameRow
                  product={quickViewPiece}
                  isBespoke={quickViewStockStatus.isBespokeProduct}
                  isOutOfStock={quickViewStockStatus.isSelectedOutOfStock}
                >
                  <h2 id="modal-title" className={`t-display ${styles.modalTitle}`}>
                    {(quickViewActiveVariant && quickViewActiveVariant.id !== "main-color" && quickViewActiveVariant.productNameOverride ? quickViewActiveVariant.productNameOverride : quickViewPiece.name)}
                  </h2>
                </ProductNameRow>
                <div className={styles.modalPriceRow}>
                  <span className={styles.modalPrice}>GHC {quickViewPiece.price.toLocaleString()}</span>
                  {(quickViewPiece as any).originalPrice && <span className={styles.modalOriginalPrice}>GHC {(quickViewPiece as any).originalPrice.toLocaleString()}</span>}
                </div>

                <p className={styles.modalDesc}>{quickViewPiece.description}</p>
                <p className={styles.modalDescNote}>
                  Authentic Hand Woven. Available on backorder.
                </p>

                {quickViewColorVariants.length > 0 && (
                  <>
                    {quickViewColorVariants.length > 1 && (
                      <div className={styles.colorSelectorSection}>
                        <div className={styles.colorSelectorSwatches}>
                          {quickViewColorVariants.map((v: any) => (
                            <button
                              key={v.id}
                              className={`${styles.colorSelectorBtn} ${quickViewActiveVariant?.id === v.id ? styles.colorSelectorBtnActive : ""}`}
                              style={{ backgroundColor: v.colorHex || "#ccc", backgroundImage: (v.thumbnailUrl || (v.images && v.images[0]) || (v.id === "main-color" ? quickViewPiece.image : null) || null) ? `url(${v.thumbnailUrl || (v.images && v.images[0]) || (v.id === "main-color" ? quickViewPiece.image : null) || ""})` : "none", backgroundSize: "cover", backgroundPosition: "center" }}
                              onClick={() => {
                                setQuickViewColorVariantId(v.id);
                                setSelectedSize("");
                                setQty(1);
                              }}
                              aria-label={`Select color ${v.colorHex}`}
                              title={v.name || "Color"}
                            />
                          ))}
                        </div>
                      </div>
                    )}

                  </>
                )}


                {(quickViewPiece.wearTag === "womens" || quickViewPiece.wearTag === "unisex") && (
                  <div className={styles.modalSizeRow} style={{ marginBottom: "1rem" }}>
                    <span className={styles.qtyLabel}>{quickViewPiece.wearTag === "unisex" ? "Gender:" : "Fit:"}</span>
                    <div className={styles.modalFitSelector}>
                      {(quickViewPiece.wearTag === "unisex" ? ["Men", "Women"] : ["Standard", "Thick"]).map((fit) => (
                        <button
                          key={fit}
                          className={`${styles.fitBtn} ${quickViewFit === fit ? styles.fitBtnActive : ""}`}
                          onClick={() => { setQuickViewFit(fit); setSelectedSize(""); setQty(1); }}
                        >
                          {fit}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <div className={styles.modalSizeRow}>
                  <span className={styles.qtyLabel}>Select size{selectedSize ? ` — ${selectedSize}` : ""}</span>
                  <SizePicker
                    sizes={getVariantStorefrontSizes(quickViewPiece, quickViewFit, quickViewActiveVariant)}
                    selected={selectedSize}
                    onChange={(next) => { setSelectedSize(next); setQty(1); }}
                    formatLabel={(sz) => formatSizeLabel(sz, quickViewFit, quickViewPiece.wearTag)}
                  />
                </div>

                {(() => {
                  const isBespoke = quickViewStockStatus.isBespokeProduct;
                  return !isBespoke && quickViewStockStatus.isSelectedOutOfStock ? (
                    <p className={shopStyles.customNotice} style={{ color: "#c00", background: "#fee", margin: "12px 0" }}>
                      This item is currently out of stock.
                    </p>
                  ) : null;
                })()}

                <div className={styles.modalQtyRow}>
                  <div className={styles.qtyControl}>
                    <button className={styles.qtyBtn} onClick={() => setQty(Math.max(1, qty - 1))} aria-label="Decrease quantity">−</button>
                    <span className={styles.qtyVal}>{qty}</span>
                    <button 
                      className={styles.qtyBtn} aria-label="Increase quantity" 
                      onClick={() => {
                        const isBespoke = quickViewStockStatus.isBespokeProduct;
                        if (qty < quickViewMaxQty) {
                          setQty(qty + 1);
                        } else {
                          toast.error(`Only ${quickViewMaxQty} items available.`);
                        }
                      }}
                      disabled={qty >= quickViewMaxQty}
                    >+</button>
                  </div>
                </div>

                <div className={styles.modalActions}>
                  {(() => {
                    const isBespoke = quickViewStockStatus.isBespokeProduct;
                    return (
                      <button
                        className={`btn btn-primary ${styles.modalAddBtn}`}
                        onClick={handleAddToCart}
                        disabled={(quickViewStockStatus.isSelectedOutOfStock && !isBespoke) || addStatus !== "idle"}
                        style={{ transition: "all 0.3s ease", flex: 1, justifyContent: "center" }}
                      >
                        {quickViewStockStatus.isSelectedOutOfStock && !isBespoke
                          ? "Out of Stock"
                          : isBespoke
                            ? (addStatus === "idle" ? "Order Made to Order" : addStatus === "adding" ? "Adding..." : "Added ✓")
                            : (addStatus === "idle" ? "Add To Cart" : addStatus === "adding" ? "Adding..." : "Added ✓")}
                      </button>
                    );
                  })()}
                  <QuickViewIconButtons
                    item={quickViewPiece}
                    saved={isInWishlist(quickViewPiece.id)}
                    onToggleWishlist={() => toggleWishlist(quickViewPiece)}
                  />
                </div>

                {(() => {
                  const isBespoke = quickViewStockStatus.isBespokeProduct;
                  return isBespoke ? (
                    <div role="status" aria-live="polite" style={{ display: "inline-flex", alignItems: "center", gap: "6px", marginTop: "14px", marginBottom: "2px", fontSize: "0.78rem", color: "var(--alaska-gray)", whiteSpace: "nowrap" }}>
                      <Clock aria-hidden style={{ flex: "0 0 auto", opacity: 0.85, width: "14px", height: "14px", color: "var(--alaska-gray)" }} />
                      <span>
                        Made to Order piece handcrafted for you within {quickViewStockStatus.bespokeLeadDays || 14} days
                      </span>
                    </div>
                  ) : null;
                })()}

                <div className={styles.modalMeta}>
                  <p><span>Collection:</span> {getCollectionName(quickViewPiece)}</p>
                </div>
                <Link href={`/shop/${quickViewPiece.slug || quickViewPiece.id}`} className={styles.modalFullDetail}>
                  View Full Details
                </Link>
              </div>
                  </>
                );
              })()}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
