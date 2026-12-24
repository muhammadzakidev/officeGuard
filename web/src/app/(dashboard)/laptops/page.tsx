"use client";

import { useCallback, useEffect, useState } from "react";
import { FiEye, FiPlus, FiSlash } from "react-icons/fi";

interface LaptopItem {
  id: string;
  name: string;
  agentLabel: string;
  status: "ACTIVE" | "REVOKED";
  watchlist: boolean;
  agentVersion: string | null;
  lastSeenAt: string | null;
  _count: { alerts: number };
}

interface PendingCodeItem {
  id: string;
  laptopName: string;
  agentLabel: string;
  expiresAt: string;
  createdAt: string;
}

export default function LaptopsPage() {
  const [laptops, setLaptops] = useState<LaptopItem[]>([]);
  const [pendingCodes, setPendingCodes] = useState<PendingCodeItem[]>([]);
  const [limitInfo, setLimitInfo] = useState<{ planDeviceLimit: number } | null>(null);
  const [loading, setLoading] = useState(true);
  const [nowMs, setNowMs] = useState(0);
  const [showAdd, setShowAdd] = useState(false);
  const [laptopName, setLaptopName] = useState("");
  const [agentLabel, setAgentLabel] = useState("");
  const [codeResult, setCodeResult] = useState<{ connectCode: string; expiresAt: string } | null>(null);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    const res = await fetch("/api/laptops");
    if (res.ok) {
      const d = await res.json();
      setLaptops(d.laptops ?? []);
      setPendingCodes(d.pendingCodes ?? []);
      setLimitInfo(d.company ?? null);
      setNowMs(Date.now());
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    let active = true;
    fetch("/api/laptops")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!active) return;
        if (d) {
          setLaptops(d.laptops ?? []);
          setPendingCodes(d.pendingCodes ?? []);
          setLimitInfo(d.company ?? null);
          setNowMs(Date.now());
        }
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  async function createCode(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    const res = await fetch("/api/laptops/connect-code", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ laptopName, agentLabel }),
    });
    const d = await res.json();
    if (!res.ok) {
      setError(d.error ?? "Failed to create connect code");
      return;
    }
    setCodeResult({ connectCode: d.connectCode, expiresAt: d.expiresAt });
    setLaptopName("");
    setAgentLabel("");
    void load();
  }

  async function toggleWatchlist(id: string, next: boolean) {
    await fetch(`/api/laptops/${id}/watchlist`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ watchlist: next }),
    });
    void load();
  }

  async function revokeLaptop(id: string) {
    await fetch(`/api/laptops/${id}/revoke`, { method: "POST" });
    void load();
  }

  async function cancelConnectCode(id: string) {
    await fetch(`/api/laptops/connect-code/${id}`, { method: "DELETE" });
    void load();
  }

  const activeCount = laptops.filter((l) => l.status === "ACTIVE").length;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">Laptops</h1>
          <div className="flex flex-wrap items-center gap-2 mt-1.5">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#1f2b3b] bg-[#0d131c] px-2.5 py-0.5 text-[11px] text-slate-300">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
              {activeCount}
              {limitInfo ? ` / ${limitInfo.planDeviceLimit}` : ""} Active
            </span>
            {pendingCodes.length > 0 && (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/30 bg-amber-500/10 px-2.5 py-0.5 text-[11px] text-amber-300">
                <span className="h-1.5 w-1.5 rounded-full bg-amber-400" />
                {pendingCodes.length} Pending Setup
              </span>
            )}
          </div>
        </div>
        <button
          onClick={() => {
            setShowAdd(true);
            setCodeResult(null);
            setError("");
          }}
          className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 px-3.5 py-2 text-xs font-medium text-white cursor-pointer"
        >
          <FiPlus className="h-4 w-4" />
          Add Laptop
        </button>
      </div>

      {showAdd && (
        <div className="rounded-xl border border-[#1f2b3b] bg-[#0d131c] p-4 space-y-3">
          {codeResult ? (
            <div className="space-y-2">
              <div className="text-xs text-emerald-400 font-medium">
                One-time Connect Code (valid until {new Date(codeResult.expiresAt).toLocaleTimeString()}):
              </div>
              <div className="font-mono text-lg tracking-wider bg-[#070b10] border border-emerald-500/40 rounded-lg px-4 py-2.5 text-emerald-300 select-all">
                {codeResult.connectCode}
              </div>
              <p className="text-xs text-slate-400">
                Enter this code once in the Windows OfficeGuard agent on the target laptop.
              </p>
              <button
                onClick={() => setShowAdd(false)}
                className="text-xs text-slate-300 underline cursor-pointer"
              >
                Close
              </button>
            </div>
          ) : (
            <form onSubmit={createCode} className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
              <div>
                <label className="block text-xs text-slate-300 mb-1">Laptop Name</label>
                <input
                  required
                  value={laptopName}
                  onChange={(e) => setLaptopName(e.target.value)}
                  placeholder="Sales-Desk-01"
                  className="w-full rounded-lg border border-[#1f2b3b] bg-[#070b10] px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-300 mb-1">Agent Label</label>
                <input
                  required
                  value={agentLabel}
                  onChange={(e) => setAgentLabel(e.target.value)}
                  placeholder="Ali Raza"
                  className="w-full rounded-lg border border-[#1f2b3b] bg-[#070b10] px-3 py-2 text-xs"
                />
              </div>
              <div className="flex gap-2">
                <button
                  type="submit"
                  className="rounded-lg bg-emerald-600 hover:bg-emerald-500 px-4 py-2 text-xs font-medium text-white cursor-pointer"
                >
                  Generate Code
                </button>
                <button
                  type="button"
                  onClick={() => setShowAdd(false)}
                  className="rounded-lg border border-[#1f2b3b] px-3 py-2 text-xs text-slate-400 cursor-pointer"
                >
                  Cancel
                </button>
              </div>
              {error && <div className="sm:col-span-3 text-xs text-red-400">{error}</div>}
            </form>
          )}
        </div>
      )}

      <div className="rounded-xl border border-[#1f2b3b] bg-[#0d131c] overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-[#1f2b3b] text-slate-400">
            <tr>
              <th className="px-4 py-3 font-medium">Laptop</th>
              <th className="px-4 py-3 font-medium">Agent</th>
              <th className="px-4 py-3 font-medium">Status</th>
              <th className="px-4 py-3 font-medium">Last Seen</th>
              <th className="px-4 py-3 font-medium">Today Alerts</th>
              <th className="px-4 py-3 font-medium text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#1f2b3b]">
            {loading ? (
              <tr>
                <td colSpan={6} className="px-4 py-6 text-center text-slate-400">
                  Loading...
                </td>
              </tr>
            ) : laptops.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-6 text-center text-slate-400">
                  No laptops registered yet.
                </td>
              </tr>
            ) : (
              laptops.map((l) => {
                const online =
                  l.status === "ACTIVE" &&
                  l.lastSeenAt &&
                  nowMs - new Date(l.lastSeenAt).getTime() < 3 * 60 * 1000;
                return (
                  <tr key={l.id} className="hover:bg-[#141d29]">
                    <td className="px-4 py-3 font-medium text-slate-200">{l.name}</td>
                    <td className="px-4 py-3 text-slate-300">{l.agentLabel}</td>
                    <td className="px-4 py-3">
                      {l.status === "REVOKED" ? (
                        <span className="text-red-400">REVOKED</span>
                      ) : online ? (
                        <span className="text-emerald-400">● Online</span>
                      ) : (
                        <span className="text-slate-400">○ Offline</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-slate-400">
                      {l.lastSeenAt ? new Date(l.lastSeenAt).toLocaleString() : "Never"}
                    </td>
                    <td className="px-4 py-3">{l._count.alerts}</td>
                    <td className="px-4 py-3 text-right space-x-2">
                      {l.status === "ACTIVE" && (
                        <>
                          <button
                            onClick={() => toggleWatchlist(l.id, !l.watchlist)}
                            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded border cursor-pointer ${
                              l.watchlist
                                ? "border-amber-500/40 bg-amber-500/15 text-amber-300"
                                : "border-[#1f2b3b] text-slate-400 hover:text-slate-200"
                            }`}
                          >
                            <FiEye className="h-3 w-3" />
                            {l.watchlist ? "Watchlist ON" : "Watchlist"}
                          </button>
                          <button
                            onClick={() => revokeLaptop(l.id)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-red-500/30 text-red-400 hover:bg-red-500/10 cursor-pointer"
                          >
                            <FiSlash className="h-3 w-3" />
                            Revoke
                          </button>
                        </>
                      )}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {pendingCodes.length > 0 && (
        <div className="rounded-xl border border-amber-500/30 bg-[#0d131c] overflow-x-auto">
          <div className="px-4 py-2.5 border-b border-[#1f2b3b] text-xs font-medium text-amber-300">
            Pending Registration (Waiting for Windows Agent to enter Connect Code)
          </div>
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#1f2b3b] text-slate-400">
              <tr>
                <th className="px-4 py-2.5 font-medium">Laptop</th>
                <th className="px-4 py-2.5 font-medium">Agent</th>
                <th className="px-4 py-2.5 font-medium">Expires</th>
                <th className="px-4 py-2.5 font-medium text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1f2b3b]">
              {pendingCodes.map((c) => (
                <tr key={c.id} className="hover:bg-[#141d29]">
                  <td className="px-4 py-2.5 font-medium text-slate-200">{c.laptopName}</td>
                  <td className="px-4 py-2.5 text-slate-300">{c.agentLabel}</td>
                  <td className="px-4 py-2.5 text-slate-400">
                    {new Date(c.expiresAt).toLocaleString()}
                  </td>
                  <td className="px-4 py-2.5 text-right">
                    <button
                      onClick={() => cancelConnectCode(c.id)}
                      className="px-2.5 py-1 rounded border border-red-500/30 text-red-400 hover:bg-red-500/10 cursor-pointer"
                    >
                      Cancel
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
