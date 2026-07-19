import { useMemo, useState } from "react";
import { formatClock, formatCompact } from "../../lib/format";
import { useSize } from "./useSize";

export interface ChartSeries {
  label: string;
  /** CSS color, e.g. "var(--color-chart-1)" */
  color: string;
  values: (number | null)[];
}

interface Props {
  /** Shared x positions (epoch ms), ascending. */
  timestamps: number[];
  series: ChartSeries[];
  /** Total height including the x-axis band. */
  height?: number;
  /** Fixed y-domain top (e.g. 100 for percentages). */
  yMax?: number;
  format?: (v: number) => string;
  /** Wash under the line — single-series charts only. */
  area?: boolean;
}

const PAD = { top: 10, right: 62, bottom: 22, left: 42 };

function niceMax(m: number): number {
  if (!(m > 0)) return 1;
  const pow = 10 ** Math.floor(Math.log10(m));
  for (const c of [1, 2, 4, 5, 10]) {
    const v = c * pow;
    if (v >= m) return v;
  }
  return 10 * pow;
}

function nearestIndex(timestamps: number[], t: number): number {
  let lo = 0;
  let hi = timestamps.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (timestamps[mid] < t) lo = mid;
    else hi = mid;
  }
  return t - timestamps[lo] <= timestamps[hi] - t ? lo : hi;
}

