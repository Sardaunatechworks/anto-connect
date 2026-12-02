import React, { useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { useAuthStore } from './store/authStore';
import { AppShell } from './components/layout/AppShell';
import { LoginPage } from './pages/auth/LoginPage';
import { DashboardPage } from './pages/dashboard/DashboardPage';
import { MembersPage } from './pages/members/MembersPage';
import { ReviewsPage } from './pages/reviews/ReviewsPage';
import { CommitteesAndAppointmentsPage } from './pages/committees/CommitteesAndAppointmentsPage';
import { CardsStudioPage } from './pages/cards/CardsStudioPage';
import { PublicVerifyPage } from './pages/verification/PublicVerifyPage';
import { LocationsMasterPage } from './pages/locations/LocationsMasterPage';
import { ActivitiesAndReportsPage } from './pages/operations/ActivitiesAndReportsPage';
import { GovernanceAdminPage } from './pages/governance/GovernanceAdminPage';

const ProtectedLayout: React.FC = () => {
  const { user, initialized, fetchMe } = useAuthStore();

  useEffect(() => {
    if (!initialized) {
      fetchMe();
    }
  }, [initialized, fetchMe]);

  if (!initialized) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 text-sm font-medium text-slate-600">
        Verifying session security...
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  return <AppShell />;
};

export const App: React.FC = () => {
  return (
    <BrowserRouter>
      <Routes>
        {/* Publicly accessible routes */}
        <Route path="/login" element={<LoginPage />} />
        <Route path="/verify/:token" element={<PublicVerifyPage />} />
        <Route path="/verify-lookup" element={<PublicVerifyPage />} />

        {/* UX Route Guard (Server-side RBAC remains authoritative — FR-01) */}
        <Route element={<ProtectedLayout />}>
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/members" element={<MembersPage />} />
          <Route path="/reviews" element={<ReviewsPage />} />
          <Route path="/committees" element={<CommitteesAndAppointmentsPage />} />
          <Route path="/cards" element={<CardsStudioPage />} />
          <Route path="/locations" element={<LocationsMasterPage />} />
          <Route path="/operations" element={<ActivitiesAndReportsPage />} />
          <Route path="/governance" element={<GovernanceAdminPage />} />
        </Route>

        <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Routes>
    </BrowserRouter>
  );
};

export default App;
