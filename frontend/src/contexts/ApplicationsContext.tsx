import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import {
  createApplication as createApplicationApi,
  extractApiErrorMessage,
  fetchApplicationById as fetchApplicationByIdApi,
  fetchApplications as fetchApplicationsApi,
  submitApplicationToN8n,
  uploadApplicationResume,
} from '../services/applicationsApi';
import type { Application, CreateApplicationInput } from '../types/application';

export interface SubmitApplicationResult {
  application: Application;
  automationWarning?: string;
}

interface ApplicationsContextValue {
  applications: Application[];
  loading: boolean;
  error: string | null;
  refreshApplications: () => Promise<void>;
  refreshApplication: (id: string) => Promise<Application | null>;
  addApplication: (
    input: CreateApplicationInput,
    existingApplicationId?: string | null,
  ) => Promise<SubmitApplicationResult>;
  getApplicationById: (id: string) => Application | undefined;
}

const ApplicationsContext = createContext<ApplicationsContextValue | undefined>(
  undefined,
);

export function ApplicationsProvider({ children }: { children: ReactNode }) {
  const [applications, setApplications] = useState<Application[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const upsertApplication = useCallback((updated: Application) => {
    setApplications((prev) => {
      const exists = prev.some((item) => item.id === updated.id);
      if (exists) {
        return prev.map((item) => (item.id === updated.id ? updated : item));
      }
      return [updated, ...prev];
    });
  }, []);

  const refreshApplications = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await fetchApplicationsApi();
      setApplications(list);
    } catch (err) {
      setError(
        extractApiErrorMessage(
          err,
          'Unable to load applications from backend API.',
        ),
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshApplications();
  }, [refreshApplications]);

  const refreshApplication = useCallback(
    async (id: string): Promise<Application | null> => {
      try {
        const latest = await fetchApplicationByIdApi(id);
        upsertApplication(latest);
        return latest;
      } catch {
        return null;
      }
    },
    [upsertApplication],
  );

  const addApplication = useCallback(
    async (
      input: CreateApplicationInput,
      existingApplicationId?: string | null,
    ): Promise<SubmitApplicationResult> => {
      let targetAppId = existingApplicationId ?? null;

      if (!targetAppId) {
        const created = await createApplicationApi({
          applicant_name: input.applicantName.trim(),
          applicant_email: input.applicantEmail.trim(),
          company_name: input.companyName.trim(),
          job_role: input.jobTitle.trim(),
          job_description: input.jobDescription.trim(),
        });
        targetAppId = created.id;
        upsertApplication(created);
      }

      try {
        await uploadApplicationResume(targetAppId, input.resumeFile);
      } catch (uploadErr) {
        const latest = await refreshApplication(targetAppId);
        const errMessage = extractApiErrorMessage(
          uploadErr,
          'Resume upload failed.',
        );
        const wrapped = new Error(errMessage) as Error & {
          createdApplicationId?: string;
        };
        wrapped.createdApplicationId = latest?.id ?? targetAppId;
        throw wrapped;
      }

      let automationWarning: string | undefined;
      try {
        await submitApplicationToN8n(targetAppId);
      } catch (n8nErr) {
        const reason = extractApiErrorMessage(
          n8nErr,
          'n8n webhook is not connected yet.',
        );
        automationWarning = `Application and resume were saved, but automation is not connected yet (${reason}).`;
      }

      const finalApp =
        (await refreshApplication(targetAppId)) ??
        applications.find((item) => item.id === targetAppId);

      if (!finalApp) {
        throw new Error('Application was created but could not be reloaded.');
      }

      return {
        application: finalApp,
        automationWarning,
      };
    },
    [applications, refreshApplication, upsertApplication],
  );

  const getApplicationById = useCallback(
    (id: string): Application | undefined =>
      applications.find((item) => item.id === id),
    [applications],
  );

  return (
    <ApplicationsContext.Provider
      value={{
        applications,
        loading,
        error,
        refreshApplications,
        refreshApplication,
        addApplication,
        getApplicationById,
      }}
    >
      {children}
    </ApplicationsContext.Provider>
  );
}

export function useApplications(): ApplicationsContextValue {
  const ctx = useContext(ApplicationsContext);
  if (!ctx) {
    throw new Error('useApplications must be used within ApplicationsProvider');
  }
  return ctx;
}
