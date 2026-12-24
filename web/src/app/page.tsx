import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { FiAlertTriangle, FiCheckCircle, FiFileText, FiShield } from "react-icons/fi";
import { getSessionAdmin } from "@/lib/auth";

async function AuthRedirectIfLoggedIn() {
  const admin = await getSessionAdmin();
  if (admin) {
    redirect(admin.role === "SUPER_ADMIN" ? "/admin" : "/overview");
  }
  return null;
}

const PLANS = [
  { name: "Starter", devices: 10, note: "Chhoti sales & call-center teams" },
  { name: "Growth", devices: 25, note: "Growing dispatch & sales offices", featured: true },
  { name: "Scale", devices: 40, note: "Multi-shift operations & branches" },
];

export default function HomePage() {
  return (
    <div className="min-h-screen bg-[#070b10] text-slate-100 flex flex-col">
      <Suspense fallback={null}>
        <AuthRedirectIfLoggedIn />
      </Suspense>

      <header className="border-b border-[#1f2b3b] bg-[#0d131c]/80 backdrop-blur">
        <div className="max-w-6xl mx-auto px-4 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <span className="h-2.5 w-2.5 rounded-full bg-emerald-500 shadow-[0_0_10px_#10b981]" />
            <span className="font-semibold tracking-tight">OfficeGuard</span>
          </div>
          <div className="flex items-center gap-4 text-xs">
            <a href="#pricing" className="text-slate-300 hover:text-white">
              Pricing
            </a>
            <Link href="/terms" className="text-slate-300 hover:text-white">
              Terms
            </Link>
            <Link
              href="/login"
              className="rounded-lg bg-emerald-600 hover:bg-emerald-500 px-3.5 py-2 font-medium text-white"
            >
              Admin Login
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1">
        <section className="max-w-5xl mx-auto px-4 py-16 md:py-24 text-center space-y-6">
          <div className="inline-flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-1 text-xs text-emerald-300">
            Payment Leak Protection for Sales Teams
          </div>
          <h1 className="text-3xl md:text-5xl font-semibold tracking-tight leading-tight">
            OfficeGuard sales team mein{" "}
            <span className="text-emerald-400">payment chori</span> rokta hai.
          </h1>
          <p className="text-sm md:text-base text-slate-400 max-w-2xl mx-auto">
            Koi agent customer ko company ke official bank, IBAN, JazzCash, Easypaisa ya Raast
            account ki bajaye apna account bheje to 1 minute ke andar RED ALERT + screenshot +
            Evidence Pack PDF.
          </p>
          <p className="text-xs font-medium text-emerald-300">
            Ek bachi hui payment hi poore saal ka kharcha nikaal deti hai.
          </p>
        </section>

        <section className="max-w-6xl mx-auto px-4 pb-16 grid grid-cols-1 md:grid-cols-3 gap-5">
          <div className="rounded-xl border border-[#1f2b3b] bg-[#0d131c] p-5 space-y-2">
            <FiAlertTriangle className="h-5 w-5 text-red-400" />
            <h2 className="text-sm font-semibold">Unknown Account RED ALERT</h2>
            <p className="text-xs text-slate-400">
              Whitelisted accounts se match na honay wala har bank, IBAN ya wallet number foran
              pakda jata hai.
            </p>
          </div>
          <div className="rounded-xl border border-[#1f2b3b] bg-[#0d131c] p-5 space-y-2">
            <FiCheckCircle className="h-5 w-5 text-emerald-400" />
            <h2 className="text-sm font-semibold">OfficeGuard Verify</h2>
            <p className="text-xs text-slate-400">
              Public Customer Checker link jahan customer payment karne se pehle khud account
              tasdeeq kar sakta hai.
            </p>
          </div>
          <div className="rounded-xl border border-[#1f2b3b] bg-[#0d131c] p-5 space-y-2">
            <FiFileText className="h-5 w-5 text-emerald-400" />
            <h2 className="text-sm font-semibold">Evidence Pack PDF + Masking</h2>
            <p className="text-xs text-slate-400">
              Card, OTP aur CNIC automatic mask hotay hain; har alert par ek-click Evidence Pack
              PDF tayyar.
            </p>
          </div>
        </section>

        <section id="pricing" className="max-w-5xl mx-auto px-4 pb-20 space-y-6">
          <div className="text-center">
            <h2 className="text-2xl font-semibold">Per-Device Monthly Plans</h2>
            <p className="text-xs text-slate-400 mt-1">
              Pakistan, UAE/Gulf aur US (Zelle / CashApp / Venmo) teams ke liye
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {PLANS.map((p) => (
              <div
                key={p.name}
                className={`rounded-xl border p-6 bg-[#0d131c] space-y-4 ${
                  p.featured ? "border-emerald-500/50" : "border-[#1f2b3b]"
                }`}
              >
                <div>
                  <div className="text-sm font-semibold">{p.name}</div>
                  <div className="text-2xl font-semibold mt-1 text-emerald-400">
                    {p.devices} <span className="text-xs text-slate-400 font-normal">laptops</span>
                  </div>
                </div>
                <p className="text-xs text-slate-400">{p.note}</p>
                <ul className="space-y-1.5 text-xs text-slate-300">
                  <li className="flex items-center gap-2">
                    <FiShield className="h-3.5 w-3.5 text-emerald-400" />
                    Unknown Account + Customer Leak Alerts
                  </li>
                  <li className="flex items-center gap-2">
                    <FiShield className="h-3.5 w-3.5 text-emerald-400" />
                    OfficeGuard Verify Public Checker
                  </li>
                  <li className="flex items-center gap-2">
                    <FiShield className="h-3.5 w-3.5 text-emerald-400" />
                    Silent &amp; Prevention Modes
                  </li>
                </ul>
              </div>
            ))}
          </div>
        </section>
      </main>

      <footer className="border-t border-[#1f2b3b] py-6 text-center text-xs text-slate-500">
        OfficeGuard — Payment Leak Protection •{" "}
        <Link href="/terms" className="text-slate-400 hover:text-slate-200 underline">
          Terms &amp; Monitoring Policy
        </Link>
      </footer>
    </div>
  );
}
