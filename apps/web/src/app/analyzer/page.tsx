
'use client';

import { useState } from 'react';
import { analyzeWithNlp } from '@/lib/api';
import { AppShell } from '@/components/layout/app-shell';
import {
  Sparkles,
  FileText,
  Target,
  CheckCircle2,
  AlertCircle,
  Loader2,
} from 'lucide-react';

interface AnalysisResult {
  extracted_skills: string[];
  keywords: string[];
  qualifications: string[];
  matching_keywords: string[];
  missing_keywords: string[];
  match_score: number | null;
  disclaimer: string;
}

export default function AnalyzerPage() {
  const [jobDescription, setJobDescription] = useState('');
  const [resumeText, setResumeText] = useState('');
  const [result, setResult] = useState<AnalysisResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleAnalyze = async () => {
    if (jobDescription.trim().length < 10) {
      setError('Please enter a job description of at least 10 characters.');
      return;
    }

    if (!resumeText.trim()) {
      setError('Please paste your resume text before analyzing.');
      return;
    }

    setLoading(true);
    setError('');
    setResult(null);

    try {
      const data = await analyzeWithNlp(jobDescription, resumeText);
      setResult(data as AnalysisResult);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to analyze. Please check that the NLP service is running.',
      );
    } finally {
      setLoading(false);
    }
  };

  const Section = ({
    title,
    items,
    color,
  }: {
    title: string;
    items: string[];
    color: string;
  }) => (
    <div className="rounded-xl border border-border bg-card p-5">
      <h3 className="mb-4 font-semibold">{title}</h3>
      {items.length === 0 ? (
        <p className="text-sm text-muted-foreground">No items found.</p>
      ) : (
        <div className="flex flex-wrap gap-2">
          {items.map((item, index) => (
            <span
              key={`${item}-${index}`}
              className={`rounded-full px-3 py-1.5 text-xs font-medium ${color}`}
            >
              {item}
            </span>
          ))}
        </div>
      )}
    </div>
  );

  return (
    <AppShell>
      <div className="mx-auto max-w-6xl space-y-6">
        <div>
          <div className="mb-2 flex items-center gap-2 text-primary">
            <Sparkles className="h-6 w-6" />
            <span className="text-sm font-semibold">AI CAREER TOOLS</span>
          </div>
          <h1 className="text-3xl font-bold tracking-tight">
            Resume & JD Analyzer
          </h1>
          <p className="mt-2 text-muted-foreground">
            Compare your resume with a job description and identify matching
            and missing keywords.
          </p>
        </div>

        <div className="grid gap-5 lg:grid-cols-2">
          <div className="rounded-xl border border-border bg-card p-5">
            <div className="mb-4 flex items-center gap-2">
              <FileText className="h-5 w-5 text-primary" />
              <h2 className="font-semibold">Job Description</h2>
            </div>
            <textarea
              value={jobDescription}
              onChange={(e) => setJobDescription(e.target.value)}
              placeholder="Paste the complete job description here..."
              rows={12}
              className="w-full resize-y rounded-lg border border-input bg-background p-4 text-sm text-foreground outline-none placeholder:text-muted-foreground focus:ring-2 focus:ring-primary"
            />
            <p className="mt-2 text-xs text-muted-foreground">
              {jobDescription.length} characters
            </p>
          </div>

          <div className="rounded-xl border border-border bg-card p-5">
            <div className="mb-4 flex items-center gap-2">
              <FileText className="h-5 w-5 text-primary" />
              <h2 className="font-semibold">Your Resume</h2>
            </div>
            <textarea
              value={resumeText}
              onChange={(e) => setResumeText(e.target.value)}
              placeholder="Paste your resume text here..."
              rows={12}
              className="w-full resize-y rounded-lg border border-input bg-background p-4 text-sm text-foreground outline-none placeholder:text-muted-foreground focus:ring-2 focus:ring-primary"
            />
            <p className="mt-2 text-xs text-muted-foreground">
              {resumeText.length} characters
            </p>
          </div>
        </div>

        {error && (
          <div className="flex items-center gap-2 rounded-lg border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-400">
            <AlertCircle className="h-5 w-5 shrink-0" />
            {error}
          </div>
        )}

        <button
          onClick={handleAnalyze}
          disabled={loading}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-primary px-6 py-3 font-semibold text-primary-foreground transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
        >
          {loading ? (
            <>
              <Loader2 className="h-5 w-5 animate-spin" />
              Analyzing...
            </>
          ) : (
            <>
              <Sparkles className="h-5 w-5" />
              Analyze Resume
            </>
          )}
        </button>

        {result && (
          <div className="space-y-5">
            <div className="rounded-xl border border-border bg-card p-6">
              <div className="flex flex-col items-center gap-4 sm:flex-row">
                <div className="flex h-24 w-24 shrink-0 flex-col items-center justify-center rounded-full border-4 border-primary/50 bg-primary/10">
                  <span className="text-3xl font-bold text-primary">
                    {result.match_score ?? '--'}%
                  </span>
                  <span className="text-[10px] text-muted-foreground">
                    MATCH
                  </span>
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <Target className="h-5 w-5 text-primary" />
                    <h2 className="text-xl font-bold">Analysis Results</h2>
                  </div>
                  <p className="mt-2 text-sm text-muted-foreground">
                    Keyword overlap between your resume and the job description.
                    Use the missing keywords as a guide to review your resume
                    for relevant experience.
                  </p>
                </div>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <div className="rounded-xl border border-border bg-card p-5">
                <p className="text-sm text-muted-foreground">Matching terms</p>
                <p className="mt-2 text-3xl font-bold text-green-400">
                  {result.matching_keywords.length}
                </p>
              </div>
              <div className="rounded-xl border border-border bg-card p-5">
                <p className="text-sm text-muted-foreground">Missing terms</p>
                <p className="mt-2 text-3xl font-bold text-orange-400">
                  {result.missing_keywords.length}
                </p>
              </div>
              <div className="rounded-xl border border-border bg-card p-5">
                <p className="text-sm text-muted-foreground">Extracted skills</p>
                <p className="mt-2 text-3xl font-bold text-primary">
                  {result.extracted_skills.length}
                </p>
              </div>
            </div>

            <div className="grid gap-5 md:grid-cols-2">
              <Section
                title="Matching Keywords"
                items={result.matching_keywords}
                color="bg-green-500/10 text-green-400"
              />
              <Section
                title="Missing Keywords"
                items={result.missing_keywords}
                color="bg-orange-500/10 text-orange-400"
              />
              <Section
                title="Extracted Technical Skills"
                items={result.extracted_skills}
                color="bg-blue-500/10 text-blue-400"
              />
              <Section
                title="Important JD Keywords"
                items={result.keywords}
                color="bg-purple-500/10 text-purple-400"
              />
            </div>

            <div className="rounded-xl border border-border bg-card p-5">
              <div className="mb-3 flex items-center gap-2">
                <CheckCircle2 className="h-5 w-5 text-primary" />
                <h3 className="font-semibold">Qualifications Found</h3>
              </div>
              {result.qualifications.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  No qualifications were identified.
                </p>
              ) : (
                <ul className="list-disc space-y-2 pl-5 text-sm text-muted-foreground">
                  {result.qualifications.map((item, index) => (
                    <li key={index}>{item}</li>
                  ))}
                </ul>
              )}
            </div>

            <p className="rounded-lg bg-muted/50 p-4 text-xs leading-relaxed text-muted-foreground">
              Disclaimer: {result.disclaimer}
            </p>
          </div>
        )}
      </div>
    </AppShell>
  );
}
