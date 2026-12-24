"use client";

import { useEffect, useState } from "react";

interface ScreenshotRow {
  id: string;
  laptopId: string;
  trigger: string;
  capturedAt: string;
  isPayment: boolean;
  ocrTextMasked: string | null;
  laptop: { name: string; agentLabel: string };
}

export default function ScreenshotsPage() {
  const [shots, setShots] = useState<ScreenshotRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const params = new URLSearchParams(window.location.search);
    const qs = new URLSearchParams();
    if (params.get("laptopId")) qs.set("laptopId", params.get("laptopId")!);
    if (params.get("around")) qs.set("around", params.get("around")!);

    fetch(`/api/screenshots?${qs.toString()}`)
      .then((r) => (r.ok ? r.json() : { screenshots: [] }))
      .then((d) => {
        if (active) {
          setShots(d.screenshots ?? []);
          setLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, []);

  async function openScreenshot(id: string) {
    const res = await fetch(`/api/screenshots/${id}/view-url`);
    if (res.ok) {
      const d = await res.json();
      setPreviewUrl(d.url);
    }
  }

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-semibold tracking-tight">Screenshots</h1>
        <p className="text-xs text-slate-400">
          Masked evidence screenshots (5-minute signed links, every view is audit-logged)
        </p>
      </div>

      {previewUrl && (
        <div className="fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-4">
          <div className="max-w-4xl w-full bg-[#0d131c] border border-[#1f2b3b] rounded-xl p-3 space-y-2">
            <div className="flex justify-between items-center text-xs text-slate-400">
              <span>Masked Evidence Screenshot (signed link expires in 5 min)</span>
              <button
                onClick={() => setPreviewUrl(null)}
                className="px-2.5 py-1 rounded bg-[#141d29] text-slate-200 cursor-pointer"
              >
                Close
              </button>
            </div>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={previewUrl} alt="Evidence screenshot" className="w-full rounded-lg" />
          </div>
        </div>
      )}

      {loading ? (
        <div className="text-xs text-slate-400 py-8 text-center">Loading screenshots...</div>
      ) : shots.length === 0 ? (
        <div className="rounded-xl border border-[#1f2b3b] bg-[#0d131c] p-8 text-center text-xs text-slate-400">
          No processed screenshots yet.
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {shots.map((s) => (
            <div
              key={s.id}
              className={`rounded-xl border bg-[#0d131c] p-4 space-y-2 ${
                s.isPayment ? "border-amber-500/40" : "border-[#1f2b3b]"
              }`}
            >
              <div className="flex items-center justify-between text-xs">
                <span className="font-mono px-2 py-0.5 rounded bg-[#141d29] text-emerald-300">
                  {s.trigger}
                </span>
                <span className="text-slate-400">{new Date(s.capturedAt).toLocaleString()}</span>
              </div>
              <div className="text-sm font-medium">
                {s.laptop.name} <span className="text-xs text-slate-400">({s.laptop.agentLabel})</span>
              </div>
              {s.ocrTextMasked && (
                <p className="text-[11px] text-slate-400 line-clamp-2 font-mono">{s.ocrTextMasked}</p>
              )}
              <button
                onClick={() => openScreenshot(s.id)}
                className="w-full rounded-lg border border-emerald-500/30 bg-emerald-500/10 hover:bg-emerald-500/20 py-1.5 text-xs text-emerald-300 cursor-pointer"
              >
                View Masked Screenshot
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
