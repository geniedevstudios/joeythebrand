"use client";

import { useEffect } from "react";
import ProblemScreen, { problemButton } from "@/components/ProblemScreen";

export default function ErrorPage({ error, unstable_retry }: { error: Error & { digest?: string }; unstable_retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  return (
    <ProblemScreen title="Something didn’t go to plan." text="Please try again, or return home and carry on from there. Your bag is saved on this device.">
      <button type="button" style={problemButton} onClick={() => unstable_retry()}>Try again</button>
      {/* A full page load, so nothing from the failed page carries over. */}
      {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
      <a href="/" style={{ ...problemButton, background: "transparent", color: "inherit", textDecoration: "underline" }}>Return home</a>
    </ProblemScreen>
  );
}
