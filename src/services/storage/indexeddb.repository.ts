import { openDB, IDBPDatabase } from 'idb';
import {
  Question,
  AttemptRecord,
  BookmarkRecord,
  TopicItem,
  UserPreferences,
  Subject,
  MigrationReport,
  BankMigrationDiagnostic,
  QuestionOrigin,
  ProfileId,
  ProfileProgressMeta,
  ProfileStudyBackup,
  ProfileBackupSchema,
  MockSetId,
  RevisionScheduleRecord,
  MistakeNoteRecord,
  PersonalNoteRecord,
  StudyPlanTask,
  SyllabusProgressRecord,
  PracticePresetRecord,
  QuestionIssueReport,
  SyncQueueItem,
  ConfidenceLevel,
  ExamStage,
} from '@/types';
import {
  AttemptAccessResult,
  BackupImportOptions,
  BackupImportPreview,
  BackupImportResult,
  IQuestionRepository,
  QuestionFilter,
  ResetOptions,
} from './repository.interface';
import { getTodayKey } from '@/utils/dates';
import { APP_CONFIG } from '@/config/app.config';
import {
  DEFAULT_LEGACY_OWNER_PROFILE_ID,
  getPreferencesStorageKey,
  getProfileById,
  getStageStorageKey,
  isValidProfileId,
} from '@/config/profiles.config';
import {
  BUILT_IN_QUESTION_BANKS,
  BuiltInBankSpec,
  getQuestionOrigin,
  getQuestionStage,
  isBuiltInQuestion,
  isReservedMockQuestion,
  matchesSubjectFilter,
} from '@/data/subject-registry';
import { QuestionBankValidator } from '@/services/validation/bank-validator';
import { deriveTopicsFromQuestions, mergeTopicLists } from './topic-builder';

// Import fallback seed question banks for offline/unit-test environments
import linuxBank from '@/data/seed/linux_question_bank.json';
import windowsBank from '@/data/seed/windows_question_bank.json';
import crossBank from '@/data/seed/cross_platform_question_bank.json';
import topicInventory from '@/data/seed/topic_inventory.json';

export const DB_NAME = 'nexus_cmce_database';
export const DB_VERSION = 4; // v4: additive stores for SRS, Error Notebook, notes, planner, syllabus, presets, issues, sync queue & reserved mock bank
const LEGACY_PREFS_STORAGE_KEY = 'nexus_user_preferences';
const BANK_MANIFEST_STATE_KEY = 'bank_manifest_state';
const BANK_MANIFEST_VERSION = '3.0.0';
const PROFILE_MIGRATION_V3_KEY = 'profile_migration_v3';
export const BOOKMARKS_STORE = 'profile_bookmarks';
export const LEGACY_BOOKMARKS_STORE = 'bookmarks';
export const REVISION_STORE = 'revision_schedule';
export const MISTAKES_STORE = 'mistake_notes';
export const NOTES_STORE = 'personal_notes';
export const PLAN_TASKS_STORE = 'study_plan_tasks';
export const SYLLABUS_STORE = 'syllabus_progress';
export const PRESETS_STORE = 'practice_presets';
export const ISSUES_STORE = 'question_issues';
export const SYNC_QUEUE_STORE = 'sync_queue';
export const RESERVED_MOCK_STORE = 'reserved_mock_questions';
const MAX_BACKUP_BYTES = 25 * 1024 * 1024;

interface InstalledBankRecord {
  version: string;
  questionCount: number;
  insertedCount: number;
  skippedExistingCount: number;
  conflictIds: string[];
  installedAt: string;
}

interface BankManifestState {
  key: string;
  version: string;
  installedBanks: Record<string, InstalledBankRecord>;
  lastReport?: MigrationReport;
  updatedAt: string;
}

export interface MigrateOptions {
  banks?: BuiltInBankSpec[];
  /** Optionally restrict migration to specific stages (e.g. ['ccee'] on initial load, ['cmce'] on demand). */
  stages?: ExamStage[];
  forceFetch?: boolean;
  forceRefetch?: boolean;
  fetcher?: typeof fetch;
  baseUrl?: string;
  retryOnlyFailed?: boolean;
}

function getDefaultPreferencesForProfile(profileId: ProfileId): UserPreferences {
  const profile = getProfileById(profileId);
  return {
    theme: 'dark',
    userName: profile.displayName,
    sidebarCollapsed: false,
    practicePassingThreshold: APP_CONFIG.defaultPassingThreshold,
    soundEnabled: false,
    keyboardShortcutsEnabled: true,
    defaultTimerMinutes: 45,
    dailyQuestionTarget: 30,
    dailyMinutesTarget: 60,
    preferredTrack: 'ccee',
    weekdayStudyMinutes: 120,
    weekendStudyMinutes: 240,
    restDays: [],
    revisionBufferDays: 5,
    preferredSessionMinutes: 30,
    masteryTargetPct: 85,
    preferredDifficulty: 'mixed',
    defaultShuffleOptions: false,
    defaultShuffleQuestions: true,
    defaultPracticeTimerEnabled: false,
    confirmBeforeLogout: true,
    reducedMotion: false,
    compactLayout: false,
    textScale: 'normal',
    reminders: {
      revision: true,
      dailyStudy: true,
      examCountdown: true,
      upcomingMock: true,
      silent: true,
    },
  };
}

function sanitizePreferences(raw: Partial<UserPreferences> & Record<string, unknown>): Partial<UserPreferences> {
  const allowed: Partial<UserPreferences> = {};
  if (raw.theme === 'dark' || raw.theme === 'light' || raw.theme === 'system') allowed.theme = raw.theme;
  if (typeof raw.userName === 'string' && raw.userName.trim()) allowed.userName = raw.userName.trim().slice(0, 60);
  if (typeof raw.sidebarCollapsed === 'boolean') allowed.sidebarCollapsed = raw.sidebarCollapsed;
  if (typeof raw.practicePassingThreshold === 'number' && Number.isFinite(raw.practicePassingThreshold)) {
    allowed.practicePassingThreshold = Math.min(100, Math.max(10, raw.practicePassingThreshold));
  }
  if (typeof raw.soundEnabled === 'boolean') allowed.soundEnabled = raw.soundEnabled;
  if (typeof raw.keyboardShortcutsEnabled === 'boolean') allowed.keyboardShortcutsEnabled = raw.keyboardShortcutsEnabled;
  if (typeof raw.defaultTimerMinutes === 'number' && Number.isFinite(raw.defaultTimerMinutes)) {
    allowed.defaultTimerMinutes = Math.min(240, Math.max(5, raw.defaultTimerMinutes));
  }
  if (typeof raw.dailyQuestionTarget === 'number' && Number.isFinite(raw.dailyQuestionTarget)) {
    allowed.dailyQuestionTarget = Math.min(500, Math.max(1, Math.round(raw.dailyQuestionTarget)));
  }
  if (typeof raw.dailyMinutesTarget === 'number' && Number.isFinite(raw.dailyMinutesTarget)) {
    allowed.dailyMinutesTarget = Math.min(480, Math.max(5, Math.round(raw.dailyMinutesTarget)));
  }
  if (raw.preferredTrack === 'ccee' || raw.preferredTrack === 'cmce') allowed.preferredTrack = raw.preferredTrack;
  if (typeof raw.examDate === 'string' && (/^\d{4}-\d{2}-\d{2}$/.test(raw.examDate) || raw.examDate === '')) {
    allowed.examDate = raw.examDate;
  }
  if (typeof raw.weekdayStudyMinutes === 'number' && Number.isFinite(raw.weekdayStudyMinutes)) {
    allowed.weekdayStudyMinutes = Math.min(720, Math.max(15, Math.round(raw.weekdayStudyMinutes)));
  }
  if (typeof raw.weekendStudyMinutes === 'number' && Number.isFinite(raw.weekendStudyMinutes)) {
    allowed.weekendStudyMinutes = Math.min(720, Math.max(15, Math.round(raw.weekendStudyMinutes)));
  }
  if (Array.isArray(raw.restDays)) {
    allowed.restDays = Array.from(new Set(raw.restDays.filter((d): d is number => typeof d === 'number' && d >= 0 && d <= 6)));
  }
  if (typeof raw.revisionBufferDays === 'number' && Number.isFinite(raw.revisionBufferDays)) {
    allowed.revisionBufferDays = Math.min(60, Math.max(0, Math.round(raw.revisionBufferDays)));
  }
  if (typeof raw.preferredSessionMinutes === 'number' && Number.isFinite(raw.preferredSessionMinutes)) {
    allowed.preferredSessionMinutes = Math.min(180, Math.max(10, Math.round(raw.preferredSessionMinutes)));
  }
  if (typeof raw.masteryTargetPct === 'number' && Number.isFinite(raw.masteryTargetPct)) {
    allowed.masteryTargetPct = Math.min(100, Math.max(50, Math.round(raw.masteryTargetPct)));
  }
  if (raw.preferredDifficulty === 'foundational' || raw.preferredDifficulty === 'intermediate' || raw.preferredDifficulty === 'advanced' || raw.preferredDifficulty === 'mixed') {
    allowed.preferredDifficulty = raw.preferredDifficulty;
  }
  if (typeof raw.defaultShuffleOptions === 'boolean') allowed.defaultShuffleOptions = raw.defaultShuffleOptions;
  if (typeof raw.defaultShuffleQuestions === 'boolean') allowed.defaultShuffleQuestions = raw.defaultShuffleQuestions;
  if (typeof raw.defaultPracticeTimerEnabled === 'boolean') allowed.defaultPracticeTimerEnabled = raw.defaultPracticeTimerEnabled;
  if (typeof raw.confirmBeforeLogout === 'boolean') allowed.confirmBeforeLogout = raw.confirmBeforeLogout;
  if (typeof raw.reducedMotion === 'boolean') allowed.reducedMotion = raw.reducedMotion;
  if (raw.compactLayout === true || raw.compactLayout === false) allowed.compactLayout = raw.compactLayout;
  if (raw.textScale === 'normal' || raw.textScale === 'large') allowed.textScale = raw.textScale;
  if (raw.reminders && typeof raw.reminders === 'object') {
    const rem = raw.reminders as Record<string, unknown>;
    allowed.reminders = {
      revision: typeof rem.revision === 'boolean' ? rem.revision : true,
      dailyStudy: typeof rem.dailyStudy === 'boolean' ? rem.dailyStudy : true,
      examCountdown: typeof rem.examCountdown === 'boolean' ? rem.examCountdown : true,
      upcomingMock: typeof rem.upcomingMock === 'boolean' ? rem.upcomingMock : true,
      silent: typeof rem.silent === 'boolean' ? rem.silent : true,
    };
  }
  if (raw.studyPlanConfig && typeof raw.studyPlanConfig === 'object') {
    allowed.studyPlanConfig = raw.studyPlanConfig as UserPreferences['studyPlanConfig'];
  }
  return allowed;
}

export function makeCompositeKey(profileId: ProfileId, entityId: string): string {
  return `${profileId}::${entityId}`;
}

export function makeBookmarkCompositeKey(profileId: ProfileId, questionId: string): string {
  return `${profileId}::${questionId}`;
}

function assertProfileId(profileId: ProfileId | undefined | null): asserts profileId is ProfileId {
  if (!isValidProfileId(profileId)) {
    throw new Error('Authenticated candidate profile ID is required for candidate-specific storage operations.');
  }
}

function getDefaultBaseUrl(): string {
  try {
    const meta = import.meta as unknown as { env?: { BASE_URL?: string } };
    const raw = meta?.env?.BASE_URL;
    if (!raw || raw === './') return '';
    return raw.replace(/\/$/, '');
  } catch {
    return '';
  }
}

function normalizeQuestionText(text: string | undefined): string {
  return (text || '').replace(/\s+/g, ' ').trim().toLowerCase();
}

