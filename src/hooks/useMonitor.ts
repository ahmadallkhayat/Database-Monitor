import { useCallback, useEffect, useRef, useState } from "react";
import type {
  ConnectionConfig,
  MetricsSample,
  MonitorStatus,
} from "../lib/types";
import {
  onSample,
  onStatus,
  startMonitoring,
  stopMonitoring,
} from "../lib/ipc";

/** Ring-buffer cap: 20 min of samples at 1 s intervals. */
const MAX_SAMPLES = 1200;

export interface Monitor {
  status: MonitorStatus;
  samples: MetricsSample[];
  /** The connection currently being monitored (or last monitored). */
  active: ConnectionConfig | null;
  intervalMs: number;
  start: (config: ConnectionConfig, intervalMs?: number) => Promise<void>;
  stop: () => Promise<void>;
  setIntervalMs: (ms: number) => void;
}

export function useMonitor(): Monitor {
  const [status, setStatus] = useState<MonitorStatus>({ state: "idle" });
  const [samples, setSamples] = useState<MetricsSample[]>([]);
  const [active, setActive] = useState<ConnectionConfig | null>(null);
  const [intervalMs, setIntervalState] = useState(1000);
  const activeRef = useRef<ConnectionConfig | null>(null);

  useEffect(() => {
    const unlisteners: Array<() => void> = [];
    onSample((s) => {
      setSamples((prev) => {
        const next = [...prev, s];
        return next.length > MAX_SAMPLES ? next.slice(-MAX_SAMPLES) : next;
      });
    }).then((un) => unlisteners.push(un));
    onStatus((st) => {
      setStatus((prev) => ({
        ...st,
        // keep the version once learned, status events after "running" omit it
        serverVersion: st.serverVersion ?? prev.serverVersion,
      }));
    }).then((un) => unlisteners.push(un));
    return () => unlisteners.forEach((un) => un());
  }, []);

  const start = useCallback(
    async (config: ConnectionConfig, ms?: number) => {
      const interval = ms ?? intervalMs;
      setSamples([]);
      setActive(config);
      activeRef.current = config;
      setStatus({ state: "connecting" });
      try {
        await startMonitoring(config, interval);
      } catch (e) {
        setStatus({ state: "error", message: String(e) });
      }
    },
    [intervalMs],
  );

  const stop = useCallback(async () => {
    try {
      await stopMonitoring();
    } catch {
      // already stopped
    }
  }, []);

  const setIntervalMs = useCallback(
    (ms: number) => {
      setIntervalState(ms);
      // restart the sampler with the new cadence if a session is live
      if (activeRef.current) {
        void startMonitoring(activeRef.current, ms).catch(() => {});
      }
    },
    [],
  );

  return { status, samples, active, intervalMs, start, stop, setIntervalMs };
}
