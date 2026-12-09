import { PrismaClient, ApplicationStage, TaskPriority, NoteType } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
const prisma = new PrismaClient();

async function main() {
  const email = 'demo@jobtracker.dev';
  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    console.log('Seed user already exists, skipping.');
    return;
  }

  const passwordHash = await bcrypt.hash('DemoPass123!', 12);
  const user = await prisma.user.create({
    data: {
      email,
      passwordHash,
      fullName: 'Alex Rivera',
      headline: 'Full-Stack Software Engineer',
      targetRole: 'Senior Software Engineer',
    },
  });

  const companies = await Promise.all([
    prisma.company.create({
      data: {
        userId: user.id,
        name: 'Stripe',
        website: 'https://stripe.com',
        location: 'San Francisco, CA (Hybrid)',
        industry: 'Fintech',
        notes: 'Strong engineering culture, focuses on API design and reliability.',
      },
    }),
    prisma.company.create({
      data: {
        userId: user.id,
        name: 'Linear',
        website: 'https://linear.app',
        location: 'Remote',
        industry: 'Developer Tools',
        notes: 'Product-minded engineering team, high bar for UI craft.',
      },
    }),
    prisma.company.create({
      data: {
        userId: user.id,
        name: 'Vercel',
        website: 'https://vercel.com',
        location: 'Remote',
        industry: 'Cloud Infrastructure',
        notes: 'Next.js creators, fast-paced frontend & edge runtime focus.',
      },
    }),
    prisma.company.create({
      data: {
        userId: user.id,
        name: 'Datadog',
        website: 'https://datadoghq.com',
        location: 'New York, NY',
        industry: 'Observability',
        notes: 'Distributed systems and telemetry at massive scale.',
      },
    }),
  ]);

  await prisma.contact.createMany({
    data: [
      {
        userId: user.id,
        companyId: companies[0].id,
        name: 'Maya Chen',
        email: 'maya.chen@stripe.example',
        phone: '+1-415-555-0142',
        designation: 'Technical Recruiter',
        notes: 'Initial screening went well; prefers concise follow-ups.',
      },
      {
        userId: user.id,
        companyId: companies[1].id,
        name: 'Liam Vance',
        email: 'liam@linear.example',
        designation: 'Engineering Manager',
        notes: 'Met at React Summit; suggested applying for Product Engineer.',
      },
    ],
  });

  const now = new Date();
  const daysAgo = (d: number) => new Date(now.getTime() - d * 24 * 60 * 60 * 1000);
  const daysFromNow = (d: number) => new Date(now.getTime() + d * 24 * 60 * 60 * 1000);

  const app1 = await prisma.application.create({
    data: {
      userId: user.id,
      companyId: companies[0].id,
      companyName: 'Stripe',
      roleTitle: 'Full-Stack Software Engineer',
      location: 'San Francisco, CA',
      jobUrl: 'https://stripe.com/jobs/listing/fullstack-engineer',
      source: 'LinkedIn',
      salaryInfo: '$175,000 - $210,000',
      jobDescription:
        'Build resilient payment workflows using TypeScript, React, Node.js, PostgreSQL, and Redis.',
      applicationDate: daysAgo(18),
      firstResponseDate: daysAgo(13),
      stage: ApplicationStage.TECHNICAL_INTERVIEW,
      statusNotes: 'Passed HR screen; system design + coding round scheduled.',
      extractedSkills: ['TypeScript', 'React', 'Node.js', 'PostgreSQL', 'Redis'],
      matchScore: 86,
    },
  });

  const app2 = await prisma.application.create({
    data: {
      userId: user.id,
      companyId: companies[1].id,
      companyName: 'Linear',
      roleTitle: 'Product Engineer',
      location: 'Remote',
      jobUrl: 'https://linear.app/careers',
      source: 'Referral',
      salaryInfo: '$165,000 - $195,000',
      jobDescription:
        'Craft fast, keyboard-first web interfaces with React, TypeScript, GraphQL, and PostgreSQL.',
      applicationDate: daysAgo(10),
      firstResponseDate: daysAgo(7),
      stage: ApplicationStage.HR_SCREENING,
      statusNotes: 'Recruiter intro call scheduled for this week.',
      extractedSkills: ['React', 'TypeScript', 'PostgreSQL', 'CSS'],
      matchScore: 91,
    },
  });

  await prisma.application.create({
    data: {
      userId: user.id,
      companyId: companies[2].id,
      companyName: 'Vercel',
      roleTitle: 'Senior Frontend Engineer',
      location: 'Remote',
      jobUrl: 'https://vercel.com/careers',
      source: 'Company Website',
      salaryInfo: '$180,000 - $220,000',
      jobDescription: 'Work on Next.js App Router developer experience and cloud dashboard.',
      applicationDate: daysAgo(5),
      stage: ApplicationStage.APPLIED,
      extractedSkills: ['Next.js', 'React', 'TypeScript', 'Tailwind CSS'],
      matchScore: 88,
    },
  });

  await prisma.application.create({
    data: {
      userId: user.id,
      companyId: companies[3].id,
      companyName: 'Datadog',
      roleTitle: 'Backend Engineer - Distributed Systems',
      location: 'New York, NY',
      source: 'Indeed',
      salaryInfo: '$160,000 - $190,000',
      applicationDate: daysAgo(25),
      firstResponseDate: daysAgo(20),
      stage: ApplicationStage.OFFER,
      statusNotes: 'Received verbal offer; reviewing compensation package.',
      extractedSkills: ['Go', 'Docker', 'Kubernetes', 'PostgreSQL', 'Redis'],
      matchScore: 79,
    },
  });

  await prisma.task.createMany({
    data: [
      {
        userId: user.id,
        applicationId: app1.id,
        title: 'Prepare Stripe System Design round',
        description: 'Review idempotency keys, webhook retries, and ledger schema design.',
        dueDate: daysFromNow(2),
        priority: TaskPriority.HIGH,
      },
      {
        userId: user.id,
        applicationId: app2.id,
        title: 'Send portfolio walkthrough to Liam',
        description: 'Share recent Next.js and NestJS architecture case studies.',
        dueDate: daysFromNow(1),
        priority: TaskPriority.URGENT,
      },
      {
        userId: user.id,
        applicationId: app1.id,
        title: 'Submit availability for technical panel',
        dueDate: daysAgo(1),
        priority: TaskPriority.MEDIUM,
        completed: true,
        completedAt: daysAgo(2),
      },
    ],
  });

  await prisma.note.createMany({
    data: [
      {
        userId: user.id,
        applicationId: app1.id,
        type: NoteType.RECRUITER_CONVERSATION,
        title: 'Initial Recruiter Call with Maya',
        content: 'Discussed team structure, 45-min coding + 45-min architecture interview format.',
      },
      {
        userId: user.id,
        applicationId: app2.id,
        type: NoteType.GENERAL,
        title: 'Product Research Notes',
        content: 'Study Linear sync engine blog post before speaking with the team.',
      },
    ],
  });

  await prisma.activity.createMany({
    data: [
      {
        userId: user.id,
        applicationId: app1.id,
        action: 'STAGE_CHANGED',
        description: 'Moved Stripe - Full-Stack Software Engineer to Technical Interview',
      },
      {
        userId: user.id,
        applicationId: app2.id,
        action: 'APPLICATION_CREATED',
        description: 'Added application for Linear - Product Engineer',
      },
    ],
  });

  console.log('Seed data created successfully for demo@jobtracker.dev / DemoPass123!');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
