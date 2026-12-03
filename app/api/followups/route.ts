import { NextResponse } from "next/server";
import { createFollowup, listFollowups, normalizeFollowup } from "@/lib/db";
import { categorySchema, createFollowupSchema, listFollowupsSchema, statusSchema } from "@/lib/validation";
import { z } from "zod";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const params = new URL(request.url).searchParams;
    const parsed = listFollowupsSchema.parse({
      status: params.get("status") ?? undefined,
      category: params.get("category") ?? undefined,
      team: params.get("team") ?? undefined,
      limit: params.has("limit") ? Number(params.get("limit")) : 50,
    });
    const records = await listFollowups(parsed);
    return NextResponse.json({ records: records.map(normalizeFollowup) });
  } catch (error) {
    if (error instanceof z.ZodError) return NextResponse.json({ error: error.issues[0]?.message ?? "Invalid filter" }, { status: 400 });
    console.error("SpendOps list failed");
    return NextResponse.json({ error: "Could not load follow-ups. Try again." }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const input = createFollowupSchema.parse(await request.json());
    const record = await createFollowup(input);
    return NextResponse.json({ record: normalizeFollowup(record) }, { status: 201 });
  } catch (error) {
    if (error instanceof z.ZodError) return NextResponse.json({ error: error.issues[0]?.message ?? "Check the follow-up fields" }, { status: 400 });
    console.error("SpendOps create failed");
    return NextResponse.json({ error: "Could not save follow-up. Try again." }, { status: 500 });
  }
}
