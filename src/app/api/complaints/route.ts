import { NextRequest, NextResponse } from "next/server";
import {
  createComplaint,
  listComplaints,
  saveComplaintAnalysis,
  updateComplaintAiStatus,
} from "@/lib/db";
import { AIUnavailableError, analyzeComplaintText } from "@/lib/gemini";
import { KARACHI_AREAS } from "@/lib/types";
import { CreateComplaintSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const complaints = await listComplaints({
      status: searchParams.get("status") ?? undefined,
      area: searchParams.get("area") ?? undefined,
      urgency: searchParams.get("urgency") ?? undefined,
      category: searchParams.get("category") ?? undefined,
      search: searchParams.get("search") ?? undefined,
      trackingId: searchParams.get("trackingId") ?? undefined,
    });
    return NextResponse.json({ complaints });
  } catch (err) {
    console.error("GET /api/complaints failed:", err);
    return NextResponse.json(
      { error: "Failed to load complaints from the database." },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = CreateComplaintSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid complaint data." },
        { status: 400 }
      );
    }

    const areaInfo = KARACHI_AREAS.find(
      (a) => a.name.toLowerCase() === parsed.data.area.toLowerCase()
    );
    const complaint = await createComplaint({
      ...parsed.data,
      district: parsed.data.district?.trim() || areaInfo?.district || "Karachi",
    });

    // Attempt AI complaint triage — STRICTLY advisory, never approves or resolves
    let aiMessage: string | null = null;
    let aiAvailable = false;
    let aiAnalysis = null;

    try {
      const { result, model, confidence_score, confidence_supported } =
        await analyzeComplaintText({
          area: complaint.area,
          district: complaint.district,
          landmark: complaint.landmark,
          description: complaint.description,
          userSelectedCategory: complaint.user_selected_category,
        });

      aiAnalysis = await saveComplaintAnalysis({
        complaint_id: complaint.id,
        suggested_category: result.suggested_category,
        urgency_level: result.urgency_level,
        responsible_department: result.responsible_department,
        summary: result.summary,
        recommended_action: result.recommended_action,
        reasoning: result.reasoning,
        confidence_score,
        confidence_supported,
        model_name: model,
      });
      aiAvailable = true;
    } catch (aiErr) {
      if (aiErr instanceof AIUnavailableError) {
        aiMessage = aiErr.message;
        await updateComplaintAiStatus(
          complaint.id,
          aiErr.code === "NOT_CONFIGURED" ? "unavailable" : "error"
        );
      } else {
        aiMessage = "AI analysis could not be completed. Your complaint was saved for manual admin review.";
        await updateComplaintAiStatus(complaint.id, "error");
      }
    }

    return NextResponse.json(
      {
        complaint: {
          ...complaint,
          ai_status: aiAvailable ? "completed" : aiMessage?.includes("not configured") ? "unavailable" : "error",
          ai_analysis: aiAnalysis,
        },
        aiAvailable,
        aiMessage,
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("POST /api/complaints failed:", err);
    return NextResponse.json(
      { error: "Unable to submit complaint. Please try again." },
      { status: 500 }
    );
  }
}
