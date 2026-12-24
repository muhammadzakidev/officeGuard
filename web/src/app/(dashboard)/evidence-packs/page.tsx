"use client";

import { useEffect, useState } from "react";
import { FiDownload } from "react-icons/fi";

interface PackRow {
  id: string;
  alertId: string | null;
  createdAt: string;
  laptop: { name: string; agentLabel: string } | null;
  alert: { message: string; severity: string } | null;
}

export default function EvidencePacksPage() {
  const [packs, setPacks] = useState<PackRow[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    fetch("/api/evidence-packs")
      .then((r) => (r.ok ? r.json() : { packs: [] }))
      .then((d) => {
        if (active) {
          setPacks(d.packs ?? []);
          setLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, []);

  async function downloadPack(id: string) {
    const res = await fetch(`/api/evidence-packs/${id}/download`);
    if (res.ok) {
      const d = await res.json();
      window.open(d.url, "_blank", "noopener,noreferrer");
    }
  }

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-semibold tracking-tight">Evidence Packs</h1>
        <p className="text-xs text-slate-400">One-click PDF incident bundles (every download is audit-logged)</p>
      </div>

      <div className="rounded-xl border border-[#1f2b3b] bg-[#0d131c] overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-[#1f2b3b] text-slate-400">
            <tr>
              <th className="px-4 py-3 font-medium">Created</th>
              <th className="px-4 py-3 font-medium">Laptop</th>
              <th className="px-4 py-3 font-medium">Alert Summary</th>
              <th className="px-4 py-3 font-medium text-right">PDF</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#1f2b3b]">
            {loading ? (
              <tr>
                <td colSpan={4} className="px-4 py-6 text-center text-slate-400">
                  Loading...
                </td>
              </tr>
            ) : packs.length === 0 ? (
              <tr>
                <td colSpan={4} className="px-4 py-6 text-center text-slate-400">
                  No Evidence Packs generated yet. Generate one from any alert.
                </td>
              </tr>
            ) : (
              packs.map((p) => (
                <tr key={p.id} className="hover:bg-[#141d29]">
                  <td className="px-4 py-3 text-slate-400">{new Date(p.createdAt).toLocaleString()}</td>
                  <td className="px-4 py-3 font-medium">
                    {p.laptop?.name ?? "Unknown"} {p.laptop?.agentLabel ? `(${p.laptop.agentLabel})` : ""}
                  </td>
                  <td className="px-4 py-3 text-slate-300">{p.alert?.message ?? "—"}</td>
                  <td className="px-4 py-3 text-right">
                    <button
                      onClick={() => downloadPack(p.id)}
                      className="inline-flex items-center gap-1.5 px-3 py-1 rounded border border-emerald-500/30 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/20 cursor-pointer"
                    >
                      <FiDownload className="h-3.5 w-3.5" />
                      Download PDF
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
