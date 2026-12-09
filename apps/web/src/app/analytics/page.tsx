
'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  BarChart3,
  Briefcase,
  Clock,
  RefreshCw,
  Target,
  TrendingUp,
  Trophy,
  XCircle,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  LineChart,
  Line,
  PieChart,
  Pie,
  Cell,
} from 'recharts';

import { AppShell } from '@/components/layout/app-shell';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/empty-state';
import { apiFetch } from '@/lib/api';

interface AnalyticsReport {
  summary: {
    totalApplications: number;
    appliedCount: number;
    interviewConversionRate: number;
    offerRate: number;
    rejectionRate: number;
    averageResponseTimeDays: number;
  };
  funnel: { stage: string; count: number }[];
  stageDistribution: { stage: string; count: number }[];
  weeklyApplications: { label: string; count: number }[];
  monthlyApplications: { label: string; count: number }[];
}

const STAGE_LABELS: Record<string, string> = {
  SAVED: 'Saved',
  APPLIED: 'Applied',
  ONLINE_ASSESSMENT: 'Online Assessment',
  HR_SCREENING: 'HR Screening',
  TECHNICAL_INTERVIEW: 'Technical Interview',
  HIRING_MANAGER: 'Hiring Manager',
  OFFER: 'Offer',
  REJECTED: 'Rejected',
  WITHDRAWN: 'Withdrawn',
  ACCEPTED: 'Accepted',
};

const STAGE_COLORS = [
  '#64748b',
  '#3b82f6',
  '#8b5cf6',
  '#06b6d4',
  '#0d9488',
  '#2563eb',
  '#16a34a',
  '#ef4444',
  '#f59e0b',
  '#15803d',
];

function MetricCard({
  title,
  value,
  subtitle,
  icon: Icon,
}: {
  title: string;
  value: string;
  subtitle: string;
  icon: React.ElementType;
}) {
  return (
    <Card>
      <CardContent className="p-5">
        <div className="flex items-center justify-between">
          <p className="text-sm font-medium text-gray-500">{title}</p>
          <div className="rounded-lg bg-blue-50 p-2 text-blue-600">
            <Icon size={20} />
          </div>
        </div>
        <p className="mt-3 text-3xl font-bold text-gray-900">{value}</p>
        <p className="mt-1 text-xs text-gray-500">{subtitle}</p>
      </CardContent>
    </Card>
  );
}

