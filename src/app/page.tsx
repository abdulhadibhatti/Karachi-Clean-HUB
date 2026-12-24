import Link from "next/link";
import {
  ScanLine,
  FilePlus2,
  Bot,
  Route,
  Flame,
  Recycle,
  FileText,
  Sparkles,
  ArrowRight,
  ShieldCheck,
  Search,
  MapPin,
  Database,
  CheckCircle2,
} from "lucide-react";
import { SystemStatusBanner } from "@/components/SystemStatusBanner";
import { HomeLiveKPIs } from "@/components/HomeLiveKPIs";

export const dynamic = "force-dynamic";

const AI_MODULES = [
  {
    title: "AI Waste Image Recognition",
    desc: "Upload garbage photos for Gemini Vision classification across Plastic, Paper, Glass, Metal, Organic, Household, and Mixed Waste with disposal guidance.",
    href: "/detect",
    icon: ScanLine,
    badge: "Vision AI",
  },
  {
    title: "AI Complaint Analyzer",
    desc: "Automatically suggests waste category, urgency (Low/Medium/High), responsible department, summary, and recommended action for human admin review.",
    href: "/report",
    icon: FilePlus2,
    badge: "Advisory Triage",
  },
  {
    title: "CleanBot Multilingual Chat",
    desc: "Floating AI assistant supporting English, Urdu (اردو), and Roman Urdu for recycling tips, reporting help, and live database complaint tracking.",
    href: "/track",
    icon: Bot,
    badge: "EN · اردو · Roman",
  },
  {
    title: "Smart Collection Priorities",
    desc: "Analyzes stored complaint volumes, urgency, and repeat dumping points to recommend priority Karachi collection zones for municipal teams.",
    href: "/admin/ai-insights",
    icon: Route,
    badge: "Admin Ops",
  },
  {
    title: "Garbage Hotspot Analysis",
    desc: "Highlights repeated complaint locations and area-wise risk levels from historical database records — clearly separated from future predictions.",
    href: "/admin/ai-insights",
    icon: Flame,
    badge: "Historical Data",
  },
  {
    title: "AI Recycling Advisor",
    desc: "Upload an item photo or ask about any material to get separation steps, reuse ideas, and practical Karachi-friendly sustainability tips.",
    href: "/recycle",
    icon: Recycle,
    badge: "Multimodal",
  },
  {
    title: "AI Environmental Reports",
    desc: "Generates Daily and Weekly summaries, top categories, attention areas, and improvement plans strictly from actual database records.",
    href: "/admin/ai-insights",
    icon: FileText,
    badge: "DB-Grounded",
  },
  {
    title: "Human-in-the-Loop Admin",
    desc: "Dedicated AI Insights & Review Queue where administrators approve, override, schedule, or resolve complaints. AI never acts alone.",
    href: "/admin",
    icon: ShieldCheck,
    badge: "Governance",
  },
];

