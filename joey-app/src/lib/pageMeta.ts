import type { Metadata } from "next";

export const BRAND = "JOEY The brand";
export const AREA = "Accra, Ghana";

interface PageMetaInput {
  /** Site path, e.g. "/shop". Used for the canonical link and share URL. */
  path: string;
  /** Page title; the brand is added after it ("<title> | JOEY The brand"). */
  title: string;
  description: string;
  /** Set to skip the brand suffix (the homepage writes its own full title). */
  absoluteTitle?: boolean;
}

/**
 * Title, description, canonical link and share preview for one page,
 * in the "<what we offer> in <area> | <brand>" style used for search results.
 */
export function pageMeta({ path, title, description, absoluteTitle = false }: PageMetaInput): Metadata {
  const fullTitle = absoluteTitle ? title : `${title} | ${BRAND}`;
  return {
    title: absoluteTitle ? { absolute: title } : title,
    description,
    alternates: { canonical: path },
    openGraph: {
      title: fullTitle,
      description,
      type: "website",
      url: path,
      siteName: "JOEY THE BRAND",
      images: [{ url: "/icon.png", width: 512, height: 512, alt: "JOEY THE BRAND" }],
    },
    twitter: { card: "summary", title: fullTitle, description },
  };
}
