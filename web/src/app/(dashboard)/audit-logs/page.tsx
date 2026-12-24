"use client";

import { useEffect, useState } from "react";

interface AuditItem {
  id: string;
  action: string;
  targetType: string | null;
  targetId: string | null;
  ip: string | null;
  createdAt: string;
  actor: { email: string; role: string } | null;
}

export default function AuditLogsPage() {
  const [logs, setLogs] = useState<AuditItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/audit-logs")
      .then((r) => (r.ok ? r.json() : { logs: [] }))
      .then((d) => setLogs(d.logs ?? []))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-semibold tracking-tight">Audit Log</h1>
        <p className="text-xs text-slate-400">Immutable record of admin &amp; system actions</p>
      </div>

      <div className="rounded-xl border border-[#1f2b3b] bg-[#0d131c] overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-[#1f2b3b] text-slate-400">
            <tr>
              <th className="px-4 py-3 font-medium">Time</th>
              <th className="px-4 py-3 font-medium">Action</th>
              <th className="px-4 py-3 font-medium">Actor</th>
              <th className="px-4 py-3 font-medium">Target</th>
              <th className="px-4 py-3 font-medium">IP</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#1f2b3b]">
            {loading ? (
              <tr>
                <td colSpan={5} className="px-4 py-6 text-center text-slate-400">
                  Loading...
                </td>
              </tr>
            ) : logs.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-4 py-6 text-center text-slate-400">
                  No audit events yet.
                </td>
              </tr>
            ) : (
              logs.map((l) => (
                <tr key={l.id} className="hover:bg-[#141d29]">
                  <td className="px-4 py-2.5 text-slate-400">
                    {new Date(l.createdAt).toLocaleString()}
                  </td>
                  <td className="px-4 py-2.5 font-mono text-emerald-300">{l.action}</td>
                  <td className="px-4 py-2.5 text-slate-300">{l.actor?.email ?? "System / Agent"}</td>
                  <td className="px-4 py-2.5 font-mono text-slate-400">
                    {l.targetType ? `${l.targetType}:${l.targetId?.slice(0, 8) ?? ""}` : "—"}
                  </td>
                  <td className="px-4 py-2.5 font-mono text-slate-500">{l.ip ?? "—"}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
