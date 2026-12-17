import type { Metadata } from "next";
import HeroSection from "@/components/home/HeroSection";
import CollectionsSection from "@/components/home/CollectionsSection";
import ValuesSection from "@/components/home/ValuesSection";
import FounderSection from "@/components/home/FounderSection";
import FeaturedSection from "@/components/home/FeaturedSection";
import BespokeTeaser from "@/components/home/BespokeTeaser";
import ScrollReveal from "@/components/ScrollReveal";
import { fetchSiteContentForHome } from "@/lib/fetchSiteContentServer";
import { fetchCollectionsForHome } from "@/lib/fetchCollectionsServer";
import { DEFAULT_SITE_CONTENT } from "@/lib/dataStore";
import { getPublicSiteUrl } from "@/lib/emailAssets";
import { pageMeta } from "@/lib/pageMeta";

/** Fresh hero from Supabase on each request so admin edits show without a stale shell. */
export const dynamic = "force-dynamic";

export const metadata: Metadata = pageMeta({
  path: "/",
  title: "Contemporary Fashion & Bespoke Tailoring in Accra, Ghana | JOEY The brand",
  description: "JOEY THE BRAND is a contemporary fashion house in Accra, Ghana: men's and women's ready-to-wear, made-to-order pieces and bespoke tailoring, shipped worldwide.",
  absoluteTitle: true,
});

export default async function HomePage() {
  const initialSiteContent = (await fetchSiteContentForHome()) ?? DEFAULT_SITE_CONTENT;
  const initialCollections = (await fetchCollectionsForHome()) ?? undefined;

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "Brand",
            name: "Joey The Brand",
            url: getPublicSiteUrl(),
            sameAs: ["https://instagram.com/joeythebrand"],
          }),
        }}
      />
      <HeroSection initialSiteContent={initialSiteContent} />
      <ScrollReveal>
        <CollectionsSection initialCollections={initialCollections} />
      </ScrollReveal>
      <ScrollReveal>
        <FeaturedSection splitMode="first-half" />
      </ScrollReveal>
      <ScrollReveal>
        <ValuesSection />
      </ScrollReveal>
      <ScrollReveal>
        <FeaturedSection splitMode="second-half" hideHeader />
      </ScrollReveal>
      <ScrollReveal>
        <FounderSection initialCollections={initialCollections} initialSiteContent={initialSiteContent} />
      </ScrollReveal>
      <ScrollReveal>
        <BespokeTeaser />
      </ScrollReveal>
    </>
  );
}
