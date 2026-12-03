# SpendOps

SpendOps is a small finance follow-up queue for a demo workspace. It stores fictional records in PostgreSQL, shows open, overdue, and resolved counts, and lets a person create or edit an item. Claude can use a real remote MCP server to create, list, and update the same records.

The app contains no AI calls. It does not connect to Volopay, banks, cards, or accounting systems; process payments; scan receipts; or decide whether a transaction is fraudulent. `unusual_spend` and `possible_duplicate` are labels for human review only.

## Stack

- Next.js 16 and React 19 for the web app and server routes.
- Supabase PostgreSQL for persistent storage shared by the app and MCP tools.
- Official MCP TypeScript SDK v2 (`@modelcontextprotocol/server`) with stateless Streamable HTTP.
- Vercel for HTTPS hosting.

## Run locally

You need Node.js 20.9 or newer, npm, and a Supabase project.

1. In Supabase, create a project. Click **Connect**, choose **Transaction pooler**, and copy its URI. Replace the password placeholder with the database password you chose. The transaction pooler is the serverless connection option; SpendOps disables prepared statements for compatibility.
2. Copy `.env.example` to `.env` in the project root. Set `DATABASE_URL` to that URI. Keep `.env` private; it is ignored by git.
3. Generate an MCP key in PowerShell:

   ```powershell
   [Convert]::ToBase64String([System.Security.Cryptography.RandomNumberGenerator]::GetBytes(32))
   ```

   Put the output in `.env` as `MCP_API_KEY=...`. Use the same value in the Claude connector later. Do not prefix it with `Bearer`.
4. In PowerShell, install dependencies and create the database table plus fictional demo records:

   ```powershell
   npm.cmd install
   npm.cmd run db:setup
   ```

   `db:setup` is safe to run again; it keeps existing records and does not overwrite changes to seeded rows.
5. Start the app:

   ```powershell
   npm.cmd run dev
   ```

   Open [http://localhost:3000](http://localhost:3000). The MCP endpoint is `http://localhost:3000/api/mcp` for local MCP Inspector use; Claude custom connectors require public HTTPS.

## Environment variables

| Variable | Required | Description |
| --- | --- | --- |
| `DATABASE_URL` | Yes | Supabase Postgres URI. Use the Transaction pooler URI (port 6543) on Vercel. |
| `MCP_API_KEY` | Yes for MCP | Random secret of at least 32 characters. Claude sends it as `x-api-key`; never expose it in browser code or commit it. |

The web page and web routes use the server-side `DATABASE_URL`. The MCP route rejects requests without the right `x-api-key` header. This assignment demo has no user login on the web dashboard, so only use fictional demo data and treat its URL as a shared demonstration.

## Deploy the app and database

1. Create a Supabase project and note its database password. Click **Connect**, choose **Transaction pooler**, and copy its connection URI. Keep the URI private.
2. Clone or upload this project to a GitHub repository. Do not upload `.env`.
3. In Vercel, choose **Add New → Project**, import the repository, and keep the root directory as the repository root.
4. In the Vercel project’s **Settings → Environment Variables**, add `DATABASE_URL` with the Supabase Transaction pooler URI and `MCP_API_KEY` with a fresh 32-byte random key. Add them for Production (and Preview if you need it there). Do not add either variable with a `NEXT_PUBLIC_` prefix.
5. Before the first deployment, set `DATABASE_URL` locally in `.env`, then run `npm run db:setup` once. This creates the table and seeds four fictional rows. The schema can also be pasted into the Supabase SQL Editor from [`db/schema.sql`](db/schema.sql).
6. Deploy in Vercel. Your app URL will look like `https://<your-project>.vercel.app`; Vercel supplies HTTPS. After changing Vercel environment variables, redeploy.

Supabase owns the persistent database; Vercel hosts the app and MCP endpoint. Both use the same `DATABASE_URL` and schema.

## Connect Claude

The MCP endpoint URL will be:

```text
https://<your-project>.vercel.app/api/mcp
```

Replace `<your-project>` with the actual Vercel project hostname after deployment. This repository does not claim a deployed URL.

For Claude Pro/Max, open **Customize → Connectors → + Add → Add custom connector**. For Team/Enterprise, an organization owner adds it under **Organization settings → Connectors → Add → Custom → Web**.

1. Name it `SpendOps` and enter the HTTPS URL above.
2. In authentication settings, choose **No sign in**. SpendOps uses a fixed API key rather than OAuth.
3. Under **Request headers**, add `x-api-key` and paste the exact `MCP_API_KEY` value from Vercel. Do not include `Bearer `.
4. Add the connector. Enable SpendOps for a conversation from the **+ → Connectors** menu if it is not already enabled.
5. Claude should show these tools: `create_spend_followup`, `list_spend_followups`, and `update_spend_followup`.

Treat the connector key as a password. If it is exposed, replace `MCP_API_KEY` in Vercel and reconnect Claude with the new value.

## Demo flow

In Claude, ask:

> Create a synthetic missing-receipt follow-up titled “Collect receipt for CloudDesk purchase” for CloudDesk, amount INR 8500, Marketing team, owner Riya, due 2026-12-04. Tell me the saved ID and status.

Open the Vercel app URL and find the new row (search for `CloudDesk` if needed). Select it, change its owner or status, then save. Reload the page to confirm the change persisted. Back in Claude, ask it to list the CloudDesk follow-up and verify the changed value. The demo records are fictional and are not verified expense or fraud findings.

## MCP contract

- `create_spend_followup`: requires category and title; saves a new item as `open` and returns the saved record.
- `list_spend_followups`: filters by status, category, and team; limit defaults to 20 and is capped at 50. Multiple filters combine.
- `update_spend_followup`: requires the existing ID and at least one editable field. Optional fields may be cleared with `null`. A missing ID returns a not-found error and does not create a record.

All tool inputs use the shared server validation and Postgres database. The endpoint uses the MCP SDK’s Streamable HTTP handler, not a REST imitation.
