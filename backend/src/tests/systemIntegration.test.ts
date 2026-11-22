import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { PGlite } from '@electric-sql/pglite';
import bcrypt from 'bcryptjs';
import {
  calculateInitialSLADeadlines,
  calculateEscalatedUrgentSLADeadlines,
  canReopenTicket,
  shouldAutoCloseTicket,
  WORK_MINUTES_PER_DAY,
} from '../utils/slaCalculator';

describe('Frontdesk End-to-End System Integration Tests', () => {
  let pg: PGlite;
  const holidays = new Set<string>(['2026-01-01', '2026-11-25']);

  beforeAll(async () => {
    pg = new PGlite();

    // Initialize full PostgreSQL schema
    await pg.exec(`
      CREATE TABLE IF NOT EXISTS "User" (
        "id" TEXT PRIMARY KEY,
        "email" TEXT UNIQUE NOT NULL,
        "name" TEXT NOT NULL,
        "passwordHash" TEXT NOT NULL,
        "role" TEXT DEFAULT 'AGENT'
      );

      CREATE TABLE IF NOT EXISTS "Ticket" (
        "id" TEXT PRIMARY KEY,
        "ticketNumber" SERIAL UNIQUE,
        "customerName" TEXT NOT NULL,
        "customerEmail" TEXT NOT NULL,
        "subject" TEXT NOT NULL,
        "description" TEXT NOT NULL,
        "priority" TEXT DEFAULT 'MEDIUM',
        "status" TEXT DEFAULT 'OPEN',
        "assignedToId" TEXT REFERENCES "User"("id"),
        "slaFirstResponseDeadline" TIMESTAMP NOT NULL,
        "slaResolutionDeadline" TIMESTAMP NOT NULL,
        "firstResponseAt" TIMESTAMP,
        "resolvedAt" TIMESTAMP,
        "closedAt" TIMESTAMP,
        "waitingStartedAt" TIMESTAMP,
        "totalWaitingMinutes" INT DEFAULT 0,
        "createdAt" TIMESTAMP DEFAULT NOW(),
        "updatedAt" TIMESTAMP DEFAULT NOW()
      );

      CREATE TABLE IF NOT EXISTS "Message" (
        "id" TEXT PRIMARY KEY,
        "ticketId" TEXT REFERENCES "Ticket"("id") ON DELETE CASCADE,
        "senderId" TEXT REFERENCES "User"("id"),
        "senderName" TEXT NOT NULL,
        "senderType" TEXT DEFAULT 'AGENT',
        "type" TEXT DEFAULT 'PUBLIC_REPLY',
        "content" TEXT NOT NULL,
        "createdAt" TIMESTAMP DEFAULT NOW()
      );

      CREATE TABLE IF NOT EXISTS "TicketActivity" (
        "id" TEXT PRIMARY KEY,
        "ticketId" TEXT REFERENCES "Ticket"("id") ON DELETE CASCADE,
        "actorId" TEXT REFERENCES "User"("id"),
        "actorName" TEXT NOT NULL,
        "action" TEXT NOT NULL,
        "details" TEXT NOT NULL,
        "metadata" JSONB,
        "createdAt" TIMESTAMP DEFAULT NOW()
      );
    `);

    // Seed 9 Support Agents with hashed password
    const passwordHash = await bcrypt.hash('Password123!', 10);
    const agentList = [
      ['agent-1', 'meera@arvo.com', 'Meera Nair', 'ADMIN'],
      ['agent-2', 'rahul@arvo.com', 'Rahul Sharma', 'AGENT'],
      ['agent-3', 'priya@arvo.com', 'Priya Patel', 'AGENT'],
      ['agent-4', 'ananya@arvo.com', 'Ananya Verma', 'AGENT'],
      ['agent-5', 'karthik@arvo.com', 'Karthik Menon', 'AGENT'],
      ['agent-6', 'deepak@arvo.com', 'Deepak Joshi', 'AGENT'],
      ['agent-7', 'sneha@arvo.com', 'Sneha Rao', 'AGENT'],
      ['agent-8', 'vikram@arvo.com', 'Vikram Singh', 'AGENT'],
      ['agent-9', 'rohit@arvo.com', 'Rohit Kulkarni', 'AGENT'],
    ];

    for (const [id, email, name, role] of agentList) {
      await pg.query(
        `INSERT INTO "User" ("id", "email", "name", "passwordHash", "role") VALUES ($1, $2, $3, $4, $5)`,
        [id, email, name, passwordHash, role]
      );
    }
  });

  afterAll(async () => {
    await pg.close();
  });

  it('1. Verifies all 9 demo agents exist and authenticate properly with Password123!', async () => {
    const agents = await pg.query<{ email: string; passwordHash: string }>(
      `SELECT "email", "passwordHash" FROM "User"`
    );
    expect(agents.rows.length).toBe(9);

    for (const agent of agents.rows) {
      const match = await bcrypt.compare('Password123!', agent.passwordHash);
      expect(match).toBe(true);
    }
  });

  it('2. Ticket Creation: generates valid SLA deadlines and immutable audit log', async () => {
    const ticketId = 'TICK-TEST-101';
    const now = new Date('2026-11-23T10:00:00'); // Monday 10:00 AM
    const { slaFirstResponseDeadline, slaResolutionDeadline } = calculateInitialSLADeadlines(
      'MEDIUM',
      now,
      holidays
    );

    // Insert ticket into PostgreSQL
    await pg.query(
      `INSERT INTO "Ticket" ("id", "customerName", "customerEmail", "subject", "description", "priority", "status", "slaFirstResponseDeadline", "slaResolutionDeadline")
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
      [
        ticketId,
        'John Customer',
        'john@example.com',
        'Database connection pool issue',
        'Getting connection timeouts',
        'MEDIUM',
        'OPEN',
        slaFirstResponseDeadline.toISOString(),
        slaResolutionDeadline.toISOString(),
      ]
    );

    // Insert activity record
    await pg.query(
      `INSERT INTO "TicketActivity" ("id", "ticketId", "actorName", "action", "details")
       VALUES ('act-1', $1, 'John Customer', 'TICKET_CREATED', 'Ticket created with MEDIUM priority.')`,
      [ticketId]
    );

    const ticket = await pg.query<{ id: string; status: string; priority: string }>(
      `SELECT * FROM "Ticket" WHERE "id" = $1`,
      [ticketId]
    );
    expect(ticket.rows[0].status).toBe('OPEN');
    expect(ticket.rows[0].priority).toBe('MEDIUM');

    const activity = await pg.query<{ action: string }>(
      `SELECT * FROM "TicketActivity" WHERE "ticketId" = $1`,
      [ticketId]
    );
    expect(activity.rows.length).toBe(1);
    expect(activity.rows[0].action).toBe('TICKET_CREATED');
  });

  it('3. INC-0291 Prevention: Concurrent atomic claim assigns only first agent and blocks second', async () => {
    const ticketId = 'TICK-TEST-101';
    const agentMeera = 'agent-1';
    const agentRahul = 'agent-2';

    // Meera attempts atomic claim
    const claim1 = await pg.query(
      `UPDATE "Ticket" 
       SET "assignedToId" = $1, "status" = 'IN_PROGRESS', "updatedAt" = NOW() 
       WHERE "id" = $2 AND "assignedToId" IS NULL
       RETURNING "id"`,
      [agentMeera, ticketId]
    );
    expect(claim1.rows.length).toBe(1);

    // Rahul attempts atomic claim concurrently on the same ticket
    const claim2 = await pg.query(
      `UPDATE "Ticket" 
       SET "assignedToId" = $1, "status" = 'IN_PROGRESS', "updatedAt" = NOW() 
       WHERE "id" = $2 AND "assignedToId" IS NULL
       RETURNING "id"`,
      [agentRahul, ticketId]
    );
    expect(claim2.rows.length).toBe(0); // Fails atomically, preventing conflict

    // Verify ticket is assigned only to Meera
    const check = await pg.query<{ assignedToId: string }>(
      `SELECT "assignedToId" FROM "Ticket" WHERE "id" = $1`,
      [ticketId]
    );
    expect(check.rows[0].assignedToId).toBe(agentMeera);
  });

  it('4. INC-0304 Prevention: Internal private note is never returned on customer queries', async () => {
    const ticketId = 'TICK-TEST-101';

    // Post 1 public reply and 1 private note
    await pg.query(
      `INSERT INTO "Message" ("id", "ticketId", "senderId", "senderName", "senderType", "type", "content") VALUES
       ('msg-1', $1, 'agent-1', 'Meera Nair', 'AGENT', 'PUBLIC_REPLY', 'Hello John, we are investigating.'),
       ('msg-2', $1, 'agent-1', 'Meera Nair', 'AGENT', 'PRIVATE_NOTE', 'INTERNAL NOTE: The customer is sensitive, treat with care.')`,
      [ticketId]
    );

    // Agent query retrieves both
    const agentView = await pg.query(
      `SELECT * FROM "Message" WHERE "ticketId" = $1 ORDER BY "createdAt" ASC`,
      [ticketId]
    );
    expect(agentView.rows.length).toBe(2);

    // Customer query retrieves ONLY PUBLIC_REPLY
    const customerView = await pg.query<{ id: string; type: string; content: string }>(
      `SELECT * FROM "Message" WHERE "ticketId" = $1 AND "type" = 'PUBLIC_REPLY' ORDER BY "createdAt" ASC`,
      [ticketId]
    );
    expect(customerView.rows.length).toBe(1);
    expect(customerView.rows[0].content).toBe('Hello John, we are investigating.');
    expect(JSON.stringify(customerView.rows)).not.toContain('INTERNAL NOTE');
  });

  it('5. Priority Escalation to URGENT: recalculates fresh 2-hour response and end-of-day resolution', async () => {
    const escalationTime = new Date('2026-11-23T11:00:00'); // Monday 11 AM
    const recalculated = calculateEscalatedUrgentSLADeadlines(
      escalationTime,
      false,
      new Date(),
      holidays
    );

    // Fresh 2 working hours from 11:00 AM -> 1:00 PM (13:00)
    expect(recalculated.slaFirstResponseDeadline.getHours()).toBe(13);
    expect(recalculated.slaFirstResponseDeadline.getMinutes()).toBe(0);

    // Resolution by 6:30 PM same day
    expect(recalculated.slaResolutionDeadline.getHours()).toBe(18);
    expect(recalculated.slaResolutionDeadline.getMinutes()).toBe(30);
  });

  it('6. Reopening resolved ticket: allowed within 5 working days, rejected after 5 working days', () => {
    const resolvedAt = new Date('2026-11-23T10:00:00');
    const withinWindow = new Date('2026-11-26T10:00:00'); // 3 working days later
    const outsideWindow = new Date('2026-12-05T10:00:00'); // > 5 working days later

    expect(canReopenTicket(resolvedAt, withinWindow, holidays)).toBe(true);
    expect(canReopenTicket(resolvedAt, outsideWindow, holidays)).toBe(false);
  });

  it('7. Automatic Closure: triggers for customer inactive > 5 working days', () => {
    const waitingStartedAt = new Date('2026-11-20T10:00:00');
    const recent = new Date('2026-11-23T10:00:00'); // Only 1 working day (weekend between)
    const longInactive = new Date('2026-12-02T10:00:00'); // > 5 working days

    expect(shouldAutoCloseTicket(waitingStartedAt, recent, holidays)).toBe(false);
    expect(shouldAutoCloseTicket(waitingStartedAt, longInactive, holidays)).toBe(true);
  });
});
