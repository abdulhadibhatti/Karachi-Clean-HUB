import { NextRequest, NextResponse } from "next/server";
import { clearSampleDemoData, loadSampleDemoData } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const action = body?.action === "clear" ? "clear" : "load";

    if (action === "clear") {
      const result = await clearSampleDemoData();
      return NextResponse.json({ action: "clear", ...result });
    }

    const result = await loadSampleDemoData();
    return NextResponse.json({
      action: "load",
      ...result,
      notice: "All loaded records are explicitly tagged as Sample Demo Data (is_sample = true).",
    });
  } catch (err) {
    console.error("POST /api/seed failed:", err);
    return NextResponse.json({ error: "Failed to update sample demo records." }, { status: 500 });
  }
}
