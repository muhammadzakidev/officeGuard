"use client";

import { useCallback, useEffect, useState } from "react";
import { FiAlertTriangle, FiCheckCircle } from "react-icons/fi";

interface AlertItem {
  id: string;
  laptopId: string | null;
  type: string;
  severity: "INFO" | "WARNING" | "RED";
  message: string;
  confidence: number | null;
  seenAt: string | null;
  resolvedOk: boolean;
  createdAt: string;
  laptop: { name: string; agentLabel: string } | null;
}

export default function AlertsPage() {
  const [alerts, setAlerts] = useState<AlertItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [severityFilter, setSeverityFilter] = useState<string>("");

  const load = useCallback(async () => {
    const params = new URLSearchParams();
    if (severityFilter) params.set("severity", severityFilter);
    const res = await fetch(`/api/alerts?${params.toString()}`);
    if (res.ok) {
      const data = await res.json();
      setAlerts(data.alerts ?? []);
    }
    setLoading(false);
  }, [severityFilter]);

  useEffect(() => {
    let active = true;
    const params = new URLSearchParams();
    if (severityFilter) params.set("severity", severityFilter);
    fetch(`/api/alerts?${params.toString()}`)
      .then((r) => (r.ok ? r.json() : { alerts: [] }))
      .then((data) => {
        if (active) {
          setAlerts(data.alerts ?? []);
          setLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, [severityFilter]);

  async function markResolved(id: string) {
    const res = await fetch(`/api/alerts/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ markSeen: true, resolvedOk: true }),
    });
    if (res.ok) void load();
  }

  async function buildEvidencePack(alertId: string) {
    const res = await fetch("/api/evidence-packs", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ alertId }),
    });
    if (res.ok) {
      const d = await res.json();
      const dl = await fetch(`/api/evidence-packs/${d.id}/download`);
      if (dl.ok) {
        const dlData = await dl.json();
        window.open(dlData.url, "_blank", "noopener,noreferrer");
      }
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">Alerts</h1>
          <p className="text-xs text-slate-400">Mobile-ready incident feed</p>
        </div>
        <select
          value={severityFilter}
          onChange={(e) => setSeverityFilter(e.target.value)}
          className="rounded-lg border border-[#1f2b3b] bg-[#0d131c] px-3 py-1.5 text-xs text-slate-200"
        >
          <option value="">All severities</option>
          <option value="RED">RED only</option>
          <option value="WARNING">WARNING only</option>
        </select>
      </div>

      {loading ? (
        <div className="text-xs text-slate-400 py-8 text-center">Loading alerts...</div>
      ) : alerts.length === 0 ? (
        <div className="rounded-xl border border-[#1f2b3b] bg-[#0d131c] p-8 text-center text-xs text-slate-400">
          No alerts matching filter.
        </div>
      ) : (
        <div className="space-y-3">
          {alerts.map((a) => (
            <div
              key={a.id}
              className={`rounded-xl border p-4 bg-[#0d131c] ${
                a.severity === "RED" && !a.resolvedOk
                  ? "border-red-500/40"
                  : "border-[#1f2b3b]"
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span
                    className={`inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded ${
                      a.severity === "RED"
                        ? "bg-red-500/15 text-red-400"
                        : "bg-amber-500/15 text-amber-400"
                    }`}
                  >
                    <FiAlertTriangle className="h-3 w-3" />
                    {a.severity}
                  </span>
                  <span className="text-xs font-mono text-slate-400">{a.type}</span>
                </div>
                <span className="text-xs text-slate-500">
                  {new Date(a.createdAt).toLocaleString()}
                </span>
              </div>

              <p className="text-sm font-medium mt-2">{a.message}</p>
              <div className="mt-2 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-400">
                <div>
                  Laptop: <span className="text-slate-200">{a.laptop?.name ?? "Unknown"}</span>
                  {a.laptop?.agentLabel ? ` • ${a.laptop.agentLabel}` : ""}
                  {a.confidence !== null ? ` • Confidence ${Math.round(a.confidence * 100)}%` : ""}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {a.laptopId && (
                    <a
                      href={`/screenshots?laptopId=${a.laptopId}&around=${encodeURIComponent(a.createdAt)}`}
                      className="px-2.5 py-1.5 rounded-lg border border-[#1f2b3b] hover:bg-[#141d29] text-slate-200"
                    >
                      Replay Screenshots
                    </a>
                  )}
                  <button
                    onClick={() => buildEvidencePack(a.id)}
                    className="px-2.5 py-1.5 rounded-lg border border-[#1f2b3b] hover:bg-[#141d29] text-slate-200 cursor-pointer"
                  >
                    Evidence Pack PDF
                  </button>
                  {a.resolvedOk ? (
                    <span className="inline-flex items-center gap-1 text-emerald-400">
                      <FiCheckCircle className="h-3.5 w-3.5" /> Marked OK
                    </span>
                  ) : (
                    <button
                      onClick={() => markResolved(a.id)}
                      className="px-3 py-1.5 rounded-lg bg-emerald-600/20 hover:bg-emerald-600/30 text-emerald-300 border border-emerald-500/30 cursor-pointer"
                    >
                      Ye theek hai (Mark OK)
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
