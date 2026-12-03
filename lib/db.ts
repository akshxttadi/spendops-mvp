import postgres from "postgres";
import type { Category, SpendFollowup, Status } from "./types";
import { createFollowupSchema, type CreateFollowupInput, type ListFollowupsInput, type UpdateFollowupInput } from "./validation";

const globalForDb = globalThis as typeof globalThis & { spendOpsSql?: ReturnType<typeof postgres> };
function getSql() {
  if (globalForDb.spendOpsSql) return globalForDb.spendOpsSql;
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) throw new Error("DATABASE_URL is not configured");
  const client = postgres(connectionString, { ssl: "require", max: 5, prepare: false, idle_timeout: 20, connect_timeout: 15 });
  if (process.env.NODE_ENV !== "production") globalForDb.spendOpsSql = client;
  return client;
}

const columns = "id, category, title, description, merchant, amount, currency, team, owner, due_date, status, created_at, updated_at";

export class FollowupNotFoundError extends Error {
  constructor() {
    super("Follow-up not found");
  }
}

export async function createFollowup(input: CreateFollowupInput): Promise<SpendFollowup> {
  const sql = getSql();
  const data = createFollowupSchema.parse(input);
  const currency = data.amount != null ? data.currency ?? "INR" : data.currency ?? null;
  const [record] = await sql<SpendFollowup[]>`
    INSERT INTO spend_followups (category, title, description, merchant, amount, currency, team, owner, due_date)
    VALUES (${data.category}, ${data.title}, ${data.description ?? null}, ${data.merchant ?? null}, ${data.amount ?? null}, ${currency}, ${data.team ?? null}, ${data.owner ?? null}, ${data.due_date ?? null})
    RETURNING ${sql.unsafe(columns)}
  `;
  return record;
}

export async function listFollowups(filters: ListFollowupsInput): Promise<SpendFollowup[]> {
  const sql = getSql();
  return sql<SpendFollowup[]>`
    SELECT ${sql.unsafe(columns)} FROM spend_followups
    WHERE (${filters.status ?? null}::text IS NULL OR status = ${filters.status ?? null})
      AND (${filters.category ?? null}::text IS NULL OR category = ${filters.category ?? null})
      AND (${filters.team ?? null}::text IS NULL OR team ILIKE ${filters.team ? `%${filters.team}%` : null})
    ORDER BY CASE WHEN status = 'resolved' THEN 1 ELSE 0 END, due_date ASC NULLS LAST, created_at DESC
    LIMIT ${filters.limit}
  `;
}

export async function updateFollowup(input: UpdateFollowupInput): Promise<SpendFollowup> {
  const sql = getSql();
  const { id, ...fields } = input;
  const patch = Object.entries(fields).filter(([, value]) => value !== undefined);
  const allowedColumns = new Set(["category", "title", "description", "merchant", "amount", "currency", "team", "owner", "due_date", "status"]);
  if (patch.some(([key]) => !allowedColumns.has(key))) throw new Error("Unsupported update field");
  const changes = Object.fromEntries(patch);
  const changedColumns = patch.map(([key]) => key);
  const [record] = await sql<SpendFollowup[]>`
    UPDATE spend_followups SET ${sql(changes, changedColumns)}, updated_at = now()
    WHERE id = ${id} RETURNING ${sql.unsafe(columns)}
  `;
  if (!record) throw new FollowupNotFoundError();
  return record;
}

export function normalizeFollowup(row: SpendFollowup): SpendFollowup {
  const dueDate = row.due_date as unknown as Date | string | null;
  return {
    ...row,
    category: row.category as Category,
    status: row.status as Status,
    amount: row.amount == null ? null : Number(row.amount),
    due_date: dueDate ? (dueDate instanceof Date ? dueDate.toISOString().slice(0, 10) : dueDate.slice(0, 10)) : null,
    created_at: new Date(row.created_at).toISOString(),
    updated_at: new Date(row.updated_at).toISOString(),
  };
}
