import React, { createContext, useContext, useEffect, useState, useCallback, useRef } from 'react';
import { questionRepository } from '@/services/storage/indexeddb.repository';
import { AttemptRecord, BookmarkRecord, MigrationReport, ProfileProgressMeta, UserPreferences } from '@/types';
import { getQuestionStage } from '@/data/subject-registry';
import { CandidateProfile, ProfileId, getProfileById } from '@/config/profiles.config';
import { useTheme } from '@/context/ThemeContext';

export interface ToastNotification {
  id: string;
  type: 'info' | 'success' | 'warning' | 'error';
  title: string;
  message?: string;
  timestamp: number;
}

interface AppContextType {
  profileId: ProfileId;
  profile: CandidateProfile;
  profileMeta: ProfileProgressMeta;
  updateProfileMeta: (partial: Partial<ProfileProgressMeta>) => Promise<void>;
  isInitialized: boolean;
  totalQuestionsCount: number;
  cmceQuestionsCount: number;
  cceeQuestionsCount: number;
  isCmceLoaded: boolean;
  isLoadingCmce: boolean;
  loadCmceBanks: () => Promise<MigrationReport>;
  migrationReport: MigrationReport | null;
  isRetryingMigration: boolean;
  retryMigration: () => Promise<MigrationReport>;
  bookmarks: Set<string>;
  bookmarkRecords: BookmarkRecord[];
  toggleBookmark: (questionId: string) => Promise<boolean>;
  isBookmarked: (questionId: string) => boolean;
  preferences: UserPreferences;
  updatePreferences: (prefs: Partial<UserPreferences>) => void;
  lastInProgressAttempt: AttemptRecord | null;
  commandPaletteOpen: boolean;
  setCommandPaletteOpen: (open: boolean) => void;
  notifications: ToastNotification[];
  addNotification: (notification: Omit<ToastNotification, 'id' | 'timestamp'>) => void;
  dismissNotification: (id: string) => void;
  refreshAppData: () => Promise<void>;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

export const AppProvider: React.FC<{ profileId: ProfileId; children: React.ReactNode }> = ({
  profileId,
  children,
}) => {
  const profile = getProfileById(profileId);
  const { applyThemeSilently, registerPersistHandler } = useTheme();
  const capturedProfileIdRef = useRef<ProfileId>(profileId);
  capturedProfileIdRef.current = profileId;

  const [isInitialized, setIsInitialized] = useState(false);
  const [totalQuestionsCount, setTotalQuestionsCount] = useState(0);
  const [cmceQuestionsCount, setCmceQuestionsCount] = useState(0);
  const [cceeQuestionsCount, setCceeQuestionsCount] = useState(0);
  const [isCmceLoaded, setIsCmceLoaded] = useState(false);
  const [isLoadingCmce, setIsLoadingCmce] = useState(false);
  const [migrationReport, setMigrationReport] = useState<MigrationReport | null>(null);
  const [isRetryingMigration, setIsRetryingMigration] = useState(false);
  const [bookmarks, setBookmarks] = useState<Set<string>>(new Set());
  const [bookmarkRecords, setBookmarkRecords] = useState<BookmarkRecord[]>([]);
  const [preferences, setPreferences] = useState<UserPreferences>(() =>
    questionRepository.getPreferences(profileId)
  );
  const [profileMeta, setProfileMeta] = useState<ProfileProgressMeta>(() => ({
    profileId,
    updatedAt: new Date().toISOString(),
  }));
  const [lastInProgressAttempt, setLastInProgressAttempt] = useState<AttemptRecord | null>(null);
  const [commandPaletteOpen, setCommandPaletteOpen] = useState(false);
  const [notifications, setNotifications] = useState<ToastNotification[]>([]);

  const addNotification = useCallback((notif: Omit<ToastNotification, 'id' | 'timestamp'>) => {
    const id = `notif_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const newNotif: ToastNotification = { ...notif, id, timestamp: Date.now() };
    setNotifications((prev) => [newNotif, ...prev.slice(0, 9)]);

    // Auto dismiss after 5 seconds
    setTimeout(() => {
      setNotifications((prev) => prev.filter((n) => n.id !== id));
    }, 5000);
  }, []);

  const dismissNotification = useCallback((id: string) => {
    setNotifications((prev) => prev.filter((n) => n.id !== id));
  }, []);

  // Sync theme changes strictly to this authenticated profile's preferences
  useEffect(() => {
    const activeId = profileId;
    const initialPrefs = questionRepository.getPreferences(activeId);
    applyThemeSilently(initialPrefs.theme === 'light' ? 'light' : 'dark');
    registerPersistHandler((nextTheme) => {
      questionRepository.savePreferences(activeId, { theme: nextTheme });
      setPreferences((prev) => ({ ...prev, theme: nextTheme }));
    });
    return () => {
      registerPersistHandler(null);
    };
  }, [profileId, applyThemeSilently, registerPersistHandler]);

  const refreshAppData = useCallback(async () => {
    const activeId = profileId;
    try {
      const [allQ, bms, attempts, meta] = await Promise.all([
        questionRepository.getAllQuestions(),
        questionRepository.getBookmarks(activeId),
        questionRepository.getAllAttempts(activeId),
        questionRepository.getProfileMeta(activeId),
      ]);

      // Guard against stale async writes if component unmounted/switched
      if (capturedProfileIdRef.current !== activeId) return;

      setTotalQuestionsCount(allQ.length);
      let cmce = 0;
      let ccee = 0;
      for (const q of allQ) {
        const st = getQuestionStage(q);
        if (st === 'cmce') cmce++;
        else if (st === 'ccee') ccee++;
      }
      setCmceQuestionsCount(cmce);
      setCceeQuestionsCount(ccee);
      setIsCmceLoaded(questionRepository.isStageLoaded('cmce'));
      setMigrationReport(questionRepository.getLastMigrationReport());

      setBookmarkRecords(bms);
      setBookmarks(new Set(bms.map((b) => b.questionId)));

      const inProgress = attempts.find((a) => !a.isCompleted) || null;
      setLastInProgressAttempt(inProgress);

      if (meta) {
        setProfileMeta(meta);
      } else {
        setProfileMeta({ profileId: activeId, updatedAt: new Date().toISOString() });
      }
      setPreferences(questionRepository.getPreferences(activeId));
    } catch (e) {
      console.error('Failed to refresh app data', e);
    }
  }, [profileId]);

  const updateProfileMeta = useCallback(
    async (partial: Partial<ProfileProgressMeta>) => {
      const activeId = profileId;
      const { profileId: _ignored, ...rest } = partial;
      void _ignored;
      await questionRepository.saveProfileMeta(activeId, rest);
      if (capturedProfileIdRef.current === activeId) {
        setProfileMeta((prev) => ({
          ...prev,
          ...rest,
          profileId: activeId,
          updatedAt: new Date().toISOString(),
        }));
      }
    },
    [profileId]
  );

  const loadCmceBanks = useCallback(async (): Promise<MigrationReport> => {
    setIsLoadingCmce(true);
    try {
      const report = await questionRepository.loadStageBanks('cmce');
      await refreshAppData();
      if (report.totalInserted > 0) {
        addNotification({
          type: report.status === 'complete' ? 'success' : 'warning',
          title: report.status === 'complete' ? 'CMCE Bank Loaded' : 'CMCE Load Partial',
          message:
            report.status === 'complete'
              ? `Loaded ${report.totalInserted.toLocaleString()} CMCE questions into local storage.`
              : `Some CMCE bank(s) failed: ${report.failedBanks.join(', ')}.`,
        });
      }
      return report;
    } finally {
      setIsLoadingCmce(false);
    }
  }, [refreshAppData, addNotification]);

  const retryMigration = useCallback(async (): Promise<MigrationReport> => {
    setIsRetryingMigration(true);
    try {
      const report = await questionRepository.retryFailedMigrations();
      await refreshAppData();
      addNotification({
        type: report.status === 'complete' ? 'success' : report.status === 'partial' ? 'warning' : 'error',
        title:
          report.status === 'complete'
            ? 'Question Banks Synced'
            : report.status === 'partial'
            ? 'Partial Question Bank Load'
            : 'Question Bank Load Failed',
        message:
          report.status === 'complete'
            ? `All built-in CMCE and CCEE banks are loaded (${report.totalInserted} inserted).`
            : `${report.failedBanks.length} bank(s) failed to load: ${report.failedBanks.join(', ')}.`,
      });
      return report;
    } finally {
      setIsRetryingMigration(false);
    }
  }, [refreshAppData, addNotification]);

  useEffect(() => {
    let isMounted = true;
    (async () => {
      await questionRepository.init();
      if (isMounted) {
        await refreshAppData();
        const rep = questionRepository.getLastMigrationReport();
        if (rep && rep.status !== 'complete') {
          addNotification({
            type: rep.status === 'partial' ? 'warning' : 'error',
            title:
              rep.status === 'partial'
                ? 'Some Question Banks Could Not Load'
                : 'Question Bank Loading Failed',
            message: `${rep.failedBanks.join(', ')} failed. Use Retry to complete loading.`,
          });
        }
        setIsInitialized(true);
      }
    })();
    return () => {
      isMounted = false;
    };
  }, [refreshAppData, addNotification]);

  // Global hotkey: Ctrl+K / Cmd+K
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandPaletteOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const toggleBookmark = async (questionId: string) => {
    const activeId = profileId;
    const isNowBookmarked = await questionRepository.toggleBookmark(activeId, questionId);
    if (capturedProfileIdRef.current !== activeId) return isNowBookmarked;

    setBookmarks((prev) => {
      const next = new Set(prev);
      if (isNowBookmarked) {
        next.add(questionId);
      } else {
        next.delete(questionId);
      }
      return next;
    });
    const bms = await questionRepository.getBookmarks(activeId);
    if (capturedProfileIdRef.current === activeId) {
      setBookmarkRecords(bms);
    }

    addNotification({
      type: isNowBookmarked ? 'success' : 'info',
      title: isNowBookmarked ? 'Question Bookmarked' : 'Bookmark Removed',
      message: `${questionId} ${isNowBookmarked ? `saved to ${profile.displayName}'s review list` : `removed from ${profile.displayName}'s review list`}`,
    });

    return isNowBookmarked;
  };

  const isBookmarked = (questionId: string) => bookmarks.has(questionId);

  const updatePreferences = (prefs: Partial<UserPreferences>) => {
    const activeId = profileId;
    questionRepository.savePreferences(activeId, prefs);
    setPreferences((prev) => ({ ...prev, ...prefs }));
    if (prefs.theme === 'light' || prefs.theme === 'dark') {
      applyThemeSilently(prefs.theme);
    }
  };

  return (
    <AppContext.Provider
      value={{
        profileId,
        profile,
        profileMeta,
        updateProfileMeta,
        isInitialized,
        totalQuestionsCount,
        cmceQuestionsCount,
        cceeQuestionsCount,
        isCmceLoaded,
        isLoadingCmce,
        loadCmceBanks,
        migrationReport,
        isRetryingMigration,
        retryMigration,
        bookmarks,
        bookmarkRecords,
        toggleBookmark,
        isBookmarked,
        preferences,
        updatePreferences,
        lastInProgressAttempt,
        commandPaletteOpen,
        setCommandPaletteOpen,
        notifications,
        addNotification,
        dismissNotification,
        refreshAppData,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export const useApp = (): AppContextType => {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error('useApp must be used within an AppProvider');
  }
  return context;
};
