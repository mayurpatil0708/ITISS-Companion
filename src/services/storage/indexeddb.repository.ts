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
} from '@/types';
import { IQuestionRepository, QuestionFilter, ResetOptions } from './repository.interface';
import { APP_CONFIG } from '@/config/app.config';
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

const DB_NAME = 'nexus_cmce_database';
const DB_VERSION = 2; // No schema change required: metadata store tracks bank manifest state
const PREFS_STORAGE_KEY = 'nexus_user_preferences';
const BANK_MANIFEST_STATE_KEY = 'bank_manifest_state';
const BANK_MANIFEST_VERSION = '3.0.0';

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

const DEFAULT_PREFERENCES: UserPreferences = {
  theme: 'dark',
  userName: 'Admin Candidate',
  sidebarCollapsed: false,
  practicePassingThreshold: APP_CONFIG.defaultPassingThreshold,
  soundEnabled: true,
  keyboardShortcutsEnabled: true,
  defaultTimerMinutes: 30,
};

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

/**
 * Normalizes question data across schema variants (snake_case vs camelCase)
 * ensuring full dual-property compatibility in IndexedDB and UI.
 */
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
  // In-memory cache for fast queries & test environments
  private inMemoryQuestions: Map<string, Question> = new Map();
  private inMemoryAttempts: Map<string, AttemptRecord> = new Map();
  private inMemoryBookmarks: Map<string, BookmarkRecord> = new Map();
  private inMemoryTopics: Map<string, TopicItem> = new Map();
  private inMemoryMetadata: Map<string, any> = new Map();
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
        upgrade(db) {
          if (!db.objectStoreNames.contains('questions')) {
            const qStore = db.createObjectStore('questions', { keyPath: 'question_id' });
            qStore.createIndex('subject', 'subject', { unique: false });
            qStore.createIndex('topic_id', 'topic_id', { unique: false });
            qStore.createIndex('difficulty', 'difficulty', { unique: false });
          }

          if (!db.objectStoreNames.contains('attempts')) {
            const aStore = db.createObjectStore('attempts', { keyPath: 'id' });
            aStore.createIndex('startedAt', 'startedAt', { unique: false });
            aStore.createIndex('isCompleted', 'isCompleted', { unique: false });
          }

          if (!db.objectStoreNames.contains('bookmarks')) {
            db.createObjectStore('bookmarks', { keyPath: 'questionId' });
          }

          if (!db.objectStoreNames.contains('topics')) {
            const tStore = db.createObjectStore('topics', { keyPath: 'topic_id' });
            tStore.createIndex('subject', 'subject', { unique: false });
          }

          if (!db.objectStoreNames.contains('metadata')) {
            db.createObjectStore('metadata', { keyPath: 'key' });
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
      if (!db) {
        return this.inMemoryQuestions.size > 0;
      }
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

  /**
   * Manifest-based, idempotent, non-destructive bank migration.
   * Never deletes existing CMCE questions, user imports, attempts, bookmarks, or preferences.
   */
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

    // Count existing questions by exact subject to detect pre-existing v2.0.0 CMCE installs
    // without re-downloading 46 MB of CMCE banks.
    const existingCountBySubject = new Map<string, number>();
    for (const q of existingMap.values()) {
      existingCountBySubject.set(q.subject, (existingCountBySubject.get(q.subject) || 0) + 1);
    }

    const diagnostics: BankMigrationDiagnostic[] = [];
    const warnings: string[] = [];
    const failedBanks: string[] = [];
    let totalInserted = 0;
    let totalConflicts = 0;

    // Fallback path strictly for offline/unit-test environments without fetch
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

      // Skip already-installed banks at matching version unless forced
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

      // Existing v2.0.0 CMCE install optimization: preserve records & avoid re-downloading 46 MB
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

        // Persist progress per bank so interrupted migrations resume safely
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

    // Merge CMCE topic inventory + auto-derived CCEE topics without removing CMCE entries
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
        const attempts = await this.getAllAttempts();
        const bookmarks = await this.getBookmarks();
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
    if (this.inMemoryQuestions.has(id)) {
      return this.inMemoryQuestions.get(id);
    }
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
          for (const q of chunk) {
            tx.store.put(q);
          }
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
      if (db) {
        await db.put('questions', question);
      }
    } catch (e) {
      console.warn('IDB updateQuestion error', e);
    }
    this.inMemoryQuestions.set(question.question_id, question);
  }

  public async deleteQuestion(id: string): Promise<void> {
    try {
      const db = await this.getDB();
      if (db) {
        await db.delete('questions', id);
      }
    } catch (e) {
      console.warn('IDB deleteQuestion error', e);
    }
    this.inMemoryQuestions.delete(id);
  }

  public async clearQuestions(): Promise<void> {
    try {
      const db = await this.getDB();
      if (db) {
        await db.clear('questions');
      }
    } catch (e) {
      console.warn('IDB clearQuestions error', e);
    }
    this.inMemoryQuestions.clear();
  }

  // Attempts
  public async getAllAttempts(): Promise<AttemptRecord[]> {
    try {
      const db = await this.getDB();
      if (db) {
        const list = await db.getAll('attempts');
        return list.sort((a, b) => new Date(b.startedAt).getTime() - new Date(a.startedAt).getTime());
      }
    } catch (e) {
      console.warn('IDB getAllAttempts error', e);
    }
    return Array.from(this.inMemoryAttempts.values()).sort(
      (a, b) => new Date(b.startedAt).getTime() - new Date(a.startedAt).getTime()
    );
  }

  public async getAttemptById(id: string): Promise<AttemptRecord | undefined> {
    try {
      const db = await this.getDB();
      if (db) {
        const item = await db.get('attempts', id);
        if (item) return item;
      }
    } catch (e) {
      console.warn('IDB getAttemptById error', e);
    }
    return this.inMemoryAttempts.get(id);
  }

  public async saveAttempt(attempt: AttemptRecord): Promise<void> {
    try {
      const db = await this.getDB();
      if (db) {
        await db.put('attempts', attempt);
      }
    } catch (e) {
      console.warn('IDB saveAttempt error', e);
    }
    this.inMemoryAttempts.set(attempt.id, attempt);
  }

  public async deleteAttempt(id: string): Promise<void> {
    try {
      const db = await this.getDB();
      if (db) {
        await db.delete('attempts', id);
      }
    } catch (e) {
      console.warn('IDB deleteAttempt error', e);
    }
    this.inMemoryAttempts.delete(id);
  }

  public async clearAttempts(): Promise<void> {
    try {
      const db = await this.getDB();
      if (db) {
        await db.clear('attempts');
      }
    } catch (e) {
      console.warn('IDB clearAttempts error', e);
    }
    this.inMemoryAttempts.clear();
  }

  // Bookmarks
  public async getBookmarks(): Promise<BookmarkRecord[]> {
    try {
      const db = await this.getDB();
      if (db) {
        return await db.getAll('bookmarks');
      }
    } catch (e) {
      console.warn('IDB getBookmarks error', e);
    }
    return Array.from(this.inMemoryBookmarks.values());
  }

  public async toggleBookmark(questionId: string, notes?: string): Promise<boolean> {
    const isCurrently = await this.isBookmarked(questionId);
    try {
      const db = await this.getDB();
      if (isCurrently) {
        if (db) await db.delete('bookmarks', questionId);
        this.inMemoryBookmarks.delete(questionId);
        return false;
      } else {
        const bm: BookmarkRecord = { questionId, bookmarkedAt: new Date().toISOString(), notes };
        if (db) await db.put('bookmarks', bm);
        this.inMemoryBookmarks.set(questionId, bm);
        return true;
      }
    } catch (e) {
      console.warn('IDB toggleBookmark error', e);
      if (isCurrently) {
        this.inMemoryBookmarks.delete(questionId);
        return false;
      } else {
        this.inMemoryBookmarks.set(questionId, { questionId, bookmarkedAt: new Date().toISOString(), notes });
        return true;
      }
    }
  }

  public async isBookmarked(questionId: string): Promise<boolean> {
    try {
      const db = await this.getDB();
      if (db) {
        const item = await db.get('bookmarks', questionId);
        return !!item;
      }
    } catch (e) {
      console.warn('IDB isBookmarked error', e);
    }
    return this.inMemoryBookmarks.has(questionId);
  }

  // Topics
  public async getAllTopics(): Promise<TopicItem[]> {
    await this.init();
    let storedTopics: TopicItem[] = [];
    try {
      const db = await this.getDB();
      if (db) {
        storedTopics = await db.getAll('topics');
      }
    } catch (e) {
      console.warn('IDB getAllTopics error', e);
    }
    if (storedTopics.length === 0) {
      storedTopics =
        this.inMemoryTopics.size > 0
          ? Array.from(this.inMemoryTopics.values())
          : (topicInventory.topics as unknown as TopicItem[]) || [];
    }

    // Ensure CCEE topics derived from loaded questions are always represented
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

  // Preferences
  public getPreferences(): UserPreferences {
    if (typeof window === 'undefined') return DEFAULT_PREFERENCES;
    try {
      const stored = localStorage.getItem(PREFS_STORAGE_KEY);
      if (stored) {
        return { ...DEFAULT_PREFERENCES, ...JSON.parse(stored) };
      }
    } catch (e) {
      console.warn('localStorage getPreferences error', e);
    }
    return DEFAULT_PREFERENCES;
  }

  public savePreferences(prefs: Partial<UserPreferences>): void {
    if (typeof window === 'undefined') return;
    try {
      const current = this.getPreferences();
      const updated = { ...current, ...prefs };
      localStorage.setItem(PREFS_STORAGE_KEY, JSON.stringify(updated));
    } catch (e) {
      console.warn('localStorage savePreferences error', e);
    }
  }

  /**
   * Restores built-in CMCE + CCEE seed banks cleanly while optionally preserving
   * user-imported questions and study progress (attempts, bookmarks, preferences).
   * Pre-fetches replacements before deleting existing built-in rows so an offline
   * reset never leaves the database empty.
   */
  public async resetBuiltInBanks(options: ResetOptions = {}): Promise<MigrationReport> {
    const preserveUserImported = options.preserveUserImported ?? true;
    const preserveProgress = options.preserveProgress ?? true;
    const startedAt = new Date().toISOString();

    const existingQuestions = await this.hydrateCacheFromDB();
    const preservedImported = preserveUserImported
      ? Array.from(existingQuestions.values()).filter((q) => !isBuiltInQuestion(q))
      : [];

    const fetcher =
      typeof window !== 'undefined' && typeof window.fetch === 'function'
        ? window.fetch.bind(window)
        : undefined;
    const baseUrl = getDefaultBaseUrl();

    // If running in browser with fetch, pre-fetch & validate before deleting anything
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
        await this.clearAttempts();
        try {
          const db = await this.getDB();
          if (db) await db.clear('bookmarks');
        } catch (e) {
          console.warn('IDB clear bookmarks error', e);
        }
        this.inMemoryBookmarks.clear();
      }

      // Remove only built-in questions (or all if preserveUserImported is false)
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
          warnings.push(
            `Preserved ${conflictIds.length} user-imported question(s) whose IDs overlapped ${bank.bankId}.`
          );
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

    // Fallback test runtime path
    if (!preserveProgress) {
      await this.clearAttempts();
      this.inMemoryBookmarks.clear();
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

  public async resetAllData(): Promise<void> {
    await this.clearQuestions();
    await this.clearAttempts();
    try {
      const db = await this.getDB();
      if (db) {
        await db.clear('bookmarks');
        await db.clear('topics');
        await db.clear('metadata');
      }
    } catch (e) {
      console.warn('IDB resetAllData error', e);
    }
    this.inMemoryBookmarks.clear();
    this.inMemoryTopics.clear();
    this.inMemoryMetadata.clear();
    this.lastMigrationReport = null;
    this.isInitialized = false;
    this.initPromise = null;
    await this.seedInitialData();
    this.isInitialized = true;
  }
}

// Singleton repository instance for app-wide use
export const questionRepository = new IndexedDBRepository();
