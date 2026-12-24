import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import crypto from "crypto";
import fs from "fs/promises";
import path from "path";
import { buildSampleComplaints } from "./sample-data";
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

if (typeof window !== "undefined") {
  throw new Error("src/lib/db.ts is server-only and must never be imported in client code.");
}

interface LocalDatabase {
  complaints: Complaint[];
  ai_complaint_analyses: AIComplaintAnalysis[];
  ai_waste_detections: AIWasteDetection[];
  ai_chat_messages: ChatMessage[];
  recycling_queries: RecyclingQuery[];
  ai_reports: AIReportRecord[];
}

const EMPTY_DB: LocalDatabase = {
  complaints: [],
  ai_complaint_analyses: [],
  ai_waste_detections: [],
  ai_chat_messages: [],
  recycling_queries: [],
  ai_reports: [],
};

const LOCAL_DB_PATH = path.join(process.cwd(), "data", "local-db.json");

export function isSupabaseConfigured(): boolean {
  if (process.env.NEXT_PUBLIC_STORAGE_MODE?.trim().toLowerCase() === "local") {
    return false;
  }
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  return Boolean(url && key && url.startsWith("http"));
}

function getSupabaseAdmin(): SupabaseClient {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!.trim(),
    process.env.SUPABASE_SERVICE_ROLE_KEY!.trim(),
    { auth: { persistSession: false, autoRefreshToken: false } }
  );
}

async function readLocalDb(): Promise<LocalDatabase> {
  try {
    const raw = await fs.readFile(LOCAL_DB_PATH, "utf-8");
    const parsed = JSON.parse(raw) as Partial<LocalDatabase>;
    return {
      complaints: parsed.complaints ?? [],
      ai_complaint_analyses: parsed.ai_complaint_analyses ?? [],
      ai_waste_detections: parsed.ai_waste_detections ?? [],
      ai_chat_messages: parsed.ai_chat_messages ?? [],
      recycling_queries: parsed.recycling_queries ?? [],
      ai_reports: parsed.ai_reports ?? [],
    };
  } catch {
    return structuredClone(EMPTY_DB);
  }
}

async function writeLocalDb(db: LocalDatabase): Promise<void> {
  await fs.mkdir(path.dirname(LOCAL_DB_PATH), { recursive: true });
  await fs.writeFile(LOCAL_DB_PATH, JSON.stringify(db, null, 2), "utf-8");
}

function generateTrackingId(): string {
  const year = new Date().getFullYear();
  const rand = crypto.randomBytes(2).toString("hex").toUpperCase();
  const seq = String(Math.floor(1000 + Math.random() * 9000));
  return `KCH-${year}-${seq}${rand}`;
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
    ai_analysis: latestMap.get(c.id) ?? null,
  }));
}

