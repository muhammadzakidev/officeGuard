import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import {
  FiAlertTriangle,
  FiArrowRight,
  FiCheckCircle,
  FiEyeOff,
  FiFileText,
  FiLock,
  FiMonitor,
  FiShield,
} from "react-icons/fi";
import { getSessionAdmin } from "@/lib/auth";

async function AuthRedirectIfLoggedIn() {
  const admin = await getSessionAdmin();
  if (admin) {
    redirect(admin.role === "SUPER_ADMIN" ? "/admin" : "/overview");
  }
  return null;
}

const FEATURES = [
  {
    icon: FiAlertTriangle,
    accent: "text-red-400 bg-red-500/10 border-red-500/20",
    title: "Unknown Account RED ALERT",
    desc: "Whitelisted accounts se match na honay wala har bank, IBAN, JazzCash, Easypaisa ya Raast number 1 minute ke andar pakda jata hai.",
  },
  {
    icon: FiCheckCircle,
    accent: "text-emerald-400 bg-emerald-500/10 border-emerald-500/20",
    title: "OfficeGuard Verify",
    desc: "Har company ka apna public Customer Checker link — customer payment karne se pehle khud tasdeeq kar sakta hai ke account company ka hai ya nahi.",
  },
  {
    icon: FiEyeOff,
    accent: "text-amber-400 bg-amber-500/10 border-amber-500/20",
    title: "Silent & Prevention Modes",
    desc: "Silent mode mein chup-chaap pakdein, ya Prevention mode mein ajnabi account copy/paste hotay hi agent ko foran warning dikhayein.",
  },
  {
    icon: FiLock,
    accent: "text-emerald-400 bg-emerald-500/10 border-emerald-500/20",
    title: "Card, OTP & CNIC Masking",
    desc: "Screen par card number, OTP ya CNIC aaye to storage se pehle hi redact hota hai. Poora sensitive number kabhi server par save nahi hota.",
  },
  {
    icon: FiMonitor,
    accent: "text-red-400 bg-red-500/10 border-red-500/20",
    title: "Customer Leak Pattern Alert",
    desc: "Customer number copy → WhatsApp open → ajnabi account share karne ki poori sequence par alag high-priority alert.",
  },
  {
    icon: FiFileText,
    accent: "text-emerald-400 bg-emerald-500/10 border-emerald-500/20",
    title: "One-Click Evidence Pack PDF",
    desc: "Har alert ke saath company, laptop, timeline aur masked screenshots ka ready-to-share PDF saboot, signed link aur audit log ke saath.",
  },
];

const PLANS = [
  {
    name: "Starter",
    devices: 10,
    badge: "Small Teams",
    desc: "Chhoti sales, dispatch aur call-center offices ke liye.",
    items: [
      "Up to 10 Windows laptops",
      "Unknown Account + Customer Leak Alerts",
      "OfficeGuard Verify public checker",
      "30-day masked evidence retention",
    ],
  },
  {
    name: "Growth",
    devices: 25,
    badge: "Most Popular",
    featured: true,
    desc: "Growing sales teams aur multi-desk operations ke liye.",
    items: [
      "Up to 25 Windows laptops",
      "Silent & Prevention Modes",
      "One-click Evidence Pack PDF",
      "Daily Risk Score + 3-line evening report",
    ],
  },
  {
    name: "Scale",
    devices: 40,
    badge: "Multi-Branch",
    desc: "Multi-shift offices aur high-volume dispatch teams ke liye.",
    items: [
      "Up to 40 Windows laptops",
      "Pakistan, UAE/Gulf & US (Zelle/CashApp) support",
      "Watchlist Mode for high-risk desks",
      "Priority onboarding & setup support",
    ],
  },
];

