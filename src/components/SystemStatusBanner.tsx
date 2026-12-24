"use client";

import { useEffect, useState } from "react";
import { CheckCircle2, Database, HardDrive, KeyRound } from "lucide-react";
import type { SystemStatus } from "@/lib/types";

export function SystemStatusBanner({ compact = false }: { compact?: boolean }) {
  const [status, setStatus] = useState<SystemStatus | null>(null);

  useEffect(() => {
    fetch("/api/status")
      .then((r) => r.json())
      .then((d) => setStatus(d))
      .catch(() => {});
  }, []);

  if (!status) return null;

  if (status.geminiConfigured && compact) {
    return null;
  }

  return (
    <div
      className={`rounded-xl border px-4 py-3 text-xs sm:text-sm ${
        status.geminiConfigured
          ? "border-emerald-200 bg-emerald-50/80 text-emerald-900"
          : "border-amber-200 bg-amber-50/90 text-amber-950"
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 font-medium">
          {status.geminiConfigured ? (
            <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
          ) : (
            <KeyRound className="h-4 w-4 text-amber-600 shrink-0" />
          )}
          <span>
            {status.geminiConfigured ? (
              <>
                Live AI Active via <strong>{status.geminiModel}</strong> (server-side secured).
              </>
            ) : (
              <>
                <strong>Gemini API key not configured yet.</strong> Add{" "}
                <code className="rounded bg-amber-100 px-1.5 py-0.5 font-mono text-xs">
                  GEMINI_API_KEY
                </code>{" "}
                to <code className="rounded bg-amber-100 px-1.5 py-0.5 font-mono text-xs">.env</code>{" "}
                to enable real AI results. No fake AI outputs are generated.
              </>
            )}
          </span>
        </div>

        <span className="inline-flex items-center gap-1.5 rounded-full bg-white/85 px-2.5 py-1 text-[11px] font-semibold border border-emerald-200/70 text-emerald-800">
          {status.supabaseConfigured && !status.localDemoMode ? (
            <>
              <Database className="h-3.5 w-3.5 text-emerald-600" />
              Supabase Connected
            </>
          ) : (
            <>
              <HardDrive className="h-3.5 w-3.5 text-emerald-600" />
              Local Demo Mode (localStorage)
            </>
          )}
        </span>
      </div>
    </div>
  );
}
