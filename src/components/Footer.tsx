import Link from "next/link";
import { Leaf, ShieldAlert } from "lucide-react";

export function Footer() {
  return (
    <footer className="border-t border-emerald-950/10 bg-slate-950 text-slate-300">
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="grid gap-8 md:grid-cols-3">
          <div>
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-600 text-white">
                <Leaf className="h-4 w-4" />
              </div>
              <div>
                <p className="text-sm font-bold text-white">KARACHI CLEAN HUB</p>
                <p className="text-xs text-emerald-400">AI Smart Waste Management</p>
              </div>
            </div>
            <p className="mt-3 text-xs leading-relaxed text-slate-400">
              Built with Next.js, Supabase PostgreSQL, Edge Functions, and server-side Google Gemini
              multimodal AI. Helping Karachi citizens report, segregate, recycle, and track waste
              responsibly.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-4 text-xs">
            <div className="space-y-2">
              <p className="font-semibold uppercase tracking-wider text-slate-200">Citizen Tools</p>
              <Link href="/report" className="block hover:text-emerald-400">Report Garbage</Link>
              <Link href="/detect" className="block hover:text-emerald-400">AI Waste Scanner</Link>
              <Link href="/recycle" className="block hover:text-emerald-400">Recycling Advisor</Link>
              <Link href="/track" className="block hover:text-emerald-400">Track Complaint</Link>
            </div>
            <div className="space-y-2">
              <p className="font-semibold uppercase tracking-wider text-slate-200">Municipal Ops</p>
              <Link href="/admin" className="block hover:text-emerald-400">Admin Review Queue</Link>
              <Link href="/admin/ai-insights" className="block hover:text-emerald-400">AI Insights Dashboard</Link>
            </div>
          </div>

          <div className="rounded-xl border border-emerald-500/20 bg-emerald-950/40 p-4 text-xs">
            <div className="flex items-center gap-2 font-semibold text-emerald-300">
              <ShieldAlert className="h-4 w-4 shrink-0" />
              Responsible AI Governance
            </div>
            <p className="mt-2 leading-relaxed text-slate-300">
              AI recommendations are strictly advisory. Every citizen complaint requires human
              administrator review before official approval, scheduling, or resolution. All reports
              strictly reflect stored database records.
            </p>
          </div>
        </div>

        <div className="mt-8 border-t border-slate-800 pt-5 flex flex-col sm:flex-row items-center justify-between gap-2 text-[11px] text-slate-500">
          <span>© {new Date().getFullYear()} Karachi Clean Hub · Smart City Hackathon Platform</span>
          <span>Powered by Google Gemini API (Server-Side Secure Integration)</span>
        </div>
      </div>
    </footer>
  );
}
