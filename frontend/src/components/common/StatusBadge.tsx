import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Loader2,
  Mail,
  MailCheck,
  MailX,
  Send,
} from 'lucide-react';
import type { AIStatus, EmailStatus } from '../../types/application';

export function AIStatusBadge({ status }: { status: AIStatus }) {
  const styles: Record<AIStatus, { label: string; classes: string; icon: JSX.Element }> = {
    completed: {
      label: 'Completed',
      classes: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
      icon: <CheckCircle2 className="h-3.5 w-3.5" />,
    },
    processing: {
      label: 'Processing',
      classes: 'bg-blue-50 text-blue-700 ring-blue-200',
      icon: <Loader2 className="h-3.5 w-3.5 animate-spin" />,
    },
    pending: {
      label: 'Pending',
      classes: 'bg-amber-50 text-amber-700 ring-amber-200',
      icon: <Clock className="h-3.5 w-3.5" />,
    },
    failed: {
      label: 'Failed',
      classes: 'bg-rose-50 text-rose-700 ring-rose-200',
      icon: <AlertCircle className="h-3.5 w-3.5" />,
    },
  };

  const current = styles[status];

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${current.classes}`}
    >
      {current.icon}
      {current.label}
    </span>
  );
}

export function EmailStatusBadge({ status }: { status: EmailStatus }) {
  const styles: Record<EmailStatus, { label: string; classes: string; icon: JSX.Element }> = {
    sent: {
      label: 'Sent',
      classes: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
      icon: <MailCheck className="h-3.5 w-3.5" />,
    },
    queued: {
      label: 'Queued',
      classes: 'bg-indigo-50 text-indigo-700 ring-indigo-200',
      icon: <Send className="h-3.5 w-3.5" />,
    },
    not_sent: {
      label: 'Not Sent',
      classes: 'bg-slate-100 text-slate-600 ring-slate-200',
      icon: <Mail className="h-3.5 w-3.5" />,
    },
    failed: {
      label: 'Failed',
      classes: 'bg-rose-50 text-rose-700 ring-rose-200',
      icon: <MailX className="h-3.5 w-3.5" />,
    },
  };

  const current = styles[status];

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${current.classes}`}
    >
      {current.icon}
      {current.label}
    </span>
  );
}

export function FitScoreBadge({ score }: { score: number | null }) {
  if (score === null) {
    return (
      <span className="inline-flex items-center rounded-md bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-500">
        Pending
      </span>
    );
  }

  let colorClasses = 'bg-rose-50 text-rose-700 ring-rose-200';
  if (score >= 85) {
    colorClasses = 'bg-emerald-50 text-emerald-700 ring-emerald-200';
  } else if (score >= 70) {
    colorClasses = 'bg-navy-50 text-navy-800 ring-navy-200';
  } else if (score >= 50) {
    colorClasses = 'bg-amber-50 text-amber-700 ring-amber-200';
  }

  return (
    <span
      className={`inline-flex items-center rounded-md px-2.5 py-1 text-xs font-semibold ring-1 ring-inset ${colorClasses}`}
    >
      {score}% Match
    </span>
  );
}
