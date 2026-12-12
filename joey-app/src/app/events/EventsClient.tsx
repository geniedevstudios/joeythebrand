"use client";

import { SkeletonBlock, SkeletonLine, SkeletonStatus, SkeletonText } from "@/components/Skeleton";
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import Link from "next/link";
import styles from "./events.module.css";
import { PAGE_HERO_SHELL_CLASS } from "@/hooks/usePageHero";
import DetailsModal from "./DetailsModal";
import type { PublicEvent } from "@/lib/fetchEventsServer";
import { supabase } from "@/lib/supabase";
import { usableVideoPoster } from "@/lib/eventVideoPoster";

type EventCategory = "all" | "fashion_shows" | "clan_festival";
type PastAction =
  | { kind: "watch"; label: string; href: string }
  | { kind: "gallery"; label: string; href: string }
  | { kind: "collection"; label: string; href: string }
  | { kind: "recap"; label: string; href: string };

type EventDbRow = Record<string, unknown>;

type EventCard = {
  id: string;
  title: string;
  year?: string;
  category: Exclude<EventCategory, "all">;
  location?: string;
  dateLabel?: string;
  description?: string;
  image?: string;
  actions: PastAction[];
};

const FILTERS: { id: EventCategory; label: string }[] = [
  { id: "all", label: "All" },
  { id: "fashion_shows", label: "Fashion shows" },
  { id: "clan_festival", label: "Clan festival" },
];

function normalizeCollectionSlugs(v: unknown): string[] {
  if (Array.isArray(v)) return v.map((s) => String(s)).map((s) => s.trim()).filter(Boolean);
  if (typeof v === "string") {
    // Accept "a,b", "{a,b}", or "a, b"
    const t = v.trim().replace(/^\{/, "").replace(/\}$/, "");
    if (!t) return [];
    return t
      .split(",")
      .map((s) => String(s).trim())
      .filter(Boolean);
  }
  return [];
}

function ActionButton({ a }: { a: PastAction }) {
  const cls = a.kind === "watch" ? styles.actionPrimary : styles.actionSecondary;
  if (a.kind === "gallery" || a.kind === "recap") {
    return (
      <a className={`${styles.actionBtn} ${cls}`} href={a.href} target="_blank" rel="noopener noreferrer">
        {a.label}
      </a>
    );
  }
  return (
    <Link className={`${styles.actionBtn} ${cls}`} href={a.href}>
      {a.label}
    </Link>
  );
}

function isDetailsAction(a: PastAction): boolean {
  return a.kind === "watch" && a.label.toLowerCase() === "details";
}

function EventGridSkeleton() {
  return (
    <>
      <SkeletonStatus label="Loading events" />
      <div className={styles.grid} aria-hidden="true">
        {[0, 1, 2].map((i) => (
          <article key={i} className={`${styles.card} ${styles.cardLoading}`}>
            <div className={styles.cardTop}>
              <div className={styles.cardMeta}>
                <SkeletonBlock dark style={{ width: 108, height: 24, borderRadius: 999 }} />
                <SkeletonBlock dark style={{ width: 64, height: 12 }} />
              </div>
              <p className={styles.cardTitle}><SkeletonLine dark width="76%" /></p>
              <p className={styles.cardLocation} style={{ display: "block" }}><SkeletonLine dark width="44%" /></p>
            </div>
            <p className={styles.cardDesc}><SkeletonText dark lines={3} /></p>
            <div className={styles.actions}>
              <SkeletonBlock dark style={{ width: 130, height: "var(--button-height)", borderRadius: 999 }} />
              <SkeletonBlock dark style={{ width: 110, height: "var(--button-height)", borderRadius: 999 }} />
            </div>
          </article>
        ))}
      </div>
    </>
  );
}

