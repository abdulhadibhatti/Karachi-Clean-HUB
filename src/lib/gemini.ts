import { GoogleGenAI } from "@google/genai";
import { z } from "zod";
import {
  URGENCY_LEVELS,
  WASTE_CATEGORIES,
  type Complaint,
  type DeterministicAnalytics,
  type WasteCategory,
} from "./types";

if (typeof window !== "undefined") {
  throw new Error("src/lib/gemini.ts is server-only and must never be imported in client code.");
}

export const GEMINI_MODEL = process.env.GEMINI_MODEL?.trim() || "gemini-3.5-flash-lite";

export function isGeminiConfigured(): boolean {
  const key = process.env.GEMINI_API_KEY?.trim();
  return Boolean(key && key !== "your_gemini_api_key_here" && key.length > 10);
}

export type AIErrorCode = "NOT_CONFIGURED" | "RATE_LIMITED" | "INVALID_RESPONSE" | "API_ERROR";

export class AIUnavailableError extends Error {
  code: AIErrorCode;
  statusCode: number;

  constructor(code: AIErrorCode, message: string, statusCode = 503) {
    super(message);
    this.name = "AIUnavailableError";
    this.code = code;
    this.statusCode = statusCode;
  }
}

function getClient(): GoogleGenAI {
  if (!isGeminiConfigured()) {
    throw new AIUnavailableError(
      "NOT_CONFIGURED",
      "Gemini AI is not configured yet. Add GEMINI_API_KEY to your server .env.local file and restart the server to enable live AI analysis.",
      503
    );
  }
  return new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY!.trim() });
}

function mapGeminiError(err: unknown): AIUnavailableError {
  if (err instanceof AIUnavailableError) return err;
  const raw = err instanceof Error ? err.message : String(err);
  const lower = raw.toLowerCase();

  if (lower.includes("429") || lower.includes("resource_exhausted") || lower.includes("quota") || lower.includes("rate limit")) {
    return new AIUnavailableError(
      "RATE_LIMITED",
      "Gemini API rate limit or quota was reached. Please wait a moment and try again.",
      429
    );
  }
  if (lower.includes("api key") || lower.includes("permission_denied") || lower.includes("401") || lower.includes("403")) {
    return new AIUnavailableError(
      "NOT_CONFIGURED",
      "Gemini API rejected the configured key. Verify GEMINI_API_KEY in .env.local.",
      503
    );
  }
  if (err instanceof SyntaxError || err instanceof z.ZodError) {
    return new AIUnavailableError(
      "INVALID_RESPONSE",
      "Gemini returned an unexpected response format. Please retry the analysis.",
      502
    );
  }
  if (lower.includes("not found") || lower.includes("no longer available") || lower.includes("404")) {
    return new AIUnavailableError(
      "API_ERROR",
      `Configured Gemini model (${GEMINI_MODEL}) is not available for this API key. Try setting GEMINI_MODEL=gemini-3.5-flash-lite in .env.`,
      502
    );
  }
  console.error("Gemini API error:", raw.slice(0, 400));
  return new AIUnavailableError(
    "API_ERROR",
    "The AI service is temporarily unavailable. Your request could not be analyzed right now — please try again later.",
    502
  );
}

function extractJsonObject(text: string): unknown {
  const trimmed = text.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1].trim() : trimmed;
  return JSON.parse(candidate);
}

// ============================================================
// 1. AI WASTE IMAGE RECOGNITION
// ============================================================
const WasteRecognitionOutputSchema = z.object({
  primary_waste_type: z.enum(WASTE_CATEGORIES),
  detected_types: z.array(z.enum(WASTE_CATEGORIES)).min(1),
  summary: z.string().min(5),
  disposal_method: z.string().min(5),
  recycling_method: z.string().min(5),
  environmental_note: z.string().optional().default(""),
  hazard_warning: z.string().optional().default(""),
});

