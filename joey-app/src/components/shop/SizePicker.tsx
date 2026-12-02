"use client";
import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { Check, ChevronDown } from "lucide-react";
import styles from "./SizePicker.module.css";

type SizePickerProps = {
  sizes: string[];
  selected: string;
  /** Called with the chosen size. */
  onChange: (size: string) => void;
  /** Display text for a size, e.g. UK/alpha aliases. */
  formatLabel: (size: string) => string;
  isSoldOut?: (size: string) => boolean;
  /** Accessible name for the dropdown. */
  ariaLabel?: string;
  /** Fit (or gender) toggle at the top of the dropdown. Changing it keeps the dropdown open. */
  fits?: string[];
  fit?: string;
  onFitChange?: (fit: string) => void;
};

/** The fit choices for a piece: women's pieces come in two fits, unisex ones by gender. */
export function fitOptions(wearTag?: string): string[] {
  if (wearTag === "womens") return ["Standard", "Thick"];
  if (wearTag === "unisex") return ["Men", "Women"];
  return [];
}

/** Space kept between the dropdown and its trigger, and between the dropdown and the edge it must not cross. */
const GAP = 4;
const EDGE = 8;

/** The part of the screen the dropdown can use: the window, less the top menu, less anything that clips it. */
function visibleBounds(root: HTMLElement) {
  const inDialog = root.closest('[role="dialog"]');
  const nav = inDialog ? 0 : parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--nav-height")) || 0;
  let top = nav;
  let bottom = window.innerHeight;
  for (let el = root.parentElement; el && el !== document.body; el = el.parentElement) {
    if (getComputedStyle(el).overflowY === "visible") continue;
    const rect = el.getBoundingClientRect();
    top = Math.max(top, rect.top);
    bottom = Math.min(bottom, rect.bottom);
  }
  return { top: top + EDGE, bottom: bottom - EDGE };
}

