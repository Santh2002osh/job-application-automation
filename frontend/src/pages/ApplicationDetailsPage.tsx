import {
  AlertTriangle,
  ArrowLeft,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Download,
  FileText,
  Loader2,
  RefreshCw,
  Sparkles,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  AIStatusBadge,
  EmailStatusBadge,
  FitScoreBadge,
} from '../components/common/StatusBadge';
import { useApplications } from '../contexts/ApplicationsContext';
import { downloadApplicationReportPdf } from '../utils/pdfReport';

function formatBytes(bytes?: number | null): string | null {
  if (!bytes) return null;
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function ApplicationDetailsPage() {
  const { id } = useParams<{ id: string }>();
  const { getApplicationById, refreshApplication } = useApplications();
  const [copiedCoverLetter, setCopiedCoverLetter] = useState(false);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const application = id ? getApplicationById(id) : undefined;

  useEffect(() => {
    if (!id) return;
    let active = true;
    setLoadingDetail(true);
    void refreshApplication(id).finally(() => {
      if (active) setLoadingDetail(false);
    });
    return () => {
      active = false;
    };
  }, [id, refreshApplication]);

  const handleRefresh = async () => {
    if (!id || refreshing) return;
    setRefreshing(true);
    await refreshApplication(id);
    setRefreshing(false);
  };

  if (loadingDetail && !application) {
    return (
      <div className="flex items-center justify-center rounded-xl border border-slate-200 bg-white py-16 text-sm text-slate-500">
        <Loader2 className="mr-2 h-5 w-5 animate-spin text-navy-700" />
        Loading application details...
      </div>
    );
  }

  if (!application) {
    return (
      <div className="mx-auto max-w-2xl rounded-xl border border-slate-200 bg-white p-10 text-center shadow-sm">
        <h2 className="text-lg font-semibold text-navy-950">
          Application not found
        </h2>
        <p className="mt-1 text-sm text-slate-500">
          The requested application record could not be found in the backend.
        </p>
        <Link
          to="/applications"
          className="mt-5 inline-flex items-center gap-1.5 rounded-lg bg-navy-900 px-4 py-2 text-sm font-medium text-white hover:bg-navy-800"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Applications
        </Link>
      </div>
    );
  }

  const isAiCompleted = application.aiStatus === 'completed';
  const formattedSize = formatBytes(application.resumeFileSizeBytes);

  const handleCopyCoverLetter = async () => {
    if (!application.coverLetter) return;
    await navigator.clipboard.writeText(application.coverLetter);
    setCopiedCoverLetter(true);
    setTimeout(() => setCopiedCoverLetter(false), 2000);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <Link
          to="/applications"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-navy-700 hover:text-navy-950"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Applications
        </Link>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => void handleRefresh()}
            disabled={refreshing}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-navy-800 shadow-sm transition hover:bg-slate-50 disabled:opacity-60"
          >
            <RefreshCw
              className={`h-4 w-4 ${refreshing ? 'animate-spin' : ''}`}
            />
            Refresh Status
          </button>

          <button
            type="button"
            disabled={!isAiCompleted}
            onClick={() => downloadApplicationReportPdf(application)}
            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold shadow-sm transition ${
              isAiCompleted
                ? 'bg-navy-900 text-white hover:bg-navy-800'
                : 'cursor-not-allowed border border-slate-200 bg-slate-100 text-slate-400'
            }`}
            title={
              isAiCompleted
                ? 'Download AI Report PDF'
                : 'Available once AI analysis completes'
            }
          >
            <Download className="h-4 w-4" />
            Download AI Report (PDF)
          </button>
        </div>
      </div>

      {/* Header Summary Card */}
      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-start">
          <div>
            <h2 className="text-xl font-bold text-navy-950">
              {application.jobTitle}
            </h2>
            <p className="mt-1 text-sm font-medium text-navy-700">
              {application.companyName}
            </p>
            <p className="mt-2 text-sm text-slate-600">
              Applicant:{' '}
              <span className="font-semibold text-navy-950">
                {application.applicantName}
              </span>{' '}
              ({application.applicantEmail})
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <FitScoreBadge score={application.fitScore} />
            <AIStatusBadge status={application.aiStatus} />
            <EmailStatusBadge status={application.emailStatus} />
          </div>
        </div>
      </div>

      {/* Pending / Non-completed notice */}
      {!isAiCompleted && (
        <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 px-5 py-4 text-sm text-amber-900">
          <Clock className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
          <div>
            <p className="font-semibold">
              AI Analysis{' '}
              {application.aiStatus === 'failed'
                ? 'Failed'
                : application.aiStatus === 'processing'
                  ? 'In Progress'
                  : 'Pending'}
            </p>
            <p className="mt-0.5 text-amber-800">
              {application.aiStatus === 'processing'
                ? 'The n8n AI workflow is processing this application. Click "Refresh Status" above to check for updated results.'
                : 'AI fit score, strengths, missing skills, and cover letter will appear here once the automation workflow completes.'}
            </p>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Left 2 columns: AI Analysis, Strengths/Missing Skills, Cover Letter */}
        <div className="space-y-6 lg:col-span-2">
          <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-navy-700" />
              <h3 className="text-base font-semibold text-navy-950">
                AI Analysis
              </h3>
            </div>
            <p className="mt-3 text-sm leading-relaxed text-slate-700">
              {application.aiAnalysis ??
                'AI evaluation has not been generated for this application yet.'}
            </p>
          </section>

          <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
            <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                <h3 className="text-base font-semibold text-navy-950">
                  Strengths
                </h3>
              </div>
              {application.strengths.length > 0 ? (
                <ul className="mt-3 space-y-2.5 text-sm text-slate-700">
                  {application.strengths.map((item) => (
                    <li key={item} className="flex items-start gap-2">
                      <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-500" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-3 text-sm text-slate-500">
                  Strengths will appear after AI analysis completes.
                </p>
              )}
            </section>

            <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
              <div className="flex items-center gap-2">
                <AlertTriangle className="h-5 w-5 text-amber-600" />
                <h3 className="text-base font-semibold text-navy-950">
                  Missing Skills
                </h3>
              </div>
              {application.missingSkills.length > 0 ? (
                <div className="mt-3 flex flex-wrap gap-2">
                  {application.missingSkills.map((skill) => (
                    <span
                      key={skill}
                      className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs font-medium text-amber-900"
                    >
                      {skill}
                    </span>
                  ))}
                </div>
              ) : (
                <p className="mt-3 text-sm text-slate-500">
                  Skill gaps will appear after AI analysis completes.
                </p>
              )}
            </section>
          </div>

          <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="flex items-center justify-between gap-3">
              <h3 className="text-base font-semibold text-navy-950">
                Personalized Cover Letter
              </h3>
              {application.coverLetter && (
                <button
                  type="button"
                  onClick={handleCopyCoverLetter}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-navy-800 transition hover:bg-slate-50"
                >
                  {copiedCoverLetter ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-600" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      Copy
                    </>
                  )}
                </button>
              )}
            </div>

            {application.coverLetter ? (
              <div className="mt-3 whitespace-pre-line rounded-lg border border-slate-200 bg-slate-50/70 p-4 text-sm leading-relaxed text-slate-700">
                {application.coverLetter}
              </div>
            ) : (
              <p className="mt-3 text-sm text-slate-500">
                A tailored cover letter will be generated once AI processing
                runs.
              </p>
            )}
          </section>
        </div>

        {/* Right column: Fit Score card, Resume PDF info, Job Description */}
        <div className="space-y-6">
          <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
            <h3 className="text-sm font-semibold uppercase tracking-wider text-slate-500">
              Job Fit Score
            </h3>
            <div className="mt-3 flex items-baseline gap-2">
              <span className="text-4xl font-bold text-navy-950">
                {application.fitScore !== null ? `${application.fitScore}%` : '--'}
              </span>
              <span className="text-xs text-slate-500">
                {application.fitScore !== null
                  ? 'out of 100%'
                  : 'Awaiting AI scoring'}
              </span>
            </div>
            <div className="mt-3 h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
              <div
                className="h-full rounded-full bg-navy-700 transition-all"
                style={{ width: `${application.fitScore ?? 0}%` }}
              />
            </div>
          </section>

          <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
            <h3 className="text-base font-semibold text-navy-950">
              Resume PDF Information
            </h3>
            <div className="mt-3 flex items-start gap-3 rounded-lg border border-slate-200 bg-slate-50 p-3.5">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-navy-100 text-navy-700">
                <FileText className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-navy-950">
                  {application.resumeFileName ?? 'No file attached'}
                </p>
                <p className="mt-0.5 text-xs text-slate-500">
                  {application.resumeFileName
                    ? formattedSize
                      ? `PDF Document · ${formattedSize}`
                      : 'Stored in private Supabase bucket'
                    : 'Pending upload'}
                </p>
              </div>
            </div>
          </section>

          <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
            <h3 className="text-base font-semibold text-navy-950">
              Job Description
            </h3>
            <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-slate-600">
              {application.jobDescription}
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}
