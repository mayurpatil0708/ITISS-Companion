import React, { useState, useEffect } from 'react';
import { Outlet } from 'react-router-dom';
import { AlertTriangle, RefreshCw, WifiOff, Loader2 } from 'lucide-react';
import { MobileStudyNavigation, WorkspaceScrollRestoration } from './WorkspaceNavigation';
import { Header } from './Header';
import { Sidebar } from './Sidebar';
import { CommandPalette } from '@/components/common/CommandPalette';
import { Button } from '@/components/common/Button';
import { useApp } from '@/context/AppContext';
import { questionRepository } from '@/services/storage/indexeddb.repository';

export const AppLayout: React.FC = () => {
  const { preferences, updatePreferences, migrationReport, isRetryingMigration, retryMigration } = useApp();
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator === 'undefined' ? true : navigator.onLine !== false
  );
  const [bankProgress, setBankProgress] = useState(() => questionRepository.getBankLoadProgress());

  useEffect(() => {
    return questionRepository.subscribeBankLoadProgress(setBankProgress);
  }, []);

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  const isCollapsed = preferences.sidebarCollapsed;
  const handleToggleCollapse = () => {
    updatePreferences({ sidebarCollapsed: !isCollapsed });
  };

  const rootModifierClasses = [
    preferences.reducedMotion ? 'reduce-motion' : '',
    preferences.compactLayout ? 'compact-layout' : '',
    preferences.textScale === 'large' ? 'text-scale-large' : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div className={`nexus-app min-h-screen bg-nexus-bg text-nexus-text flex flex-col selection:bg-nexus-accent/30 selection:text-white ${rootModifierClasses}`}>
      <WorkspaceScrollRestoration />
      <a className="skip-content" href="#workspace-content">Skip to content</a>
      <Sidebar
        isCollapsed={isCollapsed}
        onToggleCollapse={handleToggleCollapse}
        isMobileOpen={isMobileSidebarOpen}
        onCloseMobile={() => setIsMobileSidebarOpen(false)}
      />

      {/* Main content wrapper shifted by desktop sidebar width */}
      <div
        className={`workspace-shell flex-1 flex flex-col transition-all duration-200 ${
          isCollapsed ? 'lg:pl-16' : 'lg:pl-64'
        }`}
      >
        <Header
          onToggleSidebar={() => setIsMobileSidebarOpen(true)}
          isMobileSidebarOpen={isMobileSidebarOpen}
        />

        {!isOnline && (
          <div
            role="status"
            className="mx-4 sm:mx-6 lg:mx-8 mt-3 px-3 py-2 rounded-xl border border-amber-500/35 bg-amber-500/10 flex items-center gap-2 text-xs text-amber-600 dark:text-amber-300"
          >
            <WifiOff className="w-4 h-4 shrink-0" />
            <span>
              You are offline. Local practice, revision, notes, and IndexedDB progress remain available; cloud sync will resume when reconnected.
            </span>
          </div>
        )}

        {bankProgress.active && (
          <div
            role="status"
            aria-live="polite"
            className="mx-4 sm:mx-6 lg:mx-8 mt-3 px-4 py-2.5 rounded-xl border border-nexus-accent/35 bg-nexus-accent/10 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
          >
            <div className="flex items-center gap-2.5 text-nexus-text">
              <Loader2 className="w-4 h-4 animate-spin text-nexus-accent shrink-0" />
              <span>
                <strong>Syncing question banks into local storage</strong>
                {bankProgress.currentLabel ? ` — ${bankProgress.currentLabel}` : '…'}
              </span>
            </div>
            <div className="flex items-center gap-3 shrink-0 font-mono text-[11px] text-nexus-text-secondary">
              <span>{bankProgress.loadedBanks}/{bankProgress.totalBanks} banks</span>
              <span>{bankProgress.loadedQuestions.toLocaleString()} Qs ready</span>
            </div>
          </div>
        )}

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

        <main
          id="workspace-content"
          tabIndex={-1}
          className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto animate-fadeIn focus-visible:outline-none safe-bottom"
        >
          <React.Suspense fallback={<div role="status" aria-label="Loading workspace" className="space-y-4"><div className="quiz-skeleton h-10 w-1/2 rounded-lg" /><div className="quiz-skeleton h-36 rounded-xl" /><div className="grid sm:grid-cols-2 gap-4"><div className="quiz-skeleton h-28 rounded-xl" /><div className="quiz-skeleton h-28 rounded-xl" /></div><p className="text-sm text-nexus-text-secondary">Loading workspace…</p></div>}>
            <Outlet />
          </React.Suspense>
        </main>
      </div>

      <MobileStudyNavigation />

      {/* Global Command Palette */}
      <CommandPalette />
    </div>
  );
};
