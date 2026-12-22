import { Navigate, Route, Routes } from 'react-router-dom';
import { AppLayout } from '../components/layout/AppLayout';
import { ApplicationDetailsPage } from '../pages/ApplicationDetailsPage';
import { ApplicationsListPage } from '../pages/ApplicationsListPage';
import { DashboardPage } from '../pages/DashboardPage';
import { NewApplicationPage } from '../pages/NewApplicationPage';

export function AppRoutes() {
  return (
    <AppLayout>
      <Routes>
        <Route path="/" element={<DashboardPage />} />
        <Route path="/applications" element={<ApplicationsListPage />} />
        <Route path="/applications/new" element={<NewApplicationPage />} />
        <Route path="/applications/:id" element={<ApplicationDetailsPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </AppLayout>
  );
}
