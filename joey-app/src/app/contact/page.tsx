import type { Metadata } from "next";
import { Suspense } from "react";
import ContactSection from "@/components/contact/ContactSection";
import { pageMeta } from "@/lib/pageMeta";

export const metadata: Metadata = pageMeta({
  path: "/contact",
  title: "Contact Our Fashion Studio in Accra, Ghana",
  description: "Get in touch with JOEY THE BRAND in Accra, Ghana for orders, custom and bespoke pieces, press and collaborations.",
});

export default function ContactPage() {
  return (
    // ContactSection reads ?subject= from the URL, so it renders inside Suspense.
    <Suspense fallback={<div style={{ minHeight: "100vh" }} aria-busy="true" />}>
      <ContactSection asPage />
    </Suspense>
  );
}
