import { NextResponse } from "next/server";
import { computeDeterministicAnalytics } from "@/lib/analytics";
import { listAIReports, listComplaints, saveAIReport } from "@/lib/db";
import { AIUnavailableError, generateHotspotAnalysis } from "@/lib/gemini";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const complaints = await listComplaints();
    const analytics = computeDeterministicAnalytics(complaints);
    const reports = await listAIReports("hotspot_analysis");
    return NextResponse.json({
      analytics,
      latestHotspotReport: reports[0] ?? null,
      disclaimer:
        "Historical Data Analysis Only — risk levels reflect past recorded complaints in the database, NOT live sensor feeds or verified future predictions.",
    });
  } catch (err) {
    console.error("GET /api/ai/hotspots failed:", err);
    return NextResponse.json({ error: "Failed to load hotspot analytics." }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => ({}));
    const clientComplaints = Array.isArray(body?.complaints) ? body.complaints : null;
    const isLocalClient = body?.localMode === true || clientComplaints !== null;

    const complaints = clientComplaints ?? (await listComplaints());
    if (complaints.length === 0) {
      return NextResponse.json(
        {
          available: false,
          error:
            "No historical complaint records are available yet. Submit complaints (or explicitly load Sample Demo Data) before running AI hotspot analysis.",
        },
        { status: 400 }
      );
    }

    const analytics = computeDeterministicAnalytics(complaints);
    const { result, model } = await generateHotspotAnalysis(analytics);

    const reportPayload = {
      report_type: "hotspot_analysis" as const,
      title: `Historical Hotspot Analysis (${analytics.totalComplaints} records)`,
      period_start: analytics.periodStart,
      period_end: analytics.periodEnd,
      source_record_count: analytics.totalComplaints,
      includes_sample_data: analytics.sampleRecordCount > 0,
      deterministic_metrics: analytics as unknown as Record<string, unknown>,
      ai_summary: result.hotspot_summary,
      structured_insights: result as unknown as Record<string, unknown>,
      model_name: model,
      disclaimer:
        "Historical Data Analysis Only: derived exclusively from stored complaint records, NOT verified future predictions or live IoT telemetry.",
    };

    const saved = isLocalClient
      ? {
          id: `local-hot-${Date.now()}`,
          ...reportPayload,
          created_at: new Date().toISOString(),
        }
      : await saveAIReport(reportPayload);

    return NextResponse.json({
      available: true,
      analytics,
      hotspotReport: saved,
    });
  } catch (err) {
    if (err instanceof AIUnavailableError) {
      return NextResponse.json(
        { available: false, code: err.code, error: err.message },
        { status: err.statusCode }
      );
    }
    console.error("POST /api/ai/hotspots failed:", err);
    return NextResponse.json(
      { available: false, error: "Failed to generate AI hotspot analysis." },
      { status: 500 }
    );
  }
}
