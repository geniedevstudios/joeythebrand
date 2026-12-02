"use client";
import { useStoreLoading } from "@/hooks/useStoreLoading";
import { SkeletonBlock, SkeletonLine, SkeletonStatus } from "@/components/Skeleton";
import { problemMessage, readReply } from "@/lib/problem";
import { useState, useEffect, useSyncExternalStore, useCallback, useMemo, useRef } from "react";
import Link from "next/link";
import Image from "next/image";
import { Clock, Ruler } from "lucide-react";
import QuickViewIconButtons from "@/components/shop/QuickViewIconButtons";
import styles from "./BespokeClient.module.css";
import shopStyles from "../shop/ShopClient.module.css";
import PageHeroShellImageLoader from "@/components/page-hero/PageHeroShellImageLoader";
import { PAGE_HERO_SHELL_CLASS, usePageHeroShellRenderPropsWithSSRSeed } from "@/hooks/usePageHero";
import type { Product, ProductVariant, SiteContent } from "@/lib/types";
import CustomSelect from "@/components/CustomSelect";
import { WheelDatePicker, accraToday, formatWheelValue } from "@/components/wheel-picker";
import ProductMedia from "@/components/shop/ProductMedia";
import SizePicker, { fitOptions } from "@/components/shop/SizePicker";
import GalleryNav, { stepGalleryImage } from "@/components/shop/GalleryNav";
import ProductNameRow from "@/components/shop/ProductNameLabels";
import SizeGuideModal from "@/components/SizeGuideModal";
import { formatSizeLabel } from "@/lib/formatSizeLabel";
import { getStorefrontSizes } from "@/lib/wearSizes";
import {
  getVariantStockStatus,
  isCuratedBespokeMtoProduct,
} from "@/lib/variantUtils";
import { authStore } from "@/store/authStore";
import { cartStore } from "@/store/cartStore";
import { wishlistStore, type WishlistItem } from "@/store/wishlistStore";
import { dataStore } from "@/lib/dataStore";
import { supabase } from "@/lib/supabase";
import { toast } from "sonner";

const EMPTY_PRODUCTS: Product[] = [];
const EMPTY_WISHLIST: WishlistItem[] = [];

const services = ["Bespoke Tailoring", "Styling Consultation", "Wardrobe Curation", "Event Styling"];
const serviceOptions = services.map((s) => ({ value: s, label: s }));

function shiftAccraDay(day: string, count: number) {
  const [year, month, date] = day.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, date + count)).toISOString().slice(0, 10);
}

function uniqueMediaUrls(urls: Array<string | undefined | null>): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  for (const raw of urls) {
    const u = String(raw || "").trim();
    if (!u || seen.has(u)) continue;
    seen.add(u);
    out.push(u);
  }
  return out;
}

function mtoGalleryForColor(product: Product, colorId: string): string[] {
  const colors = (product.variants || []).filter((v) => v.type === "color");
  const color = colors.find((v) => v.id === colorId);
  if (color && color.id !== "main-color") {
    const variantShots = uniqueMediaUrls([color.thumbnailUrl, ...(color.images || [])]);
    if (variantShots.length > 0) return variantShots;
  }
  return uniqueMediaUrls([product.image, product.hoverImage, ...(product.images || [])]);
}

