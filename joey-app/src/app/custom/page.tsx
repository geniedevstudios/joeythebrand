import type { Metadata } from "next";
import BespokeClient from "../bespoke/BespokeClient";
import { fetchSiteContentForHome } from "@/lib/fetchSiteContentServer";
import { fetchCuratedMtoProductsServer } from "@/lib/fetchCuratedMtoProductsServer";
import { DEFAULT_SITE_CONTENT } from "@/lib/dataStore";

export const metadata: Metadata = {
  title: "Custom",
  description:
    "Explore curated Made to Order pieces by JOEY THE BRAND, handcrafted specifically for your order.",
};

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
