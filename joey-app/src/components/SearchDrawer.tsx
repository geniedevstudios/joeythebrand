"use client";
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import ProductMedia from "@/components/shop/ProductMedia";
import { dataStore } from "@/lib/dataStore";
import type { Product } from "@/lib/types";
import styles from "./SearchDrawer.module.css";
import { useMoney } from "@/store/currencyStore";

const EMPTY_PRODUCTS: Product[] = [];
const getProducts = () => dataStore.getProducts() as Product[];
const getEmpty = () => EMPTY_PRODUCTS;

/** Side panel search (slides in from the right, like the bag). */
export default function SearchDrawer({ open, onClose }: { open: boolean; onClose: () => void }) {
  const products = useSyncExternalStore(dataStore.subscribe, getProducts, getEmpty);
  const money = useMoney();
  const [query, setQuery] = useState("");
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    // Wait for the slide-in to start before focusing, so the page doesn't jump.
    const t = setTimeout(() => inputRef.current?.focus({ preventScroll: true }), 60);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
      clearTimeout(t);
    };
  }, [open, onClose]);

  const term = query.trim().toLowerCase();
  const results = useMemo(() => {
    if (!term) return products.slice(0, 6);
    return products.filter((p) =>
      `${p.name} ${p.categoryName ?? ""}`.toLowerCase().includes(term),
    );
  }, [products, term]);

  const close = () => {
    onClose();
    setQuery("");
  };

  return (
    <>
      {open && <div className={styles.backdrop} onClick={close} aria-hidden="true" />}
      <aside
        className={`${styles.drawer} ${open ? styles.open : ""}`}
        role="dialog"
        aria-modal="true"
        aria-label="Search"
        aria-hidden={!open}
        inert={!open}
      >
        <header className={styles.header}>
          <h2 className={styles.title}>Find your next piece</h2>
          <button type="button" className={styles.closeBtn} onClick={close} aria-label="Close search">
            &times;
          </button>
        </header>

        <div className={styles.body}>
          <label className={styles.inputRow}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <circle cx="11" cy="11" r="7" />
              <line x1="20.5" y1="20.5" x2="16" y2="16" />
            </svg>
            <input
              ref={inputRef}
              type="search"
              placeholder="Search pieces, collections…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              aria-label="Search products"
            />
          </label>

          <span className={styles.eyebrow}>{term ? "Your results" : "A few pieces to discover"}</span>

          <div className={styles.results}>
            {results.map((p) => (
              <Link key={p.id} href={`/shop/${p.slug || p.id}`} className={styles.result} onClick={close}>
                <div className={styles.thumb}>
                  <ProductMedia src={p.image} alt={p.name} className={styles.thumbImg} />
                </div>
                <div className={styles.info}>
                  <h3>{p.name}</h3>
                  {p.categoryName ? <p>{p.categoryName}</p> : null}
                  {p.price ? <span>{money(p.price)}</span> : null}
                </div>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <line x1="7" y1="17" x2="17" y2="7" />
                  <polyline points="7 7 17 7 17 17" />
                </svg>
              </Link>
            ))}
            {term && results.length === 0 && (
              <p className={styles.noResults}>No pieces found for &ldquo;{query.trim()}&rdquo;.</p>
            )}
          </div>
        </div>
      </aside>
    </>
  );
}
