
'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Building2,
  Plus,
  Search,
  RefreshCw,
  Pencil,
  Trash2,
  Globe,
  MapPin,
  Briefcase,
  Users,
  ExternalLink,
  X,
} from 'lucide-react';

import { AppShell } from '@/components/layout/app-shell';
import { Button } from '@/components/ui/button';
import { Input, Textarea } from '@/components/ui/input';
import { Dialog, ConfirmDialog } from '@/components/ui/dialog';
import { EmptyState } from '@/components/ui/empty-state';
import { apiFetch, ApiError } from '@/lib/api';
import { Company } from '@/types';

type CompanyForm = {
  name: string;
  website: string;
  location: string;
  industry: string;
  notes: string;
};

const EMPTY_FORM: CompanyForm = {
  name: '',
  website: '',
  location: '',
  industry: '',
  notes: '',
};

function getWebsiteUrl(value?: string | null) {
  if (!value) return '';
  return /^https?:\/\//i.test(value) ? value : `https://${value}`;
}

export default function CompaniesPage() {
  const [companies, setCompanies] = useState<Company[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState('');
  const [error, setError] = useState('');

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Company | null>(null);
  const [form, setForm] = useState<CompanyForm>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  const [deleteTarget, setDeleteTarget] = useState<Company | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadCompanies = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);

    setError('');

    try {
      const result = await apiFetch<Company[]>(
        `/companies${search.trim() ? `?search=${encodeURIComponent(search.trim())}` : ''}`,
      );
      setCompanies(Array.isArray(result) ? result : []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load companies.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [search]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadCompanies();
    }, 250);

    return () => clearTimeout(timer);
  }, [loadCompanies]);

  const stats = useMemo(() => ({
    companies: companies.length,
    applications: companies.reduce(
      (sum, company) => sum + (company._count?.applications ?? 0), 0,
    ),
    contacts: companies.reduce(
      (sum, company) => sum + (company._count?.contacts ?? 0), 0,
    ),
  }), [companies]);

  function openCreate() {
    setEditing(null);
    setForm(EMPTY_FORM);
    setFormError('');
    setFormOpen(true);
  }

  function openEdit(company: Company) {
    setEditing(company);
    setForm({
      name: company.name,
      website: company.website ?? '',
      location: company.location ?? '',
      industry: company.industry ?? '',
      notes: company.notes ?? '',
    });
    setFormError('');
    setFormOpen(true);
  }

  function closeForm() {
    if (saving) return;
    setFormOpen(false);
    setEditing(null);
    setForm(EMPTY_FORM);
    setFormError('');
  }

  function updateField(field: keyof CompanyForm, value: string) {
    setForm((previous) => ({ ...previous, [field]: value }));
  }

  async function handleSave(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError('');

    const name = form.name.trim();
    if (!name) {
      setFormError('Company name is required.');
      return;
    }

    if (form.website.trim()) {
      try {
        const website = getWebsiteUrl(form.website.trim());
        new URL(website);
      } catch {
        setFormError('Please enter a valid website URL.');
        return;
      }
    }

    setSaving(true);

    const payload = {
      name,
      website: form.website.trim() ? getWebsiteUrl(form.website.trim()) : undefined,
      location: form.location.trim() || undefined,
      industry: form.industry.trim() || undefined,
      notes: form.notes.trim() || undefined,
    };

    try {
      if (editing) {
        await apiFetch(`/companies/${editing.id}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        });
      } else {
        await apiFetch('/companies', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
      }

      setFormOpen(false);
      setEditing(null);
      setForm(EMPTY_FORM);
      await loadCompanies(true);
    } catch (err) {
      setFormError(
        err instanceof ApiError
          ? err.message
          : err instanceof Error
            ? err.message
            : 'Failed to save company.',
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!deleteTarget) return;

    setDeleting(true);

    try {
      await apiFetch(`/companies/${deleteTarget.id}`, {
        method: 'DELETE',
      });
      setDeleteTarget(null);
      await loadCompanies(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete company.');
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  }

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Companies</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Organize the companies you are interested in and track your connections.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <Button
              variant="outline"
              onClick={() => void loadCompanies(true)}
              disabled={refreshing}
            >
              <RefreshCw className={`mr-2 h-4 w-4 ${refreshing ? 'animate-spin' : ''}`} />
              Refresh
            </Button>
            <Button onClick={openCreate}>
              <Plus className="mr-2 h-4 w-4" />
              Add Company
            </Button>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <div className="rounded-xl border bg-card p-4">
            <div className="flex items-center justify-between">
              <p className="text-sm text-muted-foreground">Companies</p>
              <Building2 className="h-5 w-5 text-primary" />
            </div>
            <p className="mt-2 text-2xl font-bold">{loading ? '—' : stats.companies}</p>
            <p className="mt-1 text-xs text-muted-foreground">Tracked organizations</p>
          </div>

          <div className="rounded-xl border bg-card p-4">
            <div className="flex items-center justify-between">
              <p className="text-sm text-muted-foreground">Applications</p>
              <Briefcase className="h-5 w-5 text-primary" />
            </div>
            <p className="mt-2 text-2xl font-bold">{loading ? '—' : stats.applications}</p>
            <p className="mt-1 text-xs text-muted-foreground">Across tracked companies</p>
          </div>

          <div className="rounded-xl border bg-card p-4">
            <div className="flex items-center justify-between">
              <p className="text-sm text-muted-foreground">Contacts</p>
              <Users className="h-5 w-5 text-primary" />
            </div>
            <p className="mt-2 text-2xl font-bold">{loading ? '—' : stats.contacts}</p>
            <p className="mt-1 text-xs text-muted-foreground">Professional connections</p>
          </div>
        </div>

        <div className="relative max-w-md">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search companies, industries, locations..."
            className="pl-9 pr-9"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
              aria-label="Clear search"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        {error && (
          <div className="flex items-center justify-between gap-3 rounded-lg border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">
            <span>{error}</span>
            <Button variant="outline" size="sm" onClick={() => void loadCompanies()}>
              Retry
            </Button>
          </div>
        )}

        {loading ? (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {[1, 2, 3].map((item) => (
              <div key={item} className="h-48 animate-pulse rounded-xl border bg-muted/40" />
            ))}
          </div>
        ) : companies.length === 0 ? (
          <div className="rounded-xl border bg-card p-8">
            <EmptyState
              icon={Building2}
              title={search ? 'No companies found' : 'No companies yet'}
              description={
                search
                  ? 'Try another search term or clear your search.'
                  : 'Add companies to organize your job search and track professional connections.'
              }
              action={
                !search ? (
                  <Button onClick={openCreate}>
                    <Plus className="mr-2 h-4 w-4" />
                    Add your first company
                  </Button>
                ) : undefined
              }
            />
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {companies.map((company) => (
              <div
                key={company.id}
                className="group rounded-xl border bg-card p-5 transition-all hover:border-primary/40 hover:shadow-md"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                      <Building2 className="h-5 w-5" />
                    </div>
                    <div className="min-w-0">
                      <h2 className="truncate font-semibold">{company.name}</h2>
                      <p className="mt-0.5 truncate text-xs text-muted-foreground">
                        {company.industry || 'Industry not specified'}
                      </p>
                    </div>
                  </div>

                  <div className="flex shrink-0 gap-1">
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => openEdit(company)}
                      aria-label={`Edit ${company.name}`}
                    >
                      <Pencil className="h-4 w-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => setDeleteTarget(company)}
                      aria-label={`Delete ${company.name}`}
                    >
                      <Trash2 className="h-4 w-4 text-destructive" />
                    </Button>
                  </div>
                </div>

                <div className="mt-5 space-y-3 text-sm text-muted-foreground">
                  {company.location && (
                    <div className="flex items-center gap-2">
                      <MapPin className="h-4 w-4 shrink-0" />
                      <span className="truncate">{company.location}</span>
                    </div>
                  )}

                  {company.website && (
                    <a
                      href={getWebsiteUrl(company.website)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-2 truncate text-primary hover:underline"
                    >
                      <Globe className="h-4 w-4 shrink-0" />
                      <span className="truncate">{company.website}</span>
                      <ExternalLink className="h-3 w-3 shrink-0" />
                    </a>
                  )}

                  {!company.location && !company.website && (
                    <p className="text-xs italic">No additional company details</p>
                  )}
                </div>

                <div className="mt-5 grid grid-cols-2 gap-3 border-t pt-4">
                  <div>
                    <p className="text-lg font-bold">{company._count?.applications ?? 0}</p>
                    <p className="text-xs text-muted-foreground">Applications</p>
                  </div>
                  <div>
                    <p className="text-lg font-bold">{company._count?.contacts ?? 0}</p>
                    <p className="text-xs text-muted-foreground">Contacts</p>
                  </div>
                </div>

                {company.notes && (
                  <p className="mt-4 line-clamp-2 border-t pt-3 text-xs text-muted-foreground">
                    {company.notes}
                  </p>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      <Dialog
        open={formOpen}
        onClose={closeForm}
        title={editing ? 'Edit Company' : 'Add Company'}
        description={
          editing
            ? 'Update the company information below.'
            : 'Add a company to organize your job search.'
        }
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="company-name" className="text-sm font-medium">
              Company Name *
            </label>
            <Input
              id="company-name"
              value={form.name}
              onChange={(event) => updateField('name', event.target.value)}
              placeholder="e.g. Stripe"
              maxLength={150}
              required
              autoFocus
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="company-industry" className="text-sm font-medium">
              Industry
            </label>
            <Input
              id="company-industry"
              value={form.industry}
              onChange={(event) => updateField('industry', event.target.value)}
              placeholder="e.g. Fintech"
              maxLength={100}
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="company-location" className="text-sm font-medium">
              Location
            </label>
            <Input
              id="company-location"
              value={form.location}
              onChange={(event) => updateField('location', event.target.value)}
              placeholder="e.g. San Francisco, CA"
              maxLength={150}
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="company-website" className="text-sm font-medium">
              Website
            </label>
            <Input
              id="company-website"
              type="text"
              value={form.website}
              onChange={(event) => updateField('website', event.target.value)}
              placeholder="https://example.com"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="company-notes" className="text-sm font-medium">
              Notes
            </label>
            <Textarea
              id="company-notes"
              value={form.notes}
              onChange={(event) => updateField('notes', event.target.value)}
              placeholder="Add useful information about this company..."
              rows={3}
            />
          </div>

          {formError && (
            <p className="rounded-md bg-destructive/10 p-3 text-sm text-destructive">
              {formError}
            </p>
          )}

          <div className="flex justify-end gap-2 border-t pt-4">
            <Button type="button" variant="outline" onClick={closeForm} disabled={saving}>
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? 'Saving...' : editing ? 'Save Changes' : 'Create Company'}
            </Button>
          </div>
        </form>
      </Dialog>

      <ConfirmDialog
        open={!!deleteTarget}
        onClose={() => !deleting && setDeleteTarget(null)}
        onConfirm={handleDelete}
        title="Delete Company"
        message={`Are you sure you want to delete "${deleteTarget?.name}"? This may also affect records linked to this company.`}
        loading={deleting}
      />
    </AppShell>
  );
}
