import React, { useState } from 'react';
import { Outlet } from 'react-router-dom';
import { AlertTriangle, RefreshCw } from 'lucide-react';
import { Header } from './Header';
import { Sidebar } from './Sidebar';
import { CommandPalette } from '@/components/common/CommandPalette';
import { Button } from '@/components/common/Button';
import { useApp } from '@/context/AppContext';

export const AppLayout: React.FC = () => {
  const { preferences, updatePreferences, migrationReport, isRetryingMigration, retryMigration } = useApp();
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);

  const isCollapsed = preferences.sidebarCollapsed;

  const handleToggleCollapse = () => {
    updatePreferences({ sidebarCollapsed: !isCollapsed });
  };

  return (
    <div className="min-h-screen bg-nexus-bg text-nexus-text flex flex-col selection:bg-nexus-accent/30 selection:text-white">
      <a className="skip-content" href="#workspace-content">Skip to content</a>
      <Sidebar
        isCollapsed={isCollapsed}
        onToggleCollapse={handleToggleCollapse}
        isMobileOpen={isMobileSidebarOpen}
        onCloseMobile={() => setIsMobileSidebarOpen(false)}
      />

      {/* Main content wrapper shifted by desktop sidebar width */}
      <div
        className={`flex-1 flex flex-col transition-all duration-200 ${
          isCollapsed ? 'lg:pl-16' : 'lg:pl-64'
        }`}
      >
        <Header
          onToggleSidebar={() => setIsMobileSidebarOpen(true)}
          isMobileSidebarOpen={isMobileSidebarOpen}
        />

        {migrationReport && migrationReport.status !== 'complete' && (
          <div
            role="alert"
            className="mx-4 sm:mx-6 lg:mx-8 mt-4 p-3 rounded-xl border border-nexus-warning/40 bg-nexus-warning/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
          >
            <div className="flex items-start gap-2.5 text-nexus-text">
              <AlertTriangle className="w-4 h-4 text-nexus-warning shrink-0 mt-0.5" />
              <div>
                <strong className="font-semibold">
                  {migrationReport.status === 'partial'
                    ? 'Partial question bank load detected'
                    : 'Question bank loading failed'}
                </strong>
                <p className="text-nexus-text-secondary mt-0.5">
                  Failed bank(s): {migrationReport.failedBanks.join(', ')}. Existing data was preserved safely.
                </p>
              </div>
            </div>
            <Button
              variant="outline"
              size="sm"
              isLoading={isRetryingMigration}
              icon={<RefreshCw className="w-3.5 h-3.5" />}
              onClick={() => void retryMigration()}
            >
              Retry Load
            </Button>
          </div>
        )}

        <main id="workspace-content" tabIndex={-1} className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto animate-fadeIn focus-visible:outline-none">
          <Outlet />
        </main>
      </div>

      {/* Global Command Palette */}
      <CommandPalette />
    </div>
  );
};
