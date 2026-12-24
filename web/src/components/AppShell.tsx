"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import {
  FiAlertTriangle,
  FiBriefcase,
  FiCamera,
  FiCheckCircle,
  FiCpu,
  FiFileText,
  FiFolder,
  FiGrid,
  FiLogOut,
  FiMenu,
  FiSearch,
  FiSettings,
  FiShield,
  FiX,
} from "react-icons/fi";

interface NavItem {
  href: string;
  label: string;
  icon:
    | "overview"
    | "laptops"
    | "alerts"
    | "screenshots"
    | "evidence"
    | "accounts"
    | "checker"
    | "audit"
    | "settings"
    | "companies";
}

const COMPANY_NAV: NavItem[] = [
  { href: "/overview", label: "Overview", icon: "overview" },
  { href: "/alerts", label: "Alerts", icon: "alerts" },
  { href: "/laptops", label: "Laptops", icon: "laptops" },
  { href: "/screenshots", label: "Screenshots", icon: "screenshots" },
  { href: "/evidence-packs", label: "Evidence Packs", icon: "evidence" },
  { href: "/official-accounts", label: "Official Accounts", icon: "accounts" },
  { href: "/customer-checker", label: "Customer Checker", icon: "checker" },
  { href: "/settings", label: "Settings", icon: "settings" },
];

const SUPER_NAV: NavItem[] = [
  { href: "/admin", label: "Companies", icon: "companies" },
  { href: "/audit-logs", label: "Audit Log", icon: "audit" },
];

function NavIcon({ name }: { name: NavItem["icon"] }) {
  switch (name) {
    case "overview":
      return <FiGrid className="h-4 w-4" />;
    case "alerts":
      return <FiAlertTriangle className="h-4 w-4" />;
    case "laptops":
      return <FiCpu className="h-4 w-4" />;
    case "screenshots":
      return <FiCamera className="h-4 w-4" />;
    case "evidence":
      return <FiFolder className="h-4 w-4" />;
    case "accounts":
      return <FiShield className="h-4 w-4" />;
    case "checker":
      return <FiCheckCircle className="h-4 w-4" />;
    case "audit":
      return <FiFileText className="h-4 w-4" />;
    case "settings":
      return <FiSettings className="h-4 w-4" />;
    case "companies":
      return <FiBriefcase className="h-4 w-4" />;
  }
}

