import { NextRequest, NextResponse } from "next/server";
import {
  getComplaintByIdOrTracking,
  saveComplaintAnalysis,
  updateComplaintAiStatus,
} from "@/lib/db";
import { AIUnavailableError, analyzeComplaintText } from "@/lib/gemini";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const complaintId = typeof body?.complaintId === "string" ? body.complaintId.trim() : "";
    const inline = body?.complaint && typeof body.complaint === "object" ? body.complaint : null;

    // Support direct inline analysis for client localStorage demo mode
    if (inline && typeof inline.description === "string" && inline.description.trim().length >= 8) {
      try {
        const { result, model, confidence_score, confidence_supported } =
          await analyzeComplaintText({
            area: String(inline.area ?? "Karachi"),
            district: String(inline.district ?? "Karachi"),
            landmark: String(inline.landmark ?? "Not specified"),
            description: String(inline.description).slice(0, 2000),
            userSelectedCategory:
              typeof inline.user_selected_category === "string"
                ? inline.user_selected_category
                : null,
          });

        return NextResponse.json({
          available: true,
          advisoryOnly: true,
          analysis: {
            id: `local-aia-${Date.now()}`,
            complaint_id: complaintId || String(inline.id ?? "local"),
            suggested_category: result.suggested_category,
            urgency_level: result.urgency_level,
            responsible_department: result.responsible_department,
            summary: result.summary,
            recommended_action: result.recommended_action,
            reasoning: result.reasoning,
            confidence_score,
            confidence_supported,
            model_name: model,
            human_review_status: "awaiting_review",
            created_at: new Date().toISOString(),
          },
        });
      } catch (aiErr) {
        if (aiErr instanceof AIUnavailableError) {
          return NextResponse.json(
            { available: false, code: aiErr.code, error: aiErr.message },
            { status: aiErr.statusCode }
          );
        }
        throw aiErr;
      }
    }

    if (!complaintId) {
      return NextResponse.json(
        { error: "Provide either complaintId or complaint description payload." },
        { status: 400 }
      );
    }

    const complaint = await getComplaintByIdOrTracking(complaintId);
    if (!complaint) {
      return NextResponse.json({ error: "Complaint record not found." }, { status: 404 });
    }

    try {
      const { result, model, confidence_score, confidence_supported } =
        await analyzeComplaintText({
          area: complaint.area,
          district: complaint.district,
          landmark: complaint.landmark,
          description: complaint.description,
          userSelectedCategory: complaint.user_selected_category,
        });

      const analysis = await saveComplaintAnalysis({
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

      return NextResponse.json({
        available: true,
        advisoryOnly: true,
        analysis,
      });
    } catch (aiErr) {
      if (aiErr instanceof AIUnavailableError) {
        await updateComplaintAiStatus(
          complaint.id,
          aiErr.code === "NOT_CONFIGURED" ? "unavailable" : "error"
        );
        return NextResponse.json(
          { available: false, code: aiErr.code, error: aiErr.message },
          { status: aiErr.statusCode }
        );
      }
      throw aiErr;
    }
  } catch (err) {
    console.error("POST /api/ai/complaint-analyze failed:", err);
    return NextResponse.json(
      { available: false, error: "AI complaint analysis failed unexpectedly." },
      { status: 500 }
    );
  }
}
