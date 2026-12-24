"use client";

import { buildSampleComplaints } from "./sample-data";
import { KARACHI_AREAS } from "./types";
import type {
  AIComplaintAnalysis,
  AIReportRecord,
  AIWasteDetection,
  ChatMessage,
  Complaint,
  ComplaintStatus,
  RecyclingQuery,
  UrgencyLevel,
  WasteCategory,
} from "./types";

const KEYS = {
  complaints: "kch_complaints_v1",
  analyses: "kch_ai_complaint_analyses_v1",
  detections: "kch_ai_waste_detections_v1",
  recycling: "kch_recycling_queries_v1",
  reports: "kch_ai_reports_v1",
  chatPrefix: "kch_chat_messages_v1_",
} as const;

export const STORE_UPDATED_EVENT = "kch-store-updated";

function isBrowser(): boolean {
  return typeof window !== "undefined" && typeof window.localStorage !== "undefined";
}

function readJson<T>(key: string, fallback: T): T {
  if (!isBrowser()) return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJson<T>(key: string, value: T): void {
  if (!isBrowser()) return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
    window.dispatchEvent(new CustomEvent(STORE_UPDATED_EVENT, { detail: { key } }));
  } catch (err) {
    console.warn("localStorage write failed:", err);
  }
}

function makeId(prefix: string): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function generateTrackingId(): string {
  const year = new Date().getFullYear();
  const seq = String(Math.floor(1000 + Math.random() * 9000));
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let suffix = "";
  for (let i = 0; i < 4; i++) {
    suffix += chars[Math.floor(Math.random() * chars.length)];
  }
  return `KCH-${year}-${seq}${suffix}`;
}

