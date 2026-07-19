import type { ReactNode } from "react";

/** Flat panel — hairline ring, no shadow, no gradient. */
export function Card({
  title,
  right,
  children,
  className = "",
  bodyClassName = "",
}: {
  title?: string;
  right?: ReactNode;
  children: ReactNode;
  className?: string;
  bodyClassName?: string;
}) {
  return (
    <section
      className={`rounded-card border border-border bg-surface ${className}`}
    >
      {(title || right) && (
        <header className="flex h-11 items-center justify-between gap-3 border-b border-border px-4">
          {title && (
            <h2 className="text-[13px] font-semibold text-ink">{title}</h2>
          )}
          {right}
        </header>
      )}
      <div className={`p-4 ${bodyClassName}`}>{children}</div>
    </section>
  );
}
