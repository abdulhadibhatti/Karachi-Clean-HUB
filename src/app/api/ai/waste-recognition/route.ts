import { NextRequest, NextResponse } from "next/server";
import { listWasteDetections, saveWasteDetection } from "@/lib/db";
import { AIUnavailableError, analyzeWasteImage } from "@/lib/gemini";
import { validateImageBuffer } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const detections = await listWasteDetections(50);
    return NextResponse.json({ detections });
  } catch (err) {
    console.error("GET /api/ai/waste-recognition failed:", err);
    return NextResponse.json({ error: "Failed to load detection history." }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const formData = await req.formData();
    const file = formData.get("image");
    const complaintIdRaw = formData.get("complaintId");
    const complaintId = typeof complaintIdRaw === "string" && complaintIdRaw.trim() ? complaintIdRaw.trim() : null;
    const isLocalClient = formData.get("localMode") === "true";

    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: "Please select and upload a garbage image file." },
        { status: 400 }
      );
    }

    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    const validation = validateImageBuffer(buffer, file.type, file.size, file.name);
    if (!validation.valid) {
      return NextResponse.json({ error: validation.error }, { status: 400 });
    }

    const mimeType = validation.detectedMime ?? file.type;
    const base64 = buffer.toString("base64");

    const { result, model, confidence_supported, confidence_score, confidence_note } =
      await analyzeWasteImage({ imageBase64: base64, mimeType });

    const detectionPayload = {
      complaint_id: complaintId,
      file_name: file.name,
      mime_type: mimeType,
      file_size_bytes: file.size,
      primary_waste_type: result.primary_waste_type,
      detected_types: result.detected_types,
      disposal_method: result.disposal_method,
      recycling_method: result.recycling_method,
      environmental_note: result.environmental_note || null,
      hazard_warning: result.hazard_warning || null,
      confidence_score,
      confidence_supported,
      confidence_note,
      model_name: model,
      raw_summary: result.summary,
    };

    const saved = isLocalClient
      ? {
          id: `local-det-${Date.now()}`,
          ...detectionPayload,
          created_at: new Date().toISOString(),
        }
      : await saveWasteDetection(detectionPayload);

    return NextResponse.json({
      available: true,
      detection: saved,
      result,
      model,
      confidence_supported,
      confidence_score,
      confidence_note,
    });
  } catch (err) {
    if (err instanceof AIUnavailableError) {
      return NextResponse.json(
        {
          available: false,
          code: err.code,
          error: err.message,
        },
        { status: err.statusCode }
      );
    }
    console.error("POST /api/ai/waste-recognition failed:", err);
    return NextResponse.json(
      {
        available: false,
        error: "Unable to analyze the image right now. Please verify the file and try again.",
      },
      { status: 500 }
    );
  }
}
