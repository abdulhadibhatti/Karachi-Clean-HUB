import { corsHeaders, jsonResponse } from "../_shared/cors.ts";
import { callGemini } from "../_shared/gemini.ts";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return jsonResponse({ error: "Method not allowed" }, 405);

  try {
    const form = await req.formData();
    const query = String(form.get("query") ?? "").trim();
    const language = String(form.get("language") ?? "auto");
    const file = form.get("image");

    if (!query && !(file instanceof File)) {
      return jsonResponse({ error: "Provide a recycling question or upload an image." }, 400);
    }

    const parts: Record<string, unknown>[] = [
      {
        text: `You are the AI Recycling Advisor for KARACHI CLEAN HUB.
Language mode: ${language} (en = English, ur = Urdu script, roman-ur = Roman Urdu, auto = match user).
User question: """${query || "Identify the uploaded waste item and explain how to recycle, separate, and reuse it."}"""

Return strict JSON:
{
  "detected_material": "concise material name",
  "recyclable": true,
  "recycling_steps": ["clear actionable steps"],
  "separation_instructions": ["how to separate/clean before recycling"],
  "reuse_ideas": ["practical upcycling/reuse ideas"],
  "environmental_tips": ["practical daily tips for Karachi households"],
  "karachi_guidance": "context-appropriate local disposal/kabari/recycling note without inventing fake addresses"
}`,
      },
    ];

    if (file instanceof File && file.size > 0) {
      const allowed = ["image/jpeg", "image/png", "image/webp", "image/heic", "image/heif"];
      if (!allowed.includes(file.type)) {
        return jsonResponse({ error: "Unsupported image format." }, 400);
      }
      if (file.size > 5 * 1024 * 1024) {
        return jsonResponse({ error: "Image must be 5 MB or smaller." }, 400);
      }
      const bytes = new Uint8Array(await file.arrayBuffer());
      let binary = "";
      for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
      parts.push({ inlineData: { mimeType: file.type, data: btoa(binary) } });
    }

    const { text, model } = await callGemini({
      contents: [{ role: "user", parts }],
      generationConfig: { responseMimeType: "application/json", temperature: 0.3 },
    });

    return jsonResponse({ available: true, model, result: JSON.parse(text) });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Unknown error";
    const status = msg.includes("RATE_LIMITED") ? 429 : msg.includes("MISSING") ? 503 : 500;
    return jsonResponse({ available: false, error: msg }, status);
  }
});