export function AppShell({
  role,
  email,
  children,
}: {
  role: "SUPER_ADMIN" | "COMPANY_ADMIN";
  email: string;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [avatarFailed, setAvatarFailed] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const nav = role === "SUPER_ADMIN" ? SUPER_NAV : COMPANY_NAV;
  const avatarUrl = `https://unavatar.io/${encodeURIComponent(email)}?fallback=false`;
  const initial = (email.trim()[0] ?? "U").toUpperCase();

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }

  return (
    <div className="min-h-screen flex bg-[#070b10] text-slate-100">
      {/* Twitter/X-style responsive sidebar: icon rail on sm/md (or zoom), full labels on lg+ */}
      <aside className="hidden sm:flex sm:w-16 lg:w-60 flex-col border-r border-[#1f2b3b] bg-[#0d131c] transition-all">
        <div className="h-14 flex items-center justify-center lg:justify-start gap-2.5 px-3 lg:px-5 border-b border-[#1f2b3b]">
          <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-emerald-500 shadow-[0_0_10px_#10b981]" />
          <span className="hidden lg:inline font-semibold tracking-tight text-sm">OfficeGuard</span>
        </div>

        <nav className="flex-1 p-2 lg:p-3 space-y-1">
          {nav.map((item) => {
            const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                href={item.href}
                title={item.label}
                className={`flex items-center justify-center lg:justify-start gap-3 px-2 lg:px-3 py-2.5 lg:py-2 rounded-lg text-sm transition-colors ${
                  active
                    ? "bg-emerald-500/15 text-emerald-300 border border-emerald-500/30"
                    : "text-slate-400 hover:text-slate-100 hover:bg-[#141d29]"
                }`}
              >
                <span className="shrink-0">
                  <NavIcon name={item.icon} />
                </span>
                <span className="hidden lg:inline truncate">{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="p-2 lg:p-3 border-t border-[#1f2b3b]">
          <div className="hidden lg:block px-3 py-2 text-xs text-slate-400 truncate">{email}</div>
          <button
            onClick={handleLogout}
            title="Sign out"
            className="w-full flex items-center justify-center lg:justify-start gap-2.5 px-2 lg:px-3 py-2 rounded-lg text-sm text-slate-400 hover:text-red-400 hover:bg-red-500/10 transition-colors cursor-pointer"
          >
            <FiLogOut className="h-4 w-4 shrink-0" />
            <span className="hidden lg:inline">Sign out</span>
          </button>
        </div>
      </aside>

      {/* Mobile Drawer (< sm) */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 sm:hidden flex">
          <div className="fixed inset-0 bg-black/70" onClick={() => setMobileOpen(false)} />
          <aside className="relative w-64 bg-[#0d131c] border-r border-[#1f2b3b] flex flex-col z-10">
            <div className="h-14 flex items-center justify-between px-4 border-b border-[#1f2b3b]">
              <span className="font-semibold text-sm flex items-center gap-2">
                <span className="h-2 w-2 rounded-full bg-emerald-500" />
                OfficeGuard
              </span>
              <button onClick={() => setMobileOpen(false)} className="p-1.5 text-slate-400">
                <FiX className="h-5 w-5" />
              </button>
            </div>
            <nav className="flex-1 p-3 space-y-1">
              {nav.map((item) => {
                const active = pathname === item.href;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileOpen(false)}
                    className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm ${
                      active ? "bg-emerald-500/15 text-emerald-300" : "text-slate-300"
                    }`}
                  >
                    <NavIcon name={item.icon} />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </nav>
            <div className="p-3 border-t border-[#1f2b3b]">
              <button
                onClick={handleLogout}
                className="w-full flex items-center gap-2 px-3 py-2 text-sm text-red-400"
              >
                <FiLogOut className="h-4 w-4" />
                <span>Sign out</span>
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-14 border-b border-[#1f2b3b] bg-[#0d131c]/80 backdrop-blur flex items-center justify-between gap-3 px-4 md:px-6">
          <div className="flex items-center gap-3 shrink-0">
            <button
              onClick={() => setMobileOpen(true)}
              className="sm:hidden p-1.5 rounded-md text-slate-300 hover:bg-[#141d29]"
              aria-label="Open menu"
            >
              <FiMenu className="h-5 w-5" />
            </button>
            <span className="hidden md:inline text-xs font-mono uppercase tracking-wider text-slate-400">
              {role === "SUPER_ADMIN" ? "Super Admin" : "Control Room"}
            </span>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              const q = searchQuery.trim();
              const target = role === "SUPER_ADMIN" ? "/admin" : "/alerts";
              router.push(q ? `${target}?q=${encodeURIComponent(q)}` : target);
            }}
            className="flex-1 max-w-xs mx-auto"
          >
            <div className="relative">
              <FiSearch className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={role === "SUPER_ADMIN" ? "Search companies..." : "Search alerts, laptops..."}
                className="w-full rounded-lg border border-[#1f2b3b] bg-[#070b10] pl-8 pr-3 py-1.5 text-xs text-slate-200 placeholder:text-slate-500 focus:outline-none focus:border-emerald-500/60"
              />
            </div>
          </form>
          <div className="relative">
            <button
              onClick={() => setMenuOpen((o) => !o)}
              title="Account menu"
              className="rounded-full border border-[#1f2b3b] hover:border-emerald-500/50 p-0.5 transition-colors cursor-pointer block"
            >
              {!avatarFailed ? (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  src={avatarUrl}
                  alt="Account"
                  onError={() => setAvatarFailed(true)}
                  className="h-8 w-8 rounded-full object-cover bg-[#070b10]"
                />
              ) : (
                <span className="h-8 w-8 rounded-full bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 flex items-center justify-center text-xs font-semibold">
                  {initial}
                </span>
              )}
            </button>

            {menuOpen && (
              <>
                <div className="fixed inset-0 z-40" onClick={() => setMenuOpen(false)} />
                <div className="absolute right-0 mt-2 w-40 rounded-lg border border-[#1f2b3b] bg-[#0d131c] shadow-xl py-1 z-50">
                  <button
                    onClick={() => {
                      setMenuOpen(false);
                      void handleLogout();
                    }}
                    className="w-full flex items-center gap-2 px-3 py-2 text-xs text-red-400 hover:bg-red-500/10 cursor-pointer"
                  >
                    <FiLogOut className="h-3.5 w-3.5" />
                    <span>Logout</span>
                  </button>
                </div>
              </>
            )}
          </div>
        </header>

        <main className="flex-1 p-4 md:p-6 max-w-7xl w-full mx-auto">{children}</main>
      </div>
    </div>
  );
}
