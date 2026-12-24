import { corsHeaders, jsonResponse } from "../_shared/cors.ts";
import { callGemini } from "../_shared/gemini.ts";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return jsonResponse({ error: "Method not allowed" }, 405);

  try {
    const { description, area, landmark } = await req.json();
    if (!description || typeof description !== "string" || description.trim().length < 8) {
      return jsonResponse({ error: "Complaint description must be at least 8 characters." }, 400);
    }

    const { text, model } = await callGemini({
      contents: [
        {
          role: "user",
          parts: [
            {
              text: `You are an AI complaint triage assistant for Karachi Clean Hub (advisory only — a human administrator ALWAYS reviews and approves actions).
Area: ${area ?? "Karachi"}
Landmark: ${landmark ?? "Not specified"}
Complaint description: """${description.slice(0, 2000)}"""

Classify and return strict JSON:
{
  "suggested_category": "Plastic | Paper | Glass | Metal | Organic | Household | Mixed Waste",
  "urgency_level": "Low | Medium | High",
  "responsible_department": "specific Karachi municipal / SSWMB / cantonment sanitation unit",
  "summary": "1-2 sentence factual summary",
  "recommended_action": "concrete next step for human administrator review",
  "reasoning": "brief reason for urgency and category"
}`,
            },
          ],
        },
      ],
      generationConfig: { responseMimeType: "application/json", temperature: 0.2 },
    });

    return jsonResponse({
      available: true,
      model,
      advisory_only: true,
      result: JSON.parse(text),
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Unknown error";
    const status = msg.includes("RATE_LIMITED") ? 429 : msg.includes("MISSING") ? 503 : 500;
    return jsonResponse({ available: false, error: msg }, status);
  }
});
