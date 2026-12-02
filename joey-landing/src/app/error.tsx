"use client";

import { useEffect } from "react";
import ProblemScreen, { problemButton } from "@/components/ProblemScreen";

export default function ErrorPage({ error, unstable_retry }: { error: Error & { digest?: string }; unstable_retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  return (
    <ProblemScreen title="Something didn’t go to plan." text="Please try again, or return home and carry on from there.">
      <button type="button" style={problemButton} onClick={() => unstable_retry()}>Try again</button>
    </ProblemScreen>
  );
}