export async function analyzeWasteImage(params: {
  imageBase64: string;
  mimeType: string;
}) {
  const ai = getClient();
  try {
    const response = await ai.models.generateContent({
      model: GEMINI_MODEL,
      contents: [
        {
          role: "user",
          parts: [
            {
              text: `You are an expert AI waste recognition system for KARACHI CLEAN HUB, a smart city waste management platform in Karachi, Pakistan.
Carefully inspect the uploaded photo.
Classify visible waste strictly using ONLY these exact labels:
Plastic, Paper, Glass, Metal, Organic, Household, Mixed Waste.

Rules:
- Be factual and describe only what is genuinely visible in the image.
- If the image does NOT show garbage/waste clearly, select "Mixed Waste" or the closest category and explain honestly in "summary" that waste is unclear or not visible.
- Do NOT invent numeric confidence percentages — this endpoint provides qualitative classification only.
- Tailor disposal and recycling guidance practically for Karachi residents.

Return ONLY valid JSON matching this schema:
{
  "primary_waste_type": "Plastic | Paper | Glass | Metal | Organic | Household | Mixed Waste",
  "detected_types": ["one or more exact labels from the 7 categories"],
  "summary": "concise factual description of the visible waste items",
  "disposal_method": "clear step-by-step proper disposal instructions",
  "recycling_method": "practical sorting, cleaning, and recycling advice",
  "environmental_note": "brief environmental impact note",
  "hazard_warning": "any sharp/glass/battery/medical/chemical hazard warning, or empty string if none"
}`,
            },
            {
              inlineData: {
                mimeType: params.mimeType,
                data: params.imageBase64,
              },
            },
          ],
        },
      ],
      config: {
        responseMimeType: "application/json",
        temperature: 0.2,
      },
    });

    const text = response.text ?? "";
    if (!text) {
      throw new AIUnavailableError("INVALID_RESPONSE", "Gemini returned an empty response.", 502);
    }

    const parsed = WasteRecognitionOutputSchema.parse(extractJsonObject(text));
    const uniqueTypes: WasteCategory[] = Array.from(
      new Set([parsed.primary_waste_type, ...parsed.detected_types])
    );

    return {
      result: {
        ...parsed,
        detected_types: uniqueTypes,
      },
      model: GEMINI_MODEL,
      confidence_supported: false,
      confidence_score: null as number | null,
      confidence_note:
        "Gemini Vision returns qualitative visual classification without calibrated per-class probability scores, so no synthetic confidence percentage is displayed.",
    };
  } catch (err) {
    throw mapGeminiError(err);
  }
}

// ============================================================
// 2. AI COMPLAINT ANALYZER (Advisory only)
// ============================================================
const ComplaintAnalysisOutputSchema = z.object({
  suggested_category: z.enum(WASTE_CATEGORIES),
  urgency_level: z.enum(URGENCY_LEVELS),
  responsible_department: z.string().min(3),
  summary: z.string().min(5),
  recommended_action: z.string().min(5),
  reasoning: z.string().min(5),
});

export async function analyzeComplaintText(params: {
  area: string;
  district: string;
  landmark: string;
  description: string;
  userSelectedCategory?: string | null;
}) {
  const ai = getClient();
  try {
    const response = await ai.models.generateContent({
      model: GEMINI_MODEL,
      contents: [
        {
          role: "user",
          parts: [
            {
              text: `You are an AI complaint triage assistant for KARACHI CLEAN HUB.
Your output is strictly ADVISORY and will ALWAYS be reviewed by a human municipal administrator before official action.

Area: ${params.area} (${params.district} District)
Landmark: ${params.landmark}
Citizen-selected category: ${params.userSelectedCategory ?? "Not selected"}
Complaint Description: """${params.description}"""

Classify strictly using:
- suggested_category: ONLY one of Plastic, Paper, Glass, Metal, Organic, Household, Mixed Waste
- urgency_level: ONLY Low, Medium, or High (High if near school/hospital/drain/blocking road/health hazard/rotting organic waste/repeated dumping)
- responsible_department: appropriate Karachi sanitation authority (e.g., SSWMB South Zone Operations, SSWMB East Zone Operations, SSWMB Central Zone Operations, SSWMB West Zone Operations, SSWMB Korangi Zone Operations, Clifton Cantonment Sanitation, Storm Drain Cell, etc.)

Return ONLY valid JSON:
{
  "suggested_category": "one of the 7 labels",
  "urgency_level": "Low | Medium | High",
  "responsible_department": "department name",
  "summary": "short 1-2 sentence neutral complaint summary",
  "recommended_action": "concrete next step recommended for human administrator review",
  "reasoning": "concise rationale for category and urgency level"
}`,
            },
          ],
        },
      ],
      config: {
        responseMimeType: "application/json",
        temperature: 0.2,
      },
    });

    const text = response.text ?? "";
    if (!text) {
      throw new AIUnavailableError("INVALID_RESPONSE", "Gemini returned an empty response.", 502);
    }

    const parsed = ComplaintAnalysisOutputSchema.parse(extractJsonObject(text));
    return {
      result: parsed,
      model: GEMINI_MODEL,
      confidence_supported: false,
      confidence_score: null as number | null,
    };
  } catch (err) {
    throw mapGeminiError(err);
  }
}

