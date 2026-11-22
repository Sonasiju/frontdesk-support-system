import { PrismaClient, Priority, TicketStatus, MessageType, SenderType, Role } from '@prisma/client';
import bcrypt from 'bcryptjs';
import { calculateInitialSLADeadlines, formatDateKey } from '../src/utils/slaCalculator';

const prisma = new PrismaClient();

const AGENTS = [
  { name: 'Meera Nair', email: 'meera@arvo.com', role: Role.ADMIN }, // Support Lead
  { name: 'Rahul Sharma', email: 'rahul@arvo.com', role: Role.AGENT },
  { name: 'Priya Patel', email: 'priya@arvo.com', role: Role.AGENT },
  { name: 'Ananya Verma', email: 'ananya@arvo.com', role: Role.AGENT },
  { name: 'Karthik Menon', email: 'karthik@arvo.com', role: Role.AGENT },
  { name: 'Deepak Joshi', email: 'deepak@arvo.com', role: Role.AGENT },
  { name: 'Sneha Rao', email: 'sneha@arvo.com', role: Role.AGENT },
  { name: 'Vikram Singh', email: 'vikram@arvo.com', role: Role.AGENT },
  { name: 'Rohit Kulkarni', email: 'rohit@arvo.com', role: Role.AGENT },
];

const SAMPLE_HOLIDAYS = [
  { name: 'New Year Day', date: new Date('2026-01-01T00:00:00Z') },
  { name: 'Republic Day', date: new Date('2026-01-26T00:00:00Z') },
  { name: 'May Day', date: new Date('2026-05-01T00:00:00Z') },
  { name: 'Independence Day', date: new Date('2026-08-15T00:00:00Z') },
  { name: 'Gandhi Jayanti', date: new Date('2026-10-02T00:00:00Z') },
  { name: 'Diwali Festival', date: new Date('2026-11-08T00:00:00Z') },
  { name: 'Christmas Day', date: new Date('2026-12-25T00:00:00Z') },
];