function attachLatestAnalyses(
  complaints: Complaint[],
  analyses: AIComplaintAnalysis[]
): Complaint[] {
  const latestMap = new Map<string, AIComplaintAnalysis>();
  const sorted = [...analyses].sort(
    (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
  );
  for (const a of sorted) {
    if (!latestMap.has(a.complaint_id)) {
      latestMap.set(a.complaint_id, a);
    }
  }
  return complaints.map((c) => ({
    ...c,
    ai_analysis: latestMap.get(c.id) ?? c.ai_analysis ?? null,
  }));
}

// ============================================================
// COMPLAINTS
// ============================================================
export function listLocalComplaints(filters?: {
  status?: string;
  area?: string;
  urgency?: string;
  category?: string;
  search?: string;
  trackingId?: string;
}): Complaint[] {
  const raw = readJson<Complaint[]>(KEYS.complaints, []);
  const analyses = readJson<AIComplaintAnalysis[]>(KEYS.analyses, []);
  const sorted = [...raw].sort(
    (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
  );
  const rows = attachLatestAnalyses(sorted, analyses);

  if (!filters) return rows;

  return rows.filter((c) => {
    if (filters.trackingId && c.tracking_id.toUpperCase() !== filters.trackingId.toUpperCase()) {
      return false;
    }
    if (filters.status && filters.status !== "all" && c.status !== filters.status) {
      return false;
    }
    if (filters.area && filters.area !== "all" && c.area !== filters.area) {
      return false;
    }
    if (filters.urgency && filters.urgency !== "all") {
      const urg = c.official_urgency ?? c.ai_analysis?.urgency_level ?? "";
      if (urg !== filters.urgency) return false;
    }
    if (filters.category && filters.category !== "all") {
      const cat = c.official_category ?? c.ai_analysis?.suggested_category ?? c.user_selected_category ?? "";
      if (cat !== filters.category) return false;
    }
    if (filters.search?.trim()) {
      const q = filters.search.trim().toLowerCase();
      const hit =
        c.tracking_id.toLowerCase().includes(q) ||
        c.area.toLowerCase().includes(q) ||
        c.landmark.toLowerCase().includes(q) ||
        c.description.toLowerCase().includes(q) ||
        c.citizen_name.toLowerCase().includes(q);
      if (!hit) return false;
    }
    return true;
  });
}

export function getLocalComplaint(idOrTracking: string): Complaint | null {
  const target = idOrTracking.trim().toUpperCase();
  if (!target) return null;
  const all = listLocalComplaints();
  return (
    all.find(
      (c) => c.id === idOrTracking || c.tracking_id.toUpperCase() === target
    ) ?? null
  );
}

export function createLocalComplaint(input: {
  citizen_name?: string;
  citizen_contact?: string | null;
  area: string;
  district?: string;
  landmark: string;
  description: string;
  user_selected_category?: WasteCategory | null;
}): Complaint {
  const areaInfo = KARACHI_AREAS.find(
    (a) => a.name.toLowerCase() === input.area.toLowerCase()
  );
  const now = new Date().toISOString();
  const complaint: Complaint = {
    id: makeId("cmp"),
    tracking_id: generateTrackingId(),
    citizen_name: input.citizen_name?.trim() || "Anonymous Citizen",
    citizen_contact: input.citizen_contact?.trim() || null,
    area: input.area.trim(),
    district: input.district?.trim() || areaInfo?.district || "Karachi",
    landmark: input.landmark.trim(),
    description: input.description.trim(),
    image_url: null,
    user_selected_category: input.user_selected_category ?? null,
    official_category: null,
    official_urgency: null,
    official_department: null,
    status: "pending_review",
    reviewed_by: null,
    reviewed_at: null,
    admin_notes: null,
    ai_status: "pending",
    is_sample: false,
    created_at: now,
    updated_at: now,
    ai_analysis: null,
  };

  const existing = readJson<Complaint[]>(KEYS.complaints, []);
  writeJson(KEYS.complaints, [complaint, ...existing]);
  return complaint;
}

export function updateLocalComplaintAiStatus(
  complaintId: string,
  aiStatus: Complaint["ai_status"]
): void {
  const existing = readJson<Complaint[]>(KEYS.complaints, []);
  const next = existing.map((c) =>
    c.id === complaintId
      ? { ...c, ai_status: aiStatus, updated_at: new Date().toISOString() }
      : c
  );
  writeJson(KEYS.complaints, next);
}

export function saveLocalComplaintAnalysis(input: {
  complaint_id: string;
  suggested_category: WasteCategory;
  urgency_level: UrgencyLevel;
  responsible_department: string;
  summary: string;
  recommended_action: string;
  reasoning: string | null;
  confidence_score: number | null;
  confidence_supported: boolean;
  model_name: string;
}): AIComplaintAnalysis {
  const record: AIComplaintAnalysis = {
    id: makeId("aia"),
    ...input,
    human_review_status: "awaiting_review",
    created_at: new Date().toISOString(),
  };

  const analyses = readJson<AIComplaintAnalysis[]>(KEYS.analyses, []);
  writeJson(KEYS.analyses, [record, ...analyses]);

  const complaints = readJson<Complaint[]>(KEYS.complaints, []);
  const updatedComplaints = complaints.map((c) =>
    c.id === input.complaint_id
      ? { ...c, ai_status: "completed" as const, updated_at: new Date().toISOString() }
      : c
  );
  writeJson(KEYS.complaints, updatedComplaints);

  return record;
}

export function reviewLocalComplaintByAdmin(
  id: string,
  review: {
    status: ComplaintStatus;
    official_category?: WasteCategory | null;
    official_urgency?: UrgencyLevel | null;
    official_department?: string | null;
    admin_notes?: string | null;
    reviewed_by: string;
    human_review_status?: "accepted" | "modified" | "dismissed";
  }
): Complaint | null {
  const now = new Date().toISOString();
  const complaints = readJson<Complaint[]>(KEYS.complaints, []);
  const idx = complaints.findIndex((c) => c.id === id);
  if (idx === -1) return null;

  const updated: Complaint = {
    ...complaints[idx],
    status: review.status,
    official_category: review.official_category ?? complaints[idx].official_category,
    official_urgency: review.official_urgency ?? complaints[idx].official_urgency,
    official_department: review.official_department ?? complaints[idx].official_department,
    admin_notes: review.admin_notes ?? complaints[idx].admin_notes,
    reviewed_by: review.reviewed_by.trim() || "Municipal Supervisor",
    reviewed_at: now,
    updated_at: now,
  };

  const nextComplaints = [...complaints];
  nextComplaints[idx] = updated;
  writeJson(KEYS.complaints, nextComplaints);

  if (review.human_review_status) {
    const analyses = readJson<AIComplaintAnalysis[]>(KEYS.analyses, []);
    const nextAnalyses = analyses.map((a) =>
      a.complaint_id === id
        ? { ...a, human_review_status: review.human_review_status! }
        : a
    );
    writeJson(KEYS.analyses, nextAnalyses);
  }

  return getLocalComplaint(id);
}

export function deleteLocalComplaint(id: string): boolean {
  const complaints = readJson<Complaint[]>(KEYS.complaints, []);
  const filtered = complaints.filter((c) => c.id !== id);
  if (filtered.length === complaints.length) return false;
  writeJson(KEYS.complaints, filtered);

  const analyses = readJson<AIComplaintAnalysis[]>(KEYS.analyses, []);
  writeJson(KEYS.analyses, analyses.filter((a) => a.complaint_id !== id));
  return true;
}

// ============================================================
// SAMPLE DEMO DATA (Explicitly tagged is_sample = true)
// ============================================================
export function loadLocalSampleData(): { inserted: number } {
  const samples = buildSampleComplaints();
  const existing = readJson<Complaint[]>(KEYS.complaints, []);
  const existingIds = new Set(existing.map((c) => c.tracking_id));
  const toInsert = samples.filter((s) => !existingIds.has(s.tracking_id));
  if (toInsert.length > 0) {
    writeJson(KEYS.complaints, [...toInsert, ...existing]);
  }
  return { inserted: toInsert.length };
}

export function clearLocalSampleData(): { removed: number } {
  const existing = readJson<Complaint[]>(KEYS.complaints, []);
  const sampleIds = new Set(existing.filter((c) => c.is_sample).map((c) => c.id));
  if (sampleIds.size > 0) {
    writeJson(KEYS.complaints, existing.filter((c) => !c.is_sample));
    const analyses = readJson<AIComplaintAnalysis[]>(KEYS.analyses, []);
    writeJson(KEYS.analyses, analyses.filter((a) => !sampleIds.has(a.complaint_id)));
  }
  return { removed: sampleIds.size };
}

// ============================================================
// AI WASTE IMAGE DETECTIONS
// ============================================================
export function listLocalWasteDetections(limit = 50): AIWasteDetection[] {
  return readJson<AIWasteDetection[]>(KEYS.detections, []).slice(0, limit);
}

export function saveLocalWasteDetection(
  detection: AIWasteDetection
): AIWasteDetection {
  const record: AIWasteDetection = {
    ...detection,
    id: detection.id || makeId("det"),
    created_at: detection.created_at || new Date().toISOString(),
  };
  const existing = readJson<AIWasteDetection[]>(KEYS.detections, []);
  // Deduplicate by id just in case
  const next = [record, ...existing.filter((d) => d.id !== record.id)].slice(0, 100);
  writeJson(KEYS.detections, next);
  return record;
}

// ============================================================
// CLEANBOT CHAT MESSAGES
// ============================================================
export function listLocalChatMessages(sessionId: string): ChatMessage[] {
  return readJson<ChatMessage[]>(`${KEYS.chatPrefix}${sessionId}`, []);
}

export function saveLocalChatMessages(
  sessionId: string,
  newMessages: ChatMessage[]
): ChatMessage[] {
  const existing = listLocalChatMessages(sessionId);
  const existingIds = new Set(existing.map((m) => m.id));
  const merged = [...existing];
  for (const m of newMessages) {
    if (!existingIds.has(m.id)) {
      merged.push(m);
      existingIds.add(m.id);
    }
  }
  writeJson(`${KEYS.chatPrefix}${sessionId}`, merged.slice(-80));
  return merged;
}

export function clearLocalChatMessages(sessionId: string): void {
  if (!isBrowser()) return;
  window.localStorage.removeItem(`${KEYS.chatPrefix}${sessionId}`);
}

// ============================================================
// RECYCLING ADVISOR QUERIES
// ============================================================
export function listLocalRecyclingQueries(limit = 20): RecyclingQuery[] {
  return readJson<RecyclingQuery[]>(KEYS.recycling, []).slice(0, limit);
}

export function saveLocalRecyclingQuery(
  record: RecyclingQuery
): RecyclingQuery {
  const saved: RecyclingQuery = {
    ...record,
    id: record.id || makeId("rec"),
    created_at: record.created_at || new Date().toISOString(),
  };
  const existing = readJson<RecyclingQuery[]>(KEYS.recycling, []);
  const next = [saved, ...existing.filter((r) => r.id !== saved.id)].slice(0, 50);
  writeJson(KEYS.recycling, next);
  return saved;
}

// ============================================================
// AI ENVIRONMENTAL REPORTS & INSIGHTS
// ============================================================
export function listLocalAIReports(
  reportType?: AIReportRecord["report_type"]
): AIReportRecord[] {
  const all = readJson<AIReportRecord[]>(KEYS.reports, []);
  const sorted = [...all].sort(
    (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
  );
  return reportType ? sorted.filter((r) => r.report_type === reportType) : sorted;
}

export function saveLocalAIReport(record: AIReportRecord): AIReportRecord {
  const saved: AIReportRecord = {
    ...record,
    id: record.id || makeId("rep"),
    created_at: record.created_at || new Date().toISOString(),
  };
  const existing = readJson<AIReportRecord[]>(KEYS.reports, []);
  const next = [saved, ...existing.filter((r) => r.id !== saved.id)].slice(0, 50);
  writeJson(KEYS.reports, next);
  return saved;
}
