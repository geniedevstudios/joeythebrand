import type { Metadata } from "next";
import { createClient } from "@supabase/supabase-js";
import ProductClient from "./ProductClient";
import { supabase } from "@/lib/supabase";
import { getPublicSiteUrl } from "@/lib/emailAssets";

function getServerSupabase() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const key =
    process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();
  if (!url || !key) return supabase;
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

const SITE_URL = getPublicSiteUrl();

function toAbsoluteUrl(url: string): string {
  const u = String(url || "").trim();
  if (!u) return "";
  if (/^https?:\/\//i.test(u)) return u;
  return `${SITE_URL}${u.startsWith("/") ? "" : "/"}${u}`;
}

const BRAND_NAME = "JOEY The brand";

/** Product names are often stored lowercase ("marrakesh"); title-case them for previews. */
function toDisplayName(raw: string): string {
  return raw
    .trim()
    .replace(/\s+/g, " ")
    .replace(/(^|[\s(])(\p{L})/gu, (_, lead: string, letter: string) => lead + letter.toLocaleUpperCase());
}

/** "pink", "yellow" → "Pink & Yellow"; three or more → "Pink, Yellow & Blue". */
function joinColours(names: string[]): string {
  const clean = [...new Set(names.map((n) => toDisplayName(n)).filter(Boolean))];
  if (clean.length <= 1) return clean[0] || "";
  return `${clean.slice(0, -1).join(", ")} & ${clean[clean.length - 1]}`;
}

const WEAR_LABELS: Record<string, string> = {
  womens: "Womenswear",
  mens: "Menswear",
  unisex: "Unisex",
};

function sentenceCase(text: string): string {
  const t = text.replace(/\s+/g, " ").trim();
  return t ? t[0].toLocaleUpperCase() + t.slice(1) : t;
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;

  let productName = slug;
  let productDesc = "";
  let productImage = "";
  let categoryName = "";
  let wearTag = "";
  let colourNames: string[] = [];
  let priceText = "";
  try {
    const db = getServerSupabase();
    const { data } = await db
      .from("products")
      .select("name, description, image, images, price, category_name, wear_tag, variants, is_published, fulfillment_mode, show_on_bespoke_page")
      .or(`slug.eq.${slug},id.eq.${slug}`)
      .maybeSingle();

    const isVisible =
      data &&
      (data.is_published !== false ||
        (data.fulfillment_mode === "made_to_order_only" && data.show_on_bespoke_page));
    if (isVisible) {
      if (data?.name) productName = data.name;
      if (data?.description) productDesc = String(data.description || "");
      const firstImage = Array.isArray(data?.images) ? String(data.images[0] || "") : "";
      if (data?.image || firstImage) productImage = String(data?.image || firstImage);
      if (data?.category_name) categoryName = String(data.category_name || "");
      if (data?.wear_tag) wearTag = String(data.wear_tag || "").toLowerCase();
      const variants = Array.isArray(data?.variants)
        ? (data.variants as Array<{ type?: string; name?: string }>)
        : [];
      colourNames = variants
        .filter((v) => (v.type === "color" || !v.type) && v.name?.trim())
        .map((v) => String(v.name));
      const amount = Number(data?.price);
      if (data?.price != null && Number.isFinite(amount) && amount > 0) {
        priceText = `GHC ${amount.toLocaleString("en-US")}`;
      }
    }
  } catch {
    // fallback to slug
  }

  const displayName = toDisplayName(productName);
  const colours = joinColours(colourNames);
  const descriptor = colours || categoryName.trim() || WEAR_LABELS[wearTag] || "";

  // Share previews (WhatsApp, Telegram, iMessage…) read og:title / og:description:
  //   "Marrakesh | Pink & Yellow | JOEY The brand"
  //   "GHC 3,000 · Shop Marrakesh in pink and yellow. Ruffled, multilayered fitted print skirt…"
  // The price leads because previews show it before truncating.
  const shareTitle = [displayName, descriptor, BRAND_NAME].filter(Boolean).join(" | ");
  const shopLine = colours
    ? `Shop ${displayName} in ${colours.replace(" & ", " and ").toLocaleLowerCase()} by ${BRAND_NAME}.`
    : `Shop ${displayName} by ${BRAND_NAME}.`;
  const details = productDesc.trim() ? sentenceCase(productDesc) : "";
  const combined = [priceText, [shopLine, details].filter(Boolean).join(" ")].filter(Boolean).join(" · ");
  const description = combined.length > 200 ? `${combined.slice(0, 199).trimEnd()}…` : combined;
  const canonical = `/shop/${encodeURIComponent(slug)}`;
  const image = toAbsoluteUrl(productImage.trim()) || undefined;

  return {
    title: displayName,
    description,
    alternates: { canonical },
    openGraph: {
      title: shareTitle,
      description,
      type: "website",
      url: canonical,
      siteName: BRAND_NAME,
      images: image ? [{ url: image, alt: `${displayName} by ${BRAND_NAME}` }] : undefined,
    },
    twitter: {
      card: image ? "summary_large_image" : "summary",
      title: shareTitle,
      description,
      images: image ? [image] : undefined,
    },
  };
}

export default async function ProductPage({ params }: { params: Promise<{ slug: string }> }) {
  const resolvedParams = await params;
  const slug = resolvedParams.slug;

  // Server-side JSON-LD for rich results (Product).
  // We fetch a small subset here (independent of the client store) so crawlers get structured data.
  type ProductRow = {
    id?: string | null;
    slug?: string | null;
    name?: string | null;
    description?: string | null;
    image?: string | null;
    price?: number | null;
    quantity?: number | null;
    category_name?: string | null;
  };

  let product: ProductRow | null = null;

  try {
    const db = getServerSupabase();
    const { data } = await db
      .from("products")
      .select("id, slug, name, description, image, price, quantity, category_name, is_published, fulfillment_mode, show_on_bespoke_page")
      .or(`slug.eq.${slug},id.eq.${slug}`)
      .maybeSingle();
    const row = data as {
      is_published?: boolean | null;
      fulfillment_mode?: string | null;
      show_on_bespoke_page?: boolean | null;
    } | null;
    const isVisible =
      row &&
      (row.is_published !== false ||
        (row.fulfillment_mode === "made_to_order_only" && row.show_on_bespoke_page));
    product = isVisible ? ((data as unknown as ProductRow | null) ?? null) : null;
  } catch {
    product = null;
  }

  const productName = String(product?.name || slug).trim() || slug;
  const productDesc = String(product?.description || "").trim();
  const image = toAbsoluteUrl(String(product?.image || "").trim());
  const canonical = `/shop/${encodeURIComponent(slug)}`;
  const url = `${SITE_URL}${canonical}`;
  const price = typeof product?.price === "number" ? product.price : Number(product?.price);
  const qty = typeof product?.quantity === "number" ? product.quantity : Number(product?.quantity);
  const isInStock = Number.isFinite(qty) ? qty > 0 : true;

  const jsonLd =
    productName && url
      ? {
          "@context": "https://schema.org",
          "@type": "Product",
          name: productName,
          description: productDesc || undefined,
          category: String(product?.category_name || "").trim() || undefined,
          image: image ? [image] : undefined,
          sku: String(product?.id || "").trim() || undefined,
          brand: {
            "@type": "Brand",
            name: "JOEY THE BRAND",
          },
          offers: Number.isFinite(price)
            ? {
                "@type": "Offer",
                url,
                priceCurrency: "GHS",
                price: price,
                availability: isInStock ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
                itemCondition: "https://schema.org/NewCondition",
              }
            : undefined,
        }
      : null;

  return (
    <>
      {jsonLd ? (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
      ) : null}
      <ProductClient slug={slug} />
    </>
  );
}
