"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import {
  Leaf,
  Menu,
  X,
  ScanLine,
  FilePlus2,
  Search,
  Recycle,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { cn } from "@/lib/ui";
import type { SystemStatus } from "@/lib/types";

const NAV_LINKS = [
  { href: "/report", label: "Report Garbage", icon: FilePlus2 },
  { href: "/detect", label: "AI Scanner", icon: ScanLine },
  { href: "/recycle", label: "Recycling Advisor", icon: Recycle },
  { href: "/track", label: "Track", icon: Search },
  { href: "/admin", label: "Admin", icon: ShieldCheck },
  { href: "/admin/ai-insights", label: "AI Insights", icon: Sparkles },
];

export function Navbar() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState<SystemStatus | null>(null);

  useEffect(() => {
    fetch("/api/status")
      .then((r) => r.json())
      .then((data) => setStatus(data))
      .catch(() => setStatus(null));
  }, []);

  return (
    <header className="sticky top-0 z-40 border-b border-emerald-950/10 bg-white/85 backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 sm:px-6 lg:px-8">
        <Link href="/" className="flex items-center gap-2.5 group">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-600 to-teal-800 text-white shadow-soft transition group-hover:scale-105">
            <Leaf className="h-5 w-5" />
          </div>
          <div className="leading-tight">
            <div className="text-sm font-bold tracking-tight text-slate-900">
              KARACHI CLEAN HUB
            </div>
            <div className="text-[11px] font-medium text-emerald-700">
              AI Smart Waste Platform
            </div>
          </div>
        </Link>

        <nav className="hidden lg:flex items-center gap-1">
          {NAV_LINKS.map((item) => {
            const Icon = item.icon;
            const active =
              item.href === "/"
                ? pathname === "/"
                : item.href === "/admin"
                  ? pathname === "/admin"
                  : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium transition",
                  active
                    ? "bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200"
                    : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                )}
              >
                <Icon className="h-4 w-4" />
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="hidden sm:flex items-center gap-2">
          {status && (
            <>
              <span
                title={
                  status.localDemoMode
                    ? "Running in Local Demo Mode using browser localStorage (Supabase not required)"
                    : "Connected to Supabase PostgreSQL"
                }
                className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-semibold text-slate-700"
              >
                {status.localDemoMode ? "Local Demo" : "Supabase"}
              </span>
              <span
                title={
                  status.geminiConfigured
                    ? `Connected to ${status.geminiModel}`
                    : "Set GEMINI_API_KEY in .env to activate live Gemini AI"
                }
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold",
                  status.geminiConfigured
                    ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                    : "border-amber-200 bg-amber-50 text-amber-800"
                )}
              >
                <span
                  className={cn(
                    "h-1.5 w-1.5 rounded-full",
                    status.geminiConfigured ? "bg-emerald-500 animate-pulse-soft" : "bg-amber-500"
                  )}
                />
                {status.geminiConfigured ? "Gemini Live" : "AI Key Pending"}
              </span>
            </>
          )}
        </div>

        <button
          onClick={() => setOpen((v) => !v)}
          className="lg:hidden rounded-lg p-2 text-slate-700 hover:bg-slate-100"
          aria-label="Toggle navigation menu"
        >
          {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {open && (
        <div className="border-t border-slate-200 bg-white px-4 py-3 lg:hidden">
          <div className="grid gap-1">
            {NAV_LINKS.map((item) => {
              const Icon = item.icon;
              const active = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setOpen(false)}
                  className={cn(
                    "flex items-center gap-2 rounded-lg px-3 py-2.5 text-sm font-medium",
                    active ? "bg-emerald-50 text-emerald-800" : "text-slate-700 hover:bg-slate-100"
                  )}
                >
                  <Icon className="h-4 w-4" />
                  {item.label}
                </Link>
              );
            })}
          </div>
        </div>
      )}
    </header>
  );
}
