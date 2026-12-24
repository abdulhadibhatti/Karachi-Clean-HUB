export const WASTE_CATEGORIES = [
  "Plastic",
  "Paper",
  "Glass",
  "Metal",
  "Organic",
  "Household",
  "Mixed Waste",
] as const;

export type WasteCategory = (typeof WASTE_CATEGORIES)[number];

export const URGENCY_LEVELS = ["Low", "Medium", "High"] as const;
export type UrgencyLevel = (typeof URGENCY_LEVELS)[number];

export const COMPLAINT_STATUSES = [
  "pending_review",
  "under_review",
  "scheduled",
  "in_progress",
  "resolved",
  "rejected",
] as const;
export type ComplaintStatus = (typeof COMPLAINT_STATUSES)[number];

export const STATUS_LABELS: Record<ComplaintStatus, string> = {
  pending_review: "Pending Admin Review",
  under_review: "Under Review",
  scheduled: "Collection Scheduled",
  in_progress: "Cleanup In Progress",
  resolved: "Resolved",
  rejected: "Rejected",
};

export interface KarachiArea {
  name: string;
  district: string;
  town: string;
}

export const KARACHI_AREAS: KarachiArea[] = [
  { name: "Saddar", district: "South", town: "Saddar Town" },
  { name: "Clifton", district: "South", town: "Clifton Cantonment" },
  { name: "DHA Phase 6", district: "South", town: "Defence Housing Authority" },
  { name: "Lyari", district: "South", town: "Lyari Town" },
  { name: "Gulshan-e-Iqbal", district: "East", town: "Gulshan Town" },
  { name: "PECHS", district: "East", town: "Jamshed Town" },
  { name: "Bahadurabad", district: "East", town: "Jamshed Town" },
  { name: "Jamshed Town", district: "East", town: "Jamshed Town" },
  { name: "Korangi", district: "Korangi", town: "Korangi Town" },
  { name: "Landhi", district: "Korangi", town: "Landhi Town" },
  { name: "Shah Faisal", district: "Korangi", town: "Shah Faisal Town" },
  { name: "Malir", district: "Malir", town: "Malir Town" },
  { name: "North Nazimabad", district: "Central", town: "North Nazimabad Town" },
  { name: "Federal B Area", district: "Central", town: "Gulberg Town" },
  { name: "Nazimabad", district: "Central", town: "Liaquatabad Town" },
  { name: "Orangi Town", district: "West", town: "Orangi Town" },
  { name: "SITE Area", district: "Keamari", town: "SITE Town" },
  { name: "Keamari", district: "Keamari", town: "Keamari Town" },
];

export interface AIComplaintAnalysis {
  id: string;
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
  human_review_status: "awaiting_review" | "accepted" | "modified" | "dismissed";
  created_at: string;
}

export interface Complaint {
  id: string;
  tracking_id: string;
  citizen_name: string;
  citizen_contact: string | null;
  area: string;
  district: string;
  landmark: string;
  description: string;
  image_url: string | null;
  user_selected_category: WasteCategory | null;
  official_category: WasteCategory | null;
  official_urgency: UrgencyLevel | null;
  official_department: string | null;
  status: ComplaintStatus;
  reviewed_by: string | null;
  reviewed_at: string | null;
  admin_notes: string | null;
  ai_status: "pending" | "completed" | "unavailable" | "error";
  is_sample: boolean;
  created_at: string;
  updated_at: string;
  ai_analysis?: AIComplaintAnalysis | null;
}

export interface AIWasteDetection {
  id: string;
  complaint_id: string | null;
  file_name: string;
  mime_type: string;
  file_size_bytes: number;
  primary_waste_type: WasteCategory;
  detected_types: WasteCategory[];
  disposal_method: string;
  recycling_method: string;
  environmental_note: string | null;
  hazard_warning: string | null;
  confidence_score: number | null;
  confidence_supported: boolean;
  confidence_note: string | null;
  model_name: string;
  raw_summary: string | null;
  created_at: string;
}

export interface ChatMessage {
  id: string;
  session_id: string;
  role: "user" | "assistant";
  content: string;
  language: "en" | "ur" | "roman-ur" | "auto";
  related_tracking_id: string | null;
  model_name: string | null;
  created_at: string;
}

export interface RecyclingQuery {
  id: string;
  user_query: string;
  language: string;
  has_image: boolean;
  image_file_name: string | null;
  detected_material: string;
  recycling_steps: string[];
  separation_instructions: string[];
  reuse_ideas: string[];
  environmental_tips: string[];
  karachi_guidance: string;
  recyclable: boolean | null;
  model_name: string;
  created_at: string;
}

export interface AreaMetric {
  area: string;
  district: string;
  totalComplaints: number;
  openComplaints: number;
  highUrgencyCount: number;
  resolvedCount: number;
  repeatLocations: string[];
  topCategory: string;
  riskLevel: "Low" | "Moderate" | "High" | "Critical";
  priorityScore: number;
}

export interface DeterministicAnalytics {
  totalComplaints: number;
  openComplaints: number;
  resolvedComplaints: number;
  pendingReviewComplaints: number;
  sampleRecordCount: number;
  realRecordCount: number;
  categoryCounts: { category: string; count: number }[];
  urgencyCounts: { urgency: string; count: number }[];
  statusCounts: { status: string; count: number }[];
  areaMetrics: AreaMetric[];
  repeatedLocations: { area: string; location: string; count: number; latestDate: string }[];
  dailyTrend: { date: string; count: number }[];
  periodStart: string;
  periodEnd: string;
}

export interface AIReportRecord {
  id: string;
  report_type: "daily" | "weekly" | "collection_recommendations" | "hotspot_analysis";
  title: string;
  period_start: string;
  period_end: string;
  source_record_count: number;
  includes_sample_data: boolean;
  deterministic_metrics: Record<string, unknown>;
  ai_summary: string | null;
  structured_insights: Record<string, unknown>;
  model_name: string | null;
  disclaimer: string;
  created_at: string;
}

export interface SystemStatus {
  geminiConfigured: boolean;
  geminiModel: string;
  storageMode: "supabase" | "local";
  supabaseConfigured: boolean;
  localDemoMode: boolean;
  adminPasscodeRequired: boolean;
}
