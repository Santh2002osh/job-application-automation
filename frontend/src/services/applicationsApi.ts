import axios from 'axios';
import type {
  AIStatus,
  Application,
  ApplicationStatus,
  EmailStatus,
  WorkflowStatus,
} from '../types/application';

const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000/api/v1'
).replace(/\/+$/, '');

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 20000,
});

export interface BackendApplicationResponse {
  id: string;
  applicant_name: string;
  applicant_email: string;
  company_name: string;
  job_role: string;
  job_description: string;
  resume_storage_path: string | null;
  resume_file_name: string | null;
  workflow_status: WorkflowStatus;
  application_status: ApplicationStatus;
  fit_score: number | null;
  ai_analysis: string | null;
  strengths: string[];
  missing_skills: string[];
  cover_letter: string | null;
  ai_status: AIStatus;
  email_status: EmailStatus;
  report_storage_path: string | null;
  created_at: string;
  updated_at: string;
}

export interface BackendApplicationCreatePayload {
  applicant_name: string;
  applicant_email: string;
  company_name: string;
  job_role: string;
  job_description: string;
}

export interface BackendResumeUploadResponse {
  application_id: string;
  resume_file_name: string;
  resume_storage_path: string;
  file_size_bytes: number;
}

export interface BackendN8nTriggerResponse {
  application_id: string;
  workflow_status: WorkflowStatus;
  ai_status: AIStatus;
  message: string;
}

export function mapBackendApplication(
  dto: BackendApplicationResponse,
): Application {
  return {
    id: dto.id,
    applicantName: dto.applicant_name,
    applicantEmail: dto.applicant_email,
    companyName: dto.company_name,
    jobTitle: dto.job_role,
    jobDescription: dto.job_description,
    fitScore: dto.fit_score,
    aiStatus: dto.ai_status,
    emailStatus: dto.email_status,
    applicationStatus: dto.application_status,
    workflowStatus: dto.workflow_status,
    resumeFileName: dto.resume_file_name,
    resumeStoragePath: dto.resume_storage_path,
    aiAnalysis: dto.ai_analysis,
    strengths: dto.strengths ?? [],
    missingSkills: dto.missing_skills ?? [],
    coverLetter: dto.cover_letter,
    reportStoragePath: dto.report_storage_path,
    createdAt: dto.created_at,
    updatedAt: dto.updated_at,
  };
}

export function extractApiErrorMessage(
  error: unknown,
  fallback = 'An unexpected error occurred.',
): string {
  if (axios.isAxiosError(error)) {
    const detail = error.response?.data?.detail;
    if (typeof detail === 'string' && detail.trim()) {
      return detail;
    }
    if (Array.isArray(detail) && detail.length > 0) {
      const first = detail[0];
      if (first && typeof first.msg === 'string') {
        return first.msg;
      }
    }
    if (error.message) {
      return error.message;
    }
  }
  if (error instanceof Error && error.message) {
    return error.message;
  }
  return fallback;
}

export async function fetchApplications(
  skip = 0,
  limit = 100,
): Promise<Application[]> {
  const { data } = await apiClient.get<BackendApplicationResponse[]>(
    '/applications/',
    { params: { skip, limit } },
  );
  return data.map(mapBackendApplication);
}

export async function fetchApplicationById(
  applicationId: string,
): Promise<Application> {
  const { data } = await apiClient.get<BackendApplicationResponse>(
    `/applications/${applicationId}`,
  );
  return mapBackendApplication(data);
}

export async function createApplication(
  payload: BackendApplicationCreatePayload,
): Promise<Application> {
  const { data } = await apiClient.post<BackendApplicationResponse>(
    '/applications/',
    payload,
  );
  return mapBackendApplication(data);
}

export async function updateApplication(
  applicationId: string,
  payload: Partial<
    BackendApplicationCreatePayload & { application_status: ApplicationStatus }
  >,
): Promise<Application> {
  const { data } = await apiClient.patch<BackendApplicationResponse>(
    `/applications/${applicationId}`,
    payload,
  );
  return mapBackendApplication(data);
}

export async function uploadApplicationResume(
  applicationId: string,
  file: File,
): Promise<BackendResumeUploadResponse> {
  const formData = new FormData();
  formData.append('file', file);

  const { data } = await apiClient.post<BackendResumeUploadResponse>(
    `/applications/${applicationId}/resume`,
    formData,
  );
  return data;
}

export async function submitApplicationToN8n(
  applicationId: string,
): Promise<BackendN8nTriggerResponse> {
  const { data } = await apiClient.post<BackendN8nTriggerResponse>(
    `/applications/${applicationId}/submit-to-n8n`,
  );
  return data;
}
