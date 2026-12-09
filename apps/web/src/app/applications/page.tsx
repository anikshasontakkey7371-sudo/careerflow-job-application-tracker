'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Briefcase,
  Download,
  ExternalLink,
  Pencil,
  Plus,
  Search,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import { toast } from 'sonner';
import { AppShell } from '@/components/layout/app-shell';
import { Button } from '@/components/ui/button';
import { Input, Select, Textarea } from '@/components/ui/input';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { ConfirmDialog, Dialog } from '@/components/ui/dialog';
import { EmptyState, Skeleton } from '@/components/ui/empty-state';
import { apiFetch, downloadWithAuth } from '@/lib/api';
import { APPLICATION_STAGES, formatDate, getStageMeta } from '@/lib/utils';
import { Application, ApplicationStage } from '@/types';

const EMPTY_FORM = {
  companyName: '',
  roleTitle: '',
  location: '',
  jobUrl: '',
  source: '',
  salaryInfo: '',
  jobDescription: '',
  applicationDate: new Date().toISOString().split('T')[0],
  stage: 'APPLIED' as ApplicationStage,
  statusNotes: '',
};

export default function ApplicationsPage() {
  const [applications, setApplications] = useState<Application[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [stageFilter, setStageFilter] = useState('');
  const [sortBy, setSortBy] = useState('applicationDate');

  // Create / Edit modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Application | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  // Quick Add mode
  const [quickMode, setQuickMode] = useState(false);
  const [quickUrl, setQuickUrl] = useState('');
  const [quickText, setQuickText] = useState('');
  const [extracting, setExtracting] = useState(false);

  // CSV Import modal
  const [importOpen, setImportOpen] = useState(false);
  const [importFile, setImportFile] = useState<File | null>(null);
  const [importing, setImporting] = useState(false);
  const [importReport, setImportReport] = useState<{
    totalRows: number;
    imported: number;
    skippedDuplicates: number;
    errors: { row: number; reason: string }[];
  } | null>(null);

  // Delete confirm
  const [deleteTarget, setDeleteTarget] = useState<Application | null>(null);

  const loadApplications = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (search) params.set('search', search);
      if (stageFilter) params.set('stage', stageFilter);
      params.set('sortBy', sortBy);
      const res = await apiFetch<{ items: Application[] }>(`/applications?${params.toString()}`);
      setApplications(res.items);
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setLoading(false);
    }
  }, [search, stageFilter, sortBy]);

  useEffect(() => {
    loadApplications();
  }, [loadApplications]);

  const openCreate = (isQuick = false) => {
    setEditing(null);
    setForm(EMPTY_FORM);
    setQuickMode(isQuick);
    setQuickUrl('');
    setQuickText('');
    setModalOpen(true);
  };

  const openEdit = (app: Application) => {
    setEditing(app);
    setQuickMode(false);
    setForm({
      companyName: app.companyName,
      roleTitle: app.roleTitle,
      location: app.location || '',
      jobUrl: app.jobUrl || '',
      source: app.source || '',
      salaryInfo: app.salaryInfo || '',
      jobDescription: app.jobDescription || '',
      applicationDate: app.applicationDate.split('T')[0],
      stage: app.stage,
      statusNotes: app.statusNotes || '',
    });
    setModalOpen(true);
  };

  const handleQuickExtract = async () => {
    if (quickText.trim().length < 10) {
      toast.error('Please paste at least 10 characters of job description text');
      return;
    }
    setExtracting(true);
    try {
      const res = await apiFetch<{
        companyName: string;
        roleTitle: string;
        location: string;
        jobUrl: string;
        jobDescription: string;
      }>('/applications/quick-extract', {
        method: 'POST',
        body: JSON.stringify({ jobUrl: quickUrl || undefined, rawText: quickText }),
      });
      setForm((prev) => ({
        ...prev,
        companyName: res.companyName || prev.companyName,
        roleTitle: res.roleTitle || prev.roleTitle,
        location: res.location || prev.location,
        jobUrl: res.jobUrl || prev.jobUrl,
        jobDescription: res.jobDescription || prev.jobDescription,
      }));
      setQuickMode(false);
      toast.success('Fields prefilled! Review and save.');
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setExtracting(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (editing) {
        await apiFetch(`/applications/${editing.id}`, {
          method: 'PATCH',
          body: JSON.stringify(form),
        });
        toast.success('Application updated');
      } else {
        await apiFetch('/applications', {
          method: 'POST',
          body: JSON.stringify(form),
        });
        toast.success('Application added');
      }
      setModalOpen(false);
      loadApplications();
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const handleStageChange = async (id: string, stage: ApplicationStage) => {
    try {
      await apiFetch(`/applications/${id}/stage`, {
        method: 'PATCH',
        body: JSON.stringify({ stage }),
      });
      setApplications((prev) => prev.map((a) => (a.id === id ? { ...a, stage } : a)));
      toast.success(`Moved to ${getStageMeta(stage).label}`);
    } catch (err) {
      toast.error((err as Error).message);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await apiFetch(`/applications/${deleteTarget.id}`, { method: 'DELETE' });
      toast.success('Application deleted');
      setDeleteTarget(null);
      loadApplications();
    } catch (err) {
      toast.error((err as Error).message);
    }
  };

  const handleCsvImport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!importFile) return;
    setImporting(true);
    try {
      const fd = new FormData();
      fd.append('file', importFile);
      const report = await apiFetch('/import/csv', {
        method: 'POST',
        body: fd,
        isMultipart: true,
      });
      setImportReport(report);
      toast.success(`Imported ${report.imported} applications`);
      loadApplications();
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setImporting(false);
    }
  };

  const handleExportCsv = async () => {
    try {
      await downloadWithAuth('/export/csv', 'applications-export.csv');
      toast.success('Exported CSV');
    } catch (err) {
      toast.error((err as Error).message);
    }
  };

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Applications</h1>
            <p className="text-sm text-muted-foreground">
              Manage, filter, and track every role you are applying to.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" size="sm" onClick={() => setImportOpen(true)}>
              <Upload className="h-4 w-4" /> Import CSV
            </Button>
            <Button variant="outline" size="sm" onClick={handleExportCsv}>
              <Download className="h-4 w-4" /> Export CSV
            </Button>
            <Button variant="secondary" size="sm" onClick={() => openCreate(true)}>
              <Sparkles className="h-4 w-4" /> Quick Add
            </Button>
            <Button size="sm" onClick={() => openCreate(false)}>
              <Plus className="h-4 w-4" /> Add Application
            </Button>
          </div>
        </div>

        {/* Filters */}
        <Card className="p-4">
          <div className="grid gap-3 md:grid-cols-4">
            <div className="relative md:col-span-2">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search company, role, location, or notes..."
                className="pl-9"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            <Select value={stageFilter} onChange={(e) => setStageFilter(e.target.value)}>
              <option value="">All Stages</option>
              {APPLICATION_STAGES.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label}
                </option>
              ))}
            </Select>
            <Select value={sortBy} onChange={(e) => setSortBy(e.target.value)}>
              <option value="applicationDate">Sort: Date Applied</option>
              <option value="companyName">Sort: Company</option>
              <option value="roleTitle">Sort: Role</option>
              <option value="updatedAt">Sort: Last Updated</option>
            </Select>
          </div>
        </Card>

        {/* Table */}
        {loading ? (
          <div className="space-y-3">
            {Array.from({ length: 5 }).map((_, i) => (
              <Skeleton key={i} className="h-16 w-full" />
            ))}
          </div>
        ) : applications.length === 0 ? (
          <EmptyState
            icon={Briefcase}
            title="No applications found"
            description="Add your first job application or import a CSV spreadsheet to get started."
            action={
              <Button onClick={() => openCreate(false)}>
                <Plus className="h-4 w-4" /> Add Application
              </Button>
            }
          />
        ) : (
          <Card className="overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b bg-muted/40 text-xs uppercase text-muted-foreground">
                  <tr>
                    <th className="px-4 py-3 font-medium">Company & Role</th>
                    <th className="px-4 py-3 font-medium">Location</th>
                    <th className="px-4 py-3 font-medium">Stage</th>
                    <th className="px-4 py-3 font-medium">Applied</th>
                    <th className="px-4 py-3 font-medium">Skills</th>
                    <th className="px-4 py-3 text-right font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {applications.map((app) => (
                    <tr key={app.id} className="hover:bg-muted/30 transition-colors">
                      <td className="px-4 py-3.5">
                        <Link
                          href={`/applications/${app.id}`}
                          className="font-semibold text-foreground hover:text-primary"
                        >
                          {app.roleTitle}
                        </Link>
                        <div className="flex items-center gap-2 text-xs text-muted-foreground">
                          <span>{app.companyName}</span>
                          {app.jobUrl && (
                            <a
                              href={app.jobUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-0.5 text-primary hover:underline"
                            >
                              <ExternalLink className="h-3 w-3" />
                            </a>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3.5 text-muted-foreground">
                        {app.location || '—'}
                      </td>
                      <td className="px-4 py-3.5">
                        <select
                          value={app.stage}
                          onChange={(e) =>
                            handleStageChange(app.id, e.target.value as ApplicationStage)
                          }
                          className={`rounded-full px-2.5 py-1 text-xs font-medium outline-none cursor-pointer ${
                            getStageMeta(app.stage).color
                          }`}
                        >
                          {APPLICATION_STAGES.map((s) => (
                            <option key={s.value} value={s.value}>
                              {s.label}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="px-4 py-3.5 text-muted-foreground">
                        {formatDate(app.applicationDate)}
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="flex flex-wrap gap-1 max-w-[200px]">
                          {app.extractedSkills.slice(0, 3).map((sk) => (
                            <Badge key={sk} variant="secondary" className="text-[11px]">
                              {sk}
                            </Badge>
                          ))}
                        </div>
                      </td>
                      <td className="px-4 py-3.5 text-right">
                        <div className="inline-flex items-center gap-1">
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => openEdit(app)}
                            aria-label="Edit"
                          >
                            <Pencil className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => setDeleteTarget(app)}
                            aria-label="Delete"
                          >
                            <Trash2 className="h-4 w-4 text-destructive" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        )}
      </div>

      {/* Add / Edit Modal */}
      <Dialog
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Application' : quickMode ? 'Quick Add from Job Posting' : 'Add Application'}
        maxWidth="max-w-2xl"
      >
        {!editing && (
          <div className="mb-4 flex gap-2 border-b pb-3">
            <Button
              type="button"
              size="sm"
              variant={!quickMode ? 'default' : 'ghost'}
              onClick={() => setQuickMode(false)}
            >
              Manual Form
            </Button>
            <Button
              type="button"
              size="sm"
              variant={quickMode ? 'default' : 'ghost'}
              onClick={() => setQuickMode(true)}
            >
              <Sparkles className="h-3.5 w-3.5" /> Quick Extract
            </Button>
          </div>
        )}

        {quickMode ? (
          <div className="space-y-4">
            <div>
              <label className="mb-1 block text-sm font-medium">Job URL (Optional)</label>
              <Input
                placeholder="https://company.com/careers/role"
                value={quickUrl}
                onChange={(e) => setQuickUrl(e.target.value)}
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium">Paste Job Description Text</label>
              <Textarea
                rows={7}
                placeholder="Paste the job posting text here to auto-extract company, role, location, and skills..."
                value={quickText}
                onChange={(e) => setQuickText(e.target.value)}
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setModalOpen(false)}>
                Cancel
              </Button>
              <Button onClick={handleQuickExtract} disabled={extracting}>
                {extracting ? 'Extracting...' : 'Extract & Review'}
              </Button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSave} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-sm font-medium">Company *</label>
                <Input
                  required
                  value={form.companyName}
                  onChange={(e) => setForm({ ...form, companyName: e.target.value })}
                />
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium">Role Title *</label>
                <Input
                  required
                  value={form.roleTitle}
                  onChange={(e) => setForm({ ...form, roleTitle: e.target.value })}
                />
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium">Location</label>
                <Input
                  value={form.location}
                  onChange={(e) => setForm({ ...form, location: e.target.value })}
                  placeholder="Remote / City"
                />
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium">Stage</label>
                <Select
                  value={form.stage}
                  onChange={(e) => setForm({ ...form, stage: e.target.value as ApplicationStage })}
                >
                  {APPLICATION_STAGES.map((s) => (
                    <option key={s.value} value={s.value}>
                      {s.label}
                    </option>
                  ))}
                </Select>
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium">Date Applied</label>
                <Input
                  type="date"
                  value={form.applicationDate}
                  onChange={(e) => setForm({ ...form, applicationDate: e.target.value })}
                />
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium">Salary Info</label>
                <Input
                  value={form.salaryInfo}
                  onChange={(e) => setForm({ ...form, salaryInfo: e.target.value })}
                  placeholder="$140k - $170k"
                />
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium">Source</label>
                <Input
                  value={form.source}
                  onChange={(e) => setForm({ ...form, source: e.target.value })}
                  placeholder="LinkedIn, Referral..."
                />
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium">Job URL</label>
                <Input
                  value={form.jobUrl}
                  onChange={(e) => setForm({ ...form, jobUrl: e.target.value })}
                  placeholder="https://..."
                />
              </div>
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium">Job Description</label>
              <Textarea
                rows={4}
                value={form.jobDescription}
                onChange={(e) => setForm({ ...form, jobDescription: e.target.value })}
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium">Status Notes</label>
              <Textarea
                rows={2}
                value={form.statusNotes}
                onChange={(e) => setForm({ ...form, statusNotes: e.target.value })}
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={saving}>
                {saving ? 'Saving...' : editing ? 'Save Changes' : 'Create Application'}
              </Button>
            </div>
          </form>
        )}
      </Dialog>

      {/* CSV Import Modal */}
      <Dialog
        open={importOpen}
        onClose={() => {
          setImportOpen(false);
          setImportReport(null);
        }}
        title="Import Applications from CSV"
        description="Upload a CSV with columns: companyName, roleTitle, location, stage, applicationDate, source, salaryInfo, jobUrl."
      >
        <form onSubmit={handleCsvImport} className="space-y-4">
          <Input
            type="file"
            accept=".csv,text/csv"
            required
            onChange={(e) => setImportFile(e.target.files?.[0] || null)}
          />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setImportOpen(false)}>
              Close
            </Button>
            <Button type="submit" disabled={importing || !importFile}>
              {importing ? 'Importing...' : 'Upload & Import'}
            </Button>
          </div>
        </form>
        {importReport && (
          <div className="mt-4 rounded-lg border bg-muted/40 p-4 text-sm space-y-1">
            <p>Total rows: {importReport.totalRows}</p>
            <p className="text-emerald-600 font-medium">Imported: {importReport.imported}</p>
            <p className="text-amber-600">Skipped duplicates: {importReport.skippedDuplicates}</p>
            {importReport.errors.length > 0 && (
              <div className="mt-2 text-xs text-destructive">
                {importReport.errors.map((err, i) => (
                  <p key={i}>
                    Row {err.row}: {err.reason}
                  </p>
                ))}
              </div>
            )}
          </div>
        )}
      </Dialog>

      <ConfirmDialog
        open={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title="Delete Application"
        message={`Are you sure you want to delete "${deleteTarget?.roleTitle}" at ${deleteTarget?.companyName}?`}
      />
    </AppShell>
  );
}