function EventGrid({
  items,
  onOpenDetails,
}: {
  items: EventCard[];
  onOpenDetails?: (id: string) => void;
}) {

  return (
    <>
      <div className={styles.grid}>
        {items.map((e) => (
          <article
            key={e.id}
            className={styles.card}
            style={
              e.image
                ? ({ "--card-bg": `url("${e.image}")` } as CSSProperties)
                : undefined
            }
          >
            <div className={styles.cardTop}>
              <div className={styles.cardMeta}>
                <span className={styles.badge}>
                  {e.category === "fashion_shows" ? "Fashion show" : "Clan festival"}
                </span>
                {e.dateLabel ? <span className={styles.cardYear}>{e.dateLabel}</span> : null}
              </div>
              <h3 className={styles.cardTitle}>
                {e.title}
              </h3>
              {e.location ? (
                <p className={styles.cardLocation}>
                  <svg
                    className={styles.locationIcon}
                    width="16"
                    height="16"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                    focusable="false"
                  >
                    <path d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 0 1 16 0Z" />
                    <circle cx="12" cy="10" r="3" />
                  </svg>
                  {e.location}
                </p>
              ) : null}
            </div>

            {e.description ? <p className={styles.cardDesc}>{e.description}</p> : null}

            <div className={styles.actions}>
              {e.actions.map((a, idx) => {
                if (isDetailsAction(a)) {
                  return (
                    <button
                      key={idx}
                      type="button"
                      className={`${styles.actionBtn} ${styles.actionPrimary}`}
                      onClick={() => onOpenDetails?.(e.id)}
                    >
                      {a.label}
                    </button>
                  );
                }
                return <ActionButton key={idx} a={a} />;
              })}
            </div>
          </article>
        ))}
      </div>
    </>
  );
}

