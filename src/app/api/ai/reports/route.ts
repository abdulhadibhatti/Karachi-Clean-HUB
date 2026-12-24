import { NextRequest, NextResponse } from "next/server";
import { computeDeterministicAnalytics } from "@/lib/analytics";
import { listAIReports, listComplaints, saveAIReport } from "@/lib/db";
import { AIUnavailableError, generateEnvironmentalReport } from "@/lib/gemini";
import { ReportRequestSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const [daily, weekly] = await Promise.all([
      listAIReports("daily"),
      listAIReports("weekly"),
    ]);
    const reports = [...daily, ...weekly].sort(
      (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
    );
    return NextResponse.json({ reports });
  } catch (err) {
    console.error("GET /api/ai/reports failed:", err);
    return NextResponse.json({ error: "Failed to load saved reports." }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = ReportRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "reportType must be 'daily' or 'weekly'." }, { status: 400 });
    }

    const { reportType } = parsed.data;
    const windowDays = reportType === "daily" ? 1 : 7;
    const clientComplaints = Array.isArray(body?.complaints) ? body.complaints : null;
    const isLocalClient = body?.localMode === true || clientComplaints !== null;

    const complaints = clientComplaints ?? (await listComplaints());
    const analytics = computeDeterministicAnalytics(complaints, windowDays);

    if (analytics.totalComplaints === 0) {
      return NextResponse.json(
        {
          available: false,
          error: `No complaint records were found within the last ${windowDays === 1 ? "24 hours" : "7 days"}. Reports strictly use actual stored records and will not fabricate data.`,
        },
        { status: 400 }
      );
    }

    const { result, model } = await generateEnvironmentalReport({ reportType, analytics });

    const reportPayload = {
      report_type: reportType,
      title: result.title,
      period_start: analytics.periodStart,
      period_end: analytics.periodEnd,
      source_record_count: analytics.totalComplaints,
      includes_sample_data: analytics.sampleRecordCount > 0,
      deterministic_metrics: analytics as unknown as Record<string, unknown>,
      ai_summary: result.executive_summary,
      structured_insights: result as unknown as Record<string, unknown>,
      model_name: model,
      disclaimer:
        "Generated strictly from actual stored complaint records. Contains no fabricated live data or verified future predictions.",
    };

    const saved = isLocalClient
      ? {
          id: `local-rep-${Date.now()}`,
          ...reportPayload,
          created_at: new Date().toISOString(),
        }
      : await saveAIReport(reportPayload);

    return NextResponse.json({
      available: true,
      report: saved,
      analytics,
    });
  } catch (err) {
    if (err instanceof AIUnavailableError) {
      return NextResponse.json(
        { available: false, code: err.code, error: err.message },
        { status: err.statusCode }
      );
    }
    console.error("POST /api/ai/reports failed:", err);
    return NextResponse.json(
      { available: false, error: "Failed to generate environmental report." },
      { status: 500 }
    );
  }
}
