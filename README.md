# SpendOps

SpendOps is a lightweight finance follow-up tracker built for a product and technology assignment. It gives a small finance team one place to record an issue, assign an owner, set a due date, and track progress.

The dashboard and Claude use the same Supabase PostgreSQL database. A record created by Claude through MCP appears in the dashboard, and an edit made in the dashboard can be read by Claude.

## What the demo includes

- A dashboard with open, overdue, and resolved counts.
- Follow-ups with category, title, description, merchant, amount, currency, team, owner, due date, and status.
- Search and filters, plus create and edit forms. There is no delete action; resolve an item when it is complete.
- Four fictional sample records for demonstration.
- A real remote MCP server using the official MCP TypeScript SDK and Streamable HTTP.

### MCP tools

| Tool | What it does |
| --- | --- |
| `create_spend_followup` | Creates a follow-up. New records start as `open`. |
| `list_spend_followups` | Lists records, optionally filtered by status, category, and team. |
| `update_spend_followup` | Updates an existing record by ID. It returns not found instead of creating a record if the ID does not exist. |

Categories are `missing_receipt`, `unusual_spend`, `possible_duplicate`, `subscription_renewal`, and `other`. Statuses are `open`, `in_progress`, and `resolved`.

## Scope and data safety

SpendOps is a standalone assignment demo. It does not integrate with Volopay, banks, cards, or accounting systems. It does not move money, scan receipts, call an AI service, or make financial decisions. Unusual-spend and possible-duplicate items are for human review only; they are not fraud findings.

The demo dashboard has no user login. Use fictional data only. Do not enter real payment credentials or personal financial information.

## How it works

- The Next.js web app reads and writes follow-ups through server-side routes.
- The `/api/mcp` endpoint speaks MCP over Streamable HTTP and offers the three tools above.
- Both use the same server-side `DATABASE_URL` and PostgreSQL table.
- MCP requests require the `x-api-key` header. The key stays in server environment variables and Claude's connector settings; it is not sent to browser code.

## Run locally

You need Node.js 20.9 or newer, npm, and a Supabase project.

1. In Supabase, create a project. Click **Connect**, choose **Transaction pooler**, and copy its connection URI. Replace the password placeholder with your database password. Keep the URI private.
2. In PowerShell, from the project folder, copy the example environment file and open it:

   ```powershell
   Copy-Item .env.example .env
   notepad .env
   ```

   Set `DATABASE_URL` to the URI you copied. Generate a key for `MCP_API_KEY` with:

   ```powershell
   [guid]::NewGuid().ToString('N') + [guid]::NewGuid().ToString('N')
   ```

   Put the printed value after `MCP_API_KEY=` in `.env`. Keep `.env` private; it is ignored by git.
3. Install dependencies and create the database table and fictional sample records:

   ```powershell
   npm.cmd install
   npm.cmd run db:setup
   ```

   If you already ran `db/schema.sql` in Supabase SQL Editor, the setup script is safe to run again. Existing records are not overwritten.
4. Start the app:

   ```powershell
   npm.cmd run dev
   ```

   Open [http://localhost:3000](http://localhost:3000). The local MCP endpoint is `http://localhost:3000/api/mcp`; Claude's hosted custom connector requires the deployed HTTPS URL.

## Environment variables

| Variable | Required | Purpose |
| --- | --- | --- |
| `DATABASE_URL` | Yes | Supabase PostgreSQL transaction-pooler URI (port 6543). Keep it server-side. |
| `MCP_API_KEY` | For MCP | Random secret, at least 32 characters. Claude sends it as `x-api-key`. |

Never add either value to client-side code, GitHub, or a `NEXT_PUBLIC_` variable.

## Deploy

1. Push the project to a GitHub repository. Make sure `.env` is ignored and not committed.
2. In Vercel, choose **Add New → Project** and import the repository. Leave the root directory at `./`; Vercel detects Next.js automatically.
3. In Vercel project settings, add `DATABASE_URL` and `MCP_API_KEY` for Production. Use the same Supabase URI and MCP key as in `.env`. Add them to Preview too if you will use preview deployments.
4. Deploy. The app URL will be provided by Vercel. The MCP endpoint format is:

   ```text
   https://<your-vercel-project>.vercel.app/api/mcp
   ```

   No public deployment URL is included in this repository; it exists only after you deploy.

## Connect Claude

In Claude, go to **Customize → Connectors → + Add → Add custom connector**. For a Team or Enterprise workspace, an organization owner may need to add it.

1. Name the connector `SpendOps` and enter the deployed MCP URL above.
2. Choose **No sign in**.
3. Under **Request headers**, add `x-api-key` and enter the `MCP_API_KEY` value saved in Vercel. Do not add `Bearer`.
4. Add the connector and enable it for your conversation.

Claude should show `create_spend_followup`, `list_spend_followups`, and `update_spend_followup`. If the key is exposed, replace it in Vercel and update the connector.

## Five-minute demo

1. In Claude, ask:

   > Create a synthetic missing-receipt follow-up titled "Collect receipt for CloudDesk purchase". Merchant CloudDesk, amount INR 8500, team Marketing, owner Riya Shah. Leave the due date empty. Save it and tell me its ID and status.

2. Open the SpendOps dashboard and find the CloudDesk record.
3. Edit its due date or status, save, and reload the page to confirm the change persisted.
4. Ask Claude to list the CloudDesk follow-up and confirm the updated value.

This demonstrates that Claude and the dashboard share persistent records.

## Verification

- `npm.cmd run build` completes successfully.
- The web API and MCP endpoint were checked locally against the shared Supabase database. Create, list, and update were verified across both interfaces; the temporary verification record was removed afterward.
