import type { ReactNode } from "react";

type Tone = "neutral" | "accent" | "good" | "warning" | "critical";

const tones: Record<Tone, string> = {
  neutral: "border-border bg-raised text-ink-2",
  accent: "border-accent/30 bg-accent/10 text-accent",
  good: "border-good/30 bg-good/10 text-good",
  warning: "border-warning/30 bg-warning/10 text-warning",
  critical: "border-critical/30 bg-critical/10 text-critical",
};

export function Badge({
  tone = "neutral",
  children,
}: {
  tone?: Tone;
  children: ReactNode;
}) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[11px] font-medium ${tones[tone]}`}
    >
      {children}
    </span>
  );
}

type DotState = "good" | "warning" | "critical" | "idle" | "connecting";

const dotColor: Record<DotState, string> = {
  good: "bg-good",
  warning: "bg-warning",
  critical: "bg-critical",
  idle: "bg-ink-3",
  connecting: "bg-warning animate-pulse",
};

export function StatusDot({ state }: { state: DotState }) {
  return (
    <span
      className={`inline-block h-2 w-2 shrink-0 rounded-full ${dotColor[state]}`}
    />
  );
}
