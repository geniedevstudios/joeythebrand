"use client";
import Image from "next/image";
import { ArrowUpRight } from "lucide-react";
import styles from "./QuickViewButton.module.css";

/**
 * Frosted "Quick view" bar at the bottom of a product image (RMS-style), with the
 * JOEY character perched on its top-left edge, hand resting on the bar.
 */
export default function QuickViewButton({
  name,
  note,
  onClick,
  className,
}: {
  /** Product name, for the accessible label. */
  name: string;
  /** Optional status shown in the bar, e.g. "Sold out" or "Made to order". */
  note?: string | null;
  onClick: () => void;
  className?: string;
}) {
  return (
    <div className={`${styles.wrap} ${className ?? ""}`}>
      <Image
        src="/quickview-peek.webp"
        alt=""
        aria-hidden="true"
        width={420}
        height={444}
        sizes="96px"
        className={styles.peek}
        draggable={false}
      />
      <button
        type="button"
        className={styles.btn}
        aria-label={`Quick view ${name}${note ? ` (${note})` : ""}`}
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          onClick();
        }}
      >
        <span className={styles.label}>
          Quick view
          {note ? <span className={styles.note}>{note}</span> : null}
        </span>
        <ArrowUpRight size={15} aria-hidden="true" />
      </button>
    </div>
  );
}
