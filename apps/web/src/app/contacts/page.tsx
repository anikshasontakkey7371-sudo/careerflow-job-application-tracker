
'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Search, Plus, Pencil, Trash2, Mail, Phone, Linkedin, Building2 } from 'lucide-react';
import { AppShell } from '@/components/layout/app-shell';
import { apiFetch } from '@/lib/api';
import type { Contact, Company } from '@/types';

export default function ContactsPage() {
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [companies, setCompanies] = useState<Company[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [companyFilter, setCompanyFilter] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<Contact | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Contact | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const emptyForm = {
    name: '',
    email: '',
    phone: '',
    designation: '',
    companyId: '',
    linkedinUrl: '',
    notes: '',
  };

  const [form, setForm] = useState(emptyForm);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (search.trim()) params.set('search', search.trim());
      if (companyFilter) params.set('companyId', companyFilter);

      const query = params.toString();
      const [contactData, companyData] = await Promise.all([
        apiFetch<Contact[]>(`/contacts${query ? `?${query}` : ''}`),
        apiFetch<Company[]>('/companies'),
      ]);

      setContacts(Array.isArray(contactData) ? contactData : []);
      setCompanies(Array.isArray(companyData) ? companyData : []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load contacts.');
    } finally {
      setLoading(false);
    }
  }, [search, companyFilter]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const stats = useMemo(() => ({
    total: contacts.length,
    withEmail: contacts.filter(c => c.email).length,
    linked: contacts.filter(c => c.companyId).length,
  }), [contacts]);

  const openCreate = () => {
    setEditing(null);
    setForm(emptyForm);
    setError('');
    setShowForm(true);
  };

  const openEdit = (contact: Contact) => {
    setEditing(contact);
    setForm({
      name: contact.name || '',
      email: contact.email || '',
      phone: contact.phone || '',
      designation: contact.designation || '',
      companyId: contact.companyId || '',
      linkedinUrl: contact.linkedinUrl || '',
      notes: contact.notes || '',
    });
    setError('');
    setShowForm(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!form.name.trim()) {
      setError('Contact name is required.');
      return;
    }

    setSaving(true);
    setError('');

    try {
      const payload = {
        name: form.name.trim(),
        email: form.email.trim() || null,
        phone: form.phone.trim() || null,
        designation: form.designation.trim() || null,
        companyId: form.companyId || null,
        linkedinUrl: form.linkedinUrl.trim() || null,
        notes: form.notes.trim() || null,
      };

      if (editing) {
        await apiFetch(`/contacts/${editing.id}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        });
      } else {
        await apiFetch('/contacts', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
      }

      setShowForm(false);
      setEditing(null);
      setForm(emptyForm);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save contact.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;

    try {
      await apiFetch(`/contacts/${deleteTarget.id}`, {
        method: 'DELETE',
      });
      setDeleteTarget(null);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to delete contact.');
    }
  };

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Contacts</h1>
            <p className="mt-1 text-sm text-gray-500">
              Manage your professional contacts and connections.
            </p>
          </div>
          <button
            onClick={openCreate}
            className="flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-blue-700"
          >
            <Plus size={18} /> Add Contact
          </button>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="rounded-xl border bg-white p-5">
            <p className="text-sm text-gray-500">Total Contacts</p>
            <p className="mt-2 text-2xl font-bold">{stats.total}</p>
          </div>
          <div className="rounded-xl border bg-white p-5">
            <p className="text-sm text-gray-500">With Email</p>
            <p className="mt-2 text-2xl font-bold">{stats.withEmail}</p>
          </div>
          <div className="rounded-xl border bg-white p-5">
            <p className="text-sm text-gray-500">Linked to Companies</p>
            <p className="mt-2 text-2xl font-bold">{stats.linked}</p>
          </div>
        </div>

        <div className="flex flex-col gap-3 sm:flex-row">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-3 text-gray-400" size={18} />
            <input
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Search contacts..."
              className="w-full rounded-lg border bg-white py-2.5 pl-10 pr-4 text-sm outline-none focus:border-blue-500"
            />
          </div>
          <select
            value={companyFilter}
            onChange={e => setCompanyFilter(e.target.value)}
            className="rounded-lg border bg-white px-3 py-2.5 text-sm"
          >
            <option value="">All Companies</option>
            {companies.map(company => (
              <option key={company.id} value={company.id}>{company.name}</option>
            ))}
          </select>
        </div>

        {error && !showForm && (
          <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>
        )}

        {loading ? (
          <p className="py-12 text-center text-gray-500">Loading contacts...</p>
        ) : contacts.length === 0 ? (
          <div className="rounded-xl border border-dashed bg-white py-16 text-center">
            <Building2 className="mx-auto mb-3 text-gray-400" size={36} />
            <h2 className="font-semibold text-gray-800">No contacts found</h2>
            <p className="mt-1 text-sm text-gray-500">
              Add a contact to start building your professional network.
            </p>
            <button onClick={openCreate} className="mt-4 rounded-lg bg-blue-600 px-4 py-2 text-sm text-white">
              Add Contact
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            {contacts.map(contact => (
              <div key={contact.id} className="rounded-xl border bg-white p-5 shadow-sm">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h2 className="font-semibold text-gray-900">{contact.name}</h2>
                    <p className="mt-1 text-sm text-gray-500">
                      {contact.designation || 'No designation'}
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <button onClick={() => openEdit(contact)} title="Edit" className="rounded p-2 text-gray-500 hover:bg-gray-100">
                      <Pencil size={16} />
                    </button>
                    <button onClick={() => setDeleteTarget(contact)} title="Delete" className="rounded p-2 text-red-500 hover:bg-red-50">
                      <Trash2 size={16} />
                    </button>
                  </div>
                </div>

                {contact.company && (
                  <p className="mt-4 flex items-center gap-2 text-sm text-gray-600">
                    <Building2 size={16} /> {contact.company.name}
                  </p>
                )}
                {contact.email && (
                  <p className="mt-3 flex items-center gap-2 text-sm text-gray-600">
                    <Mail size={16} /> {contact.email}
                  </p>
                )}
                {contact.phone && (
                  <p className="mt-2 flex items-center gap-2 text-sm text-gray-600">
                    <Phone size={16} /> {contact.phone}
                  </p>
                )}
                {contact.linkedinUrl && (
                  <a href={contact.linkedinUrl} target="_blank" rel="noreferrer" className="mt-3 flex items-center gap-2 text-sm text-blue-600 hover:underline">
                    <Linkedin size={16} /> LinkedIn Profile
                  </a>
                )}
                {contact.notes && (
                  <p className="mt-3 border-t pt-3 text-sm text-gray-500">{contact.notes}</p>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {showForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/50 p-4">
          <div className="my-8 w-full max-w-lg rounded-xl bg-white p-6 shadow-xl">
            <h2 className="mb-5 text-xl font-bold">
              {editing ? 'Edit Contact' : 'Add Contact'}
            </h2>

            {error && <p className="mb-4 rounded bg-red-50 p-3 text-sm text-red-700">{error}</p>}

            <form onSubmit={handleSave} className="space-y-4">
              <div>
                <label className="mb-1 block text-sm font-medium">Name *</label>
                <input required value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} className="w-full rounded-lg border px-3 py-2" />
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium">Email</label>
                <input type="email" value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} className="w-full rounded-lg border px-3 py-2" />
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium">Phone</label>
                <input value={form.phone} onChange={e => setForm({ ...form, phone: e.target.value })} className="w-full rounded-lg border px-3 py-2" />
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium">Designation</label>
                <input value={form.designation} onChange={e => setForm({ ...form, designation: e.target.value })} className="w-full rounded-lg border px-3 py-2" />
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium">Company</label>
                <select value={form.companyId} onChange={e => setForm({ ...form, companyId: e.target.value })} className="w-full rounded-lg border px-3 py-2">
                  <option value="">No company</option>
                  {companies.map(company => (
                    <option key={company.id} value={company.id}>{company.name}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium">LinkedIn URL</label>
                <input type="url" value={form.linkedinUrl} onChange={e => setForm({ ...form, linkedinUrl: e.target.value })} placeholder="https://linkedin.com/in/..." className="w-full rounded-lg border px-3 py-2" />
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium">Notes</label>
                <textarea rows={3} value={form.notes} onChange={e => setForm({ ...form, notes: e.target.value })} className="w-full rounded-lg border px-3 py-2" />
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button type="button" onClick={() => setShowForm(false)} className="rounded-lg border px-4 py-2 text-sm">
                  Cancel
                </button>
                <button type="submit" disabled={saving} className="rounded-lg bg-blue-600 px-4 py-2 text-sm text-white disabled:opacity-50">
                  {saving ? 'Saving...' : editing ? 'Update Contact' : 'Save Contact'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-sm rounded-xl bg-white p-6 shadow-xl">
            <h2 className="text-lg font-bold">Delete Contact?</h2>
            <p className="mt-2 text-sm text-gray-600">
              Are you sure you want to delete {deleteTarget.name}?
            </p>
            <div className="mt-6 flex justify-end gap-3">
              <button onClick={() => setDeleteTarget(null)} className="rounded-lg border px-4 py-2 text-sm">Cancel</button>
              <button onClick={handleDelete} className="rounded-lg bg-red-600 px-4 py-2 text-sm text-white">Delete</button>
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}
