"use client";
/* eslint-disable @typescript-eslint/no-explicit-any */
/**
 * The one quick view ("Quick peek") used on every page: shop, home, collections, custom,
 * wishlist and product suggestions. It owns its own selections (colour, fit, size, quantity,
 * gallery image) and adds to the bag the same way everywhere.
 *
 * Render it only while a piece is open: `{piece && <QuickViewModal product={piece} onClose={…} />}`.
 * Opening the bag drawer (after "Pick Me") closes it, like RMS.
 */
import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { createPortal } from "react-dom";
import { Clock, Ruler, X } from "lucide-react";
import { toast } from "sonner";
import { cartStore } from "@/store/cartStore";
import { wishlistStore } from "@/store/wishlistStore";
import { dataStore } from "@/lib/dataStore";
import { useMoney } from "@/store/currencyStore";
import { formatSizeLabel } from "@/lib/formatSizeLabel";
import { getVariantStockStatus, getVariantStorefrontSizes } from "@/lib/variantUtils";
import ProductMedia from "@/components/shop/ProductMedia";
import GalleryNav, { stepGalleryImage } from "@/components/shop/GalleryNav";
import ProductNameRow from "@/components/shop/ProductNameLabels";
import QuickViewIconButtons from "@/components/shop/QuickViewIconButtons";
import SizePicker, { fitOptions } from "@/components/shop/SizePicker";
import PickMePeek, { pickMeButtonClass } from "@/components/shop/PickMePeek";
import SizeGuideModal, { type SizeGuideKind } from "@/components/SizeGuideModal";
import qvPanel from "@/components/shop/QuickViewPanel.module.css";
import styles from "./QuickViewModal.module.css";

const EMPTY: any[] = [];
const getEmpty = () => EMPTY;
const getWishlist = () => wishlistStore.getItems();
const getCollections = () => dataStore.getCollections();

function defaultFit(wearTag: unknown): string {
  return wearTag === "unisex" ? "Men" : "Standard";
}

