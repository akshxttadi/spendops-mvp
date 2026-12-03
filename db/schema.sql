CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE IF NOT EXISTS spend_followups (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  category text NOT NULL CHECK (category IN ('missing_receipt', 'unusual_spend', 'possible_duplicate', 'subscription_renewal', 'other')),
  title varchar(120) NOT NULL CHECK (length(trim(title)) > 0),
  description varchar(2000),
  merchant varchar(120),
  amount numeric CHECK (amount IS NULL OR amount >= 0),
  currency varchar(3) CHECK (currency IS NULL OR currency ~ '^[A-Z]{3}$'),
  team varchar(100),
  owner varchar(100),
  due_date date,
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'in_progress', 'resolved')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE spend_followups ENABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS spend_followups_status_due_idx ON spend_followups (status, due_date);
CREATE INDEX IF NOT EXISTS spend_followups_category_idx ON spend_followups (category);

INSERT INTO spend_followups (id, category, title, description, merchant, amount, currency, team, owner, due_date, status)
VALUES
  ('159b0c8d-5ea7-4dc6-8b04-64d44fac0810', 'missing_receipt', 'Collect receipt for team workspace', 'Receipt is missing from the synthetic demo expense record.', 'CloudDesk', 8500, 'INR', 'Marketing', 'Riya Shah', '2026-12-04', 'open'),
  ('91c48e04-c85b-41a2-9afb-94d65b836d5b', 'unusual_spend', 'Review off-cycle design order', 'A finance teammate flagged this item for a human review.', 'Pixel & Pine', 12750, 'INR', 'Design', 'Arjun Mehta', '2026-12-01', 'in_progress'),
  ('aac540ae-8807-4cbf-9e77-7831bdde9fc2', 'possible_duplicate', 'Check two matching software charges', 'Two entries in this fictional dataset look similar and need a person to compare them.', 'Northstar Tools', 4200, 'INR', 'Engineering', 'Sam Patel', '2026-12-06', 'open'),
  ('4d35fbab-9db3-4826-9b8a-79231d11a40c', 'subscription_renewal', 'Confirm annual renewal owner', 'A synthetic subscription renewal date is approaching; confirm the internal owner.', 'Paper Kite Analytics', 24000, 'INR', 'Operations', 'Mina Rao', '2026-11-28', 'resolved')
ON CONFLICT (id) DO NOTHING;
