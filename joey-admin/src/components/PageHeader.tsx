import type { ReactNode } from "react";

interface PageHeaderProps {
  /** Small label above the title, e.g. "The wardrobe". */
  eyebrow?: string;
  title: ReactNode;
  description?: ReactNode;
  /** Right-hand side: a count, tabs or the page's main button. */
  aside?: ReactNode;
  className?: string;
}

/** One heading style for every admin page, so titles, labels and spacing line up. */
export default function PageHeader({ eyebrow, title, description, aside, className = "" }: PageHeaderProps) {
  return (
    <header className={`flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between ${className}`}>
      <div className="min-w-0">
        {eyebrow ? (
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-zinc-500">{eyebrow}</p>
        ) : null}
        <h1 className="mt-1 text-[28px] font-semibold leading-tight tracking-tight text-zinc-900 sm:text-[32px]">
          {title}
        </h1>
        {description ? <p className="mt-1.5 max-w-2xl text-sm text-zinc-500">{description}</p> : null}
      </div>
      {aside ? <div className="flex shrink-0 flex-wrap items-center gap-3">{aside}</div> : null}
    </header>
  );
}
