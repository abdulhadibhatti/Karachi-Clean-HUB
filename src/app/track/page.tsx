"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  Search,
  Loader2,
  MapPin,
  Clock,
  Sparkles,
  ShieldCheck,
  AlertCircle,
  CheckCircle2,
} from "lucide-react";
import { STATUS_LABELS, type Complaint } from "@/lib/types";
import { getLocalComplaint } from "@/lib/local-store";
import { STATUS_STYLES, URGENCY_STYLES, WASTE_CATEGORY_STYLES, formatDate, cn } from "@/lib/ui";

function TrackContent() {
  const searchParams = useSearchParams();
  const initialId = searchParams.get("id") ?? "";
  const [trackingId, setTrackingId] = useState(initialId);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [complaint, setComplaint] = useState<Complaint | null>(null);

  async function lookup(idToFind: string) {
    const clean = idToFind.trim();
    if (!clean) return;
    setLoading(true);
    setError(null);
    setComplaint(null);

    try {
      const localHit = getLocalComplaint(clean);
      if (localHit) {
        setComplaint(localHit);
        return;
      }

      // Fallback check against server API (in case record was created externally)
      const res = await fetch(`/api/complaints/${encodeURIComponent(clean)}`);
      const data = await res.json();
      if (!res.ok) {
        setError(
          data.error ||
            "No complaint found with that Tracking ID in your localStorage or server store."
        );
        return;
      }
      setComplaint(data.complaint);
    } catch {
      setError("No complaint found with that Tracking ID.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (initialId) lookup(initialId);
  }, [initialId]);

  const timelineSteps = complaint
    ? [
        {
          label: "Citizen Complaint Submitted",
          done: true,
          detail: formatDate(complaint.created_at),
        },
        {
          label: "AI Advisory Analysis",
          done: complaint.ai_status === "completed",
          detail:
            complaint.ai_status === "completed"
              ? `Completed (${complaint.ai_analysis?.model_name ?? "Gemini"})`
              : complaint.ai_status === "unavailable"
                ? "AI key not configured — routed manually"
                : "Pending / manual review",
        },
        {
          label: "Human Administrator Review",
          done: Boolean(complaint.reviewed_at),
          detail: complaint.reviewed_at
            ? `Reviewed by ${complaint.reviewed_by} · ${formatDate(complaint.reviewed_at)}`
            : "Awaiting human review",
        },
        {
          label: "Official Resolution",
          done: complaint.status === "resolved",
          detail: STATUS_LABELS[complaint.status],
        },
      ]
    : [];

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 lg:px-8 space-y-8">
      <div>
        <p className="text-xs font-bold uppercase tracking-wider text-emerald-700">
          Real-Time Database Lookup
        </p>
        <h1 className="mt-1 text-3xl font-extrabold tracking-tight text-slate-900">
          Track Your Complaint
        </h1>
        <p className="mt-2 text-sm text-slate-600">
          Enter your Tracking ID (e.g.{" "}
          <code className="rounded bg-slate-200 px-1.5 py-0.5 font-mono text-xs">
            KCH-2026-...
          </code>{" "}
          or{" "}
          <code className="rounded bg-slate-200 px-1.5 py-0.5 font-mono text-xs">
            KCH-SAMPLE-001
          </code>{" "}
          if sample data is loaded) to view official human-verified status.
        </p>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          lookup(trackingId);
        }}
        className="flex flex-col sm:flex-row gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-soft"
      >
        <div className="relative flex-1">
          <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={trackingId}
            onChange={(e) => setTrackingId(e.target.value)}
            placeholder="Enter Tracking ID (KCH-...)"
            className="w-full rounded-xl border border-slate-200 bg-slate-50 pl-10 pr-4 py-3 text-sm font-mono focus:border-emerald-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-200"
          />
        </div>
        <button
          type="submit"
          disabled={loading || !trackingId.trim()}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-6 py-3 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-45"
        >
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
          Track Status
        </button>
      </form>

      {error && (
        <div className="flex items-start gap-2.5 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
          <AlertCircle className="h-5 w-5 shrink-0 text-rose-600 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {complaint && (
        <div className="rounded-3xl border border-slate-200 bg-white p-6 sm:p-8 shadow-soft space-y-6 animate-fade-up">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-5">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-lg font-extrabold text-slate-900">
                  {complaint.tracking_id}
                </span>
                {complaint.is_sample && (
                  <span className="rounded-full bg-purple-50 border border-purple-200 px-2.5 py-0.5 text-[10px] font-bold text-purple-700">
                    SAMPLE DEMO DATA
                  </span>
                )}
              </div>
              <div className="mt-1.5 flex flex-wrap items-center gap-4 text-xs text-slate-500">
                <span className="inline-flex items-center gap-1">
                  <MapPin className="h-3.5 w-3.5" />
                  {complaint.area} · {complaint.landmark}
                </span>
                <span className="inline-flex items-center gap-1">
                  <Clock className="h-3.5 w-3.5" />
                  {formatDate(complaint.created_at)}
                </span>
              </div>
            </div>

            <span
              className={cn(
                "inline-flex items-center rounded-full border px-3.5 py-1.5 text-xs font-bold",
                STATUS_STYLES[complaint.status]
              )}
            >
              {STATUS_LABELS[complaint.status]}
            </span>
          </div>

          <p className="text-sm text-slate-700 leading-relaxed bg-slate-50 rounded-2xl p-4 border border-slate-100">
            {complaint.description}
          </p>

          {/* Timeline */}
          <div className="grid gap-3 sm:grid-cols-4">
            {timelineSteps.map((step, i) => (
              <div
                key={step.label}
                className={cn(
                  "rounded-xl border p-3.5",
                  step.done
                    ? "border-emerald-200 bg-emerald-50/50"
                    : "border-slate-200 bg-slate-50/70"
                )}
              >
                <div className="flex items-center gap-2">
                  <span
                    className={cn(
                      "flex h-6 w-6 items-center justify-center rounded-full text-[11px] font-bold",
                      step.done ? "bg-emerald-600 text-white" : "bg-slate-200 text-slate-500"
                    )}
                  >
                    {step.done ? <CheckCircle2 className="h-3.5 w-3.5" /> : i + 1}
                  </span>
                  <span className="text-xs font-bold text-slate-900">{step.label}</span>
                </div>
                <p className="mt-2 text-[11px] text-slate-600">{step.detail}</p>
              </div>
            ))}
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            {/* Official Admin Values */}
            <div className="rounded-2xl border border-slate-200 p-4 space-y-2.5">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-700">
                <ShieldCheck className="h-4 w-4 text-emerald-600" />
                Official Admin Decision
              </div>
              <div className="text-xs space-y-1.5 text-slate-700">
                <p>
                  <strong>Category:</strong> {complaint.official_category ?? "Pending admin confirmation"}
                </p>
                <p>
                  <strong>Urgency:</strong> {complaint.official_urgency ?? "Pending admin confirmation"}
                </p>
                <p>
                  <strong>Department:</strong> {complaint.official_department ?? "Not assigned yet"}
                </p>
                {complaint.admin_notes && (
                  <p className="rounded-lg bg-slate-50 p-2.5 text-slate-700 border border-slate-100 mt-2">
                    <strong>Admin Notes:</strong> {complaint.admin_notes}
                  </p>
                )}
              </div>
            </div>

            {/* AI Advisory */}
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50/30 p-4 space-y-2.5">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-emerald-800">
                <Sparkles className="h-4 w-4 text-emerald-600" />
                AI Advisory Analysis
              </div>
              {complaint.ai_analysis ? (
                <div className="text-xs space-y-2 text-slate-700">
                  <div className="flex flex-wrap gap-2">
                    <span
                      className={cn(
                        "rounded-full border px-2 py-0.5 font-semibold",
                        WASTE_CATEGORY_STYLES[complaint.ai_analysis.suggested_category].badge
                      )}
                    >
                      {complaint.ai_analysis.suggested_category}
                    </span>
                    <span
                      className={cn(
                        "rounded-full border px-2 py-0.5 font-semibold",
                        URGENCY_STYLES[complaint.ai_analysis.urgency_level]
                      )}
                    >
                      {complaint.ai_analysis.urgency_level}
                    </span>
                  </div>
                  <p>{complaint.ai_analysis.summary}</p>
                  <p className="text-[11px] text-slate-500">
                    Review status: <strong>{complaint.ai_analysis.human_review_status.replace("_", " ")}</strong>
                  </p>
                </div>
              ) : (
                <p className="text-xs text-slate-500">
                  No AI analysis stored for this complaint yet.
                </p>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function TrackPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-4xl px-4 py-16 text-center text-sm text-slate-500">
          Loading complaint tracker...
        </div>
      }
    >
      <TrackContent />
    </Suspense>
  );
}
