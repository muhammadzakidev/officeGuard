"use client";

import { useEffect, useState } from "react";
import { FiCheckCircle, FiCopy, FiXCircle } from "react-icons/fi";

interface CheckRow {
  id: string;
  checkedLast4: string;
  matched: boolean;
  createdAt: string;
}

export default function CustomerCheckerDashboardPage() {
  const [publicUrl, setPublicUrl] = useState("");
  const [checks, setChecks] = useState<CheckRow[]>([]);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let active = true;
    fetch("/api/checker-logs")
      .then((r) => (r.ok ? r.json() : { publicUrl: "", checks: [] }))
      .then((d) => {
        if (active) {
          setPublicUrl(d.publicUrl ?? "");
          setChecks(d.checks ?? []);
        }
      });
    return () => {
      active = false;
    };
  }, []);

  function copyUrl() {
    if (!publicUrl) return;
    navigator.clipboard.writeText(publicUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-semibold tracking-tight">Customer Checker (OfficeGuard Verify)</h1>
        <p className="text-xs text-slate-400">
          Share this official link on your invoices &amp; website so customers can verify payment accounts before paying.
        </p>
      </div>

      <div className="rounded-xl border border-[#1f2b3b] bg-[#0d131c] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="text-xs text-slate-400">Official Public Verification Link</div>
          <div className="text-sm font-mono text-emerald-300 truncate mt-0.5">{publicUrl || "—"}</div>
        </div>
        <button
          onClick={copyUrl}
          className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 px-3.5 py-2 text-xs font-medium text-white shrink-0 cursor-pointer"
        >
          <FiCopy className="h-3.5 w-3.5" />
          {copied ? "Copied!" : "Copy Link"}
        </button>
      </div>

      <div className="rounded-xl border border-[#1f2b3b] bg-[#0d131c] overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-[#1f2b3b] text-slate-400">
            <tr>
              <th className="px-4 py-3 font-medium">Time</th>
              <th className="px-4 py-3 font-medium">Checked Account</th>
              <th className="px-4 py-3 font-medium">Result</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#1f2b3b]">
            {checks.length === 0 ? (
              <tr>
                <td colSpan={3} className="px-4 py-6 text-center text-slate-400">
                  No customer verifications yet.
                </td>
              </tr>
            ) : (
              checks.map((c) => (
                <tr key={c.id} className="hover:bg-[#141d29]">
                  <td className="px-4 py-2.5 text-slate-400">{new Date(c.createdAt).toLocaleString()}</td>
                  <td className="px-4 py-2.5 font-mono">****{c.checkedLast4}</td>
                  <td className="px-4 py-2.5">
                    {c.matched ? (
                      <span className="inline-flex items-center gap-1 text-emerald-400">
                        <FiCheckCircle className="h-3.5 w-3.5" /> Official
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-red-400">
                        <FiXCircle className="h-3.5 w-3.5" /> NOT Official
                      </span>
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