export default function AnalyticsPage() {
  const [report, setReport] = useState<AnalyticsReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadAnalytics = useCallback(async () => {
    setLoading(true);
    setError('');

    try {
      const data = await apiFetch<AnalyticsReport>('/reports/analytics');
      setReport(data);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to load analytics. Please try again.',
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAnalytics();
  }, [loadAnalytics]);

  if (loading) {
    return (
      <AppShell>
        <div className="space-y-6 p-6">
          <Skeleton />
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
            <Skeleton />
            <Skeleton />
            <Skeleton />
            <Skeleton />
          </div>
          <Skeleton />
        </div>
      </AppShell>
    );
  }

  if (error || !report) {
    return (
      <AppShell>
        <div className="p-6">
          <Card>
            <CardContent className="flex flex-col items-center gap-4 p-10 text-center">
              <Activity size={40} className="text-gray-400" />
              <h2 className="text-xl font-semibold">Analytics unavailable</h2>
              <p className="text-sm text-gray-500">
                {error || 'No analytics data is available.'}
              </p>
              <Button onClick={loadAnalytics}>
                <RefreshCw size={16} className="mr-2" />
                Try again
              </Button>
            </CardContent>
          </Card>
        </div>
      </AppShell>
    );
  }

  const { summary } = report;

  const stageData = report.stageDistribution.map((item) => ({
    ...item,
    label: STAGE_LABELS[item.stage] || item.stage,
  }));

  const hasApplications = summary.totalApplications > 0;

  return (
    <AppShell>
      <div className="space-y-6 p-4 md:p-6">

        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">
              Analytics
            </h1>
            <p className="mt-1 text-sm text-gray-500">
              Understand your job search performance and progress.
            </p>
          </div>

          <Button variant="outline" onClick={loadAnalytics}>
            <RefreshCw size={16} className="mr-2" />
            Refresh
          </Button>
        </div>

        {/* KPI Cards */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <MetricCard
            title="Total Applications"
            value={summary.totalApplications.toString()}
            subtitle="All tracked applications"
            icon={Briefcase}
          />

          <MetricCard
            title="Interview Conversion"
            value={`${summary.interviewConversionRate}%`}
            subtitle="Applications reaching interview stages"
            icon={Target}
          />

          <MetricCard
            title="Offer Rate"
            value={`${summary.offerRate}%`}
            subtitle="Applications resulting in offers"
            icon={Trophy}
          />

          <MetricCard
            title="Rejection Rate"
            value={`${summary.rejectionRate}%`}
            subtitle="Applications marked rejected"
            icon={XCircle}
          />
        </div>

        {/* Additional Metrics */}
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <Card>
            <CardContent className="flex items-center gap-4 p-5">
              <div className="rounded-xl bg-blue-50 p-3 text-blue-600">
                <Clock size={24} />
              </div>
              <div>
                <p className="text-sm text-gray-500">
                  Average Response Time
                </p>
                <p className="text-2xl font-bold text-gray-900">
                  {summary.averageResponseTimeDays} days
                </p>
                <p className="text-xs text-gray-500">
                  Based on recorded employer responses
                </p>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="flex items-center gap-4 p-5">
              <div className="rounded-xl bg-purple-50 p-3 text-purple-600">
                <TrendingUp size={24} />
              </div>
              <div>
                <p className="text-sm text-gray-500">
                  Applications Submitted
                </p>
                <p className="text-2xl font-bold text-gray-900">
                  {summary.appliedCount}
                </p>
                <p className="text-xs text-gray-500">
                  Excluding saved opportunities
                </p>
              </div>
            </CardContent>
          </Card>
        </div>

        {!hasApplications ? (
          <Card>
            <CardContent className="p-10 text-center">
              <BarChart3 className="mx-auto mb-3 text-gray-400" size={42} />
              <h2 className="text-lg font-semibold text-gray-900">
                No application data yet
              </h2>
              <p className="mt-2 text-sm text-gray-500">
                Add job applications to see your analytics and performance charts.
              </p>
            </CardContent>
          </Card>
        ) : (
          <>
            {/* Application Funnel */}
            <Card>
              <CardContent className="p-5">
                <h2 className="text-lg font-semibold text-gray-900">
                  Application Conversion Funnel
                </h2>
                <p className="mb-5 text-sm text-gray-500">
                  See how applications progress through your job search.
                </p>

                <div className="h-72 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={report.funnel}
                      layout="vertical"
                      margin={{ left: 15, right: 25 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" horizontal={false} />
                      <XAxis type="number" allowDecimals={false} />
                      <YAxis
                        type="category"
                        dataKey="stage"
                        width={115}
                        tick={{ fontSize: 12 }}
                      />
                      <Tooltip />
                      <Bar
                        dataKey="count"
                        fill="#3b82f6"
                        radius={[0, 6, 6, 0]}
                        barSize={25}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </CardContent>
            </Card>

            {/* Weekly and Monthly Trends */}
            <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
              <Card>
                <CardContent className="p-5">
                  <h2 className="text-lg font-semibold text-gray-900">
                    Weekly Applications
                  </h2>
                  <p className="mb-5 text-sm text-gray-500">
                    Application activity over the last 12 weeks.
                  </p>

                  <div className="h-64 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={report.weeklyApplications}>
                        <CartesianGrid strokeDasharray="3 3" />
                        <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                        <YAxis allowDecimals={false} />
                        <Tooltip />
                        <Line
                          type="monotone"
                          dataKey="count"
                          stroke="#3b82f6"
                          strokeWidth={3}
                          dot={{ r: 4 }}
                        />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardContent className="p-5">
                  <h2 className="text-lg font-semibold text-gray-900">
                    Monthly Applications
                  </h2>
                  <p className="mb-5 text-sm text-gray-500">
                    Application activity over the last 6 months.
                  </p>

                  <div className="h-64 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={report.monthlyApplications}>
                        <CartesianGrid strokeDasharray="3 3" />
                        <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                        <YAxis allowDecimals={false} />
                        <Tooltip />
                        <Line
                          type="monotone"
                          dataKey="count"
                          stroke="#8b5cf6"
                          strokeWidth={3}
                          dot={{ r: 4 }}
                        />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* Stage Distribution */}
            <Card>
              <CardContent className="p-5">
                <h2 className="text-lg font-semibold text-gray-900">
                  Application Stage Distribution
                </h2>
                <p className="mb-5 text-sm text-gray-500">
                  Breakdown of your applications by current status.
                </p>

                <div className="grid grid-cols-1 items-center gap-6 md:grid-cols-2">
                  <div className="h-72 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={stageData.filter((item) => item.count > 0)}
                          dataKey="count"
                          nameKey="label"
                          cx="50%"
                          cy="50%"
                          outerRadius={105}
                          innerRadius={55}
                          paddingAngle={3}
                        >
                          {stageData
                            .filter((item) => item.count > 0)
                            .map((item) => {
                              const index = stageData.findIndex(
                                (stage) => stage.stage === item.stage,
                              );

                              return (
                                <Cell
                                  key={item.stage}
                                  fill={STAGE_COLORS[index % STAGE_COLORS.length]}
                                />
                              );
                            })}
                        </Pie>
                        <Tooltip />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>

                  <div className="space-y-3">
                    {stageData
                      .filter((item) => item.count > 0)
                      .map((item) => {
                        const index = stageData.findIndex(
                          (stage) => stage.stage === item.stage,
                        );

                        return (
                          <div
                            key={item.stage}
                            className="flex items-center justify-between gap-3"
                          >
                            <div className="flex items-center gap-2">
                              <span
                                className="h-3 w-3 rounded-full"
                                style={{
                                  backgroundColor:
                                    STAGE_COLORS[index % STAGE_COLORS.length],
                                }}
                              />
                              <span className="text-sm text-gray-700">
                                {item.label}
                              </span>
                            </div>

                            <span className="text-sm font-semibold text-gray-900">
                              {item.count}
                            </span>
                          </div>
                        );
                      })}
                  </div>
                </div>
              </CardContent>
            </Card>
          </>
        )}

        <p className="text-center text-xs text-gray-400">
          Analytics are calculated from your tracked job applications.
        </p>
      </div>
    </AppShell>
  );
}
