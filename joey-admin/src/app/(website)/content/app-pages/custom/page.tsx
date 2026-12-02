"use client";

import { problemMessage } from "@/lib/problem";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { dataStore } from "@/lib/dataStore";
import type { PageHeroMedia, SiteContent } from "@/lib/types";
import AssetUrlField from "@/components/AssetUrlField";

/**
 * Website /custom page: the curated Made to Order pieces.
 * Banner media is stored on `pageHeroes.bespoke.mtoVideoUrl / mtoPosterUrl` (where it lived
 * when the section sat under the bespoke booking form), so the storefront keeps reading it as-is.
 */
export default function CustomPageEditor() {
  const [content, setContent] = useState<SiteContent | null>(null);
  const [mtoVideoUrl, setMtoVideoUrl] = useState("");
  const [mtoPosterUrl, setMtoPosterUrl] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  const load = useCallback(async () => {
    try {
      const data = await dataStore.getSiteContent();
      setContent(data);
      setMtoVideoUrl(data.pageHeroes.bespoke?.mtoVideoUrl ?? "");
      setMtoPosterUrl(data.pageHeroes.bespoke?.mtoPosterUrl ?? "");
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!content) return;
    setIsSaving(true);
    try {
      const bespoke: PageHeroMedia = {
        ...content.pageHeroes.bespoke,
        mtoVideoUrl: mtoVideoUrl.trim() || undefined,
        mtoPosterUrl: mtoPosterUrl.trim() || undefined,
      };
      await dataStore.updateSiteContent({
        pageHeroes: { ...content.pageHeroes, bespoke },
      });
      toast.success("Custom page banner saved.");
      await load();
    } catch (err) {
      toast.error(problemMessage(err, "Failed to save."));
      console.error(err);
    } finally {
      setIsSaving(false);
    }
  };

  if (isLoading) {
    return (
      <div className="flex h-40 items-center justify-center">
        <div className="text-sm text-zinc-900">Loading…</div>
      </div>
    );
  }

  if (!content) return <div className="text-sm text-zinc-900">No content found.</div>;

  return (
    <div className="w-full max-w-none space-y-6">
      <div>
        <h2 className="text-2xl font-bold tracking-tight text-zinc-900">Custom</h2>
        <p className="mt-1 text-sm text-zinc-800">
          The Custom page shows your curated Made to Order pieces. Choose which pieces appear from{" "}
          <Link href="/products" className="underline">
            Products
          </Link>{" "}
          (Made to Order → &ldquo;Where it appears&rdquo;).
        </p>
      </div>

      <form onSubmit={save} className="space-y-8">
        <div className="overflow-hidden rounded-xl border border-zinc-200 bg-white shadow-sm">
          <div className="border-b border-zinc-200 bg-white px-6 py-5">
            <h3 className="text-base font-semibold leading-6 text-zinc-900">Banner — Background Video</h3>
            <p className="mt-1 text-xs text-zinc-600">
              Displayed behind the &ldquo;Made to Order Pieces&rdquo; heading at the top of the Custom page.
            </p>
          </div>
          <div className="space-y-4 p-6">
            <AssetUrlField
              id="custom-mto-video"
              label="Video (MP4 / WebM)"
              value={mtoVideoUrl}
              onChange={setMtoVideoUrl}
              uploadFolder="heroes/bespoke-mto-video"
              accept="video/*"
            />
            <AssetUrlField
              id="custom-mto-poster"
              label="Poster image (optional)"
              value={mtoPosterUrl}
              onChange={setMtoPosterUrl}
              uploadFolder="heroes/bespoke-mto-poster"
              accept="image/*"
              placeholder="Still image shown while video loads (or as fallback)"
            />
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={isSaving}
            className="rounded-md bg-zinc-950 px-6 py-3 text-sm font-semibold text-white shadow-sm hover:bg-zinc-800 disabled:opacity-60"
          >
            {isSaving ? "Saving..." : "Save"}
          </button>
        </div>
      </form>
    </div>
  );
}
