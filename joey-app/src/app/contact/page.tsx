import type { Metadata } from "next";
import { Suspense } from "react";
import ContactSection from "@/components/contact/ContactSection";

export const metadata: Metadata = {
  title: "Contact",
  description:
    "Get in touch with JOEY THE BRAND for press, collaborations, custom orders and bespoke inquiries, or find our store in Accra.",
};

export default function ContactPage() {
  return (
    // ContactSection reads ?subject= from the URL, so it renders inside Suspense.
    <Suspense fallback={<div style={{ minHeight: "100vh" }} aria-busy="true" />}>
      <ContactSection asPage />
    </Suspense>
  );
}
