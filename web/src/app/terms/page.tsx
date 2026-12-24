import Link from "next/link";

export default function TermsPage() {
  return (
    <div className="min-h-screen bg-[#070b10] text-slate-200 px-4 py-12">
      <div className="max-w-3xl mx-auto space-y-6">
        <div>
          <Link href="/" className="text-xs text-emerald-400 hover:underline">
            ← Back to OfficeGuard
          </Link>
          <h1 className="text-2xl font-semibold mt-2">Terms &amp; Employee Monitoring Policy</h1>
          <p className="text-xs text-slate-400 mt-1">Effective: 2026-12-20</p>
        </div>

        <section className="rounded-xl border border-[#1f2b3b] bg-[#0d131c] p-5 space-y-3 text-xs leading-relaxed text-slate-300">
          <h2 className="text-sm font-semibold text-white">1. Authorized Company Devices Only</h2>
          <p>
            OfficeGuard may only be installed on company-owned or company-managed laptops where the
            organization has legal authority to monitor payment-related communications.
          </p>

          <h2 className="text-sm font-semibold text-white pt-2">
            2. Local Law &amp; Employee Disclosure Responsibility
          </h2>
          <p>
            Each customer company is solely responsible for complying with local labor, privacy, and
            workplace monitoring laws in its jurisdiction, including obtaining employee notice or
            consent where required. Where strict laws apply, companies should enable Prevention /
            Visible mode.
          </p>

          <h2 className="text-sm font-semibold text-white pt-2">3. Sensitive Data Minimization</h2>
          <p>
            OfficeGuard does not perform keystroke logging. Payment card numbers, OTP codes, and CNIC
            numbers are masked prior to permanent storage and are never stored in full. Screenshots
            are automatically deleted after the configured retention period (default 30 days).
          </p>

          <h2 className="text-sm font-semibold text-white pt-2">4. Customer Checker Link</h2>
          <p>
            Companies should distribute their OfficeGuard Verify link only through official channels
            (company website, invoices, official business profiles) so customers do not trust
            impersonated links.
          </p>
        </section>
      </div>
    </div>
  );
}
