import type { Metadata } from "next";
import { Suspense } from "react";
import ShopClient from "./ShopClient";
import { ShopProductGridSkeleton } from "@/components/shop/ShopProductGridSkeleton";
import styles from "./ShopClient.module.css";
import { pageMeta } from "@/lib/pageMeta";

export const metadata: Metadata = pageMeta({
  path: "/shop",
  title: "Men's & Women's Clothing in Accra, Ghana",
  description: "Shop JOEY THE BRAND ready-to-wear for men and women: architectural tailoring, prints and statement pieces made in Accra, Ghana, with delivery in Ghana and worldwide.",
});

export default function ShopPage() {
  return (
    <Suspense
      fallback={
        // Shop reads the URL (?wear=…), so it renders in the browser; until then show the same
        // hero + filter bar + skeleton grid, not an empty hero with the footer right under it.
        <>
          <div
            className={`page-hero-shell ${styles.pageHeader}`}
            data-page-hero-empty="true"
            data-page-hero-loading="true"
            style={{ backgroundColor: "#000" }}
            aria-busy="true"
          />
          <div style={{ minHeight: "3.5rem" }} aria-hidden="true" />
          <div className={`section ${styles.productsSection}`}>
            <div className="container container-wide">
              <ShopProductGridSkeleton />
            </div>
          </div>
        </>
      }
    >
      <ShopClient />
    </Suspense>
  );
}
