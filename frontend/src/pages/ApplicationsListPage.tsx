import {
  AlertCircle,
  Loader2,
  RefreshCw,
  Search,
  SlidersHorizontal,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { ApplicationsTable } from '../components/applications/ApplicationsTable';
import { useApplications } from '../contexts/ApplicationsContext';
import type { AIStatus, EmailStatus } from '../types/application';

export function ApplicationsListPage() {
  const { applications, loading, error, refreshApplications } = useApplications();
  const [searchQuery, setSearchQuery] = useState('');
  const [aiStatusFilter, setAiStatusFilter] = useState<'all' | AIStatus>('all');
  const [emailStatusFilter, setEmailStatusFilter] = useState<'all' | EmailStatus>('all');

  const filteredApplications = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();

    return applications.filter((app) => {
      const matchesQuery =
        !query ||
        app.applicantName.toLowerCase().includes(query) ||
        app.companyName.toLowerCase().includes(query) ||
        app.jobTitle.toLowerCase().includes(query) ||
        app.applicantEmail.toLowerCase().includes(query);

      const matchesAi =
        aiStatusFilter === 'all' || app.aiStatus === aiStatusFilter;
      const matchesEmail =
        emailStatusFilter === 'all' || app.emailStatus === emailStatusFilter;

      return matchesQuery && matchesAi && matchesEmail;
    });
  }, [applications, searchQuery, aiStatusFilter, emailStatusFilter]);

  return (
    <div className="space-y-5">
      {error && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-900">
          <div className="flex items-center gap-2.5">
            <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={() => void refreshApplications()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-white px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Retry
          </button>
        </div>
      )}

      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex flex-col gap-3 md:flex-row md:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by applicant name, company, or job title..."
              className="w-full rounded-lg border border-slate-200 bg-slate-50/50 py-2 pl-9 pr-3 text-sm text-navy-950 placeholder:text-slate-400 focus:border-navy-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-navy-500/20"
            />
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2">
              <SlidersHorizontal className="h-4 w-4 text-slate-400" />
              <select
                value={aiStatusFilter}
                onChange={(e) =>
                  setAiStatusFilter(e.target.value as 'all' | AIStatus)
                }
                aria-label="Filter by AI status"
                className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 focus:border-navy-500 focus:outline-none focus:ring-2 focus:ring-navy-500/20"
              >
                <option value="all">All AI Statuses</option>
                <option value="completed">Completed</option>
                <option value="processing">Processing</option>
                <option value="pending">Pending</option>
                <option value="failed">Failed</option>
              </select>
            </div>

            <select
              value={emailStatusFilter}
              onChange={(e) =>
                setEmailStatusFilter(e.target.value as 'all' | EmailStatus)
              }
              aria-label="Filter by Email status"
              className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 focus:border-navy-500 focus:outline-none focus:ring-2 focus:ring-navy-500/20"
            >
              <option value="all">All Email Statuses</option>
              <option value="sent">Sent</option>
              <option value="queued">Queued</option>
              <option value="not_sent">Not Sent</option>
              <option value="failed">Failed</option>
            </select>

            <button
              type="button"
              onClick={() => void refreshApplications()}
              disabled={loading}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-navy-800 transition hover:bg-slate-50 disabled:opacity-60"
            >
              <RefreshCw
                className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`}
              />
              Refresh
            </button>
          </div>
        </div>

        <p className="mt-3 text-xs text-slate-500">
          Showing{' '}
          <span className="font-semibold text-navy-950">
            {filteredApplications.length}
          </span>{' '}
          of{' '}
          <span className="font-semibold text-navy-950">
            {applications.length}
          </span>{' '}
          applications
        </p>
      </div>

      {loading && applications.length === 0 ? (
        <div className="flex items-center justify-center rounded-xl border border-slate-200 bg-white py-16 text-sm text-slate-500">
          <Loader2 className="mr-2 h-5 w-5 animate-spin text-navy-700" />
          Loading applications...
        </div>
      ) : (
        <ApplicationsTable applications={filteredApplications} />
      )}
    </div>
  );
}
