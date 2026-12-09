'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Briefcase,
  CheckCircle2,
  Clock,
  Send,
  Trophy,
  XCircle,
  Calendar,
  Activity as ActivityIcon,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  AreaChart,
  Area,
  CartesianGrid,
} from 'recharts';
import { AppShell } from '@/components/layout/app-shell';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/empty-state';
import { apiFetch } from '@/lib/api';
import { formatDate, getStageMeta } from '@/lib/utils';
import { ActivityItem, ApplicationStage, Task } from '@/types';

interface DashboardData {
  kpis: {
    totalApplications: number;
    appliedApplications: number;
    interviewsScheduled: number;
    offersReceived: number;
    rejectedApplications: number;
    pendingTasks: number;
  };
  stageDistribution: { stage: ApplicationStage; count: number }[];
  weeklyStats: { label: string; count: number }[];
  upcomingTasks: Task[];
  recentActivities: ActivityItem[];
}

export default function DashboardPage() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiFetch<DashboardData>('/reports/dashboard')
      .then(setData)
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const kpiCards = data
    ? [
        { label: 'Total Applications', value: data.kpis.totalApplications, icon: Briefcase, color: 'text-blue-600' },
        { label: 'Applied', value: data.kpis.appliedApplications, icon: Send, color: 'text-indigo-600' },
        { label: 'Interviews Active', value: data.kpis.interviewsScheduled, icon: Calendar, color: 'text-amber-600' },
        { label: 'Offers Received', value: data.kpis.offersReceived, icon: Trophy, color: 'text-emerald-600' },
        { label: 'Rejected', value: data.kpis.rejectedApplications, icon: XCircle, color: 'text-rose-600' },
        { label: 'Pending Tasks', value: data.kpis.pendingTasks, icon: Clock, color: 'text-violet-600' },
      ]
    : [];

  return (
    <AppShell>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Dashboard</h1>
          <p className="text-sm text-muted-foreground">
            Real-time overview of your job applications, interviews, and upcoming deadlines.
          </p>
        </div>

        {/* KPI Grid */}
        {loading ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
            {Array.from({ length: 6 }).map((_, i) => (
              <Skeleton key={i} className="h-28 w-full rounded-xl" />
            ))}
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
            {kpiCards.map((item) => {
              const Icon = item.icon;
              return (
                <Card key={item.label}>
                  <CardContent className="p-5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-medium text-muted-foreground">{item.label}</span>
                      <Icon className={`h-4 w-4 ${item.color}`} />
                    </div>
                    <p className="mt-3 text-2xl font-bold">{item.value}</p>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}

        {/* Charts */}
        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Application Progress by Stage</CardTitle>
              <CardDescription>Current distribution across your pipeline</CardDescription>
            </CardHeader>
            <CardContent className="h-72">
              {loading ? (
                <Skeleton className="h-full w-full" />
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={(data?.stageDistribution || [])
                      .filter((s) => s.count > 0)
                      .map((s) => ({
                        name: getStageMeta(s.stage).label,
                        count: s.count,
                      }))}
                  >
                    <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                    <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Bar dataKey="count" fill="hsl(var(--primary))" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Weekly Application Velocity</CardTitle>
              <CardDescription>Applications submitted over the last 8 weeks</CardDescription>
            </CardHeader>
            <CardContent className="h-72">
              {loading ? (
                <Skeleton className="h-full w-full" />
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={data?.weeklyStats || []}>
                    <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                    <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Area
                      type="monotone"
                      dataKey="count"
                      stroke="hsl(var(--primary))"
                      fill="hsl(var(--primary))"
                      fillOpacity={0.18}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Upcoming Tasks & Recent Activity */}
        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle className="text-base">Upcoming Deadlines</CardTitle>
                <CardDescription>Next tasks requiring your attention</CardDescription>
              </div>
              <Link href="/tasks" className="text-xs font-medium text-primary hover:underline">
                View all
              </Link>
            </CardHeader>
            <CardContent>
              {loading ? (
                <Skeleton className="h-40 w-full" />
              ) : data?.upcomingTasks.length === 0 ? (
                <p className="py-8 text-center text-sm text-muted-foreground">
                  No upcoming task deadlines.
                </p>
              ) : (
                <div className="space-y-3">
                  {data?.upcomingTasks.map((task) => (
                    <div
                      key={task.id}
                      className="flex items-center justify-between rounded-lg border p-3"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium">{task.title}</p>
                        <p className="text-xs text-muted-foreground">
                          {task.application
                            ? `${task.application.companyName} · ${task.application.roleTitle}`
                            : 'General task'}
                        </p>
                      </div>
                      <Badge variant="secondary">{formatDate(task.dueDate)}</Badge>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Recent Activity</CardTitle>
              <CardDescription>Latest updates across your applications</CardDescription>
            </CardHeader>
            <CardContent>
              {loading ? (
                <Skeleton className="h-40 w-full" />
              ) : data?.recentActivities.length === 0 ? (
                <p className="py-8 text-center text-sm text-muted-foreground">
                  No recent activity recorded yet.
                </p>
              ) : (
                <div className="space-y-3">
                  {data?.recentActivities.map((act) => (
                    <div key={act.id} className="flex items-start gap-3 text-sm">
                      <div className="mt-0.5 rounded-full bg-primary/10 p-1.5 text-primary">
                        {act.action.includes('TASK') ? (
                          <CheckCircle2 className="h-3.5 w-3.5" />
                        ) : (
                          <ActivityIcon className="h-3.5 w-3.5" />
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm">{act.description}</p>
                        <p className="text-xs text-muted-foreground">{formatDate(act.createdAt)}</p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </AppShell>
  );
}