// ============================================================
// 3. CLEANBOT CHATBOT (English, Urdu, Roman Urdu)
// ============================================================
export async function chatWithCleanBot(params: {
  message: string;
  language: "en" | "ur" | "roman-ur" | "auto";
  history: { role: "user" | "assistant"; content: string }[];
  trackingLookup?: Complaint | null;
}) {
  const ai = getClient();
  const languageDirective =
    params.language === "ur"
      ? "Always respond in polite, clear Urdu script (اردو)."
      : params.language === "roman-ur"
        ? "Always respond in natural, friendly Roman Urdu (Urdu written with English letters, e.g., 'Aap kachre ki shikayat Report page par darj kar sakte hain')."
        : params.language === "en"
          ? "Always respond in clear, concise English."
          : "Detect the user's language and reply in the SAME language: English, Urdu script (اردو), or Roman Urdu.";

  const trackingNote = params.trackingLookup
    ? `\n\nActual complaint record found in database for ${params.trackingLookup.tracking_id}:
- Area: ${params.trackingLookup.area}, Landmark: ${params.trackingLookup.landmark}
- Official Status: ${params.trackingLookup.status} (human-controlled)
- Official Category: ${params.trackingLookup.official_category ?? "Pending admin review"}
- Official Urgency: ${params.trackingLookup.official_urgency ?? "Pending admin review"}
- Submitted: ${params.trackingLookup.created_at}
- Sample demo record: ${params.trackingLookup.is_sample ? "Yes" : "No"}
Quote only these factual fields.`
    : "";

  try {
    const contents = [
      ...params.history.slice(-10).map((m) => ({
        role: m.role === "assistant" ? ("model" as const) : ("user" as const),
        parts: [{ text: m.content.slice(0, 1500) }],
      })),
      {
        role: "user" as const,
        parts: [{ text: params.message.slice(0, 1500) }],
      },
    ];

    const response = await ai.models.generateContent({
      model: GEMINI_MODEL,
      contents,
      config: {
        systemInstruction: `You are CleanBot, the AI Waste Management Assistant for KARACHI CLEAN HUB.
${languageDirective}

Your responsibilities:
1. Answer waste management and sanitation questions practically for Karachi citizens.
2. Explain recycling and segregation methods (Plastic, Paper, Glass, Metal, Organic, Household, Mixed Waste).
3. Guide citizens on how to report garbage using the app's Report Garbage page (/report) and AI Waste Scanner (/detect).
4. Guide citizens on complaint tracking using the Track Complaint page (/track) with their Tracking ID (e.g., KCH-...).
5. Share practical environmental awareness and waste-reduction tips suitable for Karachi homes and markets.

Strict honesty rules:
- Never fabricate live sensor readings, fake complaint statuses, or unverified phone numbers/addresses.
- Always remind users that AI only assists triage — human municipal administrators review and resolve official complaints.
- Keep responses concise, structured, and warm (use short bullets where helpful).${trackingNote}`,
        temperature: 0.45,
      },
    });

    const reply = response.text?.trim();
    if (!reply) {
      throw new AIUnavailableError("INVALID_RESPONSE", "CleanBot returned an empty reply.", 502);
    }

    return { reply, model: GEMINI_MODEL };
  } catch (err) {
    throw mapGeminiError(err);
  }
}

// ============================================================
// 4. AI RECYCLING ADVISOR
// ============================================================
const RecyclingOutputSchema = z.object({
  detected_material: z.string().min(2),
  recyclable: z.boolean().nullable(),
  recycling_steps: z.array(z.string()).min(1),
  separation_instructions: z.array(z.string()).min(1),
  reuse_ideas: z.array(z.string()).min(1),
  environmental_tips: z.array(z.string()).min(1),
  karachi_guidance: z.string().min(5),
});

