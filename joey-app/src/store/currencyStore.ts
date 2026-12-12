"use client";
import { useSyncExternalStore } from "react";

/**
 * Display-only currency (same approach as the RMS shop). Paystack charges in GHS,
 * so every amount that is actually paid (checkout, orders, receipts, emails) stays
 * in cedis. Browsing prices can be shown as an estimate in the visitor's currency.
 */
export const currencies = [
  { code: "GHS", label: "GHS", name: "Ghana cedi", prefix: "GHC " },
  { code: "USD", label: "USD", name: "US dollar", prefix: "$" },
  { code: "EUR", label: "EUR", name: "Euro", prefix: "€" },
  { code: "XOF", label: "CFA", name: "CFA franc (West Africa)", prefix: "CFA " },
] as const;

export type CurrencyCode = (typeof currencies)[number]["code"];
type Rates = { USD: number; EUR: number; XOF: number; at: number };

const CURRENCY_KEY = "joey-currency";
const RATES_KEY = "joey-fx-rates";
const RATES_TTL = 12 * 60 * 60 * 1000;
/** The West African CFA franc is fixed to the euro by treaty. */
const XOF_PER_EUR = 655.957;
const RATES_URL = "https://api.frankfurter.dev/v2/rates?base=GHS&quotes=USD,EUR";

const isCode = (v: unknown): v is CurrencyCode =>
  typeof v === "string" && currencies.some((c) => c.code === v);
const isRates = (v: unknown): v is Rates =>
  !!v && typeof v === "object" &&
  ["USD", "EUR", "XOF", "at"].every((k) => {
    const n = (v as Record<string, unknown>)[k];
    return typeof n === "number" && Number.isFinite(n);
  });

function read<T>(key: string, check: (v: unknown) => v is T): T | null {
  try {
    const raw = localStorage.getItem(key);
    if (raw == null) return null;
    const parsed = JSON.parse(raw);
    return check(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

function write(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* private mode etc. */
  }
}

type State = { currency: CurrencyCode; rates: Rates | null };
const SERVER_STATE: State = { currency: "GHS", rates: null };
let state: State = SERVER_STATE;
let started = false;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

function start() {
  if (started || typeof window === "undefined") return;
  started = true;
  state = {
    currency: read(CURRENCY_KEY, isCode) ?? "GHS",
    rates: read(RATES_KEY, isRates),
  };
  if (state.rates && Date.now() - state.rates.at < RATES_TTL) return;
  fetch(RATES_URL)
    .then((r) => {
      if (!r.ok) throw new Error("Rates unavailable");
      return r.json() as Promise<{ quote: string; rate: number }[]>;
    })
    .then((data) => {
      const rate = (code: string) => (Array.isArray(data) ? data.find((d) => d.quote === code)?.rate : undefined);
      const usd = rate("USD");
      const eur = rate("EUR");
      if (!usd || !eur || usd <= 0 || eur <= 0) return;
      const rates: Rates = { USD: usd, EUR: eur, XOF: eur * XOF_PER_EUR, at: Date.now() };
      write(RATES_KEY, rates);
      state = { ...state, rates };
      emit();
    })
    .catch(() => {
      /* Keep the last known rates, or fall back to cedis. */
    });
}

export const currencyStore = {
  subscribe(listener: () => void) {
    listeners.add(listener);
    if (!started) {
      start();
      // Saved choice was read after hydration; let subscribers pick it up.
      queueMicrotask(emit);
    }
    return () => listeners.delete(listener);
  },
  getState: () => state,
  getServerState: () => SERVER_STATE,
  setCurrency(code: CurrencyCode) {
    write(CURRENCY_KEY, code);
    state = { ...state, currency: code };
    emit();
  },
};

/** Formats a cedi amount in the visitor's chosen currency (display only). */
export function formatInCurrency(cedis: number, s: State): string {
  const shown: CurrencyCode = s.rates ? s.currency : "GHS";
  const meta = currencies.find((c) => c.code === shown)!;
  if (shown === "GHS" || !s.rates) return `GHC ${cedis.toLocaleString()}`;
  const amount = Math.round(cedis * s.rates[shown]);
  return `${meta.prefix}${amount.toLocaleString("en-US")}`;
}

export function useCurrency() {
  const s = useSyncExternalStore(currencyStore.subscribe, currencyStore.getState, currencyStore.getServerState);
  return {
    currency: s.currency,
    shown: (s.rates ? s.currency : "GHS") as CurrencyCode,
    ratesReady: !!s.rates,
    setCurrency: currencyStore.setCurrency,
    price: (cedis: number) => formatInCurrency(cedis, s),
  };
}

/** Price formatter for browsing views (shop, product, bag). Not for amounts charged. */
export const useMoney = () => useCurrency().price;