async function main() {
  console.log('🌱 Starting Frontdesk Database Seed...');

  // 1. Seed Holidays
  const holidaySet = new Set<string>();
  for (const h of SAMPLE_HOLIDAYS) {
    holidaySet.add(formatDateKey(h.date));
    await prisma.holiday.upsert({
      where: { date: h.date },
      update: {},
      create: { name: h.name, date: h.date },
    });
  }
  console.log(`✅ Seeded ${SAMPLE_HOLIDAYS.length} festival holidays.`);

  // 2. Seed 9 Support Agents
  const defaultPasswordHash = await bcrypt.hash('Password123!', 10);
  const createdAgents: any[] = [];

  for (const agent of AGENTS) {
    const user = await prisma.user.upsert({
      where: { email: agent.email },
      update: { name: agent.name, role: agent.role },
      create: {
        name: agent.name,
        email: agent.email,
        passwordHash: defaultPasswordHash,
        role: agent.role,
      },
    });
    createdAgents.push(user);
  }
  console.log(`✅ Seeded 9 support agents with password 'Password123!'.`);

  // 3. Clear existing tickets to ensure clean idempotent seed
  await prisma.message.deleteMany();
  await prisma.ticketActivity.deleteMany();
  await prisma.ticket.deleteMany();

  // 4. Seed 16 Realistic Tickets
  const sampleTicketsData = [
    {
      id: 'TICK-1001',
      customerName: 'Aarav Gupta',
      customerEmail: 'aarav.gupta@fintechcorp.io',
      subject: 'Critical: Payment gateway webhooks failing with 500 error',
      description: 'Our checkout process is completely halted. Customers cannot complete transactions and our orders database is not receiving fulfillment confirmations.',
      priority: Priority.URGENT,
      status: TicketStatus.IN_PROGRESS,
      assignedTo: createdAgents[0], // Meera
      createdOffsetHours: 1,
      hasFirstResponse: true,
    },
    {
      id: 'TICK-1002',
      customerName: 'Kavita Sundaram',
      customerEmail: 'kavita@cloudlogistics.net',
      subject: 'Server latency spiking on Europe cluster',
      description: 'API requests are timing out after 30 seconds on the Frankfurt region endpoints since 8 AM UTC.',
      priority: Priority.URGENT,
      status: TicketStatus.OPEN,
      assignedTo: null, // Unassigned for testing claim
      createdOffsetHours: 0.5,
      hasFirstResponse: false,
    },
    {
      id: 'TICK-1003',
      customerName: 'Marcus Vance',
      customerEmail: 'mvance@zenithretail.com',
      subject: 'SSO integration returning invalid SAML assertion',
      description: 'Our Okta identity provider gives error "Assertion consumer service mismatch". Need urgent configuration assistance.',
      priority: Priority.URGENT,
      status: TicketStatus.IN_PROGRESS,
      assignedTo: createdAgents[1], // Rahul
      createdOffsetHours: 4,
      hasFirstResponse: true,
    },
    {
      id: 'TICK-1004',
      customerName: 'Devon Miles',
      customerEmail: 'devon@apexhealth.org',
      subject: 'Need help updating customer invoice template fields',
      description: 'We need to display VAT registration numbers and custom currency codes on all PDF exports.',
      priority: Priority.MEDIUM,
      status: TicketStatus.OPEN,
      assignedTo: null, // Unassigned for testing claim
      createdOffsetHours: 3,
      hasFirstResponse: false,
    },
    {
      id: 'TICK-1005',
      customerName: 'Elena Rostova',
      customerEmail: 'elena@novasoft.io',
      subject: 'Waiting for HAR file to debug browser crash on analytics page',
      description: 'User reports dashboard freezes when date range exceeds 90 days. We requested HAR capture and console logs.',
      priority: Priority.MEDIUM,
      status: TicketStatus.WAITING_FOR_CUSTOMER,
      assignedTo: createdAgents[2], // Priya
      createdOffsetHours: 12,
      hasFirstResponse: true,
      waitingStartedOffsetHours: 10,
    },
    {
      id: 'TICK-1006',
      customerName: 'Tariq Al-Mansoor',
      customerEmail: 'tariq@arabiancargo.ae',
      subject: 'Webhook secret rotation procedure question',
      description: 'Does rotating our API signing keys invalidate in-flight payloads or is there a grace period?',
      priority: Priority.LOW,
      status: TicketStatus.IN_PROGRESS,
      assignedTo: createdAgents[3], // Ananya
      createdOffsetHours: 8,
      hasFirstResponse: true,
    },
    {
      id: 'TICK-1007',
      customerName: 'Chloe Bennett',
      customerEmail: 'cbennett@omnimarketing.com',
      subject: 'How to export monthly conversation metrics to BigQuery?',
      description: 'Looking for documentation or scheduled SFTP export options for agent performance stats.',
      priority: Priority.LOW,
      status: TicketStatus.OPEN,
      assignedTo: null, // Unassigned for testing claim
      createdOffsetHours: 18,
      hasFirstResponse: false,
    },
    {
      id: 'TICK-1008',
      customerName: 'Sunil Chawla',
      customerEmail: 'sunil@bharatpay.in',
      subject: 'Incorrect currency symbol displayed on Spanish locale',
      description: 'The app shows dollar sign instead of Euro symbol when regional preferences are set to es-ES.',
      priority: Priority.MEDIUM,
      status: TicketStatus.RESOLVED,
      assignedTo: createdAgents[4], // Karthik
      createdOffsetHours: 24,
      hasFirstResponse: true,
      resolvedOffsetHours: 4, // 4 hours ago, eligible for reopen
    },
    {
      id: 'TICK-1009',
      customerName: 'Grace Hopper Ltd',
      customerEmail: 'tech@hopperlabs.co',
      subject: 'Database connection pool exhausted during peak sales',
      description: 'Resolved by increasing max pool connections in RDS cluster settings to 150.',
      priority: Priority.URGENT,
      status: TicketStatus.RESOLVED,
      assignedTo: createdAgents[0], // Meera
      createdOffsetHours: 48,
      hasFirstResponse: true,
      resolvedOffsetHours: 20, // Eligible for reopen
    },
    {
      id: 'TICK-1010',
      customerName: 'Stale Customer Co',
      customerEmail: 'contact@staleinc.org',
      subject: 'Unanswered verification question from two weeks ago',
      description: 'Customer abandoned inquiry regarding legacy account migration.',
      priority: Priority.LOW,
      status: TicketStatus.CLOSED,
      assignedTo: createdAgents[5], // Deepak
      createdOffsetHours: 120,
      hasFirstResponse: true,
      closedOffsetHours: 24,
    },
    {
      id: 'TICK-1011',
      customerName: 'Nadia Thorne',
      customerEmail: 'nadia@synapseai.tech',
      subject: 'Rate limit error 429 received when batch indexing documents',
      description: 'We are receiving HTTP 429 when processing more than 500 documents per minute.',
      priority: Priority.MEDIUM,
      status: TicketStatus.OPEN,
      assignedTo: createdAgents[6], // Sneha
      createdOffsetHours: 2,
      hasFirstResponse: false,
    },
    {
      id: 'TICK-1012',
      customerName: 'Li Wei',
      customerEmail: 'liwei@orientlogistics.cn',
      subject: 'Bulk CSV user upload failing on non-ASCII characters in names',
      description: 'UTF-8 encoded names with accents result in unparseable header error.',
      priority: Priority.MEDIUM,
      status: TicketStatus.IN_PROGRESS,
      assignedTo: createdAgents[7], // Vikram
      createdOffsetHours: 6,
      hasFirstResponse: true,
    },
    {
      id: 'TICK-1013',
      customerName: 'Sara Connor',
      customerEmail: 'sara@cyberdyne.org',
      subject: 'Urgent: Security vulnerability report regarding CORS header',
      description: 'Wildcard Access-Control-Allow-Origin header observed on staging environment API.',
      priority: Priority.URGENT,
      status: TicketStatus.OPEN,
      assignedTo: null, // Unassigned for testing claim
      createdOffsetHours: 1.5,
      hasFirstResponse: false,
    },
    {
      id: 'TICK-1014',
      customerName: 'Rajesh Nair',
      customerEmail: 'rajesh@keralatech.in',
      subject: 'Feature request: Dark mode toggle for mobile web app',
      description: 'Our night-shift operators requested support for OLED dark theme.',
      priority: Priority.LOW,
      status: TicketStatus.OPEN,
      assignedTo: null, // Unassigned
      createdOffsetHours: 14,
      hasFirstResponse: false,
    },
    {
      id: 'TICK-1015',
      customerName: 'Zoe Deschanel',
      customerEmail: 'zoe@indiecraft.co',
      subject: 'Order confirmation emails delayed by 45 minutes',
      description: 'Transactional mail queue backlog in SendGrid integration.',
      priority: Priority.MEDIUM,
      status: TicketStatus.WAITING_FOR_CUSTOMER,
      assignedTo: createdAgents[8], // Rohit
      createdOffsetHours: 16,
      hasFirstResponse: true,
      waitingStartedOffsetHours: 12,
    },
    {
      id: 'TICK-1016',
      customerName: 'Old Solved Problem',
      customerEmail: 'archive@pastsolutions.com',
      subject: 'Ancient configuration error resolved months ago',
      description: 'Ticket resolved over 15 working days ago. Testing reopen boundary rejection.',
      priority: Priority.LOW,
      status: TicketStatus.RESOLVED,
      assignedTo: createdAgents[1], // Rahul
      createdOffsetHours: 200,
      hasFirstResponse: true,
      resolvedOffsetHours: 150, // Far beyond 5 working days -> cannot reopen!
    },
  ];

  const now = new Date();

  for (const item of sampleTicketsData) {
    const createdAt = new Date(now.getTime() - item.createdOffsetHours * 3600 * 1000);
    const { slaFirstResponseDeadline, slaResolutionDeadline } = calculateInitialSLADeadlines(
      item.priority,
      createdAt,
      holidaySet
    );

    const firstResponseAt = item.hasFirstResponse
      ? new Date(createdAt.getTime() + 45 * 60 * 1000)
      : null;

    const resolvedAt = item.resolvedOffsetHours
      ? new Date(now.getTime() - item.resolvedOffsetHours * 3600 * 1000)
      : null;

    const closedAt = item.closedOffsetHours
      ? new Date(now.getTime() - item.closedOffsetHours * 3600 * 1000)
      : null;

    const waitingStartedAt = item.waitingStartedOffsetHours
      ? new Date(now.getTime() - item.waitingStartedOffsetHours * 3600 * 1000)
      : null;

    const ticket = await prisma.ticket.create({
      data: {
        id: item.id,
        customerName: item.customerName,
        customerEmail: item.customerEmail,
        subject: item.subject,
        description: item.description,
        priority: item.priority,
        status: item.status,
        assignedToId: item.assignedTo ? item.assignedTo.id : null,
        slaFirstResponseDeadline,
        slaResolutionDeadline,
        firstResponseAt,
        resolvedAt,
        closedAt,
        waitingStartedAt,
        createdAt,
        updatedAt: createdAt,
      },
    });

    // Seed activity for ticket creation
    await prisma.ticketActivity.create({
      data: {
        ticketId: ticket.id,
        actorName: item.customerName,
        action: 'TICKET_CREATED',
        details: `Ticket created with ${item.priority} priority.`,
        createdAt,
      },
    });

    // If assigned, seed assignment activity
    if (item.assignedTo) {
      await prisma.ticketActivity.create({
        data: {
          ticketId: ticket.id,
          actorId: item.assignedTo.id,
          actorName: item.assignedTo.name,
          action: 'TICKET_ASSIGNED',
          details: `Ticket assigned to ${item.assignedTo.name}.`,
          createdAt: new Date(createdAt.getTime() + 10 * 60 * 1000),
        },
      });
    }

    // Seed sample conversation thread for tickets with first response
    if (item.hasFirstResponse && item.assignedTo) {
      // 1. PUBLIC_REPLY from agent
      await prisma.message.create({
        data: {
          ticketId: ticket.id,
          senderId: item.assignedTo.id,
          senderName: item.assignedTo.name,
          senderType: SenderType.AGENT,
          type: MessageType.PUBLIC_REPLY,
          content: `Hello ${item.customerName}, thank you for reaching out to Arvo Support. We are investigating this issue and will update you shortly.`,
          createdAt: firstResponseAt!,
        },
      });

      await prisma.ticketActivity.create({
        data: {
          ticketId: ticket.id,
          actorId: item.assignedTo.id,
          actorName: item.assignedTo.name,
          action: 'PUBLIC_REPLY_SENT',
          details: `Public reply sent to customer.`,
          createdAt: firstResponseAt!,
        },
      });

      // 2. CRITICAL: PRIVATE_NOTE (visible to team only!)
      await prisma.message.create({
        data: {
          ticketId: ticket.id,
          senderId: item.assignedTo.id,
          senderName: item.assignedTo.name,
          senderType: SenderType.AGENT,
          type: MessageType.PRIVATE_NOTE,
          content: `[INTERNAL TEAM NOTE]: Checked Sentry error logs. Error rate is 14%. Need backend dev team to review gateway timeout config.`,
          createdAt: new Date(firstResponseAt!.getTime() + 5 * 60 * 1000),
        },
      });

      await prisma.ticketActivity.create({
        data: {
          ticketId: ticket.id,
          actorId: item.assignedTo.id,
          actorName: item.assignedTo.name,
          action: 'PRIVATE_NOTE_ADDED',
          details: `Internal private note added for team review.`,
          createdAt: new Date(firstResponseAt!.getTime() + 5 * 60 * 1000),
        },
      });
    }

    // If waiting on customer, seed activity
    if (waitingStartedAt) {
      await prisma.ticketActivity.create({
        data: {
          ticketId: ticket.id,
          actorId: item.assignedTo?.id,
          actorName: item.assignedTo?.name || 'Support Agent',
          action: 'WAITING_CUSTOMER_STARTED',
          details: `Waiting for customer diagnostic logs. SLA clock paused.`,
          createdAt: waitingStartedAt,
        },
      });
    }

    // If resolved, seed activity
    if (resolvedAt) {
      await prisma.ticketActivity.create({
        data: {
          ticketId: ticket.id,
          actorId: item.assignedTo?.id,
          actorName: item.assignedTo?.name || 'Support Agent',
          action: 'TICKET_RESOLVED',
          details: `Issue resolved and verified with customer.`,
          createdAt: resolvedAt,
        },
      });
    }
  }

  console.log(`✅ Seeded ${sampleTicketsData.length} realistic tickets across all priority and status levels with public replies, private notes, and audit activities.`);
  console.log('🎉 Database seeding complete!');
}

main()
  .catch((e) => {
    console.error('❌ Seeding error:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
