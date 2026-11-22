# Completion Note — Frontdesk Assessment

**Candidate Assessment Submission Note**  
**Role**: Full Stack Developer Machine Test  
**Company Assessment**: iNav Technologies Pvt. Ltd. (For Arvo Systems)  
**Date**: November 22, 2026  

---

## 1. Features Completed (100% Functional & Verified)

### Core Architectural & Incident Requirements
- **Incident INC-0291 Prevention (Atomic Ticket Claim)**: Completed.
  - Implemented conditional atomic SQL update at the database query level: `UPDATE "Ticket" SET "assignedToId" = $agentId WHERE "id" = $ticketId AND "assignedToId" IS NULL`.
  - Concurrency collision verified via automated real PostgreSQL integration tests (`postgresIntegration.test.ts`): second concurrent agent receives an explicit `409 Conflict` response with the name of the assigned agent.
- **Incident INC-0304 Prevention (Strict Private Note Segregation)**: Completed.
  - Distinct message types: `PUBLIC_REPLY` and `PRIVATE_NOTE`.
  - Customer/public endpoints enforce database-level query isolation (`WHERE type = 'PUBLIC_REPLY'`).
  - Private notes are completely excluded from customer queries and exports.
  - In the agent dashboard, private notes are rendered in distinct amber warning boxes with explicit internal warning banners. Verified in `postgresIntegration.test.ts`.
- **Working-Hours SLA Engine (Meeting Notes & Requirements)**: Completed.
  - Respects Monday–Friday, 9:30 AM to 6:30 PM (9.0 working hours/day).
  - Skips weekends and configurable festival holidays.
  - Out-of-hours ticket arrivals normalize to 9:30 AM of the next working day (e.g. Friday 6 PM ticket has 30 mins counted on Friday and rolls over into Monday morning).
  - Handles `URGENT` (2h response, same working day resolution), `MEDIUM` (4.5h response, 3 working days resolution), and `LOW` (1 working day response, 5 working days resolution).
- **Priority Escalation to URGENT Handling**: Completed.
  - If a ticket is escalated to `URGENT` before a first response is sent, the system schedules a fresh 2-working-hour first response deadline and same-day 6:30 PM resolution deadline.
  - Both old and new deadlines are logged in the immutable activity log.
- **Waiting for Customer SLA Freezing & Resumption**: Completed.
  - Entering `WAITING_FOR_CUSTOMER` freezes remaining working minutes and records start timestamp.
  - Resuming status (or when customer responds) projects preserved remaining minutes forward from the resumption time. The customer's waiting duration is completely excluded from SLA consumption.
- **Separate CLOSED Status for Inactivity Auto-Close**: Completed.
  - Distinct `CLOSED` status prevents confusion with agent-marked `RESOLVED` tickets.
  - Background periodic process auto-closes tickets waiting on customer for >5 working days (45 working hours).
- **Reopen Window Enforcement**: Completed.
  - Resolved tickets can only be reopened within 5 working days of resolution. Attempts to reopen after 5 working days are rejected with `400 Bad Request`.
- **Incident INC-0318 Prevention (Immutable Audit Log)**: Completed.
  - Append-only `TicketActivity` table logs all actions (creation, assignment, priority changes with deadline diffs, status changes, replies, notes, auto-closes).
  - No `UPDATE` or `DELETE` endpoints exist for activities.
- **Authentication & Demo Accounts**: Completed.
  - All 9 support agents seeded with documented credentials (`Password123!`).
  - Includes 1-click quick demo login buttons and live agent switcher for QA testing.
- **Frontend Pages & Interactions**: Completed.
  - Dashboard (KPIs, Overdue warnings, priority distribution, live activity stream).
  - All Tickets (search, priority filter, status filter, agent filter, sorting).
  - My Tickets (filtered to current agent).
  - Ticket Details (claim, status/priority updates, public/private notes split, SLA indicators, audit timeline).
  - Create Ticket (form with dynamic SLA deadline preview).
  - Customer Reply Simulator (Dev/QA Sandbox Tool with explicit banner).

---

## 2. Features Partially Completed

- **Configurable Festival Holiday Calendar UI**:
  - The backend and database model (`Holiday`) support arbitrary dates, and the SLA engine dynamically queries and skips all configured festival holidays.
  - Seven standard festival holidays are seeded in the database.
  - However, an interactive frontend administration screen for adding/deleting holidays dynamically from the UI was not built; holidays are managed via database seeds and API.

---

## 3. Features Not Completed

- **Email Notification Dispatch**:
  - The application records public replies and private notes in the database and audit trail, but does not send physical SMTP transactional emails (e.g. via SendGrid or AWS SES) to customers.
- **SLA Escalation Webhooks**:
  - Real-time Slack/Teams webhook notifications when an SLA is within 30 minutes of breaching were omitted to focus on core helpdesk reliability.

---

## 4. Technical Limitations & Assumptions

1. **Working Hours Timezone**:
   - The SLA calculations assume standard business working hours (9:30 AM to 6:30 PM IST / UTC equivalent). In production, support for multi-timezone agent shifts could be added.
2. **PostgreSQL Execution Environment**:
   - Automated integration tests run using `@electric-sql/pglite` (an embedded PostgreSQL 16 engine executing real SQL queries, row locking, and transactions).
   - In production, connection to a live cloud Supabase or Render PostgreSQL database is configured via `DATABASE_URL`.
3. **Live Deployment Notice**:
   - Configuration files for Render (`backend/render.yaml`) and Vercel (`frontend/vercel.json`), along with complete build artifacts (`frontend/dist` and `backend/dist`), have been verified and built cleanly.
   - Deploying to personal cloud accounts (Render/Vercel/Supabase) requires personal API keys or OAuth logins. Step-by-step instructions are provided in `README.md`.
