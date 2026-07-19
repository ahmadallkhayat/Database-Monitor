import { useMemo, useState } from "react";
import { Activity, CircleAlert, Square, TriangleAlert } from "lucide-react";
import type { Monitor } from "../../hooks/useMonitor";
import type { MetricsSample } from "../../lib/types";
import { ENGINE_LABEL } from "../../lib/types";
import {
  formatBytes,
  formatCompact,
  formatDuration,
  formatMs,
  formatPercent,
} from "../../lib/format";
import { Badge, StatusDot } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { Card } from "../../components/ui/Card";
import { EmptyState } from "../../components/ui/EmptyState";
import { Segmented } from "../../components/ui/controls";
import { LineChart } from "../../components/charts/LineChart";
import { StatTile } from "../../components/charts/StatTile";
import { SessionsTable } from "./SessionsTable";

const WINDOWS = [
  { value: "60", label: "1m" },
  { value: "300", label: "5m" },
  { value: "900", label: "15m" },
];

const INTERVALS = [
  { value: "1000", label: "1s" },
  { value: "2000", label: "2s" },
  { value: "5000", label: "5s" },
];

const STATE_LABEL: Record<string, string> = {
  idle: "Idle",
  connecting: "Connecting",
  running: "Live",
  error: "Error",
  stopped: "Stopped",
};

function pick(slice: MetricsSample[], f: (s: MetricsSample) => number | null) {
  return slice.map(f);
}

