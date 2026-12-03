import { z } from "zod";
import { categories, statuses } from "./types";

const text = (max: number) => z.string().trim().max(max);
const optionalText = (max: number) => text(max).nullable().optional();

export const categorySchema = z.enum(categories, {
  error: `Choose one of: ${categories.join(", ")}`,
});
export const statusSchema = z.enum(statuses, {
  error: `Choose one of: ${statuses.join(", ")}`,
});

export const dueDateSchema = z.string().refine((value) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.valueOf()) && date.toISOString().slice(0, 10) === value;
}, "Use a real calendar date in YYYY-MM-DD format");

export const amountSchema = z.number().finite().nonnegative();
export const currencySchema = z.string().regex(/^[A-Z]{3}$/, "Use a three-letter uppercase currency code");

export const createFollowupSchema = z.object({
  category: categorySchema,
  title: z.string().trim().min(1, "Title is required").max(120, "Title must be 120 characters or fewer"),
  description: optionalText(2000),
  merchant: optionalText(120),
  amount: amountSchema.nullable().optional(),
  currency: currencySchema.nullable().optional(),
  team: optionalText(100),
  owner: optionalText(100),
  due_date: dueDateSchema.nullable().optional(),
});

export const updateFollowupSchema = z.object({
  id: z.string().uuid("Provide a valid follow-up ID"),
  category: categorySchema.optional(),
  title: z.string().trim().min(1, "Title cannot be blank").max(120, "Title must be 120 characters or fewer").optional(),
  description: optionalText(2000),
  merchant: optionalText(120),
  amount: amountSchema.nullable().optional(),
  currency: currencySchema.nullable().optional(),
  team: optionalText(100),
  owner: optionalText(100),
  due_date: dueDateSchema.nullable().optional(),
  status: statusSchema.optional(),
}).superRefine((value, ctx) => {
  if (!Object.keys(value).some((key) => key !== "id")) {
    ctx.addIssue({ code: "custom", message: "Supply at least one field to update" });
  }
});

export const listFollowupsSchema = z.object({
  status: statusSchema.optional(),
  category: categorySchema.optional(),
  team: z.string().trim().max(100).optional(),
  limit: z.number().int().min(1).max(50).default(20),
});

export type CreateFollowupInput = z.infer<typeof createFollowupSchema>;
export type UpdateFollowupInput = z.infer<typeof updateFollowupSchema>;
export type ListFollowupsInput = z.infer<typeof listFollowupsSchema>;
