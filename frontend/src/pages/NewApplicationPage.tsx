import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Loader2,
  Send,
} from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ResumeUpload } from '../components/resume/ResumeUpload';
import { useApplications } from '../contexts/ApplicationsContext';
import { extractApiErrorMessage } from '../services/applicationsApi';

interface FormErrors {
  applicantName?: string;
  applicantEmail?: string;
  companyName?: string;
  jobTitle?: string;
  jobDescription?: string;
  resumeFile?: string;
}

export function NewApplicationPage() {
  const { addApplication } = useApplications();
  const navigate = useNavigate();

  const [applicantName, setApplicantName] = useState('');
  const [applicantEmail, setApplicantEmail] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [jobTitle, setJobTitle] = useState('');
  const [jobDescription, setJobDescription] = useState('');
  const [resumeFile, setResumeFile] = useState<File | null>(null);
  const [errors, setErrors] = useState<FormErrors>({});

  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [createdAppId, setCreatedAppId] = useState<string | null>(null);
  const [automationWarning, setAutomationWarning] = useState<string | null>(
    null,
  );
  const [savedAppId, setSavedAppId] = useState<string | null>(null);

  const validate = (): boolean => {
    const nextErrors: FormErrors = {};

    if (applicantName.trim().length < 2) {
      nextErrors.applicantName =
        'Applicant name must be at least 2 characters.';
    }
    if (!applicantEmail.trim()) {
      nextErrors.applicantEmail = 'Email address is required.';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(applicantEmail.trim())) {
      nextErrors.applicantEmail = 'Enter a valid email address.';
    }
    if (!companyName.trim()) {
      nextErrors.companyName = 'Company name is required.';
    }
    if (!jobTitle.trim()) {
      nextErrors.jobTitle = 'Job title is required.';
    }
    if (jobDescription.trim().length < 20) {
      nextErrors.jobDescription =
        'Please provide a job description (at least 20 characters).';
    }
    if (!resumeFile) {
      nextErrors.resumeFile = 'Please upload a valid resume PDF file.';
    }

    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (submitting || !validate() || !resumeFile) return;

    setSubmitting(true);
    setSubmitError(null);
    setAutomationWarning(null);

    try {
      const result = await addApplication(
        {
          applicantName,
          applicantEmail,
          companyName,
          jobTitle,
          jobDescription,
          resumeFile,
        },
        createdAppId,
      );

      if (result.automationWarning) {
        setSavedAppId(result.application.id);
        setAutomationWarning(result.automationWarning);
        return;
      }

      navigate(`/applications/${result.application.id}`);
    } catch (err) {
      const maybeId = (err as { createdApplicationId?: string })
        .createdApplicationId;
      if (maybeId) {
        setCreatedAppId(maybeId);
      }
      setSubmitError(
        extractApiErrorMessage(
          err,
          'Failed to submit application. Please try again.',
        ),
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <Link
        to="/applications"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-navy-700 hover:text-navy-950"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to Applications
      </Link>

      {automationWarning && savedAppId && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          <div className="flex items-start gap-3">
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" />
            <div className="flex-1">
              <p className="font-semibold">
                Application &amp; Resume Saved
              </p>
              <p className="mt-1 text-amber-800">{automationWarning}</p>
              <Link
                to={`/applications/${savedAppId}`}
                className="mt-3 inline-flex items-center rounded-lg bg-navy-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-navy-800"
              >
                View Application Details
              </Link>
            </div>
          </div>
        </div>
      )}

      {submitError && (
        <div className="flex items-start gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-900">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
          <div>
            <p className="font-semibold">Submission failed</p>
            <p className="mt-0.5">{submitError}</p>
          </div>
        </div>
      )}

      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <div className="border-b border-slate-200 pb-5">
          <h2 className="text-lg font-semibold text-navy-950">
            Submit New Job Application
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            Enter candidate and role details along with a PDF resume. Your
            application will be saved, the PDF uploaded to storage, and n8n
            automation triggered when configured.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="mt-6 space-y-5" noValidate>
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            <div>
              <label
                htmlFor="applicantName"
                className="block text-sm font-medium text-navy-950"
              >
                Applicant Name <span className="text-rose-600">*</span>
              </label>
              <input
                id="applicantName"
                type="text"
                disabled={submitting || Boolean(savedAppId)}
                value={applicantName}
                onChange={(e) => {
                  setApplicantName(e.target.value);
                  setErrors((prev) => ({ ...prev, applicantName: undefined }));
                }}
                placeholder="e.g. Aarav Sharma"
                className="mt-1.5 w-full rounded-lg border border-slate-200 px-3.5 py-2 text-sm text-navy-950 placeholder:text-slate-400 focus:border-navy-500 focus:outline-none focus:ring-2 focus:ring-navy-500/20 disabled:bg-slate-50"
              />
              {errors.applicantName && (
                <p className="mt-1 text-xs font-medium text-rose-600">
                  {errors.applicantName}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="applicantEmail"
                className="block text-sm font-medium text-navy-950"
              >
                Email <span className="text-rose-600">*</span>
              </label>
              <input
                id="applicantEmail"
                type="email"
                disabled={submitting || Boolean(savedAppId)}
                value={applicantEmail}
                onChange={(e) => {
                  setApplicantEmail(e.target.value);
                  setErrors((prev) => ({ ...prev, applicantEmail: undefined }));
                }}
                placeholder="e.g. aarav@example.com"
                className="mt-1.5 w-full rounded-lg border border-slate-200 px-3.5 py-2 text-sm text-navy-950 placeholder:text-slate-400 focus:border-navy-500 focus:outline-none focus:ring-2 focus:ring-navy-500/20 disabled:bg-slate-50"
              />
              {errors.applicantEmail && (
                <p className="mt-1 text-xs font-medium text-rose-600">
                  {errors.applicantEmail}
                </p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            <div>
              <label
                htmlFor="companyName"
                className="block text-sm font-medium text-navy-950"
              >
                Company Name <span className="text-rose-600">*</span>
              </label>
              <input
                id="companyName"
                type="text"
                disabled={submitting || Boolean(savedAppId)}
                value={companyName}
                onChange={(e) => {
                  setCompanyName(e.target.value);
                  setErrors((prev) => ({ ...prev, companyName: undefined }));
                }}
                placeholder="e.g. Stripe"
                className="mt-1.5 w-full rounded-lg border border-slate-200 px-3.5 py-2 text-sm text-navy-950 placeholder:text-slate-400 focus:border-navy-500 focus:outline-none focus:ring-2 focus:ring-navy-500/20 disabled:bg-slate-50"
              />
              {errors.companyName && (
                <p className="mt-1 text-xs font-medium text-rose-600">
                  {errors.companyName}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="jobTitle"
                className="block text-sm font-medium text-navy-950"
              >
                Job Title <span className="text-rose-600">*</span>
              </label>
              <input
                id="jobTitle"
                type="text"
                disabled={submitting || Boolean(savedAppId)}
                value={jobTitle}
                onChange={(e) => {
                  setJobTitle(e.target.value);
                  setErrors((prev) => ({ ...prev, jobTitle: undefined }));
                }}
                placeholder="e.g. Senior Backend Engineer"
                className="mt-1.5 w-full rounded-lg border border-slate-200 px-3.5 py-2 text-sm text-navy-950 placeholder:text-slate-400 focus:border-navy-500 focus:outline-none focus:ring-2 focus:ring-navy-500/20 disabled:bg-slate-50"
              />
              {errors.jobTitle && (
                <p className="mt-1 text-xs font-medium text-rose-600">
                  {errors.jobTitle}
                </p>
              )}
            </div>
          </div>

          <div>
            <label
              htmlFor="jobDescription"
              className="block text-sm font-medium text-navy-950"
            >
              Job Description <span className="text-rose-600">*</span>
            </label>
            <textarea
              id="jobDescription"
              rows={5}
              disabled={submitting || Boolean(savedAppId)}
              value={jobDescription}
              onChange={(e) => {
                setJobDescription(e.target.value);
                setErrors((prev) => ({ ...prev, jobDescription: undefined }));
              }}
              placeholder="Paste the full job description and key requirements..."
              className="mt-1.5 w-full rounded-lg border border-slate-200 px-3.5 py-2.5 text-sm text-navy-950 placeholder:text-slate-400 focus:border-navy-500 focus:outline-none focus:ring-2 focus:ring-navy-500/20 disabled:bg-slate-50"
            />
            {errors.jobDescription && (
              <p className="mt-1 text-xs font-medium text-rose-600">
                {errors.jobDescription}
              </p>
            )}
          </div>

          <ResumeUpload
            file={resumeFile}
            error={errors.resumeFile}
            onFileSelect={(selected, validationError) => {
              setResumeFile(selected);
              setErrors((prev) => ({ ...prev, resumeFile: validationError }));
            }}
          />

          <div className="flex items-center justify-end gap-3 border-t border-slate-200 pt-5">
            <Link
              to="/applications"
              className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
            >
              Cancel
            </Link>
            <button
              type="submit"
              disabled={submitting || Boolean(savedAppId)}
              className="inline-flex items-center gap-2 rounded-lg bg-navy-900 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-navy-800 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Submitting...
                </>
              ) : (
                <>
                  <Send className="h-4 w-4" />
                  Submit Application
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