export function normalizeQuestion(
  raw: any,
  subjectFallback?: Subject,
  bankMeta?: { bankId?: string; origin?: QuestionOrigin }
): Question {
  const qId = raw.question_id || raw.id || `q_${Math.random().toString(36).substring(2, 9)}`;
  const subj = (raw.subject || raw.subjectId || subjectFallback || 'cosa') as Subject;
  const topicId = raw.topic_id || raw.topicId || 'GENERAL';
  const topicName = raw.topic || raw.topicName || raw.topicId || 'General';
  const subtopicId = raw.subtopic_id || raw.subtopicId || 'GENERAL-SUB';
  const subtopicName = raw.subtopic || raw.subtopicName || raw.subtopicId || topicName;
  const correctOpt = (
    raw.correct_option_id ||
    raw.correctOptionId ||
    (raw.correctOptionIds && raw.correctOptionIds[0]) ||
    'A'
  ) as 'A' | 'B' | 'C' | 'D' | string;
  const qText = raw.question_text || raw.question || '';
  const diff =
    raw.difficulty && ['foundational', 'intermediate', 'advanced'].includes(raw.difficulty)
      ? raw.difficulty
      : 'intermediate';
  const qType = raw.question_type || raw.questionType || 'conceptual';
  const optionExplanations = raw.option_explanations || raw.optionExplanations || {};
  const bankId = raw.bank_id || bankMeta?.bankId;
  const origin: QuestionOrigin =
    raw.origin || bankMeta?.origin || getQuestionOrigin({ subject: subj, bank_id: bankId });

  return {
    ...raw,
    question_id: qId,
    id: qId,
    subject: subj,
    subjectId: subj,
    topic_id: topicId,
    topicId: topicId,
    subtopic_id: subtopicId,
    subtopicId: subtopicId,
    topic: topicName,
    topicName: topicName,
    subtopic: subtopicName,
    subtopicName: subtopicName,
    correct_option_id: correctOpt,
    correctOptionId: correctOpt,
    correctOptionIds: raw.correctOptionIds || [correctOpt],
    question_text: qText,
    question: qText,
    difficulty: diff,
    question_type: qType,
    questionType: qType,
    option_explanations: optionExplanations,
    optionExplanations: optionExplanations,
    options: raw.options || [],
    explanation: raw.explanation || '',
    source: raw.source || { document_id: bankId || 'CDAC-CMCE' },
    tags: Array.isArray(raw.tags) ? raw.tags : [subj],
    related_question_ids: raw.related_question_ids || [],
    estimated_time_seconds: raw.estimated_time_seconds || 60,
    origin,
    ...(bankId ? { bank_id: bankId } : {}),
  };
}

function isTestRuntime(): boolean {
  return (
    typeof process !== 'undefined' &&
    Boolean(process.env?.NODE_ENV === 'test' || process.env?.VITEST)
  );
}

export class IndexedDBRepository implements IQuestionRepository {
  private dbPromise: Promise<IDBPDatabase> | null = null;
  // Shared in-memory caches
  private inMemoryQuestions: Map<string, Question> = new Map();
  private inMemoryTopics: Map<string, TopicItem> = new Map();
  private inMemoryMetadata: Map<string, any> = new Map();
  // Profile-isolated in-memory caches (never uses a mutable global profile variable)
  private inMemoryAttempts: Map<string, AttemptRecord> = new Map();
  private inMemoryBookmarks: Map<string, BookmarkRecord> = new Map();
  private inMemoryPreferences: Map<ProfileId, UserPreferences> = new Map();
  private inMemoryRevision: Map<string, RevisionScheduleRecord> = new Map();
  private inMemoryMistakes: Map<string, MistakeNoteRecord> = new Map();
  private inMemoryNotes: Map<string, PersonalNoteRecord> = new Map();
  private inMemoryPlanTasks: Map<string, StudyPlanTask> = new Map();
  private inMemorySyllabus: Map<string, SyllabusProgressRecord> = new Map();
  private inMemoryPresets: Map<string, PracticePresetRecord> = new Map();
  private inMemoryIssues: Map<string, QuestionIssueReport> = new Map();
  private inMemorySyncQueue: Map<string, SyncQueueItem> = new Map();
  private inMemoryReservedMocks: Map<string, Question> = new Map();
  private isInitialized = false;
  private cacheHydrated = false;
  private initPromise: Promise<void> | null = null;
  private stageLoadPromises: Map<ExamStage, Promise<MigrationReport>> = new Map();
  private lastMigrationReport: MigrationReport | null = null;
  private bankProgress: { loadedBanks: number; totalBanks: number; loadedQuestions: number; currentLabel: string; active: boolean } = {
    loadedBanks: 0,
    totalBanks: 0,
    loadedQuestions: 0,
    currentLabel: '',
    active: false,
  };
  private progressListeners: Set<(p: { loadedBanks: number; totalBanks: number; loadedQuestions: number; currentLabel: string; active: boolean }) => void> = new Set();

  public getBankLoadProgress() {
    return this.bankProgress;
  }

  public subscribeBankLoadProgress(
    listener: (p: { loadedBanks: number; totalBanks: number; loadedQuestions: number; currentLabel: string; active: boolean }) => void
  ): () => void {
    this.progressListeners.add(listener);
    listener(this.bankProgress);
    return () => {
      this.progressListeners.delete(listener);
    };
  }

  private emitBankProgress(partial: Partial<typeof this.bankProgress>): void {
    this.bankProgress = { ...this.bankProgress, ...partial };
    for (const fn of this.progressListeners) {
      try {
        fn(this.bankProgress);
      } catch {
        // Ignore subscriber error
      }
    }
  }

  private async getDB(): Promise<IDBPDatabase | null> {
    if (typeof window === 'undefined' || !window.indexedDB) {
      return null;
    }
    if (!this.dbPromise) {
      const self = this;
      const openPromise = openDB(DB_NAME, DB_VERSION, {
        upgrade(db, oldVersion, _newVersion, tx) {
          // IMPORTANT: Create ALL object stores and indexes SYNCHRONOUSLY before any await!
          // 1. Shared questions store
          if (!db.objectStoreNames.contains('questions')) {
            const qStore = db.createObjectStore('questions', { keyPath: 'question_id' });
            qStore.createIndex('subject', 'subject', { unique: false });
            qStore.createIndex('topic_id', 'topic_id', { unique: false });
            qStore.createIndex('difficulty', 'difficulty', { unique: false });
          }

          // 2. Profile-scoped attempts store (globally unique id preserved)
          let attemptsStore;
          if (!db.objectStoreNames.contains('attempts')) {
            attemptsStore = db.createObjectStore('attempts', { keyPath: 'id' });
            attemptsStore.createIndex('startedAt', 'startedAt', { unique: false });
            attemptsStore.createIndex('isCompleted', 'isCompleted', { unique: false });
            attemptsStore.createIndex('profileId', 'profileId', { unique: false });
            attemptsStore.createIndex('profileId_startedAt', ['profileId', 'startedAt'], { unique: false });
          } else {
            attemptsStore = tx.objectStore('attempts');
            if (!attemptsStore.indexNames.contains('profileId')) {
              attemptsStore.createIndex('profileId', 'profileId', { unique: false });
            }
            if (!attemptsStore.indexNames.contains('profileId_startedAt')) {
              attemptsStore.createIndex('profileId_startedAt', ['profileId', 'startedAt'], { unique: false });
            }
          }

          // 3. Legacy bookmarks store preserved untouched if upgrading; new composite-key store created
          if (!db.objectStoreNames.contains(LEGACY_BOOKMARKS_STORE)) {
            db.createObjectStore(LEGACY_BOOKMARKS_STORE, { keyPath: 'questionId' });
          }

          let profileBookmarksStore;
          if (!db.objectStoreNames.contains(BOOKMARKS_STORE)) {
            profileBookmarksStore = db.createObjectStore(BOOKMARKS_STORE, { keyPath: 'compositeKey' });
            profileBookmarksStore.createIndex('profileId', 'profileId', { unique: false });
            profileBookmarksStore.createIndex('questionId', 'questionId', { unique: false });
            profileBookmarksStore.createIndex('profile_question', ['profileId', 'questionId'], { unique: true });
          } else {
            profileBookmarksStore = tx.objectStore(BOOKMARKS_STORE);
            if (!profileBookmarksStore.indexNames.contains('profileId')) {
              profileBookmarksStore.createIndex('profileId', 'profileId', { unique: false });
            }
            if (!profileBookmarksStore.indexNames.contains('questionId')) {
              profileBookmarksStore.createIndex('questionId', 'questionId', { unique: false });
            }
            if (!profileBookmarksStore.indexNames.contains('profile_question')) {
              profileBookmarksStore.createIndex('profile_question', ['profileId', 'questionId'], { unique: true });
            }
          }

          // 4. Shared topics store
          if (!db.objectStoreNames.contains('topics')) {
            const tStore = db.createObjectStore('topics', { keyPath: 'topic_id' });
            tStore.createIndex('subject', 'subject', { unique: false });
          }

          // 5. Shared + profile-keyed metadata store
          const metaStore = !db.objectStoreNames.contains('metadata')
            ? db.createObjectStore('metadata', { keyPath: 'key' })
            : tx.objectStore('metadata');

          // 6. Additive v4 stores — created synchronously alongside v1-v3 schema
          if (!db.objectStoreNames.contains(REVISION_STORE)) {
            const store = db.createObjectStore(REVISION_STORE, { keyPath: 'compositeKey' });
            store.createIndex('profileId', 'profileId', { unique: false });
            store.createIndex('nextReviewDate', 'nextReviewDate', { unique: false });
            store.createIndex('profile_question', ['profileId', 'questionId'], { unique: true });
          }
          if (!db.objectStoreNames.contains(MISTAKES_STORE)) {
            const store = db.createObjectStore(MISTAKES_STORE, { keyPath: 'compositeKey' });
            store.createIndex('profileId', 'profileId', { unique: false });
            store.createIndex('questionId', 'questionId', { unique: false });
            store.createIndex('category', 'category', { unique: false });
          }
          if (!db.objectStoreNames.contains(NOTES_STORE)) {
            const store = db.createObjectStore(NOTES_STORE, { keyPath: 'id' });
            store.createIndex('profileId', 'profileId', { unique: false });
            store.createIndex('subject', 'subject', { unique: false });
            store.createIndex('questionId', 'questionId', { unique: false });
          }
          if (!db.objectStoreNames.contains(PLAN_TASKS_STORE)) {
            const store = db.createObjectStore(PLAN_TASKS_STORE, { keyPath: 'id' });
            store.createIndex('profileId', 'profileId', { unique: false });
            store.createIndex('date', 'date', { unique: false });
            store.createIndex('status', 'status', { unique: false });
          }
          if (!db.objectStoreNames.contains(SYLLABUS_STORE)) {
            const store = db.createObjectStore(SYLLABUS_STORE, { keyPath: 'compositeKey' });
            store.createIndex('profileId', 'profileId', { unique: false });
            store.createIndex('subject', 'subject', { unique: false });
          }
          if (!db.objectStoreNames.contains(PRESETS_STORE)) {
            const store = db.createObjectStore(PRESETS_STORE, { keyPath: 'id' });
            store.createIndex('profileId', 'profileId', { unique: false });
          }
          if (!db.objectStoreNames.contains(ISSUES_STORE)) {
            const store = db.createObjectStore(ISSUES_STORE, { keyPath: 'id' });
            store.createIndex('profileId', 'profileId', { unique: false });
            store.createIndex('questionId', 'questionId', { unique: false });
            store.createIndex('status', 'status', { unique: false });
          }
          if (!db.objectStoreNames.contains(SYNC_QUEUE_STORE)) {
            const store = db.createObjectStore(SYNC_QUEUE_STORE, { keyPath: 'id' });
            store.createIndex('profileId', 'profileId', { unique: false });
            store.createIndex('status', 'status', { unique: false });
          }
          if (!db.objectStoreNames.contains(RESERVED_MOCK_STORE)) {
            const store = db.createObjectStore(RESERVED_MOCK_STORE, { keyPath: 'question_id' });
            store.createIndex('mockSetId', 'mock_set_id', { unique: false });
            store.createIndex('subject', 'subject', { unique: false });
          }

          // Atomic, idempotent v2 -> v3 data migration (runs AFTER all stores exist)
          if (oldVersion > 0 && oldVersion < 3) {
            void (async () => {
              let migratedAttemptsCount = 0;
              let migratedBookmarksCount = 0;

              const existingAttempts = await attemptsStore.getAll();
              for (const att of existingAttempts) {
                if (!isValidProfileId(att?.profileId)) {
                  await attemptsStore.put({
                    ...att,
                    profileId: DEFAULT_LEGACY_OWNER_PROFILE_ID,
                  });
                  migratedAttemptsCount++;
                }
              }

              if (db.objectStoreNames.contains(LEGACY_BOOKMARKS_STORE)) {
                const legacyBookmarks = await tx.objectStore(LEGACY_BOOKMARKS_STORE).getAll();
                for (const bm of legacyBookmarks) {
                  if (!bm?.questionId) continue;
                  const compositeKey = makeBookmarkCompositeKey(DEFAULT_LEGACY_OWNER_PROFILE_ID, bm.questionId);
                  const alreadyMigrated = await profileBookmarksStore.get(compositeKey);
                  if (!alreadyMigrated) {
                    await profileBookmarksStore.put({
                      compositeKey,
                      profileId: DEFAULT_LEGACY_OWNER_PROFILE_ID,
                      questionId: bm.questionId,
                      bookmarkedAt: bm.bookmarkedAt || new Date().toISOString(),
                      notes: bm.notes,
                    });
                    migratedBookmarksCount++;
                  }
                }
              }

              const existingMig = await metaStore.get(PROFILE_MIGRATION_V3_KEY);
              if (!existingMig) {
                await metaStore.put({
                  key: PROFILE_MIGRATION_V3_KEY,
                  completedAt: new Date().toISOString(),
                  assignedOwner: DEFAULT_LEGACY_OWNER_PROFILE_ID,
                  migratedAttemptsCount,
                  migratedBookmarksCount,
                  previousDbVersion: oldVersion,
                });
              }
            })();
          }
        },
        blocked() {
          console.warn(
            `[IndexedDB] Upgrade of "${DB_NAME}" to v${DB_VERSION} is blocked by another open tab. Please close older tabs of this site.`
          );
        },
        blocking(_currentVersion, _blockedVersion, event) {
          // Gracefully release our connection so a newly deployed tab can upgrade immediately
          const target = event.target as IDBDatabase | null;
          target?.close();
          self.clearDbRef();
        },
        terminated() {
          self.clearDbRef();
        },
      });

      this.dbPromise = openPromise.catch((err) => {
        this.dbPromise = null;
        throw err;
      });
    }
    return this.dbPromise;
  }

