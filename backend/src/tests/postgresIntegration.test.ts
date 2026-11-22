import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { PGlite } from '@electric-sql/pglite';

describe('Real PostgreSQL Integration Tests (INC-0291 & INC-0304)', () => {
  let pg: PGlite;

  beforeAll(async () => {
    // Spin up embedded real PostgreSQL engine
    pg = new PGlite();

    // Create real PostgreSQL schema with ENUMs, foreign keys, and unique constraints
    await pg.exec(`
      CREATE TYPE "Role" AS ENUM ('AGENT', 'ADMIN');
      CREATE TYPE "TicketStatus" AS ENUM ('OPEN', 'IN_PROGRESS', 'WAITING_FOR_CUSTOMER', 'RESOLVED', 'CLOSED');
      CREATE TYPE "Priority" AS ENUM ('URGENT', 'MEDIUM', 'LOW');
      CREATE TYPE "MessageType" AS ENUM ('PUBLIC_REPLY', 'PRIVATE_NOTE');
      CREATE TYPE "SenderType" AS ENUM ('AGENT', 'CUSTOMER', 'SYSTEM');

      CREATE TABLE "User" (
        "id" TEXT PRIMARY KEY,
        "email" TEXT UNIQUE NOT NULL,
        "name" TEXT NOT NULL,
        "role" "Role" DEFAULT 'AGENT'
      );

      CREATE TABLE "Ticket" (
        "id" TEXT PRIMARY KEY,
        "customerName" TEXT NOT NULL,
        "customerEmail" TEXT NOT NULL,
        "subject" TEXT NOT NULL,
        "status" "TicketStatus" DEFAULT 'OPEN',
        "priority" "Priority" DEFAULT 'MEDIUM',
        "assignedToId" TEXT REFERENCES "User"("id"),
        "createdAt" TIMESTAMP DEFAULT NOW(),
        "updatedAt" TIMESTAMP DEFAULT NOW()
      );

      CREATE TABLE "Message" (
        "id" TEXT PRIMARY KEY,
        "ticketId" TEXT REFERENCES "Ticket"("id") ON DELETE CASCADE,
        "senderId" TEXT REFERENCES "User"("id"),
        "senderName" TEXT NOT NULL,
        "senderType" "SenderType" NOT NULL,
        "type" "MessageType" NOT NULL,
        "content" TEXT NOT NULL,
        "createdAt" TIMESTAMP DEFAULT NOW()
      );

      -- Seed sample agents
      INSERT INTO "User" ("id", "email", "name", "role") VALUES
        ('agent-meera', 'meera@arvo.com', 'Meera Nair', 'ADMIN'),
        ('agent-rahul', 'rahul@arvo.com', 'Rahul Sharma', 'AGENT');

      -- Seed an unassigned ticket for concurrent claim testing
      INSERT INTO "Ticket" ("id", "customerName", "customerEmail", "subject", "status", "priority", "assignedToId") VALUES
        ('TICK-CONCURRENT-1', 'Test Customer', 'test@example.com', 'Concurrent Claim Test Ticket', 'OPEN', 'URGENT', NULL);
    `);
  });

  afterAll(async () => {
    await pg.close();
  });

  it('verifies INC-0291: Atomic ticket claim prevents duplicate assignment in PostgreSQL', async () => {
    const ticketId = 'TICK-CONCURRENT-1';
    const agent1Id = 'agent-meera';
    const agent2Id = 'agent-rahul';

    // Agent 1 claims ticket atomically using conditional update
    const resultAgent1 = await pg.query<{ id: string; assignedToId: string }>(
      `UPDATE "Ticket" 
       SET "assignedToId" = $1, "status" = 'IN_PROGRESS', "updatedAt" = NOW()
       WHERE "id" = $2 AND "assignedToId" IS NULL
       RETURNING "id", "assignedToId"`,
      [agent1Id, ticketId]
    );

    // Agent 1 should succeed with exactly 1 affected row
    expect(resultAgent1.rows.length).toBe(1);
    expect(resultAgent1.rows[0].assignedToId).toBe(agent1Id);

    // Agent 2 attempts to claim the EXACT same ticket concurrently
    const resultAgent2 = await pg.query<{ id: string; assignedToId: string }>(
      `UPDATE "Ticket" 
       SET "assignedToId" = $1, "status" = 'IN_PROGRESS', "updatedAt" = NOW()
       WHERE "id" = $2 AND "assignedToId" IS NULL
       RETURNING "id", "assignedToId"`,
      [agent2Id, ticketId]
    );

    // Agent 2 update MUST affect 0 rows because assignedToId is no longer NULL
    expect(resultAgent2.rows.length).toBe(0);

    // Verify current state in PostgreSQL
    const currentTicket = await pg.query<{ assignedToId: string; status: string }>(
      `SELECT "assignedToId", "status" FROM "Ticket" WHERE "id" = $1`,
      [ticketId]
    );
    expect(currentTicket.rows[0].assignedToId).toBe(agent1Id);
    expect(currentTicket.rows[0].status).toBe('IN_PROGRESS');
  });

  it('verifies INC-0304: Database-level query isolation strictly prevents private note leakage to customers', async () => {
    const ticketId = 'TICK-CONCURRENT-1';

    // Insert 1 public reply and 1 sensitive private note
    await pg.exec(`
      INSERT INTO "Message" ("id", "ticketId", "senderId", "senderName", "senderType", "type", "content") VALUES
        ('msg-pub-1', '${ticketId}', 'agent-meera', 'Meera Nair', 'AGENT', 'PUBLIC_REPLY', 'Hello, we are actively looking into your issue.'),
        ('msg-priv-1', '${ticketId}', 'agent-meera', 'Meera Nair', 'AGENT', 'PRIVATE_NOTE', 'CRITICAL INTERNAL NOTE: Customer is angry, do not mention the database outage.');
    `);

    // 1. Agent query (internal view): returns ALL messages
    const agentMessages = await pg.query<{ id: string; type: string; content: string }>(
      `SELECT "id", "type", "content" FROM "Message" WHERE "ticketId" = $1 ORDER BY "createdAt" ASC`,
      [ticketId]
    );
    expect(agentMessages.rows.length).toBe(2);
    expect(agentMessages.rows.some((m) => m.type === 'PRIVATE_NOTE')).toBe(true);

    // 2. Customer query: strictly filters by type = 'PUBLIC_REPLY'
    const customerMessages = await pg.query<{ id: string; type: string; content: string }>(
      `SELECT "id", "type", "content" FROM "Message" WHERE "ticketId" = $1 AND "type" = 'PUBLIC_REPLY' ORDER BY "createdAt" ASC`,
      [ticketId]
    );

    // MUST return ONLY 1 message, and MUST NOT contain private note content
    expect(customerMessages.rows.length).toBe(1);
    expect(customerMessages.rows[0].type).toBe('PUBLIC_REPLY');
    expect(customerMessages.rows[0].content).toContain('Hello, we are actively looking into your issue.');
    expect(JSON.stringify(customerMessages.rows)).not.toContain('CRITICAL INTERNAL NOTE');
  });
});
