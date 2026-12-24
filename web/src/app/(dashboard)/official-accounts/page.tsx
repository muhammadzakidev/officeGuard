"use client";

import { useCallback, useEffect, useState } from "react";
import { FiPlus, FiShield } from "react-icons/fi";

interface OfficialAccountItem {
  id: string;
  label: string;
  type: string;
  providerName: string | null;
  accountLast4: string;
  isActive: boolean;
  validUntil: string | null;
  createdAt: string;
}

const ACCOUNT_TYPES = [
  "BANK",
  "IBAN",
  "JAZZCASH",
  "EASYPAISA",
  "RAAST",
  "ZELLE",
  "CASHAPP",
  "VENMO",
  "OTHER",
] as const;

export default function OfficialAccountsPage() {
  const [accounts, setAccounts] = useState<OfficialAccountItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAdd, setShowAdd] = useState(false);
  const [label, setLabel] = useState("");
  const [type, setType] = useState<(typeof ACCOUNT_TYPES)[number]>("BANK");
  const [providerName, setProviderName] = useState("");
  const [accountNumber, setAccountNumber] = useState("");
  const [currentPassword, setCurrentPassword] = useState("");
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    const res = await fetch("/api/official-accounts");
    if (res.ok) {
      const d = await res.json();
      setAccounts(d.accounts ?? []);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    let active = true;
    fetch("/api/official-accounts")
      .then((r) => (r.ok ? r.json() : { accounts: [] }))
      .then((d) => {
        if (active) {
          setAccounts(d.accounts ?? []);
          setLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, []);

  async function addAccount(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    const res = await fetch("/api/official-accounts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        label,
        type,
        providerName: providerName || undefined,
        accountNumber,
        currentPassword,
      }),
    });
    const d = await res.json();
    if (!res.ok) {
      setError(d.error ?? "Failed to add account");
      return;
    }
    setLabel("");
    setProviderName("");
    setAccountNumber("");
    setCurrentPassword("");
    setShowAdd(false);
    void load();
  }

  async function deactivateAccount(id: string) {
    const pw = window.prompt("Enter your admin password to deactivate this official account:");
    if (!pw) return;
    const res = await fetch(`/api/official-accounts/${id}/deactivate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ currentPassword: pw }),
    });
    if (!res.ok) {
      const d = await res.json();
      window.alert(d.error ?? "Deactivation failed");
      return;
    }
    void load();
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">Official Accounts (Whitelist)</h1>
          <p className="text-xs text-slate-400">
            Any bank, IBAN, wallet or Other number not on this active list triggers a RED ALERT.
          </p>
        </div>
        <button
          onClick={() => setShowAdd(!showAdd)}
          className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 px-3.5 py-2 text-xs font-medium text-white cursor-pointer"
        >
          <FiPlus className="h-4 w-4" />
          Add Official Account
        </button>
      </div>

      {showAdd && (
        <form
          onSubmit={addAccount}
          className="rounded-xl border border-[#1f2b3b] bg-[#0d131c] p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3"
        >
          <div>
            <label className="block text-xs text-slate-300 mb-1">Label</label>
            <input
              required
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              placeholder="Meezan Main / SadaPay"
              className="w-full rounded-lg border border-[#1f2b3b] bg-[#070b10] px-3 py-2 text-xs"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-300 mb-1">Type</label>
            <select
              value={type}
              onChange={(e) => setType(e.target.value as (typeof ACCOUNT_TYPES)[number])}
              className="w-full rounded-lg border border-[#1f2b3b] bg-[#070b10] px-3 py-2 text-xs"
            >
              {ACCOUNT_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs text-slate-300 mb-1">Bank / Wallet Name (optional)</label>
            <input
              value={providerName}
              onChange={(e) => setProviderName(e.target.value)}
              placeholder="Meezan Bank / NayaPay"
              className="w-full rounded-lg border border-[#1f2b3b] bg-[#070b10] px-3 py-2 text-xs"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-300 mb-1">Account / IBAN / Wallet Number</label>
            <input
              required
              value={accountNumber}
              onChange={(e) => setAccountNumber(e.target.value)}
              placeholder="PK36MEZN0002..."
              className="w-full rounded-lg border border-[#1f2b3b] bg-[#070b10] px-3 py-2 text-xs font-mono"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-300 mb-1">Confirm Admin Password</label>
            <input
              required
              type="password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              placeholder="••••••••••••"
              className="w-full rounded-lg border border-[#1f2b3b] bg-[#070b10] px-3 py-2 text-xs"
            />
          </div>
          <div className="flex items-end gap-2">
            <button
              type="submit"
              className="rounded-lg bg-emerald-600 hover:bg-emerald-500 px-4 py-2 text-xs font-medium text-white cursor-pointer"
            >
              Save to Whitelist
            </button>
          </div>
          {error && <div className="sm:col-span-3 text-xs text-red-400">{error}</div>}
        </form>
      )}

      <div className="rounded-xl border border-[#1f2b3b] bg-[#0d131c] overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-[#1f2b3b] text-slate-400">
            <tr>
              <th className="px-4 py-3 font-medium">Label</th>
              <th className="px-4 py-3 font-medium">Type</th>
              <th className="px-4 py-3 font-medium">Number</th>
              <th className="px-4 py-3 font-medium">Status</th>
              <th className="px-4 py-3 font-medium text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#1f2b3b]">
            {loading ? (
              <tr>
                <td colSpan={5} className="px-4 py-6 text-center text-slate-400">
                  Loading...
                </td>
              </tr>
            ) : accounts.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-4 py-6 text-center text-slate-400">
                  No official accounts whitelisted yet.
                </td>
              </tr>
            ) : (
              accounts.map((a) => (
                <tr key={a.id} className="hover:bg-[#141d29]">
                  <td className="px-4 py-3 font-medium flex items-center gap-2">
                    <FiShield className="h-3.5 w-3.5 text-emerald-400" />
                    <span>{a.label}</span>
                    {a.providerName && <span className="text-slate-500">({a.providerName})</span>}
                  </td>
                  <td className="px-4 py-3 font-mono text-slate-300">{a.type}</td>
                  <td className="px-4 py-3 font-mono">****{a.accountLast4}</td>
                  <td className="px-4 py-3">
                    {a.isActive ? (
                      <span className="text-emerald-400">Active</span>
                    ) : (
                      <span className="text-slate-500">Inactive</span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-right">
                    {a.isActive && (
                      <button
                        onClick={() => deactivateAccount(a.id)}
                        className="px-2.5 py-1 rounded border border-red-500/30 text-red-400 hover:bg-red-500/10 cursor-pointer"
                      >
                        Deactivate
                      </button>
                    )}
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
