/** Shared light-admin chrome (cream #efede8 + gray #d6d2ca). */

export const ADMIN_CREAM = "#efede8";
export const ADMIN_GRAY = "#d6d2ca";
export const ADMIN_INK = "#272b36";

/** Pill tab track (nav / page section tabs). */
export const adminPillTrackClass =
  "inline-flex w-max max-w-full items-center gap-0.5 overflow-x-auto rounded-full border border-zinc-200 bg-[#d6d2ca]/40 p-1";

export function adminPillClass(active: boolean, size: "sm" | "md" = "md"): string {
  const pad =
    size === "sm"
      ? "px-3.5 py-2 text-[10px] uppercase tracking-[0.12em]"
      : "px-4 py-2.5 text-[11px] tracking-wide";
  return `whitespace-nowrap rounded-full font-semibold transition ${pad} ${
    active
      ? "bg-[#272b36] text-[#efede8] shadow-sm"
      : "text-[#272b36]/70 hover:bg-white/80 hover:text-[#272b36]"
  }`;
}
