import { Injectable } from '@nestjs/common';
import { ApplicationStage } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

const INTERVIEW_STAGES: ApplicationStage[] = [
  ApplicationStage.ONLINE_ASSESSMENT,
  ApplicationStage.HR_SCREENING,
  ApplicationStage.TECHNICAL_INTERVIEW,
  ApplicationStage.HIRING_MANAGER,
  ApplicationStage.OFFER,
  ApplicationStage.ACCEPTED,
];

@Injectable()
export class ReportsService {
  constructor(private readonly prisma: PrismaService) {}

  async getDashboardSummary(userId: string) {
    const [applications, pendingTasks, upcomingTasks, recentActivities] = await Promise.all([
      this.prisma.application.findMany({
        where: { userId },
        select: {
          id: true,
          stage: true,
          applicationDate: true,
          firstResponseDate: true,
          companyName: true,
          roleTitle: true,
        },
      }),
      this.prisma.task.count({ where: { userId, completed: false } }),
      this.prisma.task.findMany({
        where: { userId, completed: false, dueDate: { not: null } },
        include: { application: { select: { id: true, companyName: true, roleTitle: true } } },
        orderBy: { dueDate: 'asc' },
        take: 5,
      }),
      this.prisma.activity.findMany({
        where: { userId },
        orderBy: { createdAt: 'desc' },
        take: 10,
      }),
    ]);

    const total = applications.length;
    const applied = applications.filter((a) => a.stage !== ApplicationStage.SAVED).length;
    const activeInterviewStages: ApplicationStage[] = [
      ApplicationStage.ONLINE_ASSESSMENT,
      ApplicationStage.HR_SCREENING,
      ApplicationStage.TECHNICAL_INTERVIEW,
      ApplicationStage.HIRING_MANAGER,
    ];
    const interviewsScheduled = applications.filter((a) =>
      activeInterviewStages.includes(a.stage),
    ).length;
    const offers = applications.filter(
      (a) => a.stage === ApplicationStage.OFFER || a.stage === ApplicationStage.ACCEPTED,
    ).length;
    const rejected = applications.filter((a) => a.stage === ApplicationStage.REJECTED).length;

    const stageDistribution = Object.values(ApplicationStage).map((stage) => ({
      stage,
      count: applications.filter((a) => a.stage === stage).length,
    }));

    const weeklyStats = this.buildWeeklySeries(applications, 8);

    return {
      kpis: {
        totalApplications: total,
        appliedApplications: applied,
        interviewsScheduled,
        offersReceived: offers,
        rejectedApplications: rejected,
        pendingTasks,
      },
      stageDistribution,
      weeklyStats,
      upcomingTasks,
      recentActivities,
    };
  }

  async getAnalyticsReport(userId: string) {
    const applications = await this.prisma.application.findMany({
      where: { userId },
      select: {
        id: true,
        stage: true,
        applicationDate: true,
        firstResponseDate: true,
        source: true,
      },
      orderBy: { applicationDate: 'asc' },
    });

    const total = applications.length;
    const appliedOrBeyond = applications.filter((a) => a.stage !== ApplicationStage.SAVED);
    const appliedCount = appliedOrBeyond.length;

    const interviewedCount = applications.filter((a) => INTERVIEW_STAGES.includes(a.stage)).length;
    const offerCount = applications.filter(
      (a) => a.stage === ApplicationStage.OFFER || a.stage === ApplicationStage.ACCEPTED,
    ).length;
    const rejectedCount = applications.filter((a) => a.stage === ApplicationStage.REJECTED).length;

    const interviewConversionRate =
      appliedCount > 0 ? Number(((interviewedCount / appliedCount) * 100).toFixed(1)) : 0;
    const offerRate =
      appliedCount > 0 ? Number(((offerCount / appliedCount) * 100).toFixed(1)) : 0;
    const rejectionRate =
      appliedCount > 0 ? Number(((rejectedCount / appliedCount) * 100).toFixed(1)) : 0;

    const responseDeltas = applications
      .filter((a) => a.firstResponseDate)
      .map(
        (a) =>
          (new Date(a.firstResponseDate!).getTime() - new Date(a.applicationDate).getTime()) /
          (1000 * 60 * 60 * 24),
      )
      .filter((days) => days >= 0);

    const averageResponseTimeDays =
      responseDeltas.length > 0
        ? Number(
            (responseDeltas.reduce((sum, d) => sum + d, 0) / responseDeltas.length).toFixed(1),
          )
        : 0;

    const stageDistribution = Object.values(ApplicationStage).map((stage) => ({
      stage,
      count: applications.filter((a) => a.stage === stage).length,
    }));

    const funnel = [
      { stage: 'Total Tracked', count: total },
      { stage: 'Applied', count: appliedCount },
      { stage: 'Screen / OA', count: interviewedCount },
      {
        stage: 'Technical / HM',
        count: applications.filter((a) =>
          (
            [
              ApplicationStage.TECHNICAL_INTERVIEW,
              ApplicationStage.HIRING_MANAGER,
              ApplicationStage.OFFER,
              ApplicationStage.ACCEPTED,
            ] as ApplicationStage[]
          ).includes(a.stage),
        ).length,
      },
      { stage: 'Offer / Accepted', count: offerCount },
    ];

    const weeklyApplications = this.buildWeeklySeries(applications, 12);
    const monthlyApplications = this.buildMonthlySeries(applications, 6);

    return {
      summary: {
        totalApplications: total,
        appliedCount,
        interviewConversionRate,
        offerRate,
        rejectionRate,
        averageResponseTimeDays,
      },
      funnel,
      stageDistribution,
      weeklyApplications,
      monthlyApplications,
    };
  }

  private buildWeeklySeries(
    applications: { applicationDate: Date }[],
    weeksBack: number,
  ) {
    const now = new Date();
    const buckets: { label: string; count: number; start: number; end: number }[] = [];

    for (let i = weeksBack - 1; i >= 0; i--) {
      const end = new Date(now.getTime() - i * 7 * 24 * 60 * 60 * 1000);
      const start = new Date(end.getTime() - 7 * 24 * 60 * 60 * 1000);
      const label = `${start.toLocaleString('en-US', { month: 'short' })} ${start.getDate()}`;
      buckets.push({ label, count: 0, start: start.getTime(), end: end.getTime() });
    }

    for (const app of applications) {
      const ts = new Date(app.applicationDate).getTime();
      const bucket = buckets.find((b) => ts >= b.start && ts <= b.end);
      if (bucket) bucket.count += 1;
    }

    return buckets.map(({ label, count }) => ({ label, count }));
  }

  private buildMonthlySeries(
    applications: { applicationDate: Date }[],
    monthsBack: number,
  ) {
    const now = new Date();
    const buckets: { label: string; year: number; month: number; count: number }[] = [];

    for (let i = monthsBack - 1; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      buckets.push({
        label: d.toLocaleString('en-US', { month: 'short', year: '2-digit' }),
        year: d.getFullYear(),
        month: d.getMonth(),
        count: 0,
      });
    }

    for (const app of applications) {
      const d = new Date(app.applicationDate);
      const bucket = buckets.find((b) => b.year === d.getFullYear() && b.month === d.getMonth());
      if (bucket) bucket.count += 1;
    }

    return buckets.map(({ label, count }) => ({ label, count }));
  }
}
