import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ToastContainer } from '@/components/ui/ToastContainer';
import { EventPulseProvider, useEventPulse } from '@/context/EventPulseContext';
import { ToastProvider } from '@/context/ToastContext';
import { AdminDashboard } from '@/pages/admin/AdminDashboard';
import { AuthPage } from '@/pages/AuthPage';
import { LandingPage } from '@/pages/LandingPage';
import { ParticipantDashboard } from '@/pages/participant/ParticipantDashboard';
import type { UserRole } from '@/types/eventpulse';

const ProtectedRoute: React.FC<{
  allowedRoles: UserRole[];
  children: React.ReactNode;
}> = ({ allowedRoles, children }) => {
  const { currentUser, isLoading } = useEventPulse();

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#080B14] text-sm text-[#94A3B8]">
        Loading EVENTRA workspace...
      </div>
    );
  }

  if (!currentUser) {
    return <Navigate to="/auth" replace />;
  }

  if (!allowedRoles.includes(currentUser.role)) {
    return <Navigate to={currentUser.role === 'admin' ? '/admin' : '/dashboard'} replace />;
  }

  return <>{children}</>;
};

export const App: React.FC = () => {
  return (
    <ToastProvider>
      <EventPulseProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/" element={<LandingPage />} />
            <Route path="/auth" element={<AuthPage />} />
            <Route
              path="/dashboard/*"
              element={
                <ProtectedRoute allowedRoles={['participant', 'admin']}>
                  <ParticipantDashboard />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/*"
              element={
                <ProtectedRoute allowedRoles={['admin']}>
                  <AdminDashboard />
                </ProtectedRoute>
              }
            />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
        <ToastContainer />
      </EventPulseProvider>
    </ToastProvider>
  );
};

export default App;
