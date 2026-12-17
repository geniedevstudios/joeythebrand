import type { Metadata } from "next";
import CollectionClient from "./CollectionClient";
import { fetchCollectionsForHome } from "@/lib/fetchCollectionsServer";
import { pageMeta } from "@/lib/pageMeta";

export const metadata: Metadata = pageMeta({
  path: "/collection",
  title: "Fashion Collections in Accra, Ghana",
  description: "Explore JOEY THE BRAND collections: curated statement pieces and archives from a contemporary fashion house in Accra, Ghana.",
});

export default async function CollectionPage() {
  const initialCollections = (await fetchCollectionsForHome()) ?? undefined;
  return <CollectionClient initialCollections={initialCollections} />;
}
