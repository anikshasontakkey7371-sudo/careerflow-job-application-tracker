
'use client';

import { useState } from 'react';
import { AppShell } from '@/components/layout/app-shell';
import { getToken, setToken } from '@/lib/api';
import {
  Settings,
  Shield,
  Palette,
  Info,
  Save,
  LogOut,
  CheckCircle2,
} from 'lucide-react';

export default function SettingsPage() {
  const [theme, setTheme] = useState('dark');
  const [message, setMessage] = useState('');

  const handleThemeChange = (value: string) => {
    setTheme(value);
    document.documentElement.classList.toggle('dark', value === 'dark');
    localStorage.setItem('theme', value);
    setMessage('Theme preference updated.');
  };

  const handleSave = () => {
    localStorage.setItem('theme', theme);
    setMessage('Settings saved successfully.');
  };

  const handleLogout = () => {
    setToken(null);
    window.location.href = '/login';
  };

  return (
    <AppShell>
      <div className="mx-auto max-w-4xl space-y-6">
        <div>
          <div className="mb-2 flex items-center gap-2 text-primary">
            <Settings className="h-6 w-6" />
            <span className="text-sm font-semibold">PREFERENCES</span>
          </div>
          <h1 className="text-3xl font-bold">Settings</h1>
          <p className="mt-2 text-muted-foreground">
            Manage your application preferences and account options.
          </p>
        </div>

        {message && (
          <div className="flex items-center gap-2 rounded-lg border border-green-500/30 bg-green-500/10 p-4 text-sm text-green-400">
            <CheckCircle2 className="h-5 w-5" />
            {message}
          </div>
        )}

        <section className="rounded-xl border border-border bg-card p-6">
          <div className="mb-5 flex items-center gap-3">
            <Palette className="h-5 w-5 text-primary" />
            <div>
              <h2 className="font-semibold">Appearance</h2>
              <p className="text-sm text-muted-foreground">
                Choose your preferred application theme.
              </p>
            </div>
          </div>

          <label className="mb-2 block text-sm font-medium">Theme</label>
          <select
            value={theme}
            onChange={(e) => handleThemeChange(e.target.value)}
            className="w-full rounded-lg border border-input bg-background p-3 text-foreground outline-none focus:ring-2 focus:ring-primary sm:max-w-xs"
          >
            <option value="dark">Dark</option>
            <option value="light">Light</option>
          </select>
        </section>

        <section className="rounded-xl border border-border bg-card p-6">
          <div className="mb-4 flex items-center gap-3">
            <Shield className="h-5 w-5 text-primary" />
            <div>
              <h2 className="font-semibold">Account & Security</h2>
              <p className="text-sm text-muted-foreground">
                Manage your current login session.
              </p>
            </div>
          </div>

          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div>
              <p className="font-medium">Sign out</p>
              <p className="text-sm text-muted-foreground">
                Sign out of your CareerFlow account on this device.
              </p>
            </div>
            <button
              onClick={handleLogout}
              className="flex items-center justify-center gap-2 rounded-lg border border-red-500/30 px-4 py-2 text-sm font-medium text-red-400 transition-colors hover:bg-red-500/10"
            >
              <LogOut className="h-4 w-4" />
              Sign out
            </button>
          </div>
        </section>

        <section className="rounded-xl border border-border bg-card p-6">
          <div className="mb-3 flex items-center gap-3">
            <Info className="h-5 w-5 text-primary" />
            <h2 className="font-semibold">About CareerFlow</h2>
          </div>
          <p className="text-sm leading-relaxed text-muted-foreground">
            CareerFlow is a job application tracking portal that helps you
            organize applications, manage tasks and contacts, track progress,
            and compare resumes with job descriptions.
          </p>
          <p className="mt-3 text-xs text-muted-foreground">
            Application Version: 1.0.0
          </p>
        </section>

        <button
          onClick={handleSave}
          className="flex items-center gap-2 rounded-xl bg-primary px-6 py-3 font-semibold text-primary-foreground transition-opacity hover:opacity-90"
        >
          <Save className="h-5 w-5" />
          Save Settings
        </button>
      </div>
    </AppShell>
  );
}
