import { NextRequest, NextResponse } from "next/server";
import {
  deleteComplaint,
  getComplaintByIdOrTracking,
  reviewComplaintByAdmin,
} from "@/lib/db";
import { AdminReviewComplaintSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

function checkAdminPasscode(req: NextRequest): boolean {
  const required = process.env.ADMIN_DEMO_PASSCODE?.trim();
  if (!required) return true;
  return req.headers.get("x-admin-passcode") === required;
}

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const complaint = await getComplaintByIdOrTracking(id);
    if (!complaint) {
      return NextResponse.json({ error: "Complaint not found." }, { status: 404 });
    }
    return NextResponse.json({ complaint });
  } catch (err) {
    console.error("GET /api/complaints/[id] failed:", err);
    return NextResponse.json({ error: "Failed to load complaint." }, { status: 500 });
  }
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    if (!checkAdminPasscode(req)) {
      return NextResponse.json(
        { error: "Invalid admin passcode. Official review actions require admin authorization." },
        { status: 401 }
      );
    }

    const { id } = await context.params;
    const body = await req.json();
    const parsed = AdminReviewComplaintSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid admin review payload." },
        { status: 400 }
      );
    }

    const updated = await reviewComplaintByAdmin(id, parsed.data);
    if (!updated) {
      return NextResponse.json({ error: "Complaint not found." }, { status: 404 });
    }

    return NextResponse.json({ complaint: updated });
  } catch (err) {
    console.error("PATCH /api/complaints/[id] failed:", err);
    return NextResponse.json({ error: "Failed to update complaint status." }, { status: 500 });
  }
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    if (!checkAdminPasscode(req)) {
      return NextResponse.json({ error: "Unauthorized admin action." }, { status: 401 });
    }
    const { id } = await context.params;
    const ok = await deleteComplaint(id);
    if (!ok) {
      return NextResponse.json({ error: "Complaint not found." }, { status: 404 });
    }
    return NextResponse.json({ deleted: true });
  } catch (err) {
    console.error("DELETE /api/complaints/[id] failed:", err);
    return NextResponse.json({ error: "Failed to delete complaint." }, { status: 500 });
  }
}
