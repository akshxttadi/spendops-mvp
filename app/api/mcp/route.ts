import { createHash, timingSafeEqual } from "node:crypto";
import { createMcpHandler, McpServer } from "@modelcontextprotocol/server";
import { z } from "zod/v4";
import { createFollowup, FollowupNotFoundError, listFollowups, normalizeFollowup, updateFollowup } from "@/lib/db";
import { categorySchema, createFollowupSchema, listFollowupsSchema, statusSchema, updateFollowupSchema } from "@/lib/validation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function errorResult(error: unknown) {
  if (error instanceof z.ZodError) {
    return { content: [{ type: "text" as const, text: `Validation error: ${error.issues[0]?.message ?? "Check the supplied fields."}` }], isError: true };
  }
  if (error instanceof FollowupNotFoundError) {
    return { content: [{ type: "text" as const, text: "Not found: no follow-up exists with that ID." }], isError: true };
  }
  console.error("SpendOps MCP operation failed");
  return { content: [{ type: "text" as const, text: "Storage error: the follow-up could not be saved or loaded. Please try again." }], isError: true };
}

const handler = createMcpHandler(() => {
  const server = new McpServer({ name: "spendops", version: "1.0.0" });

  server.registerTool("create_spend_followup", {
    description: "Create and save a finance follow-up in SpendOps. Use for missing receipts, unusual spend for human review, possible duplicate charges, subscription renewals, or another operational follow-up. Do not claim an item is fraudulent or make a financial decision.",
    inputSchema: createFollowupSchema.shape,
  }, async (input) => {
    try {
      const record = normalizeFollowup(await createFollowup(input));
      return { content: [{ type: "text", text: JSON.stringify(record) }], structuredContent: record };
    } catch (error) { return errorResult(error); }
  });

  server.registerTool("list_spend_followups", {
    description: "Retrieve saved SpendOps follow-ups. Filters are combined when provided. Do not fabricate records.",
    inputSchema: {
      status: statusSchema.optional(),
      category: categorySchema.optional(),
      team: z.string().trim().max(100).optional(),
      limit: z.number().int().min(1).max(50).default(20),
    },
  }, async (input) => {
    try {
      const records = (await listFollowups(listFollowupsSchema.parse(input))).map(normalizeFollowup);
      const result = { count: records.length, records };
      return { content: [{ type: "text", text: JSON.stringify(result) }], structuredContent: result };
    } catch (error) { return errorResult(error); }
  });

  server.registerTool("update_spend_followup", {
    description: "Update an existing SpendOps follow-up. Use when changing its details, owner, due date, or status. Never create a new item when the supplied ID is not found. Only optional fields can be cleared with null.",
    inputSchema: {
      id: z.string().uuid(),
      category: categorySchema.optional(),
      title: z.string().trim().min(1).max(120).optional(),
      description: z.string().trim().max(2000).nullable().optional(),
      merchant: z.string().trim().max(120).nullable().optional(),
      amount: z.number().finite().nonnegative().nullable().optional(),
      currency: z.string().regex(/^[A-Z]{3}$/).nullable().optional(),
      team: z.string().trim().max(100).nullable().optional(),
      owner: z.string().trim().max(100).nullable().optional(),
      due_date: z.string().refine((v) => /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(`${v}T00:00:00Z`)) && new Date(`${v}T00:00:00Z`).toISOString().slice(0, 10) === v, "Use a real YYYY-MM-DD date").nullable().optional(),
      status: statusSchema.optional(),
    },
  }, async (input) => {
    try {
      const parsed = updateFollowupSchema.parse(input);
      const record = normalizeFollowup(await updateFollowup(parsed));
      return { content: [{ type: "text", text: JSON.stringify(record) }], structuredContent: record };
    } catch (error) { return errorResult(error); }
  });

  return server;
}, { responseMode: "json" });

function isAuthorized(request: Request) {
  const expected = process.env.MCP_API_KEY;
  const supplied = request.headers.get("x-api-key");
  if (!expected || expected.length < 32 || !supplied) return false;
  const expectedHash = createHash("sha256").update(expected).digest();
  const suppliedHash = createHash("sha256").update(supplied).digest();
  return timingSafeEqual(expectedHash, suppliedHash);
}

async function handle(request: Request) {
  if (!isAuthorized(request)) return new Response("Unauthorized", { status: 401 });
  return handler.fetch(request);
}

export const GET = handle;
export const POST = handle;
export const DELETE = handle;
