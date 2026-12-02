# Frontdesk — Customer Support Ticket Management Platform

> Built for **Arvo Systems** to replace legacy shared spreadsheets and WhatsApp channels with an enterprise-grade helpdesk system.

- **GitHub Repository**: [https://github.com/Sonasiju/frontdesk-support-system](https://github.com/Sonasiju/frontdesk-support-system)
- **Live Demo URL**: https://frontdesk-app-o6cr.onrender.com

Frontdesk is a full-stack, production-ready support ticket platform architected to solve critical real-world support operational failures, including concurrent ticket assignment conflicts, sensitive internal note leakage, working-hours SLA tracking, customer inactivity auto-closure, and immutable audit logs.

---

## 🌟 Key Business Requirements & Incident Fixes

### 1. Atomic Ticket Claim (Fixing INC-0291)
- **Incident INC-0291**: Two agents opened the same ticket simultaneously, both clicked "take this ticket", and sent contradictory replies to the customer within 1 minute.
- **Solution**: Handled atomically at the database query level using a conditional update:
  `UPDATE "Ticket" SET "assignedToId" = $agentId, "status" = 'IN_PROGRESS' WHERE "id" = $ticketId AND "assignedToId" IS NULL`.
- If another agent already claimed the ticket, the database rejects the update and returns an explicit `409 Conflict` response with the name of the assigned agent. This is strictly enforced in the database, not just with frontend button disabling.

### 2. Strict Private Note Isolation (Fixing INC-0304)
- **Incident INC-0304**: An internal private note explaining how to handle a difficult customer was accidentally transmitted to that customer.
- **Solution**: Enforces database-level query isolation between `PUBLIC_REPLY` and `PRIVATE_NOTE`.
- Customer/public endpoints execute queries strictly filtered with `WHERE type = 'PUBLIC_REPLY'`. Private notes are never retrieved into memory, never included in API responses, and never exposed in customer views or exports.
- In the agent dashboard, private notes are rendered in distinct amber warning containers with a prominent alert badge: `INTERNAL TEAM NOTE — NEVER SENT TO CUSTOMER`.

### 3. Pure Working-Hours SLA Engine (Meeting Notes Requirements)
- **Working Hours**: Monday to Friday, 9:30 AM to 6:30 PM (9 working hours/day).
- **Weekends & Holidays**: Excluded from SLA calculations. Supports a configurable festival holiday calendar.
- **Out-of-Hours Normalization**: If a ticket arrives outside working hours (e.g. Friday 6:00 PM), remaining working time is accurately rolled over into Monday morning (9:30 AM).
- **SLA Thresholds**:
  - `URGENT`: First response within 2 working hours. Resolution within the same working day (6:30 PM).
  - `MEDIUM`: First response within half a working day (4.5 working hours). Resolution within ~3 working days (27 working hours).
  - `LOW`: First response within 1 working day (9 working hours). Resolution within ~1 week (5 working days / 45 working hours).
- **Priority Escalation to URGENT**: If a ticket is escalated to `URGENT` before a first response is sent, the system schedules a fresh **2-working-hour first response deadline** from the exact escalation timestamp and sets resolution to 6:30 PM of the applicable day. Both old and new deadlines are logged in the audit trail.

### 4. Pausing SLA on Waiting on Customer & Auto-Close
- When an agent sets status to `WAITING_FOR_CUSTOMER`, the exact remaining working minutes are frozen and the SLA countdown pauses.
- When the customer replies (or simulated via the sandbox tool), the SLA clock resumes by projecting the preserved remaining minutes forward from the resumption time.
- **Inactivity Auto-Closure**: If a customer does not reply for 5 working days (45 working hours), a scheduled background job marks the ticket `CLOSED` with reason `AUTO_CLOSED_INACTIVITY`.

### 5. Reopening Resolved Tickets
- Resolved tickets can be reopened by customers or agents within **5 working days** of resolution.
- After 5 working days, the reopen request is rejected with `400 Bad Request`, requiring a new ticket instead.

### 6. Immutable Audit Trail (Fixing INC-0318)
- **Incident INC-0318**: Disputed response times could not be resolved because spreadsheet records were mutable.
- **Solution**: An append-only `TicketActivity` table logs ticket creation, assignment, priority changes, status updates, public replies, private notes, waiting pauses/resumptions, reopening, and auto-closures with timestamps, actor IDs, and metadata diffs. No `UPDATE` or `DELETE` endpoints exist for activity logs.

---

## 🛠 Technology Stack

- **Frontend**: React 18, Vite, TypeScript, Tailwind CSS, Lucide React icons, React Router DOM, Axios.
- **Backend**: Node.js, Express.js, TypeScript, Prisma ORM, bcryptjs, jsonwebtoken, zod.
- **Database**: PostgreSQL (Prisma schema configured for PostgreSQL; tested with embedded PostgreSQL engine `@electric-sql/pglite` and compatible with Supabase PostgreSQL).
- **Test Suite**: Vitest (17 automated unit and real PostgreSQL integration tests).
- **Deployment**: Vercel (Frontend), Render (Backend), Supabase (Database).

---

## 📁 Folder Structure

```
frontdesk/
├── backend/
│   ├── prisma/
│   │   ├── schema.prisma            # Relational PostgreSQL models, enums & relations
│   │   └── seed.ts                  # Seeds 9 agents, holidays, and 16 realistic tickets
│   ├── src/
│   │   ├── controllers/             # Auth, Tickets, Messages, Activities, Dashboard
│   │   ├── middleware/              # JWT authentication & session verification
│   │   ├── routes/                  # Express API router
│   │   ├── services/                # TicketService, MessageService, AuditService
│   │   ├── tests/                   # SLA unit tests & real PostgreSQL integration tests
│   │   ├── utils/                   # Working-hours SLA calculator
│   │   ├── index.ts                 # Express entry point & periodic auto-close worker
│   │   └── prisma.ts                # Prisma client singleton
│   ├── render.yaml                  # Render deployment blueprint
│   ├── .env.example
│   └── tsconfig.json
├── frontend/
│   ├── src/
│   │   ├── components/              # Sidebar, Header, Badges, SLAIndicator, Sandbox Tool
│   │   ├── context/                 # AuthContext with 1-click agent switcher
│   │   ├── pages/                   # Dashboard, All Tickets, My Tickets, Detail, Create, Login
│   │   ├── services/                # Axios API client
│   │   ├── types.ts                 # TypeScript interfaces
│   │   ├── App.tsx                  # Application router
│   │   └── index.css                # Tailwind directives
│   ├── vercel.json                  # Vercel SPA routing
│   ├── .env.example
│   └── vite.config.ts
├── package.json                     # Root orchestration scripts
└── README.md
```

---

## 👥 Demo Login Credentials (All 9 Arvo Support Agents)

All 9 agents are pre-configured in the database seed with the default password: **`Password123!`**.
The login screen also provides **1-Click Quick Demo Login** buttons for instant testing.

| Agent Name | Email | Role | Note |
|---|---|---|---|
| **Meera Nair** | `meera@arvo.com` | `ADMIN` | Support Lead |
| **Rahul Sharma** | `rahul@arvo.com` | `AGENT` | Support Agent |
| **Priya Patel** | `priya@arvo.com` | `AGENT` | Support Agent |
| **Ananya Verma** | `ananya@arvo.com` | `AGENT` | Support Agent |
| **Karthik Menon** | `karthik@arvo.com` | `AGENT` | Support Agent |
| **Deepak Joshi** | `deepak@arvo.com` | `AGENT` | Support Agent |
| **Sneha Rao** | `sneha@arvo.com` | `AGENT` | Support Agent |
| **Vikram Singh** | `vikram@arvo.com` | `AGENT` | Support Agent |
| **Rohit Kulkarni** | `rohit@arvo.com` | `AGENT` | Support Agent |

---

## 🚀 Local Setup & Installation

### Prerequisites
- Node.js >= 18.x (Tested with Node v22.16.0)
- npm >= 9.x

### 1. Clone & Install Dependencies
Run from the project root:
```bash
npm run install:all
```
*(Or navigate into `backend` and `frontend` separately and run `npm install`).*

### 2. Environment Configuration
Create `backend/.env`:
```env
PORT=5000
NODE_ENV=development
DATABASE_URL="postgresql://postgres:[PASSWORD]@[HOST]:5432/postgres?schema=public"
JWT_SECRET="frontdesk-super-secret-jwt-key-2026"
FRONTEND_URL="http://localhost:5173"
```

Create `frontend/.env`:
```env
VITE_API_BASE_URL="/api"
```

### 3. Database Migration & Seed
Run Prisma migrations and seed the 9 agents, festival holidays, and 16 sample tickets:
```bash
npm run prisma:generate
npm run prisma:push
npm run prisma:seed
```

### 4. Run Automated Test Suite
Run the 17 automated tests verifying SLA math, atomic claim concurrency, and private note isolation:
```bash
npm test
```

### 5. Start Development Servers
Start both backend and frontend:
```bash
# Terminal 1: Backend (Runs on http://localhost:5000)
npm run dev:backend

# Terminal 2: Frontend (Runs on http://localhost:5173)
npm run dev:frontend
```
Open **`http://localhost:5173`** in your browser.

---

## 📡 Backend API Reference

### Authentication
- `POST /api/auth/login` — Sign in agent; returns JWT token & user profile.
- `GET /api/auth/me` — Get current authenticated agent (Requires Bearer token).
- `GET /api/auth/agents` — List all support agents for assignment selection.

### Ticket Management
- `GET /api/tickets` — List tickets with search, priority filter, status filter, agent filter, and sorting.
- `POST /api/tickets` — Create a new customer support ticket.
- `GET /api/tickets/:id` — View ticket details, assignee, and counters.
- `PATCH /api/tickets/:id/status` — Update status (`OPEN`, `IN_PROGRESS`, `WAITING_FOR_CUSTOMER`, `RESOLVED`, `CLOSED`). Pauses/resumes SLA.
- `PATCH /api/tickets/:id/priority` — Update priority (`URGENT`, `MEDIUM`, `LOW`). Recalculates SLA targets.
- `POST /api/tickets/:id/claim` — **Atomic ticket claim** (INC-0291 protection; returns 409 Conflict if claimed).
- `POST /api/tickets/:id/reopen` — Reopen resolved ticket (within 5 working days).

### Messages & Notes
- `GET /api/tickets/:id/messages` — Internal endpoint returning public replies AND private internal notes.
- `POST /api/tickets/:id/messages` — Post message (type: `PUBLIC_REPLY` or `PRIVATE_NOTE`).
- `GET /api/public/tickets/:id` — **Customer public endpoint** (Strictly filtered: NEVER returns private notes).
- `POST /api/public/tickets/:id/reply` — Customer reply simulator endpoint (Resumes paused SLA clock).

### Audit & Automation
- `GET /api/tickets/:id/activities` — Immutable append-only audit trail.
- `GET /api/dashboard/stats` — Real-time metrics, priority counts, and overdue tickets.
- `POST /api/cron/auto-close` — Triggers check to auto-close stale tickets waiting >5 working days.

---

## ☁️ Deployment Instructions

### 1. Database (Supabase PostgreSQL)
1. Log in to [Supabase](https://supabase.com) and create a new project.
2. Under **Project Settings -> Database**, copy the PostgreSQL connection string URI.
3. In your local terminal, run `npx prisma db push` and `npx tsx prisma/seed.ts` with your Supabase `DATABASE_URL` to create tables and seed the demo data.

### 2. Backend (Render)
1. Push this repository to GitHub.
2. In Render, select **New Web Service** and connect the repository.
3. Set **Root Directory** to `backend`.
4. Build command: `npm install && npm run prisma:generate && npm run build`
5. Start command: `node dist/index.js`
6. Add Environment Variables:
   - `DATABASE_URL`: Your Supabase connection string.
   - `JWT_SECRET`: A secure random string.
   - `FRONTEND_URL`: Your Vercel frontend URL.
7. Deploy. Verify health at `https://[your-render-url]/health`.

### 3. Frontend (Vercel)
1. In Vercel, select **Add New Project** and import the repository.
2. Set **Root Directory** to `frontend`.
3. Framework Preset: `Vite`.
4. Environment Variables:
   - `VITE_API_BASE_URL`: `https://[your-render-url]/api`
5. Deploy. `vercel.json` ensures all client-side routes rewrite to `index.html`.
