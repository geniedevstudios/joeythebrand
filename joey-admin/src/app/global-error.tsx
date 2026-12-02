"use client";

import { useEffect } from "react";
import ProblemScreen, { problemButton } from "@/components/ProblemScreen";

/** Replaces the whole page when the layout itself fails, so it brings its own html and body. */
export default function GlobalError({ error }: { error: Error & { digest?: string } }) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  return (
    <html lang="en">
      <body style={{ margin: 0, background: "#f5f1eb", fontFamily: "system-ui, sans-serif" }}>
        <title>Something didn’t go to plan</title>
        <ProblemScreen title="Something didn’t go to plan." text="Please refresh the page to continue.">
          <button type="button" style={problemButton} onClick={() => window.location.reload()}>Refresh the page</button>
        </ProblemScreen>
      </body>
    </html>
  );
}
