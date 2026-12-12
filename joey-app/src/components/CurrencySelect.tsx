"use client";
import { useEffect, useRef, useState } from "react";
import { Check, ChevronDown } from "lucide-react";
import { currencies, useCurrency, type CurrencyCode } from "@/store/currencyStore";
import styles from "./CurrencySelect.module.css";

const unavailable = "Exchange rates are unavailable right now.";

/** Compact dropdown for the tablet/desktop header. */
function HeaderCurrency() {
  const { currency, shown, ratesReady, setCurrency } = useCurrency();
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const current = currencies.find((c) => c.code === shown)!;

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    const escape = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", escape);
    };
  }, [open]);

  const choose = (code: CurrencyCode) => {
    setCurrency(code);
    setOpen(false);
  };

  return (
    <div className={styles.menu} ref={root}>
      <button
        type="button"
        className={styles.trigger}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={`Currency: ${current.name}`}
        onClick={() => setOpen((v) => !v)}
      >
        {current.label}
        <ChevronDown size={12} aria-hidden="true" />
      </button>
      {open && (
        <ul className={styles.list} role="listbox" aria-label="Choose a currency">
          {currencies.map((c) => {
            const off = c.code !== "GHS" && !ratesReady;
            return (
              <li key={c.code} role="presentation">
                <button
                  type="button"
                  role="option"
                  aria-selected={currency === c.code}
                  disabled={off}
                  title={off ? unavailable : undefined}
                  onClick={() => choose(c.code)}
                >
                  <span><strong>{c.label}</strong> {c.name}</span>
                  {currency === c.code && <Check size={13} aria-hidden="true" />}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

/** Inline choices for the phone menu. */
function PillCurrency() {
  const { currency, ratesReady, setCurrency } = useCurrency();
  return (
    <div className={styles.pills} role="group" aria-label="Currency">
      {currencies.map((c) => {
        const off = c.code !== "GHS" && !ratesReady;
        return (
          <button
            key={c.code}
            type="button"
            aria-pressed={currency === c.code}
            disabled={off}
            title={off ? unavailable : c.name}
            onClick={() => setCurrency(c.code)}
          >
            {c.label}
          </button>
        );
      })}
    </div>
  );
}

export default function CurrencySelect({ variant }: { variant: "header" | "pills" }) {
  return variant === "header" ? <HeaderCurrency /> : <PillCurrency />;
}

/** Reminds the visitor that payment is taken in cedis. Hidden when GHS is shown. */
export function CurrencyNote({ className }: { className?: string }) {
  const { shown } = useCurrency();
  if (shown === "GHS") return null;
  const name = shown === "XOF" ? "CFA" : shown;
  return (
    <p className={`${styles.note} ${className ?? ""}`}>
      Amounts in {name} are estimates. You are charged in Ghana cedis (GHC) at checkout.
    </p>
  );
}
