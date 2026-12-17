import type { Metadata } from "next";
import BespokeClient from "./BespokeClient";
import { fetchSiteContentForHome } from "@/lib/fetchSiteContentServer";
import { DEFAULT_SITE_CONTENT } from "@/lib/dataStore";
import { pageMeta } from "@/lib/pageMeta";

export const metadata: Metadata = pageMeta({
  path: "/bespoke",
  title: "Bespoke Tailoring & Styling in Accra, Ghana",
  description: "Book a bespoke tailoring or styling consultation with JOEY THE BRAND in Accra, Ghana: garments designed, measured and made for you.",
});

export const dynamic = "force-dynamic";

export default async function BespokePage() {
  const initialSiteContent = await fetchSiteContentForHome();
  return <BespokeClient initialSiteContent={initialSiteContent ?? DEFAULT_SITE_CONTENT} view="booking" />;
}
