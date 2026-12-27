import { useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import Dashboard from './Dashboard';
import { AppLayout } from './layouts/AppLayout';
import { ForgotPasswordPage } from './pages/ForgotPasswordPage';
import { LoginPage } from './pages/LoginPage';
import { NotFoundPage } from './pages/NotFoundPage';
import { OAuthCallbackPage } from './pages/OAuthCallbackPage';
import { ProfileSettingsPage } from './pages/ProfileSettingsPage';
import { ProjectBoardPage } from './pages/ProjectBoardPage';
import { ProjectSettingsPage } from './pages/ProjectSettingsPage';
import { RegisterPage } from './pages/RegisterPage';
import { ResetPasswordPage } from './pages/ResetPasswordPage';
import { TaskDetailsPage } from './pages/TaskDetailsPage';
import { VerifyEmailPage } from './pages/VerifyEmailPage';
import { GuestRoute } from './routes/GuestRoute';
import { ProtectedRoute } from './routes/ProtectedRoute';
import { useAuthStore } from './store/auth.store';
import { useThemeStore } from './store/theme.store';

export function AppRoutes() {
  return (
    <Routes>
      <Route element={<GuestRoute />}>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/reset-password" element={<ResetPasswordPage />} />
      </Route>

      <Route path="/verify-email" element={<VerifyEmailPage />} />
      <Route path="/auth/callback" element={<OAuthCallbackPage />} />

      <Route element={<ProtectedRoute />}>
        <Route element={<AppLayout />}>
          <Route path="/app" element={<Dashboard />} />
          <Route path="/app/:workspaceId/projects/:projectId" element={<ProjectBoardPage />} />
          <Route
            path="/app/:workspaceId/projects/:projectId/tasks/:taskId"
            element={<TaskDetailsPage />}
          />
          <Route
            path="/app/:workspaceId/projects/:projectId/settings"
            element={<ProjectSettingsPage />}
          />
          <Route path="/app/settings" element={<ProfileSettingsPage />} />
        </Route>
      </Route>

      <Route path="/" element={<Navigate to="/app" replace />} />
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}

export default function App() {
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const initThemeListener = useThemeStore((s) => s.initThemeListener);

  useEffect(() => {
    initThemeListener();
    void bootstrap();
  }, [bootstrap, initThemeListener]);

  return (
    <BrowserRouter>
      <AppRoutes />
    </BrowserRouter>
  );
}
