import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { SettingsProvider, useSettings } from './context/SettingsContext';
import { ProtectedRoute } from './components/common/ProtectedRoute';
import { ModernLoader } from './components/common/ModernLoader';
import { AdminLayout } from './components/layout/AdminLayout';
import { SIDEBAR_ITEMS } from './components/layout/Sidebar';
import { LoginPage } from './pages/LoginPage';
import { UnauthorizedPage } from './pages/UnauthorizedPage';
import { DashboardPage } from './pages/admin/DashboardPage';
import { ReportsPage } from './pages/admin/ReportsPage';
import { AssessmentPanelPage } from './pages/admin/AssessmentPanelPage';
import { AssessmentQrQuestionsPage } from './pages/admin/AssessmentQrQuestionsPage';
import { CheckingPage } from './pages/admin/CheckingPage';
import { AdminPanelPage } from './pages/admin/AdminPanelPage';
import { VisitorRegistrationPage } from './pages/public/VisitorRegistrationPage';

function HomeRedirect() {
  const { user, hasAnyPermission } = useAuth();
  if (!user) return <Navigate to="/login" replace />;
  const first = SIDEBAR_ITEMS.find((item) => hasAnyPermission(item.permissions));
  return <Navigate to={first ? first.to : '/unauthorized'} replace />;
}

function AppRoutes() {
  const { loading: settingsLoading } = useSettings();
  const { loading: authLoading } = useAuth();

  // Single unified boot loader (prevents simultaneous duplicate loaders)
  if (settingsLoading || authLoading) {
    return (
      <ModernLoader
        type="fullscreen"
        text="Apollo Tyres Ltd — Visitor Assessment"
        sub="Initializing application environment & secure services..."
        size="lg"
      />
    );
  }

  return (
    <div className="fade-in-view">
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/unauthorized" element={<UnauthorizedPage />} />
        <Route path="/visitor/register" element={<VisitorRegistrationPage />} />

        <Route
          path="/"
          element={
            <ProtectedRoute>
              <AdminLayout />
            </ProtectedRoute>
          }
        >
          <Route index element={<HomeRedirect />} />
          <Route
            path="dashboard"
            element={
              <ProtectedRoute requiredPermissions={['view_dashboard']}>
                <DashboardPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="reports"
            element={
              <ProtectedRoute requiredPermissions={['view_reports']}>
                <ReportsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="assessment-panel"
            element={
              <ProtectedRoute requiredPermissions={['view_assessment_panel']}>
                <AssessmentPanelPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="qr-questions"
            element={
              <ProtectedRoute
                requiredPermissions={[
                  'manage_qr_code',
                  'add_questions',
                  'edit_questions',
                  'delete_questions'
                ]}
              >
                <AssessmentQrQuestionsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="checking"
            element={
              <ProtectedRoute requiredPermissions={['access_checking']}>
                <CheckingPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="admin-panel"
            element={
              <ProtectedRoute
                requiredPermissions={[
                  'manage_application_settings',
                  'manage_users',
                  'manage_permissions'
                ]}
              >
                <AdminPanelPage />
              </ProtectedRoute>
            }
          />
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </div>
  );
}

export function App() {
  return (
    <SettingsProvider>
      <AuthProvider>
        <BrowserRouter
          future={{
            v7_startTransition: true,
            v7_relativeSplatPath: true
          }}
        >
          <AppRoutes />
        </BrowserRouter>
      </AuthProvider>
    </SettingsProvider>
  );
}

export default App;
