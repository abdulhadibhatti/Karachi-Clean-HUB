import { NextResponse } from "next/server";
import { isSupabaseConfigured } from "@/lib/db";
import { GEMINI_MODEL, isGeminiConfigured } from "@/lib/gemini";
import type { SystemStatus } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET() {
  const supabaseConfigured = isSupabaseConfigured();
  const forceLocal = process.env.NEXT_PUBLIC_STORAGE_MODE?.trim().toLowerCase() === "local";
  const localDemoMode = forceLocal || !supabaseConfigured;
  const status: SystemStatus = {
    geminiConfigured: isGeminiConfigured(),
    geminiModel: GEMINI_MODEL,
    storageMode: localDemoMode ? "local" : "supabase",
    supabaseConfigured,
    localDemoMode,
    adminPasscodeRequired: !localDemoMode && Boolean(process.env.ADMIN_DEMO_PASSCODE?.trim()),
  };
  return NextResponse.json(status);
}
