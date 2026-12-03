# SpendOps - Product Requirements Document

**Version:** 1.0  
**Date:** 2 December 2026  
**Status:** MVP scope for the Volopay Product & Tech assignment

## 1. Product summary

SpendOps is a lightweight finance follow-up tracker for small business finance teams. It keeps operational issues related to business spending in one place, such as missing receipts, unusual expenses that need review, possible duplicate charges, and upcoming subscription renewals.

A user can ask Claude to create or update a follow-up through MCP. SpendOps stores the record, displays it in a web dashboard, and lets a person review and edit it. Claude provides the language understanding; SpendOps provides persistent records and a usable workflow. SpendOps itself contains no AI.

## 2. Customer and problem

**Primary user:** A finance operations manager or small finance team member at a startup or small business.

**Problem:** Finance follow-ups are often scattered across chat messages, spreadsheets, and email. It can be hard to see who owns an item, when it is due, and whether it has been resolved.

**Job to be done:** “When a spending issue needs follow-up, help me record it, assign an owner and due date, and keep its status visible until it is resolved.”

**Value:** A persistent, editable queue of finance follow-ups with clear ownership and status. SpendOps does not move money, make financial decisions, or replace accounting software.

SpendOps is a standalone assignment concept in the business-spend operations space. It is not a Volopay integration or a claim about an existing Volopay feature.

## 3. MVP user flow

1. A finance user asks Claude to record a follow-up, for example: “Create a missing-receipt follow-up for a ₹8,500 CloudDesk purchase by Marketing. Assign it to Riya and set Friday as the due date.”
2. Claude calls `create_spend_followup` with the structured details. If a date is ambiguous, Claude should ask or omit it rather than inventing a date.
3. SpendOps saves the item and Claude confirms the result, including its ID and status.
4. The user opens the SpendOps dashboard, finds the item, and edits its owner, due date, description, or status.
5. The change remains visible after reloading the app and can be retrieved through `list_spend_followups`.

The user may also create a follow-up directly in the web app so the dashboard remains useful without Claude.

## 4. MVP requirements

### Dashboard

- Show follow-ups in a readable table or card list.
- Display title, category, merchant (if provided), amount and currency (if provided), team, owner, due date, and status.
- Show simple counts for open, overdue, and resolved items. An item is overdue only when it has a due date before today and is not resolved.
- Allow filtering by status and category; team filtering is useful if straightforward.
- Include clear empty, loading, and error states.

### Follow-up details and editing

- Open an item to view all saved fields and its description.
- Allow a person to edit its fields and set status to Open, In progress, or Resolved.
- Show a clear confirmation when a save succeeds and a useful message if it fails.
- Do not provide a delete action in the MVP; resolving an item is sufficient for the demo.

### Categories and status

Categories: `missing_receipt`, `unusual_spend`, `possible_duplicate`, `subscription_renewal`, `other`.

Statuses: `open`, `in_progress`, `resolved`. New items default to `open`.

### Sample records

Seed a few clearly synthetic records for the live demo. Use fictional names and merchants, and do not include real card numbers, bank details, or personal financial data.

## 5. Data requirements

Each follow-up has:

- `id`: server-generated stable identifier
- `category`: one of the supported categories
- `title`: required short description
- `description`: optional context
- `merchant`: optional merchant name
- `amount`: optional non-negative decimal amount
- `currency`: three-letter currency code; default to `INR` when an amount is supplied and no currency is given
- `team`: optional department or team
- `owner`: optional person responsible for follow-up
- `due_date`: optional calendar date in `YYYY-MM-DD` format
- `status`: `open`, `in_progress`, or `resolved`; defaults to `open`
- `created_at`, `updated_at`: server-generated timestamps

Use a persistent database shared by the web app and MCP server. Do not rely on process memory or an ephemeral local file for deployed data.

## 6. Non-goals

- AI or LLM calls inside the SpendOps app or server
- Bank, card, accounting, or Volopay integrations
- Payment execution, card issuance, or fund transfers
- Receipt OCR, file uploads, or automatic transaction matching
- Automated fraud detection, financial advice, or automatic approval/rejection
- Complex organization management, role hierarchies, or multi-tenant administration
- Production handling of real customer financial data

## 7. Assignment acceptance criteria

The MVP is ready to demonstrate when:

1. A request in Claude calls the real remote MCP server and creates a record in persistent storage.
2. The created record appears in the deployed SpendOps dashboard.
3. A person can edit the record in the app and see the saved change after reloading.
4. Claude can list the saved record and update a permitted field through MCP.
5. The app and MCP endpoint are available over public HTTPS, with simple connection instructions.
6. No AI provider API keys or AI-powered features are present in the SpendOps app.
7. The demo uses synthetic data and fits the assignment’s five-minute video limit.

## 8. Demo narrative

Show Claude creating a missing-receipt follow-up, show the resulting record on the SpendOps dashboard, edit its owner or status in the app, then ask Claude to list the follow-ups and confirm the updated value. Explain that the app preserves ownership, due dates, and resolution status beyond the chat.

