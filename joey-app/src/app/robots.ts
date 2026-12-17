import type { MetadataRoute } from "next";
import { getPublicSiteUrl } from "@/lib/emailAssets";

/**
 * Search engines may crawl the whole storefront except private, per-shopper pages
 * (bag, checkout and its confirmation, orders, account, wishlist) and the API.
 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: [
        "/api/",
        "/admin",
        "/cart",
        "/checkout",
        "/orders",
        "/account",
        "/wishlist",
        "/bespoke/reschedule",
      ],
    },
    sitemap: `${getPublicSiteUrl()}/sitemap.xml`,
  };
}
