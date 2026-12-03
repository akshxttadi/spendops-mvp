export const categories = [
  "missing_receipt",
  "unusual_spend",
  "possible_duplicate",
  "subscription_renewal",
  "other",
] as const;

export const statuses = ["open", "in_progress", "resolved"] as const;

export type Category = (typeof categories)[number];
export type Status = (typeof statuses)[number];

export type SpendFollowup = {
  id: string;
  category: Category;
  title: string;
  description: string | null;
  merchant: string | null;
  amount: number | null;
  currency: string | null;
  team: string | null;
  owner: string | null;
  due_date: string | null;
  status: Status;
  created_at: string;
  updated_at: string;
};
