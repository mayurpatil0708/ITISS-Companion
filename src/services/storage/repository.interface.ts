import {
  Question,
  Subject,
  Difficulty,
  ExamStage,
  QuestionOrigin,
  QuestionType,
  AttemptRecord,
  BookmarkRecord,
  TopicItem,
  UserPreferences,
  MigrationReport,
  ProfileId,
  ProfileProgressMeta,
  ProfileStudyBackup,
  ConfidenceLevel,
  MockSetId,
  RevisionScheduleRecord,
  MistakeNoteRecord,
  PersonalNoteRecord,
  StudyPlanTask,
  SyllabusProgressRecord,
  PracticePresetRecord,
  QuestionIssueReport,
  SyncQueueItem,
} from '@/types';

export interface QuestionFilter {
  /** Required when selection depends on attempts, bookmarks, confidence, or revision state. */
  profileId?: ProfileId;
  stage?: ExamStage | 'all';
  subject?: Subject | 'all';
  topics?: string[];
  subtopics?: string[];
  sections?: string[];
  difficulty?: Difficulty | 'mixed';
  questionType?: QuestionType | 'all';
  origin?: QuestionOrigin | 'all';
  confidence?: ConfidenceLevel | 'all';
  revisionStatus?: 'all' | 'due' | 'overdue' | 'upcoming';
  /** Defaults to true so reserved mock holdout questions never leak into normal practice/search. */
  excludeReservedMock?: boolean;
  selection?:
    | 'all'
    | 'unseen'
    | 'incorrect'
    | 'bookmarked'
    | 'randomized'
    | 'previously_attempted'
    | 'previously_correct'
    | 'due_revision';
  searchQuery?: string;
  limit?: number;
}

export interface ResetOptions {
  preserveUserImported?: boolean;
  preserveProgress?: boolean;
  /** Required when preserveProgress is false to confirm affecting both profiles. */
  confirmAllProfiles?: boolean;
}

export type AttemptAccessResult = 'owned' | 'forbidden' | 'not_found';

export interface BackupImportPreview {
  profileId: ProfileId;
  schemaVersion: string;
  exportedAt: string;
  questionBankVersion?: string;
  attemptsCount: number;
  duplicateAttemptsCount: number;
  bookmarksCount: number;
  notesCount: number;
  revisionCount: number;
  mistakesCount: number;
  tasksCount: number;
  syllabusCount: number;
  presetsCount: number;
  warnings: string[];
}

export interface BackupImportOptions {
  mode?: 'merge' | 'replace';
}

export interface BackupImportResult {
  attemptsImported: number;
  attemptsSkippedConflicts: number;
  bookmarksImported: number;
  notesImported?: number;
  revisionImported?: number;
  mistakesImported?: number;
  tasksImported?: number;
  syllabusImported?: number;
  presetsImported?: number;
  preferencesRestored: boolean;
  warnings: string[];
}

export interface IQuestionRepository {
  // Shared Questions
  getAllQuestions(): Promise<Question[]>;
  getQuestions(filter?: QuestionFilter): Promise<Question[]>;
  getQuestionById(id: string): Promise<Question | undefined>;
  saveQuestions(questions: Question[]): Promise<number>;
  updateQuestion(question: Question): Promise<void>;
  deleteQuestion(id: string): Promise<void>;
  clearQuestions(): Promise<void>;

  // Profile-Scoped Attempts & History (explicit profileId required)
  getAllAttempts(profileId: ProfileId): Promise<AttemptRecord[]>;
  getAttemptById(profileId: ProfileId, id: string): Promise<AttemptRecord | undefined>;
  getAttemptAccess(profileId: ProfileId, id: string): Promise<AttemptAccessResult>;
  saveAttempt(profileId: ProfileId, attempt: AttemptRecord): Promise<void>;
  deleteAttempt(profileId: ProfileId, id: string): Promise<void>;
  clearAttempts(profileId: ProfileId): Promise<void>;

  // Profile-Scoped Bookmarks (explicit profileId required)
  getBookmarks(profileId: ProfileId): Promise<BookmarkRecord[]>;
  toggleBookmark(profileId: ProfileId, questionId: string, notes?: string): Promise<boolean>;
  saveBookmark(profileId: ProfileId, bookmark: BookmarkRecord): Promise<void>;
  isBookmarked(profileId: ProfileId, questionId: string): Promise<boolean>;
  clearBookmarks(profileId: ProfileId): Promise<void>;

