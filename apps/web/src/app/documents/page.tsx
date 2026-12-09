
'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  FileText,
  FileImage,
  File,
  Download,
  Plus,
  Search,
  Trash2,
  Upload,
  X,
  Briefcase,
  FolderOpen,
} from 'lucide-react';
import { toast } from 'sonner';

import { AppShell } from '@/components/layout/app-shell';
import { Button } from '@/components/ui/button';
import { Input, Select } from '@/components/ui/input';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Dialog, ConfirmDialog } from '@/components/ui/dialog';
import { EmptyState, Skeleton } from '@/components/ui/empty-state';

import { apiFetch } from '@/lib/api';
import { formatDate } from '@/lib/utils';
import { DocumentItem, DocumentType, Application } from '@/types';

const DOCUMENT_TYPES: { value: DocumentType; label: string }[] = [
  { value: 'RESUME', label: 'Resume' },
  { value: 'COVER_LETTER', label: 'Cover Letter' },
  { value: 'PORTFOLIO', label: 'Portfolio' },
  { value: 'CERTIFICATE', label: 'Certificate' },
  { value: 'OTHER', label: 'Other' },
];

const EMPTY_FORM = {
  title: '',
  type: 'RESUME' as DocumentType,
  applicationId: '',
};

function formatFileSize(bytes: number) {
  if (!bytes) return '0 Bytes';

  const units = ['Bytes', 'KB', 'MB', 'GB'];
  const index = Math.floor(Math.log(bytes) / Math.log(1024));

  return `${(bytes / Math.pow(1024, index)).toFixed(1)} ${units[index]}`;
}

function getDocumentIcon(mimeType: string) {
  if (mimeType.startsWith('image/')) return FileImage;
  if (mimeType === 'application/pdf') return FileText;
  return File;
}

function getTypeLabel(type: DocumentType) {
  return DOCUMENT_TYPES.find((item) => item.value === type)?.label || 'Other';
}

