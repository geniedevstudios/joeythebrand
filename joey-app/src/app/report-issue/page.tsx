import type { Metadata } from "next";
import { Suspense } from "react";
import ReportIssueClient from "./ReportIssueClient";
import { pageMeta } from "@/lib/pageMeta";

export const metadata: Metadata = pageMeta({
  path: "/report-issue",
  title: "Report an Issue",
  description: "Having trouble with your JOEY THE BRAND order or the website? Tell our team and we'll help quickly.",
});

export default function ReportIssuePage() {
  return (
    <Suspense fallback={<div className="container" style={{ padding: "clamp(3rem, 12vw, 6rem) 0" }} aria-busy="true" />}>
      <ReportIssueClient />
    </Suspense>
  );
}