  // Shared Topic Inventory
  getAllTopics(): Promise<TopicItem[]>;
  saveTopics(topics: TopicItem[]): Promise<void>;

  // Profile-Scoped Preferences & Metadata
  getPreferences(profileId: ProfileId): UserPreferences;
  savePreferences(profileId: ProfileId, prefs: Partial<UserPreferences>): void;
  getProfileMeta(profileId: ProfileId): Promise<ProfileProgressMeta | null>;
  saveProfileMeta(profileId: ProfileId, meta: Partial<Omit<ProfileProgressMeta, 'profileId'>>): Promise<void>;
  resetProfileProgress(profileId: ProfileId): Promise<void>;

  // Profile Backup & Restore
  exportProfileBackup(profileId: ProfileId): Promise<ProfileStudyBackup>;
  previewProfileBackup(profileId: ProfileId, rawJson: string | unknown): Promise<BackupImportPreview>;
  importProfileBackup(profileId: ProfileId, rawJson: string | unknown, options?: BackupImportOptions): Promise<BackupImportResult>;

  // Profile-Scoped Spaced Repetition
  getRevisionSchedules(profileId: ProfileId): Promise<RevisionScheduleRecord[]>;
  saveRevisionSchedule(profileId: ProfileId, record: RevisionScheduleRecord): Promise<void>;

  // Profile-Scoped Error Notebook (Mistake Notes)
  getMistakeNotes(profileId: ProfileId): Promise<MistakeNoteRecord[]>;
  saveMistakeNote(profileId: ProfileId, record: MistakeNoteRecord): Promise<void>;

  // Profile-Scoped Personal Notes
  getPersonalNotes(profileId: ProfileId): Promise<PersonalNoteRecord[]>;
  savePersonalNote(profileId: ProfileId, note: PersonalNoteRecord): Promise<void>;
  deletePersonalNote(profileId: ProfileId, noteId: string): Promise<void>;

  // Profile-Scoped Study Plan Tasks
  getStudyPlanTasks(profileId: ProfileId): Promise<StudyPlanTask[]>;
  saveStudyPlanTask(profileId: ProfileId, task: StudyPlanTask): Promise<void>;
  saveStudyPlanTasks(profileId: ProfileId, tasks: StudyPlanTask[]): Promise<void>;
  deleteStudyPlanTask(profileId: ProfileId, taskId: string): Promise<void>;

  // Profile-Scoped Syllabus Progress
  getSyllabusProgress(profileId: ProfileId): Promise<SyllabusProgressRecord[]>;
  saveSyllabusProgress(profileId: ProfileId, record: SyllabusProgressRecord): Promise<void>;

  // Profile-Scoped Saved Practice Presets
  getPracticePresets(profileId: ProfileId): Promise<PracticePresetRecord[]>;
  savePracticePreset(profileId: ProfileId, preset: PracticePresetRecord): Promise<void>;
  deletePracticePreset(profileId: ProfileId, presetId: string): Promise<void>;

  // Profile-Scoped Question Issue Reports
  getQuestionIssues(profileId: ProfileId): Promise<QuestionIssueReport[]>;
  saveQuestionIssue(profileId: ProfileId, issue: QuestionIssueReport): Promise<void>;

  // Profile-Scoped Offline Sync Queue
  getSyncQueue(profileId: ProfileId): Promise<SyncQueueItem[]>;
  enqueueSyncItem(profileId: ProfileId, item: SyncQueueItem): Promise<void>;
  updateSyncItem(profileId: ProfileId, item: SyncQueueItem): Promise<void>;
  clearSyncedItems(profileId: ProfileId): Promise<void>;

  // Reserved Unseen Mock Question Bank (strictly isolated from normal practice)
  getReservedMockQuestions(mockSetId?: MockSetId): Promise<Question[]>;
  saveReservedMockQuestions(questions: Question[]): Promise<number>;

  // Shared Bank Seeding, Migration & Reset
  isSeeded(): Promise<boolean>;
  seedInitialData(): Promise<number>;
  getLastMigrationReport(): MigrationReport | null;
  retryFailedMigrations(): Promise<MigrationReport>;
  resetBuiltInBanks(options?: ResetOptions): Promise<MigrationReport>;
  resetAllData(options?: { confirmAllProfiles?: boolean }): Promise<void>;
}
