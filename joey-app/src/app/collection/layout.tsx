import type { Metadata } from "next";
import { pageMeta } from "@/lib/pageMeta";

export const metadata: Metadata = pageMeta({
  path: "/collection",
  title: "Fashion Collections in Accra, Ghana",
  description: "Explore JOEY THE BRAND collections: curated statement pieces and archives from a contemporary fashion house in Accra, Ghana.",
});

export default function CollectionLayout({ children }: { children: React.ReactNode }) {
  return children;
}
