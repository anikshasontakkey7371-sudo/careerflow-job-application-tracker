
'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  CalendarDays,
  CheckCircle2,
  Circle,
  Clock3,
  Download,
  ListTodo,
  Pencil,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import { toast } from 'sonner';

import { AppShell } from '@/components/layout/app-shell';
import { Button } from '@/components/ui/button';
import { Input, Select, Textarea } from '@/components/ui/input';
import { Dialog, ConfirmDialog } from '@/components/ui/dialog';
import { apiFetch, downloadWithAuth } from '@/lib/api';
import type { Task, TaskPriority, Application } from '@/types';

type TaskForm = {
  title: string;
  description: string;
  applicationId: string;
  dueDate: string;
  priority: TaskPriority;
};

const INITIAL_FORM: TaskForm = {
  title: '',
  description: '',
  applicationId: '',
  dueDate: '',
  priority: 'MEDIUM',
};

const PRIORITIES: TaskPriority[] = ['LOW', 'MEDIUM', 'HIGH', 'URGENT'];

function formatDate(value?: string | null) {
  if (!value) return 'No due date';

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Invalid date';

  return new Intl.DateTimeFormat('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(date);
}

function isOverdue(task: Task) {
  if (!task.dueDate || task.completed) return false;

  const due = new Date(task.dueDate);
  if (Number.isNaN(due.getTime())) return false;

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  due.setHours(0, 0, 0, 0);

  return due < today;
}

function priorityClasses(priority: TaskPriority) {
  switch (priority) {
    case 'URGENT':
      return 'bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300';
    case 'HIGH':
      return 'bg-orange-100 text-orange-700 dark:bg-orange-950 dark:text-orange-300';
    case 'MEDIUM':
      return 'bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300';
    default:
      return 'bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300';
  }
}

export default function TasksPage() {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [applications, setApplications] = useState<Application[]>([]);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [priorityFilter, setPriorityFilter] = useState('ALL');

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [form, setForm] = useState<TaskForm>(INITIAL_FORM);
  const [saving, setSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<Task | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadTasks = useCallback(async () => {
    setLoading(true);

    try {
      const data = await apiFetch<Task[]>('/tasks');
      setTasks(Array.isArray(data) ? data : []);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Could not load tasks');
    } finally {
      setLoading(false);
    }
  }, []);

  const loadApplications = useCallback(async () => {
    try {
      const data = await apiFetch<{ items: Application[] }>('/applications');
      setApplications(data.items || []);
    } catch {
      toast.error('Could not load applications for task linking');
    }
  }, []);

  useEffect(() => {
    void loadTasks();
    void loadApplications();
  }, [loadTasks, loadApplications]);

  const stats = useMemo(() => {
    const completed = tasks.filter((task) => task.completed).length;
    const overdue = tasks.filter(isOverdue).length;

    return {
      total: tasks.length,
      completed,
      pending: tasks.length - completed,
      overdue,
    };
  }, [tasks]);

  const filteredTasks = useMemo(() => {
    return tasks.filter((task) => {
      const searchText = search.trim().toLowerCase();

      const matchesSearch =
        !searchText ||
        task.title.toLowerCase().includes(searchText) ||
        (task.description || '').toLowerCase().includes(searchText) ||
        (task.application?.companyName || '').toLowerCase().includes(searchText);

      const matchesStatus =
        statusFilter === 'ALL' ||
        (statusFilter === 'PENDING' && !task.completed) ||
        (statusFilter === 'COMPLETED' && task.completed) ||
        (statusFilter === 'OVERDUE' && isOverdue(task));

      const matchesPriority =
        priorityFilter === 'ALL' || task.priority === priorityFilter;

      return matchesSearch && matchesStatus && matchesPriority;
    });
  }, [tasks, search, statusFilter, priorityFilter]);

  function openCreateDialog() {
    setEditingTask(null);
    setForm(INITIAL_FORM);
    setDialogOpen(true);
  }

  function openEditDialog(task: Task) {
    setEditingTask(task);

    setForm({
      title: task.title,
      description: task.description || '',
      applicationId: task.applicationId || '',
      dueDate: task.dueDate ? task.dueDate.slice(0, 10) : '',
      priority: task.priority,
    });

    setDialogOpen(true);
  }

  function closeDialog() {
    setDialogOpen(false);
    setEditingTask(null);
    setForm(INITIAL_FORM);
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!form.title.trim()) {
      toast.error('Please enter a task title');
      return;
    }

    setSaving(true);

    const payload = {
      title: form.title.trim(),
      description: form.description.trim(),
      applicationId: form.applicationId || null,
      dueDate: form.dueDate
        ? new Date(`${form.dueDate}T12:00:00`).toISOString()
        : null,
      priority: form.priority,
    };

    try {
      if (editingTask) {
        await apiFetch(`/tasks/${editingTask.id}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        });
        toast.success('Task updated successfully');
      } else {
        await apiFetch('/tasks', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        toast.success('Task created successfully');
      }

      closeDialog();
      await loadTasks();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Could not save task');
    } finally {
      setSaving(false);
    }
  }

  async function toggleCompleted(task: Task) {
    try {
      await apiFetch(`/tasks/${task.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ completed: !task.completed }),
      });

      toast.success(task.completed ? 'Task reopened' : 'Task completed');
      await loadTasks();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Could not update task');
    }
  }

  async function handleDelete() {
    if (!deleteTarget) return;

    setDeleting(true);

    try {
      await apiFetch(`/tasks/${deleteTarget.id}`, {
        method: 'DELETE',
      });

      toast.success('Task deleted successfully');
      setDeleteTarget(null);
      await loadTasks();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Could not delete task');
    } finally {
      setDeleting(false);
    }
  }

  async function handleCalendarDownload(task: Task) {
    try {
      await downloadWithAuth(
        `/tasks/${task.id}/ics`,
        `task-${task.id}.ics`,
      );
      toast.success('Calendar file downloaded');
    } catch {
      toast.error('Could not download calendar file');
    }
  }

  return (
    <AppShell>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex items-center gap-2">
              <ListTodo className="h-6 w-6 text-primary" />
              <h1 className="text-2xl font-bold tracking-tight">Tasks</h1>
            </div>
            <p className="mt-1 text-sm text-muted-foreground">
              Organize and track your job search activities.
            </p>
          </div>

          <Button onClick={openCreateDialog}>
            <Plus className="mr-2 h-4 w-4" />
            Add Task
          </Button>
        </div>

        {/* Statistics */}
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <div className="rounded-xl border bg-card p-4">
            <div className="flex items-center justify-between">
              <p className="text-sm text-muted-foreground">Total Tasks</p>
              <ListTodo className="h-5 w-5 text-primary" />
            </div>
            <p className="mt-2 text-2xl font-bold">{stats.total}</p>
          </div>

          <div className="rounded-xl border bg-card p-4">
            <div className="flex items-center justify-between">
              <p className="text-sm text-muted-foreground">Pending</p>
              <Clock3 className="h-5 w-5 text-orange-500" />
            </div>
            <p className="mt-2 text-2xl font-bold">{stats.pending}</p>
          </div>

          <div className="rounded-xl border bg-card p-4">
            <div className="flex items-center justify-between">
              <p className="text-sm text-muted-foreground">Completed</p>
              <CheckCircle2 className="h-5 w-5 text-green-500" />
            </div>
            <p className="mt-2 text-2xl font-bold">{stats.completed}</p>
          </div>

          <div className="rounded-xl border bg-card p-4">
            <div className="flex items-center justify-between">
              <p className="text-sm text-muted-foreground">Overdue</p>
              <AlertCircle className="h-5 w-5 text-red-500" />
            </div>
            <p className="mt-2 text-2xl font-bold">{stats.overdue}</p>
          </div>
        </div>

        {/* Search and filters */}
        <div className="flex flex-col gap-3 rounded-xl border bg-card p-4 md:flex-row">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search tasks..."
              className="pl-9"
            />
          </div>

          <Select
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value)}
            className="md:w-44"
          >
            <option value="ALL">All statuses</option>
            <option value="PENDING">Pending</option>
            <option value="COMPLETED">Completed</option>
            <option value="OVERDUE">Overdue</option>
          </Select>

          <Select
            value={priorityFilter}
            onChange={(event) => setPriorityFilter(event.target.value)}
            className="md:w-44"
          >
            <option value="ALL">All priorities</option>
            {PRIORITIES.map((priority) => (
  <option key={priority} value={priority}>
    {priority}
  </option>
))}
          </Select>
        </div>

        {/* Task list */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold">Your Tasks</h2>
            <span className="text-sm text-muted-foreground">
              {filteredTasks.length} task(s)
            </span>
          </div>

          {loading ? (
            <div className="rounded-xl border bg-card p-10 text-center text-muted-foreground">
              Loading tasks...
            </div>
          ) : filteredTasks.length === 0 ? (
            <div className="rounded-xl border bg-card p-10 text-center">
              <ListTodo className="mx-auto h-10 w-10 text-muted-foreground" />
              <h3 className="mt-3 font-semibold">No tasks found</h3>
              <p className="mt-1 text-sm text-muted-foreground">
                {tasks.length === 0
                  ? 'Create your first task to organize your job search.'
                  : 'Try changing your search or filters.'}
              </p>

              {tasks.length === 0 && (
                <Button className="mt-4" onClick={openCreateDialog}>
                  <Plus className="mr-2 h-4 w-4" />
                  Create your first task
                </Button>
              )}
            </div>
          ) : (
            filteredTasks.map((task) => (
              <div
                key={task.id}
                className={`rounded-xl border bg-card p-4 transition-colors ${
                  task.completed ? 'opacity-70' : ''
                }`}
              >
                <div className="flex items-start gap-3">
                  <button
                    type="button"
                    onClick={() => void toggleCompleted(task)}
                    className="mt-1 text-muted-foreground transition-colors hover:text-primary"
                    title={task.completed ? 'Reopen task' : 'Complete task'}
                    aria-label={task.completed ? 'Reopen task' : 'Complete task'}
                  >
                    {task.completed ? (
                      <CheckCircle2 className="h-5 w-5 text-green-500" />
                    ) : (
                      <Circle className="h-5 w-5" />
                    )}
                  </button>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3
                        className={`font-semibold ${
                          task.completed ? 'text-muted-foreground line-through' : ''
                        }`}
                      >
                        {task.title}
                      </h3>

                      <span
                        className={`rounded-full px-2 py-0.5 text-xs font-medium ${priorityClasses(
                          task.priority,
                        )}`}
                      >
                        {task.priority}
                      </span>

                      {isOverdue(task) && (
                        <span className="rounded-full bg-red-100 px-2 py-0.5 text-xs font-medium text-red-700 dark:bg-red-950 dark:text-red-300">
                          Overdue
                        </span>
                      )}

                      {task.completed && (
                        <span className="rounded-full bg-green-100 px-2 py-0.5 text-xs font-medium text-green-700 dark:bg-green-950 dark:text-green-300">
                          Completed
                        </span>
                      )}
                    </div>

                    {task.description && (
                      <p className="mt-1 whitespace-pre-wrap text-sm text-muted-foreground">
                        {task.description}
                      </p>
                    )}

                    <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-muted-foreground">
                      <span className="flex items-center gap-1">
                        <CalendarDays className="h-3.5 w-3.5" />
                        {formatDate(task.dueDate)}
                      </span>

                      {task.application && (
                        <span>
                          {task.application.roleTitle} · {task.application.companyName}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-1">
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => void handleCalendarDownload(task)}
                      title="Download calendar event"
                    >
                      <Download className="h-4 w-4" />
                    </Button>

                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => openEditDialog(task)}
                      title="Edit task"
                    >
                      <Pencil className="h-4 w-4" />
                    </Button>

                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => setDeleteTarget(task)}
                      title="Delete task"
                    >
                      <Trash2 className="h-4 w-4 text-destructive" />
                    </Button>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
      {/* Create / Edit dialog */}
      <Dialog
        open={dialogOpen}
        onClose={closeDialog}
        title={editingTask ? 'Edit Task' : 'Create Task'}
        description={
          editingTask
            ? 'Update the details of this task.'
            : 'Add a task to keep your job search on track.'
        }
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="mb-1 block text-sm font-medium">Task title</label>
            <Input
              value={form.title}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, title: e.target.value }))
              }
              placeholder="e.g. Prepare for technical interview"
              maxLength={200}
              required
            />
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium">
              Description
            </label>
            <Textarea
              value={form.description}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, description: e.target.value }))
              }
              placeholder="Add notes or details..."
              rows={3}
            />
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium">
              Related application
            </label>
            <Select
              value={form.applicationId}
              onChange={(e) =>
                setForm((prev) => ({
                  ...prev,
                  applicationId: e.target.value,
                }))
              }
            >
              <option value="">No linked application</option>
              {applications.map((application) => (
                <option key={application.id} value={application.id}>
                  {application.roleTitle} — {application.companyName}
                </option>
              ))}
            </Select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-sm font-medium">Due date</label>
              <Input
                type="date"
                value={form.dueDate}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, dueDate: e.target.value }))
                }
              />
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium">Priority</label>
              <Select
                value={form.priority}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    priority: e.target.value as TaskPriority,
                  }))
                }
              >
                {PRIORITIES.map((priority) => (
                <option key={priority} value={priority}>
                    {priority}
                  </option>
                ))}
              </Select>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={closeDialog}
              disabled={saving}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              {saving
                ? 'Saving...'
                : editingTask
                  ? 'Save Changes'
                  : 'Create Task'}
            </Button>
          </div>
        </form>
      </Dialog>

      {/* Delete confirmation */}
      <ConfirmDialog
        open={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title="Delete Task"
        message={`Are you sure you want to delete "${deleteTarget?.title}"?`}
        confirmLabel="Delete"
        loading={deleting}
      />
    </AppShell>
  );
}