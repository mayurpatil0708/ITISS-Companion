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
} from '@/types';
import {
  AttemptAccessResult,
  BackupImportResult,
  IQuestionRepository,
  QuestionFilter,
  ResetOptions,
} from './repository.interface';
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
export const DB_VERSION = 3; // v3: adds profileId ownership to attempts & composite-key profile_bookmarks store
const LEGACY_PREFS_STORAGE_KEY = 'nexus_user_preferences';
const BANK_MANIFEST_STATE_KEY = 'bank_manifest_state';
const BANK_MANIFEST_VERSION = '3.0.0';
const PROFILE_MIGRATION_V3_KEY = 'profile_migration_v3';
export const BOOKMARKS_STORE = 'profile_bookmarks';
export const LEGACY_BOOKMARKS_STORE = 'bookmarks';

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
    soundEnabled: true,
    keyboardShortcutsEnabled: true,
    defaultTimerMinutes: 30,
    dailyQuestionTarget: 30,
    dailyMinutesTarget: 45,
  };
}

function sanitizePreferences(raw: Partial<UserPreferences> & Record<string, unknown>): Partial<UserPreferences> {
  const allowed: Partial<UserPreferences> = {};
  if (raw.theme === 'dark' || raw.theme === 'light' || raw.theme === 'system') allowed.theme = raw.theme;
  if (typeof raw.userName === 'string' && raw.userName.trim()) allowed.userName = raw.userName.trim();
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
  return allowed;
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
  private isInitialized = false;
  private cacheHydrated = false;
  private initPromise: Promise<void> | null = null;
  private lastMigrationReport: MigrationReport | null = null;

  private async getDB(): Promise<IDBPDatabase | null> {
    if (typeof window === 'undefined' || !window.indexedDB) {
      return null;
    }
    if (!this.dbPromise) {
      this.dbPromise = openDB(DB_NAME, DB_VERSION, {
        async upgrade(db, oldVersion, _newVersion, tx) {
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

          // Atomic, idempotent v2 -> v3 migration: assign unowned records to Mayur (original owner)
          if (oldVersion < 3) {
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
          }
        },
      });
    }
    return this.dbPromise;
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
      res = await fetcher(url);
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
    const targetBanks = options.banks || BUILT_IN_QUESTION_BANKS;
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

      const fetchResult = await this.fetchAndValidateBuiltInBank(bank, baseUrl, fetcher);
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
    }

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

      if (allSucceeded) {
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

  public async init(): Promise<void> {
    if (this.isInitialized) return;
    if (this.initPromise) return this.initPromise;

    this.initPromise = (async () => {
      try {
        await this.migrateBuiltInBanks();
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
    if (!filter) return questions;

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

    if (filter.selection && filter.selection !== 'all') {
      if (filter.selection === 'randomized') {
        questions = [...questions].sort(() => Math.random() - 0.5);
      } else {
        assertProfileId(filter.profileId);
        const [attempts, bookmarks] = await Promise.all([
          this.getAllAttempts(filter.profileId),
          this.getBookmarks(filter.profileId),
        ]);
        const bookmarkedIds = new Set(bookmarks.map((b) => b.questionId));
        const attemptedQuestionIds = new Set<string>();
        const incorrectQuestionIds = new Set<string>();
        const correctQuestionIds = new Set<string>();

        for (const att of attempts) {
          for (const item of att.items) {
            if (item.selectedOptionId) {
              attemptedQuestionIds.add(item.questionId);
              if (item.selectedOptionId === item.originalQuestion.correct_option_id) {
                correctQuestionIds.add(item.questionId);
              } else {
                incorrectQuestionIds.add(item.questionId);
              }
            }
          }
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
        }
      }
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
    let savedCount = 0;
    const normalizedBatch = questions.map((rawQ) =>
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

  // ── Profile-Specific Backup & Restoration ────────────────────

  public async exportProfileBackup(profileId: ProfileId): Promise<ProfileStudyBackup> {
    assertProfileId(profileId);
    const [attempts, bookmarks, progressMeta] = await Promise.all([
      this.getAllAttempts(profileId),
      this.getBookmarks(profileId),
      this.getProfileMeta(profileId),
    ]);
    const rawPrefs = this.getPreferences(profileId);
    const preferences: UserPreferences = {
      ...getDefaultPreferencesForProfile(profileId),
      ...sanitizePreferences(rawPrefs as UserPreferences & Record<string, unknown>),
    };

    return {
      schemaVersion: '1.0.0',
      app: APP_CONFIG.name,
      profileId,
      exportedAt: new Date().toISOString(),
      attempts: attempts.map((a) => ({ ...a, profileId })),
      bookmarks: bookmarks.map((b) => ({
        compositeKey: makeBookmarkCompositeKey(profileId, b.questionId),
        profileId,
        questionId: b.questionId,
        bookmarkedAt: b.bookmarkedAt,
        ...(b.notes !== undefined ? { notes: b.notes } : {}),
      })),
      preferences,
      progressMeta,
    };
  }

  public async importProfileBackup(profileId: ProfileId, rawJson: string | unknown): Promise<BackupImportResult> {
    assertProfileId(profileId);
    let parsed: unknown;
    if (typeof rawJson === 'string') {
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

    const warnings: string[] = [];
    let attemptsImported = 0;
    let attemptsSkippedConflicts = 0;
    let bookmarksImported = 0;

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

    const cleanPrefs = sanitizePreferences(backup.preferences as Record<string, unknown>);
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
      });
    }

    return {
      attemptsImported,
      attemptsSkippedConflicts,
      bookmarksImported,
      preferencesRestored,
      warnings,
    };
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
        await db.clear('topics');
        await db.clear('metadata');
      }
    } catch (e) {
      console.warn('IDB resetAllData error', e);
    }
    this.inMemoryAttempts.clear();
    this.inMemoryBookmarks.clear();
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
