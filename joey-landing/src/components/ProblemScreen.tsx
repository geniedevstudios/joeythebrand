import type { ReactNode } from "react";

export const problemButton = {
  display: "inline-block",
  padding: "14px 28px",
  border: 0,
  borderRadius: 4,
  background: "rgba(255,255,255,0.95)",
  color: "#000",
  font: "inherit",
  fontSize: 14,
  textDecoration: "none",
  cursor: "pointer",
} as const;

/** Shared by the error and not-found pages. Plain styles, so it works even when a stylesheet doesn't load. */
export default function ProblemScreen({ title, text, children }: { title: string; text: string; children: ReactNode }) {
  return (
    <section
      style={{
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        gap: 16,
        minHeight: "70vh",
        padding: "80px 20px",
        background: "#000",
        color: "rgba(255,255,255,0.95)",
        textAlign: "center",
      }}
    >
      <h1 style={{ margin: 0, fontFamily: "var(--font-display), Georgia, serif", fontSize: "clamp(28px, 6vw, 42px)", fontWeight: 500, lineHeight: 1.2 }}>{title}</h1>
      <p style={{ margin: 0, maxWidth: 420, color: "rgba(255,255,255,0.6)", lineHeight: 1.6 }}>{text}</p>
      <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "center", gap: 16, marginTop: 8 }}>{children}</div>
    </section>
  );
}
