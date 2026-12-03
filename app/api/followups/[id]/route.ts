import { NextResponse } from "next/server";
import { updateFollowup, normalizeFollowup, FollowupNotFoundError } from "@/lib/db";
import { updateFollowupSchema } from "@/lib/validation";
import { z } from "zod";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const body = await request.json();
    const input = updateFollowupSchema.parse({ ...body, id });
    const record = await updateFollowup(input);
    return NextResponse.json({ record: normalizeFollowup(record) });
  } catch (error) {
    if (error instanceof z.ZodError) return NextResponse.json({ error: error.issues[0]?.message ?? "Check the follow-up fields" }, { status: 400 });
    if (error instanceof FollowupNotFoundError) return NextResponse.json({ error: error.message }, { status: 404 });
    console.error("SpendOps update failed");
    return NextResponse.json({ error: "Could not save changes. Try again." }, { status: 500 });
  }
}