  private clearDbRef(): void {
    this.dbPromise = null;
  }

  private async getMetadata<T = any>(key: string): Promise<T | null> {
    try {
      const db = await this.getDB();
      if (db) {
        const record = await db.get('metadata', key);
        if (record) {
          this.inMemoryMetadata.set(key, record);
          return record as T;
        }
        return null;
      }
    } catch (e) {
      console.warn(`IDB getMetadata(${key}) error`, e);
    }
    return (this.inMemoryMetadata.get(key) as T) || null;
  }

  private async putMetadata(record: { key: string; [k: string]: any }): Promise<void> {
    try {
      const db = await this.getDB();
      if (db) {
        await db.put('metadata', record);
      }
    } catch (e) {
      console.warn(`IDB putMetadata(${record.key}) error`, e);
      throw e;
    }
    this.inMemoryMetadata.set(record.key, record);
  }

  public getLastMigrationReport(): MigrationReport | null {
    return this.lastMigrationReport;
  }

  public async isSeeded(): Promise<boolean> {
    try {
      const db = await this.getDB();
      if (!db) return this.inMemoryQuestions.size > 0;
      const count = await db.count('questions');
      return count > 0;
    } catch {
      return this.inMemoryQuestions.size > 0;
    }
  }

  private async hydrateCacheFromDB(): Promise<Map<string, Question>> {
    const db = await this.getDB();
    if (db) {
      const stored = await db.getAll('questions');
      this.inMemoryQuestions.clear();
      for (const q of stored) {
        this.inMemoryQuestions.set(q.question_id, q);
      }
      this.cacheHydrated = true;
    } else if (!this.cacheHydrated) {
      this.cacheHydrated = true;
    }
    return this.inMemoryQuestions;
  }

  private async insertQuestionsChunked(questions: Question[]): Promise<number> {
    if (questions.length === 0) return 0;
    const db = await this.getDB();
    let inserted = 0;

    if (db) {
      const CHUNK_SIZE = 500;
      for (let i = 0; i < questions.length; i += CHUNK_SIZE) {
        const chunk = questions.slice(i, i + CHUNK_SIZE);
        const tx = db.transaction('questions', 'readwrite');
        for (const q of chunk) {
          tx.store.put(q);
        }
        await tx.done;
        for (const q of chunk) {
          this.inMemoryQuestions.set(q.question_id, q);
          inserted++;
        }
      }
      return inserted;
    }

    for (const q of questions) {
      this.inMemoryQuestions.set(q.question_id, q);
      inserted++;
    }
    return inserted;
  }

