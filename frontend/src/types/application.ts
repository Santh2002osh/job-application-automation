export type AIStatus = 'pending' | 'processing' | 'completed' | 'failed';

export type EmailStatus = 'not_sent' | 'queued' | 'sent' | 'failed';

export type ApplicationStatus =
  | 'draft'
  | 'applied'
  | 'interview'
  | 'offer'
  | 'rejected'
  | 'withdrawn';

export type WorkflowStatus = 'received' | 'processing' | 'completed' | 'failed';

export interface Application {
  id: string;
  applicantName: string;
  applicantEmail: string;
  companyName: string;
  jobTitle: string;
  jobDescription: string;
  fitScore: number | null;
  aiStatus: AIStatus;
  emailStatus: EmailStatus;
  applicationStatus: ApplicationStatus;
  workflowStatus?: WorkflowStatus;
  resumeFileName: string | null;
  resumeStoragePath?: string | null;
  resumeFileSizeBytes?: number | null;
  aiAnalysis: string | null;
  strengths: string[];
  missingSkills: string[];
  coverLetter: string | null;
  reportFileName?: string | null;
  reportStoragePath?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CreateApplicationInput {
  applicantName: string;
  applicantEmail: string;
  companyName: string;
  jobTitle: string;
  jobDescription: string;
  resumeFile: File;
}