export function DashboardView({ monitor }: { monitor: Monitor }) {
  const [windowS, setWindowS] = useState("300");
  const { samples, status, active } = monitor;

  const latest: MetricsSample | undefined = samples[samples.length - 1];

  const slice = useMemo(() => {
    if (samples.length === 0) return samples;
    const cut = samples[samples.length - 1].tsMs - Number(windowS) * 1000;
    return samples.filter((s) => s.tsMs >= cut);
  }, [samples, windowS]);

  const timestamps = useMemo(() => slice.map((s) => s.tsMs), [slice]);

  if (!active) {
    return (
      <div className="h-full p-5">
        <EmptyState
          icon={<Activity size={18} />}
          title="No monitoring session"
          body="Pick a connection and press Connect to start streaming live metrics."
        />
      </div>
    );
  }

  const isPg = active.engine === "postgres";
  const dot =
    status.state === "running"
      ? ("good" as const)
      : status.state === "connecting"
        ? ("connecting" as const)
        : status.state === "error"
          ? ("critical" as const)
          : ("idle" as const);

  const meta: string[] = [];
  if (status.serverVersion) meta.push(status.serverVersion);
  if (latest) {
    meta.push(`up ${formatDuration(latest.uptimeS)}`);
    meta.push(formatBytes(latest.dbSizeBytes));
    meta.push(`RTT ${formatMs(latest.latencyMs)}`);
  }

  return (
    <div className="h-full overflow-y-auto">
      <div className="flex flex-col gap-4 p-5">
        {/* Header */}
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <div className="flex items-center gap-2.5">
              <h1 className="truncate text-base font-semibold text-ink">
                {active.name}
              </h1>
              <Badge>{ENGINE_LABEL[active.engine]}</Badge>
              <span className="flex items-center gap-1.5 text-xs text-ink-3">
                <StatusDot state={dot} />
                {STATE_LABEL[status.state]}
              </span>
            </div>
            {meta.length > 0 && (
              <div
                className="mt-1 truncate text-[11px] text-ink-3"
                style={{ fontVariantNumeric: "tabular-nums" }}
              >
                {meta.join(" · ")}
              </div>
            )}
          </div>
          <Button
            variant="danger"
            size="sm"
            icon={<Square size={12} />}
            onClick={() => void monitor.stop()}
            disabled={status.state === "stopped" || status.state === "error"}
          >
            Stop
          </Button>
        </div>

        {status.state === "error" && status.message && (
          <div className="flex items-start gap-2 rounded-card border border-critical/40 bg-critical/10 px-4 py-3 text-xs text-critical">
            <CircleAlert size={14} className="mt-px shrink-0" />
            <span className="break-all">{status.message}</span>
          </div>
        )}

        {/* Filter row — scopes every chart and tile below it */}
        <div className="flex items-center gap-5">
          <div className="flex items-center gap-2">
            <span className="text-xs text-ink-3">Window</span>
            <Segmented
              size="sm"
              value={windowS}
              options={WINDOWS}
              onChange={setWindowS}
            />
          </div>
          <div className="flex items-center gap-2">
            <span className="text-xs text-ink-3">Sample every</span>
            <Segmented
              size="sm"
              value={String(monitor.intervalMs)}
              options={INTERVALS}
              onChange={(v) => monitor.setIntervalMs(Number(v))}
            />
          </div>
        </div>

        {/* Stat tiles */}
        <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
          <StatTile
            label={isPg ? "Transactions per second" : "Queries per second"}
            value={latest ? formatCompact(latest.queriesPerS) : "—"}
            spark={pick(slice, (s) => s.queriesPerS) as number[]}
          />
          <StatTile
            label="Active connections"
            value={latest ? String(latest.connectionsActive) : "—"}
            sub={
              latest && latest.maxConnections > 0
                ? `of ${latest.maxConnections} max · ${latest.connectionsTotal} total`
                : undefined
            }
          />
          <StatTile
            label="Cache hit ratio"
            value={latest ? formatPercent(latest.cacheHitRatio) : "—"}
            sub="buffer cache"
          />
          <StatTile
            label="Locks waiting"
            value={latest ? String(latest.locksWaiting) : "—"}
            sub={
              latest && latest.locksWaiting > 0 ? (
                <span className="flex items-center gap-1 text-warning">
                  <TriangleAlert size={11} />
                  lock contention
                </span>
              ) : (
                "no contention"
              )
            }
          />
        </div>

        {/* Charts */}
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
          <Card title="Throughput">
            <LineChart
              timestamps={timestamps}
              series={[
                {
                  label: isPg ? "Transactions/s" : "Queries/s",
                  color: "var(--color-chart-1)",
                  values: pick(slice, (s) => s.queriesPerS),
                },
                {
                  label: isPg ? "Commits/s" : "Transactions/s",
                  color: "var(--color-chart-2)",
                  values: pick(slice, (s) => s.txPerS),
                },
              ]}
            />
          </Card>
          <Card title="Connections">
            <LineChart
              timestamps={timestamps}
              series={[
                {
                  label: "Active",
                  color: "var(--color-chart-1)",
                  values: pick(slice, (s) => s.connectionsActive),
                },
                {
                  label: "Idle",
                  color: "var(--color-chart-2)",
                  values: pick(slice, (s) => s.connectionsIdle),
                },
              ]}
            />
          </Card>
          <Card title="Row activity">
            <LineChart
              timestamps={timestamps}
              series={[
                {
                  label: "Rows read/s",
                  color: "var(--color-chart-1)",
                  values: pick(slice, (s) => s.rowsReadPerS),
                },
                {
                  label: "Rows written/s",
                  color: "var(--color-chart-2)",
                  values: pick(slice, (s) => s.rowsWrittenPerS),
                },
              ]}
            />
          </Card>
          <Card title="Cache hit ratio">
            <LineChart
              timestamps={timestamps}
              yMax={100}
              area
              format={(v) => `${Math.round(v)}%`}
              series={[
                {
                  label: "Cache hit %",
                  color: "var(--color-chart-1)",
                  values: pick(slice, (s) =>
                    s.cacheHitRatio == null ? null : s.cacheHitRatio * 100,
                  ),
                },
              ]}
            />
          </Card>
        </div>

        <SessionsTable sessions={latest?.sessions ?? []} />
      </div>
    </div>
  );
}
