import { ArrowUpRight, FileText } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { Application } from '../../types/application';
import { AIStatusBadge, EmailStatusBadge, FitScoreBadge } from '../common/StatusBadge';

interface ApplicationsTableProps {
  applications: Application[];
}

export function ApplicationsTable({ applications }: ApplicationsTableProps) {
  if (applications.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-slate-300 bg-white p-12 text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-slate-500">
          <FileText className="h-6 w-6" />
        </div>
        <h3 className="mt-4 text-sm font-semibold text-navy-950">
          No matching applications
        </h3>
        <p className="mt-1 text-sm text-slate-500">
          Adjust your search or status filters, or submit a new application.
        </p>
        <Link
          to="/applications/new"
          className="mt-5 inline-flex items-center rounded-lg bg-navy-900 px-4 py-2 text-sm font-medium text-white transition hover:bg-navy-800"
        >
          New Application
        </Link>
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
      <div className="overflow-x-auto">
        <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
          <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
            <tr>
              <th className="px-6 py-3.5">Applicant Name</th>
              <th className="px-6 py-3.5">Company</th>
              <th className="px-6 py-3.5">Job Title</th>
              <th className="px-6 py-3.5">Fit Score</th>
              <th className="px-6 py-3.5">AI Status</th>
              <th className="px-6 py-3.5">Email Status</th>
              <th className="px-6 py-3.5 text-right">Actions</th>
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
                <td className="whitespace-nowrap px-6 py-4 font-medium text-slate-900">
                  {app.companyName}
                </td>
                <td className="px-6 py-4 text-slate-700">{app.jobTitle}</td>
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
                    className="inline-flex items-center gap-1 rounded-lg bg-navy-50 px-3 py-1.5 text-xs font-semibold text-navy-800 transition hover:bg-navy-100"
                  >
                    View
                    <ArrowUpRight className="h-3.5 w-3.5" />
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