export async function runRecyclingAdvisor(params: {
  query: string;
  language: "en" | "ur" | "roman-ur" | "auto";
  image?: { base64: string; mimeType: string };
}) {
  const ai = getClient();
  const langRule =
    params.language === "ur"
      ? "Respond in Urdu script (اردو)."
      : params.language === "roman-ur"
        ? "Respond in natural Roman Urdu."
        : params.language === "en"
          ? "Respond in clear English."
          : "Match the user's language (English, Urdu script, or Roman Urdu).";

  const parts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }> = [
    {
      text: `You are the AI Recycling Advisor for KARACHI CLEAN HUB.
${langRule}
User request: """${params.query || "Please analyze the uploaded waste item and advise how to separate, recycle, and reuse it."}"""

Do NOT invent specific shop addresses or fake recycling center phone numbers.
Return ONLY valid JSON matching:
{
  "detected_material": "material name/category",
  "recyclable": true or false or null if depends on condition,
  "recycling_steps": ["3-5 concrete steps"],
  "separation_instructions": ["2-4 clear cleaning/sorting instructions"],
  "reuse_ideas": ["2-4 creative household reuse ideas"],
  "environmental_tips": ["2-4 practical environmental tips"],
  "karachi_guidance": "practical advice for Karachi (e.g. dry recyclables for local kabari/scrap collection, composting organic waste, keeping hazardous items separate)"
}`,
    },
  ];

  if (params.image) {
    parts.push({
      inlineData: {
        mimeType: params.image.mimeType,
        data: params.image.base64,
      },
    });
  }

  try {
    const response = await ai.models.generateContent({
      model: GEMINI_MODEL,
      contents: [{ role: "user", parts }],
      config: {
        responseMimeType: "application/json",
        temperature: 0.35,
      },
    });

    const text = response.text ?? "";
    if (!text) {
      throw new AIUnavailableError("INVALID_RESPONSE", "Recycling Advisor returned an empty response.", 502);
    }

    const parsed = RecyclingOutputSchema.parse(extractJsonObject(text));
    return { result: parsed, model: GEMINI_MODEL };
  } catch (err) {
    throw mapGeminiError(err);
  }
}

// ============================================================
// 5. AI SMART COLLECTION RECOMMENDATIONS
// ============================================================
const CollectionRecommendationSchema = z.object({
  executive_summary: z.string(),
  priority_actions: z.array(
    z.object({
      area: z.string(),
      priority_level: z.enum(["Critical", "High", "Moderate", "Low"]),
      recommended_action: z.string(),
      rationale: z.string(),
    })
  ),
  operational_suggestions: z.array(z.string()),
  caveat: z.string(),
});

export async function generateCollectionRecommendations(analytics: DeterministicAnalytics) {
  const ai = getClient();
  try {
    const response = await ai.models.generateContent({
      model: GEMINI_MODEL,
      contents: [
        {
          role: "user",
          parts: [
            {
              text: `You are a smart-city waste operations analyst advising Karachi municipal administrators.
Generate prioritized waste collection recommendations STRICTLY grounded in the actual database statistics below.
Never invent complaint numbers, truck GPS locations, or unverified field reports.
Note: ${analytics.sampleRecordCount} of ${analytics.totalComplaints} records are tagged as sample/demo data.

Actual Database Summary:
${JSON.stringify({
  totalComplaints: analytics.totalComplaints,
  openComplaints: analytics.openComplaints,
  resolvedComplaints: analytics.resolvedComplaints,
  areaMetrics: analytics.areaMetrics.slice(0, 10),
  repeatedLocations: analytics.repeatedLocations.slice(0, 10),
  categoryCounts: analytics.categoryCounts,
})}

Return ONLY valid JSON:
{
  "executive_summary": "concise factual overview of which Karachi areas need priority collection",
  "priority_actions": [
    {
      "area": "exact area name from data",
      "priority_level": "Critical | High | Moderate | Low",
      "recommended_action": "concrete dispatch/route suggestion for admin review",
      "rationale": "cite exact counts from the provided JSON"
    }
  ],
  "operational_suggestions": ["2-4 practical dispatch/monitoring improvements"],
  "caveat": "explicit reminder that these recommendations require human admin approval and reflect historical database records only"
}`,
            },
          ],
        },
      ],
      config: {
        responseMimeType: "application/json",
        temperature: 0.2,
      },
    });

    const text = response.text ?? "";
    const parsed = CollectionRecommendationSchema.parse(extractJsonObject(text));
    return { result: parsed, model: GEMINI_MODEL };
  } catch (err) {
    throw mapGeminiError(err);
  }
}

// ============================================================
// 6. AI GARBAGE HOTSPOT ANALYSIS (Strictly Historical)
// ============================================================
const HotspotAnalysisSchema = z.object({
  hotspot_summary: z.string(),
  recurring_patterns: z.array(z.string()),
  area_assessments: z.array(
    z.object({
      area: z.string(),
      risk_level: z.enum(["Critical", "High", "Moderate", "Low"]),
      historical_evidence: z.string(),
      preventive_measure: z.string(),
    })
  ),
  distinction_note: z.string(),
});

