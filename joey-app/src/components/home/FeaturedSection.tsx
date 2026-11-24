"use client";
/* eslint-disable @typescript-eslint/no-explicit-any */
import Link from "next/link";
import { Clock, Ruler } from "lucide-react";
import { useEffect, useMemo, useSyncExternalStore, useState } from "react";
import { createPortal } from "react-dom";
import { toast } from "sonner";
import { dataStore } from "@/lib/dataStore";
import { wishlistStore } from "@/store/wishlistStore";
import { formatSizeLabel } from "@/lib/formatSizeLabel";
import { getStorefrontSizes } from "@/lib/wearSizes";
import { useStoreLoading } from "@/hooks/useStoreLoading";
import type { Product } from "@/lib/types";
import type { WishlistItem } from "@/store/wishlistStore";
import ProductMedia from "@/components/shop/ProductMedia";
import GalleryNav, { stepGalleryImage } from "@/components/shop/GalleryNav";
import ProductNameRow from "@/components/shop/ProductNameLabels";
import SizeGuideModal, { type SizeGuideKind } from "@/components/SizeGuideModal";
import QuickViewIconButtons from "@/components/shop/QuickViewIconButtons";
import SizePicker from "@/components/shop/SizePicker";
import styles from "./FeaturedSection.module.css";
import { getVariantStockStatus, isColorUnavailable, getVariantStorefrontSizes, getCardFulfillmentSummary } from "@/lib/variantUtils";

const EMPTY_PRODUCTS: Product[] = [];
const EMPTY_WISHLIST: WishlistItem[] = [];
const EMPTY_COLLECTIONS: any[] = [];