export function LineChart({
  timestamps,
  series,
  height = 200,
  yMax,
  format = formatCompact,
  area = false,
}: Props) {
  const [wrapRef, { width }] = useSize<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);

  const plot = useMemo(() => {
    const w = Math.max(width - PAD.left - PAD.right, 10);
    const h = height - PAD.top - PAD.bottom;
    if (timestamps.length < 2) return null;

    const t0 = timestamps[0];
    const t1 = timestamps[timestamps.length - 1];
    const span = Math.max(t1 - t0, 1);
    const dataMax = Math.max(
      0,
      ...series.flatMap((s) => s.values.filter((v): v is number => v != null)),
    );
    const top = yMax ?? niceMax(dataMax * 1.05);

    const x = (t: number) => PAD.left + ((t - t0) / span) * w;
    const y = (v: number) => PAD.top + h - (Math.min(v, top) / top) * h;

    const paths = series.map((s) => {
      let d = "";
      let pen = false;
      s.values.forEach((v, i) => {
        if (v == null) {
          pen = false;
          return;
        }
        d += `${pen ? "L" : "M"}${x(timestamps[i]).toFixed(1)},${y(v).toFixed(1)}`;
        pen = true;
      });
      return d;
    });

    // area wash for the first series only (single-series charts)
    let areaPath = "";
    if (area && series.length === 1) {
      const s = series[0];
      const pts: string[] = [];
      s.values.forEach((v, i) => {
        if (v != null) pts.push(`${x(timestamps[i]).toFixed(1)},${y(v).toFixed(1)}`);
      });
      if (pts.length >= 2) {
        const first = pts[0].split(",")[0];
        const last = pts[pts.length - 1].split(",")[0];
        const base = (PAD.top + h).toFixed(1);
        areaPath = `M${first},${base}L${pts.join("L")}L${last},${base}Z`;
      }
    }

    // endpoints: last non-null value per series
    const ends = series.map((s) => {
      for (let i = s.values.length - 1; i >= 0; i--) {
        const v = s.values[i];
        if (v != null) return { v, cx: x(timestamps[i]), cy: y(v) };
      }
      return null;
    });

    // selective end labels: drop any label within 13px of one already kept
    const kept: number[] = [];
    const showLabel = ends.map((e) => {
      if (!e) return false;
      if (kept.some((cy) => Math.abs(cy - e.cy) < 13)) return false;
      kept.push(e.cy);
      return true;
    });

    const xTicks = [t0, t0 + span / 2, t1];

    return { w, h, top, x, y, paths, areaPath, ends, showLabel, xTicks };
  }, [width, height, timestamps, series, yMax, area]);

  const baselineY = height - PAD.bottom;

  return (
    <div>
      {series.length >= 2 && (
        <div className="mb-2 flex flex-wrap items-center justify-end gap-x-4 gap-y-1">
          {series.map((s) => (
            <span key={s.label} className="flex items-center gap-1.5">
              <span
                className="inline-block h-0.5 w-3 rounded-full"
                style={{ background: s.color }}
              />
              <span className="text-[11px] text-ink-3">{s.label}</span>
            </span>
          ))}
        </div>
      )}

      <div ref={wrapRef} className="relative" style={{ height }}>
        {!plot ? (
          <div className="grid h-full place-items-center text-xs text-ink-3">
            Waiting for samples…
          </div>
        ) : (
          <>
            <svg
              width={width}
              height={height}
              className="block"
              onPointerMove={(e) => {
                const rect = e.currentTarget.getBoundingClientRect();
                const px = e.clientX - rect.left;
                const t0 = timestamps[0];
                const t1 = timestamps[timestamps.length - 1];
                const t = t0 + ((px - PAD.left) / Math.max(plot.w, 1)) * (t1 - t0);
                setHover(nearestIndex(timestamps, Math.max(t0, Math.min(t, t1))));
              }}
              onPointerLeave={() => setHover(null)}
            >
              {/* gridlines: solid hairlines, one shade off the surface */}
              {[0, 0.5, 1].map((f) => {
                const gy = PAD.top + plot.h - f * plot.h;
                return (
                  <g key={f}>
                    <line
                      x1={PAD.left}
                      x2={PAD.left + plot.w}
                      y1={gy}
                      y2={gy}
                      stroke={f === 0 ? "var(--color-axis)" : "var(--color-grid)"}
                      strokeWidth={1}
                    />
                    <text
                      x={PAD.left - 8}
                      y={gy + 3}
                      textAnchor="end"
                      fontSize={10}
                      fill="var(--color-ink-3)"
                      style={{ fontVariantNumeric: "tabular-nums" }}
                    >
                      {format(f * plot.top)}
                    </text>
                  </g>
                );
              })}

              {/* x-axis time labels */}
              {plot.xTicks.map((t, i) => (
                <text
                  key={i}
                  x={plot.x(t)}
                  y={baselineY + 14}
                  textAnchor={i === 0 ? "start" : i === 2 ? "end" : "middle"}
                  fontSize={10}
                  fill="var(--color-ink-3)"
                  style={{ fontVariantNumeric: "tabular-nums" }}
                >
                  {formatClock(t)}
                </text>
              ))}

              {/* area wash — series hue at 10% */}
              {plot.areaPath && (
                <path d={plot.areaPath} fill={series[0].color} opacity={0.1} />
              )}

              {/* lines: 2px, round join/cap */}
              {plot.paths.map((d, i) => (
                <path
                  key={series[i].label}
                  d={d}
                  fill="none"
                  stroke={series[i].color}
                  strokeWidth={2}
                  strokeLinejoin="round"
                  strokeLinecap="round"
                />
              ))}

              {/* crosshair + per-series dots at the hovered x */}
              {hover != null && (
                <g>
                  <line
                    x1={plot.x(timestamps[hover])}
                    x2={plot.x(timestamps[hover])}
                    y1={PAD.top}
                    y2={baselineY}
                    stroke="var(--color-axis)"
                    strokeWidth={1}
                  />
                  {series.map((s) => {
                    const v = s.values[hover];
                    if (v == null) return null;
                    return (
                      <circle
                        key={s.label}
                        cx={plot.x(timestamps[hover])}
                        cy={plot.y(v)}
                        r={3.5}
                        fill={s.color}
                        stroke="var(--color-surface)"
                        strokeWidth={2}
                      />
                    );
                  })}
                </g>
              )}

              {/* endpoint markers (2px surface ring) + selective end labels */}
              {plot.ends.map((e, i) =>
                e ? (
                  <g key={series[i].label}>
                    <circle
                      cx={e.cx}
                      cy={e.cy}
                      r={4}
                      fill={series[i].color}
                      stroke="var(--color-surface)"
                      strokeWidth={2}
                    />
                    {plot.showLabel[i] && (
                      <text
                        x={PAD.left + plot.w + 8}
                        y={e.cy + 3.5}
                        fontSize={11}
                        fontWeight={600}
                        fill="var(--color-ink-2)"
                        style={{ fontVariantNumeric: "tabular-nums" }}
                      >
                        {format(e.v)}
                      </text>
                    )}
                  </g>
                ) : null,
              )}
            </svg>

            {/* tooltip: every series at the hovered x; values lead */}
            {hover != null && (
              <div
                className="pointer-events-none absolute top-2 z-10 min-w-28 rounded-control border border-border bg-raised px-2.5 py-2"
                style={
                  plot.x(timestamps[hover]) > width - 170
                    ? { right: width - plot.x(timestamps[hover]) + 12 }
                    : { left: plot.x(timestamps[hover]) + 12 }
                }
              >
                <div
                  className="mb-1 text-[10px] text-ink-3"
                  style={{ fontVariantNumeric: "tabular-nums" }}
                >
                  {formatClock(timestamps[hover])}
                </div>
                {series.map((s) => {
                  const v = s.values[hover];
                  return (
                    <div
                      key={s.label}
                      className="flex items-center gap-1.5 py-0.5"
                    >
                      <span
                        className="inline-block h-0.5 w-3 shrink-0 rounded-full"
                        style={{ background: s.color }}
                      />
                      <span
                        className="text-xs font-semibold text-ink"
                        style={{ fontVariantNumeric: "tabular-nums" }}
                      >
                        {v == null ? "—" : format(v)}
                      </span>
                      <span className="text-[11px] text-ink-3">{s.label}</span>
                    </div>
                  );
                })}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
