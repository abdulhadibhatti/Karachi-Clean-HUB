"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Sparkles,
  ScanLine,
  FileSearch,
  Route,
  Flame,
  FileText,
  Loader2,
  AlertTriangle,
  Download,
  RefreshCw,
  Info,
  ShieldCheck,
  Database,
} from "lucide-react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  PieChart,
  Pie,
  Cell,
} from "recharts";
import type {
  AIReportRecord,
  AIWasteDetection,
  Complaint,
  DeterministicAnalytics,
} from "@/lib/types";
import { RISK_STYLES, URGENCY_STYLES, WASTE_CATEGORY_STYLES, formatDate, cn } from "@/lib/ui";
import { SystemStatusBanner } from "@/components/SystemStatusBanner";
import { computeDeterministicAnalytics } from "@/lib/analytics";
import {
  listLocalAIReports,
  listLocalComplaints,
  listLocalWasteDetections,
  saveLocalAIReport,
  STORE_UPDATED_EVENT,
} from "@/lib/local-store";

type TabId = "detections" | "complaints" | "recommendations" | "hotspots" | "reports";

const PIE_COLORS = ["#059669", "#0284c7", "#d97706", "#7c3aed", "#e11d48", "#0891b2", "#475569"];

export default function AIInsightsDashboard() {
  const [tab, setTab] = useState<TabId>("recommendations");
  const [loading, setLoading] = useState(true);
  const [analytics, setAnalytics] = useState<DeterministicAnalytics | null>(null);
  const [complaints, setComplaints] = useState<Complaint[]>([]);
  const [detections, setDetections] = useState<AIWasteDetection[]>([]);
  const [latestRec, setLatestRec] = useState<AIReportRecord | null>(null);
  const [latestHotspot, setLatestHotspot] = useState<AIReportRecord | null>(null);
  const [reports, setReports] = useState<AIReportRecord[]>([]);

  const [generating, setGenerating] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  function loadAll() {
    setLoading(true);
    try {
      const localComplaints = listLocalComplaints();
      const localDetections = listLocalWasteDetections(100);
      const localRecs = listLocalAIReports("collection_recommendations");
      const localHotspots = listLocalAIReports("hotspot_analysis");
      const localDaily = listLocalAIReports("daily");
      const localWeekly = listLocalAIReports("weekly");

      setComplaints(localComplaints);
      setDetections(localDetections);
      setAnalytics(computeDeterministicAnalytics(localComplaints));
      setLatestRec(localRecs[0] ?? null);
      setLatestHotspot(localHotspots[0] ?? null);
      setReports(
        [...localDaily, ...localWeekly].sort(
          (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
        )
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAll();
    window.addEventListener(STORE_UPDATED_EVENT, loadAll);
    return () => window.removeEventListener(STORE_UPDATED_EVENT, loadAll);
  }, []);

  async function runGenerator(kind: "recommendations" | "hotspots" | "daily" | "weekly") {
    setGenerating(kind);
    setError(null);
    try {
      const localComplaints = listLocalComplaints();
      const url =
        kind === "recommendations"
          ? "/api/ai/recommendations"
          : kind === "hotspots"
            ? "/api/ai/hotspots"
            : "/api/ai/reports";

      const payload =
        kind === "daily" || kind === "weekly"
          ? { reportType: kind, complaints: localComplaints, localMode: true }
          : { complaints: localComplaints, localMode: true };

      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok || !data.available) {
        setError(data.error || "Unable to generate AI insight.");
        return;
      }

      if (kind === "recommendations" && data.recommendation) {
        saveLocalAIReport(data.recommendation);
      } else if (kind === "hotspots" && data.hotspotReport) {
        saveLocalAIReport(data.hotspotReport);
      } else if (data.report) {
        saveLocalAIReport(data.report);
      }

      loadAll();
    } catch {
      setError("Network error while calling AI endpoint.");
    } finally {
      setGenerating(null);
    }
  }

  function downloadReportMarkdown(r: AIReportRecord) {
    const insights = r.structured_insights as Record<string, unknown>;
    const lines = [
      `# ${r.title}`,
      `- Report Type: ${r.report_type}`,
      `- Period: ${r.period_start} to ${r.period_end}`,
      `- Source Record Count: ${r.source_record_count}`,
      `- Includes Sample Data: ${r.includes_sample_data ? "Yes" : "No"}`,
      `- Model: ${r.model_name ?? "Deterministic"}`,
      "",
      "## Executive Summary",
      r.ai_summary ?? "No AI summary recorded.",
      "",
      "## Structured Insights",
      "```json",
      JSON.stringify(insights, null, 2),
      "```",
      "",
      `> ${r.disclaimer}`,
    ];
    const blob = new Blob([lines.join("\n")], { type: "text/markdown" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `karachi-clean-hub-${r.report_type}-${new Date(r.created_at).toISOString().slice(0, 10)}.md`;
    a.click();
    URL.revokeObjectURL(url);
  }

  const tabs: { id: TabId; label: string; icon: typeof Sparkles }[] = [
    { id: "recommendations", label: "Collection Recommendations", icon: Route },
    { id: "hotspots", label: "Hotspot Analysis", icon: Flame },
    { id: "reports", label: "Environmental Reports", icon: FileText },
    { id: "complaints", label: "Complaint Analysis", icon: FileSearch },
    { id: "detections", label: "Waste Detection", icon: ScanLine },
  ];

  // Detection category counts for chart
  const detectionCounts = Array.from(
    detections.reduce((map, d) => {
      map.set(d.primary_waste_type, (map.get(d.primary_waste_type) ?? 0) + 1);
      return map;
    }, new Map<string, number>())
  ).map(([name, value]) => ({ name, value }));

  const aiAnalyzedCount = complaints.filter((c) => c.ai_status === "completed").length;
  const aiCoveragePct = complaints.length > 0 ? Math.round((aiAnalyzedCount / complaints.length) * 100) : 0;

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-emerald-700">
            Smart City Command Intelligence
          </p>
          <h1 className="mt-1 text-3xl font-extrabold tracking-tight text-slate-900">
            AI Insights Dashboard
          </h1>
          <p className="mt-1.5 text-sm text-slate-600 max-w-2xl">
            Database-grounded analytics paired with Google Gemini strategic insights for Karachi
            waste collection, historical hotspots, complaint triage, image scans, and environmental
            reporting.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Link
            href="/admin"
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <ShieldCheck className="h-4 w-4 text-emerald-600" />
            Admin Review Queue
          </Link>
          <button
            onClick={loadAll}
            className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh Metrics
          </button>
        </div>
      </div>

      <SystemStatusBanner compact />

      {analytics && analytics.sampleRecordCount > 0 && (
        <div className="flex items-center gap-2 rounded-xl border border-purple-200 bg-purple-50 px-4 py-2.5 text-xs text-purple-900">
          <Database className="h-4 w-4 shrink-0 text-purple-700" />
          <span>
            <strong>Transparency Notice:</strong> {analytics.sampleRecordCount} of{" "}
            {analytics.totalComplaints} stored complaints are explicitly labeled{" "}
            <strong>Sample Demo Data</strong> (<code className="font-mono">is_sample = true</code>).
          </span>
        </div>
      )}

      {error && (
        <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-950">
          <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {/* Top KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <p className="text-[11px] font-semibold uppercase text-slate-500">Complaints</p>
          <p className="mt-1 text-2xl font-bold text-slate-900">{analytics?.totalComplaints ?? 0}</p>
          <p className="mt-1 text-[11px] text-slate-500">{analytics?.openComplaints ?? 0} open</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <p className="text-[11px] font-semibold uppercase text-slate-500">AI Triage Coverage</p>
          <p className="mt-1 text-2xl font-bold text-emerald-700">{aiCoveragePct}%</p>
          <div className="mt-2 h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
            <div className="h-full bg-emerald-500 rounded-full" style={{ width: `${aiCoveragePct}%` }} />
          </div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <p className="text-[11px] font-semibold uppercase text-slate-500">Waste Image Scans</p>
          <p className="mt-1 text-2xl font-bold text-slate-900">{detections.length}</p>
          <p className="mt-1 text-[11px] text-slate-500">Saved locally</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <p className="text-[11px] font-semibold uppercase text-slate-500">Repeat Locations</p>
          <p className="mt-1 text-2xl font-bold text-orange-600">
            {analytics?.repeatedLocations.length ?? 0}
          </p>
          <p className="mt-1 text-[11px] text-slate-500">≥ 2 historical reports</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 col-span-2 lg:col-span-1">
          <p className="text-[11px] font-semibold uppercase text-slate-500">Saved AI Reports</p>
          <p className="mt-1 text-2xl font-bold text-slate-900">{reports.length}</p>
          <p className="mt-1 text-[11px] text-slate-500">Daily & Weekly</p>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
        {tabs.map((t) => {
          const Icon = t.icon;
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              onClick={() => {
                setTab(t.id);
                setError(null);
              }}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition",
                active
                  ? "bg-emerald-600 text-white shadow-sm"
                  : "bg-white border border-slate-200 text-slate-700 hover:bg-slate-50"
              )}
            >
              <Icon className="h-3.5 w-3.5" />
              {t.label}
            </button>
          );
        })}
      </div>

      {loading ? (
        <div className="rounded-3xl border border-slate-200 bg-white p-14 text-center text-sm text-slate-500">
          <Loader2 className="mx-auto h-6 w-6 animate-spin text-emerald-600 mb-2" />
          Computing real-time database analytics...
        </div>
      ) : (
        <>
          {/* TAB 1: SMART COLLECTION RECOMMENDATIONS */}
          {tab === "recommendations" && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-200 bg-white p-5 shadow-sm">
                <div>
                  <h2 className="text-lg font-bold text-slate-900">
                    AI Smart Collection Recommendations
                  </h2>
                  <p className="text-xs text-slate-600">
                    Ranks Karachi zones from actual complaint volumes, open tickets, urgency, and
                    repeat dumping points.
                  </p>
                </div>
                <button
                  onClick={() => runGenerator("recommendations")}
                  disabled={generating === "recommendations"}
                  className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
                >
                  {generating === "recommendations" ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Sparkles className="h-4 w-4" />
                  )}
                  Generate AI Priorities
                </button>
              </div>

              {analytics && analytics.areaMetrics.length > 0 ? (
                <div className="grid gap-6 lg:grid-cols-2">
                  <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                    <h3 className="text-sm font-bold text-slate-900 mb-4">
                      Complaint Volume by Karachi Area (Actual DB Counts)
                    </h3>
                    <div className="h-72">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={analytics.areaMetrics.slice(0, 8)}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                          <XAxis dataKey="area" tick={{ fontSize: 11 }} />
                          <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                          <Tooltip />
                          <Bar dataKey="totalComplaints" name="Total" fill="#059669" radius={[6, 6, 0, 0]} />
                          <Bar dataKey="openComplaints" name="Open" fill="#d97706" radius={[6, 6, 0, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </div>

                  <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm overflow-x-auto">
                    <h3 className="text-sm font-bold text-slate-900 mb-3">
                      Priority Collection Ranking
                    </h3>
                    <table className="w-full text-xs">
                      <thead>
                        <tr className="border-b border-slate-200 text-left text-slate-500">
                          <th className="py-2 pr-2">Area</th>
                          <th className="py-2 px-2">Total / Open</th>
                          <th className="py-2 px-2">High Urg.</th>
                          <th className="py-2 px-2">Repeats</th>
                          <th className="py-2 pl-2">Risk</th>
                        </tr>
                      </thead>
                      <tbody>
                        {analytics.areaMetrics.map((m) => (
                          <tr key={m.area} className="border-b border-slate-100">
                            <td className="py-2.5 pr-2 font-semibold text-slate-900">{m.area}</td>
                            <td className="py-2.5 px-2">
                              {m.totalComplaints} / {m.openComplaints}
                            </td>
                            <td className="py-2.5 px-2">{m.highUrgencyCount}</td>
                            <td className="py-2.5 px-2">{m.repeatLocations.length}</td>
                            <td className="py-2.5 pl-2">
                              <span
                                className={cn(
                                  "rounded-full border px-2 py-0.5 text-[10px] font-bold",
                                  RISK_STYLES[m.riskLevel]
                                )}
                              >
                                {m.riskLevel}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              ) : (
                <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">
                  No complaints stored yet. Submit complaints or load Sample Demo Data inside the{" "}
                  <Link href="/admin" className="font-semibold text-emerald-700 underline">
                    Admin Dashboard
                  </Link>
                  .
                </div>
              )}

              {latestRec && (
                <div className="rounded-2xl border border-emerald-200 bg-emerald-50/40 p-6 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-sm font-bold text-emerald-900 flex items-center gap-2">
                      <Sparkles className="h-4 w-4 text-emerald-600" />
                      Latest Gemini Collection Recommendation Panel
                    </h3>
                    <span className="text-[11px] text-slate-500">
                      {latestRec.model_name} · {formatDate(latestRec.created_at)}
                    </span>
                  </div>
                  <p className="text-sm text-slate-800 leading-relaxed">{latestRec.ai_summary}</p>
                  {Array.isArray(latestRec.structured_insights?.priority_actions) && (
                    <div className="grid gap-3 md:grid-cols-2">
                      {(
                        latestRec.structured_insights.priority_actions as {
                          area: string;
                          priority_level: "Critical" | "High" | "Moderate" | "Low";
                          recommended_action: string;
                          rationale: string;
                        }[]
                      ).map((act, idx) => (
                        <div key={idx} className="rounded-xl bg-white p-4 border border-emerald-100 space-y-1.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-bold text-sm text-slate-900">{act.area}</span>
                            <span
                              className={cn(
                                "rounded-full border px-2 py-0.5 text-[10px] font-bold",
                                RISK_STYLES[act.priority_level] ?? RISK_STYLES.Moderate
                              )}
                            >
                              {act.priority_level}
                            </span>
                          </div>
                          <p className="text-xs text-slate-700">{act.recommended_action}</p>
                          <p className="text-[11px] text-slate-500">{act.rationale}</p>
                        </div>
                      ))}
                    </div>
                  )}
                  <p className="text-[11px] text-slate-500">{latestRec.disclaimer}</p>
                </div>
              )}
            </div>
          )}

          {/* TAB 2: HOTSPOT ANALYSIS */}
          {tab === "hotspots" && (
            <div className="space-y-6">
              <div className="flex items-start gap-2.5 rounded-2xl border border-sky-200 bg-sky-50 p-4 text-xs text-sky-950">
                <Info className="h-4 w-4 shrink-0 text-sky-600 mt-0.5" />
                <span>
                  <strong>Historical Analysis vs. Future Prediction:</strong> Everything below is
                  computed strictly from past complaint records stored in the database. It does{" "}
                  <strong>not</strong> represent live IoT sensors or verified future forecasts.
                </span>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-5">
                <div>
                  <h2 className="text-lg font-bold text-slate-900">AI Garbage Hotspot Analysis</h2>
                  <p className="text-xs text-slate-600">
                    Detects repeated dumping locations and area-wise historical risk levels.
                  </p>
                </div>
                <button
                  onClick={() => runGenerator("hotspots")}
                  disabled={generating === "hotspots"}
                  className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
                >
                  {generating === "hotspots" ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Flame className="h-4 w-4" />
                  )}
                  Generate AI Hotspot Summary
                </button>
              </div>

              <div className="grid gap-6 lg:grid-cols-2">
                <div className="rounded-2xl border border-slate-200 bg-white p-5">
                  <h3 className="text-sm font-bold text-slate-900 mb-3">
                    Repeated Garbage Complaint Locations (≥ 2 Reports)
                  </h3>
                  {analytics && analytics.repeatedLocations.length > 0 ? (
                    <div className="space-y-2.5">
                      {analytics.repeatedLocations.map((loc, i) => (
                        <div
                          key={i}
                          className="flex items-center justify-between gap-3 rounded-xl border border-orange-200 bg-orange-50/40 p-3 text-xs"
                        >
                          <div>
                            <p className="font-bold text-slate-900">{loc.area}</p>
                            <p className="text-slate-600">{loc.location}</p>
                          </div>
                          <span className="rounded-full bg-orange-100 px-2.5 py-1 text-[11px] font-bold text-orange-800">
                            {loc.count} reports
                          </span>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-slate-500 py-8 text-center">
                      No repeated landmark complaints found in the current database yet.
                    </p>
                  )}
                </div>

                <div className="rounded-2xl border border-slate-200 bg-white p-5">
                  <h3 className="text-sm font-bold text-slate-900 mb-3">
                    Area-Wise Historical Priority Score
                  </h3>
                  {analytics && analytics.areaMetrics.length > 0 ? (
                    <div className="h-64">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={analytics.areaMetrics.slice(0, 8)} layout="vertical">
                          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                          <XAxis type="number" tick={{ fontSize: 11 }} />
                          <YAxis type="category" dataKey="area" width={110} tick={{ fontSize: 11 }} />
                          <Tooltip />
                          <Bar dataKey="priorityScore" name="Risk Score" fill="#ea580c" radius={[0, 6, 6, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  ) : (
                    <p className="text-xs text-slate-500 py-8 text-center">No area data yet.</p>
                  )}
                </div>
              </div>

              {latestHotspot && (
                <div className="rounded-2xl border border-orange-200 bg-orange-50/30 p-6 space-y-3">
                  <h3 className="text-sm font-bold text-orange-950 flex items-center gap-2">
                    <Flame className="h-4 w-4 text-orange-600" />
                    Latest Gemini Historical Hotspot Summary
                  </h3>
                  <p className="text-sm text-slate-800 leading-relaxed">{latestHotspot.ai_summary}</p>
                  {Array.isArray(latestHotspot.structured_insights?.recurring_patterns) && (
                    <ul className="list-disc list-inside text-xs text-slate-700 space-y-1">
                      {(latestHotspot.structured_insights.recurring_patterns as string[]).map((p, i) => (
                        <li key={i}>{p}</li>
                      ))}
                    </ul>
                  )}
                  <p className="text-[11px] font-medium text-orange-900">
                    {latestHotspot.disclaimer}
                  </p>
                </div>
              )}
            </div>
          )}

          {/* TAB 3: ENVIRONMENTAL REPORTS */}
          {tab === "reports" && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-5">
                <div>
                  <h2 className="text-lg font-bold text-slate-900">AI Environmental Reports</h2>
                  <p className="text-xs text-slate-600">
                    Generates Daily (24h) and Weekly (7d) summaries strictly from actual database
                    records.
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    onClick={() => runGenerator("daily")}
                    disabled={generating !== null}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
                  >
                    {generating === "daily" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <FileText className="h-3.5 w-3.5" />}
                    Generate Daily Report
                  </button>
                  <button
                    onClick={() => runGenerator("weekly")}
                    disabled={generating !== null}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-xs font-bold text-white hover:bg-slate-800 disabled:opacity-50"
                  >
                    {generating === "weekly" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <FileText className="h-3.5 w-3.5" />}
                    Generate Weekly Report
                  </button>
                </div>
              </div>

              {reports.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">
                  No AI environmental reports generated yet. Click a generator button above to
                  create a report strictly from your stored database records.
                </div>
              ) : (
                <div className="space-y-4">
                  {reports.map((r) => {
                    const ins = r.structured_insights as {
                      key_findings?: string[];
                      most_reported_categories?: string[];
                      areas_requiring_attention?: string[];
                      suggested_improvements?: string[];
                    };
                    return (
                      <div key={r.id} className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
                        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-3">
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-[10px] font-bold uppercase text-emerald-800">
                                {r.report_type}
                              </span>
                              <span className="text-[11px] text-slate-500">
                                {r.source_record_count} DB records · {formatDate(r.created_at)}
                              </span>
                            </div>
                            <h3 className="mt-1 text-base font-bold text-slate-900">{r.title}</h3>
                          </div>
                          <button
                            onClick={() => downloadReportMarkdown(r)}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                          >
                            <Download className="h-3.5 w-3.5" />
                            Export .md
                          </button>
                        </div>

                        <p className="text-sm text-slate-700 leading-relaxed">{r.ai_summary}</p>

                        <div className="grid gap-4 md:grid-cols-3 text-xs">
                          {ins.most_reported_categories && (
                            <div className="rounded-xl bg-slate-50 p-3.5 border border-slate-100">
                              <p className="font-bold text-slate-800 mb-1.5">Most Reported Categories</p>
                              <ul className="list-disc list-inside space-y-1 text-slate-600">
                                {ins.most_reported_categories.map((x, i) => <li key={i}>{x}</li>)}
                              </ul>
                            </div>
                          )}
                          {ins.areas_requiring_attention && (
                            <div className="rounded-xl bg-amber-50/60 p-3.5 border border-amber-100">
                              <p className="font-bold text-amber-900 mb-1.5">Areas Requiring Attention</p>
                              <ul className="list-disc list-inside space-y-1 text-amber-900/80">
                                {ins.areas_requiring_attention.map((x, i) => <li key={i}>{x}</li>)}
                              </ul>
                            </div>
                          )}
                          {ins.suggested_improvements && (
                            <div className="rounded-xl bg-emerald-50/60 p-3.5 border border-emerald-100">
                              <p className="font-bold text-emerald-900 mb-1.5">Suggested Improvements</p>
                              <ul className="list-disc list-inside space-y-1 text-emerald-900/80">
                                {ins.suggested_improvements.map((x, i) => <li key={i}>{x}</li>)}
                              </ul>
                            </div>
                          )}
                        </div>
                        <p className="text-[11px] text-slate-400">{r.disclaimer}</p>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* TAB 4: AI COMPLAINT ANALYSIS */}
          {tab === "complaints" && (
            <div className="space-y-6">
              <div className="grid gap-6 lg:grid-cols-2">
                <div className="rounded-2xl border border-slate-200 bg-white p-5">
                  <h3 className="text-sm font-bold text-slate-900 mb-4">
                    Reported Waste Categories (Actual DB)
                  </h3>
                  {analytics && analytics.categoryCounts.length > 0 ? (
                    <div className="h-64">
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie
                            data={analytics.categoryCounts}
                            dataKey="count"
                            nameKey="category"
                            cx="50%"
                            cy="50%"
                            outerRadius={88}
                            label
                          >
                            {analytics.categoryCounts.map((_, idx) => (
                              <Cell key={idx} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                            ))}
                          </Pie>
                          <Tooltip />
                        </PieChart>
                      </ResponsiveContainer>
                    </div>
                  ) : (
                    <p className="text-xs text-slate-500 text-center py-12">No complaint records yet.</p>
                  )}
                </div>

                <div className="rounded-2xl border border-slate-200 bg-white p-5">
                  <h3 className="text-sm font-bold text-slate-900 mb-4">
                    Complaint Urgency Breakdown
                  </h3>
                  {analytics && analytics.urgencyCounts.length > 0 ? (
                    <div className="h-64">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={analytics.urgencyCounts}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                          <XAxis dataKey="urgency" tick={{ fontSize: 11 }} />
                          <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                          <Tooltip />
                          <Bar dataKey="count" name="Complaints" fill="#0284c7" radius={[6, 6, 0, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  ) : (
                    <p className="text-xs text-slate-500 text-center py-12">No urgency data yet.</p>
                  )}
                </div>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3">
                <h3 className="text-sm font-bold text-slate-900">Recent AI-Analyzed Complaints</h3>
                {complaints.filter((c) => c.ai_analysis).length === 0 ? (
                  <p className="text-xs text-slate-500 py-6 text-center">
                    No AI complaint analyses stored yet. Submit a complaint or click &ldquo;Run AI
                    Analyzer&rdquo; in the Admin Review Queue.
                  </p>
                ) : (
                  <div className="grid gap-3 md:grid-cols-2">
                    {complaints
                      .filter((c) => c.ai_analysis)
                      .slice(0, 8)
                      .map((c) => (
                        <div key={c.id} className="rounded-xl border border-slate-200 p-4 text-xs space-y-2">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono font-bold text-slate-900">{c.tracking_id}</span>
                            <span
                              className={cn(
                                "rounded-full border px-2 py-0.5 text-[10px] font-bold",
                                URGENCY_STYLES[c.ai_analysis!.urgency_level]
                              )}
                            >
                              {c.ai_analysis!.urgency_level}
                            </span>
                          </div>
                          <p className="text-slate-700">{c.ai_analysis!.summary}</p>
                          <p className="text-[11px] text-emerald-700">
                            Dept: {c.ai_analysis!.responsible_department} · Review:{" "}
                            {c.ai_analysis!.human_review_status.replace("_", " ")}
                          </p>
                        </div>
                      ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 5: AI WASTE DETECTION */}
          {tab === "detections" && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-5">
                <div>
                  <h2 className="text-lg font-bold text-slate-900">AI Waste Detection Records</h2>
                  <p className="text-xs text-slate-600">
                    All Gemini Vision waste photo classifications stored in the database.
                  </p>
                </div>
                <Link
                  href="/detect"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700"
                >
                  <ScanLine className="h-3.5 w-3.5" />
                  Scan New Waste Image
                </Link>
              </div>

              {detectionCounts.length > 0 && (
                <div className="rounded-2xl border border-slate-200 bg-white p-5">
                  <h3 className="text-sm font-bold text-slate-900 mb-4">
                    Detected Primary Waste Types
                  </h3>
                  <div className="h-64">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={detectionCounts}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                        <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                        <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                        <Tooltip />
                        <Bar dataKey="value" name="Detections" fill="#059669" radius={[6, 6, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              )}

              {detections.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">
                  No AI waste image detections stored yet. Upload a garbage photo on the AI Scanner
                  page to analyze and persist results.
                </div>
              ) : (
                <div className="grid gap-4 md:grid-cols-2">
                  {detections.map((d) => (
                    <div key={d.id} className="rounded-2xl border border-slate-200 bg-white p-5 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={cn(
                            "rounded-full border px-2.5 py-0.5 text-xs font-semibold",
                            WASTE_CATEGORY_STYLES[d.primary_waste_type].badge
                          )}
                        >
                          {d.primary_waste_type}
                        </span>
                        <span className="text-[11px] text-slate-400">{formatDate(d.created_at)}</span>
                      </div>
                      <p className="text-xs font-semibold text-slate-800 truncate">{d.file_name}</p>
                      <p className="text-xs text-slate-600">{d.raw_summary}</p>
                      <p className="text-[11px] text-emerald-700">
                        <strong>Recycling:</strong> {d.recycling_method}
                      </p>
                      <p className="text-[10px] text-slate-400">
                        {d.confidence_supported && d.confidence_score !== null
                          ? `Confidence: ${(d.confidence_score * 100).toFixed(1)}%`
                          : "Confidence score omitted (qualitative Gemini classification)"}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}
