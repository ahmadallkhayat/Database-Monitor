/** Stat-tile trend: de-emphasized line, current value in accent. */
export function Sparkline({
  values,
  width = 88,
  height = 28,
}: {
  values: number[];
  width?: number;
  height?: number;
}) {
  if (values.length < 2) return null;

  const max = Math.max(...values);
  const min = Math.min(...values, 0);
  const span = Math.max(max - min, 1e-9);
  const px = 3;
  const step = (width - px * 2) / (values.length - 1);
  const y = (v: number) =>
    height - px - ((v - min) / span) * (height - px * 2);

  const d = values
    .map((v, i) => `${i === 0 ? "M" : "L"}${(px + i * step).toFixed(1)},${y(v).toFixed(1)}`)
    .join("");

  const lastX = px + (values.length - 1) * step;
  const lastY = y(values[values.length - 1]);

  return (
    <svg width={width} height={height} className="block" aria-hidden>
      <path
        d={d}
        fill="none"
        stroke="var(--color-ink-3)"
        strokeWidth={1.5}
        strokeLinejoin="round"
        strokeLinecap="round"
        opacity={0.8}
      />
      <circle
        cx={lastX}
        cy={lastY}
        r={2.5}
        fill="var(--color-accent)"
        stroke="var(--color-surface)"
        strokeWidth={2}
      />
    </svg>
  );
}
