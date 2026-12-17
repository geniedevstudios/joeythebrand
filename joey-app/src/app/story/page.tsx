import type { Metadata } from "next";
import styles from "./story.module.css";
import StoryHero from "./StoryHero";
import FounderSection from "@/components/home/FounderSection";
import AboutSection from "@/components/home/AboutSection";
import { fetchSiteContentForHome } from "@/lib/fetchSiteContentServer";
import { fetchCollectionsForHome } from "@/lib/fetchCollectionsServer";
import { DEFAULT_SITE_CONTENT } from "@/lib/dataStore";
import { pageMeta } from "@/lib/pageMeta";
/* eslint-disable @next/next/no-img-element */

export const metadata: Metadata = pageMeta({
  path: "/story",
  title: "Our Story: a Fashion House in Accra, Ghana",
  description: "The story behind JOEY THE BRAND, a contemporary fashion house born in Accra, Ghana, redefining modern silhouettes through structure and identity.",
});

const values = [
  { title: "POWER", body: "We design for presence. Every silhouette is intentional." },
  { title: "CRAFTSMANSHIP", body: "Precision tailoring. Clean finishing. Elevated structure." },
  { title: "IDENTITY", body: "We honor culture, symbolism, and individuality." },
  { title: "EXCELLENCE", body: "No compromise. No shortcuts. Only refined execution." },
];

export default async function StoryPage() {
  const initialSiteContent = (await fetchSiteContentForHome()) ?? DEFAULT_SITE_CONTENT;
  const initialCollections = (await fetchCollectionsForHome()) ?? undefined;

  return (
    <div className={styles.page}>
      <StoryHero>
        <div className="container">
          <span className="section-label">About The Brand</span>
          <h1 className={`t-heading ${styles.heroTitle}`}>
            More than fashion —<br /><em>identity stitched into form.</em>
          </h1>
          <p className={styles.heroSubtext}>
            JOEY THE BRAND is a contemporary fashion house redefining modern silhouettes through structure, symbolism, and unapologetic identity.
          </p>
        </div>
      </StoryHero>

      {/* About the brand (moved from the homepage; replaces the old manifesto, which said the same) */}
      <AboutSection />

      {/* Values */}
      <section className={`section ${styles.valuesSection}`}>
        <div className="container">
          <span className="section-label">What We Stand For</span>
          <h2 className={`t-heading ${styles.valuesHeading}`}>Brand Values</h2>
          <div className={styles.valuesGrid}>
            {values.map((v, i) => (
              <div key={v.title} className={styles.valueItem}>
                <span className={styles.valueNum}>0{i + 1}</span>
                <h3 className={styles.valueTitle}>{v.title}</h3>
                <p className={styles.valueBody}>{v.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Homepage Founder/Video Section */}
      <FounderSection 
        initialSiteContent={initialSiteContent}
        initialCollections={initialCollections} 
        hideContent={true}
      />

      {/* Founder Profile */}
      <section className={`section ${styles.founderSection}`}>
        <div className="container">
          <div className={styles.founderGrid}>
            <div className={styles.founderImageWrap}>
              <img src="/joeyfounder.jpg" alt="Joey — Founder" className={styles.founderImage} />
            </div>
            <div className={styles.founderText}>
              <span className="section-label">About The Founder</span>
              <h2 className={`t-heading ${styles.founderHeading}`}>Meet <em>Joey.</em></h2>
              <div className={styles.founderBody}>
                <p>
                  Joey is a designer and fashion consultant driven by one mission: to build garments
                  that speak authority. With a sharp eye for structure and a deep respect for symbolism,
                  Joey approaches fashion as both art and strategy.
                </p>
                <p>
                  Each collection reflects a fusion of modern tailoring, African influence, and
                  contemporary storytelling. Beyond design, Joey is passionate about empowering
                  fashion founders and creatives to build profitable, purpose-driven brands.
                </p>
                <p>
                  Fashion is not just worn. It is built.
                </p>
              </div>
              <a 
                href="https://consultwithurtailorstailor.joeythebrand.com/" 
                className="btn btn-primary" 
                id="story-bespoke-cta"
                target="_blank"
                rel="noopener noreferrer"
              >
                Work With Joey
              </a>
            </div>
          </div>
        </div>
      </section>

    </div>
  );
}