export async function generateHotspotAnalysis(analytics: DeterministicAnalytics) {
  const ai = getClient();
  try {
    const response = await ai.models.generateContent({
      model: GEMINI_MODEL,
      contents: [
        {
          role: "user",
          parts: [
            {
              text: `You are analyzing HISTORICAL garbage complaint records for KARACHI CLEAN HUB.
STRICT RULES:
- Base every claim solely on the actual database statistics below.
- Do NOT present historical trends as verified future predictions.
- Clearly distinguish past recorded complaints from future forecasts or live sensor data.
- Sample/demo records included: ${analytics.sampleRecordCount} out of ${analytics.totalComplaints}.

Historical Metrics:
${JSON.stringify({
  totalComplaints: analytics.totalComplaints,
  periodStart: analytics.periodStart,
  periodEnd: analytics.periodEnd,
  areaMetrics: analytics.areaMetrics.slice(0, 12),
  repeatedLocations: analytics.repeatedLocations.slice(0, 12),
  categoryCounts: analytics.categoryCounts,
})}

Return ONLY valid JSON:
{
  "hotspot_summary": "summary of repeated and high-volume historical complaint areas",
  "recurring_patterns": ["factual patterns observed in the historical records"],
  "area_assessments": [
    {
      "area": "exact area name from data",
      "risk_level": "Critical | High | Moderate | Low",
      "historical_evidence": "exact recorded counts and repeated landmarks",
      "preventive_measure": "suggested administrative/community intervention"
    }
  ],
  "distinction_note": "clear statement distinguishing historical complaint analysis from actual future predictions or live IoT telemetry"
}`,
            },
          ],
        },
      ],
      config: {
        responseMimeType: "application/json",
        temperature: 0.2,
      },
    });

    const text = response.text ?? "";
    const parsed = HotspotAnalysisSchema.parse(extractJsonObject(text));
    return { result: parsed, model: GEMINI_MODEL };
  } catch (err) {
    throw mapGeminiError(err);
  }
}

// ============================================================
// 7. AI ENVIRONMENTAL REPORT GENERATOR (Daily / Weekly)
// ============================================================
const EnvironmentalReportSchema = z.object({
  title: z.string(),
  executive_summary: z.string(),
  key_findings: z.array(z.string()),
  most_reported_categories: z.array(z.string()),
  areas_requiring_attention: z.array(z.string()),
  suggested_improvements: z.array(z.string()),
  data_integrity_note: z.string(),
});

export async function generateEnvironmentalReport(params: {
  reportType: "daily" | "weekly";
  analytics: DeterministicAnalytics;
}) {
  const ai = getClient();
  const { reportType, analytics } = params;

  try {
    const response = await ai.models.generateContent({
      model: GEMINI_MODEL,
      contents: [
        {
          role: "user",
          parts: [
            {
              text: `You are an AI environmental analyst preparing an official ${reportType.toUpperCase()} waste management report for KARACHI CLEAN HUB administrators.
ONLY use the actual database numbers provided below. Never invent complaints, weights, emissions, or unverified metrics.
Sample/demo records included: ${analytics.sampleRecordCount} of ${analytics.totalComplaints}.

Actual Database Metrics (${analytics.periodStart} to ${analytics.periodEnd}):
${JSON.stringify({
  totalComplaints: analytics.totalComplaints,
  openComplaints: analytics.openComplaints,
  resolvedComplaints: analytics.resolvedComplaints,
  pendingReviewComplaints: analytics.pendingReviewComplaints,
  categoryCounts: analytics.categoryCounts,
  urgencyCounts: analytics.urgencyCounts,
  statusCounts: analytics.statusCounts,
  topAreas: analytics.areaMetrics.slice(0, 8),
  repeatedLocations: analytics.repeatedLocations.slice(0, 6),
})}

Return ONLY valid JSON:
{
  "title": "concise report title for the ${reportType} period",
  "executive_summary": "concise summary referencing exact counts from the database metrics",
  "key_findings": ["3-5 factual bullet findings"],
  "most_reported_categories": ["top categories with their exact counts"],
  "areas_requiring_attention": ["specific areas with open/high/repeat counts"],
  "suggested_improvements": ["practical, actionable improvements for municipal review"],
  "data_integrity_note": "explicit note stating this report uses actual stored database records only and distinguishes historical data from predictions"
}`,
            },
          ],
        },
      ],
      config: {
        responseMimeType: "application/json",
        temperature: 0.2,
      },
    });

    const text = response.text ?? "";
    const parsed = EnvironmentalReportSchema.parse(extractJsonObject(text));
    return { result: parsed, model: GEMINI_MODEL };
  } catch (err) {
    throw mapGeminiError(err);
  }
}