  private async fetchAndValidateBuiltInBank(
    bank: BuiltInBankSpec,
    baseUrl: string,
    fetcher: typeof fetch
  ): Promise<{ ok: boolean; questions: Question[]; error?: string }> {
    const normalizedBase = baseUrl.replace(/\/$/, '');
    const url = `${normalizedBase}/question-banks/final/${bank.file}`;
    let res: Response;

    try {
      const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  // Allow AbortController to wait longer for large CMCE files on slower connections
      const timer = controller ? setTimeout(() => controller.abort(), 90000) : null;
      try {
        res = await fetcher(url, controller ? { signal: controller.signal } : undefined);
      } finally {
        if (timer) clearTimeout(timer);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      return { ok: false, questions: [], error: `Network error fetching ${url}: ${msg}` };
    }

    if (!res.ok) {
      return {
        ok: false,
        questions: [],
        error: `Failed to fetch ${url} (HTTP ${res.status}${res.statusText ? ' ' + res.statusText : ''})`,
      };
    }

    let rawText: string;
    try {
      rawText = await res.text();
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      return { ok: false, questions: [], error: `Failed reading response for ${url}: ${msg}` };
    }

    const report =
      bank.stage === 'ccee'
        ? QuestionBankValidator.validateBuiltInBank(rawText, {
            expectedSubject: bank.subject,
            expectedCount: bank.expectedCount,
            expectedDifficultyCounts: bank.difficultyCounts,
          })
        : QuestionBankValidator.validateRawJson(rawText, new Set(), {
            expectedSubject: bank.subject,
            allowEmptyOptionText: true,
          });

    if (!report.isValid) {
      const firstErr = report.errors
        .slice(0, 3)
        .map((e) => `${e.questionId ? `[${e.questionId}] ` : ''}${e.message}`)
        .join('; ');
      return {
        ok: false,
        questions: [],
        error: `Validation failed for ${bank.file} (${report.errors.length} error(s)): ${firstErr}`,
      };
    }

    const normalized = report.validQuestions.map((q) =>
      normalizeQuestion(q, bank.subject, {
        bankId: bank.bankId,
        origin: bank.origin,
      })
    );

    return { ok: true, questions: normalized };
  }

  private async syncTopicsFromQuestions(allQuestions: Question[]): Promise<void> {
    const baseTopics: TopicItem[] = (topicInventory.topics as unknown as TopicItem[]) || [];
    const cceeQuestions = allQuestions.filter((q) => getQuestionStage(q) === 'ccee');
    const derivedCceeTopics = cceeQuestions.length > 0 ? deriveTopicsFromQuestions(cceeQuestions) : [];

    let existingTopics: TopicItem[] = [];
    try {
      const db = await this.getDB();
      if (db) {
        existingTopics = await db.getAll('topics');
      } else {
        existingTopics = Array.from(this.inMemoryTopics.values());
      }
    } catch (e) {
      console.warn('IDB read topics error during migration', e);
      existingTopics = Array.from(this.inMemoryTopics.values());
    }

    const merged = mergeTopicLists(mergeTopicLists(existingTopics, baseTopics), derivedCceeTopics);
    await this.saveTopics(merged);
  }

  public async migrateBuiltInBanks(options: MigrateOptions = {}): Promise<MigrationReport> {
    const startedAt = new Date().toISOString();
    const baseBanks = options.banks || BUILT_IN_QUESTION_BANKS;
    const stageSet = options.stages ? new Set(options.stages) : null;
    const targetBanks = stageSet ? baseBanks.filter((b) => stageSet.has(b.stage)) : baseBanks;
    const baseUrl = options.baseUrl !== undefined ? options.baseUrl : getDefaultBaseUrl();
    const fetcher =
      options.fetcher ||
      (typeof window !== 'undefined' && typeof window.fetch === 'function'
        ? window.fetch.bind(window)
        : undefined);

    const existingMap = await this.hydrateCacheFromDB();
    const existingState = await this.getMetadata<BankManifestState>(BANK_MANIFEST_STATE_KEY);
    const seededMeta = await this.getMetadata<{ key: string; value?: string }>('seeded_version');
    const installedBanks: Record<string, InstalledBankRecord> = {
      ...(existingState?.installedBanks || {}),
    };

    const existingCountBySubject = new Map<string, number>();
    for (const q of existingMap.values()) {
      existingCountBySubject.set(q.subject, (existingCountBySubject.get(q.subject) || 0) + 1);
    }

    const diagnostics: BankMigrationDiagnostic[] = [];
    const warnings: string[] = [];
    const failedBanks: string[] = [];
    let totalInserted = 0;
    let totalConflicts = 0;

    if (!fetcher || (isTestRuntime() && !options.forceFetch && !options.fetcher)) {
      if (existingMap.size === 0) {
        const fallbackQuestions: Question[] = [
          ...(linuxBank.questions as unknown as Question[]),
          ...(windowsBank.questions as unknown as Question[]),
          ...(crossBank.questions as unknown as Question[]),
        ].map((q) =>
          normalizeQuestion(q, undefined, {
            bankId: 'cmce-legacy-fallback',
            origin: 'verified_cmce',
          })
        );
        const inserted = await this.insertQuestionsChunked(fallbackQuestions);
        totalInserted += inserted;
        diagnostics.push({
          bankId: 'cmce-legacy-fallback',
          subject: 'cosa',
          stage: 'cmce',
          file: 'src/data/seed/*.json',
          version: '1.0.0',
          status: 'fallback_loaded',
          insertedCount: inserted,
          skippedExistingCount: 0,
          conflictIds: [],
          expectedCount: fallbackQuestions.length,
        });
      }
      await this.syncTopicsFromQuestions(Array.from(this.inMemoryQuestions.values()));
      const report: MigrationReport = {
        status: 'complete',
        startedAt,
        completedAt: new Date().toISOString(),
        banks: diagnostics,
        totalInserted,
        totalConflicts: 0,
        failedBanks: [],
        warnings,
      };
      this.lastMigrationReport = report;
      return report;
    }

    // Fetch pending banks in parallel (CCEE 5 tiny files first, then CMCE 4 larger files)
    const banksToFetch: BuiltInBankSpec[] = [];
    for (const bank of targetBanks) {
      const installed = installedBanks[bank.bankId];

      if (!options.forceRefetch && installed && installed.version === bank.version) {
        diagnostics.push({
          bankId: bank.bankId,
          subject: bank.subject,
          stage: bank.stage,
          file: bank.file,
          version: bank.version,
          status: 'up_to_date',
          insertedCount: 0,
          skippedExistingCount: installed.questionCount,
          conflictIds: [],
          expectedCount: bank.expectedCount,
        });
        continue;
      }

      const subjectCount = existingCountBySubject.get(bank.subject) || 0;
      if (
        !options.forceRefetch &&
        bank.stage === 'cmce' &&
        seededMeta?.value === '2.0.0' &&
        subjectCount >= bank.expectedCount
      ) {
        installedBanks[bank.bankId] = {
          version: bank.version,
          questionCount: subjectCount,
          insertedCount: 0,
          skippedExistingCount: subjectCount,
          conflictIds: [],
          installedAt: new Date().toISOString(),
        };
        diagnostics.push({
          bankId: bank.bankId,
          subject: bank.subject,
          stage: bank.stage,
          file: bank.file,
          version: bank.version,
          status: 'up_to_date',
          insertedCount: 0,
          skippedExistingCount: subjectCount,
          conflictIds: [],
          expectedCount: bank.expectedCount,
        });
        continue;
      }

      banksToFetch.push(bank);
    }

    let completedCount = targetBanks.length - banksToFetch.length;
    if (banksToFetch.length > 0) {
      this.emitBankProgress({
        active: true,
        loadedBanks: completedCount,
        totalBanks: targetBanks.length,
        loadedQuestions: existingMap.size,
        currentLabel: 'Downloading CCEE & CMCE question banks…',
      });
    }

    // Start parallel fetch promises in priority order (CCEE first, then CMCE)
    const cceeBatch = banksToFetch.filter((b) => b.stage === 'ccee');
    const cmceBatch = banksToFetch.filter((b) => b.stage !== 'ccee');
    const orderedBatches = [cceeBatch, cmceBatch].filter((b) => b.length > 0);

    for (const batch of orderedBatches) {
      const fetchPromises = batch.map((bank) =>
        this.fetchAndValidateBuiltInBank(bank, baseUrl, fetcher).then((res) => ({ bank, res }))
      );
      const settled = await Promise.all(fetchPromises);

      for (const { bank, res: fetchResult } of settled) {
        if (!fetchResult.ok) {
          failedBanks.push(bank.bankId);
          diagnostics.push({
            bankId: bank.bankId,
            subject: bank.subject,
            stage: bank.stage,
            file: bank.file,
            version: bank.version,
            status: 'failed',
            insertedCount: 0,
            skippedExistingCount: 0,
            conflictIds: [],
            expectedCount: bank.expectedCount,
            error: fetchResult.error,
          });
          console.warn(`[Migration] ${fetchResult.error}`);
          completedCount++;
          this.emitBankProgress({
            loadedBanks: completedCount,
            loadedQuestions: this.inMemoryQuestions.size,
            currentLabel: `Skipped ${bank.bankId} (retry available)`,
          });
          continue;
        }

        const toInsert: Question[] = [];
        const conflictIds: string[] = [];
        let skippedExistingCount = 0;

        for (const incoming of fetchResult.questions) {
          const existing = existingMap.get(incoming.question_id);
          if (!existing) {
            toInsert.push(incoming);
            continue;
          }

          const isUserImport = existing.origin === 'user_imported';
          const differentSubject = existing.subject !== incoming.subject;
          const differentText =
            normalizeQuestionText(existing.question_text || existing.question) !==
            normalizeQuestionText(incoming.question_text || incoming.question);

          if (isUserImport || differentSubject || differentText) {
            conflictIds.push(incoming.question_id);
          } else {
            skippedExistingCount++;
          }
        }

        try {
          const insertedCount = await this.insertQuestionsChunked(toInsert);
          totalInserted += insertedCount;
          totalConflicts += conflictIds.length;

          if (conflictIds.length > 0) {
            const msg = `Bank "${bank.bankId}" skipped ${conflictIds.length} conflicting ID(s) to preserve existing records: ${conflictIds.slice(0, 5).join(', ')}`;
            warnings.push(msg);
            console.warn(`[Migration] ${msg}`);
          }

          installedBanks[bank.bankId] = {
            version: bank.version,
            questionCount: fetchResult.questions.length,
            insertedCount,
            skippedExistingCount,
            conflictIds,
            installedAt: new Date().toISOString(),
          };

          await this.putMetadata({
            key: BANK_MANIFEST_STATE_KEY,
            version: BANK_MANIFEST_VERSION,
            installedBanks,
            updatedAt: new Date().toISOString(),
          });

          diagnostics.push({
            bankId: bank.bankId,
            subject: bank.subject,
            stage: bank.stage,
            file: bank.file,
            version: bank.version,
            status: conflictIds.length > 0 ? 'conflict_skipped' : 'loaded',
            insertedCount,
            skippedExistingCount,
            conflictIds,
            expectedCount: bank.expectedCount,
          });
        } catch (writeErr) {
          const msg = writeErr instanceof Error ? writeErr.message : String(writeErr);
          failedBanks.push(bank.bankId);
          diagnostics.push({
            bankId: bank.bankId,
            subject: bank.subject,
            stage: bank.stage,
            file: bank.file,
            version: bank.version,
            status: 'failed',
            insertedCount: 0,
            skippedExistingCount,
            conflictIds,
            expectedCount: bank.expectedCount,
            error: `IndexedDB write failed for ${bank.bankId}: ${msg}`,
          });
          console.warn(`[Migration] Write failed for ${bank.bankId}:`, writeErr);
        }

        completedCount++;
        this.emitBankProgress({
          loadedBanks: completedCount,
          totalBanks: targetBanks.length,
          loadedQuestions: this.inMemoryQuestions.size,
          currentLabel: `Loaded ${bank.stage.toUpperCase()} · ${bank.subject}`,
        });
      }
    }

    this.emitBankProgress({
      active: false,
      loadedBanks: targetBanks.length,
      totalBanks: targetBanks.length,
      loadedQuestions: this.inMemoryQuestions.size,
      currentLabel: '',
    });

    await this.syncTopicsFromQuestions(Array.from(this.inMemoryQuestions.values()));

    const allSucceeded = failedBanks.length === 0;
    const anySucceeded = diagnostics.some(
      (d) => d.status === 'loaded' || d.status === 'up_to_date' || d.status === 'conflict_skipped'
    );
    const status: MigrationReport['status'] = allSucceeded
      ? 'complete'
      : anySucceeded
      ? 'partial'
      : 'failed';

    const report: MigrationReport = {
      status,
      startedAt,
      completedAt: new Date().toISOString(),
      banks: diagnostics,
      totalInserted,
      totalConflicts,
      failedBanks,
      warnings,
    };

    try {
      await this.putMetadata({
        key: BANK_MANIFEST_STATE_KEY,
        version: BANK_MANIFEST_VERSION,
        installedBanks,
        lastReport: report,
        updatedAt: report.completedAt,
      });

      const allBuiltInInstalled = BUILT_IN_QUESTION_BANKS.every(
        (b) => installedBanks[b.bankId] && installedBanks[b.bankId].version === b.version
      );
      if (allSucceeded && allBuiltInInstalled) {
        await this.putMetadata({
          key: 'seeded_version',
          value: BANK_MANIFEST_VERSION,
          count: this.inMemoryQuestions.size,
          date: report.completedAt,
        });
      }
    } catch (metaErr) {
      console.warn('[Migration] Failed saving final migration report metadata:', metaErr);
    }

    this.lastMigrationReport = report;
    return report;
  }

  public async seedInitialData(): Promise<number> {
    const report = await this.migrateBuiltInBanks();
    return report.totalInserted || this.inMemoryQuestions.size;
  }

  public async retryFailedMigrations(options: MigrateOptions = {}): Promise<MigrationReport> {
    this.initPromise = null;
    const report = await this.migrateBuiltInBanks({ ...options, retryOnlyFailed: true });
    this.isInitialized = true;
    return report;
  }

  public isStageLoaded(stage: ExamStage): boolean {
    const stageBanks = BUILT_IN_QUESTION_BANKS.filter((b) => b.stage === stage);
    if (stageBanks.length === 0) return true;
    // Check in-memory question counts by subject (covers already-cached IndexedDB banks immediately)
    for (const bank of stageBanks) {
      let count = 0;
      for (const q of this.inMemoryQuestions.values()) {
        if (q.subject === bank.subject) count++;
      }
      if (count < bank.expectedCount) return false;
    }
    return true;
  }

  public async loadStageBanks(stage: ExamStage): Promise<MigrationReport> {
    await this.init();
    if (this.isStageLoaded(stage)) {
      return {
        status: 'complete',
        startedAt: new Date().toISOString(),
        completedAt: new Date().toISOString(),
        banks: [],
        totalInserted: 0,
        totalConflicts: 0,
        failedBanks: [],
        warnings: [],
      };
    }
    const existing = this.stageLoadPromises.get(stage);
    if (existing) return existing;

    const promise = this.migrateBuiltInBanks({ stages: [stage] }).finally(() => {
      this.stageLoadPromises.delete(stage);
    });
    this.stageLoadPromises.set(stage, promise);
    return promise;
  }

  public async init(): Promise<void> {
    if (this.isInitialized) return;
    if (this.initPromise) return this.initPromise;

    this.initPromise = (async () => {
      try {
        // In browser runtime, load ONLY CCEE (~2.5 MB, 1,200 Qs) automatically on startup.
        // CMCE (~47.8 MB, 7,782 Qs) is loaded strictly on demand when the user clicks into CMCE.
        // Any previously cached CMCE questions remain hydrated directly from IndexedDB.
        await this.migrateBuiltInBanks(isTestRuntime() ? undefined : { stages: ['ccee'] });
      } catch (err) {
        console.warn('Repository init migration error:', err);
        if (this.inMemoryQuestions.size === 0 && isTestRuntime()) {
          const fallbackQuestions: Question[] = [
            ...(linuxBank.questions as unknown as Question[]),
            ...(windowsBank.questions as unknown as Question[]),
            ...(crossBank.questions as unknown as Question[]),
          ].map((q) =>
            normalizeQuestion(q, undefined, {
              bankId: 'cmce-legacy-fallback',
              origin: 'verified_cmce',
            })
          );
          await this.insertQuestionsChunked(fallbackQuestions);
          await this.syncTopicsFromQuestions(fallbackQuestions);
        }
      } finally {
        this.isInitialized = true;
      }
    })();

    return this.initPromise;
  }

  // ── Shared Question Bank Operations ──────────────────────────

  public async getAllQuestions(): Promise<Question[]> {
    await this.init();
    if (this.cacheHydrated && this.inMemoryQuestions.size > 0) {
      return Array.from(this.inMemoryQuestions.values());
    }
    try {
      const db = await this.getDB();
      if (db) {
        const list = await db.getAll('questions');
        this.inMemoryQuestions.clear();
        for (const q of list) {
          this.inMemoryQuestions.set(q.question_id, q);
        }
        this.cacheHydrated = true;
        return list;
      }
    } catch (e) {
      console.warn('IDB read error, using in-memory cache', e);
    }
    return Array.from(this.inMemoryQuestions.values());
  }

  public async getQuestions(filter?: QuestionFilter): Promise<Question[]> {
    let questions = await this.getAllQuestions();
    if (!filter) return questions.filter((q) => !isReservedMockQuestion(q));

    if (filter.excludeReservedMock !== false) {
      questions = questions.filter((q) => !isReservedMockQuestion(q));
    }
    if (filter.stage && filter.stage !== 'all') {
      questions = questions.filter((q) => getQuestionStage(q) === filter.stage);
    }
    if (filter.subject && filter.subject !== 'all') {
      questions = questions.filter((q) => matchesSubjectFilter(q.subject, filter.subject!));
    }
    if (filter.origin && filter.origin !== 'all') {
      questions = questions.filter((q) => getQuestionOrigin(q) === filter.origin);
    }
    if (filter.questionType && filter.questionType !== 'all') {
      questions = questions.filter((q) => q.question_type === filter.questionType);
    }
    if (filter.topics && filter.topics.length > 0) {
      const topicSet = new Set(filter.topics);
      questions = questions.filter(
        (q) =>
          topicSet.has(q.topic) ||
          topicSet.has(q.topic_id) ||
          (q.topicId && topicSet.has(q.topicId)) ||
          (q.topicName && topicSet.has(q.topicName))
      );
    }
    if (filter.subtopics && filter.subtopics.length > 0) {
      const subtopicSet = new Set(filter.subtopics);
      questions = questions.filter(
        (q) =>
          subtopicSet.has(q.subtopic) ||
          subtopicSet.has(q.subtopic_id) ||
          (q.subtopicId && subtopicSet.has(q.subtopicId)) ||
          (q.subtopicName && subtopicSet.has(q.subtopicName))
      );
    }
    if (filter.sections && filter.sections.length > 0) {
      const secSet = new Set(filter.sections);
      questions = questions.filter((q) => q.source?.section && secSet.has(String(q.source.section)));
    }
    if (filter.difficulty && filter.difficulty !== 'mixed') {
      questions = questions.filter((q) => q.difficulty === filter.difficulty);
    }
    if (filter.searchQuery && filter.searchQuery.trim().length > 0) {
      const query = filter.searchQuery.toLowerCase();
      questions = questions.filter(
        (q) =>
          q.question_id.toLowerCase().includes(query) ||
          q.question_text.toLowerCase().includes(query) ||
          q.topic.toLowerCase().includes(query) ||
          q.subtopic.toLowerCase().includes(query) ||
          (q.source?.section && String(q.source.section).toLowerCase().includes(query)) ||
          (q.tags && q.tags.some((t) => t.toLowerCase().includes(query))) ||
          q.options.some((opt) => opt.text.toLowerCase().includes(query))
      );
    }

    const needsProfile =
      (filter.selection && filter.selection !== 'all' && filter.selection !== 'randomized') ||
      (filter.confidence && filter.confidence !== 'all') ||
      (filter.revisionStatus && filter.revisionStatus !== 'all');

    if (needsProfile) {
      assertProfileId(filter.profileId);
      const [attempts, bookmarks, revisions] = await Promise.all([
        this.getAllAttempts(filter.profileId),
        this.getBookmarks(filter.profileId),
        this.getRevisionSchedules(filter.profileId),
      ]);
      const bookmarkedIds = new Set(bookmarks.map((b) => b.questionId));
      const attemptedQuestionIds = new Set<string>();
      const incorrectQuestionIds = new Set<string>();
      const correctQuestionIds = new Set<string>();
      const latestConfidence = new Map<string, ConfidenceLevel>();

      const chronoAttempts = [...attempts].sort(
        (a, b) => new Date(a.startedAt).getTime() - new Date(b.startedAt).getTime()
      );
      for (const att of chronoAttempts) {
        for (const item of att.items) {
          if (item.selectedOptionId) {
            attemptedQuestionIds.add(item.questionId);
            if (item.confidence) latestConfidence.set(item.questionId, item.confidence);
            if (item.selectedOptionId === item.originalQuestion.correct_option_id) {
              correctQuestionIds.add(item.questionId);
            } else {
              incorrectQuestionIds.add(item.questionId);
            }
          }
        }
      }

      const todayKey = getTodayKey();
      const revisionMap = new Map(revisions.map((r) => [r.questionId, r]));

      if (filter.confidence && filter.confidence !== 'all') {
        questions = questions.filter((q) => latestConfidence.get(q.question_id) === filter.confidence);
      }

      if (filter.revisionStatus && filter.revisionStatus !== 'all') {
        questions = questions.filter((q) => {
          const rev = revisionMap.get(q.question_id);
          if (!rev) return false;
          if (filter.revisionStatus === 'overdue') return rev.nextReviewDate < todayKey;
          if (filter.revisionStatus === 'due') return rev.nextReviewDate <= todayKey;
          if (filter.revisionStatus === 'upcoming') return rev.nextReviewDate > todayKey;
          return true;
        });
      }

      switch (filter.selection) {
        case 'unseen':
          questions = questions.filter((q) => !attemptedQuestionIds.has(q.question_id));
          break;
        case 'incorrect':
          questions = questions.filter((q) => incorrectQuestionIds.has(q.question_id));
          break;
        case 'previously_correct':
          questions = questions.filter((q) => correctQuestionIds.has(q.question_id));
          break;
        case 'bookmarked':
          questions = questions.filter((q) => bookmarkedIds.has(q.question_id));
          break;
        case 'previously_attempted':
          questions = questions.filter((q) => attemptedQuestionIds.has(q.question_id));
          break;
        case 'due_revision':
          questions = questions.filter((q) => {
            const rev = revisionMap.get(q.question_id);
            return rev ? rev.nextReviewDate <= todayKey : incorrectQuestionIds.has(q.question_id);
          });
          break;
      }
    } else if (filter.selection === 'randomized') {
      questions = [...questions].sort(() => Math.random() - 0.5);
    }

    if (filter.limit && filter.limit > 0 && filter.limit < questions.length) {
      questions = questions.slice(0, filter.limit);
    }

    return questions;
  }

  public async getQuestionById(id: string): Promise<Question | undefined> {
    await this.init();
    if (this.inMemoryQuestions.has(id)) return this.inMemoryQuestions.get(id);
    try {
      const db = await this.getDB();
      if (db) {
        const item = await db.get('questions', id);
        if (item) {
          this.inMemoryQuestions.set(id, item);
          return item;
        }
      }
    } catch (e) {
      console.warn('IDB getQuestionById error', e);
    }
    return this.inMemoryQuestions.get(id);
  }

  public async saveQuestions(questions: Question[]): Promise<number> {
    const normalBatch = questions.filter((q) => !isReservedMockQuestion(q));
    const reservedBatch = questions.filter((q) => isReservedMockQuestion(q));
    let savedCount = 0;
    if (reservedBatch.length > 0) {
      savedCount += await this.saveReservedMockQuestions(reservedBatch);
    }
    if (normalBatch.length === 0) return savedCount;

    const normalizedBatch = normalBatch.map((rawQ) =>
      normalizeQuestion(rawQ, undefined, {
        origin: rawQ.origin || (rawQ.bank_id ? undefined : 'user_imported'),
      })
    );

    try {
      const db = await this.getDB();
      if (db) {
        const CHUNK_SIZE = 500;
        for (let i = 0; i < normalizedBatch.length; i += CHUNK_SIZE) {
          const chunk = normalizedBatch.slice(i, i + CHUNK_SIZE);
          const tx = db.transaction('questions', 'readwrite');
          for (const q of chunk) tx.store.put(q);
          await tx.done;
          for (const q of chunk) {
            this.inMemoryQuestions.set(q.question_id, q);
            savedCount++;
          }
        }
        await this.syncTopicsFromQuestions(Array.from(this.inMemoryQuestions.values()));
        return savedCount;
      }
    } catch (e) {
      console.warn('IDB saveQuestions error, saving to in-memory', e);
    }

    for (const q of normalizedBatch) {
      this.inMemoryQuestions.set(q.question_id, q);
      savedCount++;
    }
    await this.syncTopicsFromQuestions(Array.from(this.inMemoryQuestions.values()));
    return savedCount;
  }

  public async updateQuestion(question: Question): Promise<void> {
    try {
      const db = await this.getDB();
      if (db) await db.put('questions', question);
    } catch (e) {
      console.warn('IDB updateQuestion error', e);
    }
    this.inMemoryQuestions.set(question.question_id, question);
  }

  public async deleteQuestion(id: string): Promise<void> {
    try {
      const db = await this.getDB();
      if (db) await db.delete('questions', id);
    } catch (e) {
      console.warn('IDB deleteQuestion error', e);
    }
    this.inMemoryQuestions.delete(id);
  }

  public async clearQuestions(): Promise<void> {
    try {
      const db = await this.getDB();
      if (db) await db.clear('questions');
    } catch (e) {
      console.warn('IDB clearQuestions error', e);
    }
    this.inMemoryQuestions.clear();
  }

  // ── Profile-Scoped Attempts ──────────────────────────────────

  public async getAllAttempts(profileId: ProfileId): Promise<AttemptRecord[]> {
    assertProfileId(profileId);
    try {
      const db = await this.getDB();
      if (db) {
        let list: AttemptRecord[];
        const tx = db.transaction('attempts', 'readonly');
        if (tx.store.indexNames.contains('profileId')) {
          list = await tx.store.index('profileId').getAll(profileId);
        } else {
          list = (await tx.store.getAll()).filter((a) => a.profileId === profileId);
        }
        return list
          .filter((a) => a.profileId === profileId)
          .sort((a, b) => new Date(b.startedAt).getTime() - new Date(a.startedAt).getTime());
      }
    } catch (e) {
      console.warn('IDB getAllAttempts error', e);
    }
    return Array.from(this.inMemoryAttempts.values())
      .filter((a) => a.profileId === profileId)
      .sort((a, b) => new Date(b.startedAt).getTime() - new Date(a.startedAt).getTime());
  }

  public async getAttemptAccess(profileId: ProfileId, id: string): Promise<AttemptAccessResult> {
    assertProfileId(profileId);
    try {
      const db = await this.getDB();
      if (db) {
        const item = (await db.get('attempts', id)) as AttemptRecord | undefined;
        if (!item) return 'not_found';
        return item.profileId === profileId ? 'owned' : 'forbidden';
      }
    } catch (e) {
      console.warn('IDB getAttemptAccess error', e);
    }
    const memItem = this.inMemoryAttempts.get(id);
    if (!memItem) return 'not_found';
    return memItem.profileId === profileId ? 'owned' : 'forbidden';
  }

  public async getAttemptById(profileId: ProfileId, id: string): Promise<AttemptRecord | undefined> {
    assertProfileId(profileId);
    try {
      const db = await this.getDB();
      if (db) {
        const item = (await db.get('attempts', id)) as AttemptRecord | undefined;
        if (!item) return undefined;
        return item.profileId === profileId ? item : undefined;
      }
    } catch (e) {
      console.warn('IDB getAttemptById error', e);
    }
    const memItem = this.inMemoryAttempts.get(id);
    if (!memItem) return undefined;
    return memItem.profileId === profileId ? memItem : undefined;
  }

  public async saveAttempt(profileId: ProfileId, attempt: AttemptRecord): Promise<void> {
    assertProfileId(profileId);
    if (attempt.profileId && attempt.profileId !== profileId) {
      throw new Error(`Profile ownership mismatch: cannot save attempt owned by "${attempt.profileId}" under "${profileId}".`);
    }

    const stamped: AttemptRecord = { ...attempt, profileId };

    // Prevent overwriting an existing attempt owned by another profile
    const db = await this.getDB();
    if (db) {
      const existing = (await db.get('attempts', stamped.id)) as AttemptRecord | undefined;
      if (existing && existing.profileId && existing.profileId !== profileId) {
        throw new Error(`Attempt ID "${stamped.id}" belongs to another profile and cannot be overwritten.`);
      }
      await db.put('attempts', stamped);
      this.inMemoryAttempts.set(stamped.id, stamped);
      return;
    }

    const memExisting = this.inMemoryAttempts.get(stamped.id);
    if (memExisting && memExisting.profileId !== profileId) {
      throw new Error(`Attempt ID "${stamped.id}" belongs to another profile and cannot be overwritten.`);
    }
    this.inMemoryAttempts.set(stamped.id, stamped);
  }

  public async deleteAttempt(profileId: ProfileId, id: string): Promise<void> {
    assertProfileId(profileId);
    const db = await this.getDB();
    if (db) {
      const existing = (await db.get('attempts', id)) as AttemptRecord | undefined;
      if (!existing) return;
      if (existing.profileId !== profileId) {
        throw new Error(`Cannot delete attempt "${id}" owned by another profile.`);
      }
      await db.delete('attempts', id);
      this.inMemoryAttempts.delete(id);
      return;
    }
    const memExisting = this.inMemoryAttempts.get(id);
    if (!memExisting) return;
    if (memExisting.profileId !== profileId) {
      throw new Error(`Cannot delete attempt "${id}" owned by another profile.`);
    }
    this.inMemoryAttempts.delete(id);
  }

  public async clearAttempts(profileId: ProfileId): Promise<void> {
    assertProfileId(profileId);
    try {
      const db = await this.getDB();
      if (db) {
        const tx = db.transaction('attempts', 'readwrite');
        const records = tx.store.indexNames.contains('profileId')
          ? await tx.store.index('profileId').getAllKeys(profileId)
          : (await tx.store.getAll()).filter((a) => a.profileId === profileId).map((a) => a.id);
        for (const key of records) {
          tx.store.delete(key);
        }
        await tx.done;
      }
    } catch (e) {
      console.warn('IDB clearAttempts error', e);
    }
    for (const [id, att] of Array.from(this.inMemoryAttempts.entries())) {
      if (att.profileId === profileId) {
        this.inMemoryAttempts.delete(id);
      }
    }
  }

  // ── Profile-Scoped Bookmarks (Composite Key) ─────────────────

  public async getBookmarks(profileId: ProfileId): Promise<BookmarkRecord[]> {
    assertProfileId(profileId);
    try {
      const db = await this.getDB();
      if (db) {
        const tx = db.transaction(BOOKMARKS_STORE, 'readonly');
        const list = tx.store.indexNames.contains('profileId')
          ? await tx.store.index('profileId').getAll(profileId)
          : (await tx.store.getAll()).filter((b) => b.profileId === profileId);
        return list.filter((b) => b.profileId === profileId);
      }
    } catch (e) {
      console.warn('IDB getBookmarks error', e);
    }
    return Array.from(this.inMemoryBookmarks.values()).filter((b) => b.profileId === profileId);
  }

  public async saveBookmark(profileId: ProfileId, bookmark: BookmarkRecord): Promise<void> {
    assertProfileId(profileId);
    if (bookmark.profileId && bookmark.profileId !== profileId) {
      throw new Error(`Bookmark ownership mismatch for "${bookmark.questionId}".`);
    }
    const compositeKey = makeBookmarkCompositeKey(profileId, bookmark.questionId);
    const stamped: BookmarkRecord = {
      compositeKey,
      profileId,
      questionId: bookmark.questionId,
      bookmarkedAt: bookmark.bookmarkedAt || new Date().toISOString(),
      notes: bookmark.notes,
    };
    const db = await this.getDB();
    if (db) {
      await db.put(BOOKMARKS_STORE, stamped);
    }
    this.inMemoryBookmarks.set(compositeKey, stamped);
  }

  public async toggleBookmark(profileId: ProfileId, questionId: string, notes?: string): Promise<boolean> {
    assertProfileId(profileId);
    const compositeKey = makeBookmarkCompositeKey(profileId, questionId);
    const isCurrently = await this.isBookmarked(profileId, questionId);
    try {
      const db = await this.getDB();
      if (isCurrently) {
        if (db) await db.delete(BOOKMARKS_STORE, compositeKey);
        this.inMemoryBookmarks.delete(compositeKey);
        return false;
      } else {
        const bm: BookmarkRecord = {
          compositeKey,
          profileId,
          questionId,
          bookmarkedAt: new Date().toISOString(),
          notes,
        };
        if (db) await db.put(BOOKMARKS_STORE, bm);
        this.inMemoryBookmarks.set(compositeKey, bm);
        return true;
      }
    } catch (e) {
      console.warn('IDB toggleBookmark error', e);
      if (isCurrently) {
        this.inMemoryBookmarks.delete(compositeKey);
        return false;
      } else {
        this.inMemoryBookmarks.set(compositeKey, {
          compositeKey,
          profileId,
          questionId,
          bookmarkedAt: new Date().toISOString(),
          notes,
        });
        return true;
      }
    }
  }

  public async isBookmarked(profileId: ProfileId, questionId: string): Promise<boolean> {
    assertProfileId(profileId);
    const compositeKey = makeBookmarkCompositeKey(profileId, questionId);
    try {
      const db = await this.getDB();
      if (db) {
        const item = (await db.get(BOOKMARKS_STORE, compositeKey)) as BookmarkRecord | undefined;
        return !!item && item.profileId === profileId;
      }
    } catch (e) {
      console.warn('IDB isBookmarked error', e);
    }
    const mem = this.inMemoryBookmarks.get(compositeKey);
    return !!mem && mem.profileId === profileId;
  }

  public async clearBookmarks(profileId: ProfileId): Promise<void> {
    assertProfileId(profileId);
    try {
      const db = await this.getDB();
      if (db) {
        const tx = db.transaction(BOOKMARKS_STORE, 'readwrite');
        const keys = tx.store.indexNames.contains('profileId')
          ? await tx.store.index('profileId').getAllKeys(profileId)
          : (await tx.store.getAll())
              .filter((b) => b.profileId === profileId)
              .map((b) => b.compositeKey);
        for (const key of keys) {
          tx.store.delete(key);
        }
        await tx.done;
      }
    } catch (e) {
      console.warn('IDB clearBookmarks error', e);
    }
    for (const [key, bm] of Array.from(this.inMemoryBookmarks.entries())) {
      if (bm.profileId === profileId) {
        this.inMemoryBookmarks.delete(key);
      }
    }
  }

  // ── Shared Topic Inventory ───────────────────────────────────

  public async getAllTopics(): Promise<TopicItem[]> {
    await this.init();
    let storedTopics: TopicItem[] = [];
    try {
      const db = await this.getDB();
      if (db) storedTopics = await db.getAll('topics');
    } catch (e) {
      console.warn('IDB getAllTopics error', e);
    }
    if (storedTopics.length === 0) {
      storedTopics =
        this.inMemoryTopics.size > 0
          ? Array.from(this.inMemoryTopics.values())
          : (topicInventory.topics as unknown as TopicItem[]) || [];
    }

    const cceeQuestions = Array.from(this.inMemoryQuestions.values()).filter(
      (q) => getQuestionStage(q) === 'ccee'
    );
    if (cceeQuestions.length > 0) {
      const derived = deriveTopicsFromQuestions(cceeQuestions);
      return mergeTopicLists(storedTopics, derived);
    }
    return storedTopics;
  }

  public async saveTopics(topics: TopicItem[]): Promise<void> {
    try {
      const db = await this.getDB();
      if (db) {
        const tx = db.transaction('topics', 'readwrite');
        for (const t of topics) {
          tx.store.put(t);
          this.inMemoryTopics.set(t.topic_id, t);
        }
        await tx.done;
        return;
      }
    } catch (e) {
      console.warn('IDB saveTopics error', e);
    }
    for (const t of topics) {
      this.inMemoryTopics.set(t.topic_id, t);
    }
  }

  // ── Profile-Scoped Preferences & Metadata ────────────────────

  public getPreferences(profileId: ProfileId): UserPreferences {
    assertProfileId(profileId);
    const defaults = getDefaultPreferencesForProfile(profileId);
    if (typeof window === 'undefined') {
      return this.inMemoryPreferences.get(profileId) || defaults;
    }

    const storageKey = getPreferencesStorageKey(profileId);
    try {
      let stored = localStorage.getItem(storageKey);

      // One-time legacy preferences migration ONLY for Mayur (original owner)
      if (!stored && profileId === DEFAULT_LEGACY_OWNER_PROFILE_ID) {
        const legacy = localStorage.getItem(LEGACY_PREFS_STORAGE_KEY);
        if (legacy) {
          const parsedLegacy = sanitizePreferences(JSON.parse(legacy));
          const migrated = { ...defaults, ...parsedLegacy };
          localStorage.setItem(storageKey, JSON.stringify(migrated));
          this.inMemoryPreferences.set(profileId, migrated);
          return migrated;
        }
      }

      if (stored) {
        const parsed = { ...defaults, ...sanitizePreferences(JSON.parse(stored)) };
        this.inMemoryPreferences.set(profileId, parsed);
        return parsed;
      }
    } catch (e) {
      console.warn('localStorage getPreferences error', e);
    }
    return this.inMemoryPreferences.get(profileId) || defaults;
  }

  public savePreferences(profileId: ProfileId, prefs: Partial<UserPreferences>): void {
    assertProfileId(profileId);
    const current = this.getPreferences(profileId);
    const updated: UserPreferences = {
      ...current,
      ...sanitizePreferences(prefs as Partial<UserPreferences> & Record<string, unknown>),
    };
    this.inMemoryPreferences.set(profileId, updated);
    if (typeof window === 'undefined') return;
    try {
      localStorage.setItem(getPreferencesStorageKey(profileId), JSON.stringify(updated));
    } catch (e) {
      console.warn('localStorage savePreferences error', e);
    }
  }

  public async getProfileMeta(profileId: ProfileId): Promise<ProfileProgressMeta | null> {
    assertProfileId(profileId);
    const record = await this.getMetadata<{ key: string } & ProfileProgressMeta>(`profile_meta_${profileId}`);
    if (!record) return null;
    const { key: _ignored, ...rest } = record;
    return rest;
  }

  public async saveProfileMeta(
    profileId: ProfileId,
    meta: Partial<Omit<ProfileProgressMeta, 'profileId'>>
  ): Promise<void> {
    assertProfileId(profileId);
    const existing = await this.getProfileMeta(profileId);
    const updated: ProfileProgressMeta = {
      ...(existing || {}),
      ...meta,
      profileId,
      updatedAt: new Date().toISOString(),
    };
    await this.putMetadata({
      key: `profile_meta_${profileId}`,
      ...updated,
    });
  }

  public async resetProfileProgress(profileId: ProfileId): Promise<void> {
    assertProfileId(profileId);
    await this.clearAttempts(profileId);
    await this.clearBookmarks(profileId);

    const profileStores: Array<{ store: string; mem: Map<string, any> }> = [
      { store: REVISION_STORE, mem: this.inMemoryRevision },
      { store: MISTAKES_STORE, mem: this.inMemoryMistakes },
      { store: NOTES_STORE, mem: this.inMemoryNotes },
      { store: PLAN_TASKS_STORE, mem: this.inMemoryPlanTasks },
      { store: SYLLABUS_STORE, mem: this.inMemorySyllabus },
      { store: PRESETS_STORE, mem: this.inMemoryPresets },
      { store: ISSUES_STORE, mem: this.inMemoryIssues },
      { store: SYNC_QUEUE_STORE, mem: this.inMemorySyncQueue },
    ];

    for (const entry of profileStores) {
      try {
        const db = await this.getDB();
        if (db && db.objectStoreNames.contains(entry.store)) {
          const tx = db.transaction(entry.store, 'readwrite');
          const keys = tx.store.indexNames.contains('profileId')
            ? await tx.store.index('profileId').getAllKeys(profileId)
            : [];
          for (const key of keys) {
            tx.store.delete(key);
          }
          await tx.done;
        }
      } catch (e) {
        console.warn(`IDB resetProfileProgress(${entry.store}) error`, e);
      }
      for (const [key, val] of Array.from(entry.mem.entries())) {
        if (val?.profileId === profileId) entry.mem.delete(key);
      }
    }

    try {
      const db = await this.getDB();
      if (db) await db.delete('metadata', `profile_meta_${profileId}`);
    } catch (e) {
      console.warn('IDB delete profile meta error', e);
    }
    this.inMemoryMetadata.delete(`profile_meta_${profileId}`);

    const defaults = getDefaultPreferencesForProfile(profileId);
    this.inMemoryPreferences.set(profileId, defaults);
    if (typeof window !== 'undefined') {
      try {
        localStorage.removeItem(getPreferencesStorageKey(profileId));
        localStorage.removeItem(getStageStorageKey(profileId));
      } catch (e) {
        console.warn('localStorage resetProfileProgress error', e);
      }
    }
  }

  // ── Profile-Scoped v4 Stores (SRS, Mistakes, Notes, Planner, Syllabus, Presets, Issues, Sync) ──

  private async getByProfile<T extends { profileId: ProfileId }>(
    storeName: string,
    mem: Map<string, T>,
    profileId: ProfileId
  ): Promise<T[]> {
    assertProfileId(profileId);
    try {
      const db = await this.getDB();
      if (db && db.objectStoreNames.contains(storeName)) {
        const tx = db.transaction(storeName, 'readonly');
        const rows = tx.store.indexNames.contains('profileId')
          ? await tx.store.index('profileId').getAll(profileId)
          : (await tx.store.getAll()).filter((r: any) => r.profileId === profileId);
        return (rows as T[]).filter((r) => r.profileId === profileId);
      }
    } catch (e) {
      console.warn(`IDB getByProfile(${storeName}) error`, e);
    }
    return Array.from(mem.values()).filter((r) => r.profileId === profileId);
  }

  private async putOwned<T extends { profileId: ProfileId }>(
    storeName: string,
    mem: Map<string, T>,
    key: string,
    profileId: ProfileId,
    record: T
  ): Promise<void> {
    assertProfileId(profileId);
    if (record.profileId && record.profileId !== profileId) {
      throw new Error(`Ownership mismatch on ${storeName} for key "${key}".`);
    }
    const stamped: T = { ...record, profileId };
    try {
      const db = await this.getDB();
      if (db && db.objectStoreNames.contains(storeName)) {
        const existing = (await db.get(storeName, key)) as T | undefined;
        if (existing && existing.profileId && existing.profileId !== profileId) {
          throw new Error(`Record "${key}" in ${storeName} belongs to another profile.`);
        }
        await db.put(storeName, stamped);
      }
    } catch (e) {
      if (e instanceof Error && /belongs to another profile/i.test(e.message)) throw e;
      console.warn(`IDB putOwned(${storeName}) error`, e);
    }
    mem.set(key, stamped);
  }

  private async deleteOwned<T extends { profileId: ProfileId }>(
    storeName: string,
    mem: Map<string, T>,
    key: string,
    profileId: ProfileId
  ): Promise<void> {
    assertProfileId(profileId);
    try {
      const db = await this.getDB();
      if (db && db.objectStoreNames.contains(storeName)) {
        const existing = (await db.get(storeName, key)) as T | undefined;
        if (existing && existing.profileId && existing.profileId !== profileId) {
          throw new Error(`Cannot delete "${key}" in ${storeName}: owned by another profile.`);
        }
        await db.delete(storeName, key);
      }
    } catch (e) {
      if (e instanceof Error && /owned by another profile/i.test(e.message)) throw e;
      console.warn(`IDB deleteOwned(${storeName}) error`, e);
    }
    const memItem = mem.get(key);
    if (memItem && memItem.profileId !== profileId) {
      throw new Error(`Cannot delete "${key}" in ${storeName}: owned by another profile.`);
    }
    mem.delete(key);
  }

  public async getRevisionSchedules(profileId: ProfileId): Promise<RevisionScheduleRecord[]> {
    return this.getByProfile(REVISION_STORE, this.inMemoryRevision, profileId);
  }

  public async saveRevisionSchedule(profileId: ProfileId, record: RevisionScheduleRecord): Promise<void> {
    const compositeKey = makeCompositeKey(profileId, record.questionId);
    await this.putOwned(REVISION_STORE, this.inMemoryRevision, compositeKey, profileId, {
      ...record,
      compositeKey,
      profileId,
    });
  }

  public async getMistakeNotes(profileId: ProfileId): Promise<MistakeNoteRecord[]> {
    return this.getByProfile(MISTAKES_STORE, this.inMemoryMistakes, profileId);
  }

  public async saveMistakeNote(profileId: ProfileId, record: MistakeNoteRecord): Promise<void> {
    const compositeKey = makeCompositeKey(profileId, record.questionId);
    await this.putOwned(MISTAKES_STORE, this.inMemoryMistakes, compositeKey, profileId, {
      ...record,
      compositeKey,
      profileId,
    });
  }

  public async getPersonalNotes(profileId: ProfileId): Promise<PersonalNoteRecord[]> {
    const rows = await this.getByProfile(NOTES_STORE, this.inMemoryNotes, profileId);
    return rows.sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
  }

  public async savePersonalNote(profileId: ProfileId, note: PersonalNoteRecord): Promise<void> {
    await this.putOwned(NOTES_STORE, this.inMemoryNotes, note.id, profileId, { ...note, profileId });
  }

  public async deletePersonalNote(profileId: ProfileId, noteId: string): Promise<void> {
    await this.deleteOwned(NOTES_STORE, this.inMemoryNotes, noteId, profileId);
  }

  public async getStudyPlanTasks(profileId: ProfileId): Promise<StudyPlanTask[]> {
    const rows = await this.getByProfile(PLAN_TASKS_STORE, this.inMemoryPlanTasks, profileId);
    return rows.sort((a, b) => a.date.localeCompare(b.date) || a.order - b.order);
  }

  public async saveStudyPlanTask(profileId: ProfileId, task: StudyPlanTask): Promise<void> {
    await this.putOwned(PLAN_TASKS_STORE, this.inMemoryPlanTasks, task.id, profileId, { ...task, profileId });
  }

  public async saveStudyPlanTasks(profileId: ProfileId, tasks: StudyPlanTask[]): Promise<void> {
    assertProfileId(profileId);
    for (const task of tasks) {
      await this.saveStudyPlanTask(profileId, task);
    }
  }

  public async deleteStudyPlanTask(profileId: ProfileId, taskId: string): Promise<void> {
    await this.deleteOwned(PLAN_TASKS_STORE, this.inMemoryPlanTasks, taskId, profileId);
  }

  public async getSyllabusProgress(profileId: ProfileId): Promise<SyllabusProgressRecord[]> {
    return this.getByProfile(SYLLABUS_STORE, this.inMemorySyllabus, profileId);
  }

  public async saveSyllabusProgress(profileId: ProfileId, record: SyllabusProgressRecord): Promise<void> {
    const compositeKey = makeCompositeKey(profileId, record.entryId);
    await this.putOwned(SYLLABUS_STORE, this.inMemorySyllabus, compositeKey, profileId, {
      ...record,
      compositeKey,
      profileId,
    });
  }

  public async getPracticePresets(profileId: ProfileId): Promise<PracticePresetRecord[]> {
    const rows = await this.getByProfile(PRESETS_STORE, this.inMemoryPresets, profileId);
    return rows.sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
  }

  public async savePracticePreset(profileId: ProfileId, preset: PracticePresetRecord): Promise<void> {
    await this.putOwned(PRESETS_STORE, this.inMemoryPresets, preset.id, profileId, { ...preset, profileId });
  }

  public async deletePracticePreset(profileId: ProfileId, presetId: string): Promise<void> {
    await this.deleteOwned(PRESETS_STORE, this.inMemoryPresets, presetId, profileId);
  }

  public async getQuestionIssues(profileId: ProfileId): Promise<QuestionIssueReport[]> {
    const rows = await this.getByProfile(ISSUES_STORE, this.inMemoryIssues, profileId);
    return rows.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }

  public async saveQuestionIssue(profileId: ProfileId, issue: QuestionIssueReport): Promise<void> {
    await this.putOwned(ISSUES_STORE, this.inMemoryIssues, issue.id, profileId, { ...issue, profileId });
  }

  public async getSyncQueue(profileId: ProfileId): Promise<SyncQueueItem[]> {
    return this.getByProfile(SYNC_QUEUE_STORE, this.inMemorySyncQueue, profileId);
  }

  public async enqueueSyncItem(profileId: ProfileId, item: SyncQueueItem): Promise<void> {
    await this.putOwned(SYNC_QUEUE_STORE, this.inMemorySyncQueue, item.id, profileId, { ...item, profileId });
  }

  public async updateSyncItem(profileId: ProfileId, item: SyncQueueItem): Promise<void> {
    await this.putOwned(SYNC_QUEUE_STORE, this.inMemorySyncQueue, item.id, profileId, { ...item, profileId });
  }

  public async clearSyncedItems(profileId: ProfileId): Promise<void> {
    const items = await this.getSyncQueue(profileId);
    for (const item of items) {
      if (item.status === 'synced') {
        await this.deleteOwned(SYNC_QUEUE_STORE, this.inMemorySyncQueue, item.id, profileId);
      }
    }
  }

  // ── Reserved Unseen Mock Bank (Strictly Separate Store) ──────

  public async getReservedMockQuestions(mockSetId?: MockSetId): Promise<Question[]> {
    await this.init();
    let rows: Question[] = [];
    try {
      const db = await this.getDB();
      if (db && db.objectStoreNames.contains(RESERVED_MOCK_STORE)) {
        rows = (await db.getAll(RESERVED_MOCK_STORE)) as Question[];
        this.inMemoryReservedMocks.clear();
        for (const q of rows) this.inMemoryReservedMocks.set(q.question_id, q);
      } else {
        rows = Array.from(this.inMemoryReservedMocks.values());
      }
    } catch (e) {
      console.warn('IDB getReservedMockQuestions error', e);
      rows = Array.from(this.inMemoryReservedMocks.values());
    }
    return mockSetId ? rows.filter((q) => q.mock_set_id === mockSetId) : rows;
  }

  public async saveReservedMockQuestions(questions: Question[]): Promise<number> {
    const normalized = questions.map((raw) =>
      normalizeQuestion(
        { ...raw, origin: 'reserved_mock' },
        raw.subject,
        { bankId: raw.bank_id || `reserved-${raw.mock_set_id || 'set-a'}`, origin: 'reserved_mock' }
      )
    );
    try {
      const db = await this.getDB();
      if (db && db.objectStoreNames.contains(RESERVED_MOCK_STORE)) {
        const tx = db.transaction(RESERVED_MOCK_STORE, 'readwrite');
        for (const q of normalized) {
          tx.store.put(q);
          this.inMemoryReservedMocks.set(q.question_id, q);
        }
        await tx.done;
        return normalized.length;
      }
    } catch (e) {
      console.warn('IDB saveReservedMockQuestions error', e);
    }
    for (const q of normalized) this.inMemoryReservedMocks.set(q.question_id, q);
    return normalized.length;
  }

  // ── Profile-Specific Backup & Restoration (v2.0.0, backward-compatible with v1.0.0) ──

  public async exportProfileBackup(profileId: ProfileId): Promise<ProfileStudyBackup> {
    assertProfileId(profileId);
    const [
      attempts,
      bookmarks,
      progressMeta,
      revisionSchedule,
      mistakeNotes,
      personalNotes,
      studyPlanTasks,
      syllabusProgress,
      practicePresets,
      questionIssues,
    ] = await Promise.all([
      this.getAllAttempts(profileId),
      this.getBookmarks(profileId),
      this.getProfileMeta(profileId),
      this.getRevisionSchedules(profileId),
      this.getMistakeNotes(profileId),
      this.getPersonalNotes(profileId),
      this.getStudyPlanTasks(profileId),
      this.getSyllabusProgress(profileId),
      this.getPracticePresets(profileId),
      this.getQuestionIssues(profileId),
    ]);
    const rawPrefs = this.getPreferences(profileId);
    const preferences: UserPreferences = {
      ...getDefaultPreferencesForProfile(profileId),
      ...sanitizePreferences(rawPrefs as UserPreferences & Record<string, unknown>),
    };

    const exportedAt = new Date().toISOString();
    const prevHistory = progressMeta?.backupHistory || [];
    const nextHistory = [
      { exportedAt, attemptsCount: attempts.length, bookmarksCount: bookmarks.length, notesCount: personalNotes.length },
      ...prevHistory,
    ].slice(0, 10);
    await this.saveProfileMeta(profileId, { lastBackupAt: exportedAt, backupHistory: nextHistory });

    return {
      schemaVersion: '2.0.0',
      app: APP_CONFIG.name,
      profileId,
      questionBankVersion: BANK_MANIFEST_VERSION,
      exportedAt,
      attempts: attempts.map((a) => ({ ...a, profileId })),
      bookmarks: bookmarks.map((b) => ({
        compositeKey: makeBookmarkCompositeKey(profileId, b.questionId),
        profileId,
        questionId: b.questionId,
        bookmarkedAt: b.bookmarkedAt,
        ...(b.notes !== undefined ? { notes: b.notes } : {}),
      })),
      preferences,
      progressMeta: progressMeta ? { ...progressMeta, lastBackupAt: exportedAt, backupHistory: nextHistory } : null,
      revisionSchedule,
      mistakeNotes,
      personalNotes,
      studyPlanConfig: preferences.studyPlanConfig,
      studyPlanTasks,
      syllabusProgress,
      practicePresets,
      questionIssues,
    };
  }

  private parseAndValidateBackup(profileId: ProfileId, rawJson: string | unknown) {
    assertProfileId(profileId);
    let parsed: unknown;
    if (typeof rawJson === 'string') {
      if (rawJson.length > MAX_BACKUP_BYTES) {
        throw new Error('Backup file exceeds the 25 MB safety limit.');
      }
      try {
        parsed = JSON.parse(rawJson);
      } catch {
        throw new Error('Backup file is not valid JSON.');
      }
    } else {
      parsed = rawJson;
    }

    const result = ProfileBackupSchema.safeParse(parsed);
    if (!result.success) {
      throw new Error(`Invalid backup schema: ${result.error.issues.map((i) => i.message).join('; ')}`);
    }

    const backup = result.data;
    if (backup.profileId !== profileId) {
      throw new Error(
        `Backup profile mismatch: this file belongs to "${backup.profileId}", not "${profileId}". Cross-profile restore is blocked.`
      );
    }
    return backup;
  }

  public async previewProfileBackup(profileId: ProfileId, rawJson: string | unknown): Promise<BackupImportPreview> {
    const backup = this.parseAndValidateBackup(profileId, rawJson);
    const existingAttempts = await this.getAllAttempts(profileId);
    const existingIds = new Set(existingAttempts.map((a) => a.id));
    const warnings: string[] = [];

    let duplicateAttemptsCount = 0;
    for (const rawAtt of backup.attempts) {
      if (rawAtt && typeof rawAtt === 'object' && rawAtt.id && existingIds.has(String(rawAtt.id))) {
        duplicateAttemptsCount++;
      }
    }
    if (backup.questionBankVersion && backup.questionBankVersion !== BANK_MANIFEST_VERSION) {
      warnings.push(
        `Backup question bank version (${backup.questionBankVersion}) differs from current (${BANK_MANIFEST_VERSION}); attempt snapshots remain intact.`
      );
    }
    if (duplicateAttemptsCount > 0) {
      warnings.push(`${duplicateAttemptsCount} attempt ID(s) already exist in this profile.`);
    }

    return {
      profileId: backup.profileId,
      schemaVersion: backup.schemaVersion,
      exportedAt: backup.exportedAt,
      questionBankVersion: backup.questionBankVersion,
      attemptsCount: backup.attempts.length,
      duplicateAttemptsCount,
      bookmarksCount: backup.bookmarks.length,
      notesCount: backup.personalNotes?.length || 0,
      revisionCount: backup.revisionSchedule?.length || 0,
      mistakesCount: backup.mistakeNotes?.length || 0,
      tasksCount: backup.studyPlanTasks?.length || 0,
      syllabusCount: backup.syllabusProgress?.length || 0,
      presetsCount: backup.practicePresets?.length || 0,
      warnings,
    };
  }

  public async importProfileBackup(
    profileId: ProfileId,
    rawJson: string | unknown,
    options: BackupImportOptions = {}
  ): Promise<BackupImportResult> {
    const backup = this.parseAndValidateBackup(profileId, rawJson);
    const mode = options.mode || 'merge';

    // Snapshot rollback state in memory before destructive replace
    const rollbackSnapshot = mode === 'replace' ? await this.exportProfileBackup(profileId) : null;

    const warnings: string[] = [];
    let attemptsImported = 0;
    let attemptsSkippedConflicts = 0;
    let bookmarksImported = 0;
    let notesImported = 0;
    let revisionImported = 0;
    let mistakesImported = 0;
    let tasksImported = 0;
    let syllabusImported = 0;
    let presetsImported = 0;

    try {
      if (mode === 'replace') {
        await this.resetProfileProgress(profileId);
      }

      for (const rawAtt of backup.attempts) {
        if (!rawAtt || typeof rawAtt !== 'object' || !rawAtt.id || !Array.isArray(rawAtt.items)) {
          warnings.push('Skipped malformed attempt entry in backup.');
          continue;
        }
        if (rawAtt.profileId && rawAtt.profileId !== profileId) {
          attemptsSkippedConflicts++;
          warnings.push(`Skipped attempt "${rawAtt.id}" because its owner does not match "${profileId}".`);
          continue;
        }
        const access = await this.getAttemptAccess(profileId, String(rawAtt.id));
        if (access === 'forbidden') {
          attemptsSkippedConflicts++;
          warnings.push(`Skipped attempt "${rawAtt.id}" because that ID belongs to the other profile.`);
          continue;
        }
        await this.saveAttempt(profileId, {
          ...(rawAtt as AttemptRecord),
          id: String(rawAtt.id),
          profileId,
        });
        attemptsImported++;
      }

      for (const rawBm of backup.bookmarks) {
        if (!rawBm || typeof rawBm !== 'object' || !rawBm.questionId) {
          warnings.push('Skipped malformed bookmark entry in backup.');
          continue;
        }
        if (rawBm.profileId && rawBm.profileId !== profileId) {
          warnings.push(`Skipped bookmark "${rawBm.questionId}" owned by another profile.`);
          continue;
        }
        await this.saveBookmark(profileId, {
          profileId,
          questionId: String(rawBm.questionId),
          bookmarkedAt: typeof rawBm.bookmarkedAt === 'string' ? rawBm.bookmarkedAt : new Date().toISOString(),
          notes: typeof rawBm.notes === 'string' ? rawBm.notes : undefined,
        });
        bookmarksImported++;
      }

      for (const rawRev of backup.revisionSchedule || []) {
        if (!rawRev || typeof rawRev !== 'object' || !rawRev.questionId) continue;
        await this.saveRevisionSchedule(profileId, { ...(rawRev as RevisionScheduleRecord), profileId });
        revisionImported++;
      }

      for (const rawMis of backup.mistakeNotes || []) {
        if (!rawMis || typeof rawMis !== 'object' || !rawMis.questionId) continue;
        await this.saveMistakeNote(profileId, { ...(rawMis as MistakeNoteRecord), profileId });
        mistakesImported++;
      }

      for (const rawNote of backup.personalNotes || []) {
        if (!rawNote || typeof rawNote !== 'object' || !rawNote.id) continue;
        await this.savePersonalNote(profileId, { ...(rawNote as PersonalNoteRecord), profileId });
        notesImported++;
      }

      for (const rawTask of backup.studyPlanTasks || []) {
        if (!rawTask || typeof rawTask !== 'object' || !rawTask.id) continue;
        await this.saveStudyPlanTask(profileId, { ...(rawTask as StudyPlanTask), profileId });
        tasksImported++;
      }

      for (const rawSyl of backup.syllabusProgress || []) {
        if (!rawSyl || typeof rawSyl !== 'object' || !rawSyl.entryId) continue;
        await this.saveSyllabusProgress(profileId, { ...(rawSyl as SyllabusProgressRecord), profileId });
        syllabusImported++;
      }

      for (const rawPreset of backup.practicePresets || []) {
        if (!rawPreset || typeof rawPreset !== 'object' || !rawPreset.id) continue;
        await this.savePracticePreset(profileId, { ...(rawPreset as PracticePresetRecord), profileId });
        presetsImported++;
      }

      const cleanPrefs = sanitizePreferences(backup.preferences as Record<string, unknown>);
      if (backup.studyPlanConfig && typeof backup.studyPlanConfig === 'object') {
        cleanPrefs.studyPlanConfig = backup.studyPlanConfig as UserPreferences['studyPlanConfig'];
      }
      let preferencesRestored = false;
      if (Object.keys(cleanPrefs).length > 0) {
        this.savePreferences(profileId, cleanPrefs);
        preferencesRestored = true;
      }

      if (backup.progressMeta && typeof backup.progressMeta === 'object') {
        const pm = backup.progressMeta as Record<string, unknown>;
        await this.saveProfileMeta(profileId, {
          lastVisitedSubject: typeof pm.lastVisitedSubject === 'string' ? pm.lastVisitedSubject : undefined,
          lastVisitedStage: pm.lastVisitedStage === 'cmce' || pm.lastVisitedStage === 'ccee' ? pm.lastVisitedStage : undefined,
          lastVisitedRoute: typeof pm.lastVisitedRoute === 'string' ? pm.lastVisitedRoute : undefined,
          lastVisitedTopic: typeof pm.lastVisitedTopic === 'string' ? pm.lastVisitedTopic : undefined,
          exposedMockSets: Array.isArray(pm.exposedMockSets)
            ? pm.exposedMockSets.filter((s): s is MockSetId => s === 'set-a' || s === 'set-b')
            : undefined,
        });
      }

      return {
        attemptsImported,
        attemptsSkippedConflicts,
        bookmarksImported,
        notesImported,
        revisionImported,
        mistakesImported,
        tasksImported,
        syllabusImported,
        presetsImported,
        preferencesRestored,
        warnings,
      };
    } catch (err) {
      if (rollbackSnapshot) {
        try {
          await this.importProfileBackup(profileId, rollbackSnapshot, { mode: 'merge' });
        } catch (rollbackErr) {
          console.error('Rollback after failed replace import encountered an error:', rollbackErr);
        }
      }
      throw err;
    }
  }

  // ── Shared Bank Reset ────────────────────────────────────────

  public async resetBuiltInBanks(options: ResetOptions = {}): Promise<MigrationReport> {
    const preserveUserImported = options.preserveUserImported ?? true;
    const preserveProgress = options.preserveProgress ?? true;
    const startedAt = new Date().toISOString();

    if (!preserveProgress && !options.confirmAllProfiles) {
      throw new Error('Deleting progress while resetting shared banks requires explicit confirmation for all profiles.');
    }

    const existingQuestions = await this.hydrateCacheFromDB();
    const preservedImported = preserveUserImported
      ? Array.from(existingQuestions.values()).filter((q) => !isBuiltInQuestion(q))
      : [];

    const fetcher =
      typeof window !== 'undefined' && typeof window.fetch === 'function'
        ? window.fetch.bind(window)
        : undefined;
    const baseUrl = getDefaultBaseUrl();

    if (fetcher && !isTestRuntime()) {
      const diagnostics: BankMigrationDiagnostic[] = [];
      const failedBanks: string[] = [];
      const fetchedByBank = new Map<string, Question[]>();
      const warnings: string[] = [];

      for (const bank of BUILT_IN_QUESTION_BANKS) {
        const res = await this.fetchAndValidateBuiltInBank(bank, baseUrl, fetcher);
        if (!res.ok) {
          failedBanks.push(bank.bankId);
          diagnostics.push({
            bankId: bank.bankId,
            subject: bank.subject,
            stage: bank.stage,
            file: bank.file,
            version: bank.version,
            status: 'failed',
            insertedCount: 0,
            skippedExistingCount: 0,
            conflictIds: [],
            expectedCount: bank.expectedCount,
            error: res.error,
          });
        } else {
          fetchedByBank.set(bank.bankId, res.questions);
        }
      }

      if (failedBanks.length > 0) {
        const partialReport: MigrationReport = {
          status: fetchedByBank.size > 0 ? 'partial' : 'failed',
          startedAt,
          completedAt: new Date().toISOString(),
          banks: diagnostics,
          totalInserted: 0,
          totalConflicts: 0,
          failedBanks,
          warnings: [
            'Reset aborted before modifying stored questions because one or more built-in banks failed to load.',
          ],
        };
        this.lastMigrationReport = partialReport;
        return partialReport;
      }

      if (!preserveProgress) {
        await this.resetProfileProgress('mayur');
        await this.resetProfileProgress('sakshi');
      }

      const db = await this.getDB();
      if (preserveUserImported) {
        const builtInIds = Array.from(existingQuestions.values())
          .filter((q) => isBuiltInQuestion(q))
          .map((q) => q.question_id);
        if (db && builtInIds.length > 0) {
          const CHUNK_SIZE = 500;
          for (let i = 0; i < builtInIds.length; i += CHUNK_SIZE) {
            const chunk = builtInIds.slice(i, i + CHUNK_SIZE);
            const tx = db.transaction('questions', 'readwrite');
            for (const id of chunk) {
              tx.store.delete(id);
              this.inMemoryQuestions.delete(id);
            }
            await tx.done;
          }
        } else {
          for (const id of builtInIds) this.inMemoryQuestions.delete(id);
        }
      } else {
        await this.clearQuestions();
      }

      const importedIdSet = new Set(preservedImported.map((q) => q.question_id));
      const installedBanks: Record<string, InstalledBankRecord> = {};
      let totalInserted = 0;
      let totalConflicts = 0;

      for (const bank of BUILT_IN_QUESTION_BANKS) {
        const questions = fetchedByBank.get(bank.bankId) || [];
        const toInsert: Question[] = [];
        const conflictIds: string[] = [];
        for (const q of questions) {
          if (preserveUserImported && importedIdSet.has(q.question_id)) {
            conflictIds.push(q.question_id);
          } else {
            toInsert.push(q);
          }
        }
        const insertedCount = await this.insertQuestionsChunked(toInsert);
        totalInserted += insertedCount;
        totalConflicts += conflictIds.length;
        if (conflictIds.length > 0) {
          warnings.push(`Preserved ${conflictIds.length} user-imported question(s) overlapping ${bank.bankId}.`);
        }
        installedBanks[bank.bankId] = {
          version: bank.version,
          questionCount: questions.length,
          insertedCount,
          skippedExistingCount: 0,
          conflictIds,
          installedAt: new Date().toISOString(),
        };
        diagnostics.push({
          bankId: bank.bankId,
          subject: bank.subject,
          stage: bank.stage,
          file: bank.file,
          version: bank.version,
          status: conflictIds.length > 0 ? 'conflict_skipped' : 'loaded',
          insertedCount,
          skippedExistingCount: 0,
          conflictIds,
          expectedCount: bank.expectedCount,
        });
      }

      await this.syncTopicsFromQuestions(Array.from(this.inMemoryQuestions.values()));
      const completedAt = new Date().toISOString();
      const report: MigrationReport = {
        status: 'complete',
        startedAt,
        completedAt,
        banks: diagnostics,
        totalInserted,
        totalConflicts,
        failedBanks: [],
        warnings,
      };
      await this.putMetadata({
        key: BANK_MANIFEST_STATE_KEY,
        version: BANK_MANIFEST_VERSION,
        installedBanks,
        lastReport: report,
        updatedAt: completedAt,
      });
      await this.putMetadata({
        key: 'seeded_version',
        value: BANK_MANIFEST_VERSION,
        count: this.inMemoryQuestions.size,
        date: completedAt,
      });
      this.lastMigrationReport = report;
      this.isInitialized = true;
      return report;
    }

    if (!preserveProgress) {
      await this.resetProfileProgress('mayur');
      await this.resetProfileProgress('sakshi');
    }
    this.isInitialized = false;
    this.initPromise = null;
    if (!preserveUserImported) {
      await this.clearQuestions();
    } else {
      for (const q of Array.from(existingQuestions.values())) {
        if (isBuiltInQuestion(q)) this.inMemoryQuestions.delete(q.question_id);
      }
    }
    const report = await this.migrateBuiltInBanks({ forceRefetch: true });
    this.isInitialized = true;
    return report;
  }

  /**
   * Full database reset affecting BOTH profiles.
   * Only allowed when explicitly confirmed (or inside automated test resets).
   */
  public async resetAllData(options?: { confirmAllProfiles?: boolean }): Promise<void> {
    if (!isTestRuntime() && !options?.confirmAllProfiles) {
      throw new Error('Full database reset affects both profiles and requires explicit confirmation.');
    }
    await this.clearQuestions();
    try {
      const db = await this.getDB();
      if (db) {
        await db.clear('attempts');
        await db.clear(BOOKMARKS_STORE);
        if (db.objectStoreNames.contains(LEGACY_BOOKMARKS_STORE)) {
          await db.clear(LEGACY_BOOKMARKS_STORE);
        }
        for (const extraStore of [
          REVISION_STORE,
          MISTAKES_STORE,
          NOTES_STORE,
          PLAN_TASKS_STORE,
          SYLLABUS_STORE,
          PRESETS_STORE,
          ISSUES_STORE,
          SYNC_QUEUE_STORE,
          RESERVED_MOCK_STORE,
        ]) {
          if (db.objectStoreNames.contains(extraStore)) {
            await db.clear(extraStore);
          }
        }
        await db.clear('topics');
        await db.clear('metadata');
      }
    } catch (e) {
      console.warn('IDB resetAllData error', e);
    }
    this.inMemoryAttempts.clear();
    this.inMemoryBookmarks.clear();
    this.inMemoryRevision.clear();
    this.inMemoryMistakes.clear();
    this.inMemoryNotes.clear();
    this.inMemoryPlanTasks.clear();
    this.inMemorySyllabus.clear();
    this.inMemoryPresets.clear();
    this.inMemoryIssues.clear();
    this.inMemorySyncQueue.clear();
    this.inMemoryReservedMocks.clear();
    this.inMemoryTopics.clear();
    this.inMemoryMetadata.clear();
    this.inMemoryPreferences.clear();
    this.lastMigrationReport = null;
    this.isInitialized = false;
    this.initPromise = null;
    await this.seedInitialData();
    this.isInitialized = true;
  }
}

export const questionRepository = new IndexedDBRepository();
