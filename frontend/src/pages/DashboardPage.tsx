import {
  AlertCircle,
  Briefcase,
  CheckCircle2,
  Loader2,
  MailCheck,
  RefreshCw,
  TrendingUp,
} from 'lucide-react';
import { StatCard } from '../components/common/StatCard';
import { RecentApplicationsTable } from '../components/dashboard/RecentApplicationsTable';
import { useApplications } from '../contexts/ApplicationsContext';

export function DashboardPage() {
  const { applications, loading, error, refreshApplications } = useApplications();

  const totalApplications = applications.length;
  const completedApps = applications.filter((a) => a.aiStatus === 'completed');
  const scoredApps = applications.filter((a) => a.fitScore !== null);
  const averageFitScore =
    scoredApps.length > 0
      ? Math.round(
          scoredApps.reduce((sum, a) => sum + (a.fitScore ?? 0), 0) /
            scoredApps.length,
        )
      : 0;
  const emailsSent = applications.filter((a) => a.emailStatus === 'sent').length;
  const recentApplications = applications.slice(0, 5);

  return (
    <div className="space-y-6">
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

      {loading && applications.length === 0 ? (
        <div className="flex items-center justify-center rounded-xl border border-slate-200 bg-white py-16 text-sm text-slate-500">
          <Loader2 className="mr-2 h-5 w-5 animate-spin text-navy-700" />
          Loading dashboard metrics...
        </div>
      ) : (
        <>
          <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              title="Total Applications"
              value={totalApplications}
              subtitle="Active pipeline submissions"
              icon={<Briefcase className="h-5 w-5" />}
            />
            <StatCard
              title="Average Job Fit Score"
              value={scoredApps.length > 0 ? `${averageFitScore}%` : '--'}
              subtitle={`Across ${scoredApps.length} scored applications`}
              icon={<TrendingUp className="h-5 w-5" />}
            />
            <StatCard
              title="Successful AI Analyses"
              value={completedApps.length}
              subtitle={`${totalApplications - completedApps.length} pending or in progress`}
              icon={<CheckCircle2 className="h-5 w-5" />}
            />
            <StatCard
              title="Emails Sent"
              value={emailsSent}
              subtitle="Automated outreach delivered"
              icon={<MailCheck className="h-5 w-5" />}
            />
          </section>

          <RecentApplicationsTable applications={recentApplications} />
        </>
      )}
    </div>
  );
}
