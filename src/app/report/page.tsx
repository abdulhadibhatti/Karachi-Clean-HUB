"use client";

import { useState } from "react";
import Link from "next/link";
import {
  FilePlus2,
  Loader2,
  CheckCircle2,
  AlertTriangle,
  Sparkles,
  ShieldCheck,
  Search,
  Copy,
  Check,
  ScanLine,
} from "lucide-react";
import { KARACHI_AREAS, WASTE_CATEGORIES, type Complaint, type WasteCategory } from "@/lib/types";
import { URGENCY_STYLES, WASTE_CATEGORY_STYLES, cn } from "@/lib/ui";
import { WasteScanner } from "@/components/WasteScanner";
import { SystemStatusBanner } from "@/components/SystemStatusBanner";
import {
  createLocalComplaint,
  saveLocalComplaintAnalysis,
  updateLocalComplaintAiStatus,
} from "@/lib/local-store";

export default function ReportPage() {
  const [citizenName, setCitizenName] = useState("");
  const [citizenContact, setCitizenContact] = useState("");
  const [area, setArea] = useState("Saddar");
  const [landmark, setLandmark] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState<WasteCategory | "">("");

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [submitted, setSubmitted] = useState<{
    complaint: Complaint;
    aiAvailable: boolean;
    aiMessage: string | null;
  } | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (landmark.trim().length < 3) {
      setError("Please provide a specific landmark or street (at least 3 characters).");
      return;
    }
    if (description.trim().length < 10) {
      setError("Please describe the garbage issue in at least 10 characters.");
      return;
    }

    setSubmitting(true);

    try {
      const selectedArea = KARACHI_AREAS.find((a) => a.name === area);
      const localComplaint = createLocalComplaint({
        citizen_name: citizenName.trim() || "Anonymous Citizen",
        citizen_contact: citizenContact.trim() || null,
        area,
        district: selectedArea?.district ?? "Karachi",
        landmark,
        description,
        user_selected_category: category || null,
      });

      let aiAvailable = false;
      let aiMessage: string | null = null;
      let aiAnalysis = null;

      try {
        const res = await fetch("/api/ai/complaint-analyze", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            complaintId: localComplaint.id,
            complaint: {
              id: localComplaint.id,
              area: localComplaint.area,
              district: localComplaint.district,
              landmark: localComplaint.landmark,
              description: localComplaint.description,
              user_selected_category: localComplaint.user_selected_category,
            },
          }),
        });
        const data = await res.json();
        if (res.ok && data.available && data.analysis) {
          aiAnalysis = saveLocalComplaintAnalysis({
            complaint_id: localComplaint.id,
            suggested_category: data.analysis.suggested_category,
            urgency_level: data.analysis.urgency_level,
            responsible_department: data.analysis.responsible_department,
            summary: data.analysis.summary,
            recommended_action: data.analysis.recommended_action,
            reasoning: data.analysis.reasoning ?? null,
            confidence_score: data.analysis.confidence_score ?? null,
            confidence_supported: Boolean(data.analysis.confidence_supported),
            model_name: data.analysis.model_name,
          });
          aiAvailable = true;
        } else {
          aiMessage =
            data.error ||
            "Gemini AI could not analyze this complaint right now. It is saved in localStorage for manual admin review.";
          updateLocalComplaintAiStatus(
            localComplaint.id,
            data.code === "NOT_CONFIGURED" ? "unavailable" : "error"
          );
        }
      } catch {
        aiMessage =
          "AI service could not be reached. Your complaint is safely saved in localStorage for manual admin review.";
        updateLocalComplaintAiStatus(localComplaint.id, "error");
      }

      setSubmitted({
        complaint: {
          ...localComplaint,
          ai_status: aiAvailable ? "completed" : aiMessage?.includes("not configured") ? "unavailable" : "error",
          ai_analysis: aiAnalysis,
        },
        aiAvailable,
        aiMessage,
      });
    } catch {
      setError("Unable to save complaint to localStorage. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  function copyTrackingId(id: string) {
    navigator.clipboard.writeText(id);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8 space-y-8">
      <div>
        <p className="text-xs font-bold uppercase tracking-wider text-emerald-700">
          Citizen Reporting Portal
        </p>
        <h1 className="mt-1 text-3xl font-extrabold tracking-tight text-slate-900">
          Report Garbage in Karachi
        </h1>
        <p className="mt-2 text-sm text-slate-600 max-w-2xl">
          Optionally scan a photo with Gemini Vision to identify waste types first, then submit your
          complaint. Our AI Complaint Analyzer prepares an advisory summary for a human municipal
          administrator to review.
        </p>
      </div>

      <SystemStatusBanner compact />

      {submitted ? (
        <div className="rounded-3xl border border-emerald-200 bg-white p-6 sm:p-8 shadow-soft space-y-6 animate-fade-up">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex items-start gap-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-700 shrink-0">
                <CheckCircle2 className="h-6 w-6" />
              </div>
              <div>
                <h2 className="text-xl font-bold text-slate-900">
                  Complaint Submitted Successfully
                </h2>
                <p className="mt-1 text-sm text-slate-600">
                  Your report is stored in the database and queued for{" "}
                  <strong>human administrator review</strong>.
                </p>
              </div>
            </div>
            <button
              onClick={() => copyTrackingId(submitted.complaint.tracking_id)}
              className="inline-flex items-center gap-2 rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-2 text-sm font-bold text-emerald-900 hover:bg-emerald-100"
            >
              <span className="font-mono">{submitted.complaint.tracking_id}</span>
              {copied ? <Check className="h-4 w-4 text-emerald-700" /> : <Copy className="h-4 w-4" />}
            </button>
          </div>

          {submitted.aiAvailable && submitted.complaint.ai_analysis ? (
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50/40 p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-sm font-bold text-emerald-900">
                  <Sparkles className="h-4 w-4 text-emerald-600" />
                  AI Complaint Analyzer Result (Advisory Only)
                </div>
                <span className="inline-flex items-center gap-1 rounded-full border border-amber-300 bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  Awaiting Human Admin Approval
                </span>
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                <div className="rounded-xl bg-white p-3.5 border border-emerald-100">
                  <p className="text-[11px] uppercase tracking-wider text-slate-500 font-semibold">
                    Suggested Category
                  </p>
                  <span
                    className={cn(
                      "mt-1.5 inline-flex rounded-full border px-2.5 py-0.5 text-xs font-semibold",
                      WASTE_CATEGORY_STYLES[submitted.complaint.ai_analysis.suggested_category].badge
                    )}
                  >
                    {submitted.complaint.ai_analysis.suggested_category}
                  </span>
                </div>
                <div className="rounded-xl bg-white p-3.5 border border-emerald-100">
                  <p className="text-[11px] uppercase tracking-wider text-slate-500 font-semibold">
                    Detected Urgency
                  </p>
                  <span
                    className={cn(
                      "mt-1.5 inline-flex rounded-full border px-2.5 py-0.5 text-xs font-semibold",
                      URGENCY_STYLES[submitted.complaint.ai_analysis.urgency_level]
                    )}
                  >
                    {submitted.complaint.ai_analysis.urgency_level} Priority
                  </span>
                </div>
                <div className="rounded-xl bg-white p-3.5 border border-emerald-100">
                  <p className="text-[11px] uppercase tracking-wider text-slate-500 font-semibold">
                    Suggested Department
                  </p>
                  <p className="mt-1.5 text-xs font-bold text-slate-800">
                    {submitted.complaint.ai_analysis.responsible_department}
                  </p>
                </div>
              </div>

              <div className="grid gap-3 md:grid-cols-2">
                <div className="rounded-xl bg-white p-4 border border-emerald-100">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    Short Complaint Summary
                  </p>
                  <p className="mt-1.5 text-sm text-slate-800 leading-relaxed">
                    {submitted.complaint.ai_analysis.summary}
                  </p>
                </div>
                <div className="rounded-xl bg-white p-4 border border-emerald-100">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    Recommended Action for Admin
                  </p>
                  <p className="mt-1.5 text-sm text-slate-800 leading-relaxed">
                    {submitted.complaint.ai_analysis.recommended_action}
                  </p>
                </div>
              </div>
              <p className="text-[11px] text-slate-500">
                Model: {submitted.complaint.ai_analysis.model_name} · Note: AI cannot approve or
                resolve complaints; official status remains <strong>Pending Admin Review</strong>.
              </p>
            </div>
          ) : (
            <div className="flex items-start gap-2.5 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">
              <AlertTriangle className="h-5 w-5 shrink-0 text-amber-600 mt-0.5" />
              <div>
                <p className="font-semibold">Complaint Saved — AI Analysis Unavailable</p>
                <p className="mt-0.5 text-xs text-amber-900">
                  {submitted.aiMessage ||
                    "Gemini AI was unavailable during submission. Your complaint is safely saved and will be reviewed manually by an administrator."}
                </p>
              </div>
            </div>
          )}

          <div className="flex flex-wrap gap-3">
            <Link
              href={`/track?id=${encodeURIComponent(submitted.complaint.tracking_id)}`}
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700"
            >
              <Search className="h-4 w-4" />
              Track Complaint
            </Link>
            <button
              onClick={() => {
                setSubmitted(null);
                setLandmark("");
                setDescription("");
                setCategory("");
              }}
              className="rounded-xl border border-slate-200 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              Submit Another Report
            </button>
          </div>
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-5">
          {/* Left: Complaint Form */}
          <form
            onSubmit={handleSubmit}
            className="lg:col-span-3 rounded-3xl border border-slate-200 bg-white p-6 sm:p-7 shadow-soft space-y-5"
          >
            <div className="flex items-center gap-2 border-b border-slate-100 pb-4">
              <FilePlus2 className="h-5 w-5 text-emerald-600" />
              <h2 className="text-lg font-bold text-slate-900">Complaint Details</h2>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Your Name (optional)
                </label>
                <input
                  type="text"
                  value={citizenName}
                  onChange={(e) => setCitizenName(e.target.value)}
                  placeholder="e.g. Bilal Ahmed"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm focus:border-emerald-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-200"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Phone / Email (optional)
                </label>
                <input
                  type="text"
                  value={citizenContact}
                  onChange={(e) => setCitizenContact(e.target.value)}
                  placeholder="For admin follow-up"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm focus:border-emerald-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-200"
                />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Karachi Area / Town *
                </label>
                <select
                  value={area}
                  onChange={(e) => setArea(e.target.value)}
                  required
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm focus:border-emerald-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-200"
                >
                  {KARACHI_AREAS.map((a) => (
                    <option key={a.name} value={a.name}>
                      {a.name} ({a.district})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Waste Category (or let AI suggest)
                </label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as WasteCategory | "")}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm focus:border-emerald-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-200"
                >
                  <option value="">Let AI suggest automatically</option>
                  {WASTE_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Specific Landmark / Street *
              </label>
              <input
                type="text"
                value={landmark}
                onChange={(e) => setLandmark(e.target.value)}
                required
                minLength={3}
                placeholder="e.g. Empress Market Gate 2, behind vegetable stalls"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm focus:border-emerald-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-200"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Describe the Garbage Issue *
              </label>
              <textarea
                rows={5}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                required
                minLength={10}
                placeholder="Describe what type of waste is dumped, how long it has been there, and whether it blocks a road, school, drain, or market..."
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm focus:border-emerald-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-200"
              />
              <p className="mt-1 text-[11px] text-slate-500">
                Tip: Mentioning details like &ldquo;near storm drain&rdquo; or &ldquo;school gate&rdquo;
                helps our AI urgency analyzer give accurate recommendations to admins.
              </p>
            </div>

            {error && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-xs text-rose-800">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-6 py-3 text-sm font-bold text-white shadow-soft transition hover:bg-emerald-700 disabled:opacity-50"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Submitting & Running AI Complaint Analyzer...
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4" />
                  Submit Complaint with AI Analysis
                </>
              )}
            </button>

            <p className="text-[11px] text-center text-slate-500">
              AI recommendations are strictly advisory and reviewed by a human administrator before
              official dispatch or resolution.
            </p>
          </form>

          {/* Right: Integrated AI Waste Image Recognition */}
          <div className="lg:col-span-2 rounded-3xl border border-emerald-200/80 bg-white p-6 shadow-soft space-y-4 h-fit">
            <div className="flex items-center gap-2">
              <ScanLine className="h-5 w-5 text-emerald-600" />
              <h2 className="text-base font-bold text-slate-900">
                Optional: Scan Garbage Photo First
              </h2>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              Upload a photo to automatically classify waste and auto-fill the complaint category &
              description.
            </p>
            <WasteScanner
              compact
              onResult={({ result }) => {
                setCategory(result.primary_waste_type);
                if (!description.trim()) {
                  setDescription(result.summary);
                }
              }}
            />
          </div>
        </div>
      )}
    </div>
  );
}
