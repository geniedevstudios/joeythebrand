import type { Metadata } from "next";
import { Suspense } from "react";
import ShopClient from "./ShopClient";
import { ShopProductGridSkeleton } from "@/components/shop/ShopProductGridSkeleton";
import styles from "./ShopClient.module.css";

export const metadata: Metadata = {
  title: "Shop",
  description: "Browse JOEY THE BRAND collections: Always Lit, Limited-Edition, and Sample Sale. Architectural tailoring with cultural depth.",
};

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
