import { corsHeaders, jsonResponse } from "../_shared/cors.ts";
import { callGemini } from "../_shared/gemini.ts";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return jsonResponse({ error: "Method not allowed" }, 405);

  try {
    const { reportType, periodStart, periodEnd, metrics, includesSampleData } = await req.json();
    if (!metrics || typeof metrics !== "object") {
      return jsonResponse({ error: "Computed database metrics are required." }, 400);
    }

    const { text, model } = await callGemini({
      contents: [
        {
          role: "user",
          parts: [
            {
              text: `You are an environmental reporting analyst for KARACHI CLEAN HUB.
Generate a factual ${reportType ?? "daily"} report STRICTLY using the actual database metrics below.
Never invent counts, dates, sensor readings, or verified predictions.
Date range: ${periodStart} to ${periodEnd}
Contains sample/demo records: ${Boolean(includesSampleData)}

Database Metrics JSON:
${JSON.stringify(metrics).slice(0, 12000)}

Return strict JSON:
{
  "title": "short report title",
  "executive_summary": "concise factual summary grounded strictly in the metrics",
  "key_findings": ["3-5 factual observations"],
  "areas_requiring_attention": ["areas strictly from the metrics"],
  "suggested_improvements": ["practical municipal improvements"],
  "caveat": "transparent note distinguishing historical records from predictions"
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
      result: JSON.parse(text),
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Unknown error";
    const status = msg.includes("RATE_LIMITED") ? 429 : msg.includes("MISSING") ? 503 : 500;
    return jsonResponse({ available: false, error: msg }, status);
  }
});
