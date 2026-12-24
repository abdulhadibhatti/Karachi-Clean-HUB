import { NextResponse } from "next/server";
import { computeDeterministicAnalytics } from "@/lib/analytics";
import { listAIReports, listComplaints, saveAIReport } from "@/lib/db";
import { AIUnavailableError, generateCollectionRecommendations } from "@/lib/gemini";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const complaints = await listComplaints();
    const analytics = computeDeterministicAnalytics(complaints);
    const reports = await listAIReports("collection_recommendations");
    return NextResponse.json({
      analytics,
      latestAIRecommendation: reports[0] ?? null,
    });
  } catch (err) {
    console.error("GET /api/ai/recommendations failed:", err);
    return NextResponse.json({ error: "Failed to load collection metrics." }, { status: 500 });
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
            "No complaint records found yet. Submit citizen complaints (or explicitly load tagged Sample Demo Data) before generating AI collection recommendations.",
        },
        { status: 400 }
      );
    }

    const analytics = computeDeterministicAnalytics(complaints);
    const { result, model } = await generateCollectionRecommendations(analytics);

    const reportPayload = {
      report_type: "collection_recommendations" as const,
      title: `Smart Collection Priorities (${analytics.totalComplaints} records)`,
      period_start: analytics.periodStart,
      period_end: analytics.periodEnd,
      source_record_count: analytics.totalComplaints,
      includes_sample_data: analytics.sampleRecordCount > 0,
      deterministic_metrics: analytics as unknown as Record<string, unknown>,
      ai_summary: result.executive_summary,
      structured_insights: result as unknown as Record<string, unknown>,
      model_name: model,
      disclaimer:
        "Advisory recommendations generated strictly from stored complaint records. Official route dispatch and approvals require human municipal review.",
    };

    const saved = isLocalClient
      ? {
          id: `local-rec-${Date.now()}`,
          ...reportPayload,
          created_at: new Date().toISOString(),
        }
      : await saveAIReport(reportPayload);

    return NextResponse.json({
      available: true,
      analytics,
      recommendation: saved,
    });
  } catch (err) {
    if (err instanceof AIUnavailableError) {
      return NextResponse.json(
        { available: false, code: err.code, error: err.message },
        { status: err.statusCode }
      );
    }
    console.error("POST /api/ai/recommendations failed:", err);
    return NextResponse.json(
      { available: false, error: "Failed to generate AI collection recommendations." },
      { status: 500 }
    );
  }
}
