
'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Briefcase,
  CalendarDays,
  ExternalLink,
  MapPin,
  RefreshCw,
  Search,
} from 'lucide-react';
import { toast } from 'sonner';

import { AppShell } from '@/components/layout/app-shell';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { EmptyState, Skeleton } from '@/components/ui/empty-state';
import { apiFetch } from '@/lib/api';
import {
  APPLICATION_STAGES,
  formatDate,
  getStageMeta,
} from '@/lib/utils';
import { Application, ApplicationStage } from '@/types';

export default function PipelinePage() {
  const [applications, setApplications] = useState<Application[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const loadApplications = useCallback(async () => {
    setLoading(true);

    try {
      const result = await apiFetch<{ items: Application[] }>(
        '/applications?sortBy=updatedAt',
      );

      setApplications(result.items || []);
    } catch (error) {
      toast.error((error as Error).message || 'Unable to load applications');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadApplications();
  }, [loadApplications]);

  const filteredApplications = useMemo(() => {
    const query = search.trim().toLowerCase();

    if (!query) return applications;

    return applications.filter((application) =>
      [
        application.companyName,
        application.roleTitle,
        application.location || '',
        application.statusNotes || '',
      ].some((value) => value.toLowerCase().includes(query)),
    );
  }, [applications, search]);

  const handleStageChange = async (
    application: Application,
    nextStage: ApplicationStage,
  ) => {
    if (application.stage === nextStage) return;

    setUpdatingId(application.id);

    try {
      await apiFetch(`/applications/${application.id}/stage`, {
        method: 'PATCH',
        body: JSON.stringify({ stage: nextStage }),
      });

      setApplications((current) =>
        current.map((item) =>
          item.id === application.id
            ? { ...item, stage: nextStage }
            : item,
        ),
      );

      toast.success(`Moved to ${getStageMeta(nextStage).label}`);
    } catch (error) {
      toast.error((error as Error).message || 'Unable to update stage');
    } finally {
      setUpdatingId(null);
    }
  };

  const totalApplications = applications.length;

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">
              Kanban Pipeline
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Track every application as it moves through your job search.
            </p>
            <p className="mt-2 text-sm text-muted-foreground">
              {totalApplications} total applications
            </p>
          </div>

          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={loadApplications}
              disabled={loading}
            >
              <RefreshCw className="mr-2 h-4 w-4" />
              Refresh
            </Button>

            <Link href="/applications?new=true">
              <Button size="sm">
                + Add Application
              </Button>
            </Link>
          </div>
        </div>

        <Card className="p-4">
          <div className="relative max-w-md">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search company, role, location..."
              className="pl-9"
            />
          </div>
        </Card>

        {loading ? (
          <div className="flex gap-4 overflow-x-auto pb-4">
            {APPLICATION_STAGES.map((stage) => (
              <div key={stage.value} className="w-72 shrink-0 space-y-3">
                <Skeleton className="h-12 w-full" />
                <Skeleton className="h-36 w-full" />
                <Skeleton className="h-36 w-full" />
              </div>
            ))}
          </div>
        ) : applications.length === 0 ? (
          <EmptyState
            icon={Briefcase}
            title="Your pipeline is empty"
            description="Add an application to start tracking your job search."
            action={
              <Link href="/applications?new=true">
                <Button>+ Add Application</Button>
              </Link>
            }
          />
        ) : (
          <div className="flex items-start gap-4 overflow-x-auto pb-5">
            {APPLICATION_STAGES.map((stage) => {
              const stageApplications = filteredApplications.filter(
                (application) => application.stage === stage.value,
              );

              return (
                <section
                  key={stage.value}
                  className="w-[290px] shrink-0 rounded-xl border bg-muted/20"
                >
                  <div className="sticky top-0 flex items-center justify-between gap-2 rounded-t-xl border-b bg-card p-3">
                    <div className="flex min-w-0 items-center gap-2">
                      <span
                        className={`h-2.5 w-2.5 shrink-0 rounded-full ${stage.color.split(' ')[0]}`}
                      />
                      <h2 className="truncate text-sm font-semibold">
                        {stage.label}
                      </h2>
                    </div>

                    <Badge variant="secondary">
                      {stageApplications.length}
                    </Badge>
                  </div>

                  <div className="min-h-40 space-y-3 p-3">
                    {stageApplications.length === 0 ? (
                      <div className="rounded-lg border border-dashed p-5 text-center text-xs text-muted-foreground">
                        No applications in this stage
                      </div>
                    ) : (
                      stageApplications.map((application) => (
                        <Card
                          key={application.id}
                          className="space-y-3 p-3 shadow-sm"
                        >
                          <div className="space-y-1">
                            <h3 className="text-sm font-semibold leading-snug">
                              {application.roleTitle}
                            </h3>

                            <p className="text-sm text-muted-foreground">
                              {application.companyName}
                            </p>
                          </div>

                          {application.location && (
                            <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                              <MapPin className="h-3.5 w-3.5" />
                              <span className="truncate">
                                {application.location}
                              </span>
                            </div>
                          )}

                          <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                            <CalendarDays className="h-3.5 w-3.5" />
                            Applied {formatDate(application.applicationDate)}
                          </div>

                          {application.extractedSkills?.length > 0 && (
                            <div className="flex flex-wrap gap-1">
                              {application.extractedSkills
                                .slice(0, 3)
                                .map((skill) => (
                                  <Badge
                                    key={skill}
                                    variant="secondary"
                                    className="text-[10px]"
                                  >
                                    {skill}
                                  </Badge>
                                ))}
                            </div>
                          )}

                          {application.statusNotes && (
                            <p className="line-clamp-2 text-xs text-muted-foreground">
                              {application.statusNotes}
                            </p>
                          )}

                          <div className="space-y-2 border-t pt-3">
                            <label
                              htmlFor={`stage-${application.id}`}
                              className="text-xs font-medium text-muted-foreground"
                            >
                              Move to stage
                            </label>

                            <select
                              id={`stage-${application.id}`}
                              value={application.stage}
                              disabled={updatingId === application.id}
                              onChange={(event) =>
                                handleStageChange(
                                  application,
                                  event.target.value as ApplicationStage,
                                )
                              }
                              className={`w-full rounded-lg border bg-background px-2.5 py-2 text-xs font-medium outline-none focus:ring-2 focus:ring-primary disabled:opacity-50 ${getStageMeta(application.stage).color}`}
                            >
                              {APPLICATION_STAGES.map((option) => (
                                <option
                                  key={option.value}
                                  value={option.value}
                                >
                                  {option.label}
                                </option>
                              ))}
                            </select>

                            <div className="flex items-center justify-between">
                              {application.jobUrl ? (
                                <a
                                  href={application.jobUrl}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="inline-flex items-center gap-1 text-xs text-primary hover:underline"
                                >
                                  Job posting
                                  <ExternalLink className="h-3 w-3" />
                                </a>
                              ) : (
                                <span />
                              )}

                              <Link
                                href="/applications"
                                className="text-xs font-medium text-primary hover:underline"
                              >
                                View applications
                              </Link>
                            </div>
                          </div>
                        </Card>
                      ))
                    )}
                  </div>
                </section>
              );
            })}
          </div>
        )}

        {!loading && applications.length > 0 && filteredApplications.length === 0 && (
          <p className="text-center text-sm text-muted-foreground">
            No applications match "{search}".
          </p>
        )}
      </div>
    </AppShell>
  );
}