// ============================================================
// COMPLAINTS
// ============================================================
export async function listComplaints(filters?: {
  status?: string;
  area?: string;
  urgency?: string;
  category?: string;
  search?: string;
  trackingId?: string;
}): Promise<Complaint[]> {
  let rows: Complaint[] = [];

  if (isSupabaseConfigured()) {
    const sb = getSupabaseAdmin();
    const { data: complaints, error } = await sb
      .from("complaints")
      .select("*")
      .order("created_at", { ascending: false });
    if (error) throw new Error(error.message);

    const { data: analyses } = await sb
      .from("ai_complaint_analyses")
      .select("*")
      .order("created_at", { ascending: false });

    rows = attachLatestAnalyses(
      (complaints ?? []) as Complaint[],
      (analyses ?? []) as AIComplaintAnalysis[]
    );
  } else {
    const db = await readLocalDb();
    const sorted = [...db.complaints].sort(
      (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
    );
    rows = attachLatestAnalyses(sorted, db.ai_complaint_analyses);
  }

  return rows.filter((c) => {
    if (filters?.trackingId && c.tracking_id.toUpperCase() !== filters.trackingId.toUpperCase()) {
      return false;
    }
    if (filters?.status && filters.status !== "all" && c.status !== filters.status) {
      return false;
    }
    if (filters?.area && filters.area !== "all" && c.area !== filters.area) {
      return false;
    }
    if (filters?.urgency && filters.urgency !== "all") {
      const urg = c.official_urgency ?? c.ai_analysis?.urgency_level ?? "";
      if (urg !== filters.urgency) return false;
    }
    if (filters?.category && filters.category !== "all") {
      const cat = c.official_category ?? c.ai_analysis?.suggested_category ?? c.user_selected_category ?? "";
      if (cat !== filters.category) return false;
    }
    if (filters?.search) {
      const q = filters.search.toLowerCase();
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

export async function getComplaintByIdOrTracking(idOrTracking: string): Promise<Complaint | null> {
  const all = await listComplaints();
  return (
    all.find(
      (c) =>
        c.id === idOrTracking ||
        c.tracking_id.toUpperCase() === idOrTracking.trim().toUpperCase()
    ) ?? null
  );
}

export async function createComplaint(input: {
  citizen_name?: string;
  citizen_contact?: string | null;
  area: string;
  district: string;
  landmark: string;
  description: string;
  user_selected_category?: WasteCategory | null;
}): Promise<Complaint> {
  const now = new Date().toISOString();
  const complaint: Complaint = {
    id: crypto.randomUUID(),
    tracking_id: generateTrackingId(),
    citizen_name: input.citizen_name?.trim() || "Anonymous Citizen",
    citizen_contact: input.citizen_contact ?? null,
    area: input.area,
    district: input.district,
    landmark: input.landmark,
    description: input.description,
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
  };

  if (isSupabaseConfigured()) {
    const sb = getSupabaseAdmin();
    const { data, error } = await sb.from("complaints").insert(complaint).select().single();
    if (error) throw new Error(error.message);
    return data as Complaint;
  }

  const db = await readLocalDb();
  db.complaints.unshift(complaint);
  await writeLocalDb(db);
  return complaint;
}

export async function updateComplaintAiStatus(
  complaintId: string,
  aiStatus: Complaint["ai_status"]
): Promise<void> {
  const updated_at = new Date().toISOString();
  if (isSupabaseConfigured()) {
    const sb = getSupabaseAdmin();
    await sb.from("complaints").update({ ai_status: aiStatus, updated_at }).eq("id", complaintId);
    return;
  }
  const db = await readLocalDb();
  const target = db.complaints.find((c) => c.id === complaintId);
  if (target) {
    target.ai_status = aiStatus;
    target.updated_at = updated_at;
    await writeLocalDb(db);
  }
}

export async function saveComplaintAnalysis(input: {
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
}): Promise<AIComplaintAnalysis> {
  const record: AIComplaintAnalysis = {
    id: crypto.randomUUID(),
    ...input,
    human_review_status: "awaiting_review",
    created_at: new Date().toISOString(),
  };

  if (isSupabaseConfigured()) {
    const sb = getSupabaseAdmin();
    const { data, error } = await sb
      .from("ai_complaint_analyses")
      .insert(record)
      .select()
      .single();
    if (error) throw new Error(error.message);
    await updateComplaintAiStatus(input.complaint_id, "completed");
    return data as AIComplaintAnalysis;
  }

  const db = await readLocalDb();
  db.ai_complaint_analyses.unshift(record);
  const comp = db.complaints.find((c) => c.id === input.complaint_id);
  if (comp) {
    comp.ai_status = "completed";
    comp.updated_at = new Date().toISOString();
  }
  await writeLocalDb(db);
  return record;
}

export async function reviewComplaintByAdmin(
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
): Promise<Complaint | null> {
  const now = new Date().toISOString();

  if (isSupabaseConfigured()) {
    const sb = getSupabaseAdmin();
    const { data, error } = await sb
      .from("complaints")
      .update({
        status: review.status,
        official_category: review.official_category ?? null,
        official_urgency: review.official_urgency ?? null,
        official_department: review.official_department ?? null,
        admin_notes: review.admin_notes ?? null,
        reviewed_by: review.reviewed_by,
        reviewed_at: now,
        updated_at: now,
      })
      .eq("id", id)
      .select()
      .single();
    if (error) return null;

    if (review.human_review_status) {
      await sb
        .from("ai_complaint_analyses")
        .update({ human_review_status: review.human_review_status })
        .eq("complaint_id", id);
    }
    return getComplaintByIdOrTracking(data.id);
  }

  const db = await readLocalDb();
  const target = db.complaints.find((c) => c.id === id);
  if (!target) return null;

  target.status = review.status;
  target.official_category = review.official_category ?? target.official_category;
  target.official_urgency = review.official_urgency ?? target.official_urgency;
  target.official_department = review.official_department ?? target.official_department;
  target.admin_notes = review.admin_notes ?? target.admin_notes;
  target.reviewed_by = review.reviewed_by;
  target.reviewed_at = now;
  target.updated_at = now;

  if (review.human_review_status) {
    for (const a of db.ai_complaint_analyses) {
      if (a.complaint_id === id) {
        a.human_review_status = review.human_review_status;
      }
    }
  }

  await writeLocalDb(db);
  return attachLatestAnalyses([target], db.ai_complaint_analyses)[0];
}

export async function deleteComplaint(id: string): Promise<boolean> {
  if (isSupabaseConfigured()) {
    const sb = getSupabaseAdmin();
    const { error } = await sb.from("complaints").delete().eq("id", id);
    return !error;
  }
  const db = await readLocalDb();
  const before = db.complaints.length;
  db.complaints = db.complaints.filter((c) => c.id !== id);
  db.ai_complaint_analyses = db.ai_complaint_analyses.filter((a) => a.complaint_id !== id);
  await writeLocalDb(db);
  return db.complaints.length < before;
}

// ============================================================
// WASTE IMAGE DETECTIONS
// ============================================================
export async function saveWasteDetection(
  input: Omit<AIWasteDetection, "id" | "created_at">
): Promise<AIWasteDetection> {
  const record: AIWasteDetection = {
    id: crypto.randomUUID(),
    ...input,
    created_at: new Date().toISOString(),
  };

  if (isSupabaseConfigured()) {
    const sb = getSupabaseAdmin();
    const { data, error } = await sb.from("ai_waste_detections").insert(record).select().single();
    if (error) throw new Error(error.message);
    return data as AIWasteDetection;
  }

  const db = await readLocalDb();
  db.ai_waste_detections.unshift(record);
  await writeLocalDb(db);
  return record;
}

export async function listWasteDetections(limit = 50): Promise<AIWasteDetection[]> {
  if (isSupabaseConfigured()) {
    const sb = getSupabaseAdmin();
    const { data, error } = await sb
      .from("ai_waste_detections")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(limit);
    if (error) throw new Error(error.message);
    return (data ?? []) as AIWasteDetection[];
  }
  const db = await readLocalDb();
  return db.ai_waste_detections.slice(0, limit);
}

// ============================================================
// CLEANBOT CHAT HISTORY
// ============================================================
export async function listChatMessages(sessionId: string): Promise<ChatMessage[]> {
  if (isSupabaseConfigured()) {
    const sb = getSupabaseAdmin();
    const { data, error } = await sb
      .from("ai_chat_messages")
      .select("*")
      .eq("session_id", sessionId)
      .order("created_at", { ascending: true });
    if (error) throw new Error(error.message);
    return (data ?? []) as ChatMessage[];
  }
  const db = await readLocalDb();
  return db.ai_chat_messages.filter((m) => m.session_id === sessionId);
}

export async function saveChatMessage(
  input: Omit<ChatMessage, "id" | "created_at">
): Promise<ChatMessage> {
  const record: ChatMessage = {
    id: crypto.randomUUID(),
    ...input,
    created_at: new Date().toISOString(),
  };

  if (isSupabaseConfigured()) {
    const sb = getSupabaseAdmin();
    const { data, error } = await sb.from("ai_chat_messages").insert(record).select().single();
    if (error) throw new Error(error.message);
    return data as ChatMessage;
  }
  const db = await readLocalDb();
  db.ai_chat_messages.push(record);
  await writeLocalDb(db);
  return record;
}

// ============================================================
// RECYCLING ADVISOR QUERIES
// ============================================================
export async function saveRecyclingQuery(
  input: Omit<RecyclingQuery, "id" | "created_at">
): Promise<RecyclingQuery> {
  const record: RecyclingQuery = {
    id: crypto.randomUUID(),
    ...input,
    created_at: new Date().toISOString(),
  };

  if (isSupabaseConfigured()) {
    const sb = getSupabaseAdmin();
    const { data, error } = await sb.from("recycling_queries").insert(record).select().single();
    if (error) throw new Error(error.message);
    return data as RecyclingQuery;
  }
  const db = await readLocalDb();
  db.recycling_queries.unshift(record);
  await writeLocalDb(db);
  return record;
}

export async function listRecyclingQueries(limit = 20): Promise<RecyclingQuery[]> {
  if (isSupabaseConfigured()) {
    const sb = getSupabaseAdmin();
    const { data, error } = await sb
      .from("recycling_queries")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(limit);
    if (error) throw new Error(error.message);
    return (data ?? []) as RecyclingQuery[];
  }
  const db = await readLocalDb();
  return db.recycling_queries.slice(0, limit);
}

// ============================================================
// AI REPORTS & INSIGHTS
// ============================================================
export async function saveAIReport(
  input: Omit<AIReportRecord, "id" | "created_at">
): Promise<AIReportRecord> {
  const record: AIReportRecord = {
    id: crypto.randomUUID(),
    ...input,
    created_at: new Date().toISOString(),
  };

  if (isSupabaseConfigured()) {
    const sb = getSupabaseAdmin();
    const { data, error } = await sb.from("ai_reports").insert(record).select().single();
    if (error) throw new Error(error.message);
    return data as AIReportRecord;
  }
  const db = await readLocalDb();
  db.ai_reports.unshift(record);
  await writeLocalDb(db);
  return record;
}

export async function listAIReports(reportType?: AIReportRecord["report_type"]): Promise<AIReportRecord[]> {
  if (isSupabaseConfigured()) {
    const sb = getSupabaseAdmin();
    let q = sb.from("ai_reports").select("*").order("created_at", { ascending: false }).limit(30);
    if (reportType) q = q.eq("report_type", reportType);
    const { data, error } = await q;
    if (error) throw new Error(error.message);
    return (data ?? []) as AIReportRecord[];
  }
  const db = await readLocalDb();
  return reportType
    ? db.ai_reports.filter((r) => r.report_type === reportType)
    : db.ai_reports;
}

// ============================================================
// EXPLICIT OPT-IN SAMPLE DATA SEED / CLEAR
// ============================================================
export async function loadSampleDemoData(): Promise<{ inserted: number }> {
  const samples = buildSampleComplaints();

  if (isSupabaseConfigured()) {
    const sb = getSupabaseAdmin();
    const { data: existing } = await sb
      .from("complaints")
      .select("tracking_id")
      .eq("is_sample", true);
    const existingIds = new Set((existing ?? []).map((r: { tracking_id: string }) => r.tracking_id));
    const toInsert = samples.filter((s) => !existingIds.has(s.tracking_id));
    if (toInsert.length > 0) {
      const { error } = await sb.from("complaints").insert(
        toInsert.map(({ id: _unused, ...rest }) => {
          void _unused;
          return rest;
        })
      );
      if (error) throw new Error(error.message);
    }
    return { inserted: toInsert.length };
  }

  const db = await readLocalDb();
  const existingIds = new Set(db.complaints.map((c) => c.tracking_id));
  const toInsert = samples.filter((s) => !existingIds.has(s.tracking_id));
  db.complaints = [...toInsert, ...db.complaints];
  await writeLocalDb(db);
  return { inserted: toInsert.length };
}

export async function clearSampleDemoData(): Promise<{ removed: number }> {
  if (isSupabaseConfigured()) {
    const sb = getSupabaseAdmin();
    const { data } = await sb.from("complaints").select("id").eq("is_sample", true);
    const count = data?.length ?? 0;
    await sb.from("complaints").delete().eq("is_sample", true);
    return { removed: count };
  }
  const db = await readLocalDb();
  const sampleIds = new Set(db.complaints.filter((c) => c.is_sample).map((c) => c.id));
  db.complaints = db.complaints.filter((c) => !c.is_sample);
  db.ai_complaint_analyses = db.ai_complaint_analyses.filter((a) => !sampleIds.has(a.complaint_id));
  await writeLocalDb(db);
  return { removed: sampleIds.size };
}