function MtoShowcaseRow({
  product: p,
  wishlistItems,
  imageRotatePaused,
  onQuickView,
}: {
  product: Product;
  wishlistItems: WishlistItem[];
  imageRotatePaused: boolean;
  onQuickView: (product: Product, colorId: string) => void;
}) {
  const [colorId, setColorId] = useState("main-color");
  const [imgIdx, setImgIdx] = useState(0);
  const [prevSrc, setPrevSrc] = useState<string | null>(null);

  const colorVariants = (p.variants || []).filter((v: ProductVariant) => v.type === "color");
  const activeShowcaseColor =
    colorVariants.find((v) => v.id === colorId) || colorVariants[0] || null;
  const activeColorId = activeShowcaseColor?.id || "main-color";
  const gallery = mtoGalleryForColor(p, activeColorId);
  const galleryRef = useRef(gallery);
  useEffect(() => {
    galleryRef.current = gallery;
  }, [gallery]);

  // Restart the slideshow when the product or colour changes (adjusted during render, not in an effect).
  const galleryKey = `${p.id}:${activeColorId}`;
  const [prevGalleryKey, setPrevGalleryKey] = useState(galleryKey);
  if (galleryKey !== prevGalleryKey) {
    setPrevGalleryKey(galleryKey);
    setImgIdx(0);
    setPrevSrc(null);
  }

  const safeImgIdx = gallery.length > 0 ? Math.min(imgIdx, gallery.length - 1) : 0;
  const displayImage = gallery[safeImgIdx] || p.image;

  useEffect(() => {
    if (prevSrc === null) return;
    const t = window.setTimeout(() => setPrevSrc(null), 950);
    return () => window.clearTimeout(t);
  }, [prevSrc, displayImage]);

  useEffect(() => {
    if (gallery.length <= 1 || imageRotatePaused) return;
    const timer = window.setInterval(() => {
      const shots = galleryRef.current;
      if (shots.length <= 1) return;
      setImgIdx((current) => {
        const idx = ((current % shots.length) + shots.length) % shots.length;
        setPrevSrc(shots[idx] || null);
        return (idx + 1) % shots.length;
      });
    }, 4000);
    return () => window.clearInterval(timer);
  }, [p.id, gallery.length, imageRotatePaused]);

  const leadDays = p.madeToOrderLeadDays ?? p.bespokeLeadDays ?? 14;
  const displayTitle =
    (activeShowcaseColor &&
      activeShowcaseColor.id !== "main-color" &&
      activeShowcaseColor.productNameOverride?.trim()) ||
    p.name;
  const availableSizes = (p.sizes || [])
    .filter((s) => s.available !== false)
    .map((s) => s.name);
  const sizeSummary =
    availableSizes.length > 2
      ? `${availableSizes[0]} – ${availableSizes[availableSizes.length - 1]}`
      : availableSizes.length > 0
        ? availableSizes.join(", ")
        : "Standard & Custom";
  const productDescription = (p.description || "").trim();
  const productHref = `/shop/${p.slug || p.id}`;

  const openSizePicker = () => {
    toast.error("Please pick a size before adding to cart.");
    onQuickView(p, activeShowcaseColor?.id || "main-color");
  };

  return (
    <div className={styles.mtoShowcase}>
      <div className={styles.mtoShowcaseInner}>
        <div className={styles.mtoShowcaseLeft}>
          <div />
          <div className={styles.mtoTitleStage}>
            <div className={`${styles.mtoTitleBlock} ${styles.mtoTitleBlockEnter}`}>
              <span className={styles.mtoProductTag}>{p.categoryName || "Made to Order"}</span>
              <Link href={productHref} className={styles.mtoShowcaseNameLink}>
                <h3 className={styles.mtoShowcaseName}>{displayTitle}</h3>
              </Link>
              <p className={styles.mtoShowcasePrice}>
                GHC {p.price.toLocaleString()}
                {p.originalPrice ? (
                  <span className={styles.mtoShowcaseOriginalPrice}>
                    GHC {p.originalPrice.toLocaleString()}
                  </span>
                ) : null}
              </p>
            </div>
          </div>
          <div />
        </div>

        <div className={styles.mtoShowcaseCenter}>
          <div className={styles.mtoCircleBackdrop} aria-hidden="true" />
          <div className={styles.mtoMediaStage}>
            {prevSrc && prevSrc !== displayImage ? (
              <div
                key={`prev-media-${p.id}-${prevSrc}`}
                className={`${styles.mtoMediaLink} ${styles.mtoMediaExit}`}
                aria-hidden="true"
              >
                <ProductMedia src={prevSrc} alt="" className={styles.mtoShowcaseMedia} />
              </div>
            ) : null}

            <Link
              key={`curr-media-${p.id}-${displayImage}`}
              href={productHref}
              className={`${styles.mtoMediaLink} ${styles.mtoMediaEnter}`}
              aria-label={`View ${displayTitle}`}
            >
              <ProductMedia
                src={displayImage}
                alt={displayTitle}
                className={styles.mtoShowcaseMedia}
              />
            </Link>
          </div>
        </div>

        <div className={styles.mtoShowcaseRight}>
          <div />
          <div className={styles.mtoRightTop}>
            <div className={styles.mtoSpecsList}>
              <div className={styles.mtoSpecItem}>
                <span className={styles.mtoSpecLabel}>Craftsmanship</span>
                <span className={styles.mtoSpecValue}>{productDescription || "100% Handcrafted"}</span>
              </div>
              <div className={styles.mtoSpecItem}>
                <span className={styles.mtoSpecLabel}>Sizing</span>
                <span className={styles.mtoSpecValue}>{sizeSummary}</span>
              </div>
              <div className={styles.mtoSpecItem}>
                <span className={styles.mtoSpecLabel}>Production Lead Time</span>
                <span className={styles.mtoSpecValue}>{leadDays} Days</span>
              </div>
            </div>

            <div className={styles.mtoSideActions}>
              <button
                type="button"
                className={styles.mtoCircleIconBtn}
                aria-label={`Quick view ${p.name}`}
                title="Quick View"
                onClick={() => onQuickView(p, activeShowcaseColor?.id || "main-color")}
              >
                <svg
                  width="16"
                  height="16"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.7"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <circle cx="6" cy="15" r="4" />
                  <circle cx="18" cy="15" r="4" />
                  <path d="M14 15a2 2 0 0 0-2-2 2 2 0 0 0-2 2" />
                  <path d="M2.5 13 5 7c.7-1.3 1.4-2 3-2" />
                  <path d="M21.5 13 19 7c-.7-1.3-1.5-2-3-2" />
                </svg>
              </button>

              {colorVariants.length > 1 &&
                colorVariants.map((v) => {
                  const isSelectedColor = (activeShowcaseColor?.id || "main-color") === v.id;
                  const swatchImg =
                    v.thumbnailUrl || v.images?.[0] || (v.id === "main-color" ? p.image : null);
                  return (
                    <button
                      key={v.id}
                      type="button"
                      className={`${styles.mtoColorVariantBtn} ${
                        isSelectedColor ? styles.mtoColorVariantBtnActive : ""
                      }`}
                      title={v.name || "Select color"}
                      aria-label={`Select color ${v.name || v.id}`}
                      style={{
                        backgroundColor: v.colorHex || "#ccc",
                        backgroundImage: swatchImg ? `url(${swatchImg})` : "none",
                      }}
                      onClick={() => setColorId(v.id)}
                    />
                  );
                })}
            </div>
          </div>

          <div className={styles.mtoPlusWrap}>
            <button
              type="button"
              className={styles.mtoPlusBtn}
              aria-label={`Choose a size to add ${displayTitle} to cart`}
              title="Choose size"
              onClick={openSizePicker}
            >
              <svg
                width="22"
                height="22"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <line x1="12" y1="5" x2="12" y2="19" />
                <line x1="5" y1="12" x2="19" y2="12" />
              </svg>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function MtoSkeleton() {
  return (
    <div aria-busy="true">
      <SkeletonStatus label="Loading made to order pieces" />
      <div className={styles.mtoShowcase} aria-hidden="true">
        <div className={styles.mtoShowcaseInner}>
          <div className={styles.mtoShowcaseLeft}>
            <div />
            <div>
              <p className={styles.mtoShowcaseName}><SkeletonLine width="80%" /></p>
              <p className={styles.mtoShowcasePrice}><SkeletonLine width="46%" /></p>
            </div>
            <div />
          </div>
          <div className={styles.mtoShowcaseCenter}>
            <div className={styles.mtoMediaLink}><SkeletonBlock style={{ width: "100%", height: "100%", borderRadius: "var(--radius-lg)" }} /></div>
          </div>
          <div className={styles.mtoShowcaseRight}>
            <div />
            <div className={styles.mtoSpecsList}>
              {[0, 1, 2].map((i) => (
                <div key={i} className={styles.mtoSpecItem}>
                  <span className={styles.mtoSpecLabel}><SkeletonLine width="60%" /></span>
                  <span className={styles.mtoSpecValue}><SkeletonLine width="86%" /></span>
                </div>
              ))}
            </div>
            <div />
          </div>
        </div>
      </div>
      <div className={styles.mtoLookbook} aria-hidden="true">
        {[0, 1].map((i) => (
          <div key={i} className={styles.mtoLookPanel} style={{ aspectRatio: "3 / 4" }}><SkeletonBlock fill /></div>
        ))}
      </div>
    </div>
  );
}

/**
 * `booking` → /bespoke (consultation slot booking).
 * `mto` → /custom (curated Made to Order pieces).
 */
export default function BespokeClient({
  initialSiteContent,
  initialMtoProducts = EMPTY_PRODUCTS,
  view = "booking",
}: {
  initialSiteContent: SiteContent;
  initialMtoProducts?: Product[];
  view?: "booking" | "mto";
}) {
  const isBooking = view === "booking";
  const isStoreLoading = useStoreLoading();
  const user = useSyncExternalStore(authStore.subscribe, authStore.getUser, () => null);
  const storeProducts = useSyncExternalStore(
    dataStore.subscribe,
    dataStore.getAllProductsIncludingBespoke,
    () => initialMtoProducts,
  );
  const wishlistItems = useSyncExternalStore(
    wishlistStore.subscribe,
    wishlistStore.getItems,
    () => EMPTY_WISHLIST,
  );
  const storeSiteContent = useSyncExternalStore(
    dataStore.subscribe,
    dataStore.getSiteContent,
    () => initialSiteContent,
  );
  const mtoVideoUrl =
    storeSiteContent.pageHeroes?.bespoke?.mtoVideoUrl?.trim() ||
    initialSiteContent.pageHeroes?.bespoke?.mtoVideoUrl?.trim() ||
    storeSiteContent.founderVideoUrl?.trim() ||
    initialSiteContent.founderVideoUrl?.trim() ||
    "";
  const mtoVideoPoster =
    storeSiteContent.pageHeroes?.bespoke?.mtoPosterUrl?.trim() ||
    initialSiteContent.pageHeroes?.bespoke?.mtoPosterUrl?.trim() ||
    storeSiteContent.founderVideoPosterUrl?.trim() ||
    initialSiteContent.founderVideoPosterUrl?.trim() ||
    "";

  const curatedMtoProducts = useMemo(() => {
    const fromStore = storeProducts.filter(isCuratedBespokeMtoProduct);
    if (fromStore.length > 0) return fromStore;
    return initialMtoProducts.filter(isCuratedBespokeMtoProduct);
  }, [storeProducts, initialMtoProducts]);
  const [mobileColorById, setMobileColorById] = useState<Record<string, string>>({});

  // Quick View Modal state for MTO showcase
  const [quickViewPiece, setQuickViewPiece] = useState<Product | null>(null);
  const [quickViewColorVariantId, setQuickViewColorVariantId] = useState<string>("main-color");
  const [quickViewFit, setQuickViewFit] = useState<string>("Standard");
  const [selectedSize, setSelectedSize] = useState<string>("");
  const [qty, setQty] = useState<number>(1);
  const [activeImage, setActiveImage] = useState<string>("");
  const [addStatus, setAddStatus] = useState<"idle" | "adding" | "added">("idle");
  const [sizeGuideOpen, setSizeGuideOpen] = useState(false);

  useEffect(() => {
    if (quickViewPiece) {
      document.body.style.overflow = "hidden";
      setQty(1);
      setSelectedSize("");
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
    return () => {
      document.body.style.overflow = "";
    };
  }, [quickViewPiece]);
  const [, setBookingIdForPayment] = useState<string | null>(null);
  const [payConfirmOpen, setPayConfirmOpen] = useState(false);
  const [form, setForm] = useState(() => {
    const day = shiftAccraDay(accraToday(), 1);
    return {
      name: "",
      email: "",
      phone: "",
      service: "",
      date: day,
      time: "10:00",
      notes: "",
    };
  });
  const [status, setStatus] = useState<"idle" | "sending" | "sent" | "error">("idle");
  const [unconfirmed, setUnconfirmed] = useState<{ reference?: string; bookingId: string } | null>(null);
  const [checking, setChecking] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [disabledDates, setDisabledDates] = useState<string[]>([]);
  const [calendarLoadError, setCalendarLoadError] = useState("");
  const {
    empty: bespokeHeroEmpty,
    shellSpinner: bespokeHeroSpinner,
    style: bespokeHeroStyle,
    showImageLoader: bespokeHeroImageLoader,
    imageReady: bespokeHeroImageReady,
  } = usePageHeroShellRenderPropsWithSSRSeed("bespoke", initialSiteContent);

  useEffect(() => {
    if (!user) return;
    setForm((prev) => ({
      ...prev,
      name: prev.name.trim() ? prev.name : user.name || "",
      email: prev.email.trim() ? prev.email : user.email || "",
    }));
  }, [user]);

  const loadCalendar = useCallback(async () => {
    if (!isBooking || !user?.id) {
      setDisabledDates([]);
      setCalendarLoadError("");
      return;
    }
    try {
      const { disabledDateSet } = await dataStore.getConsultationAvailability(user.id);
      setDisabledDates([...disabledDateSet]);
      setCalendarLoadError("");
    } catch {
      setDisabledDates([]);
      setCalendarLoadError(
        "Live calendar could not be loaded. You can still pick a date; if it’s unavailable, you’ll see an error when you submit.",
      );
    }
  }, [user?.id, isBooking]);

  useEffect(() => {
    void loadCalendar();
  }, [loadCalendar]);

  useEffect(() => {
    if (!isBooking || !user?.id) return;
    const id = window.setInterval(() => void loadCalendar(), 60000);
    return () => window.clearInterval(id);
  }, [user?.id, loadCalendar, isBooking]);

  useEffect(() => {
    if (!isBooking || !user?.id) return;
    let t: ReturnType<typeof setTimeout> | undefined;
    const channel = supabase
      .channel(`bespoke-calendar-${user.id}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "consultation_bookings" }, () => {
        if (t) clearTimeout(t);
        t = setTimeout(() => {
          t = undefined;
          void loadCalendar();
        }, 150);
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "consultation_settings" }, () => {
        if (t) clearTimeout(t);
        t = setTimeout(() => {
          t = undefined;
          void loadCalendar();
        }, 150);
      })
      .subscribe();
    return () => {
      if (t) clearTimeout(t);
      void supabase.removeChannel(channel);
    };
  }, [user?.id, loadCalendar, isBooking]);

  useEffect(() => {
    if (!isBooking) return;
    const scriptId = "paystack-js";
    if (!document.getElementById(scriptId)) {
      const script = document.createElement("script");
      script.id = scriptId;
      script.src = "https://js.paystack.co/v1/inline.js";
      script.async = true;
      document.body.appendChild(script);
    }
  }, [isBooking]);

  useEffect(() => {
    if (!payConfirmOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setPayConfirmOpen(false);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [payConfirmOpen]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const DOWNPAYMENT_GHS = 1110;

  const openPayConfirm = (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setSubmitError("");
    if (!form.date?.trim()) {
      setSubmitError("Please choose a preferred date.");
      return;
    }
    if (!form.time?.trim()) {
      setSubmitError("Please choose a preferred time (8:00am–3:00pm).");
      return;
    }
    if (disabledDates.includes(form.date.trim())) {
      setSubmitError("That day is unavailable. Please pick another date.");
      return;
    }
    if (!form.service?.trim()) {
      setSubmitError("Please select a service type.");
      return;
    }
    const paystack = (window as Window & { PaystackPop?: { setup: (opts: Record<string, unknown>) => { openIframe: () => void } } })
      .PaystackPop;
    if (!paystack) {
      toast.error("Payment gateway is still loading. Please wait a moment.");
      return;
    }
    setPayConfirmOpen(true);
  };

  // Paystack has taken the payment; only our confirmation is outstanding.
  const confirmPayment = async (paid: { reference?: string; bookingId: string }) => {
    const verifyRes = await fetch("/api/paystack/verify-consultation", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(paid),
    });
    await readReply(verifyRes, "The payment could not be confirmed.");
    setUnconfirmed(null);
    setStatus("sent");
    toast.success("Down payment received. Your slot request is in.");
    void loadCalendar();
  };

  const checkAgain = async () => {
    if (!unconfirmed || checking) return;
    setChecking(true);
    try {
      await confirmPayment(unconfirmed);
    } catch (err) {
      console.error("Payment confirmation failed.", err);
      toast.error("We still can’t confirm it. Please wait a moment and check again.");
    } finally {
      setChecking(false);
    }
  };

  const proceedToPay = async () => {
    if (!user) return;
    setPayConfirmOpen(false);
    setStatus("sending");
    try {
      const booking = await dataStore.createConsultationBooking({
        userId: user.id,
        customerName: form.name,
        customerEmail: form.email,
        customerPhone: form.phone,
        service: form.service,
        preferredDate: form.date.trim(),
        preferredTime: form.time.trim(),
        notes: form.notes || undefined,
      });
      setBookingIdForPayment(booking.id);

      const amount = Math.round(DOWNPAYMENT_GHS * 100);

      const paystack = (window as Window & { PaystackPop?: { setup: (opts: Record<string, unknown>) => { openIframe: () => void } } })
        .PaystackPop;
      if (!paystack) {
        throw new Error("Paystack failed to load.");
      }
      const paymentRef = `BSP-${booking.service.replace(/[^a-zA-Z0-9\s]/g, "").trim().replace(/\s+/g, "-")}-${booking.id.slice(-8)}`;
      const handler = paystack.setup({
        key: process.env.NEXT_PUBLIC_PAYSTACK_PUBLIC_KEY || "",
        email: form.email,
        amount,
        currency: "GHS",
        ref: paymentRef,
        metadata: {
          custom_fields: [
            {
              display_name: "Consultation Booking ID",
              variable_name: "booking_id",
              value: booking.id,
            },
          ],
        },
        callback: function (paystackRes: { reference?: string }) {
          (async () => {
            const paid = { reference: paystackRes.reference || paymentRef, bookingId: booking.id };
            try {
              await confirmPayment(paid);
            } catch (err) {
              console.error("Payment confirmation failed.", err);
              setUnconfirmed(paid);
            }
          })();
        },
        onClose: function () {
          setStatus("idle");
          toast.info("Payment cancelled.");
          if (!booking?.id) return;
          void fetch("/api/paystack/abandon-consultation", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ bookingId: booking.id }),
          });
        },
      });

      handler.openIframe();
    } catch (err) {
      setStatus("error");
      setSubmitError(problemMessage(err));
    }
  };

  return (
    <div className={styles.page}>
      {isBooking ? (
      <>
      <div
        className={`${PAGE_HERO_SHELL_CLASS} ${styles.header}`}
        data-page-hero-empty={bespokeHeroEmpty ? "true" : "false"}
        data-page-hero-loading={bespokeHeroSpinner ? "true" : "false"}
        data-page-hero-ready={bespokeHeroImageReady ? "true" : "false"}
        style={bespokeHeroStyle}
      >
        {bespokeHeroImageLoader ? <PageHeroShellImageLoader /> : null}
        <div className="container">
          <div className={styles.headerInner}>
            <div className={styles.headerText}>
              <span className={`section-label ${styles.headerKicker}`}>Consultancy</span>
              <h1 className={`t-display ${styles.title}`}>
                Book A Slot —<br /><em>Bespoke or Styling</em>
              </h1>
              <p className={styles.subtitle}>
                This is for clan members who desire exclusivity — our take on putting that look
                together for the big day or your next phase. We offer custom tailoring experiences
                crafted around your presence and personality.
              </p>
              <p className={styles.note}>
                By appointment only. A down payment of <strong>GHS 1,110</strong> is required to reserve a slot.
              </p>
            </div>

            <div className={styles.steps}>
              {[
                { num: "01", label: "Book", desc: "Submit your slot request below" },
                { num: "02", label: "Consult", desc: "We discuss your vision & measurements" },
                { num: "03", label: "Create", desc: "We craft your piece" },
                { num: "04", label: "Fit", desc: "Final fitting & refinements" },
              ].map((s) => (
                <div key={s.num} className={styles.step}>
                  <span className={styles.stepNum}>{s.num}</span>
                  <div>
                    <p className={styles.stepLabel}>{s.label}</p>
                    <p className={styles.stepDesc}>{s.desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      <div className={`section ${styles.formSection}`}>
        <div className="container">
          <div className={styles.formWrap}>
            {!user ? (
              <div className={styles.success}>
                <div className={styles.successIcon}>
                  <Image src="/blacklogo21.png" alt="JOEY THE BRAND" width={140} height={28} />
                </div>
                <h2 className={styles.successTitle}>Sign in to request a slot</h2>
                <p className={styles.successBody}>
                  Bespoke appointments are tied to your account so you can track status, see when we confirm,
                  and receive your booking code after approval.
                </p>
                <Link href="/account" className="btn btn-primary">
                  Sign in or create an account
                </Link>
              </div>
            ) : unconfirmed ? (
              <div className={styles.success} role="alert">
                <h2 className={styles.successTitle}>Payment received.</h2>
                <p className={styles.successBody}>
                  We’re confirming your request. Please don’t pay again. Keep this reference:{" "}
                  <strong>{unconfirmed.reference}</strong>
                </p>
                <button type="button" className="btn btn-primary" disabled={checking} onClick={() => void checkAgain()}>
                  {checking ? "Checking…" : "Check again"}
                </button>
              </div>
            ) : status === "sent" ? (
              <div className={styles.success}>
                <div className={styles.successIcon}>
                  <Image src="/blacklogo21.png" alt="JOEY THE BRAND" width={140} height={28} />
                </div>
                <h2 className={styles.successTitle}>Your slot request is in.</h2>
                <p className={styles.successBody}>
                  We&apos;ll review your details and update the status on your account within 24–48 hours.
                  You can follow progress under <strong>Bespoke appointments</strong> on your account page.
                </p>
                <div style={{ display: "flex", flexWrap: "wrap", gap: "12px", justifyContent: "center" }}>
                  <Link href="/account" className="btn btn-primary">
                    View my account
                  </Link>
                  <a
                    href="https://wa.me/233504148009"
                    className="btn btn-outline"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    WhatsApp Joey
                  </a>
                </div>
              </div>
            ) : (
              <form onSubmit={openPayConfirm} className={styles.form} noValidate>
                <p className={styles.signedInNote}>
                  Signed in as <strong>{user.email}</strong>. This request will appear on your account.
                </p>
                <h2 className={styles.formTitle}>Your Details</h2>

                <div className={styles.formRow}>
                  <div className="form-group">
                    <label htmlFor="name" className="form-label">Full Name *</label>
                    <input
                      id="name"
                      name="name"
                      type="text"
                      className="form-input"
                      placeholder="Your full name"
                      value={form.name}
                      onChange={handleChange}
                      required
                    />
                  </div>
                  <div className="form-group">
                    <label htmlFor="email" className="form-label">Email *</label>
                    <input
                      id="email"
                      name="email"
                      type="email"
                      className="form-input"
                      placeholder="your@email.com"
                      value={form.email}
                      onChange={handleChange}
                      required
                    />
                  </div>
                </div>

                <div className="form-group">
                  <label htmlFor="phone" className="form-label">Phone / WhatsApp *</label>
                  <input
                    id="phone"
                    name="phone"
                    type="tel"
                    className="form-input"
                    placeholder="+233 xxx xxx xxx"
                    value={form.phone}
                    onChange={handleChange}
                    required
                  />
                </div>

                <div className="form-group">
                  <span className="form-label" id="slot-label">Preferred day &amp; time *</span>
                  {calendarLoadError ? (
                    <p className={styles.calendarWarn}>{calendarLoadError}</p>
                  ) : null}
                  <div className={styles.wheelSlot} aria-labelledby="slot-label">
                    <WheelDatePicker
                      value={
                        form.date && form.time
                          ? `${form.date}T${form.time}`
                          : `${shiftAccraDay(accraToday(), 1)}T10:00`
                      }
                      withTime
                      onChange={(next) => {
                        const [date = "", time = ""] = next.split("T");
                        setForm((prev) => ({ ...prev, date, time }));
                        setSubmitError("");
                      }}
                    />
                    {disabledDates.includes(form.date) ? (
                      <p className={styles.calendarWarn}>
                        {formatWheelValue(`${form.date}T${form.time || "10:00"}`, true)} is unavailable. Pick another day.
                      </p>
                    ) : null}
                  </div>
                </div>

                <div className="form-group">
                  <label className="form-label" id="service-label">Service Type *</label>
                  <CustomSelect
                    id="service"
                    name="service"
                    value={form.service}
                    onChange={handleChange}
                    options={serviceOptions}
                    placeholder="Select a service"
                    required
                  />
                </div>

                <div className="form-group">
                  <label htmlFor="notes" className="form-label">Tell Us About Your Vision</label>
                  <textarea
                    id="notes"
                    name="notes"
                    className="form-textarea"
                    placeholder="Describe the occasion, your style preferences, or anything else we should know…"
                    value={form.notes}
                    onChange={handleChange}
                  />
                </div>

                {(status === "error" || submitError) && (
                  <p className={styles.errorMsg}>
                    {submitError
                      ? submitError
                      : status === "error"
                        ? "Could not save your request. Please try again or report the issue if it persists."
                        : null}
                  </p>
                )}

                <div className={styles.submitRow}>
                  <button
                    type="submit"
                    className="btn btn-primary btn-lg"
                    id="bespoke-submit"
                    disabled={status === "sending"}
                  >
                    {status === "sending" ? "Submitting…" : "Request My Slot"}
                  </button>

                </div>
              </form>
            )}
          </div>
        </div>
      </div>

      </>
      ) : null}

      {!isBooking ? (
        <section className={styles.mtoSection} aria-labelledby="bespoke-mto-heading">
          <div className={styles.mtoBanner}>
            <div className={styles.mtoBannerMedia} aria-hidden="true">
              {mtoVideoUrl ? (
                <video
                  key={mtoVideoUrl}
                  className={styles.mtoBannerVideo}
                  src={mtoVideoUrl}
                  poster={mtoVideoPoster && mtoVideoPoster !== mtoVideoUrl ? mtoVideoPoster : undefined}
                  autoPlay
                  muted
                  loop
                  playsInline
                  preload="auto"
                />
              ) : mtoVideoPoster ? (
                <img
                  src={mtoVideoPoster}
                  alt=""
                  className={styles.mtoBannerVideo}
                  draggable={false}
                />
              ) : null}
              <div className={styles.mtoBannerScrim} />
            </div>

            <div className={`container ${styles.mtoHeader}`}>
              <span className="section-label">Crafted On Order</span>
              <h1 id="bespoke-mto-heading" className={`t-display ${styles.mtoTitle}`}>
                Made to Order Pieces
              </h1>
            </div>
          </div>

          <div className={styles.mtoStatement}>
            <span className={styles.mtoStatementLabel}>Exclusive Designs</span>
            <p className={styles.mtoStatementText}>
              Handmade once paid in full,
              <br />
              ready in the stated <em>lead time.</em>
            </p>
          </div>

          {curatedMtoProducts.length === 0 && isStoreLoading ? (
            <MtoSkeleton />
          ) : curatedMtoProducts.length === 0 ? (
            <div className={`container ${styles.mtoEmpty}`}>
              <p>New made to order pieces are on the way. In the meantime, book a bespoke consultation.</p>
              <Link href="/bespoke" className="btn btn-primary">
                Book a consultation
              </Link>
            </div>
          ) : null}

          <div className={styles.mtoShowcaseStack}>
            {curatedMtoProducts.map((p) => (
              <MtoShowcaseRow
                key={p.id}
                product={p}
                wishlistItems={wishlistItems}
                imageRotatePaused={quickViewPiece?.id === p.id}
                onQuickView={(product, colorId) => {
                  setQuickViewColorVariantId(colorId);
                  setQuickViewPiece(product);
                }}
              />
            ))}
          </div>

          {/* Phones: stacked lookbook — tap the photo for product details */}
          <div className={styles.mtoLookbook}>
            {curatedMtoProducts.map((p) => {
              const colorVariants = (p.variants || []).filter((v) => v.type === "color");
              const selectedColorId = mobileColorById[p.id] || "main-color";
              const activeColor =
                colorVariants.find((v) => v.id === selectedColorId) ||
                colorVariants[0] ||
                null;
              const displayImage =
                (activeColor &&
                  activeColor.id !== "main-color" &&
                  (activeColor.images?.[0] || activeColor.thumbnailUrl)) ||
                p.image;
              const displayTitle =
                (activeColor &&
                  activeColor.id !== "main-color" &&
                  activeColor.productNameOverride?.trim()) ||
                p.name;
              const displayPrice =
                Number(activeColor?.price) > 0 ? Number(activeColor.price) : p.price;
              const productHref = `/shop/${p.slug || p.id}`;

              return (
                <article key={p.id} className={styles.mtoLookPanel}>
                  <Link
                    href={productHref}
                    className={styles.mtoLookLink}
                    aria-label={`View ${displayTitle}`}
                  >
                    <ProductMedia
                      src={displayImage}
                      alt={displayTitle}
                      className={styles.mtoLookMedia}
                      loading="lazy"
                    />
                    <span className={styles.mtoLookScrim} aria-hidden="true" />
                    <span className={styles.mtoLookCaption}>
                      <span className={styles.mtoLookName}>{displayTitle}</span>
                      <span className={styles.mtoLookPrice}>
                        GHC {displayPrice.toLocaleString()}
                        {p.originalPrice ? (
                          <span className={styles.mtoLookOriginalPrice}>
                            GHC {p.originalPrice.toLocaleString()}
                          </span>
                        ) : null}
                      </span>
                      <span className={styles.mtoLookCta}>View piece</span>
                    </span>
                  </Link>

                  <div className={styles.mtoLookActions}>
                    <button
                      type="button"
                      className={`${styles.mtoCircleIconBtn} ${styles.mtoLookIconBtn}`}
                      aria-label={`Quick view ${displayTitle}`}
                      title="Quick View"
                      onClick={() => {
                        setQuickViewColorVariantId(selectedColorId);
                        setQuickViewPiece(p);
                      }}
                    >
                      <svg
                        width="16"
                        height="16"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.7"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <circle cx="6" cy="15" r="4" />
                        <circle cx="18" cy="15" r="4" />
                        <path d="M14 15a2 2 0 0 0-2-2 2 2 0 0 0-2 2" />
                        <path d="M2.5 13 5 7c.7-1.3 1.4-2 3-2" />
                        <path d="M21.5 13 19 7c-.7-1.3-1.5-2-3-2" />
                      </svg>
                    </button>

                    {colorVariants.length > 1 ? (
                      <div className={styles.mtoLookSwatches} role="group" aria-label="Colors">
                        {colorVariants.map((v) => {
                          const isSelected = (activeColor?.id || "main-color") === v.id;
                          const swatchImg =
                            v.thumbnailUrl ||
                            v.images?.[0] ||
                            (v.id === "main-color" ? p.image : null);
                          return (
                            <button
                              key={v.id}
                              type="button"
                              className={`${styles.mtoLookSwatch} ${
                                isSelected ? styles.mtoLookSwatchActive : ""
                              }`}
                              title={v.name || "Select color"}
                              aria-label={`Select color ${v.name || v.id}`}
                              aria-pressed={isSelected}
                              style={{
                                backgroundColor: v.colorHex || "#ccc",
                                backgroundImage: swatchImg ? `url(${swatchImg})` : "none",
                              }}
                              onClick={() =>
                                setMobileColorById((prev) => ({ ...prev, [p.id]: v.id }))
                              }
                            />
                          );
                        })}
                      </div>
                    ) : null}
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      ) : null}

      {/* Quick View Modal for MTO Showcase */}
      {quickViewPiece ? (
        <div
          className={shopStyles.modalBackdrop}
          onClick={() => setQuickViewPiece(null)}
          aria-hidden="true"
        >
          <div
            className={shopStyles.modalContent}
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-labelledby="bespoke-qv-title"
          >
            <button
              type="button"
              className={shopStyles.modalClose}
              onClick={() => setQuickViewPiece(null)}
              aria-label="Close modal"
            >
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                <line x1="18" y1="6" x2="6" y2="18" />
                <line x1="6" y1="6" x2="18" y2="18" />
              </svg>
            </button>
            <div className={shopStyles.modalGrid}>
              {(() => {
                const qvColorVariants = (quickViewPiece.variants || []).filter(
                  (v) => v.type === "color",
                );
                const qvActiveVariant =
                  qvColorVariants.find((v) => v.id === quickViewColorVariantId) ||
                  qvColorVariants[0] ||
                  null;
                const qvGalleryImages = (() => {
                  if (
                    qvActiveVariant &&
                    qvActiveVariant.id !== "main-color" &&
                    qvActiveVariant.images?.length
                  ) {
                    return qvActiveVariant.images.filter(Boolean);
                  }
                  const base = [quickViewPiece.image, ...(quickViewPiece.images || [])].filter(
                    Boolean,
                  );
                  return [...new Set(base)];
                })();

                const quickViewStockStatus = getVariantStockStatus(
                  quickViewPiece,
                  qvActiveVariant,
                  "made_to_order",
                  selectedSize || null,
                );
                const isInQvWishlist = wishlistItems.some((w) => w.id === quickViewPiece.id);

                const qvAvailableSizes = getStorefrontSizes(quickViewPiece, quickViewFit);

                const handleQvAddToCart = () => {
                  if (!selectedSize && qvAvailableSizes.length > 0) {
                    toast.error("Please pick a size before adding to cart.");
                    return;
                  }
                  setAddStatus("adding");
                  setTimeout(() => {
                    const resolvedName =
                      qvActiveVariant &&
                          qvActiveVariant.id !== "main-color" &&
                          qvActiveVariant.productNameOverride
                        ? qvActiveVariant.productNameOverride
                        : quickViewPiece.name;
                    cartStore.addItem({
                      productId: quickViewPiece.id,
                      name: resolvedName,
                      color: qvActiveVariant?.name,
                      colorHex: qvActiveVariant?.colorHex,
                      size: selectedSize || qvAvailableSizes[0] || "Standard",
                      fit:
                        quickViewPiece.wearTag === "womens" ||
                        quickViewPiece.wearTag === "unisex"
                          ? quickViewFit
                          : undefined,
                      wearTag: quickViewPiece.wearTag,
                      price: quickViewStockStatus.unitPrice,
                      image: qvGalleryImages[0] || quickViewPiece.image,
                      image2: qvGalleryImages[1] || quickViewPiece.images?.[0],
                      quantity: qty,
                      maxStock: quickViewStockStatus.maxStock,
                      availablePhysicalStock: quickViewStockStatus.availablePhysicalStock,
                      mtoMaxQtyPerOrder: quickViewStockStatus.mtoMaxQtyPerOrder,
                      fulfillmentChoice: "made_to_order",
                      isMadeToOrder: true,
                      leadDays: quickViewStockStatus.leadDays,
                      isBespoke: true,
                      bespokeLeadDays: quickViewStockStatus.leadDays,
                      variantId:
                        quickViewStockStatus.variantId !== "base"
                          ? quickViewStockStatus.variantId
                          : undefined,
                    });
                    setAddStatus("added");
                    toast.success(`${resolvedName} added to your cart!`);
                    setTimeout(() => {
                      setAddStatus("idle");
                      setQuickViewPiece(null);
                    }, 1200);
                  }, 300);
                };

                return (
                  <>
                    <div className={shopStyles.modalImageWrap}>
                      <ProductMedia
                        src={activeImage || qvGalleryImages[0] || quickViewPiece.image}
                        alt={quickViewPiece.name}
                        className={shopStyles.modalImage}
                      />
                      <GalleryNav
                        count={qvGalleryImages.length}
                        onPrev={() => setActiveImage((img) => stepGalleryImage(qvGalleryImages, img || qvGalleryImages[0] || quickViewPiece.image, -1))}
                        onNext={() => setActiveImage((img) => stepGalleryImage(qvGalleryImages, img || qvGalleryImages[0] || quickViewPiece.image, 1))}
                      />
                    </div>

                    <div className={shopStyles.modalInfo}>
                      <ProductNameRow product={quickViewPiece} isBespoke>
                        <h2 id="bespoke-qv-title" className={`t-display ${shopStyles.modalTitle}`}>
                          {qvActiveVariant &&
                          qvActiveVariant.id !== "main-color" &&
                          qvActiveVariant.productNameOverride
                            ? qvActiveVariant.productNameOverride
                            : quickViewPiece.name}
                        </h2>
                      </ProductNameRow>
                      <div className={shopStyles.modalPriceRow}>
                        <span className={shopStyles.modalPrice}>
                          GHC {quickViewStockStatus.unitPrice.toLocaleString()}
                        </span>
                        {quickViewPiece.originalPrice ? (
                          <span className={shopStyles.modalOriginalPrice}>
                            GHC {quickViewPiece.originalPrice.toLocaleString()}
                          </span>
                        ) : null}
                      </div>

                      <p className={shopStyles.modalDesc}>{quickViewPiece.description}</p>
                      {qvColorVariants.length > 1 ? (
                        <div className={shopStyles.colorSelectorSection}>
                          <div className={shopStyles.colorSelectorSwatches}>
                            {qvColorVariants.map((v) => {
                              const swatchUrl =
                                v.thumbnailUrl ||
                                v.images?.[0] ||
                                (v.id === "main-color" ? quickViewPiece.image : null);
                              return (
                                <button
                                  key={v.id}
                                  type="button"
                                  className={`${shopStyles.colorSelectorBtn} ${
                                    quickViewColorVariantId === v.id
                                      ? shopStyles.colorSelectorBtnActive
                                      : ""
                                  }`}
                                  style={{
                                    backgroundColor: v.colorHex || "#ccc",
                                    backgroundImage: swatchUrl ? `url(${swatchUrl})` : "none",
                                    backgroundSize: "cover",
                                    backgroundPosition: "center",
                                  }}
                                  onClick={() => {
                                    setQuickViewColorVariantId(v.id);
                                    setActiveImage("");
                                  }}
                                  title={v.name || "Color"}
                                />
                              );
                            })}
                          </div>
                        </div>
                      ) : null}



                      <div className={shopStyles.modalSizeRow}>
                        <span className={shopStyles.qtyLabel}>Select size{selectedSize ? ` — ${selectedSize}` : ""}</span>
                        <div className="size-qty-row">
                          <SizePicker
                            fits={fitOptions(quickViewPiece.wearTag)}
                            fit={quickViewFit}
                            onFitChange={(fit) => { setQuickViewFit(fit); setSelectedSize(""); }}
                            sizes={qvAvailableSizes}
                            selected={selectedSize}
                            onChange={(next) => { setSelectedSize(next); }}
                            formatLabel={(sz) => formatSizeLabel(sz, quickViewFit, quickViewPiece.wearTag)}
                          />
                          <div className={shopStyles.qtyControl}>
                            <button
                              type="button"
                              className={shopStyles.qtyBtn} aria-label="Decrease quantity"
                              onClick={() => setQty(Math.max(1, qty - 1))}
                            >
                              −
                            </button>
                            <span className={shopStyles.qtyVal}>{qty}</span>
                            <button
                              type="button"
                              className={shopStyles.qtyBtn} aria-label="Increase quantity"
                              onClick={() => {
                                if (qty < quickViewStockStatus.maxStock) {
                                  setQty(qty + 1);
                                } else {
                                  toast.error(
                                    `Maximum ${quickViewStockStatus.maxStock} Made to Order pieces per order.`,
                                  );
                                }
                              }}
                              disabled={qty >= quickViewStockStatus.maxStock}
                            >
                              +
                            </button>
                          </div>
                        </div>
                        <button
                          type="button"
                          className={shopStyles.sizeGuideBtn}
                          onClick={() => setSizeGuideOpen(true)}
                        >
                          <Ruler size={13} strokeWidth={1.5} aria-hidden /> Size Guide
                        </button>
                      </div>


                      <div className={shopStyles.modalActions}>
                        <button
                          type="button"
                          className={`btn btn-primary ${shopStyles.modalAddBtn}`}
                          onClick={handleQvAddToCart}
                          disabled={addStatus !== "idle"}
                        >
                          {addStatus === "idle"
                            ? "Order Made to Order"
                            : addStatus === "adding"
                              ? "Adding..."
                              : "Added ✓"}
                        </button>
                        <QuickViewIconButtons
                          item={quickViewPiece}
                          saved={isInQvWishlist}
                          onToggleWishlist={() => {
                            const wasIn = wishlistStore.has(quickViewPiece.id);
                            wishlistStore.toggleItem({
                              id: quickViewPiece.id,
                              name: quickViewPiece.name,
                              price: `GHC ${quickViewPiece.price.toLocaleString()}`,
                              image: quickViewPiece.image,
                              hoverImage: quickViewPiece.hoverImage,
                              category: quickViewPiece.categoryName || "",
                            });
                            toast.success(
                              wasIn
                                ? `${quickViewPiece.name} removed from wishlist`
                                : `${quickViewPiece.name} added to wishlist`,
                            );
                          }}
                        />
                      </div>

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
                          whiteSpace: "nowrap",
                        }}
                      >
                        <Clock
                          aria-hidden
                          style={{
                            flex: "0 0 auto",
                            opacity: 0.85,
                            width: "14px",
                            height: "14px",
                            color: "var(--alaska-gray)",
                          }}
                        />
                        <span>
                          Made to Order piece handcrafted for you within{" "}
                          {quickViewStockStatus.leadDays || 14} days
                        </span>
                      </div>

                      <Link
                        href={`/shop/${quickViewPiece.slug || quickViewPiece.id}`}
                        className={shopStyles.modalFullDetail}
                      >
                        View Full Details →
                      </Link>
                    </div>
                  </>
                );
              })()}
            </div>
          </div>
        </div>
      ) : null}

      <SizeGuideModal
        open={sizeGuideOpen}
        onClose={() => setSizeGuideOpen(false)}
        kind="unisex"
      />

      {payConfirmOpen ? (
        <div
          className={styles.payBackdrop}
          role="dialog"
          aria-modal="true"
          aria-label="Confirm down payment"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setPayConfirmOpen(false);
          }}
        >
          <div className={styles.payModal}>
            <div className={styles.payModalHeader}>
              <div className={styles.payModalKicker}>Down payment</div>
              <h3 className={styles.payModalTitle}>Proceed to pay to book your slot</h3>
            </div>
            <div className={styles.payModalBody}>
              <p className={styles.payModalMsg}>
                You will be charged <strong>GHS {DOWNPAYMENT_GHS.toLocaleString()}</strong> to reserve your slot.
                After payment, your request will appear on your account for confirmation.
              </p>
            </div>
            <div className={styles.payModalActions}>
              <button type="button" className="btn btn-outline" onClick={() => setPayConfirmOpen(false)}>
                Cancel
              </button>
              <button type="button" className="btn btn-primary" onClick={proceedToPay}>
                Confirm &amp; Pay
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
