import { corsHeaders, jsonResponse } from "../_shared/cors.ts";
import { callGemini } from "../_shared/gemini.ts";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return jsonResponse({ error: "Method not allowed" }, 405);

  try {
    const { message, history = [], language = "auto", trackingContext = null } = await req.json();
    if (!message || typeof message !== "string") {
      return jsonResponse({ error: "Message is required." }, 400);
    }

    const langHint =
      language === "ur"
        ? "Reply in Urdu script (اردو)."
        : language === "roman-ur"
          ? "Reply in natural Roman Urdu (Urdu written in English letters)."
          : language === "en"
            ? "Reply in clear English."
            : "Match the user's language automatically (English, Urdu script, or Roman Urdu).";

    const contents = [
      ...history.slice(-8).map((m: { role: string; content: string }) => ({
        role: m.role === "assistant" ? "model" : "user",
        parts: [{ text: String(m.content).slice(0, 1500) }],
      })),
      { role: "user", parts: [{ text: message.slice(0, 1500) }] },
    ];

    const { text, model } = await callGemini({
      systemInstruction: {
        parts: [
          {
            text: `You are CleanBot, the friendly AI waste management assistant for KARACHI CLEAN HUB.
${langHint}
Help citizens with: waste management, recycling methods, reporting garbage on the /report page, tracking complaints on /track, and practical eco-friendly tips for Karachi.
${trackingContext ? `Live complaint record retrieved from database: ${JSON.stringify(trackingContext)}` : ""}
Never fabricate complaint statuses, helpline numbers, or live sensor data. Clarify that human admins review and resolve complaints.`,
          },
        ],
      },
      contents,
      generationConfig: { temperature: 0.45 },
    });

    return jsonResponse({ available: true, model, reply: text });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Unknown error";
    const status = msg.includes("RATE_LIMITED") ? 429 : msg.includes("MISSING") ? 503 : 500;
    return jsonResponse({ available: false, error: msg }, status);
  }
});