export default function HomePage() {
  return (
    <div className="min-h-screen bg-[#06090e] text-slate-100 flex flex-col selection:bg-emerald-500/30">
      <Suspense fallback={null}>
        <AuthRedirectIfLoggedIn />
      </Suspense>

      {/* Top Navigation */}
      <header className="sticky top-0 z-40 border-b border-white/[0.06] bg-[#06090e]/85 backdrop-blur-md">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2.5">
            <span className="h-2.5 w-2.5 rounded-full bg-emerald-500 shadow-[0_0_12px_#10b981]" />
            <span className="font-semibold tracking-tight text-sm sm:text-base">OfficeGuard</span>
          </Link>

          <nav className="hidden md:flex items-center gap-7 text-xs text-slate-400">
            <a href="#how-it-works" className="hover:text-slate-100 transition-colors">
              How it works
            </a>
            <a href="#features" className="hover:text-slate-100 transition-colors">
              Features
            </a>
            <a href="#pricing" className="hover:text-slate-100 transition-colors">
              Pricing
            </a>
            <Link href="/terms" className="hover:text-slate-100 transition-colors">
              Terms
            </Link>
          </nav>

          <div className="flex items-center gap-3">
            <Link
              href="/login"
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 px-3.5 py-2 text-xs font-medium text-white shadow-[0_0_20px_rgba(16,185,129,0.2)] transition-colors"
            >
              <span>Admin Login</span>
              <FiArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* Hero */}
        <section className="relative overflow-hidden border-b border-white/[0.06]">
          <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(16,185,129,0.12),transparent_60%)]" />
          <div className="max-w-6xl mx-auto px-4 sm:px-6 py-16 md:py-24 relative">
            <div className="max-w-3xl mx-auto text-center space-y-6">
              <div className="inline-flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-1 text-[11px] font-medium text-emerald-300">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
                Payment Leak Protection for Sales &amp; Dispatch Teams
              </div>

              <h1 className="text-3xl sm:text-5xl md:text-[54px] font-semibold tracking-tight leading-[1.1] text-white">
                Stop payment diversion before{" "}
                <span className="text-transparent bg-clip-text bg-gradient-to-r from-emerald-400 to-teal-300">
                  revenue leaves your company.
                </span>
              </h1>

              <p className="text-sm sm:text-base text-slate-400 max-w-2xl mx-auto leading-relaxed">
                OfficeGuard monitors sales laptops for unauthorized bank, IBAN, JazzCash, Easypaisa,
                or Raast accounts in WhatsApp and chat apps — triggering an instant{" "}
                <span className="text-red-400 font-medium">RED ALERT</span> with masked screenshot
                proof and a one-click Evidence Pack PDF.
              </p>

              <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                <Link
                  href="/login"
                  className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 px-5 py-2.5 text-sm font-medium text-white shadow-[0_0_25px_rgba(16,185,129,0.25)] transition-colors"
                >
                  Open Control Room
                  <FiArrowRight className="h-4 w-4" />
                </Link>
                <a
                  href="#pricing"
                  className="inline-flex items-center gap-2 rounded-lg border border-white/10 bg-white/[0.03] hover:bg-white/[0.07] px-5 py-2.5 text-sm font-medium text-slate-200 transition-colors"
                >
                  View Device Plans
                </a>
              </div>

              <p className="text-xs text-emerald-300/90 font-medium pt-1">
                Ek bachi hui payment hi poore saal ka kharcha nikaal deti hai.
              </p>
            </div>

            {/* Live Control Room Preview Card */}
            <div className="mt-14 max-w-4xl mx-auto rounded-2xl border border-white/10 bg-[#0b1018] shadow-[0_20px_70px_rgba(0,0,0,0.7)] overflow-hidden">
              <div className="h-10 border-b border-white/[0.06] bg-[#0e1520] px-4 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-full bg-red-500/70" />
                  <span className="h-2.5 w-2.5 rounded-full bg-amber-500/70" />
                  <span className="h-2.5 w-2.5 rounded-full bg-emerald-500/70" />
                  <span className="ml-2 text-[11px] font-mono text-slate-400">
                    officeguard.app — Control Room
                  </span>
                </div>
                <span className="text-[10px] font-mono uppercase tracking-wider text-emerald-400">
                  ● Monitoring Active
                </span>
              </div>

              <div className="p-5 sm:p-6 grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="md:col-span-2 rounded-xl border border-red-500/35 bg-red-500/[0.06] p-4 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold px-2 py-0.5 rounded bg-red-500/20 text-red-300 border border-red-500/30">
                      <FiAlertTriangle className="h-3 w-3" />
                      RED ALERT • UNKNOWN_ACCOUNT
                    </span>
                    <span className="text-[11px] font-mono text-slate-400">Just now</span>
                  </div>
                  <div className="text-sm font-medium text-white">
                    Unrecognized PK_MOBILE_WALLET ending in <span className="font-mono">****2125</span>{" "}
                    detected
                  </div>
                  <div className="text-xs text-slate-400">
                    Laptop: <span className="text-slate-200">Sales-Desk-02 (Ali Raza)</span> •
                    Trigger: WhatsApp Web • Confidence 85%
                  </div>
                  <div className="pt-1 flex flex-wrap gap-2 text-[11px]">
                    <span className="px-2.5 py-1 rounded-md bg-white/[0.06] text-slate-200 border border-white/10">
                      Masked Screenshot Attached
                    </span>
                    <span className="px-2.5 py-1 rounded-md bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                      Evidence Pack PDF Ready
                    </span>
                  </div>
                </div>

                <div className="rounded-xl border border-white/[0.08] bg-[#070b10] p-4 flex flex-col justify-between space-y-3">
                  <div>
                    <div className="text-[11px] text-slate-400">OfficeGuard Verify</div>
                    <div className="text-xs font-medium text-emerald-400 mt-1 flex items-center gap-1.5">
                      <FiCheckCircle className="h-3.5 w-3.5" />
                      Public Checker Active
                    </div>
                  </div>
                  <div className="rounded-lg border border-white/[0.06] bg-[#0d131c] p-2.5 text-[11px] font-mono text-slate-300">
                    officeguard.app/check/your-company
                  </div>
                  <div className="text-[11px] text-slate-500">
                    Customers verify accounts before sending payment.
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* How it works */}
        <section id="how-it-works" className="max-w-6xl mx-auto px-4 sm:px-6 py-16 border-b border-white/[0.06]">
          <div className="text-center mb-10">
            <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight">How OfficeGuard Works</h2>
            <p className="text-xs sm:text-sm text-slate-400 mt-1.5">
              Setup har laptop par 10 minute se kam mein mukammal
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {[
              {
                step: "01",
                title: "Whitelist Official Accounts",
                text: "Apne company ke bank accounts, IBAN, JazzCash, Easypaisa, Raast ya Zelle numbers dashboard mein add karein.",
              },
              {
                step: "02",
                title: "Install Lightweight Agent",
                text: "Sales laptops par one-time connect code se agent register karein. Koi keystroke logging nahi, sirf chat & payment triggers.",
              },
              {
                step: "03",
                title: "Catch Leaks in < 1 Minute",
                text: "Koi ajnabi account screen ya clipboard par aate hi instant RED ALERT, masked screenshot aur Evidence Pack PDF tayyar.",
              },
            ].map((s) => (
              <div
                key={s.step}
                className="rounded-xl border border-white/[0.08] bg-[#0b1018] p-6 space-y-2.5"
              >
                <div className="text-xs font-mono text-emerald-400">STEP {s.step}</div>
                <h3 className="text-base font-semibold text-white">{s.title}</h3>
                <p className="text-xs text-slate-400 leading-relaxed">{s.text}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Features */}
        <section id="features" className="max-w-6xl mx-auto px-4 sm:px-6 py-16 border-b border-white/[0.06]">
          <div className="text-center mb-10">
            <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight">
              Built for Zero Blind Spots
            </h2>
            <p className="text-xs sm:text-sm text-slate-400 mt-1.5">
              Employee monitoring nahi — sirf payment chori rokne ke liye design kiya gaya
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {FEATURES.map((f) => {
              const Icon = f.icon;
              return (
                <div
                  key={f.title}
                  className="rounded-xl border border-white/[0.08] bg-[#0b1018] p-5 space-y-3 hover:border-white/15 transition-colors"
                >
                  <div className={`h-9 w-9 rounded-lg border flex items-center justify-center ${f.accent}`}>
                    <Icon className="h-4 w-4" />
                  </div>
                  <h3 className="text-sm font-semibold text-white">{f.title}</h3>
                  <p className="text-xs text-slate-400 leading-relaxed">{f.desc}</p>
                </div>
              );
            })}
          </div>
        </section>

        {/* Pricing */}
        <section id="pricing" className="max-w-6xl mx-auto px-4 sm:px-6 py-16">
          <div className="text-center mb-10">
            <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight">
              Per-Device Monthly Plans
            </h2>
            <p className="text-xs sm:text-sm text-slate-400 mt-1.5">
              Pakistan, UAE/Gulf aur US (Zelle / CashApp / Venmo) sales offices ke liye
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {PLANS.map((p) => (
              <div
                key={p.name}
                className={`rounded-2xl border p-6 flex flex-col justify-between space-y-6 ${
                  p.featured
                    ? "border-emerald-500/50 bg-gradient-to-b from-emerald-500/[0.08] to-[#0b1018] shadow-[0_0_40px_rgba(16,185,129,0.08)]"
                    : "border-white/[0.08] bg-[#0b1018]"
                }`}
              >
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <span className="text-base font-semibold text-white">{p.name}</span>
                    <span
                      className={`text-[10px] uppercase tracking-wider px-2 py-0.5 rounded-full border ${
                        p.featured
                          ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/30"
                          : "bg-white/[0.04] text-slate-400 border-white/10"
                      }`}
                    >
                      {p.badge}
                    </span>
                  </div>

                  <div className="flex items-baseline gap-1.5">
                    <span className="text-3xl font-semibold text-white">{p.devices}</span>
                    <span className="text-xs text-slate-400">laptops included</span>
                  </div>

                  <p className="text-xs text-slate-400">{p.desc}</p>

                  <ul className="space-y-2.5 pt-2 border-t border-white/[0.06]">
                    {p.items.map((item) => (
                      <li key={item} className="flex items-start gap-2 text-xs text-slate-300">
                        <FiShield className="h-3.5 w-3.5 text-emerald-400 shrink-0 mt-0.5" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <Link
                  href="/login"
                  className={`w-full text-center rounded-lg py-2.5 text-xs font-medium transition-colors ${
                    p.featured
                      ? "bg-emerald-600 hover:bg-emerald-500 text-white"
                      : "border border-white/10 bg-white/[0.04] hover:bg-white/[0.08] text-slate-200"
                  }`}
                >
                  Get Started
                </Link>
              </div>
            ))}
          </div>
        </section>
      </main>

      <footer className="border-t border-white/[0.06] py-8 px-4 sm:px-6">
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500">
          <div className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-emerald-500" />
            <span>OfficeGuard — Payment Leak Protection</span>
          </div>
          <div className="flex items-center gap-5">
            <Link href="/terms" className="hover:text-slate-300 transition-colors">
              Terms &amp; Monitoring Policy
            </Link>
            <Link href="/login" className="hover:text-slate-300 transition-colors">
              Admin Login
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
