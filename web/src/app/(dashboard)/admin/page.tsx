"use client";

import { useCallback, useEffect, useState } from "react";
import { FiPlus } from "react-icons/fi";

interface CompanyRow {
  id: string;
  name: string;
  slug: string;
  planDeviceLimit: number;
  planExpiresAt: string;
  mode: "SILENT" | "PREVENTION";
  _count: { laptops: number; alerts: number };
}

export default function SuperAdminPage() {
  const [companies, setCompanies] = useState<CompanyRow[]>([]);
  const [showCreate, setShowCreate] = useState(false);
  const [name, setName] = useState("");
  const [adminEmail, setAdminEmail] = useState("");
  const [adminPassword, setAdminPassword] = useState("");
  const [planDeviceLimit, setPlanDeviceLimit] = useState(10);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    const res = await fetch("/api/admin/companies");
    if (res.ok) {
      const d = await res.json();
      setCompanies(d.companies ?? []);
    }
  }, []);

  useEffect(() => {
    let active = true;
    fetch("/api/admin/companies")
      .then((r) => (r.ok ? r.json() : { companies: [] }))
      .then((d) => {
        if (active) setCompanies(d.companies ?? []);
      });
    return () => {
      active = false;
    };
  }, []);

  async function createCompany(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      const res = await fetch("/api/admin/companies", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          adminEmail,
          adminPassword,
          planDeviceLimit: Number(planDeviceLimit),
        }),
      });
      const d = await res.json();
      if (!res.ok) {
        setError(d.error ?? "Failed to create company");
        return;
      }
      setName("");
      setAdminEmail("");
      setAdminPassword("");
      setPlanDeviceLimit(10);
      setShowCreate(false);
      void load();
    } catch {
      setError("Network error while creating company");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">Companies &amp; Plans</h1>
          <p className="text-xs text-slate-400">Super Admin platform management</p>
        </div>
        <button
          onClick={() => setShowCreate(!showCreate)}
          className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 px-3.5 py-2 text-xs font-medium text-white cursor-pointer"
        >
          <FiPlus className="h-4 w-4" />
          New Company
        </button>
      </div>

      {showCreate && (
        <form
          onSubmit={createCompany}
          className="rounded-xl border border-[#1f2b3b] bg-[#0d131c] p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end"
        >
          <div>
            <label className="block text-[11px] text-slate-400 mb-1">Company Name</label>
            <input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="ABC Sales"
              className="w-full rounded-lg border border-[#1f2b3b] bg-[#070b10] px-3 py-2 text-xs"
            />
          </div>
          <div>
            <label className="block text-[11px] text-slate-400 mb-1">Email</label>
            <input
              required
              type="email"
              value={adminEmail}
              onChange={(e) => setAdminEmail(e.target.value)}
              placeholder="owner@company.com"
              className="w-full rounded-lg border border-[#1f2b3b] bg-[#070b10] px-3 py-2 text-xs"
            />
          </div>
          <div>
            <label className="block text-[11px] text-slate-400 mb-1">Password (12+ strong)</label>
            <input
              required
              type="password"
              value={adminPassword}
              onChange={(e) => setAdminPassword(e.target.value)}
              placeholder="StrongPass#2026"
              className="w-full rounded-lg border border-[#1f2b3b] bg-[#070b10] px-3 py-2 text-xs"
            />
          </div>
          <div>
            <label className="block text-[11px] text-slate-400 mb-1">Laptops</label>
            <input
              required
              type="number"
              min={1}
              max={500}
              value={planDeviceLimit}
              onChange={(e) => setPlanDeviceLimit(Number(e.target.value))}
              placeholder="10"
              className="w-full rounded-lg border border-[#1f2b3b] bg-[#070b10] px-3 py-2 text-xs"
            />
          </div>
          <button
            type="submit"
            disabled={submitting}
            className="rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 px-3 py-2 text-xs font-medium text-white cursor-pointer"
          >
            {submitting ? "Creating..." : "Create"}
          </button>
          {error && <div className="sm:col-span-2 lg:col-span-5 text-xs text-red-400">{error}</div>}
        </form>
      )}

      <div className="rounded-xl border border-[#1f2b3b] bg-[#0d131c] overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-[#1f2b3b] text-slate-400">
            <tr>
              <th className="px-4 py-3 font-medium">Company</th>
              <th className="px-4 py-3 font-medium">Slug</th>
              <th className="px-4 py-3 font-medium">Devices</th>
              <th className="px-4 py-3 font-medium">Alerts</th>
              <th className="px-4 py-3 font-medium">Mode</th>
              <th className="px-4 py-3 font-medium">Plan Expires</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#1f2b3b]">
            {companies.map((c) => (
              <tr key={c.id} className="hover:bg-[#141d29]">
                <td className="px-4 py-3 font-medium">{c.name}</td>
                <td className="px-4 py-3 font-mono text-slate-400">{c.slug}</td>
                <td className="px-4 py-3">
                  {c._count.laptops} / {c.planDeviceLimit}
                </td>
                <td className="px-4 py-3">{c._count.alerts}</td>
                <td className="px-4 py-3">{c.mode}</td>
                <td className="px-4 py-3 text-slate-400">
                  {new Date(c.planExpiresAt).toLocaleDateString()}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
