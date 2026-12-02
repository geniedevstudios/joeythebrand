"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";

/** The one back control. With `history` it returns to the previous page, or to `href` when there isn't one. */
export default function BackLink({ href, children = "Back", history = false }: { href: string; children?: React.ReactNode; history?: boolean }) {
  const router = useRouter();
  const content = (
    <>
      <ArrowLeft size={16} aria-hidden="true" />
      {children}
    </>
  );
  if (!history) return <Link href={href} className="back-link">{content}</Link>;
  return (
    <button
      type="button"
      className="back-link"
      onClick={() => {
        if (window.history.length > 1) router.back();
        else router.push(href);
      }}
    >
      {content}
    </button>
  );
}
