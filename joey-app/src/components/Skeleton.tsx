import type { CSSProperties } from "react";

type Tone = { dark?: boolean };
const tone = (dark?: boolean) => (dark ? "skeleton-dark" : "skeleton");

/** One line of text. Put it inside the real text element: it takes that element's exact line height. */
export function SkeletonLine({ width = "100%", dark }: Tone & { width?: string }) {
  return <span className={`sk-line ${tone(dark)}`} style={{ width }} />;
}

/** A paragraph. The last line is shorter, as it would be. */
export function SkeletonText({ lines = 3, dark }: Tone & { lines?: number }) {
  return (
    <>
      {Array.from({ length: lines }, (_, i) => (
        <SkeletonLine key={i} dark={dark} width={i === lines - 1 ? "62%" : i % 2 ? "94%" : "100%"} />
      ))}
    </>
  );
}

/** A photo, button or field. `fill` covers a positioned parent, keeping its shape and corners. */
export function SkeletonBlock({ fill, dark, className = "", style }: Tone & { fill?: boolean; className?: string; style?: CSSProperties }) {
  return <span className={`${fill ? "sk-fill" : "sk-block"} ${tone(dark)} ${className}`} style={style} />;
}

/** Tells screen readers something is loading; the shapes themselves are hidden from them. */
export function SkeletonStatus({ label }: { label: string }) {
  return <span className="sk-status" role="status">{label}</span>;
}
