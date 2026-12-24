import { NextRequest, NextResponse } from "next/server";
import {
  getComplaintByIdOrTracking,
  listChatMessages,
  saveChatMessage,
} from "@/lib/db";
import { AIUnavailableError, chatWithCleanBot } from "@/lib/gemini";
import { ChatRequestSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const sessionId = searchParams.get("sessionId")?.trim();
  if (!sessionId) {
    return NextResponse.json({ messages: [] });
  }
  try {
    const messages = await listChatMessages(sessionId);
    return NextResponse.json({ messages });
  } catch (err) {
    console.error("GET /api/ai/chat failed:", err);
    return NextResponse.json({ error: "Failed to load chat history." }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = ChatRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid chat request." },
        { status: 400 }
      );
    }

    const { sessionId, message, language } = parsed.data;
    const clientHistory = Array.isArray(body?.history)
      ? body.history
          .filter(
            (h: unknown): h is { role: "user" | "assistant"; content: string } =>
              typeof h === "object" &&
              h !== null &&
              ((h as { role?: string }).role === "user" ||
                (h as { role?: string }).role === "assistant") &&
              typeof (h as { content?: unknown }).content === "string"
          )
          .slice(-10)
      : null;

    const clientTracking =
      body?.trackingRecord &&
      typeof body.trackingRecord === "object" &&
      typeof body.trackingRecord.tracking_id === "string"
        ? body.trackingRecord
        : null;

    // Detect Tracking ID (e.g. KCH-2026-1234ABCD or KCH-SAMPLE-001) for grounded lookup
    const trackingMatch = message.toUpperCase().match(/\bKCH-[A-Z0-9-]{4,20}\b/);
    const trackingLookup =
      clientTracking ??
      (trackingMatch ? await getComplaintByIdOrTracking(trackingMatch[0]) : null);

    const isLocalClient = body?.localMode === true;
    const history = clientHistory ?? (isLocalClient ? [] : await listChatMessages(sessionId));

    const userMsg = isLocalClient
      ? {
          id: `usr-${Date.now()}`,
          session_id: sessionId,
          role: "user" as const,
          content: message,
          language,
          related_tracking_id: trackingLookup?.tracking_id ?? null,
          model_name: null,
          created_at: new Date().toISOString(),
        }
      : await saveChatMessage({
          session_id: sessionId,
          role: "user",
          content: message,
          language,
          related_tracking_id: trackingLookup?.tracking_id ?? null,
          model_name: null,
        });

    const { reply, model } = await chatWithCleanBot({
      message,
      language,
      history: history.map((h: { role: "user" | "assistant"; content: string }) => ({
        role: h.role,
        content: h.content,
      })),
      trackingLookup,
    });

    const assistantMsg = isLocalClient
      ? {
          id: `bot-${Date.now() + 1}`,
          session_id: sessionId,
          role: "assistant" as const,
          content: reply,
          language,
          related_tracking_id: trackingLookup?.tracking_id ?? null,
          model_name: model,
          created_at: new Date().toISOString(),
        }
      : await saveChatMessage({
          session_id: sessionId,
          role: "assistant",
          content: reply,
          language,
          related_tracking_id: trackingLookup?.tracking_id ?? null,
          model_name: model,
        });

    return NextResponse.json({
      available: true,
      userMessage: userMsg,
      assistantMessage: assistantMsg,
      trackingRecord: trackingLookup,
    });
  } catch (err) {
    if (err instanceof AIUnavailableError) {
      return NextResponse.json(
        { available: false, code: err.code, error: err.message },
        { status: err.statusCode }
      );
    }
    console.error("POST /api/ai/chat failed:", err);
    return NextResponse.json(
      { available: false, error: "CleanBot is temporarily unavailable. Please try again." },
      { status: 500 }
    );
  }
}
