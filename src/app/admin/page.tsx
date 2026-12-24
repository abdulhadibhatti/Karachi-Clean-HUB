"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ShieldCheck,
  Sparkles,
  Loader2,
  Database,
  Trash2,
  Search,
  RefreshCw,
  AlertTriangle,
  CheckCircle2,
  ArrowRight,
} from "lucide-react";
import {
  COMPLAINT_STATUSES,
  KARACHI_AREAS,
  STATUS_LABELS,
  URGENCY_LEVELS,
  WASTE_CATEGORIES,
  type Complaint,
  type ComplaintStatus,
  type UrgencyLevel,
  type WasteCategory,
} from "@/lib/types";
import { STATUS_STYLES, URGENCY_STYLES, WASTE_CATEGORY_STYLES, formatDate, cn } from "@/lib/ui";
import { SystemStatusBanner } from "@/components/SystemStatusBanner";
import {
  clearLocalSampleData,
  deleteLocalComplaint,
  listLocalComplaints,
  loadLocalSampleData,
  reviewLocalComplaintByAdmin,
  saveLocalComplaintAnalysis,
  STORE_UPDATED_EVENT,
  updateLocalComplaintAiStatus,
} from "@/lib/local-store";

export default function AdminDashboardPage() {
  const [complaints, setComplaints] = useState<Complaint[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [areaFilter, setAreaFilter] = useState("all");
  const [selected, setSelected] = useState<Complaint | null>(null);

  // Admin review form state
  const [reviewerName, setReviewerName] = useState("Municipal Supervisor");
  const [reviewStatus, setReviewStatus] = useState<ComplaintStatus>("under_review");
  const [officialCategory, setOfficialCategory] = useState<WasteCategory | "">("");
  const [officialUrgency, setOfficialUrgency] = useState<UrgencyLevel | "">("");
  const [officialDepartment, setOfficialDepartment] = useState("");
  const [adminNotes, setAdminNotes] = useState("");
  const [humanReviewDecision, setHumanReviewDecision] = useState<"accepted" | "modified" | "dismissed">("accepted");

  const [saving, setSaving] = useState(false);
  const [analyzingId, setAnalyzingId] = useState<string | null>(null);
  const [seeding, setSeeding] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  function fetchComplaints() {
    setLoading(true);
    try {
      const rows = listLocalComplaints({
        status: statusFilter,
        area: areaFilter,
        search: search.trim() || undefined,
      });
      setComplaints(rows);
      if (selected) {
        const refreshed = rows.find((c) => c.id === selected.id) ?? null;
        setSelected(refreshed);
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    fetchComplaints();
    window.addEventListener(STORE_UPDATED_EVENT, fetchComplaints);
    return () => window.removeEventListener(STORE_UPDATED_EVENT, fetchComplaints);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [statusFilter, areaFilter]);

  function openReview(c: Complaint) {
    setSelected(c);
    setReviewStatus(c.status);
    setOfficialCategory(c.official_category ?? c.ai_analysis?.suggested_category ?? c.user_selected_category ?? "");
    setOfficialUrgency(c.official_urgency ?? c.ai_analysis?.urgency_level ?? "Medium");
    setOfficialDepartment(c.official_department ?? c.ai_analysis?.responsible_department ?? "");
    setAdminNotes(c.admin_notes ?? "");
    setHumanReviewDecision(c.ai_analysis?.human_review_status === "modified" ? "modified" : "accepted");
    setFeedback(null);
  }

  function handleSaveReview(e: React.FormEvent) {
    e.preventDefault();
    if (!selected) return;
    setSaving(true);
    setFeedback(null);

    try {
      const updated = reviewLocalComplaintByAdmin(selected.id, {
        status: reviewStatus,
        official_category: officialCategory || null,
        official_urgency: officialUrgency || null,
        official_department: officialDepartment.trim() || null,
        admin_notes: adminNotes.trim() || null,
        reviewed_by: reviewerName.trim() || "Admin",
        human_review_status: selected.ai_analysis ? humanReviewDecision : undefined,
      });
      if (!updated) {
        setFeedback({ type: "err", text: "Complaint record not found in localStorage." });
        return;
      }
      setFeedback({ type: "ok", text: `Official decision saved locally for ${selected.tracking_id}.` });
      fetchComplaints();
      setSelected(updated);
    } finally {
      setSaving(false);
    }
  }

  async function runAIAnalysis(complaintId: string) {
    const target = complaints.find((c) => c.id === complaintId) ?? selected;
    if (!target) return;
    setAnalyzingId(complaintId);
    setFeedback(null);
    try {
      const res = await fetch("/api/ai/complaint-analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          complaintId: target.id,
          complaint: {
            id: target.id,
            area: target.area,
            district: target.district,
            landmark: target.landmark,
            description: target.description,
            user_selected_category: target.user_selected_category,
          },
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.available || !data.analysis) {
        updateLocalComplaintAiStatus(
          target.id,
          data.code === "NOT_CONFIGURED" ? "unavailable" : "error"
        );
        setFeedback({
          type: "err",
          text: data.error || "Gemini AI unavailable for complaint analysis.",
        });
        fetchComplaints();
        return;
      }
      const savedAnalysis = saveLocalComplaintAnalysis({
        complaint_id: target.id,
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
      setFeedback({
        type: "ok",
        text: "AI advisory analysis completed and saved to localStorage. Review before official action.",
      });
      fetchComplaints();
      if (selected?.id === complaintId) {
        setOfficialCategory(savedAnalysis.suggested_category);
        setOfficialUrgency(savedAnalysis.urgency_level);
        setOfficialDepartment(savedAnalysis.responsible_department);
      }
    } catch {
      setFeedback({ type: "err", text: "Network error running AI analysis." });
    } finally {
      setAnalyzingId(null);
    }
  }

  function handleSeed(action: "load" | "clear") {
    setSeeding(true);
    setFeedback(null);
    try {
      if (action === "load") {
        const result = loadLocalSampleData();
        setFeedback({
          type: "ok",
          text: `Loaded ${result.inserted} explicitly tagged Sample Demo complaints into localStorage (is_sample = true).`,
        });
      } else {
        const result = clearLocalSampleData();
        setFeedback({
          type: "ok",
          text: `Removed ${result.removed} Sample Demo complaints from localStorage.`,
        });
        setSelected(null);
      }
      fetchComplaints();
    } finally {
      setSeeding(false);
    }
  }

  function handleDelete(id: string) {
    if (!confirm("Permanently delete this complaint record from localStorage?")) return;
    if (deleteLocalComplaint(id)) {
      setSelected(null);
      fetchComplaints();
    }
  }

  const sampleCount = complaints.filter((c) => c.is_sample).length;
  const pendingCount = complaints.filter((c) => c.status === "pending_review").length;

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-emerald-700">
            Human-in-the-Loop Municipal Operations
          </p>
          <h1 className="mt-1 text-3xl font-extrabold tracking-tight text-slate-900">
            Admin Complaint Review Dashboard
          </h1>
          <p className="mt-1.5 text-sm text-slate-600 max-w-2xl">
            Inspect citizen complaints alongside AI advisory triage. AI never approves or resolves
            complaints on its own — every status change records a human reviewer audit trail.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => handleSeed("load")}
            disabled={seeding}
            className="inline-flex items-center gap-1.5 rounded-xl border border-purple-200 bg-purple-50 px-3.5 py-2 text-xs font-semibold text-purple-800 hover:bg-purple-100 disabled:opacity-50"
          >
            <Database className="h-3.5 w-3.5" />
            Load Sample Demo Data
          </button>
          {sampleCount > 0 && (
            <button
              onClick={() => handleSeed("clear")}
              disabled={seeding}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Clear Sample ({sampleCount})
            </button>
          )}
          <Link
            href="/admin/ai-insights"
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
          >
            <Sparkles className="h-3.5 w-3.5" />
            Open AI Insights
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>

      <SystemStatusBanner compact />

      {feedback && (
        <div
          className={cn(
            "flex items-center gap-2 rounded-xl border px-4 py-3 text-xs font-medium",
            feedback.type === "ok"
              ? "border-emerald-200 bg-emerald-50 text-emerald-900"
              : "border-amber-200 bg-amber-50 text-amber-900"
          )}
        >
          {feedback.type === "ok" ? (
            <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
          ) : (
            <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0" />
          )}
          {feedback.text}
        </div>
      )}

      {/* Summary Bar */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <p className="text-[11px] font-semibold uppercase text-slate-500">Total Records</p>
          <p className="mt-1 text-2xl font-bold text-slate-900">{complaints.length}</p>
        </div>
        <div className="rounded-2xl border border-amber-200 bg-amber-50/60 p-4">
          <p className="text-[11px] font-semibold uppercase text-amber-800">Pending Review</p>
          <p className="mt-1 text-2xl font-bold text-amber-900">{pendingCount}</p>
        </div>
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50/60 p-4">
          <p className="text-[11px] font-semibold uppercase text-emerald-800">AI Analyzed</p>
          <p className="mt-1 text-2xl font-bold text-emerald-900">
            {complaints.filter((c) => c.ai_status === "completed").length}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <p className="text-[11px] font-semibold uppercase text-slate-500">Resolved</p>
          <p className="mt-1 text-2xl font-bold text-slate-900">
            {complaints.filter((c) => c.status === "resolved").length}
          </p>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && fetchComplaints()}
            placeholder="Search ID, landmark, description..."
            className="w-full rounded-xl border border-slate-200 bg-slate-50 pl-9 pr-3 py-2 text-xs focus:border-emerald-500 focus:bg-white focus:outline-none"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium"
        >
          <option value="all">All Statuses</option>
          {COMPLAINT_STATUSES.map((s) => (
            <option key={s} value={s}>
              {STATUS_LABELS[s]}
            </option>
          ))}
        </select>
        <select
          value={areaFilter}
          onChange={(e) => setAreaFilter(e.target.value)}
          className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium"
        >
          <option value="all">All Karachi Areas</option>
          {KARACHI_AREAS.map((a) => (
            <option key={a.name} value={a.name}>
              {a.name}
            </option>
          ))}
        </select>
        <button
          onClick={fetchComplaints}
          className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Refresh
        </button>
      </div>

      {/* Main Split View */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Complaint List */}
        <div className="lg:col-span-7 space-y-3">
          {loading ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center text-sm text-slate-500">
              <Loader2 className="mx-auto h-6 w-6 animate-spin text-emerald-600 mb-2" />
              Loading complaints...
            </div>
          ) : complaints.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center space-y-3">
              <p className="text-sm font-semibold text-slate-700">No complaints in the database yet.</p>
              <p className="text-xs text-slate-500 max-w-md mx-auto">
                Submit a real complaint on the Report page, or click &ldquo;Load Sample Demo
                Data&rdquo; above to preview Karachi analytics with clearly tagged sample records.
              </p>
            </div>
          ) : (
            complaints.map((c) => (
              <div
                key={c.id}
                onClick={() => openReview(c)}
                className={cn(
                  "cursor-pointer rounded-2xl border bg-white p-4 transition hover:border-emerald-400",
                  selected?.id === c.id
                    ? "border-emerald-600 ring-2 ring-emerald-100 shadow-soft"
                    : "border-slate-200"
                )}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-bold text-slate-900">
                      {c.tracking_id}
                    </span>
                    {c.is_sample && (
                      <span className="rounded-full bg-purple-50 border border-purple-200 px-2 py-0.5 text-[10px] font-bold text-purple-700">
                        SAMPLE
                      </span>
                    )}
                    {(c.official_urgency ?? c.ai_analysis?.urgency_level) && (
                      <span
                        className={cn(
                          "rounded-full border px-2 py-0.5 text-[10px] font-semibold",
                          URGENCY_STYLES[(c.official_urgency ?? c.ai_analysis?.urgency_level)!]
                        )}
                      >
                        {c.official_urgency ?? c.ai_analysis?.urgency_level}
                      </span>
                    )}
                  </div>
                  <span
                    className={cn(
                      "rounded-full border px-2.5 py-0.5 text-[10px] font-semibold",
                      STATUS_STYLES[c.status]
                    )}
                  >
                    {STATUS_LABELS[c.status]}
                  </span>
                </div>

                <p className="mt-2 text-xs font-semibold text-slate-800">
                  {c.area} · <span className="font-normal text-slate-600">{c.landmark}</span>
                </p>
                <p className="mt-1 text-xs text-slate-600 line-clamp-2">{c.description}</p>

                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
                  <span>{formatDate(c.created_at)}</span>
                  <div className="flex items-center gap-2">
                    {c.ai_analysis ? (
                      <span className="inline-flex items-center gap-1 font-medium text-emerald-700">
                        <Sparkles className="h-3 w-3" />
                        AI: {c.ai_analysis.suggested_category}
                      </span>
                    ) : (
                      <span className="text-slate-400">AI: {c.ai_status}</span>
                    )}
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Review Drawer Panel */}
        <div className="lg:col-span-5">
          {selected ? (
            <div className="sticky top-20 rounded-3xl border border-slate-200 bg-white p-5 sm:p-6 shadow-soft space-y-5">
              <div className="flex items-start justify-between gap-2 border-b border-slate-100 pb-3">
                <div>
                  <span className="font-mono text-sm font-extrabold text-slate-900">
                    {selected.tracking_id}
                  </span>
                  <p className="text-xs text-slate-500">
                    {selected.area} · {selected.landmark}
                  </p>
                </div>
                <button
                  onClick={() => handleDelete(selected.id)}
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                  title="Delete complaint"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>

              <p className="text-xs leading-relaxed text-slate-700 bg-slate-50 rounded-xl p-3 border border-slate-100">
                {selected.description}
              </p>

              {/* AI Advisory Card */}
              <div className="rounded-2xl border border-emerald-200 bg-emerald-50/40 p-4 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-900">
                    <Sparkles className="h-4 w-4 text-emerald-600" />
                    AI Advisory Suggestion
                  </span>
                  <button
                    onClick={() => runAIAnalysis(selected.id)}
                    disabled={analyzingId === selected.id}
                    className="inline-flex items-center gap-1 rounded-lg bg-white px-2.5 py-1 text-[11px] font-semibold text-emerald-800 border border-emerald-200 hover:bg-emerald-50 disabled:opacity-50"
                  >
                    {analyzingId === selected.id ? (
                      <Loader2 className="h-3 w-3 animate-spin" />
                    ) : (
                      <Sparkles className="h-3 w-3" />
                    )}
                    {selected.ai_analysis ? "Re-analyze" : "Run AI Analyzer"}
                  </button>
                </div>

                {selected.ai_analysis ? (
                  <div className="space-y-2 text-xs text-slate-700">
                    <div className="flex flex-wrap gap-1.5">
                      <span
                        className={cn(
                          "rounded-full border px-2 py-0.5 font-semibold",
                          WASTE_CATEGORY_STYLES[selected.ai_analysis.suggested_category].badge
                        )}
                      >
                        {selected.ai_analysis.suggested_category}
                      </span>
                      <span
                        className={cn(
                          "rounded-full border px-2 py-0.5 font-semibold",
                          URGENCY_STYLES[selected.ai_analysis.urgency_level]
                        )}
                      >
                        {selected.ai_analysis.urgency_level}
                      </span>
                    </div>
                    <p><strong>Summary:</strong> {selected.ai_analysis.summary}</p>
                    <p><strong>Department:</strong> {selected.ai_analysis.responsible_department}</p>
                    <p><strong>Recommended Action:</strong> {selected.ai_analysis.recommended_action}</p>
                    {selected.ai_analysis.reasoning && (
                      <p className="text-[11px] text-slate-500">
                        <strong>Rationale:</strong> {selected.ai_analysis.reasoning}
                      </p>
                    )}
                  </div>
                ) : (
                  <p className="text-xs text-slate-500">
                    No AI analysis recorded yet. Click &ldquo;Run AI Analyzer&rdquo; to request a
                    Gemini advisory recommendation.
                  </p>
                )}
              </div>

              {/* Human Review Form */}
              <form onSubmit={handleSaveReview} className="space-y-3.5">
                <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-700">
                  <ShieldCheck className="h-4 w-4 text-emerald-600" />
                  Official Human Admin Decision
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      Reviewer Name *
                    </label>
                    <input
                      type="text"
                      required
                      value={reviewerName}
                      onChange={(e) => setReviewerName(e.target.value)}
                      className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      Official Status
                    </label>
                    <select
                      value={reviewStatus}
                      onChange={(e) => setReviewStatus(e.target.value as ComplaintStatus)}
                      className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs"
                    >
                      {COMPLAINT_STATUSES.map((s) => (
                        <option key={s} value={s}>
                          {STATUS_LABELS[s]}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      Official Category
                    </label>
                    <select
                      value={officialCategory}
                      onChange={(e) => setOfficialCategory(e.target.value as WasteCategory | "")}
                      className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs"
                    >
                      <option value="">Unassigned</option>
                      {WASTE_CATEGORIES.map((w) => (
                        <option key={w} value={w}>{w}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      Official Urgency
                    </label>
                    <select
                      value={officialUrgency}
                      onChange={(e) => setOfficialUrgency(e.target.value as UrgencyLevel | "")}
                      className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs"
                    >
                      <option value="">Unassigned</option>
                      {URGENCY_LEVELS.map((u) => (
                        <option key={u} value={u}>{u}</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    Assigned Department
                  </label>
                  <input
                    type="text"
                    value={officialDepartment}
                    onChange={(e) => setOfficialDepartment(e.target.value)}
                    placeholder="e.g. SSWMB South Zone Operations"
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs"
                  />
                </div>

                {selected.ai_analysis && (
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      Review of AI Suggestion
                    </label>
                    <select
                      value={humanReviewDecision}
                      onChange={(e) =>
                        setHumanReviewDecision(e.target.value as "accepted" | "modified" | "dismissed")
                      }
                      className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs"
                    >
                      <option value="accepted">Accept AI Suggestion</option>
                      <option value="modified">Modify / Override AI Suggestion</option>
                      <option value="dismissed">Dismiss AI Suggestion</option>
                    </select>
                  </div>
                )}

                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    Admin Review Notes
                  </label>
                  <textarea
                    rows={2}
                    value={adminNotes}
                    onChange={(e) => setAdminNotes(e.target.value)}
                    placeholder="Dispatch crew instructions or review comments..."
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs"
                  />
                </div>

                <button
                  type="submit"
                  disabled={saving}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
                >
                  {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <ShieldCheck className="h-4 w-4" />}
                  Save Official Admin Decision
                </button>
              </form>
            </div>
          ) : (
            <div className="sticky top-20 rounded-3xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">
              Select a complaint from the list to inspect its AI advisory analysis and record an
              official human administrator decision.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
