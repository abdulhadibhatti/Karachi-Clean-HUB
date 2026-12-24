import { NextRequest, NextResponse } from "next/server";
import { listRecyclingQueries, saveRecyclingQuery } from "@/lib/db";
import { AIUnavailableError, runRecyclingAdvisor } from "@/lib/gemini";
import { validateImageBuffer } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const queries = await listRecyclingQueries(20);
    return NextResponse.json({ queries });
  } catch (err) {
    console.error("GET /api/ai/recycling-advisor failed:", err);
    return NextResponse.json({ error: "Failed to load recycling advisor history." }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const formData = await req.formData();
    const queryText = String(formData.get("query") ?? "").trim();
    const languageRaw = String(formData.get("language") ?? "auto");
    const language = (["en", "ur", "roman-ur", "auto"].includes(languageRaw)
      ? languageRaw
      : "auto") as "en" | "ur" | "roman-ur" | "auto";
    const file = formData.get("image");
    const isLocalClient = formData.get("localMode") === "true";

    let imagePayload: { base64: string; mimeType: string } | undefined;
    let imageFileName: string | null = null;

    if (file instanceof File && file.size > 0) {
      const buffer = Buffer.from(await file.arrayBuffer());
      const validation = validateImageBuffer(buffer, file.type, file.size, file.name);
      if (!validation.valid) {
        return NextResponse.json({ error: validation.error }, { status: 400 });
      }
      imagePayload = {
        base64: buffer.toString("base64"),
        mimeType: validation.detectedMime ?? file.type,
      };
      imageFileName = file.name;
    }

    if (!queryText && !imagePayload) {
      return NextResponse.json(
        { error: "Please ask a recycling question or upload a waste image." },
        { status: 400 }
      );
    }

    const { result, model } = await runRecyclingAdvisor({
      query: queryText,
      language,
      image: imagePayload,
    });

    const queryPayload = {
      user_query: queryText || "Image-based recycling request",
      language,
      has_image: Boolean(imagePayload),
      image_file_name: imageFileName,
      detected_material: result.detected_material,
      recycling_steps: result.recycling_steps,
      separation_instructions: result.separation_instructions,
      reuse_ideas: result.reuse_ideas,
      environmental_tips: result.environmental_tips,
      karachi_guidance: result.karachi_guidance,
      recyclable: result.recyclable,
      model_name: model,
    };

    const saved = isLocalClient
      ? {
          id: `local-rec-${Date.now()}`,
          ...queryPayload,
          created_at: new Date().toISOString(),
        }
      : await saveRecyclingQuery(queryPayload);

    return NextResponse.json({ available: true, record: saved, result, model });
  } catch (err) {
    if (err instanceof AIUnavailableError) {
      return NextResponse.json(
        { available: false, code: err.code, error: err.message },
        { status: err.statusCode }
      );
    }
    console.error("POST /api/ai/recycling-advisor failed:", err);
    return NextResponse.json(
      { available: false, error: "Recycling Advisor is temporarily unavailable." },
      { status: 500 }
    );
  }
}