export default function HomePage() {
  return (
    <div className="space-y-16 pb-20">
      {/* HERO */}
      <section className="relative overflow-hidden border-b border-emerald-950/10 bg-gradient-to-br from-emerald-950 via-emerald-900 to-slate-950 text-white">
        <div className="absolute inset-0 bg-grid-civic opacity-20" />
        <div className="absolute -right-24 -top-24 h-96 w-96 rounded-full bg-emerald-400/20 blur-3xl" />
        <div className="absolute -left-24 bottom-0 h-80 w-80 rounded-full bg-teal-400/15 blur-3xl" />

        <div className="relative mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-22 lg:px-8">
          <div className="max-w-3xl space-y-6">
            <div className="inline-flex items-center gap-2 rounded-full border border-emerald-400/30 bg-emerald-500/15 px-3.5 py-1.5 text-xs font-semibold text-emerald-200">
              <Sparkles className="h-3.5 w-3.5" />
              Powered by Google Gemini Multimodal AI · Supabase Ready
            </div>

            <h1 className="text-4xl font-extrabold tracking-tight sm:text-5xl lg:text-6xl leading-[1.08]">
              Smarter, Cleaner{" "}
              <span className="bg-gradient-to-r from-emerald-300 via-teal-200 to-lime-200 bg-clip-text text-transparent">
                Karachi
              </span>{" "}
              Driven by Responsible AI
            </h1>

            <p className="text-base sm:text-lg leading-relaxed text-emerald-50/85 max-w-2xl">
              KARACHI CLEAN HUB combines AI waste image recognition, automated complaint triage,
              multilingual CleanBot guidance, recycling advice, hotspot analytics, and environmental
              reporting — with human municipal administrators always in control.
            </p>

            <div className="flex flex-wrap gap-3 pt-2">
              <Link
                href="/report"
                className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-5 py-3 text-sm font-semibold text-slate-950 shadow-glow transition hover:bg-emerald-400"
              >
                <FilePlus2 className="h-4 w-4" />
                Report Garbage Now
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/detect"
                className="inline-flex items-center gap-2 rounded-xl border border-white/25 bg-white/10 px-5 py-3 text-sm font-semibold text-white backdrop-blur transition hover:bg-white/20"
              >
                <ScanLine className="h-4 w-4" />
                Scan Waste with AI
              </Link>
              <Link
                href="/admin/ai-insights"
                className="inline-flex items-center gap-2 rounded-xl border border-emerald-400/30 bg-emerald-950/50 px-5 py-3 text-sm font-semibold text-emerald-200 transition hover:bg-emerald-900/60"
              >
                <Sparkles className="h-4 w-4" />
                AI Insights Dashboard
              </Link>
            </div>
          </div>

          {/* Live localStorage KPI Strip */}
          <HomeLiveKPIs />
        </div>
      </section>

      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-16">
        <SystemStatusBanner />

        {/* Core AI Modules Grid */}
        <section>
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-emerald-700">
                Core AI Platform Architecture
              </p>
              <h2 className="mt-1 text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
                AI Built Into Every Waste Management Workflow
              </h2>
            </div>
            <Link
              href="/track"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-emerald-700 hover:text-emerald-800"
            >
              <Search className="h-4 w-4" />
              Track an existing complaint
            </Link>
          </div>

          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {AI_MODULES.map((mod) => {
              const Icon = mod.icon;
              return (
                <Link
                  key={mod.title}
                  href={mod.href}
                  className="group flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:border-emerald-300 hover:shadow-soft"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 group-hover:bg-emerald-600 group-hover:text-white transition">
                        <Icon className="h-5 w-5" />
                      </div>
                      <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[10px] font-semibold text-slate-600">
                        {mod.badge}
                      </span>
                    </div>
                    <h3 className="mt-4 text-base font-bold text-slate-900 group-hover:text-emerald-800">
                      {mod.title}
                    </h3>
                    <p className="mt-2 text-xs leading-relaxed text-slate-600">{mod.desc}</p>
                  </div>
                  <div className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                    Open tool
                    <ArrowRight className="h-3.5 w-3.5 transition group-hover:translate-x-0.5" />
                  </div>
                </Link>
              );
            })}
          </div>
        </section>

        {/* How Responsible AI Works */}
        <section className="rounded-3xl border border-emerald-950/10 bg-white p-6 sm:p-10 shadow-soft">
          <div className="grid gap-8 lg:grid-cols-2 items-center">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-emerald-700">
                Trust & Transparency
              </p>
              <h2 className="mt-1 text-2xl sm:text-3xl font-bold text-slate-900">
                Real Gemini API · Zero Fabricated Data
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-slate-600">
                Every AI output in Karachi Clean Hub is generated securely on the server via
                Next.js API routes (with matching Supabase Edge Functions provided). API keys are
                never exposed in the browser.
              </p>
              <ul className="mt-5 space-y-2.5 text-sm text-slate-700">
                {[
                  "AI never approves, schedules, or resolves citizen complaints on its own",
                  "Confidence scores are shown only when genuinely supported by the model",
                  "Historical hotspot analyses are clearly separated from future predictions",
                  "Daily & weekly environmental reports use actual database records only",
                  "Clear fallback messages appear if Gemini API is unconfigured or rate-limited",
                ].map((item) => (
                  <li key={item} className="flex items-start gap-2.5">
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 mt-0.5" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="rounded-2xl bg-slate-50 p-5 border border-slate-200">
                <Database className="h-6 w-6 text-emerald-700" />
                <h3 className="mt-3 text-sm font-bold text-slate-900">Supabase PostgreSQL Ready</h3>
                <p className="mt-1 text-xs text-slate-600 leading-relaxed">
                  Complete SQL schema with RLS policies, indexes, seed script, and 5 Deno Edge
                  Functions under <code className="font-mono">supabase/</code>.
                </p>
              </div>
              <div className="rounded-2xl bg-slate-50 p-5 border border-slate-200">
                <MapPin className="h-6 w-6 text-emerald-700" />
                <h3 className="mt-3 text-sm font-bold text-slate-900">Built for Karachi</h3>
                <p className="mt-1 text-xs text-slate-600 leading-relaxed">
                  Covers Saddar, Clifton, Gulshan-e-Iqbal, Korangi, Lyari, Malir, Orangi, North
                  Nazimabad, PECHS, DHA, Landhi, and more.
                </p>
              </div>
              <div className="sm:col-span-2 rounded-2xl bg-gradient-to-r from-emerald-600 to-teal-700 p-5 text-white">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <h3 className="text-sm font-bold">Ready to explore the Admin Demo?</h3>
                    <p className="mt-1 text-xs text-emerald-100">
                      Review citizen complaints, inspect AI triage suggestions, or load explicitly
                      labeled sample Karachi data inside the Admin Dashboard.
                    </p>
                  </div>
                  <Link
                    href="/admin"
                    className="rounded-xl bg-white px-4 py-2 text-xs font-bold text-emerald-800 hover:bg-emerald-50"
                  >
                    Open Admin Panel
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
