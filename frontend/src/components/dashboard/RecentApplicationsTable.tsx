import { ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { Application } from '../../types/application';
import { AIStatusBadge, EmailStatusBadge, FitScoreBadge } from '../common/StatusBadge';

interface RecentApplicationsTableProps {
  applications: Application[];
}

export function RecentApplicationsTable({
  applications,
}: RecentApplicationsTableProps) {
  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
      <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
        <div>
          <h2 className="text-base font-semibold text-navy-950">
            Recent Applications
          </h2>
          <p className="text-xs text-slate-500">
            Latest candidate submissions and workflow outcomes
          </p>
        </div>
        <Link
          to="/applications"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-navy-700 hover:text-navy-900"
        >
          View all
          <ArrowRight className="h-4 w-4" />
        </Link>
      </div>

      <div className="overflow-x-auto">
        <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
          <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
            <tr>
              <th className="px-6 py-3">Applicant</th>
              <th className="px-6 py-3">Company &amp; Role</th>
              <th className="px-6 py-3">Fit Score</th>
              <th className="px-6 py-3">AI Status</th>
              <th className="px-6 py-3">Email</th>
              <th className="px-6 py-3 text-right">Details</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 bg-white">
            {applications.map((app) => (
              <tr key={app.id} className="transition hover:bg-slate-50/80">
                <td className="whitespace-nowrap px-6 py-4">
                  <div className="font-medium text-navy-950">
                    {app.applicantName}
                  </div>
                  <div className="text-xs text-slate-500">
                    {app.applicantEmail}
                  </div>
                </td>
                <td className="px-6 py-4">
                  <div className="font-medium text-slate-900">
                    {app.companyName}
                  </div>
                  <div className="text-xs text-slate-500">{app.jobTitle}</div>
                </td>
                <td className="whitespace-nowrap px-6 py-4">
                  <FitScoreBadge score={app.fitScore} />
                </td>
                <td className="whitespace-nowrap px-6 py-4">
                  <AIStatusBadge status={app.aiStatus} />
                </td>
                <td className="whitespace-nowrap px-6 py-4">
                  <EmailStatusBadge status={app.emailStatus} />
                </td>
                <td className="whitespace-nowrap px-6 py-4 text-right">
                  <Link
                    to={`/applications/${app.id}`}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-navy-800 transition hover:border-navy-300 hover:bg-navy-50"
                  >
                    Open
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
