"use client";
import { useEffect, useRef, useState } from "react";
import { SlidersHorizontal, X } from "lucide-react";
import styles from "./ShopFilter.module.css";

export type WearFilter = "all" | "mens" | "womens";
export type ShopFilters = { wear: WearFilter; min: number | null; max: number | null };
export const noFilters: ShopFilters = { wear: "all", min: null, max: null };

const wearOptions: { id: WearFilter; label: string }[] = [
  { id: "all", label: "All pieces" },
  { id: "mens", label: "Men’s wear" },
  { id: "womens", label: "Women’s wear" },
];

type Piece = { price: number; wearTag?: string };

/** Unisex pieces belong to both men's and women's wear. */
export function matchesFilters(piece: Piece, { wear, min, max }: ShopFilters) {
  if (wear !== "all" && piece.wearTag !== wear && piece.wearTag !== "unisex") return false;
  if (min !== null && piece.price < min) return false;
  return max === null || piece.price <= max;
}

const cedis = (value: number) => `GHC ${value.toLocaleString()}`;
function priceLabel(min: number | null, max: number | null) {
  if (min !== null && max !== null) return `${cedis(min)} – ${cedis(max)}`;
  return min !== null ? `From ${cedis(min)}` : `Up to ${cedis(max ?? 0)}`;
}
const toPrice = (value: string) => {
  const number = Number.parseInt(value, 10);
  return Number.isFinite(number) && number >= 0 ? number : null;
};

/** One Filter button; the choices open in a side panel, or a bottom sheet on phones. */
export default function ShopFilter({
  pieces,
  filters,
  onChange,
  hideWear = false,
}: {
  pieces: Piece[];
  filters: ShopFilters;
  onChange: (next: ShopFilters) => void;
  /** On the Men / Women pages the page already sets the wear, so the "Shop by" choice is hidden. */
  hideWear?: boolean;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  const [wear, setWear] = useState<WearFilter>("all");
  const [minText, setMinText] = useState("");
  const [maxText, setMaxText] = useState("");

  useEffect(() => {
    if (!open) return;
    dialogRef.current?.showModal();
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = overflow;
    };
  }, [open]);

  const start = () => {
    setWear(filters.wear);
    setMinText(filters.min === null ? "" : String(filters.min));
    setMaxText(filters.max === null ? "" : String(filters.max));
    setOpen(true);
  };
  const close = () => dialogRef.current?.close();

  const min = toPrice(minText);
  const max = toPrice(maxText);
  const backwards = min !== null && max !== null && max < min;
  const draft: ShopFilters = { wear, min, max };
  const found = !backwards && pieces.some((piece) => matchesFilters(piece, draft));

  const hasPrice = filters.min !== null || filters.max !== null;
  const count = (!hideWear && filters.wear !== "all" ? 1 : 0) + (hasPrice ? 1 : 0);

  return (
    <div className={styles.bar}>
      <div className={`container container-wide ${styles.inner}`}>
        <div className={styles.summary}>
          {!hideWear && filters.wear !== "all" && (
            <button type="button" className={styles.chip} onClick={() => onChange({ ...filters, wear: "all" })}>
              {wearOptions.find((option) => option.id === filters.wear)?.label}
              <X size={13} aria-hidden="true" />
              <span className={styles.srOnly}>Remove</span>
            </button>
          )}
          {hasPrice && (
            <button type="button" className={styles.chip} onClick={() => onChange({ ...filters, min: null, max: null })}>
              {priceLabel(filters.min, filters.max)}
              <X size={13} aria-hidden="true" />
              <span className={styles.srOnly}>Remove</span>
            </button>
          )}
        </div>
        <button type="button" className={styles.open} onClick={start} aria-haspopup="dialog">
          <SlidersHorizontal size={16} strokeWidth={1.5} aria-hidden="true" />
          Filter{count > 0 ? ` (${count})` : ""}
        </button>
      </div>

      {open && (
        <dialog
          ref={dialogRef}
          className={styles.panel}
          aria-labelledby="shop-filter-title"
          onClose={() => setOpen(false)}
          onClick={(e) => e.target === e.currentTarget && close()}
        >
          <form
            className={styles.form}
            onSubmit={(e) => {
              e.preventDefault();
              if (backwards) return;
              onChange(draft);
              close();
            }}
          >
            <header className={styles.header}>
              <h2 id="shop-filter-title">Filter</h2>
              <button type="button" className={styles.close} onClick={close} aria-label="Close filter">
                <X size={20} strokeWidth={1.5} aria-hidden="true" />
              </button>
            </header>

            <div className={styles.body}>
              {!hideWear && (
              <fieldset className={styles.group}>
                <legend>Shop by</legend>
                {wearOptions.map((option) => (
                  <label key={option.id} className={styles.choice}>
                    <input type="radio" name="wear" checked={wear === option.id} onChange={() => setWear(option.id)} />
                    {option.label}
                  </label>
                ))}
              </fieldset>
              )}

              <fieldset className={styles.group}>
                <legend>Price (GHC)</legend>
                <div className={styles.prices}>
                  <label>
                    From
                    <input type="number" inputMode="numeric" min="0" placeholder="Any" value={minText} onChange={(e) => setMinText(e.target.value)} />
                  </label>
                  <label>
                    To
                    <input type="number" inputMode="numeric" min="0" placeholder="Any" value={maxText} onChange={(e) => setMaxText(e.target.value)} />
                  </label>
                </div>
                {backwards && <p className={styles.error} role="alert">The “To” price is lower than the “From” price.</p>}
              </fieldset>
            </div>

            <footer className={styles.footer}>
              <button
                type="button"
                className="btn btn-outline"
                onClick={() => {
                  setWear(hideWear ? filters.wear : "all");
                  setMinText("");
                  setMaxText("");
                }}
              >
                Clear
              </button>
              <button type="submit" className="btn btn-primary" disabled={backwards}>
                {found ? "Show pieces" : "No matches"}
              </button>
            </footer>
          </form>
        </dialog>
      )}
    </div>
  );
}
