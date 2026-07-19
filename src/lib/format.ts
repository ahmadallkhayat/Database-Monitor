/** Number / time formatters shared by tiles, charts and tables. */

/** 1284 → "1.3K", 0.42 → "0.4", 12 → "12" */
export function formatCompact(v: number): string {
  if (!Number.isFinite(v)) return "—";
  const abs = Math.abs(v);
  if (abs >= 1_000_000_000) return trim(v / 1_000_000_000) + "B";
  if (abs >= 1_000_000) return trim(v / 1_000_000) + "M";
  if (abs >= 1_000) return trim(v / 1_000) + "K";
  if (abs >= 100) return Math.round(v).toString();
  if (abs >= 10) return trim(v);
  return v === 0 ? "0" : trim(v);
}

function trim(v: number): string {
  const s = v.toFixed(1);
  return s.endsWith(".0") ? s.slice(0, -2) : s;
}

export function formatBytes(v: number): string {
  if (!Number.isFinite(v) || v < 0) return "—";
  const units = ["B", "KB", "MB", "GB", "TB"];
  let i = 0;
  let n = v;
  while (n >= 1024 && i < units.length - 1) {
    n /= 1024;
    i++;
  }
  return `${i === 0 ? n : trim(n)} ${units[i]}`;
}

/** seconds → "3d 4h", "2h 12m", "42s" */
export function formatDuration(s: number): string {
  if (!Number.isFinite(s) || s < 0) return "—";
  const d = Math.floor(s / 86_400);
  const h = Math.floor((s % 86_400) / 3_600);
  const m = Math.floor((s % 3_600) / 60);
  const sec = Math.floor(s % 60);
  if (d > 0) return `${d}d ${h}h`;
  if (h > 0) return `${h}h ${m}m`;
  if (m > 0) return `${m}m ${sec}s`;
  return `${sec}s`;
}

export function formatMs(v: number): string {
  if (!Number.isFinite(v)) return "—";
  if (v >= 1000) return `${trim(v / 1000)} s`;
  if (v >= 10) return `${Math.round(v)} ms`;
  return `${v.toFixed(1)} ms`;
}

/** 0..1 → "98.2%" */
export function formatPercent(v: number | null): string {
  if (v == null || !Number.isFinite(v)) return "—";
  return `${(v * 100).toFixed(1)}%`;
}

/** epoch ms → "14:03:27" */
export function formatClock(tsMs: number): string {
  const d = new Date(tsMs);
  const p = (n: number) => n.toString().padStart(2, "0");
  return `${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
}