export default function QuickViewModal({
  product,
  onClose,
  initialColorVariantId = "main-color",
}: {
  product: any;
  onClose: () => void;
  /** Colour to open on, e.g. the swatch the shopper picked on the card. */
  initialColorVariantId?: string;
}) {
  const money = useMoney();
  const wishlistItems = useSyncExternalStore(wishlistStore.subscribe, getWishlist, getEmpty);
  const collections = useSyncExternalStore(dataStore.subscribe, getCollections, getEmpty);

  const [colorVariantId, setColorVariantId] = useState(initialColorVariantId);
  const [fit, setFit] = useState(() => defaultFit(product?.wearTag));
  const [selectedSize, setSelectedSize] = useState("");
  const [qty, setQty] = useState(1);
  const [activeImage, setActiveImage] = useState("");
  const [sizeGuideOpen, setSizeGuideOpen] = useState(false);
  const [addStatus, setAddStatus] = useState<"idle" | "adding" | "added">("idle");

  // A different piece opened without closing first: start its selections fresh.
  const [shownId, setShownId] = useState(product?.id);
  if (product?.id !== shownId) {
    setShownId(product?.id);
    setColorVariantId(initialColorVariantId);
    setFit(defaultFit(product?.wearTag));
    setSelectedSize("");
    setQty(1);
    setActiveImage("");
    setAddStatus("idle");
  }

  // Lock page scroll while open; Escape closes.
  useEffect(() => {
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !sizeGuideOpen) onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", onKey);
    };
  }, [onClose, sizeGuideOpen]);

  // Adding to the bag opens the bag drawer; close the quick view so the drawer is in view (like RMS).
  useEffect(
    () =>
      cartStore.subscribe(() => {
        if (cartStore.getIsOpen()) onClose();
      }),
    [onClose],
  );

  const colorVariants = useMemo(
    () => ((product?.variants || []) as any[]).filter((v) => v.type === "color"),
    [product],
  );
  const activeVariant = useMemo(
    () => colorVariants.find((v) => v.id === colorVariantId) ?? colorVariants[0],
    [colorVariants, colorVariantId],
  );
  const galleryImages = useMemo(() => {
    let images: string[] = product?.images || [];
    if (activeVariant && activeVariant.id !== "main-color" && activeVariant.images?.length) {
      images = activeVariant.images;
    }
    const list = images.filter((img) => img && img.trim() !== "");
    return list.length ? list : [product?.image].filter(Boolean);
  }, [product, activeVariant]);

  const sizeGuideKind: SizeGuideKind = useMemo(() => {
    const w = String(product?.wearTag ?? "").toLowerCase();
    return w === "mens" || w === "womens" || w === "unisex" ? (w as SizeGuideKind) : "both";
  }, [product]);

  const collectionName = useMemo(() => {
    if (product?.categoryName) return String(product.categoryName);
    const slug = String(product?.category || "").trim();
    if (!slug || slug === "none") return "";
    return String((collections as any[]).find((c) => c?.slug === slug)?.name || "");
  }, [product, collections]);

  const saved = wishlistItems.some((w: any) => w.id === product.id);
  const toggleWishlist = () => {
    wishlistStore.toggleItem({
      id: product.id,
      name: product.name,
      price: product.price,
      image: product.image,
      hoverImage: product.hoverImage,
      category: product.categoryName,
    });
    toast.success(saved ? `${product.name} removed from wishlist` : `${product.name} added to wishlist`);
  };

  const stock = getVariantStockStatus(product, activeVariant, undefined, selectedSize || null);
  const isBespoke = stock.isBespokeProduct;
  const maxQty = stock.isMadeToOrderProduct ? stock.mtoMaxQtyPerOrder : stock.availablePhysicalStock;
  const shownImage = activeImage || galleryImages[0] || product.image;
  const title =
    activeVariant && activeVariant.id !== "main-color" && activeVariant.productNameOverride
      ? activeVariant.productNameOverride
      : product.name;

  const handleAddToCart = () => {
    if (!selectedSize) {
      toast.error("Please pick a size before adding to cart.");
      return;
    }
    setAddStatus("adding");
    window.setTimeout(() => {
      const s = getVariantStockStatus(product, activeVariant, undefined, selectedSize || null);
      const bespoke = s.isBespokeProduct;
      cartStore.addItem({
        productId: product.id,
        name: title,
        color: activeVariant?.name,
        colorHex: activeVariant?.colorHex,
        size: selectedSize || "Standard",
        fit: product.wearTag === "womens" || product.wearTag === "unisex" ? fit : undefined,
        wearTag: product.wearTag,
        price: s.unitPrice,
        image: galleryImages[0] || product.image,
        image2: galleryImages[1] || product.images?.[0],
        quantity: qty,
        maxStock: bespoke ? s.mtoMaxQtyPerOrder : s.availablePhysicalStock,
        availablePhysicalStock: s.availablePhysicalStock,
        mtoMaxQtyPerOrder: s.mtoMaxQtyPerOrder,
        canFallbackToMadeToOrder: s.canFallbackToMadeToOrder,
        fulfillmentChoice: bespoke ? "made_to_order" : "ready_to_wear",
        isMadeToOrder: bespoke || undefined,
        leadDays: bespoke ? s.leadDays : undefined,
        isBespoke: bespoke || undefined,
        bespokeLeadDays: bespoke ? (s.bespokeLeadDays ?? 14) : undefined,
        variantId: s.variantId !== "base" ? s.variantId : undefined,
      });
      setAddStatus("added");
      window.setTimeout(() => setAddStatus("idle"), 2000);
    }, 400);
  };

  if (typeof document === "undefined") return null;
  // Portalled to <body> so a parent with a transform (scroll-reveal sections) cannot trap the fixed panel.
  return createPortal(
    <>
      <div className={styles.modalBackdrop} onClick={onClose} aria-hidden="true">
        <div
          className={styles.modalContent}
          onClick={(e) => e.stopPropagation()}
          role="dialog"
          aria-modal="true"
          aria-labelledby="quick-view-title"
        >
          <div className={qvPanel.heading}>
            <h2 className={qvPanel.title}>Quick peek</h2>
            <button
              type="button"
              className={`${styles.modalClose} ${qvPanel.close}`}
              onClick={onClose}
              aria-label="Close quick view"
            >
              <X size={20} strokeWidth={1.5} aria-hidden="true" />
            </button>
          </div>

          <div className={styles.modalGrid}>
            <div className={styles.modalImageWrap}>
              <ProductMedia src={shownImage} alt={product.name} className={styles.modalImage} />
              <GalleryNav
                count={galleryImages.length}
                onPrev={() => setActiveImage((img) => stepGalleryImage(galleryImages, img || galleryImages[0], -1))}
                onNext={() => setActiveImage((img) => stepGalleryImage(galleryImages, img || galleryImages[0], 1))}
              />
            </div>

            <div className={styles.modalInfo}>
              <ProductNameRow product={product} isBespoke={isBespoke} isOutOfStock={stock.isSelectedOutOfStock}>
                <h2 id="quick-view-title" className={`t-display ${styles.modalTitle}`}>
                  {title}
                </h2>
              </ProductNameRow>
              <div className={styles.modalPriceRow}>
                <span className={styles.modalPrice}>{money(product.price)}</span>
                {product.originalPrice ? (
                  <span className={styles.modalOriginalPrice}>{money(product.originalPrice)}</span>
                ) : null}
              </div>

              {product.description ? <p className={styles.modalDesc}>{product.description}</p> : null}

              {colorVariants.length > 1 && (
                <div className={styles.colorSelectorSection}>
                  <div className={styles.colorSelectorSwatches}>
                    {colorVariants.map((v) => {
                      const thumb =
                        v.thumbnailUrl || v.images?.[0] || (v.id === "main-color" ? product.image : null);
                      return (
                        <button
                          key={v.id}
                          type="button"
                          className={`${styles.colorSelectorBtn} ${activeVariant?.id === v.id ? styles.colorSelectorBtnActive : ""}`}
                          style={{
                            backgroundColor: v.colorHex || "#ccc",
                            backgroundImage: thumb ? `url(${thumb})` : "none",
                            backgroundSize: "cover",
                            backgroundPosition: "center",
                          }}
                          onClick={() => {
                            setColorVariantId(v.id);
                            setActiveImage("");
                            setSelectedSize("");
                            setQty(1);
                          }}
                          aria-label={`Select colour ${v.name || v.colorHex}`}
                          title={v.name || "Color"}
                        />
                      );
                    })}
                  </div>
                </div>
              )}

              <div className={styles.modalSizeRow}>
                <span className={styles.qtyLabel}>Select size{selectedSize ? ` — ${selectedSize}` : ""}</span>
                <div className="size-qty-row">
                  <SizePicker
                    fits={fitOptions(product.wearTag)}
                    fit={fit}
                    onFitChange={(next) => {
                      setFit(next);
                      setSelectedSize("");
                      setQty(1);
                    }}
                    sizes={getVariantStorefrontSizes(product, fit, activeVariant)}
                    selected={selectedSize}
                    onChange={(next) => {
                      setSelectedSize(next);
                      setQty(1);
                    }}
                    formatLabel={(sz) => formatSizeLabel(sz, fit, product.wearTag)}
                  />
                  <div className={styles.qtyControl}>
                    <button
                      type="button"
                      className={styles.qtyBtn}
                      onClick={() => setQty(Math.max(1, qty - 1))}
                      aria-label="Decrease quantity"
                    >
                      −
                    </button>
                    <span className={styles.qtyVal}>{qty}</span>
                    <button
                      type="button"
                      className={styles.qtyBtn}
                      aria-label="Increase quantity"
                      onClick={() => {
                        if (qty < maxQty) setQty(qty + 1);
                        else toast.error(`Only ${maxQty} items available.`);
                      }}
                      disabled={qty >= maxQty}
                    >
                      +
                    </button>
                  </div>
                </div>
                <button type="button" className={styles.sizeGuideBtn} onClick={() => setSizeGuideOpen(true)}>
                  <Ruler size={13} strokeWidth={1.5} aria-hidden /> Size Guide
                </button>
              </div>

              {stock.isUnorderable ? (
                <p className={styles.customNotice} style={{ color: "#c00", background: "#fee" }}>
                  This item is currently out of stock.
                </p>
              ) : null}

              <div className={styles.modalQtyRow}>
                {!isBespoke && stock.availablePhysicalStock > 0 && stock.availablePhysicalStock < 6 && (
                  <span className={styles.lowStockWarning}>Only {stock.availablePhysicalStock} left</span>
                )}
              </div>

              <div className={styles.modalActions}>
                <button
                  type="button"
                  className={`btn btn-primary ${styles.modalAddBtn} ${pickMeButtonClass}`}
                  onClick={handleAddToCart}
                  disabled={(stock.isSelectedOutOfStock && !isBespoke) || addStatus !== "idle"}
                  style={{ transition: "all 0.3s ease" }}
                >
                  {stock.isSelectedOutOfStock && !isBespoke
                    ? "Out of Stock"
                    : addStatus === "adding"
                      ? "Adding..."
                      : addStatus === "added"
                        ? "Added ✓"
                        : isBespoke
                          ? "Order Made to Order"
                          : "Pick Me"}
                  <PickMePeek />
                </button>
                <QuickViewIconButtons item={product} saved={saved} onToggleWishlist={toggleWishlist} />
              </div>

              {isBespoke ? (
                <div
                  role="status"
                  aria-live="polite"
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "6px",
                    marginTop: "14px",
                    marginBottom: "2px",
                    fontSize: "0.78rem",
                    color: "var(--alaska-gray)",
                  }}
                >
                  <Clock aria-hidden style={{ flex: "0 0 auto", opacity: 0.85, width: 14, height: 14 }} />
                  <span>Made to Order piece handcrafted for you within {stock.bespokeLeadDays || 14} days</span>
                </div>
              ) : null}

              {collectionName ? (
                <div className={styles.modalMeta}>
                  <p>
                    <span>Collection:</span> {collectionName}
                  </p>
                </div>
              ) : null}
              <Link href={`/shop/${product.slug || product.id}`} className={styles.modalFullDetail}>
                View full details ↗
              </Link>
            </div>
          </div>
        </div>
      </div>

      <SizeGuideModal open={sizeGuideOpen} onClose={() => setSizeGuideOpen(false)} kind={sizeGuideKind} />
    </>,
    document.body,
  );
}