export default function DocumentsPage() {
  const [documents, setDocuments] = useState<DocumentItem[]>([]);
  const [applications, setApplications] = useState<Application[]>([]);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('');

  const [uploadOpen, setUploadOpen] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<DocumentItem | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);

    try {
      const [documentData, applicationData] = await Promise.all([
        apiFetch<DocumentItem[]>('/documents'),
        apiFetch<{ items: Application[] }>('/applications'),
      ]);

      setDocuments(Array.isArray(documentData) ? documentData : []);
      setApplications(
        Array.isArray(applicationData?.items) ? applicationData.items : [],
      );
    } catch (err) {
      toast.error((err as Error).message || 'Failed to load documents');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const filteredDocuments = useMemo(() => {
    return documents.filter((doc) => {
      const query = search.toLowerCase();

      const matchesSearch =
        !query ||
        doc.title.toLowerCase().includes(query) ||
        doc.fileName.toLowerCase().includes(query) ||
        (doc.application?.companyName || '').toLowerCase().includes(query);

      const matchesType = !typeFilter || doc.type === typeFilter;

      return matchesSearch && matchesType;
    });
  }, [documents, search, typeFilter]);

  const openUpload = () => {
    setForm(EMPTY_FORM);
    setSelectedFile(null);
    setUploadOpen(true);
  };

  const handleUpload = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    if (!selectedFile) {
      toast.error('Please select a file');
      return;
    }

    if (selectedFile.size > 10 * 1024 * 1024) {
      toast.error('File size must not exceed 10 MB');
      return;
    }

    const allowedTypes = [
      'application/pdf',
      'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'text/plain',
      'image/png',
      'image/jpeg',
    ];

    if (!allowedTypes.includes(selectedFile.type)) {
      toast.error('Unsupported file type. Use PDF, DOC, DOCX, TXT, PNG or JPG.');
      return;
    }

    setUploading(true);

    try {
      const formData = new FormData();

      formData.append('file', selectedFile);
      formData.append('title', form.title.trim() || selectedFile.name);
      formData.append('type', form.type);

      if (form.applicationId) {
        formData.append('applicationId', form.applicationId);
      }

      await apiFetch('/documents/upload', {
        method: 'POST',
        body: formData,
        isMultipart: true,
      });

      toast.success('Document uploaded successfully');
      setUploadOpen(false);
      setForm(EMPTY_FORM);
      setSelectedFile(null);

      await loadData();
    } catch (err) {
      toast.error((err as Error).message || 'Upload failed');
    } finally {
      setUploading(false);
    }
  };

  const handleDownload = async (doc: DocumentItem) => {
    setDownloadingId(doc.id);

    try {
      const result = await apiFetch<{ url: string; fileName: string }>(
        `/documents/${doc.id}/download`,
      );

      const link = document.createElement('a');
      link.href = result.url;
      link.download = result.fileName || doc.fileName;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';

      document.body.appendChild(link);
      link.click();
      link.remove();

      toast.success('Download started');
    } catch (err) {
      toast.error((err as Error).message || 'Download failed');
    } finally {
      setDownloadingId(null);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;

    setDeleting(true);

    try {
      await apiFetch(`/documents/${deleteTarget.id}`, {
        method: 'DELETE',
      });

      toast.success('Document deleted successfully');
      setDocuments((prev) =>
        prev.filter((doc) => doc.id !== deleteTarget.id),
      );
      setDeleteTarget(null);
    } catch (err) {
      toast.error((err as Error).message || 'Delete failed');
    } finally {
      setDeleting(false);
    }
  };

  const resumeCount = documents.filter((d) => d.type === 'RESUME').length;
  const coverLetterCount = documents.filter(
    (d) => d.type === 'COVER_LETTER',
  ).length;
  const portfolioCount = documents.filter(
    (d) => d.type === 'PORTFOLIO',
  ).length;

  return (
    <AppShell>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-gray-900">
              Documents
            </h1>
            <p className="mt-1 text-sm text-gray-500">
              Manage your resumes, cover letters, portfolios and certificates.
            </p>
          </div>

          <Button onClick={openUpload}>
            <Plus className="mr-2 h-4 w-4" />
            Upload Document
          </Button>
        </div>

        {/* Statistics */}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Card>
            <CardContent className="flex items-center gap-4 p-5">
              <div className="rounded-lg bg-blue-100 p-3 text-blue-600">
                <FolderOpen className="h-5 w-5" />
              </div>
              <div>
                <p className="text-sm text-gray-500">Total Documents</p>
                <p className="text-2xl font-bold text-gray-900">
                  {documents.length}
                </p>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="flex items-center gap-4 p-5">
              <div className="rounded-lg bg-emerald-100 p-3 text-emerald-600">
                <FileText className="h-5 w-5" />
              </div>
              <div>
                <p className="text-sm text-gray-500">Resumes</p>
                <p className="text-2xl font-bold text-gray-900">
                  {resumeCount}
                </p>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="flex items-center gap-4 p-5">
              <div className="rounded-lg bg-purple-100 p-3 text-purple-600">
                <File className="h-5 w-5" />
              </div>
              <div>
                <p className="text-sm text-gray-500">Cover Letters</p>
                <p className="text-2xl font-bold text-gray-900">
                  {coverLetterCount}
                </p>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="flex items-center gap-4 p-5">
              <div className="rounded-lg bg-amber-100 p-3 text-amber-600">
                <Briefcase className="h-5 w-5" />
              </div>
              <div>
                <p className="text-sm text-gray-500">Portfolios</p>
                <p className="text-2xl font-bold text-gray-900">
                  {portfolioCount}
                </p>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Search and filters */}
        <Card>
          <CardContent className="p-4">
            <div className="flex flex-col gap-3 sm:flex-row">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-2.5 h-4 w-4 text-gray-400" />
                <Input
                  className="pl-9"
                  placeholder="Search documents or companies..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>

              <Select
                className="sm:w-56"
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value)}
              >
                <option value="">All document types</option>
                {DOCUMENT_TYPES.map((type) => (
                  <option key={type.value} value={type.value}>
                    {type.label}
                  </option>
                ))}
              </Select>
            </div>
          </CardContent>
        </Card>

        {/* Documents list */}
        {loading ? (
          <div className="space-y-3">
            <Skeleton className="h-20 w-full" />
            <Skeleton className="h-20 w-full" />
            <Skeleton className="h-20 w-full" />
          </div>
        ) : filteredDocuments.length === 0 ? (
          <EmptyState
            icon={FileText}
            title={search || typeFilter ? 'No matching documents' : 'No documents yet'}
            description={
              search || typeFilter
                ? 'Try changing your search or document type filter.'
                : 'Upload your resume, cover letters, portfolios and certificates to keep everything organized.'
            }
            action={
              !search && !typeFilter ? (
                <Button onClick={openUpload}>
                  <Upload className="mr-2 h-4 w-4" />
                  Upload your first document
                </Button>
              ) : undefined
            }
          />
        ) : (
          <div className="space-y-3">
            {filteredDocuments.map((doc) => {
              const Icon = getDocumentIcon(doc.mimeType);

              return (
                <Card key={doc.id}>
                  <CardContent className="flex flex-col justify-between gap-4 p-4 sm:flex-row sm:items-center">
                    <div className="flex min-w-0 items-center gap-4">
                      <div className="rounded-lg bg-blue-50 p-3 text-blue-600">
                        <Icon className="h-6 w-6" />
                      </div>

                      <div className="min-w-0">
                        <h3 className="truncate font-semibold text-gray-900">
                          {doc.title}
                        </h3>

                        <p className="mt-1 truncate text-sm text-gray-500">
                          {doc.fileName}
                        </p>

                        <div className="mt-2 flex flex-wrap items-center gap-2">
                          <Badge variant="secondary">
                            {getTypeLabel(doc.type)}
                          </Badge>

                          <span className="text-xs text-gray-500">
                            {formatFileSize(doc.fileSize)}
                          </span>

                          <span className="text-xs text-gray-500">
                            Uploaded {formatDate(doc.createdAt)}
                          </span>
                        </div>

                        {doc.application && (
                          <p className="mt-2 flex items-center gap-1 text-xs text-gray-500">
                            <Briefcase className="h-3 w-3" />
                            {doc.application.roleTitle} at{' '}
                            {doc.application.companyName}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={downloadingId === doc.id}
                        onClick={() => handleDownload(doc)}
                      >
                        <Download className="mr-1 h-4 w-4" />
                        {downloadingId === doc.id ? 'Loading...' : 'Download'}
                      </Button>

                      <Button
                        variant="ghost"
                        size="icon"
                        className="text-red-600 hover:bg-red-50 hover:text-red-700"
                        onClick={() => setDeleteTarget(doc)}
                        aria-label="Delete document"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}

        {/* Upload dialog */}
        <Dialog
          open={uploadOpen}
          onClose={() => {
            if (!uploading) setUploadOpen(false);
          }}
          title="Upload Document"
          description="Upload a document to your personal career library."
        >
          <form onSubmit={handleUpload} className="space-y-4">
            <div>
              <label className="mb-1 block text-sm font-medium">
                Document Title
              </label>
              <Input
                value={form.title}
                onChange={(e) =>
                  setForm({ ...form, title: e.target.value })
                }
                placeholder="e.g. Software Engineer Resume"
                maxLength={200}
              />
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium">
                Document Type
              </label>
              <Select
                value={form.type}
                onChange={(e) =>
                  setForm({
                    ...form,
                    type: e.target.value as DocumentType,
                  })
                }
              >
                {DOCUMENT_TYPES.map((type) => (
                  <option key={type.value} value={type.value}>
                    {type.label}
                  </option>
                ))}
              </Select>
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium">
                Link to Application (Optional)
              </label>
              <Select
                value={form.applicationId}
                onChange={(e) =>
                  setForm({ ...form, applicationId: e.target.value })
                }
              >
                <option value="">Personal document (not linked)</option>
                {applications.map((app) => (
                  <option key={app.id} value={app.id}>
                    {app.roleTitle} - {app.companyName}
                  </option>
                ))}
              </Select>
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium">
                Select File
              </label>

              <Input
                type="file"
                accept=".pdf,.doc,.docx,.txt,.png,.jpg,.jpeg"
                required
                onChange={(e) =>
                  setSelectedFile(e.target.files?.[0] || null)
                }
              />

              <p className="mt-1 text-xs text-gray-500">
                PDF, DOC, DOCX, TXT, PNG or JPG. Maximum size: 10 MB.
              </p>

              {selectedFile && (
                <div className="mt-2 flex items-center justify-between rounded-lg bg-gray-50 p-3 text-sm">
                  <span className="truncate text-gray-700">
                    {selectedFile.name}
                  </span>
                  <span className="ml-2 shrink-0 text-gray-500">
                    {formatFileSize(selectedFile.size)}
                  </span>
                  <button
                    type="button"
                    className="ml-2 text-gray-500 hover:text-red-600"
                    onClick={() => setSelectedFile(null)}
                    aria-label="Remove selected file"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              )}
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                disabled={uploading}
                onClick={() => setUploadOpen(false)}
              >
                Cancel
              </Button>

              <Button type="submit" disabled={uploading || !selectedFile}>
                <Upload className="mr-2 h-4 w-4" />
                {uploading ? 'Uploading...' : 'Upload Document'}
              </Button>
            </div>
          </form>
        </Dialog>

        {/* Delete confirmation */}
        <ConfirmDialog
          open={!!deleteTarget}
          onClose={() => setDeleteTarget(null)}
          onConfirm={handleDelete}
          title="Delete Document"
          message={`Are you sure you want to delete "${deleteTarget?.title}"? This action cannot be undone.`}
          loading={deleting}
        />
      </div>
    </AppShell>
  );
}
