import React, { useState, useRef } from 'react';
import {
  User,
  Sliders,
  Moon,
  Sun,
  HardDrive,
  Download,
  Upload,
  AlertTriangle,
  Info,
  Target,
  Trash2,
  RotateCcw,
} from 'lucide-react';
import { Card } from '@/components/common/Card';
import { Button } from '@/components/common/Button';
import { Badge } from '@/components/common/Badge';
import { Modal } from '@/components/common/Modal';
import { useApp } from '@/context/AppContext';
import { useTheme } from '@/context/ThemeContext';
import { questionRepository } from '@/services/storage/indexeddb.repository';
import { APP_CONFIG } from '@/config/app.config';
import { PROFILE_LIST, getBackupFilename } from '@/config/profiles.config';
import { MASTERY_BENCHMARKS } from '@/data/exam-patterns';
import { EXPECTED_CCEE_TOTAL, EXPECTED_CMCE_TOTAL } from '@/data/subject-registry';

export const SettingsPage: React.FC = () => {
  const {
    profileId,
    profile,
    preferences,
    updatePreferences,
    addNotification,
    totalQuestionsCount,
    cmceQuestionsCount,
    cceeQuestionsCount,
    migrationReport,
    isRetryingMigration,
    retryMigration,
    refreshAppData,
  } = useApp();
  const { theme, setTheme } = useTheme();

  const otherProfile = PROFILE_LIST.find((p) => p.id !== profileId) || PROFILE_LIST[0];

  const [userName, setUserName] = useState(preferences.userName);
  const [passingThreshold, setPassingThreshold] = useState(preferences.practicePassingThreshold);
  const [defaultTimer, setDefaultTimer] = useState(preferences.defaultTimerMinutes);
  const [dailyQuestionTarget, setDailyQuestionTarget] = useState(preferences.dailyQuestionTarget ?? 30);
  const [dailyMinutesTarget, setDailyMinutesTarget] = useState(preferences.dailyMinutesTarget ?? 45);
  const [keyboardShortcuts, setKeyboardShortcuts] = useState(preferences.keyboardShortcutsEnabled);
  const [soundEnabled, setSoundEnabled] = useState(preferences.soundEnabled);

  const [isExporting, setIsExporting] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);
  const [importSuccess, setImportSuccess] = useState<string | null>(null);
  const importInputRef = useRef<HTMLInputElement>(null);

  const [isClearAttemptsModalOpen, setIsClearAttemptsModalOpen] = useState(false);
  const [isResetProfileModalOpen, setIsResetProfileModalOpen] = useState(false);
  const [isResetAllModalOpen, setIsResetAllModalOpen] = useState(false);
  const [confirmSharedReset, setConfirmSharedReset] = useState(false);

  const handleSaveGeneral = (e: React.FormEvent) => {
    e.preventDefault();
    updatePreferences({
      userName: userName.trim() || profile.displayName,
      practicePassingThreshold: passingThreshold,
      defaultTimerMinutes: defaultTimer,
      dailyQuestionTarget,
      dailyMinutesTarget,
      keyboardShortcutsEnabled: keyboardShortcuts,
      soundEnabled,
    });

    addNotification({
      type: 'success',
      title: 'Preferences Updated',
      message: `${profile.displayName}'s settings have been saved locally.`,
    });
  };

  const handleExportBackup = async () => {
    setIsExporting(true);
    setImportError(null);
    try {
      const backup = await questionRepository.exportProfileBackup(profileId);
      const filename = getBackupFilename(profileId);
      const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);

      addNotification({
        type: 'success',
        title: 'Study Backup Exported',
        message: `Downloaded ${filename} (${backup.attempts.length} attempts, ${backup.bookmarks.length} bookmarks). Passwords are never included.`,
      });
    } catch (err) {
      console.error(err);
      addNotification({
        type: 'error',
        title: 'Export Failed',
        message: err instanceof Error ? err.message : 'Unable to export study backup.',
      });
    } finally {
      setIsExporting(false);
    }
  };

  const handleImportFile = async (file: File) => {
    setImportError(null);
    setImportSuccess(null);
    setIsImporting(true);
    try {
      const text = await file.text();
      let parsed: unknown;
      try {
        parsed = JSON.parse(text);
      } catch {
        throw new Error('Selected file is not valid JSON.');
      }

      const result = await questionRepository.importProfileBackup(profileId, parsed);
      await refreshAppData();
      setUserName(questionRepository.getPreferences(profileId).userName);
      setPassingThreshold(questionRepository.getPreferences(profileId).practicePassingThreshold);
      setDefaultTimer(questionRepository.getPreferences(profileId).defaultTimerMinutes);
      setDailyQuestionTarget(questionRepository.getPreferences(profileId).dailyQuestionTarget ?? 30);
      setDailyMinutesTarget(questionRepository.getPreferences(profileId).dailyMinutesTarget ?? 45);
      setSoundEnabled(questionRepository.getPreferences(profileId).soundEnabled);
      setKeyboardShortcuts(questionRepository.getPreferences(profileId).keyboardShortcutsEnabled);

      const summary = `Restored ${result.attemptsImported} attempt(s) and ${result.bookmarksImported} bookmark(s) into ${profile.displayName}'s profile${
        result.attemptsSkippedConflicts > 0 ? ` (${result.attemptsSkippedConflicts} existing skipped)` : ''
      }.`;
      setImportSuccess(summary);
      addNotification({
        type: 'success',
        title: 'Study Backup Restored',
        message: summary,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to restore backup.';
      setImportError(msg);
      addNotification({
        type: 'error',
        title: 'Backup Import Rejected',
        message: msg,
      });
    } finally {
      setIsImporting(false);
    }
  };

  const handleClearAttempts = async () => {
    try {
      await questionRepository.clearAttempts(profileId);
      await refreshAppData();
      setIsClearAttemptsModalOpen(false);
      addNotification({
        type: 'info',
        title: `${profile.displayName}'s Attempts Cleared`,
        message: `All examination and practice history for ${profile.displayName} was cleared. ${otherProfile.displayName}'s progress is untouched.`,
      });
    } catch (e) {
      console.error(e);
      alert('Failed to clear attempts');
    }
  };

  const handleResetProfile = async () => {
    try {
      await questionRepository.resetProfileProgress(profileId);
      await refreshAppData();
      const fresh = questionRepository.getPreferences(profileId);
      setUserName(fresh.userName);
      setPassingThreshold(fresh.practicePassingThreshold);
      setDefaultTimer(fresh.defaultTimerMinutes);
      setDailyQuestionTarget(fresh.dailyQuestionTarget ?? 30);
      setDailyMinutesTarget(fresh.dailyMinutesTarget ?? 45);
      setKeyboardShortcuts(fresh.keyboardShortcutsEnabled);
      setSoundEnabled(fresh.soundEnabled);
      setIsResetProfileModalOpen(false);
      addNotification({
        type: 'info',
        title: `${profile.displayName}'s Progress Reset`,
        message: `${profile.displayName}'s attempts, bookmarks, and preferences were reset. ${otherProfile.displayName}'s data and shared question banks are untouched.`,
      });
    } catch (e) {
      console.error(e);
      alert('Failed to reset profile progress');
    }
  };

  const handleResetAllData = async () => {
    if (!confirmSharedReset) return;
    try {
      await questionRepository.resetAllData({ confirmAllProfiles: true });
      await refreshAppData();
      setIsResetAllModalOpen(false);
      setConfirmSharedReset(false);
      addNotification({
        type: 'success',
        title: 'Shared Database Reset',
        message: `Re-initialized shared CMCE (${EXPECTED_CMCE_TOTAL.toLocaleString()}) and CCEE (${EXPECTED_CCEE_TOTAL.toLocaleString()}) banks.`,
      });
    } catch (e) {
      console.error(e);
      alert('Failed to reset system data');
    }
  };

  return (
    <div className="space-y-6 animate-fadeIn max-w-4xl mx-auto pb-16">
      {/* Header */}
      <div>
        <h1 className="workspace-title">{profile.displayName}&apos;s Settings</h1>
        <p className="workspace-description">
          Manage profile-specific targets, theme, backups, and personal study data independently from {otherProfile.displayName}.
        </p>
      </div>

      {/* Authenticated Profile Identity Banner */}
      <Card padding="md" className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div
            className={`w-12 h-12 rounded-2xl flex items-center justify-center text-lg font-bold shadow-subtle ${profile.avatarBgClass}`}
            aria-hidden="true"
          >
            {profile.avatarInitials}
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-base font-bold text-nexus-text">{profile.displayName}</h2>
              <Badge variant="outline" size="sm">{profile.role}</Badge>
            </div>
            <p className="text-xs font-mono text-nexus-text-muted mt-0.5">
              Profile ID: {profile.id} • Independent local workspace
            </p>
          </div>
        </div>
        <div className="text-[11px] text-nexus-text-muted max-w-xs sm:text-right">
          All attempts, bookmarks, preferences, and analytics on this page belong exclusively to {profile.displayName}.
        </div>
      </Card>

      <form onSubmit={handleSaveGeneral} className="space-y-6">
        {/* Candidate Profile Display Name */}
        <Card padding="md">
          <h3 className="text-xs font-semibold text-nexus-text uppercase tracking-wider mb-4 flex items-center gap-2">
            <User className="w-4 h-4 text-nexus-accent" />
            Candidate Identity
          </h3>

          <div className="space-y-3 max-w-md">
            <div>
              <label htmlFor="candidate-name" className="text-xs font-medium text-nexus-text block mb-1">
                Display Name / Handle
              </label>
              <input
                id="candidate-name"
                type="text"
                value={userName}
                onChange={(e) => setUserName(e.target.value)}
                className="w-full bg-nexus-elevated border border-nexus-border rounded px-3 py-2 text-xs text-nexus-text focus:outline-none focus:border-nexus-accent"
                placeholder={`e.g. ${profile.displayName}`}
              />
              <span className="text-[11px] text-nexus-text-muted mt-1 block">
                Stored only inside {profile.displayName}&apos;s preferences.
              </span>
            </div>
          </div>
        </Card>

        {/* Daily Study Targets */}
        <Card padding="md">
          <h3 className="text-xs font-semibold text-nexus-text uppercase tracking-wider mb-4 flex items-center gap-2">
            <Target className="w-4 h-4 text-nexus-accent" />
            Daily Study Targets ({profile.displayName})
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 max-w-lg">
            <div>
              <label htmlFor="daily-q-target" className="text-xs font-medium text-nexus-text block mb-1">
                Daily Questions Target
              </label>
              <input
                id="daily-q-target"
                type="number"
                min={5}
                max={300}
                step={5}
                value={dailyQuestionTarget}
                onChange={(e) => setDailyQuestionTarget(Number(e.target.value))}
                className="w-full bg-nexus-elevated border border-nexus-border rounded px-3 py-1.5 text-xs text-nexus-text focus:outline-none focus:border-nexus-accent"
              />
            </div>

            <div>
              <label htmlFor="daily-min-target" className="text-xs font-medium text-nexus-text block mb-1">
                Daily Minutes Target
              </label>
              <input
                id="daily-min-target"
                type="number"
                min={10}
                max={480}
                step={5}
                value={dailyMinutesTarget}
                onChange={(e) => setDailyMinutesTarget(Number(e.target.value))}
                className="w-full bg-nexus-elevated border border-nexus-border rounded px-3 py-1.5 text-xs text-nexus-text focus:outline-none focus:border-nexus-accent"
              />
            </div>
          </div>
        </Card>

        {/* Assessment Benchmark Settings */}
        <Card padding="md">
          <h3 className="text-xs font-semibold text-nexus-text uppercase tracking-wider mb-4 flex items-center gap-2">
            <Sliders className="w-4 h-4 text-nexus-cyan" />
            Practice Benchmark Settings
          </h3>

          <div className="space-y-4 max-w-md">
            <div>
              <div className="flex justify-between items-center mb-1">
                <label htmlFor="passing-threshold" className="text-xs font-medium text-nexus-text">
                  Practice Passing Threshold Target:
                </label>
                <span className="font-mono font-bold text-nexus-cyan text-sm">
                  {passingThreshold}%
                </span>
              </div>
              <input
                id="passing-threshold"
                type="range"
                min="50"
                max="90"
                step="5"
                value={passingThreshold}
                onChange={(e) => setPassingThreshold(Number(e.target.value))}
                className="w-full accent-nexus-cyan"
              />
              <span className="text-[11px] text-nexus-text-muted mt-1 block">
                Used for {profile.displayName}&apos;s pass/fail scorecard evaluation (separate from mastery tiers).
              </span>
            </div>

            <div className="p-3 rounded-lg bg-nexus-elevated/40 border border-nexus-border space-y-2">
              <div className="text-xs font-semibold text-nexus-text">Preparation Mastery Benchmarks</div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-[11px]">
                {MASTERY_BENCHMARKS.map((band) => (
                  <div key={band.id} className="flex items-center justify-between gap-2 px-2 py-1 rounded bg-nexus-surface border border-nexus-border/60">
                    <span className="font-mono text-nexus-text-muted">{band.minPct}–{band.maxPct}%</span>
                    <span className="font-medium text-nexus-text">{band.label}</span>
                  </div>
                ))}
              </div>
            </div>

            <div>
              <label htmlFor="default-timer" className="text-xs font-medium text-nexus-text block mb-1">
                Default Exam Timer (Minutes)
              </label>
              <input
                id="default-timer"
                type="number"
                min="10"
                max="180"
                step="5"
                value={defaultTimer}
                onChange={(e) => setDefaultTimer(Number(e.target.value))}
                className="w-32 bg-nexus-elevated border border-nexus-border rounded px-3 py-1.5 text-xs text-nexus-text focus:outline-none focus:border-nexus-accent"
              />
            </div>
          </div>
        </Card>

        {/* Theme & Display Options */}
        <Card padding="md">
          <h3 className="text-xs font-semibold text-nexus-text uppercase tracking-wider mb-4 flex items-center gap-2">
            <Moon className="w-4 h-4 text-nexus-accent" />
            Theme & Controls ({profile.displayName})
          </h3>

          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-w-xl">
              <button
                type="button"
                onClick={() => setTheme('dark')}
                className={`p-3.5 rounded-xl border text-left flex items-start gap-3 transition-all cursor-pointer ${
                  theme === 'dark'
                    ? 'bg-nexus-elevated border-nexus-accent text-nexus-text ring-1 ring-nexus-accent shadow-xs'
                    : 'bg-nexus-elevated/40 border-nexus-border text-nexus-text-secondary hover:text-nexus-text hover:bg-nexus-elevated'
                }`}
              >
                <Moon className="w-5 h-5 text-nexus-accent shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs font-bold text-nexus-text">Dark Cinema</span>
                    {theme === 'dark' && <Badge variant="primary" size="sm">Active</Badge>}
                  </div>
                  <p className="text-[11px] text-nexus-text-muted leading-relaxed">
                    Low-glare charcoal surfaces with luminous teal accents for long study sessions.
                  </p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setTheme('light')}
                className={`p-3.5 rounded-xl border text-left flex items-start gap-3 transition-all cursor-pointer ${
                  theme === 'light'
                    ? 'bg-nexus-surface border-nexus-accent text-nexus-text ring-1 ring-nexus-accent shadow-xs'
                    : 'bg-nexus-elevated/40 border-nexus-border text-nexus-text-secondary hover:text-nexus-text hover:bg-nexus-elevated'
                }`}
              >
                <Sun className="w-5 h-5 text-amber-500 shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs font-bold text-nexus-text">Light Editorial</span>
                    {theme === 'light' && <Badge variant="primary" size="sm">Active</Badge>}
                  </div>
                  <p className="text-[11px] text-nexus-text-muted leading-relaxed">
                    Warm ivory paper canvas with deep charcoal ink and forest-green accents.
                  </p>
                </div>
              </button>
            </div>

            <div className="space-y-2 pt-2 border-t border-nexus-border">
              <label className="flex items-center gap-2 text-xs text-nexus-text-secondary cursor-pointer">
                <input
                  type="checkbox"
                  checked={keyboardShortcuts}
                  onChange={(e) => setKeyboardShortcuts(e.target.checked)}
                  className="rounded text-nexus-accent focus:ring-nexus-accent"
                />
                <span className="text-nexus-text">Enable Hotkeys (Ctrl+K, 1–4, Arrow Keys)</span>
              </label>

              <label className="flex items-center gap-2 text-xs text-nexus-text-secondary cursor-pointer">
                <input
                  type="checkbox"
                  checked={soundEnabled}
                  onChange={(e) => setSoundEnabled(e.target.checked)}
                  className="rounded text-nexus-accent focus:ring-nexus-accent"
                />
                <span className="text-nexus-text">Sound feedback cues on answer submission</span>
              </label>
            </div>
          </div>
        </Card>

        <div className="flex justify-end">
          <Button variant="primary" size="md" type="submit">
            Save {profile.displayName}&apos;s Preferences
          </Button>
        </div>
      </form>

      {/* Profile Backup & Portability */}
      <Card padding="md" className="border-t-2 border-t-nexus-accent space-y-4">
        <div>
          <h3 className="text-xs font-semibold text-nexus-text uppercase tracking-wider flex items-center gap-2">
            <Download className="w-4 h-4 text-nexus-accent" />
            Study Progress Backup ({profile.displayName})
          </h3>
          <p className="text-xs text-nexus-text-secondary mt-1 leading-relaxed">
            Export or restore <strong>{getBackupFilename(profileId)}</strong> containing {profile.displayName}&apos;s
            attempts, bookmarks, metadata, study targets, and preferences. Login passwords are never exported.
          </p>
        </div>

        <div className="p-3 rounded-lg bg-nexus-elevated/40 border border-nexus-border flex items-start gap-2.5 text-[11px] text-nexus-text-secondary">
          <Info className="w-4 h-4 text-nexus-accent shrink-0 mt-0.5" />
          <p>
            <strong>Local-only storage:</strong> Data is stored strictly inside this browser on this device. There is
            no cloud synchronization — using {profile.displayName}&apos;s profile on another computer or browser keeps
            separate local history unless you manually export and import a backup file.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <Button
            type="button"
            variant="secondary"
            size="sm"
            isLoading={isExporting}
            icon={<Download className="w-3.5 h-3.5" />}
            onClick={() => void handleExportBackup()}
          >
            Export Study Progress ({getBackupFilename(profileId)})
          </Button>

          <input
            ref={importInputRef}
            type="file"
            accept=".json,application/json"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) {
                void handleImportFile(file);
                e.target.value = '';
              }
            }}
          />

          <Button
            type="button"
            variant="outline"
            size="sm"
            isLoading={isImporting}
            icon={<Upload className="w-3.5 h-3.5" />}
            onClick={() => importInputRef.current?.click()}
          >
            Import Study Progress
          </Button>
        </div>

        {importError && (
          <div role="alert" className="p-3 rounded-lg border border-nexus-error/40 bg-nexus-error/10 text-xs text-nexus-error">
            {importError}
          </div>
        )}
        {importSuccess && (
          <div className="p-3 rounded-lg border border-nexus-success/40 bg-nexus-success/10 text-xs text-nexus-success">
            {importSuccess}
          </div>
        )}
      </Card>

      {/* Personal Study Data Management (Isolated to Active Candidate) */}
      <Card padding="md" className="border-t-2 border-t-amber-500 space-y-4">
        <div>
          <h3 className="text-xs font-semibold text-nexus-text uppercase tracking-wider flex items-center gap-2">
            <RotateCcw className="w-4 h-4 text-amber-500" />
            Personal Study Data ({profile.displayName} Only)
          </h3>
          <p className="text-xs text-nexus-text-secondary mt-1 leading-relaxed">
            Actions below affect <strong>only {profile.displayName}</strong>. {otherProfile.displayName}&apos;s study history,
            bookmarks, preferences, and the shared question banks remain completely untouched.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <Button
            variant="outline"
            size="sm"
            icon={<Trash2 className="w-3.5 h-3.5" />}
            onClick={() => setIsClearAttemptsModalOpen(true)}
          >
            Clear {profile.displayName}&apos;s Attempt History
          </Button>

          <Button
            variant="danger"
            size="sm"
            icon={<RotateCcw className="w-3.5 h-3.5" />}
            onClick={() => setIsResetProfileModalOpen(true)}
          >
            Reset {profile.displayName}&apos;s Study Progress
          </Button>
        </div>
      </Card>

      {/* Shared Question Bank Maintenance (Affects Both Candidates) */}
      <Card padding="md" className="border-t-2 border-t-nexus-error space-y-4">
        <div>
          <h3 className="text-xs font-semibold text-nexus-text uppercase tracking-wider flex items-center gap-2">
            <HardDrive className="w-4 h-4 text-nexus-error" />
            Shared Question Bank Maintenance (Both Profiles)
          </h3>
          <p className="text-xs text-nexus-text-secondary mt-1 leading-relaxed">
            CMCE and CCEE question banks are stored once and shared by both Mayur and Sakshi to avoid duplication.
          </p>
        </div>

        <div className="p-3 rounded bg-nexus-elevated/40 border border-nexus-border font-mono text-xs text-nexus-text-muted space-y-1">
          <div>Platform: <strong>{APP_CONFIG.name}</strong></div>
          <div>Storage Engine: <strong>HTML5 IndexedDB (v3 Profile-Isolated)</strong></div>
          <div>Shared Questions Stored: <strong>{totalQuestionsCount.toLocaleString()} records</strong></div>
          <div>CMCE Bank: <strong>{cmceQuestionsCount.toLocaleString()}</strong> • CCEE Bank: <strong>{cceeQuestionsCount.toLocaleString()}</strong></div>
          <div>
            Migration Status:{' '}
            <strong className={migrationReport?.status === 'complete' ? 'text-nexus-success' : 'text-nexus-warning'}>
              {migrationReport ? migrationReport.status.toUpperCase() : 'UNKNOWN'}
            </strong>
          </div>
          {migrationReport && migrationReport.failedBanks.length > 0 && (
            <div className="pt-2">
              <Button variant="outline" size="sm" isLoading={isRetryingMigration} onClick={() => void retryMigration()}>
                Retry Failed Banks ({migrationReport.failedBanks.length})
              </Button>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <Button
            variant="danger"
            size="sm"
            onClick={() => {
              setConfirmSharedReset(false);
              setIsResetAllModalOpen(true);
            }}
          >
            Factory Reset Shared Database (Both Candidates)
          </Button>
        </div>
      </Card>

      {/* Clear Own Attempts Modal */}
      {isClearAttemptsModalOpen && (
        <Modal
          isOpen={isClearAttemptsModalOpen}
          onClose={() => setIsClearAttemptsModalOpen(false)}
          title={`Clear ${profile.displayName}'s Attempt History`}
          maxWidth="sm"
        >
          <div className="space-y-4">
            <p className="text-xs text-nexus-text-secondary leading-relaxed">
              This will remove all saved examination and practice attempts belonging to{' '}
              <strong>{profile.displayName}</strong>. {profile.displayName}&apos;s bookmarks,{' '}
              {otherProfile.displayName}&apos;s progress, and shared question banks will remain intact.
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" size="sm" onClick={() => setIsClearAttemptsModalOpen(false)}>
                Cancel
              </Button>
              <Button variant="danger" size="sm" onClick={() => void handleClearAttempts()}>
                Clear {profile.displayName}&apos;s Attempts
              </Button>
            </div>
          </div>
        </Modal>
      )}

      {/* Reset Own Profile Progress Modal */}
      {isResetProfileModalOpen && (
        <Modal
          isOpen={isResetProfileModalOpen}
          onClose={() => setIsResetProfileModalOpen(false)}
          title={`Reset ${profile.displayName}'s Study Progress`}
          maxWidth="md"
        >
          <div className="space-y-4">
            <p className="text-xs text-nexus-text-secondary leading-relaxed">
              This will permanently clear all attempts, bookmarks, preferences, study targets, and session state for{' '}
              <strong>{profile.displayName}</strong> only. <strong>{otherProfile.displayName}&apos;s</strong> data
              and the shared CMCE/CCEE question banks will NOT be affected.
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" size="sm" onClick={() => setIsResetProfileModalOpen(false)}>
                Cancel
              </Button>
              <Button variant="danger" size="sm" onClick={() => void handleResetProfile()}>
                Reset {profile.displayName}&apos;s Progress
              </Button>
            </div>
          </div>
        </Modal>
      )}

      {/* Factory Reset Shared Database Modal (Requires Explicit Both-Profiles Confirmation) */}
      {isResetAllModalOpen && (
        <Modal
          isOpen={isResetAllModalOpen}
          onClose={() => {
            setIsResetAllModalOpen(false);
            setConfirmSharedReset(false);
          }}
          title="Factory Reset Shared Database (Both Candidates)"
          maxWidth="md"
        >
          <div className="space-y-4">
            <div className="p-3 rounded-lg bg-nexus-error/10 border border-nexus-error/40 flex items-start gap-2.5 text-xs text-nexus-error">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <div>
                <strong>High-impact shared action:</strong> This wipes all stored questions (including user imports)
                AND removes study attempts and bookmarks for <strong>BOTH Mayur and Sakshi</strong>, then re-seeds
                CMCE ({EXPECTED_CMCE_TOTAL.toLocaleString()}) and CCEE ({EXPECTED_CCEE_TOTAL.toLocaleString()}).
              </div>
            </div>

            <label className="flex items-start gap-2 text-xs text-nexus-text cursor-pointer">
              <input
                type="checkbox"
                checked={confirmSharedReset}
                onChange={(e) => setConfirmSharedReset(e.target.checked)}
                className="rounded mt-0.5 accent-red-500"
              />
              <span>
                I confirm that I want to erase data for <strong>both Mayur and Sakshi</strong> and rebuild the shared question bank.
              </span>
            </label>

            <div className="flex justify-end gap-2 pt-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setIsResetAllModalOpen(false);
                  setConfirmSharedReset(false);
                }}
              >
                Cancel
              </Button>
              <Button
                variant="danger"
                size="sm"
                disabled={!confirmSharedReset}
                onClick={() => void handleResetAllData()}
              >
                Confirm Shared Factory Reset
              </Button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
};
