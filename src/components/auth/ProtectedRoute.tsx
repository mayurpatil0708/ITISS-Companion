import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { Loader2, BookOpenCheck } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { ProfileId } from '@/config/profiles.config';

interface ProtectedRouteProps {
  children: (activeProfileId: ProfileId) => React.ReactNode;
}

export const ProtectedRoute: React.FC<ProtectedRouteProps> = ({ children }) => {
  const { activeProfileId, isAuthenticated, isAuthReady } = useAuth();
  const location = useLocation();

  if (!isAuthReady) {
    return (
      <div className="min-h-screen bg-nexus-bg text-nexus-text flex flex-col items-center justify-center gap-4 p-6">
        <div className="w-11 h-11 rounded-xl bg-nexus-accent/15 border border-nexus-accent/30 flex items-center justify-center text-nexus-accent">
          <BookOpenCheck className="w-5 h-5" />
        </div>
        <div className="flex items-center gap-2 text-sm text-nexus-text-secondary">
          <Loader2 className="w-4 h-4 animate-spin text-nexus-accent" />
          <span>Restoring candidate workspace...</span>
        </div>
      </div>
    );
  }

  if (!isAuthenticated || !activeProfileId) {
    return <Navigate to="/login" state={{ from: { pathname: location.pathname, search: location.search } }} replace />;
  }

  return <>{children(activeProfileId)}</>;
};
