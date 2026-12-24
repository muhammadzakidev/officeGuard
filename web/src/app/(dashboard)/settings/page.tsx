"use client";

import { useEffect, useState } from "react";

export default function SettingsPage() {
  const [mode, setMode] = useState<"SILENT" | "PREVENTION">("SILENT");
  const [intervalSec, setIntervalSec] = useState(60);
  const [retentionDays, setRetentionDays] = useState(30);
  const [alertEmails, setAlertEmails] = useState("");
  const [triggerApps, setTriggerApps] = useState("");
  const [paymentDomains, setPaymentDomains] = useState("");
  const [saved, setSaved] = useState("");

  useEffect(() => {
    fetch("/api/settings")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!d) return;
        setMode(d.mode ?? "SILENT");
        setIntervalSec(d.screenshotIntervalSec ?? 60);
        setRetentionDays(d.retentionDays ?? 30);
        setAlertEmails((d.alertEmails ?? []).join(", "));
        setTriggerApps((d.triggerApps ?? []).join(", "));
        setPaymentDomains((d.paymentDomains ?? []).join(", "));
      });
  }, []);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setSaved("");
    const splitCsv = (s: string) =>
      s
        .split(",")
        .map((x) => x.trim())
        .filter(Boolean);

    const res = await fetch("/api/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        mode,
        screenshotIntervalSec: Number(intervalSec),
        retentionDays: Number(retentionDays),
        alertEmails: splitCsv(alertEmails),
        triggerApps: splitCsv(triggerApps),
        paymentDomains: splitCsv(paymentDomains),
      }),
    });
    setSaved(res.ok ? "Settings saved." : "Failed to save settings.");
  }

  return (
    <div className="space-y-4 max-w-2xl">
      <div>
        <h1 className="text-xl font-semibold tracking-tight">Settings</h1>
        <p className="text-xs text-slate-400">Monitoring mode, triggers, retention &amp; alert email recipients</p>
      </div>

      <form onSubmit={save} className="rounded-xl border border-[#1f2b3b] bg-[#0d131c] p-5 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="block text-xs text-slate-300 mb-1">Mode</label>
            <select
              value={mode}
              onChange={(e) => setMode(e.target.value as "SILENT" | "PREVENTION")}
              className="w-full rounded-lg border border-[#1f2b3b] bg-[#070b10] px-3 py-2 text-xs"
            >
              <option value="SILENT">Silent</option>
              <option value="PREVENTION">Prevention</option>
            </select>
          </div>
          <div>
            <label className="block text-xs text-slate-300 mb-1">Screenshot Interval (sec)</label>
            <input
              type="number"
              min={15}
              max={600}
              value={intervalSec}
              onChange={(e) => setIntervalSec(Number(e.target.value))}
              className="w-full rounded-lg border border-[#1f2b3b] bg-[#070b10] px-3 py-2 text-xs"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-300 mb-1">Retention (days)</label>
            <input
              type="number"
              min={7}
              max={90}
              value={retentionDays}
              onChange={(e) => setRetentionDays(Number(e.target.value))}
              className="w-full rounded-lg border border-[#1f2b3b] bg-[#070b10] px-3 py-2 text-xs"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs text-slate-300 mb-1">Alert Email Addresses (comma-separated)</label>
          <input
            value={alertEmails}
            onChange={(e) => setAlertEmails(e.target.value)}
            placeholder="owner@company.com, manager@company.com"
            className="w-full rounded-lg border border-[#1f2b3b] bg-[#070b10] px-3 py-2 text-xs"
          />
        </div>

        <div>
          <label className="block text-xs text-slate-300 mb-1">Trigger Apps (comma-separated)</label>
          <input
            value={triggerApps}
            onChange={(e) => setTriggerApps(e.target.value)}
            className="w-full rounded-lg border border-[#1f2b3b] bg-[#070b10] px-3 py-2 text-xs font-mono"
          />
        </div>

        <div>
          <label className="block text-xs text-slate-300 mb-1">Payment Domains (comma-separated)</label>
          <textarea
            rows={3}
            value={paymentDomains}
            onChange={(e) => setPaymentDomains(e.target.value)}
            className="w-full rounded-lg border border-[#1f2b3b] bg-[#070b10] px-3 py-2 text-xs font-mono"
          />
        </div>

        <div className="flex items-center gap-3">
          <button
            type="submit"
            className="rounded-lg bg-emerald-600 hover:bg-emerald-500 px-4 py-2 text-xs font-medium text-white cursor-pointer"
          >
            Save Settings
          </button>
          {saved && <span className="text-xs text-emerald-400">{saved}</span>}
        </div>
      </form>
    </div>
  );
}
