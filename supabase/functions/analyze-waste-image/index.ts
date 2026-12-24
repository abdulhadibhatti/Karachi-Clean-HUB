import { corsHeaders, jsonResponse } from "../_shared/cors.ts";
import { callGemini } from "../_shared/gemini.ts";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return jsonResponse({ error: "Method not allowed" }, 405);

  try {
    const form = await req.formData();
    const file = form.get("image");
    if (!(file instanceof File)) {
      return jsonResponse({ error: "Please upload an image file under the 'image' field." }, 400);
    }

    const allowed = ["image/jpeg", "image/png", "image/webp", "image/heic", "image/heif"];
    if (!allowed.includes(file.type)) {
      return jsonResponse({ error: "Unsupported image type. Use JPEG, PNG, WEBP, or HEIC." }, 400);
    }
    if (file.size > 5 * 1024 * 1024) {
      return jsonResponse({ error: "Image must be 5 MB or smaller." }, 400);
    }

    const bytes = new Uint8Array(await file.arrayBuffer());
    let binary = "";
    for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
    const base64 = btoa(binary);

    const { text, model } = await callGemini({
      contents: [
        {
          role: "user",
          parts: [
            {
              text: `You are an expert waste classification assistant for Karachi Clean Hub in Pakistan.
Analyze the uploaded image and classify waste into ONLY these categories:
Plastic, Paper, Glass, Metal, Organic, Household, Mixed Waste.

Return strict JSON matching:
{
  "primary_waste_type": "one of the 7 exact labels",
  "detected_types": ["array of matching labels"],
  "summary": "concise factual description of visible waste items",
  "disposal_method": "step-by-step proper disposal guidance for Karachi",
  "recycling_method": "practical recycling/sorting instructions",
  "environmental_note": "brief environmental impact note",
  "hazard_warning": "any sharp/toxic/medical hazard visible, or empty string"
}
Do NOT invent a numeric confidence score; only describe what is genuinely visible.`,
            },
            { inlineData: { mimeType: file.type, data: base64 } },
          ],
        },
      ],
      generationConfig: { responseMimeType: "application/json", temperature: 0.2 },
    });

    const parsed = JSON.parse(text);
    return jsonResponse({
      available: true,
      model,
      confidence_supported: false,
      confidence_score: null,
      confidence_note: "This Gemini endpoint returns qualitative visual classification without calibrated per-class probabilities.",
      result: parsed,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Unknown error";
    const status = msg.includes("RATE_LIMITED") ? 429 : msg.includes("MISSING") ? 503 : 500;
    return jsonResponse({ available: false, error: msg }, status);
  }
});