function FeaturedSectionSkeleton() {
  return (
    <section className={`section ${styles.featured}`} id="featured" aria-busy="true">
      <div className="container">
        <div className={styles.headerWrapper}>
          <span className="section-label" style={{ display: 'flex', marginBottom: 'var(--space-md)' }}>Crafted with intention</span>
          <div className={styles.header}>
            <h2 className={`t-heading ${styles.heading}`} style={{ marginTop: 0 }}>Pieces that speak first.</h2>
            <Link href="/shop" className={`btn btn-outline ${styles.viewAll}`} id="featured-view-all">
              Shop for more
            </Link>
          </div>
        </div>
        <div className={styles.grid}>
          {Array.from({ length: 4 }).map((_, i) => (
            <article key={i} className={styles.card}>
              <div className={styles.imageWrapOuter}>
                <div
                  className="skeleton"
                  style={{
                    position: "absolute",
                    inset: 0,
                    borderRadius: "inherit",
                  }}
                />
              </div>
              <div className={styles.info}>
                <div className="skeleton" style={{ height: 12, width: "40%", marginBottom: 8 }} />
                <div className="skeleton" style={{ height: 20, width: "75%" }} />
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

export default function FeaturedSection({ splitMode = 'none', hideHeader = false }: { splitMode?: 'first-half' | 'second-half' | 'none'; hideHeader?: boolean } = {}) {
  const isStoreLoading = useStoreLoading();
  const products = useSyncExternalStore(dataStore.subscribe, dataStore.getProducts, () => EMPTY_PRODUCTS);
  const collections = useSyncExternalStore(dataStore.subscribe, dataStore.getCollections, () => EMPTY_COLLECTIONS);
  const wishlistItems = useSyncExternalStore(wishlistStore.subscribe, wishlistStore.getItems, () => EMPTY_WISHLIST);
  const [quickViewPiece, setQuickViewPiece] = useState<Product | null>(null);
  const [quickViewColorVariantId, setQuickViewColorVariantId] = useState<string>("main-color");
  const [activeImage, setActiveImage] = useState<string>("");
  const [sizeGuideOpen, setSizeGuideOpen] = useState(false);
  const [qty, setQty] = useState(1);
  const [selectedSize, setSelectedSize] = useState("");
  const [selectedFit, setSelectedFit] = useState("Standard");
  const [addStatus, setAddStatus] = useState<"idle" | "adding" | "added">("idle");

  const sizeGuideKind: SizeGuideKind = useMemo(() => {
    const w = String(quickViewPiece?.wearTag ?? "").toLowerCase();
    if (w === "mens") return "mens";
    if (w === "womens") return "womens";
    if (w === "unisex") return "unisex";
    return "both";
  }, [quickViewPiece]);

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

  useEffect(() => {
    if (quickViewPiece) {
      document.body.style.overflow = "hidden";
      setQty(1);
      setSelectedSize("");
      setQuickViewColorVariantId("main-color");
      if (quickViewPiece.wearTag === "womens") {
        setSelectedFit("Standard");
      } else if (quickViewPiece.wearTag === "unisex") {
        setSelectedFit("Men");
      } else {
        setSelectedFit("Standard");
      }
      setAddStatus("idle");
    } else {
      document.body.style.overflow = "";
    }
    return () => { document.body.style.overflow = ""; };
  }, [quickViewPiece]);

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

    return imagesToUse.filter((img: string) => img && img.trim() !== "");
  }, [quickViewPiece, quickViewActiveVariant]);

  useEffect(() => {
    if (quickViewGalleryImages.length > 0) {
      setActiveImage(quickViewGalleryImages[0]);
    }
  }, [quickViewGalleryImages]);

  if (isStoreLoading && featured.length === 0) {
    return <FeaturedSectionSkeleton />;
  }
  if (!isStoreLoading && featured.length === 0) {
    return null;
  }

  const isInWishlist = (id: string) => wishlistItems.some((item) => item.id === id);
  const toggleWishlist = (product: Product) => {
    const wasInWishlist = isInWishlist(product.id);
    wishlistStore.toggleItem({
      id: product.id,
      name: product.name,
      price: String(product.price),
      image: product.image,
      hoverImage: product.hoverImage,
      category: product.categoryName,
    });
    toast.success(wasInWishlist ? `${product.name} removed from wishlist` : `${product.name} added to wishlist`);
  };

  const getAvailableSizes = (prod: Product, fit?: string) => getStorefrontSizes(prod, fit);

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
          fit: (quickViewPiece.wearTag === "womens" || quickViewPiece.wearTag === "unisex") ? selectedFit : undefined,
          wearTag: quickViewPiece.wearTag,
          price: stockStatus.unitPrice,
          image: quickViewGalleryImages[0] || quickViewPiece.image,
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

  const formatPrice = (price: number) => `GHC ${price.toLocaleString()}`;



  const modal =
    quickViewPiece && typeof document !== "undefined"
      ? createPortal(
          <div
            className={styles.modalBackdrop}
            onClick={() => setQuickViewPiece(null)}
            aria-hidden="true"
          >
            <div
              className={styles.modalContent}
              onClick={(e) => e.stopPropagation()}
              role="dialog"
              aria-modal="true"
              aria-labelledby="featured-quickview-title"
            >
              <button
                type="button"
                className={styles.modalClose}
                onClick={() => setQuickViewPiece(null)}
                aria-label="Close modal"
              >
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
                    <h3 id="featured-quickview-title" className={`t-display ${styles.modalTitle}`}>
                      {(quickViewActiveVariant && quickViewActiveVariant.id !== "main-color" && quickViewActiveVariant.productNameOverride ? quickViewActiveVariant.productNameOverride : quickViewPiece.name)}
                    </h3>
                  </ProductNameRow>
                  <div className={styles.modalPriceRow}>
                    <span className={styles.modalPrice}>{formatPrice(quickViewPiece.price)}</span>
                    {(quickViewPiece as any).originalPrice && <span className={styles.modalOriginalPrice}>{formatPrice((quickViewPiece as any).originalPrice)}</span>}
                  </div>

                  <p className={styles.modalDesc}>{quickViewPiece.description}</p>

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
                            type="button"
                            className={`${styles.fitBtn} ${selectedFit === fit ? styles.fitBtnActive : ""}`}
                            onClick={() => { setSelectedFit(fit); setSelectedSize(""); setQty(1); }}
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
                      sizes={getVariantStorefrontSizes(quickViewPiece, selectedFit, quickViewActiveVariant)}
                      selected={selectedSize}
                      onChange={(next) => { setSelectedSize(next); }}
                      formatLabel={(sz) => formatSizeLabel(sz, selectedFit, quickViewPiece.wearTag)}
                    />
                    <button
                      type="button"
                      className={styles.sizeGuideBtn}
                      onClick={() => setSizeGuideOpen(true)}
                    >
                      <Ruler size={13} strokeWidth={1.5} aria-hidden /> Size Guide
                    </button>
                  </div>

                  {(() => {
                    const isBespoke = quickViewStockStatus.isBespokeProduct;
                    return !isBespoke && quickViewStockStatus.isSelectedOutOfStock ? (
                      <p className={styles.customNotice} style={{ color: "#c00", background: "#fee" }}>
                        This item is currently out of stock.
                      </p>
                    ) : null;
                  })()}

                  <div className={styles.modalQtyRow}>
                    <div className={styles.qtyLeft}>
                      <div className={styles.qtyControl}>
                        <button
                          type="button"
                          className={styles.qtyBtn} aria-label="Decrease quantity"
                          onClick={() => setQty(Math.max(1, qty - 1))}
                        >
                          −
                        </button>
                        <span className={styles.qtyVal}>{qty}</span>
                        <button
                          type="button"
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
                        >
                          +
                        </button>
                      </div>
                    </div>

                    {!quickViewStockStatus.isBespokeProduct &&
                    quickViewStockStatus.availablePhysicalStock > 0 &&
                    quickViewStockStatus.availablePhysicalStock < 6 && (
                      <span className={styles.lowStockWarning}>
                        Only {quickViewStockStatus.availablePhysicalStock} left
                      </span>
                    )}
                  </div>

                  <div className={styles.modalActions}>
                    {(() => {
                      const isBespoke = quickViewStockStatus.isBespokeProduct;
                      return (
                        <button
                          type="button"
                          className={`btn btn-primary ${styles.modalAddBtn}`}
                          onClick={handleAddToCart}
                          disabled={(quickViewStockStatus.isSelectedOutOfStock && !isBespoke) || addStatus !== "idle"}
                          style={{ transition: "all 0.3s ease" }}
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
                    {(() => {
                      const colName = getCollectionName(quickViewPiece);
                      return colName ? <p><span>Collection:</span> {colName}</p> : null;
                    })()}
                  </div>
                  <Link href={`/shop/${quickViewPiece.slug || quickViewPiece.id}`} className={styles.modalFullDetail}>
                    View Full Details →
                  </Link>
                </div>
                    </>
                  );
                })()}
              </div>
            </div>
          </div>,
          document.body,
        )
      : null;

  return (
    <section className={`section ${styles.featured}`} id="featured">
      <div className="container">
        {!hideHeader && (
          <div className={styles.headerWrapper}>
            <span className="section-label" style={{ display: 'flex', marginBottom: 'var(--space-md)' }}>{featuredLabel}</span>
            <div className={styles.header}>
              <h2 className={`t-heading ${styles.heading}`} style={{ marginTop: 0 }}>Pieces that speak first.</h2>
              <Link href="/shop" className={`btn btn-outline ${styles.viewAll}`} id="featured-view-all">
                Shop for more
              </Link>
            </div>
          </div>
        )}

        <div className={styles.grid}>
          {featured.map((item) => {
            const colorVariants = (item.variants || []).filter((v: any) => v.type === "color");
            const hasColors = colorVariants.length > 1;
            const swatchesToShow = colorVariants.slice(0, 3);
            const totalColors = colorVariants.length;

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

                    {hasColors && (
                      <div className={styles.colorIndicatorWrap} aria-label={`${totalColors} colors available`}>
                        {swatchesToShow.map((v: any) => (
                          <div
                            key={v.id}
                            className={styles.colorSwatch}
                            style={{ backgroundColor: v.colorHex || "#ccc", backgroundImage: (v.thumbnailUrl || (v.images && v.images[0]) || (v.id === "main-color" ? item.image : null) || null) ? `url(${v.thumbnailUrl || (v.images && v.images[0]) || (v.id === "main-color" ? item.image : null) || ""})` : "none", backgroundSize: "cover", backgroundPosition: "center" }}
                            aria-hidden="true"
                          />
                        ))}
                        {totalColors > 3 && (
                          <span className={styles.colorCount}>3+</span>
                        )}
                      </div>
                    )}

                    <div className={styles.overlay}>
                      <div className={styles.actionButtons}>
                    <button
                      type="button"
                      className={styles.iconBtn}
                      aria-label="Quick view"
                      title="Quick view"
                      onClick={() => setQuickViewPiece(item)}
                      disabled={getCardFulfillmentSummary(item).isSoldOut}
                    >
                      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                        <circle cx="6" cy="15" r="4"/><circle cx="18" cy="15" r="4"/><path d="M14 15a2 2 0 0 0-2-2 2 2 0 0 0-2 2"/><path d="M2.5 13 5 7c.7-1.3 1.4-2 3-2"/><path d="M21.5 13 19 7c-.7-1.3-1.5-2-3-2"/>
                      </svg>
                    </button>
                  </div>

                  <div className={styles.ctaRow}>
                    <Link
                      href={`/shop/${item.slug || item.id}`}
                      className={`btn btn-ghost btn-sm ${styles.quickView}`}
                      id={`featured-${item.id}`}
                    >
                      View Piece
                    </Link>
                  </div>
                </div>
                </div>

              </div>
              <div className={styles.info}>
                {(() => {
                  const colName = getCollectionName(item);
                  return colName ? <span className={styles.category}>{colName}</span> : null;
                })()}
                <h3 className={styles.name} style={{ fontSize: item.name.length > 24 ? "0.95rem" : item.name.length > 16 ? "1.1rem" : undefined }}>{item.name}</h3>
                <div className={styles.priceRow}>
                  <span className={styles.price}>{formatPrice(item.price)}</span>
                </div>
              </div>
            </article>
          );
        })}
        </div>
      </div>

      {modal}
      {typeof document !== "undefined" && createPortal(
        <SizeGuideModal open={sizeGuideOpen} onClose={() => setSizeGuideOpen(false)} kind={sizeGuideKind} />,
        document.body,
      )}
    </section>
  );
}

// Trigger rebuild