/** Custom size dropdown shared by the product page and every quick view. */
export default function SizePicker({
  sizes,
  selected,
  onChange,
  formatLabel,
  isSoldOut,
  ariaLabel = "Select size",
  fits = [],
  fit = "",
  onFitChange,
}: SizePickerProps) {
  const [open, setOpen] = useState(false);
  const [place, setPlace] = useState<{ up: boolean; listHeight?: number }>({ up: false });
  const [active, setActive] = useState(-1);
  const rootRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const listId = useId();

  const disabledAt = useCallback((i: number) => isSoldOut?.(sizes[i]) ?? false, [isSoldOut, sizes]);

  const step = useCallback(
    (from: number, dir: 1 | -1) => {
      for (let i = from + dir; i >= 0 && i < sizes.length; i += dir) {
        if (!disabledAt(i)) return i;
      }
      return from;
    },
    [sizes.length, disabledAt],
  );

  const openList = () => {
    const current = sizes.indexOf(selected);
    setActive(current >= 0 ? current : step(-1, 1));
    setOpen(true);
  };

  const choose = (size: string) => {
    onChange(size);
    setOpen(false);
  };

  const chooseFit = (next: string) => {
    if (next === fit) return;
    onFitChange?.(next);
    setActive(-1);
  };

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: PointerEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [open]);

  // Open towards the side that shows the whole list; if neither does, take the roomier one and scroll inside it.
  const measure = useCallback(() => {
    const root = rootRef.current;
    const panel = panelRef.current;
    const list = listRef.current;
    if (!root || !panel || !list) return;
    const trigger = root.getBoundingClientRect();
    const bounds = visibleBounds(root);
    const below = bounds.bottom - trigger.bottom - GAP;
    const above = trigger.top - bounds.top - GAP;
    const rest = panel.offsetHeight - list.offsetHeight;
    const wanted = rest + list.scrollHeight;
    const up = wanted > below && above > below;
    const listHeight = Math.max(88, Math.floor(Math.min(wanted, up ? above : below) - rest));
    setPlace((now) => (now.up === up && now.listHeight === listHeight ? now : { up, listHeight }));
  }, []);

  useLayoutEffect(() => {
    if (!open) return;
    measure();
    window.addEventListener("resize", measure);
    window.addEventListener("scroll", measure, { capture: true, passive: true });
    return () => {
      window.removeEventListener("resize", measure);
      window.removeEventListener("scroll", measure, { capture: true });
    };
  }, [open, measure, sizes.length, fit]);

  useEffect(() => {
    if (!open || active < 0) return;
    listRef.current?.children[active]?.scrollIntoView({ block: "nearest" });
  }, [open, active]);

  const onKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    if (!open) {
      if (["ArrowDown", "ArrowUp", "Enter", " "].includes(e.key)) {
        e.preventDefault();
        openList();
      }
      return;
    }
    switch (e.key) {
      case "ArrowDown":
        e.preventDefault();
        setActive((i) => step(i, 1));
        break;
      case "ArrowUp":
        e.preventDefault();
        setActive((i) => step(i, -1));
        break;
      case "ArrowLeft":
      case "ArrowRight": {
        if (!fits.length) break;
        e.preventDefault();
        const at = fits.indexOf(fit) + (e.key === "ArrowRight" ? 1 : -1);
        if (fits[at]) chooseFit(fits[at]);
        break;
      }
      case "Home":
        e.preventDefault();
        setActive(step(-1, 1));
        break;
      case "End":
        e.preventDefault();
        setActive(step(sizes.length, -1));
        break;
      case "Enter":
      case " ":
        e.preventDefault();
        if (active >= 0 && !disabledAt(active)) choose(sizes[active]);
        break;
      case "Escape":
        e.preventDefault();
        e.stopPropagation();
        setOpen(false);
        break;
      case "Tab":
        // With a fit toggle, Tab moves into it; leaving the picker closes it.
        if (!fits.length) setOpen(false);
        break;
    }
  };

  return (
    <div
      className={styles.root}
      ref={rootRef}
      onBlur={(e) => {
        if (e.relatedTarget && !rootRef.current?.contains(e.relatedTarget as Node)) setOpen(false);
      }}
    >
      <button
        type="button"
        className={`${styles.trigger} ${selected ? styles.hasValue : ""} ${open ? styles.isOpen : ""}`}
        onClick={() => (open ? setOpen(false) : openList())}
        onKeyDown={onKeyDown}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        aria-label={ariaLabel}
      >
        <span className={styles.value}>
          {fits.length && fit
            ? `${fit} · ${selected ? formatLabel(selected) : "Size"}`
            : selected ? formatLabel(selected) : "Select size"}
        </span>
        <ChevronDown className={styles.chevron} size={16} strokeWidth={1.5} aria-hidden />
      </button>

      {open && (
        <div ref={panelRef} className={`${styles.panel} ${place.up ? styles.up : ""}`}>
          {fits.length > 0 && (
            <div className={styles.fits} role="group" aria-label="Fit">
              {fits.map((option) => (
                <button
                  key={option}
                  type="button"
                  className={styles.fit}
                  aria-pressed={option === fit}
                  onClick={() => chooseFit(option)}
                  onKeyDown={(e) => {
                    if (e.key !== "Escape") return;
                    e.preventDefault();
                    e.stopPropagation();
                    setOpen(false);
                  }}
                >
                  {option}
                </button>
              ))}
            </div>
          )}
          <ul
            id={listId}
            ref={listRef}
            role="listbox"
            aria-label={ariaLabel}
            className={styles.list}
            style={{ maxHeight: place.listHeight }}
          >
            {sizes.map((size, i) => {
              const soldOut = disabledAt(i);
              const isSelected = size === selected;
              return (
                <li
                  key={size}
                  role="option"
                  aria-selected={isSelected}
                  aria-disabled={soldOut || undefined}
                  className={`${styles.option} ${isSelected ? styles.selected : ""} ${
                    i === active ? styles.active : ""
                  } ${soldOut ? styles.soldOut : ""}`}
                  onPointerEnter={() => !soldOut && setActive(i)}
                  onClick={() => !soldOut && choose(size)}
                >
                  <span>{formatLabel(size)}</span>
                  {soldOut ? (
                    <span className={styles.note}>Sold out</span>
                  ) : isSelected ? (
                    <Check size={15} strokeWidth={1.75} aria-hidden />
                  ) : null}
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}
