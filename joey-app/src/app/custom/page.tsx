import type { Metadata } from "next";
import BespokeClient from "../bespoke/BespokeClient";
import { fetchSiteContentForHome } from "@/lib/fetchSiteContentServer";
import { fetchCuratedMtoProductsServer } from "@/lib/fetchCuratedMtoProductsServer";
import { DEFAULT_SITE_CONTENT } from "@/lib/dataStore";
import { pageMeta } from "@/lib/pageMeta";

export const metadata: Metadata = pageMeta({
  path: "/custom",
  title: "Made-to-Order Clothing in Accra, Ghana",
  description: "Made-to-order pieces by JOEY THE BRAND, handmade in Accra, Ghana for each order. Choose your design, size and colour.",
});

export const dynamic = "force-dynamic";

export default async function CustomPage() {
  const [initialSiteContent, initialMtoProducts] = await Promise.all([
    fetchSiteContentForHome(),
    fetchCuratedMtoProductsServer(),
  ]);

  return (
    <BespokeClient
      initialSiteContent={initialSiteContent ?? DEFAULT_SITE_CONTENT}
      initialMtoProducts={initialMtoProducts}
      view="mto"
    />
  );
}
