import React, { useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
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
  Bell,
  Cloud,
  RefreshCw,
  ArrowLeftRight,
  LogOut,
  Monitor,
} from 'lucide-react';
import { Card } from '@/components/common/Card';
import { Button } from '@/components/common/Button';
import { Badge } from '@/components/common/Badge';
import { Modal } from '@/components/common/Modal';
import { useApp } from '@/context/AppContext';
import { useAuth } from '@/context/AuthContext';
import { useTheme } from '@/context/ThemeContext';
import { questionRepository } from '@/services/storage/indexeddb.repository';
import { BackupImportPreview } from '@/services/storage/repository.interface';
import { CloudSyncService, SyncStatusSnapshot } from '@/services/cloud/sync.service';
import { APP_CONFIG } from '@/config/app.config';
import { PROFILE_LIST, getBackupFilename } from '@/config/profiles.config';
import { MASTERY_BENCHMARKS } from '@/data/exam-patterns';
import { EXPECTED_CCEE_TOTAL, EXPECTED_CMCE_TOTAL } from '@/data/subject-registry';
import { Difficulty, ExamStage } from '@/types';
import { formatShortDate } from '@/utils/dates';

const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export const SettingsPage: React.FC = () => {
  const navigate = useNavigate();
  const {
    profileId,
    profile,
    profileMeta,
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
  const { authMode, logout, switchProfile } = useAuth();
  const { theme, setTheme } = useTheme();

  const otherProfile = PROFILE_LIST.find((p) => p.id !== profileId) || PROFILE_LIST[0];

  // Study & Account
  const [userName, setUserName] = useState(preferences.userName);
  const [preferredTrack, setPreferredTrack] = useState<ExamStage>(preferences.preferredTrack || 'ccee');
  const [examDate, setExamDate] = useState(preferences.examDate || '');
  const [dailyQuestionTarget, setDailyQuestionTarget] = useState(preferences.dailyQuestionTarget ?? 30);
  const [dailyMinutesTarget, setDailyMinutesTarget] = useState(preferences.dailyMinutesTarget ?? 45);
  const [weekdayStudyMinutes, setWeekdayStudyMinutes] = useState(preferences.weekdayStudyMinutes ?? 120);
  const [weekendStudyMinutes, setWeekendStudyMinutes] = useState(preferences.weekendStudyMinutes ?? 240);
  const [restDays, setRestDays] = useState<number[]>(preferences.restDays ?? []);
  const [revisionBufferDays, setRevisionBufferDays] = useState(preferences.revisionBufferDays ?? 7);
  const [preferredSessionMinutes, setPreferredSessionMinutes] = useState(preferences.preferredSessionMinutes ?? 30);
  const [masteryTargetPct, setMasteryTargetPct] = useState(preferences.masteryTargetPct ?? 85);
  const [preferredDifficulty, setPreferredDifficulty] = useState<Difficulty | 'mixed'>(preferences.preferredDifficulty ?? 'mixed');

  // Exam
  const [passingThreshold, setPassingThreshold] = useState(preferences.practicePassingThreshold);
  const [defaultTimer, setDefaultTimer] = useState(preferences.defaultTimerMinutes);
  const [defaultShuffleOptions, setDefaultShuffleOptions] = useState(preferences.defaultShuffleOptions ?? false);
  const [defaultShuffleQuestions, setDefaultShuffleQuestions] = useState(preferences.defaultShuffleQuestions ?? true);
  const [defaultPracticeTimerEnabled, setDefaultPracticeTimerEnabled] = useState(preferences.defaultPracticeTimerEnabled ?? false);
  const [confirmBeforeLogout, setConfirmBeforeLogout] = useState(preferences.confirmBeforeLogout ?? true);

  // Appearance & Accessibility
  const [themeChoice, setThemeChoice] = useState<'dark' | 'light' | 'system'>(preferences.theme || theme);
  const [keyboardShortcuts, setKeyboardShortcuts] = useState(preferences.keyboardShortcutsEnabled);
  const [reducedMotion, setReducedMotion] = useState(preferences.reducedMotion ?? false);
  const [compactLayout, setCompactLayout] = useState(preferences.compactLayout ?? false);
  const [textScale, setTextScale] = useState<'normal' | 'large'>(preferences.textScale ?? 'normal');

  // Notifications (silent by default)
  const [soundEnabled, setSoundEnabled] = useState(preferences.soundEnabled ?? false);
  const [reminders, setReminders] = useState(
    preferences.reminders ?? {
      revision: true,
      dailyStudy: true,
      examCountdown: true,
      upcomingMock: true,
      silent: true,
    }
  );

  // Sync status
  const [syncStatus, setSyncStatus] = useState<SyncStatusSnapshot | null>(null);
  const [isSyncing, setIsSyncing] = useState(false);

  // Backup import preview state
  const [isExporting, setIsExporting] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);
  const [importSuccess, setImportSuccess] = useState<string | null>(null);
  const [pendingImportPayload, setPendingImportPayload] = useState<unknown | null>(null);
  const [importPreview, setImportPreview] = useState<BackupImportPreview | null>(null);
  const [importMode, setImportMode] = useState<'merge' | 'replace'>('merge');
  const importInputRef = useRef<HTMLInputElement>(null);

  // Destructive modals
  const [isClearAttemptsModalOpen, setIsClearAttemptsModalOpen] = useState(false);
  const [isResetProfileModalOpen, setIsResetProfileModalOpen] = useState(false);
  const [isResetAllModalOpen, setIsResetAllModalOpen] = useState(false);
  const [confirmSharedReset, setConfirmSharedReset] = useState(false);

  useEffect(() => {
    let active = true;
    CloudSyncService.getStatus(profileId)
      .then((snap) => {
        if (active) setSyncStatus(snap);
      })
      .catch(console.error);
    return () => {
      active = false;
    };
  }, [profileId]);

  const applyThemeChoice = (choice: 'dark' | 'light' | 'system') => {
    setThemeChoice(choice);
    if (choice === 'system') {
      const prefersDark =
        typeof window !== 'undefined' && window.matchMedia?.('(prefers-color-scheme: dark)').matches;
      setTheme(prefersDark ? 'dark' : 'light');
    } else {
      setTheme(choice);
    }
  };

  const toggleRestDay = (dayIdx: number) => {
    setRestDays((prev) =>
      prev.includes(dayIdx) ? prev.filter((d) => d !== dayIdx) : [...prev, dayIdx].sort()
    );
  };

  const handleSaveGeneral = (e: React.FormEvent) => {
    e.preventDefault();
    const resolvedTheme: 'dark' | 'light' | 'system' = themeChoice;
    updatePreferences({
      theme: resolvedTheme,
      userName: userName.trim() || profile.displayName,
      preferredTrack,
      examDate: examDate || undefined,
      practicePassingThreshold: passingThreshold,
      defaultTimerMinutes: defaultTimer,
      dailyQuestionTarget,
      dailyMinutesTarget,
      weekdayStudyMinutes,
      weekendStudyMinutes,
      restDays,
      revisionBufferDays,
      preferredSessionMinutes,
      masteryTargetPct,
      preferredDifficulty,
      defaultShuffleOptions,
      defaultShuffleQuestions,
      defaultPracticeTimerEnabled,
      confirmBeforeLogout,
      keyboardShortcutsEnabled: keyboardShortcuts,
      reducedMotion,
      compactLayout,
      textScale,
      soundEnabled,
      reminders,
    });

    addNotification({
      type: 'success',
      title: 'Preferences Saved',
      message: `${profile.displayName}'s settings have been saved independently.`,
    });
  };

  const handleManualSync = async () => {
    setIsSyncing(true);
    try {
      const snap = await CloudSyncService.flushQueue(profileId);
      setSyncStatus(snap);
      addNotification({
        type: snap.state === 'error' ? 'warning' : 'info',
        title: snap.state === 'local_only' ? 'Local-Only Mode' : 'Sync Checked',
        message:
          snap.state === 'local_only'
            ? 'Supabase environment variables are not configured; data remains safely local.'
            : snap.state === 'idle'
            ? 'Offline queue synced.'
            : `Status: ${snap.state} (${snap.pendingCount} pending, ${snap.failedCount} failed).`,
      });
    } finally {
      setIsSyncing(false);
    }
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
      await refreshAppData();

      addNotification({
        type: 'success',
        title: 'Study Backup Exported',
        message: `Downloaded ${filename} (${backup.attempts.length} attempts, ${backup.bookmarks.length} bookmarks, ${backup.personalNotes?.length ?? 0} notes). Passwords and tokens are never included.`,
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

  const handleSelectImportFile = async (file: File) => {
    setImportError(null);
    setImportSuccess(null);
    try {
      if (file.size > 25 * 1024 * 1024) {
        throw new Error('Backup file exceeds the 25 MB safety limit.');
      }
      const text = await file.text();
      let parsed: unknown;
      try {
        parsed = JSON.parse(text);
      } catch {
        throw new Error('Selected file is not valid JSON.');
      }
      const preview = await questionRepository.previewProfileBackup(profileId, parsed);
      setPendingImportPayload(parsed);
      setImportPreview(preview);
      setImportMode('merge');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Backup validation failed.';
      setImportError(msg);
      addNotification({
        type: 'error',
        title: 'Backup Rejected',
        message: msg,
      });
    }
  };

  const handleConfirmImport = async () => {
    if (!pendingImportPayload) return;
    setIsImporting(true);
    setImportError(null);
    setImportSuccess(null);
    try {
      const result = await questionRepository.importProfileBackup(profileId, pendingImportPayload, {
        mode: importMode,
      });
      await refreshAppData();
      const fresh = questionRepository.getPreferences(profileId);
      setUserName(fresh.userName);
      setPreferredTrack(fresh.preferredTrack || 'ccee');
      setExamDate(fresh.examDate || '');
      setPassingThreshold(fresh.practicePassingThreshold);
      setDefaultTimer(fresh.defaultTimerMinutes);
      setDailyQuestionTarget(fresh.dailyQuestionTarget ?? 30);
      setDailyMinutesTarget(fresh.dailyMinutesTarget ?? 45);
      setSoundEnabled(fresh.soundEnabled ?? false);
      setKeyboardShortcuts(fresh.keyboardShortcutsEnabled);
      setPendingImportPayload(null);
      setImportPreview(null);

      const summary = `Restored ${result.attemptsImported} attempt(s), ${result.bookmarksImported} bookmark(s), and ${result.notesImported ?? 0} note(s) into ${profile.displayName}'s profile (${importMode} mode${result.attemptsSkippedConflicts > 0 ? `, ${result.attemptsSkippedConflicts} duplicates skipped` : ''}).`;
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
        title: 'Backup Import Failed',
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
        message: `All attempts for ${profile.displayName} were cleared. ${otherProfile.displayName}'s progress is untouched.`,
      });
    } catch (e) {
      console.error(e);
      addNotification({ type: 'error', title: 'Error', message: 'Failed to clear attempts.' });
    }
  };

  const handleResetProfile = async () => {
    try {
      await questionRepository.resetProfileProgress(profileId);
      await refreshAppData();
      const fresh = questionRepository.getPreferences(profileId);
      setUserName(fresh.userName);
      setPreferredTrack(fresh.preferredTrack || 'ccee');
      setExamDate(fresh.examDate || '');
      setPassingThreshold(fresh.practicePassingThreshold);
      setDefaultTimer(fresh.defaultTimerMinutes);
      setDailyQuestionTarget(fresh.dailyQuestionTarget ?? 30);
      setDailyMinutesTarget(fresh.dailyMinutesTarget ?? 45);
      setKeyboardShortcuts(fresh.keyboardShortcutsEnabled);
      setSoundEnabled(fresh.soundEnabled ?? false);
      setIsResetProfileModalOpen(false);
      addNotification({
        type: 'info',
        title: `${profile.displayName}'s Progress Reset`,
        message: `${profile.displayName}'s personal study data was reset. ${otherProfile.displayName}'s data and shared question banks are untouched.`,
      });
    } catch (e) {
      console.error(e);
      addNotification({ type: 'error', title: 'Error', message: 'Failed to reset profile progress.' });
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
      addNotification({ type: 'error', title: 'Error', message: 'Failed to reset shared database.' });
    }
  };

  return (
    <div className="space-y-6 animate-fadeIn max-w-4xl mx-auto pb-16">
      {/* Header */}
      <div>
        <h1 className="workspace-title">{profile.displayName}&apos;s Settings</h1>
        <p className="workspace-description">
          Personal targets, exam defaults, appearance, silent reminders, backup portability, and sync status — strictly isolated from {otherProfile.displayName}.
        </p>
      </div>

      {/* A. Account & Sync Status */}
      <Card padding="md" className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div
              className={`w-12 h-12 rounded-2xl flex items-center justify-center text-lg font-bold shadow-subtle ${profile.avatarBgClass}`}
              aria-hidden="true"
            >
              {profile.avatarInitials}
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-base font-bold text-nexus-text">{profile.displayName}</h2>
                <Badge variant="outline" size="sm">{profile.role}</Badge>
                <Badge variant={authMode === 'supabase' ? 'success' : 'warning'} size="sm">
                  {authMode === 'supabase' ? 'Supabase Auth' : 'Local Profile Gate'}
                </Badge>
              </div>
              <p className="text-xs font-mono text-nexus-text-muted mt-0.5">
                Profile ID: {profile.id} • Sync:{' '}
                {syncStatus ? syncStatus.state.replace('_', ' ').toUpperCase() : 'CHECKING…'}
                {syncStatus?.pendingCount ? ` (${syncStatus.pendingCount} pending)` : ''}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              isLoading={isSyncing}
              icon={<Cloud className="w-3.5 h-3.5" />}
              onClick={() => void handleManualSync()}
            >
              Sync Status
            </Button>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              icon={<ArrowLeftRight className="w-3.5 h-3.5" />}
              onClick={async () => {
                await switchProfile(otherProfile.id);
                navigate('/login', { replace: true });
              }}
            >
              Switch to {otherProfile.displayName}
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              icon={<LogOut className="w-3.5 h-3.5" />}
              onClick={async () => {
                await logout();
                navigate('/login', { replace: true });
              }}
            >
              Log Out
            </Button>
          </div>
        </div>

        {syncStatus?.state === 'local_only' && (
          <div className="p-2.5 rounded-lg bg-nexus-elevated/40 border border-nexus-border text-[11px] text-nexus-text-secondary flex items-start gap-2">
            <Info className="w-3.5 h-3.5 text-nexus-accent shrink-0 mt-0.5" />
            <span>
              Cloud synchronization is optional and currently unconfigured (local-only mode). See <code>.env.example</code> and <code>supabase/migrations/0001_nexus_schema.sql</code> to enable Supabase Auth + PostgreSQL RLS sync across devices.
            </span>
          </div>
        )}
      </Card>

      <form onSubmit={handleSaveGeneral} className="space-y-6">
        {/* B. Study Preferences */}
        <Card padding="md" className="space-y-4">
          <h3 className="text-xs font-semibold text-nexus-text uppercase tracking-wider flex items-center gap-2">
            <Target className="w-4 h-4 text-nexus-accent" />
            Study Preferences ({profile.displayName})
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div>
              <label htmlFor="candidate-name" className="text-xs font-medium text-nexus-text block mb-1">
                Display Name
              </label>
              <input
                id="candidate-name"
                type="text"
                value={userName}
                onChange={(e) => setUserName(e.target.value)}
                className="w-full bg-nexus-elevated border border-nexus-border rounded px-3 py-1.5 text-xs text-nexus-text focus:outline-none focus:border-nexus-accent"
              />
            </div>

            <div>
              <label htmlFor="preferred-track" className="text-xs font-medium text-nexus-text block mb-1">
                Preferred Preparation Track
              </label>
              <select
                id="preferred-track"
                value={preferredTrack}
                onChange={(e) => setPreferredTrack(e.target.value as ExamStage)}
                className="w-full bg-nexus-elevated border border-nexus-border rounded px-3 py-1.5 text-xs text-nexus-text"
              >
                <option value="ccee">CCEE (Primary Focus)</option>
                <option value="cmce">CMCE</option>
              </select>
            </div>

            <div>
              <label htmlFor="exam-date" className="text-xs font-medium text-nexus-text block mb-1">
                Target Examination Date
              </label>
              <input
                id="exam-date"
                type="date"
                value={examDate}
                onChange={(e) => setExamDate(e.target.value)}
                className="w-full bg-nexus-elevated border border-nexus-border rounded px-3 py-1.5 text-xs text-nexus-text"
              />
            </div>

            <div>
              <label htmlFor="daily-q-target" className="text-xs font-medium text-nexus-text block mb-1">
                Daily Question Goal
              </label>
              <input
                id="daily-q-target"
                type="number"
                min={5}
                max={300}
                step={5}
                value={dailyQuestionTarget}
                onChange={(e) => setDailyQuestionTarget(Number(e.target.value))}
                className="w-full bg-nexus-elevated border border-nexus-border rounded px-3 py-1.5 text-xs text-nexus-text"
              />
            </div>

            <div>
              <label htmlFor="daily-min-target" className="text-xs font-medium text-nexus-text block mb-1">
                Daily Study Duration (min)
              </label>
              <input
                id="daily-min-target"
                type="number"
                min={10}
                max={480}
                step={5}
                value={dailyMinutesTarget}
                onChange={(e) => setDailyMinutesTarget(Number(e.target.value))}
                className="w-full bg-nexus-elevated border border-nexus-border rounded px-3 py-1.5 text-xs text-nexus-text"
              />
            </div>

            <div>
              <label htmlFor="mastery-target" className="text-xs font-medium text-nexus-text block mb-1">
                Mastery Target (%)
              </label>
              <input
                id="mastery-target"
                type="number"
                min={50}
                max={98}
                step={5}
                value={masteryTargetPct}
                onChange={(e) => setMasteryTargetPct(Number(e.target.value))}
                className="w-full bg-nexus-elevated border border-nexus-border rounded px-3 py-1.5 text-xs text-nexus-text"
              />
            </div>

            <div>
              <label htmlFor="weekday-mins" className="text-xs font-medium text-nexus-text block mb-1">
                Weekday Available Time (min)
              </label>
              <input
                id="weekday-mins"
                type="number"
                min={15}
                max={600}
                step={15}
                value={weekdayStudyMinutes}
                onChange={(e) => setWeekdayStudyMinutes(Number(e.target.value))}
                className="w-full bg-nexus-elevated border border-nexus-border rounded px-3 py-1.5 text-xs text-nexus-text"
              />
            </div>

            <div>
              <label htmlFor="weekend-mins" className="text-xs font-medium text-nexus-text block mb-1">
                Weekend Available Time (min)
              </label>
              <input
                id="weekend-mins"
                type="number"
                min={15}
                max={720}
                step={15}
                value={weekendStudyMinutes}
                onChange={(e) => setWeekendStudyMinutes(Number(e.target.value))}
                className="w-full bg-nexus-elevated border border-nexus-border rounded px-3 py-1.5 text-xs text-nexus-text"
              />
            </div>

            <div>
              <label htmlFor="preferred-difficulty" className="text-xs font-medium text-nexus-text block mb-1">
                Preferred Practice Difficulty
              </label>
              <select
                id="preferred-difficulty"
                value={preferredDifficulty}
                onChange={(e) => setPreferredDifficulty(e.target.value as Difficulty | 'mixed')}
                className="w-full bg-nexus-elevated border border-nexus-border rounded px-3 py-1.5 text-xs text-nexus-text"
              >
                <option value="mixed">Mixed</option>
                <option value="foundational">Foundational</option>
                <option value="intermediate">Intermediate</option>
                <option value="advanced">Advanced</option>
              </select>
            </div>
          </div>

          <div className="pt-2 border-t border-nexus-border flex flex-wrap items-center gap-4">
            <div className="flex items-center gap-2 text-xs">
              <label htmlFor="buffer-days" className="text-nexus-text-secondary">Revision Buffer Days:</label>
              <input
                id="buffer-days"
                type="number"
                min={0}
                max={30}
                value={revisionBufferDays}
                onChange={(e) => setRevisionBufferDays(Number(e.target.value))}
                className="w-16 bg-nexus-elevated border border-nexus-border rounded px-2 py-1 text-xs font-mono text-nexus-text"
              />
            </div>
            <div className="flex items-center gap-2 text-xs">
              <label htmlFor="session-mins" className="text-nexus-text-secondary">Session Length (min):</label>
              <input
                id="session-mins"
                type="number"
                min={10}
                max={120}
                step={5}
                value={preferredSessionMinutes}
                onChange={(e) => setPreferredSessionMinutes(Number(e.target.value))}
                className="w-16 bg-nexus-elevated border border-nexus-border rounded px-2 py-1 text-xs font-mono text-nexus-text"
              />
            </div>
            <div className="flex flex-wrap items-center gap-1.5 text-xs">
              <span className="text-nexus-text-secondary mr-1">Rest Days:</span>
              {DAY_NAMES.map((day, idx) => (
                <button
                  key={day}
                  type="button"
                  onClick={() => toggleRestDay(idx)}
                  className={`px-2 py-0.5 rounded-full text-[11px] font-mono border transition-colors ${
                    restDays.includes(idx)
                      ? 'bg-nexus-accent text-white dark:text-[#101316] border-nexus-accent font-semibold'
                      : 'bg-nexus-elevated border-nexus-border text-nexus-text-muted hover:text-nexus-text'
                  }`}
                >
                  {day}
                </button>
              ))}
            </div>
          </div>
        </Card>

        {/* C. Examination Preferences */}
        <Card padding="md" className="space-y-4">
          <h3 className="text-xs font-semibold text-nexus-text uppercase tracking-wider flex items-center gap-2">
            <Sliders className="w-4 h-4 text-nexus-cyan" />
            Examination Preferences
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <div className="flex justify-between items-center mb-1">
                <label htmlFor="passing-threshold" className="text-xs font-medium text-nexus-text">
                  Practice Passing Threshold:
                </label>
                <span className="font-mono font-bold text-nexus-cyan text-sm">{passingThreshold}%</span>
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
              <span className="text-[10px] text-nexus-text-muted block mt-1">
                Personal scorecard benchmark (not an official C-DAC qualifying mark).
              </span>
            </div>

            <div>
              <label htmlFor="default-timer" className="text-xs font-medium text-nexus-text block mb-1">
                Default Mock Timer (Minutes)
              </label>
              <input
                id="default-timer"
                type="number"
                min="10"
                max="240"
                step="5"
                value={defaultTimer}
                onChange={(e) => setDefaultTimer(Number(e.target.value))}
                className="w-32 bg-nexus-elevated border border-nexus-border rounded px-3 py-1.5 text-xs text-nexus-text"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2 border-t border-nexus-border text-xs">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={defaultShuffleQuestions}
                onChange={(e) => setDefaultShuffleQuestions(e.target.checked)}
                className="rounded text-nexus-accent"
              />
              <span className="text-nexus-text">Shuffle questions by default</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={defaultShuffleOptions}
                onChange={(e) => setDefaultShuffleOptions(e.target.checked)}
                className="rounded text-nexus-accent"
              />
              <span className="text-nexus-text">Shuffle options by default (preserves keys)</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={defaultPracticeTimerEnabled}
                onChange={(e) => setDefaultPracticeTimerEnabled(e.target.checked)}
                className="rounded text-nexus-accent"
              />
              <span className="text-nexus-text">Enable practice countdown timer by default</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={confirmBeforeLogout}
                onChange={(e) => setConfirmBeforeLogout(e.target.checked)}
                className="rounded text-nexus-accent"
              />
              <span className="text-nexus-text">Confirm before logout when an exam is active</span>
            </label>
          </div>

          <div className="p-3 rounded-lg bg-nexus-elevated/40 border border-nexus-border space-y-1.5">
            <div className="text-[11px] font-semibold text-nexus-text">Evidence Mastery Bands (Reference)</div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 text-[11px]">
              {MASTERY_BENCHMARKS.map((band) => (
                <div key={band.id} className="flex items-center justify-between gap-2 px-2 py-1 rounded bg-nexus-surface border border-nexus-border/60">
                  <span className="font-mono text-nexus-text-muted">{band.minPct}–{band.maxPct}%</span>
                  <span className="font-medium text-nexus-text">{band.label}</span>
                </div>
              ))}
            </div>
          </div>
        </Card>

        {/* D. Appearance & Accessibility */}
        <Card padding="md" className="space-y-4">
          <h3 className="text-xs font-semibold text-nexus-text uppercase tracking-wider flex items-center gap-2">
            <Moon className="w-4 h-4 text-nexus-accent" />
            Appearance & Accessibility
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {[
              { id: 'dark' as const, label: 'Dark Cinema', desc: 'Low-glare charcoal & teal', icon: Moon },
              { id: 'light' as const, label: 'Light Editorial', desc: 'Warm ivory paper & forest green', icon: Sun },
              { id: 'system' as const, label: 'System Theme', desc: 'Match OS preference', icon: Monitor },
            ].map((opt) => {
              const Icon = opt.icon;
              const active = themeChoice === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => applyThemeChoice(opt.id)}
                  className={`p-3 rounded-xl border text-left flex items-start gap-2.5 transition-all cursor-pointer ${
                    active
                      ? 'bg-nexus-elevated border-nexus-accent ring-1 ring-nexus-accent'
                      : 'bg-nexus-elevated/40 border-nexus-border hover:bg-nexus-elevated'
                  }`}
                >
                  <Icon className="w-4 h-4 text-nexus-accent shrink-0 mt-0.5" />
                  <div>
                    <div className="text-xs font-bold text-nexus-text">{opt.label}</div>
                    <p className="text-[10px] text-nexus-text-muted mt-0.5">{opt.desc}</p>
                  </div>
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2 border-t border-nexus-border text-xs">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={keyboardShortcuts}
                onChange={(e) => setKeyboardShortcuts(e.target.checked)}
                className="rounded text-nexus-accent"
              />
              <span className="text-nexus-text">Enable hotkeys (Ctrl+K, A–D / 1–4, Arrows, K)</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={reducedMotion}
                onChange={(e) => setReducedMotion(e.target.checked)}
                className="rounded text-nexus-accent"
              />
              <span className="text-nexus-text">Reduced motion (disable transitions/animations)</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={compactLayout}
                onChange={(e) => setCompactLayout(e.target.checked)}
                className="rounded text-nexus-accent"
              />
              <span className="text-nexus-text">Compact spacing layout</span>
            </label>
            <div className="flex items-center gap-2">
              <label htmlFor="text-scale" className="text-nexus-text">Reading Text Size:</label>
              <select
                id="text-scale"
                value={textScale}
                onChange={(e) => setTextScale(e.target.value as 'normal' | 'large')}
                className="rounded bg-nexus-elevated border border-nexus-border px-2 py-1 text-xs text-nexus-text"
              >
                <option value="normal">Standard</option>
                <option value="large">Large (+12%)</option>
              </select>
            </div>
          </div>
        </Card>

        {/* E. Notifications & Reminders (Silent by Default) */}
        <Card padding="md" className="space-y-3">
          <h3 className="text-xs font-semibold text-nexus-text uppercase tracking-wider flex items-center gap-2">
            <Bell className="w-4 h-4 text-nexus-accent" />
            Notifications & Reminders (Silent by Default)
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={reminders.revision}
                onChange={(e) => setReminders((r) => ({ ...r, revision: e.target.checked }))}
                className="rounded text-nexus-accent"
              />
              <span className="text-nexus-text">SRS revision reminders</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={reminders.dailyStudy}
                onChange={(e) => setReminders((r) => ({ ...r, dailyStudy: e.target.checked }))}
                className="rounded text-nexus-accent"
              />
              <span className="text-nexus-text">Daily target reminders</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={reminders.examCountdown}
                onChange={(e) => setReminders((r) => ({ ...r, examCountdown: e.target.checked }))}
                className="rounded text-nexus-accent"
              />
              <span className="text-nexus-text">Examination countdown notices</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={reminders.upcomingMock}
                onChange={(e) => setReminders((r) => ({ ...r, upcomingMock: e.target.checked }))}
                className="rounded text-nexus-accent"
              />
              <span className="text-nexus-text">Upcoming mock examination reminders</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={reminders.silent}
                onChange={(e) => setReminders((r) => ({ ...r, silent: e.target.checked }))}
                className="rounded text-nexus-accent"
              />
              <span className="text-nexus-text">Keep reminders silent (recommended)</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={soundEnabled}
                onChange={(e) => setSoundEnabled(e.target.checked)}
                className="rounded text-nexus-accent"
              />
              <span className="text-nexus-text">Audible feedback on answer submit (off by default)</span>
            </label>
          </div>
        </Card>

        <div className="flex justify-end">
          <Button variant="primary" size="md" type="submit">
            Save {profile.displayName}&apos;s Preferences
          </Button>
        </div>
      </form>

      {/* F. Data Management — Backup & Restore */}
      <Card padding="md" className="border-t-2 border-t-nexus-accent space-y-4">
        <div>
          <h3 className="text-xs font-semibold text-nexus-text uppercase tracking-wider flex items-center gap-2">
            <Download className="w-4 h-4 text-nexus-accent" />
            Study Progress Backup ({profile.displayName})
          </h3>
          <p className="text-xs text-nexus-text-secondary mt-1 leading-relaxed">
            Schema v2 export includes {profile.displayName}&apos;s attempts, bookmarks, notes, error notebook, SRS schedule, planner tasks, presets, syllabus checks, and preferences. Passwords and auth tokens are <strong>never</strong> exported.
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
            Export Backup ({getBackupFilename(profileId)})
          </Button>

          <input
            ref={importInputRef}
            type="file"
            accept=".json,application/json"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) {
                void handleSelectImportFile(file);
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
            Preview &amp; Import Backup
          </Button>
        </div>

        {profileMeta.backupHistory && profileMeta.backupHistory.length > 0 && (
          <div className="pt-2 border-t border-nexus-border space-y-1">
            <div className="text-[11px] font-semibold text-nexus-text-secondary">Recent Backup Exports</div>
            <div className="space-y-1 text-[11px] font-mono text-nexus-text-muted">
              {profileMeta.backupHistory.slice(0, 5).map((entry, idx) => (
                <div key={idx} className="flex items-center justify-between gap-2">
                  <span>{formatShortDate(entry.exportedAt.slice(0, 10))}</span>
                  <span>
                    {entry.attemptsCount} attempts · {entry.bookmarksCount} bookmarks · {entry.notesCount} notes
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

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

      <details className="nexus-disclosure"><summary>Advanced maintenance and reset controls</summary><div className="space-y-4 mt-3">
      {/* Personal Study Data Reset (Isolated) */}
      <Card padding="md" className="border-t-2 border-t-amber-500 space-y-4">
        <div>
          <h3 className="text-xs font-semibold text-nexus-text uppercase tracking-wider flex items-center gap-2">
            <RotateCcw className="w-4 h-4 text-amber-500" />
            Personal Study Data Reset ({profile.displayName} Only)
          </h3>
          <p className="text-xs text-nexus-text-secondary mt-1 leading-relaxed">
            Affects <strong>only {profile.displayName}</strong>. {otherProfile.displayName}&apos;s data and shared question banks remain completely untouched.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <Button variant="outline" size="sm" icon={<Trash2 className="w-3.5 h-3.5" />} onClick={() => setIsClearAttemptsModalOpen(true)}>
            Clear {profile.displayName}&apos;s Attempts
          </Button>
          <Button variant="danger" size="sm" icon={<RotateCcw className="w-3.5 h-3.5" />} onClick={() => setIsResetProfileModalOpen(true)}>
            Reset {profile.displayName}&apos;s Study Progress
          </Button>
        </div>
      </Card>

      {/* Shared Question Bank Maintenance (Both Profiles) */}
      <Card padding="md" className="border-t-2 border-t-nexus-error space-y-4">
        <div>
          <h3 className="text-xs font-semibold text-nexus-text uppercase tracking-wider flex items-center gap-2">
            <HardDrive className="w-4 h-4 text-nexus-error" />
            Shared Question Bank Maintenance (Both Profiles)
          </h3>
          <p className="text-xs text-nexus-text-secondary mt-1 leading-relaxed">
            Shared read-only banks stored once for both Mayur and Sakshi.
          </p>
        </div>

        <div className="p-3 rounded bg-nexus-elevated/40 border border-nexus-border font-mono text-xs text-nexus-text-muted space-y-1">
          <div>Platform: <strong>{APP_CONFIG.name}</strong></div>
          <div>Storage Engine: <strong>HTML5 IndexedDB (v4 Profile-Isolated)</strong></div>
          <div>Shared Questions Stored: <strong>{totalQuestionsCount.toLocaleString()} records</strong></div>
          <div>CMCE: <strong>{cmceQuestionsCount.toLocaleString()}</strong> • CCEE: <strong>{cceeQuestionsCount.toLocaleString()}</strong></div>
          <div>
            Migration Status:{' '}
            <strong className={migrationReport?.status === 'complete' ? 'text-nexus-success' : 'text-nexus-warning'}>
              {migrationReport ? migrationReport.status.toUpperCase() : 'UNKNOWN'}
            </strong>
          </div>
          {migrationReport && migrationReport.failedBanks.length > 0 && (
            <div className="pt-2">
              <Button variant="outline" size="sm" isLoading={isRetryingMigration} icon={<RefreshCw className="w-3.5 h-3.5" />} onClick={() => void retryMigration()}>
                Retry Failed Banks ({migrationReport.failedBanks.length})
              </Button>
            </div>
          )}
        </div>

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
      </Card>

      </div></details>
      {/* Backup Import Preview Modal */}
      {importPreview && (
        <Modal
          isOpen={!!importPreview}
          onClose={() => {
            setImportPreview(null);
            setPendingImportPayload(null);
          }}
          title="Preview Study Backup Import"
          maxWidth="md"
        >
          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-2 gap-2 font-mono">
              <div className="p-2.5 rounded bg-nexus-elevated border border-nexus-border">
                Profile Owner: <strong>{importPreview.profileId}</strong>
              </div>
              <div className="p-2.5 rounded bg-nexus-elevated border border-nexus-border">
                Schema: <strong>v{importPreview.schemaVersion}</strong>
              </div>
              <div className="p-2.5 rounded bg-nexus-elevated border border-nexus-border">
                Attempts: <strong>{importPreview.attemptsCount}</strong> ({importPreview.duplicateAttemptsCount} dup)
              </div>
              <div className="p-2.5 rounded bg-nexus-elevated border border-nexus-border">
                Bookmarks: <strong>{importPreview.bookmarksCount}</strong>
              </div>
              <div className="p-2.5 rounded bg-nexus-elevated border border-nexus-border">
                Notes: <strong>{importPreview.notesCount}</strong> · SRS: <strong>{importPreview.revisionCount}</strong>
              </div>
              <div className="p-2.5 rounded bg-nexus-elevated border border-nexus-border">
                Tasks: <strong>{importPreview.tasksCount}</strong> · Presets: <strong>{importPreview.presetsCount}</strong>
              </div>
            </div>

            <div className="space-y-2 pt-2 border-t border-nexus-border">
              <span className="font-semibold text-nexus-text block">Import Strategy</span>
              <label className="flex items-start gap-2 cursor-pointer">
                <input
                  type="radio"
                  name="backup_import_mode"
                  checked={importMode === 'merge'}
                  onChange={() => setImportMode('merge')}
                  className="mt-0.5 text-nexus-accent"
                />
                <span>
                  <strong>Safe Merge (Recommended):</strong> Keep existing local records and add non-duplicate entries.
                </span>
              </label>
              <label className="flex items-start gap-2 cursor-pointer">
                <input
                  type="radio"
                  name="backup_import_mode"
                  checked={importMode === 'replace'}
                  onChange={() => setImportMode('replace')}
                  className="mt-0.5 text-nexus-error"
                />
                <span>
                  <strong>Replace {profile.displayName}&apos;s Data:</strong> Snapshot current state for rollback, then replace with backup contents.
                </span>
              </label>
            </div>

            {importPreview.warnings.length > 0 && (
              <div className="p-2.5 rounded bg-nexus-warning/10 border border-nexus-warning/30 text-nexus-warning space-y-1">
                {importPreview.warnings.map((w, i) => (
                  <div key={i}>• {w}</div>
                ))}
              </div>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setImportPreview(null);
                  setPendingImportPayload(null);
                }}
              >
                Cancel
              </Button>
              <Button
                variant={importMode === 'replace' ? 'danger' : 'primary'}
                size="sm"
                isLoading={isImporting}
                onClick={() => void handleConfirmImport()}
              >
                {importMode === 'replace' ? 'Replace & Restore' : 'Merge & Restore'}
              </Button>
            </div>
          </div>
        </Modal>
      )}

      {/* Clear Attempts Modal */}
      {isClearAttemptsModalOpen && (
        <Modal isOpen={isClearAttemptsModalOpen} onClose={() => setIsClearAttemptsModalOpen(false)} title={`Clear ${profile.displayName}'s Attempts`} maxWidth="sm">
          <div className="space-y-4">
            <p className="text-xs text-nexus-text-secondary leading-relaxed">
              Removes all attempts belonging to <strong>{profile.displayName}</strong>. {otherProfile.displayName}&apos;s data and shared banks remain untouched.
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" size="sm" onClick={() => setIsClearAttemptsModalOpen(false)}>Cancel</Button>
              <Button variant="danger" size="sm" onClick={() => void handleClearAttempts()}>Clear Attempts</Button>
            </div>
          </div>
        </Modal>
      )}

      {/* Reset Own Profile Modal */}
      {isResetProfileModalOpen && (
        <Modal isOpen={isResetProfileModalOpen} onClose={() => setIsResetProfileModalOpen(false)} title={`Reset ${profile.displayName}'s Progress`} maxWidth="md">
          <div className="space-y-4">
            <p className="text-xs text-nexus-text-secondary leading-relaxed">
              Permanently clears attempts, bookmarks, notes, SRS schedules, planner tasks, presets, and preferences for <strong>{profile.displayName}</strong> only. <strong>{otherProfile.displayName}</strong> and shared question banks are NOT affected.
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" size="sm" onClick={() => setIsResetProfileModalOpen(false)}>Cancel</Button>
              <Button variant="danger" size="sm" onClick={() => void handleResetProfile()}>Reset {profile.displayName}</Button>
            </div>
          </div>
        </Modal>
      )}

      {/* Factory Reset Shared DB Modal */}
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
                <strong>High-impact shared action:</strong> Wipes all stored questions (including user imports) AND clears progress for <strong>BOTH Mayur and Sakshi</strong>, then re-seeds CMCE ({EXPECTED_CMCE_TOTAL.toLocaleString()}) and CCEE ({EXPECTED_CCEE_TOTAL.toLocaleString()}).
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
              <Button variant="outline" size="sm" onClick={() => { setIsResetAllModalOpen(false); setConfirmSharedReset(false); }}>Cancel</Button>
              <Button variant="danger" size="sm" disabled={!confirmSharedReset} onClick={() => void handleResetAllData()}>
                Confirm Shared Factory Reset
              </Button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
};