export default function EventsClient({
  topVideoUrl,
  topVideoPosterUrl,
  topVideoTabletUrl,
  topVideoTabletPosterUrl,
  topVideoMobileUrl,
  topVideoMobilePosterUrl,
  heading,
  subheading,
  events,
}: {
  topVideoUrl?: string;
  topVideoPosterUrl?: string;
  topVideoTabletUrl?: string;
  topVideoTabletPosterUrl?: string;
  topVideoMobileUrl?: string;
  topVideoMobilePosterUrl?: string;
  heading?: string;
  subheading?: string;
  events: PublicEvent[];
}) {
  const [liveEvents, setLiveEvents] = useState<PublicEvent[]>(events);
  const [liveTopVideoUrl, setLiveTopVideoUrl] = useState<string | undefined>(topVideoUrl);
  const [liveTopVideoPosterUrl, setLiveTopVideoPosterUrl] = useState<string | undefined>(topVideoPosterUrl);
  const [liveTopVideoTabletUrl, setLiveTopVideoTabletUrl] = useState<string | undefined>(topVideoTabletUrl);
  const [liveTopVideoTabletPosterUrl, setLiveTopVideoTabletPosterUrl] = useState<string | undefined>(topVideoTabletPosterUrl);
  const [liveTopVideoMobileUrl, setLiveTopVideoMobileUrl] = useState<string | undefined>(topVideoMobileUrl);
  const [liveTopVideoMobilePosterUrl, setLiveTopVideoMobilePosterUrl] = useState<string | undefined>(topVideoMobilePosterUrl);
  const [liveHeading, setLiveHeading] = useState<string | undefined>(heading);
  const [liveSubheading, setLiveSubheading] = useState<string | undefined>(subheading);
  const [filter, setFilter] = useState<EventCategory>("all");
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [detailsEvent, setDetailsEvent] = useState<PublicEvent | null>(null);
  const videoRevealOnce = useRef(false);
  const [videoLoading, setVideoLoading] = useState(true);
  const [nowTick, setNowTick] = useState(0);
  /** True until the first client-side DB refresh completes — drives skeleton UI. */
  const [isFetching, setIsFetching] = useState(events.length === 0);


  const revealVideo = useCallback(() => {
    if (videoRevealOnce.current) return;
    videoRevealOnce.current = true;
    setVideoLoading(false);
  }, []);

  useEffect(() => {
    const t = setInterval(() => setNowTick((x) => x + 1), 30_000);
    return () => clearInterval(t);
  }, []);

  const effectiveStatus = useCallback((e: PublicEvent): "upcoming" | "past" => {
    if (e.startAt) {
      const t = new Date(e.startAt).getTime();
      if (!Number.isNaN(t) && t <= Date.now()) return "past";
    }
    return e.status === "past" ? "past" : "upcoming";
  }, []);

  useEffect(() => {
    setLiveEvents(events);
  }, [events]);

  useEffect(() => {
    setLiveTopVideoUrl(topVideoUrl);
  }, [topVideoUrl]);

  useEffect(() => {
    setLiveTopVideoPosterUrl(topVideoPosterUrl);
  }, [topVideoPosterUrl]);

  useEffect(() => {
    setLiveTopVideoTabletUrl(topVideoTabletUrl);
  }, [topVideoTabletUrl]);

  useEffect(() => {
    setLiveTopVideoTabletPosterUrl(topVideoTabletPosterUrl);
  }, [topVideoTabletPosterUrl]);

  useEffect(() => {
    setLiveTopVideoMobileUrl(topVideoMobileUrl);
  }, [topVideoMobileUrl]);

  useEffect(() => {
    setLiveTopVideoMobilePosterUrl(topVideoMobilePosterUrl);
  }, [topVideoMobilePosterUrl]);

  const [width, setWidth] = useState(typeof window !== "undefined" ? window.innerWidth : 1200);

  useEffect(() => {
    const handleResize = () => setWidth(window.innerWidth);
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  const activeVideoUrl = useMemo(() => {
    if (width < 640 && liveTopVideoMobileUrl?.trim()) return liveTopVideoMobileUrl.trim();
    return liveTopVideoUrl?.trim();
  }, [width, liveTopVideoMobileUrl, liveTopVideoUrl]);

  const activePosterUrl = useMemo(() => {
    if (width < 640 && liveTopVideoMobilePosterUrl?.trim()) return liveTopVideoMobilePosterUrl.trim();
    return liveTopVideoPosterUrl?.trim();
  }, [width, liveTopVideoMobilePosterUrl, liveTopVideoPosterUrl]);

  /** The video was removed but a picture is set: show just the picture (no default video). */
  const pictureOnlyUrl = !activeVideoUrl && activePosterUrl ? activePosterUrl : "";

  const topUsablePoster = useMemo(
    () => usableVideoPoster(activeVideoUrl, activePosterUrl),
    [activeVideoUrl, activePosterUrl],
  );

  useEffect(() => {
    videoRevealOnce.current = false;
    setVideoLoading(true);
  }, [activeVideoUrl, topUsablePoster]);

  useEffect(() => {
    setLiveHeading(heading);
  }, [heading]);

  useEffect(() => {
    setLiveSubheading(subheading);
  }, [subheading]);

  useEffect(() => {
    if (typeof window === "undefined") return;

    let t: ReturnType<typeof setTimeout> | undefined;

    const refresh = () => {
      if (t) clearTimeout(t);
      t = setTimeout(async () => {
        t = undefined;
        const { data, error } = await supabase
          .from("events")
          .select(
            "id, slug, title, category, status, location, start_at, date_label, description, details_ready, details, main_video_url, main_video_poster_url, flyer_url, gallery_urls, recap_youtube_url, pixieset_url, collection_slugs, sort_order",
          )
          .order("status", { ascending: true })
          .order("sort_order", { ascending: true })
          .order("start_at", { ascending: true })
          .order("created_at", { ascending: false });

        if (error || !data) return;
        const rows = data as EventDbRow[];
        const next = rows.map((row) => ({
          id: String(row.id),
          slug: String(row.slug),
          title: String(row.title),
          category: row.category === "clan_festival" ? "clan_festival" : "fashion_shows",
          status: row.status === "past" ? "past" : "upcoming",
          location: row.location ? String(row.location) : undefined,
          startAt: row.start_at ? String(row.start_at) : undefined,
          dateLabel: row.date_label ? String(row.date_label) : undefined,
          description: row.description ? String(row.description) : undefined,
          flyerUrl: row.flyer_url ? String(row.flyer_url) : undefined,
          mainVideoUrl: row.main_video_url ? String(row.main_video_url) : undefined,
          mainVideoPosterUrl: row.main_video_poster_url ? String(row.main_video_poster_url) : undefined,
          galleryUrls: Array.isArray(row.gallery_urls)
            ? row.gallery_urls.map((x) => String(x)).filter(Boolean)
            : [],
          recapYoutubeUrl: row.recap_youtube_url ? String(row.recap_youtube_url) : undefined,
          pixiesetUrl: row.pixieset_url ? String(row.pixieset_url) : undefined,
          collectionSlugs: normalizeCollectionSlugs(row.collection_slugs),
          detailsReady: Boolean(row.details_ready),
          details: row.details ? String(row.details) : undefined,
          sortOrder: Number(row.sort_order ?? 0),
        })) as PublicEvent[];

        setLiveEvents(next);
        setIsFetching(false);

      }, 150);
    };

    // Initial fetch to avoid stale SSR data.
    refresh();

    const channel = supabase
      .channel("events-public-live")
      .on("postgres_changes", { event: "*", schema: "public", table: "events" }, refresh)
      .subscribe();

    return () => {
      if (t) clearTimeout(t);
      void supabase.removeChannel(channel);
    };
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;

    let t: ReturnType<typeof setTimeout> | undefined;

    const refreshPage = () => {
      if (t) clearTimeout(t);
      t = setTimeout(async () => {
        t = undefined;
        const { data, error } = await supabase
          .from("events_page")
          .select("heading, subheading, top_video_url, top_video_poster_url, top_video_tablet_url, top_video_tablet_poster_url, top_video_mobile_url, top_video_mobile_poster_url")
          .maybeSingle();
        if (error || !data) return;

        const d = data as Record<string, unknown>;
        const nextHeading = typeof d.heading === "string" ? d.heading.trim() : undefined;
        const nextSubheading = typeof d.subheading === "string" ? d.subheading.trim() : undefined;
        const nextTop = typeof d.top_video_url === "string" ? d.top_video_url.trim() : undefined;
        const nextPoster =
          typeof d.top_video_poster_url === "string" ? d.top_video_poster_url.trim() : undefined;
        const nextTabletTop = typeof d.top_video_tablet_url === "string" ? d.top_video_tablet_url.trim() : undefined;
        const nextTabletPoster = typeof d.top_video_tablet_poster_url === "string" ? d.top_video_tablet_poster_url.trim() : undefined;
        const nextMobileTop = typeof d.top_video_mobile_url === "string" ? d.top_video_mobile_url.trim() : undefined;
        const nextMobilePoster = typeof d.top_video_mobile_poster_url === "string" ? d.top_video_mobile_poster_url.trim() : undefined;

        setLiveHeading(nextHeading || "Events");
        setLiveSubheading(nextSubheading || undefined);
        setLiveTopVideoUrl(nextTop || undefined);
        setLiveTopVideoPosterUrl(nextPoster || undefined);
        setLiveTopVideoTabletUrl(nextTabletTop || undefined);
        setLiveTopVideoTabletPosterUrl(nextTabletPoster || undefined);
        setLiveTopVideoMobileUrl(nextMobileTop || undefined);
        setLiveTopVideoMobilePosterUrl(nextMobilePoster || undefined);

        // Force loader when the source changes.
        videoRevealOnce.current = false;
        setVideoLoading(true);
      }, 150);
    };

    // Initial fetch (in case SSR content is stale).
    refreshPage();

    const channel = supabase
      .channel("events-page-public-live")
      .on("postgres_changes", { event: "*", schema: "public", table: "events_page" }, refreshPage)
      .subscribe();

    return () => {
      if (t) clearTimeout(t);
      void supabase.removeChannel(channel);
    };
  }, []);

  useEffect(() => {
    if (!detailsOpen || !detailsEvent?.id) return;
    const next = liveEvents.find((e) => e.id === detailsEvent.id) ?? null;
    if (next) setDetailsEvent(next);
  }, [detailsEvent?.id, detailsOpen, liveEvents]);

  const upcomingCards: EventCard[] = useMemo(() => {
    void nowTick;
    const list = liveEvents
      .filter((e) => effectiveStatus(e) === "upcoming")
      .map((e) => ({
        id: e.id,
        title: e.title,
        year: e.dateLabel,
        category: e.category,
        location: e.location,
        dateLabel: e.dateLabel,
        description: e.description,
        image: e.flyerUrl,
        actions: [{ kind: "watch" as const, label: "Details", href: "#" }],
      }));
    if (filter === "all") return list;
    return list.filter((e) => e.category === filter);
  }, [effectiveStatus, filter, liveEvents, nowTick]);

  const pastCards: EventCard[] = useMemo(() => {
    void nowTick;
    const list = liveEvents
      .filter((e) => effectiveStatus(e) === "past")
      .map((e) => {
        const actions: PastAction[] = [];
        if (e.mainVideoUrl) actions.push({ kind: "watch", label: "Watch show", href: `/events/${e.slug}` });
        if (e.recapYoutubeUrl) actions.push({ kind: "recap", label: "Watch recap", href: e.recapYoutubeUrl });
        if (e.pixiesetUrl) actions.push({ kind: "gallery", label: "View gallery", href: e.pixiesetUrl });
        if (e.collectionSlugs?.[0]) actions.push({ kind: "collection", label: "View collection", href: `/collection/${e.collectionSlugs[0]}` });
        return {
          id: e.id,
          title: e.title,
          year: e.dateLabel,
          category: e.category,
          location: e.location,
          dateLabel: e.dateLabel,
          description: e.description,
          image: e.flyerUrl,
          actions,
        };
      });
    if (filter === "all") return list;
    return list.filter((e) => e.category === filter);
  }, [effectiveStatus, filter, liveEvents, nowTick]);

  const openDetails = (cardId?: string) => {
    const ev = liveEvents.find((e) => e.id === cardId) ?? null;
    setDetailsEvent(ev);
    setDetailsOpen(true);
  };

  return (
    <div className={styles.page}>
      {/* Top video section */}
      <section
        className={`${PAGE_HERO_SHELL_CLASS} ${styles.videoSection}`}
        aria-label="Events video or image"
        aria-busy={videoLoading ? true : undefined}
      >
        <div className={styles.videoFrame} aria-hidden="true" />
        {topUsablePoster ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={topUsablePoster}
            alt=""
            className={styles.videoPoster}
            draggable={false}
          />
        ) : null}
        
        {pictureOnlyUrl ? (
          // No video set: the picture is the whole hero.
          // eslint-disable-next-line @next/next/no-img-element
          <img
            key={pictureOnlyUrl}
            src={pictureOnlyUrl}
            // Already loaded (cached / before hydration): onLoad won't fire, so reveal now.
            ref={(el) => {
              if (el?.complete && el.naturalWidth > 0) revealVideo();
            }}
            alt="Events"
            className={`${styles.video} ${videoLoading ? "" : styles.videoReady}`}
            style={{ objectFit: "cover", width: "100%", height: "100%" }}
            onLoad={revealVideo}
            onError={revealVideo}
          />
        ) : activeVideoUrl && /\.(jpe?g|png|webp|avif|gif)($|\?)/i.test(activeVideoUrl) ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            key={activeVideoUrl}
            src={activeVideoUrl}
            alt="Events Hero"
            className={`${styles.video} ${videoLoading ? "" : styles.videoReady}`}
            style={{ objectFit: "cover", width: "100%", height: "100%" }}
            onLoad={revealVideo}
            onError={revealVideo}
          />
        ) : (
          <video
            key={`${activeVideoUrl || ""}|${topUsablePoster || ""}`}
            className={`${styles.video} ${videoLoading ? "" : styles.videoReady}`}
            poster={topUsablePoster || undefined}
            autoPlay
            muted
            loop
            playsInline
            preload="auto"
            onPlaying={revealVideo}
            onCanPlay={(e) => {
              const v = e.currentTarget;
              if (v.readyState >= HTMLMediaElement.HAVE_FUTURE_DATA && !v.paused) revealVideo();
            }}
            onTimeUpdate={(e) => {
              if (e.currentTarget.currentTime > 0.02) revealVideo();
            }}
            onError={revealVideo}
          >
            <source src={activeVideoUrl || "/hero.mp4"} type="video/mp4" />
          </video>
        )}
        <div
          className={`${styles.videoLoader} ${videoLoading ? "" : styles.videoLoaderDone} ${topUsablePoster ? styles.videoLoaderOverPoster : ""}`}
          aria-hidden={!videoLoading}
        >
          <div className={styles.videoLoaderSpinner} />
          <span className={styles.videoLoaderSrOnly}>{videoLoading ? "Loading events video" : ""}</span>
        </div>

        <div className={styles.videoTextOverlay}>
          <h1 className={styles.heroTitle}>{liveHeading ?? "Events"}</h1>
          <p className={styles.heroSubtitle}>
            {liveSubheading ?? "Announcements, trunk shows, and private moments — all in one place."}
          </p>
        </div>
      </section>

      {/* Filters */}
      <section className={styles.headingSection}>
        <div className="container">
          <div className={styles.headingRow}>
            <div className={styles.filters} role="tablist" aria-label="Event category filter">
              {FILTERS.map((f) => {
                const active = filter === f.id;
                return (
                  <button
                    key={f.id}
                    type="button"
                    className={`${styles.filterBtn} ${active ? styles.filterBtnActive : ""}`}
                    onClick={() => setFilter(f.id)}
                    aria-pressed={active}
                  >
                    {f.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* Upcoming */}
      <section className={styles.section}>
        <div className="container">
          <div className={styles.sectionHead}>
            <h2 className={styles.sectionTitle}>Upcoming events</h2>
            <p className={styles.sectionSub}>What&apos;s next — save the date.</p>
          </div>
          {isFetching ? (
            <EventGridSkeleton />
          ) : upcomingCards.length ? (
            <EventGrid items={upcomingCards} onOpenDetails={(id) => openDetails(id)} />
          ) : (
            <p className={styles.empty}>No upcoming events right now.</p>
          )}
        </div>
      </section>

      {/* Past */}
      <section className={styles.sectionAlt}>
        <div className="container">
          <div className={styles.sectionHead}>
            <h2 className={styles.sectionTitle}>Past events</h2>
            <p className={styles.sectionSub}>Revisit the moments — shows, galleries, and collections.</p>
          </div>
          {isFetching ? (
            <EventGridSkeleton />
          ) : pastCards.length ? (
            <EventGrid items={pastCards} />
          ) : (
            <p className={styles.empty}>No past events yet.</p>
          )}
        </div>
      </section>

      <DetailsModal open={detailsOpen} onClose={() => setDetailsOpen(false)} event={detailsEvent} />
    </div>
  );
}

