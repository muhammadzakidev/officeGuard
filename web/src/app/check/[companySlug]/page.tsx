"use client";

import { useParams } from "next/navigation";
import { Suspense, useState } from "react";
import { FiAlertOctagon, FiCheckCircle, FiSearch, FiShield } from "react-icons/fi";

interface VerifyResult {
  matched: boolean;
  companyName: string;
  last4: string;
  message: string;
}

function VerifyForm() {
  const params = useParams<{ companySlug: string }>();
  const slug = params.companySlug;
  const [accountNumber, setAccountNumber] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<VerifyResult | null>(null);
  const [error, setError] = useState("");

  async function onVerify(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setResult(null);
    setLoading(true);
    try {
      const res = await fetch(`/api/checker/${encodeURIComponent(slug)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ accountNumber }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Verification failed");
        return;
      }
      setResult(data);
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center px-4 bg-[#070b10] text-slate-100">
      <div className="w-full max-w-md rounded-2xl border border-[#1f2b3b] bg-[#0d131c] p-6 shadow-2xl space-y-5">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
            <FiShield className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-base font-semibold">OfficeGuard Verify</h1>
            <p className="text-xs text-slate-400">Payment se pehle account tasdeeq karein</p>
          </div>
        </div>

        <form onSubmit={onVerify} className="space-y-3">
          <div>
            <label className="block text-xs text-slate-300 mb-1.5">
              Account / IBAN / JazzCash / Easypaisa / Raast Number
            </label>
            <input
              required
              value={accountNumber}
              onChange={(e) => setAccountNumber(e.target.value)}
              placeholder="e.g. 03001234567 or PK36MEZN..."
              className="w-full rounded-lg border border-[#1f2b3b] bg-[#070b10] px-3.5 py-2.5 text-sm font-mono text-slate-100 focus:outline-none focus:border-emerald-500"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="w-full flex items-center justify-center gap-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 py-2.5 text-sm font-medium text-white cursor-pointer"
          >
            <FiSearch className="h-4 w-4" />
            <span>{loading ? "Checking..." : "Verify Account"}</span>
          </button>
        </form>

        {error && (
          <div className="rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-300">
            {error}
          </div>
        )}

        {result && (
          <div
            className={`rounded-xl border p-4 space-y-1.5 ${
              result.matched
                ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-200"
                : "border-red-500/50 bg-red-500/15 text-red-200"
            }`}
          >
            <div className="flex items-center gap-2 font-semibold text-sm">
              {result.matched ? (
                <FiCheckCircle className="h-5 w-5 text-emerald-400 shrink-0" />
              ) : (
                <FiAlertOctagon className="h-5 w-5 text-red-400 shrink-0" />
              )}
              <span>{result.matched ? "Official Account Verified" : "NOT Official — Do Not Pay"}</span>
            </div>
            <p className="text-xs leading-relaxed">{result.message}</p>
            <p className="text-[11px] opacity-75 font-mono">
              {result.companyName} • ****{result.last4}
            </p>
          </div>
        )}

        <div className="border-t border-[#1f2b3b] pt-3 text-[11px] text-slate-400 leading-relaxed">
          Ye page sirf asli domain par hai. Kisi agent ke bheje hue alag link par bharosa na karein — hamesha company ki official website ya invoice se link kholein.
        </div>
      </div>
    </div>
  );
}

export default function OfficeGuardVerifyPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#070b10]" />}>
      <VerifyForm />
    </Suspense>
  );
}
