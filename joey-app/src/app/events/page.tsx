import type { Metadata } from "next";
import EventsClient from "./EventsClient";
import { fetchEventsPageContent } from "@/lib/fetchEventsPageServer";
import { fetchPublicEvents } from "@/lib/fetchEventsServer";
import { pageMeta } from "@/lib/pageMeta";

export const metadata: Metadata = pageMeta({
  path: "/events",
  title: "Fashion Events in Accra, Ghana",
  description: "Events, trunk shows and private appointments from JOEY THE BRAND, a contemporary fashion house in Accra, Ghana.",
});

export default async function EventsPage() {
  const [page, events] = await Promise.all([fetchEventsPageContent(), fetchPublicEvents()]);
  return (
    <EventsClient
      topVideoUrl={page?.topVideoUrl}
      topVideoPosterUrl={page?.topVideoPosterUrl}
      topVideoTabletUrl={page?.topVideoTabletUrl}
      topVideoTabletPosterUrl={page?.topVideoTabletPosterUrl}
      topVideoMobileUrl={page?.topVideoMobileUrl}
      topVideoMobilePosterUrl={page?.topVideoMobilePosterUrl}
      heading={page?.heading}
      subheading={page?.subheading}
      events={events ?? []}
    />
  );
}

